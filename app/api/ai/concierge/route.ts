import { ThinkingLevel, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { z } from "zod";
import firebaseConfig from "@/firebase-applet-config.json";
import { getGeminiClient } from "@/lib/ai/gemini";
import { SEED_CATEGORIES } from "@/lib/demo-data/categories";
import { SEED_MERCHANTS } from "@/lib/demo-data/merchants";
import { SEED_PRODUCTS } from "@/lib/demo-data/products";

export const runtime = "nodejs";

const schema = z.object({
  query: z.string().trim().min(3).max(500),
});

type CatalogueItem = {
  id: string;
  name: string;
  slug: string;
  merchant: string;
  organizationId: string;
  merchantOwnerId: string;
  category: string | null;
  description: string;
  imageUrl: string | null;
  price: { minorUnits: string; currency: string } | null;
  url: string;
};

async function loadCatalogueFromFirestoreRest(): Promise<CatalogueItem[] | null> {
  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:runQuery`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "products" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "status" },
              op: "EQUAL",
              value: { stringValue: "published" },
            },
          },
          limit: 60,
        },
      }),
      cache: "no-store",
    });

    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      document?: {
        name: string;
        fields?: Record<
          string,
          {
            stringValue?: string;
            integerValue?: string;
            booleanValue?: boolean;
          }
        >;
      };
    }>;

    const merchantMap = new Map(SEED_MERCHANTS.map((m) => [m.id, m]));
    const catMap = new Map(SEED_CATEGORIES.map((c) => [c.id, c]));

    const items: CatalogueItem[] = [];
    for (const row of rows) {
      const f = row.document?.fields;
      if (!f) continue;
      const id =
        f.id?.stringValue ||
        row.document?.name.split("/").pop() ||
        "";
      const slug = f.slug?.stringValue || "";
      const orgId = f.organizationId?.stringValue || "";
      const catId = f.categoryId?.stringValue || "";
      const priceVal = f.priceAmountMinor?.integerValue;
      const merchant = merchantMap.get(orgId);
      const cat = catMap.get(catId);

      if (!id || !slug) continue;
      items.push({
        id,
        name: f.name?.stringValue || "Nigerian Product",
        slug,
        merchant: merchant?.name || "Verified Nigerian Maker",
        organizationId: orgId,
        merchantOwnerId: f.ownerUserId?.stringValue || merchant?.ownerUserId || "usr-merchant-001",
        category: cat?.name || "Nigerian Craft",
        description: f.description?.stringValue || "",
        imageUrl: f.imageUrl?.stringValue || null,
        price: priceVal
          ? {
              minorUnits: String(priceVal),
              currency: f.currency?.stringValue || "GBP",
            }
          : null,
        url: `/marketplace/${slug}`,
      });
    }

    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

function loadBundledCatalogue(): CatalogueItem[] {
  const merchantMap = new Map(SEED_MERCHANTS.map((m) => [m.id, m]));
  const catMap = new Map(SEED_CATEGORIES.map((c) => [c.id, c]));
  return SEED_PRODUCTS.filter((p) => p.status === "published").map((p) => {
    const merchant = merchantMap.get(p.organizationId);
    const cat = p.categoryId ? catMap.get(p.categoryId) : undefined;
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      merchant: merchant?.name ?? "Verified Nigerian Maker",
      organizationId: p.organizationId,
      merchantOwnerId: p.ownerUserId ?? merchant?.ownerUserId ?? "usr-merchant-001",
      category: cat?.name ?? "Nigerian Craft",
      description: p.description,
      imageUrl: p.imageUrl,
      price:
        p.priceAmountMinor !== null
          ? { minorUnits: String(p.priceAmountMinor), currency: p.currency }
          : null,
      url: `/marketplace/${p.slug}`,
    };
  });
}

async function generateWithRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw error;
      }
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
      }
    }
  }
  throw lastError;
}

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a product request of at least 3 characters." },
      { status: 400 },
    );
  }

  const authoritativeCatalogue =
    (await loadCatalogueFromFirestoreRest()) ?? loadBundledCatalogue();

  const terms = parsed.data.query.toLowerCase().split(/\s+/).filter(Boolean);
  const keywordMatches = authoritativeCatalogue
    .filter((item) => {
      const hay = `${item.name} ${item.description} ${item.category ?? ""} ${item.merchant}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    })
    .slice(0, 6);

  try {
    const ai = getGeminiClient();
    const response = await generateWithRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Buyer request: ${parsed.data.query}

Approved catalogue records (authoritative): ${JSON.stringify(authoritativeCatalogue)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "You are AfriBridge Commerce Concierge for Nigerian-to-UK shopping. Recommend ready-to-buy products strictly from the supplied approved catalogue records. Buyers add products directly to their bag and pay via Stripe—never mention quotations or sending enquiries. Keep the message concise (under 100 words), refer to recommended product names accurately, and return their exact slugs in recommendedSlugs (up to 6).",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              message: {
                type: Type.STRING,
                description:
                  "Concise, helpful recommendation grounded strictly in the supplied catalogue.",
              },
              recommendedSlugs: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Exact slugs of matching products from the supplied catalogue.",
              },
            },
            required: ["message", "recommendedSlugs"],
          },
        },
      }),
    );

    const raw = (response.text ?? "{}").trim();
    const parsedAi = JSON.parse(raw) as {
      message?: string;
      recommendedSlugs?: string[];
    };

    const bySlug = new Map(authoritativeCatalogue.map((p) => [p.slug, p]));
    const aiProducts = Array.isArray(parsedAi.recommendedSlugs)
      ? parsedAi.recommendedSlugs
          .map((slug) => bySlug.get(String(slug)))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
      : [];

    const finalProducts =
      aiProducts.length > 0 ? aiProducts : keywordMatches;

    return NextResponse.json({
      message:
        parsedAi.message?.trim() ||
        "Here are matching Nigerian products ready for immediate Stripe checkout.",
      products: finalProducts,
      aiUsed: true,
    });
  } catch (error) {
    console.error("[AfriBridge] Gemini Concierge error:", error);
    const errObj = error as { status?: number; message?: string };
    const status = errObj?.status;
    if (status === 403 || status === 400) {
      return NextResponse.json(
        {
          error:
            "Gemini API access failed. Please verify your API key in Settings > Secrets.",
        },
        { status: 502 },
      );
    }
    if (status === 429) {
      return NextResponse.json(
        {
          error:
            "Gemini API rate limit or quota reached. Please try again shortly.",
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      {
        error:
          errObj?.message ||
          "Unable to reach Gemini AI right now. Please try again.",
      },
      { status: 502 },
    );
  }
}
