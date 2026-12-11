import Link from "next/link";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/admin-nav";

export const dynamic = "force-dynamic";
type OrderRow = { id: string; order_number: string; status: string; currency: string; total_amount_minor: string; created_at: Date; buyer_email: string; merchant: string; payment_status: string | null; provider_reference: string | null };
export default async function AdminOrdersPage() {
  await requireAdmin();
  const [orders, inquiries] = await Promise.all([
    pool.query<OrderRow>(`SELECT o.id,o.order_number,o.status,o.currency,o.total_amount_minor::text,o.created_at,u.email AS buyer_email,org.name AS merchant,
      pt.status AS payment_status,pt.provider_reference
      FROM orders o JOIN "user" u ON u.id=o.buyer_id JOIN organizations org ON org.id=o.organization_id
      LEFT JOIN LATERAL (SELECT status,provider_reference FROM payment_transactions WHERE order_id=o.id ORDER BY created_at DESC LIMIT 1) pt ON true
      ORDER BY o.created_at DESC LIMIT 100`),
    pool.query<{ status: string; total: string }>("SELECT status,count(*)::text AS total FROM inquiries GROUP BY status ORDER BY status"),
  ]);
  return <main style={{ minHeight: "100vh", background: "#f8f7f2" }}><header className="site-header"><div className="header-inner"><Link href="/" className="brand"><span className="brand-mark">A</span>AfriBridge Commerce</Link><Link href="/admin">Admin overview</Link></div></header><section className="section">
    <p className="section-kicker">TRANSACTION OVERSIGHT</p><h1 style={{ fontSize: 38, margin: "8px 0" }}>Orders & payments</h1><p style={{ color: "#68756e", lineHeight: 1.7 }}>Read-only oversight of buyer orders and provider payment records. Financial status changes must come from verified provider events and controlled support workflows.</p><AdminNav />
    <section style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>{inquiries.rows.map(row => <div key={row.status} style={{ background: "#fff", border: "1px solid #e8e9e2", borderRadius: 12, padding: 14 }}><strong style={{ fontSize: 20 }}>{row.total}</strong><span style={{ display: "block", fontSize: 11, color: "#68756e" }}>{row.status} enquiries</span></div>)}</section>
    <div style={{ display: "grid", gap: 12 }}>{orders.rows.map(order => <article key={order.id} style={{ background: "#fff", border: "1px solid #e8e9e2", borderRadius: 14, padding: 18 }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><strong>{order.order_number}</strong><strong>{new Intl.NumberFormat("en-GB", { style: "currency", currency: order.currency.trim() }).format(Number(order.total_amount_minor) / 100)}</strong></div><p style={{ color: "#68756e", fontSize: 13, margin: "8px 0" }}>Buyer: {order.buyer_email} · Merchant: {order.merchant}</p><p style={{ color: "#89938c", fontSize: 11, margin: 0 }}>Order: {order.status.replaceAll("_", " ")} · Payment: {order.payment_status || "No payment attempt"} · {new Date(order.created_at).toLocaleString("en-GB")}</p>{order.provider_reference && <p style={{ color: "#89938c", fontSize: 11, margin: "6px 0 0" }}>Provider reference: {order.provider_reference}</p>}</article>)}{orders.rows.length === 0 && <div style={{ background: "#fff", padding: 28, borderRadius: 14 }}>No orders have been placed yet.</div>}</div>
  </section></main>;
}
