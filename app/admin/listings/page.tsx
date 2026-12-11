import Link from "next/link";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/admin-nav";
import { moderateListing, setCategoryActive } from "@/app/admin/actions";

export const dynamic = "force-dynamic";
type ProductRow = { id: string; name: string; slug: string; status: string; merchant: string; merchant_status: string; category: string | null; created_at: Date };
export default async function AdminListingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const status = ["draft", "published", "archived"].includes(params.status || "") ? params.status! : "";
  const values: string[] = [];
  const where = status ? "WHERE p.status=$1" : "";
  if (status) values.push(status);
  const [products, categories] = await Promise.all([
    pool.query<ProductRow>(`SELECT p.id,p.name,p.slug,p.status,p.created_at,o.name AS merchant,o.status AS merchant_status,c.name AS category
      FROM products p JOIN organizations o ON o.id=p.organization_id LEFT JOIN categories c ON c.id=p.category_id
      ${where} ORDER BY p.created_at DESC LIMIT 150`, values),
    pool.query<{ id: string; name: string; slug: string; active: boolean }>("SELECT id,name,slug,active FROM categories ORDER BY name"),
  ]);
  return <main style={{ minHeight: "100vh", background: "#f8f7f2" }}><header className="site-header"><div className="header-inner"><Link href="/" className="brand"><span className="brand-mark">A</span>AfriBridge Commerce</Link><Link href="/admin">Admin overview</Link></div></header><section className="section">
    <p className="section-kicker">MARKETPLACE MODERATION</p><h1 style={{ fontSize: 38, margin: "8px 0" }}>Product listings</h1><p style={{ color: "#68756e", lineHeight: 1.7 }}>Review catalogue entries and control their public visibility. Publishing is permitted only when the merchant business is approved.</p><AdminNav />
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>{[["", "All"], ["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]].map(([value, label]) => <Link key={value} href={value ? `/admin/listings?status=${value}` : "/admin/listings"} className="btn btn-light">{label}</Link>)}</div>
    <div style={{ display: "grid", gap: 12 }}>{products.rows.map(product => <article key={product.id} style={{ background: "#fff", border: "1px solid #e8e9e2", borderRadius: 14, padding: 18, display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "center" }}><div><strong>{product.name}</strong><p style={{ color: "#68756e", fontSize: 13, margin: "5px 0" }}>{product.merchant} · {product.category || "Uncategorised"}</p><p style={{ color: "#89938c", fontSize: 11, margin: 0 }}>/{product.slug} · {product.status} · Merchant: {product.merchant_status.replaceAll("_", " ")} · {new Date(product.created_at).toLocaleDateString("en-GB")}</p></div><form action={moderateListing} style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="hidden" name="productId" value={product.id}/><select name="status" defaultValue={product.status} aria-label={`Status for ${product.name}`} style={{ padding: 10, border: "1px solid #dfe4dc", borderRadius: 8 }}><option value="draft">Draft / hold</option><option value="published" disabled={product.merchant_status !== "approved"}>Published</option><option value="archived">Archive / reject</option></select><button className="btn btn-primary">Save</button></form></article>)}{products.rows.length === 0 && <div style={{ background: "#fff", padding: 28, borderRadius: 14 }}>No listings match this filter.</div>}</div>
    <section style={{ marginTop: 34, background: "#fff", border: "1px solid #e8e9e2", borderRadius: 16, padding: 22 }}><h2 style={{ fontSize: 20, marginTop: 0 }}>Product categories</h2><p style={{ color: "#68756e", fontSize: 13 }}>Enable or disable categories available to merchants and buyers.</p><div style={{ display: "grid", gap: 10 }}>{categories.rows.map(category => <div key={category.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", borderTop: "1px solid #eef0ea", paddingTop: 10 }}><span><strong>{category.name}</strong><small style={{ display: "block", color: "#89938c" }}>/{category.slug} · {category.active ? "Active" : "Disabled"}</small></span><form action={setCategoryActive}><input type="hidden" name="categoryId" value={category.id}/><input type="hidden" name="active" value={String(!category.active)}/><button className="btn btn-light">{category.active ? "Disable" : "Enable"}</button></form></div>)}</div></section>
  </section></main>;
}
