"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Store } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import {
  applyAsMerchant,
  getMerchantByOwner,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";
import type { DemoMerchant } from "@/lib/demo-data/types";

export default function MerchantApplyPage() {
  const router = useRouter();
  const { authReady, firebaseUser, profile } = useFirebase();

  const [existing, setExisting] = useState<DemoMerchant | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("+234 ");
  const [businessAddress, setBusinessAddress] = useState("");
  const [city, setCity] = useState("Lagos");

  useEffect(() => {
    if (authReady && !firebaseUser) {
      router.replace("/sign-in?next=/merchant/apply");
    }
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    setContactEmail(firebaseUser.email || "");
    getMerchantByOwner(firebaseUser.uid)
      .then((m) => setExisting(m))
      .finally(() => setLoading(false));
  }, [authReady, firebaseUser]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    setPending(true);
    setError(null);
    try {
      await applyAsMerchant({
        ownerUserId: firebaseUser.uid,
        name,
        description,
        contactEmail: contactEmail || firebaseUser.email || "",
        contactPhone,
        businessAddress,
        city,
      });
      router.push("/merchant/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit application.");
      setPending(false);
    }
  }

  if (!authReady || !firebaseUser || loading) {
    return (
      <main className="min-h-screen bg-[#faf9f6]">
        <SiteHeader />
        <div className="max-w-3xl mx-auto px-6 py-10 space-y-4">
          <div className="h-10 w-64 skeleton-line" />
          <div className="h-64 skeleton-line rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <section className="max-w-3xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
            Seller Onboarding
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#14211a]">
            Apply to sell on AfriBridge
          </h1>
          <p className="text-sm text-[#5c6a61]">
            Register your Nigerian workshop or brand ({profile?.email}). Once
            approved by an admin, your products appear directly for UK Stripe
            checkout.
          </p>
        </div>

        {existing ? (
          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#176b4b]">
              <CheckCircle2 className="w-5 h-5" />
              <h2 className="text-lg font-bold text-[#14211a]">
                Storefront already registered: {existing.name}
              </h2>
            </div>
            <p className="text-sm text-[#5c6a61]">
              Current verification status:{" "}
              <strong className="text-[#14211a] capitalize">
                {existing.status.replace(/_/g, " ")}
              </strong>
            </p>
            <Link href="/merchant/dashboard" className="btn btn-primary">
              <Store className="w-4 h-4" />
              <span>Open Merchant Portal</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="surface-card p-6 sm:p-8 space-y-5">
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm"
              >
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Business / Studio Name
                </label>
                <input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ikoyi Indigo Collective"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  City
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Lagos, Abuja, Ibadan, Kano..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                Workshop Story & Craft Description
              </label>
              <textarea
                required
                minLength={15}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what you craft, production capacity, and UK dispatch readiness..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Business Contact Email
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Phone Number
                </label>
                <input
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                Nigerian Workshop / Dispatch Address
              </label>
              <input
                required
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value)}
                placeholder="Street address for courier pickup"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <Link href="/dashboard" className="btn btn-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={pending} className="btn btn-primary">
                {pending ? "Submitting…" : "Submit Merchant Application"}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
