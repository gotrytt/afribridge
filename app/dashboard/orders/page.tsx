import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { PayOrderButton } from "./pay-button";

export const dynamic = "force-dynamic";
type Order = {
  id: string; order_number: string; status: string; currency: string; total_amount_minor: string;
  created_at: Date; merchant_name: string; payment_status: string | null;
};

export default async function BuyerOrdersPage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const params = await searchParams;
  const result = await pool.query<Order>(
    `SELECT o.id,o.order_number,o.status,o.currency,o.total_amount_minor::text,o.created_at,
      org.name AS merchant_name,
      (SELECT pt.status FROM payment_transactions pt WHERE pt.order_id=o.id ORDER BY pt.created_at DESC LIMIT 1) AS payment_status
     FROM orders o JOIN organizations org ON org.id=o.organization_id
     WHERE o.buyer_id=$1 ORDER BY o.created_at DESC`,
    [session.user.id]
  );
  const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_"));
  const money = (v: string, c: string) => new Intl.NumberFormat("en-GB", { style: "currency", currency: c.trim() }).format(Number(v) / 100);

  return <main style={{ minHeight: "100vh", background: "#f8f7f2" }}>
    <header className="site-header"><div className="header-inner"><Link href="/dashboard" className="brand">← Dashboard</Link><Link href="/marketplace">Marketplace</Link></div></header>
    <section className="section">
      <p className="section-kicker">BUYER WORKSPACE</p><h1 style={{ fontSize: 38 }}>Your orders</h1>
      <p style={{ color: "#68756e" }}>Track accepted quotations and payment confirmation.</p>
      {params.payment === "return" && <div role="status" style={{ marginTop: 18, padding: 16, background: "#eef7f0", border: "1px solid #cfe5d4", borderRadius: 12, color: "#185c37" }}>You have returned from Stripe Checkout. Your payment is being verified securely. This page will show the confirmed status after Stripe sends its signed webhook.</div>}
      {params.payment === "cancelled" && <div role="status" style={{ marginTop: 18, padding: 16, background: "#fff8ed", border: "1px solid #f1dfc4", borderRadius: 12, color: "#80551b" }}>Checkout was cancelled. Your order remains unpaid; you can try again below.</div>}
      {result.rows.length === 0 ? <div style={{ marginTop: 24, padding: 26, background: "#fff", borderRadius: 14 }}>You have no orders yet. <Link href="/marketplace" style={{ color: "#176b4b", fontWeight: 700 }}>Explore the marketplace.</Link></div> :
        <div style={{ display: "grid", gap: 14, marginTop: 24 }}>{result.rows.map(o => <article key={o.id} style={{ padding: 22, background: "#fff", border: "1px solid #e8e9e2", borderRadius: 16, display: "flex", justifyContent: "space-between", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
          <div><strong>{o.order_number}</strong><p style={{ fontSize: 13, color: "#68756e", marginTop: 5 }}>{o.merchant_name} · {new Date(o.created_at).toLocaleDateString("en-GB")}</p><p style={{ fontSize: 13, marginTop: 5 }}>Order: {o.status.replaceAll("_", " ")} · Payment: {o.payment_status || "not started"}</p><strong style={{ display: "block", marginTop: 8 }}>{money(o.total_amount_minor, o.currency)}</strong></div>
          {o.status === "pending_payment" && <PayOrderButton orderId={o.id} enabled={stripeEnabled} />}
        </article>)}</div>}
    </section>
  </main>;
}
