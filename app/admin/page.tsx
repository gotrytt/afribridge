import Link from "next/link";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/admin-nav";

export const dynamic = "force-dynamic";

type CountRow = { total: string };
export default async function AdminOverviewPage() {
  const session = await requireAdmin();
  const [users, merchants, pendingMerchants, listings, pendingListings, inquiries, orders, paid, payments, recent] = await Promise.all([
    pool.query<CountRow>('SELECT count(*)::text AS total FROM "user"'),
    pool.query<CountRow>("SELECT count(*)::text AS total FROM organizations"),
    pool.query<CountRow>("SELECT count(*)::text AS total FROM organizations WHERE status IN ('submitted','under_review','needs_information')"),
    pool.query<CountRow>("SELECT count(*)::text AS total FROM products"),
    pool.query<CountRow>("SELECT count(*)::text AS total FROM products WHERE status='draft'"),
    pool.query<CountRow>("SELECT count(*)::text AS total FROM inquiries"),
    pool.query<CountRow>("SELECT count(*)::text AS total FROM orders"),
    pool.query<{ total: string; currency: string }>("SELECT coalesce(sum(amount_minor),0)::text AS total, currency FROM payment_transactions WHERE status='succeeded' GROUP BY currency ORDER BY currency"),
    pool.query<CountRow>("SELECT count(*)::text AS total FROM payment_transactions"),
    pool.query<{ action: string; entity_type: string; created_at: Date; metadata: Record<string, unknown> }>("SELECT action,entity_type,created_at,metadata FROM audit_logs ORDER BY created_at DESC LIMIT 8"),
  ]);
  const cards = [
    ["Registered users", users.rows[0]?.total || "0", "/admin/users"],
    ["Merchant businesses", merchants.rows[0]?.total || "0", "/admin/merchants"],
    ["Awaiting merchant review", pendingMerchants.rows[0]?.total || "0", "/admin/merchants"],
    ["Product listings", listings.rows[0]?.total || "0", "/admin/listings"],
    ["Draft listings to review", pendingListings.rows[0]?.total || "0", "/admin/listings"],
    ["Buyer enquiries", inquiries.rows[0]?.total || "0", "/admin/orders"],
    ["Orders", orders.rows[0]?.total || "0", "/admin/orders"],
    ["Payment records", payments.rows[0]?.total || "0", "/admin/orders"],
  ];
  return <main style={{ minHeight: "100vh", background: "#f8f7f2" }}>
    <header className="site-header"><div className="header-inner"><Link href="/" className="brand"><span className="brand-mark">A</span>AfriBridge Commerce</Link><span style={{ fontSize: 13, color: "#68756e" }}>Administrator: {session.user.name || session.user.email}</span></div></header>
    <section className="section">
      <p className="section-kicker">PLATFORM CONTROL CENTRE</p><h1 style={{ fontSize: 40, letterSpacing: -1.7, margin: "8px 0" }}>Admin overview</h1>
      <p style={{ color: "#68756e", lineHeight: 1.7 }}>Marketplace activity, moderation queues and operational records in one place.</p>
      <AdminNav />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 14 }}>
        {cards.map(([label, value, href]) => <Link key={label} href={href} style={{ background: "#fff", border: "1px solid #e8e9e2", borderRadius: 16, padding: 20, textDecoration: "none", color: "inherit" }}><span style={{ color: "#68756e", fontSize: 12 }}>{label}</span><strong style={{ display: "block", fontSize: 32, letterSpacing: -1, marginTop: 9 }}>{Number(value).toLocaleString("en-GB")}</strong><span style={{ display: "block", color: "#176b4b", fontSize: 12, fontWeight: 700, marginTop: 12 }}>Manage →</span></Link>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 18, marginTop: 22 }}>
        <article style={{ background: "#fff", border: "1px solid #e8e9e2", borderRadius: 16, padding: 22 }}>
          <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Payment volume recorded</h2>
          {paid.rows.length ? paid.rows.map(row => <p key={row.currency} style={{ fontSize: 22, fontWeight: 800, margin: "8px 0" }}>{new Intl.NumberFormat("en-GB", { style: "currency", currency: row.currency.trim() }).format(Number(row.total) / 100)} <small style={{ fontSize: 11, color: "#68756e" }}>{row.currency.trim()} captured</small></p>) : <p style={{ color: "#68756e", fontSize: 13 }}>No successfully recorded payments yet.</p>}
          <p style={{ color: "#8a6b45", fontSize: 12, lineHeight: 1.6 }}>Figures reflect verified payment records; they are not a payout or accounting ledger.</p>
        </article>
        <article style={{ background: "#fff", border: "1px solid #e8e9e2", borderRadius: 16, padding: 22 }}>
          <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Quick actions</h2>
          <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
            <Link href="/admin/users" style={{ color: "#176b4b", fontWeight: 700 }}>Manage user accounts →</Link>
            <Link href="/admin/listings" style={{ color: "#176b4b", fontWeight: 700 }}>Moderate product listings →</Link>
            <Link href="/admin/merchants" style={{ color: "#176b4b", fontWeight: 700 }}>Review merchant applications →</Link>
            <Link href="/admin/orders" style={{ color: "#176b4b", fontWeight: 700 }}>Inspect orders and payments →</Link>
          </div>
        </article>
      </div>
      <section style={{ marginTop: 28, background: "#fff", border: "1px solid #e8e9e2", borderRadius: 16, padding: 22 }}>
        <h2 style={{ fontSize: 19, margin: "0 0 14px" }}>Recent administrator activity</h2>
        {recent.rows.length ? <div style={{ display: "grid", gap: 0 }}>{recent.rows.map((item, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", padding: "12px 0", borderTop: "1px solid #eef0ea" }}><span style={{ fontSize: 13, fontWeight: 700 }}>{item.action.replaceAll("_", " ")}</span><span style={{ fontSize: 12, color: "#68756e" }}>{item.entity_type} · {new Date(item.created_at).toLocaleString("en-GB")}</span></div>)}</div> : <p style={{ color: "#68756e", fontSize: 13 }}>No administrative actions recorded yet.</p>}
      </section>
    </section>
  </main>;
}
