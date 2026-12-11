import Link from "next/link";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/admin-nav";
import { setAdminAccess } from "@/app/admin/actions";

export const dynamic = "force-dynamic";
type UserRow = { id: string; name: string; email: string; createdAt: Date; admin: boolean; merchant_count: string; order_count: string };
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q || "").trim().slice(0, 100);
  const values: string[] = [];
  let where = "";
  if (q) { values.push(`%${q}%`); where = "WHERE (u.name ILIKE $1 OR u.email ILIKE $1 OR u.id ILIKE $1)"; }
  const result = await pool.query<UserRow>(
    `SELECT u.id,u.name,u.email,u."createdAt",EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role='admin') AS admin,
      (SELECT count(*)::text FROM organization_members om WHERE om.user_id=u.id) AS merchant_count,
      (SELECT count(*)::text FROM orders o WHERE o.buyer_id=u.id) AS order_count
     FROM "user" u ${where} ORDER BY u."createdAt" DESC LIMIT 100`, values
  );
  return <main style={{ minHeight: "100vh", background: "#f8f7f2" }}><header className="site-header"><div className="header-inner"><Link href="/" className="brand"><span className="brand-mark">A</span>AfriBridge Commerce</Link><Link href="/admin">Admin overview</Link></div></header><section className="section">
    <p className="section-kicker">ACCOUNT ADMINISTRATION</p><h1 style={{ fontSize: 38, margin: "8px 0" }}>Users</h1><p style={{ color: "#68756e", lineHeight: 1.7 }}>Search registered accounts, review their marketplace activity and manage administrator access. Grant admin access only to trusted operators.</p><AdminNav />
    <form method="get" style={{ display: "flex", gap: 10, marginBottom: 18 }}><input name="q" defaultValue={q} placeholder="Search name, email or user ID" style={{ flex: 1, minWidth: 0, padding: 13, border: "1px solid #dfe4dc", borderRadius: 10 }} /><button className="btn btn-primary">Search</button></form>
    <div style={{ display: "grid", gap: 12 }}>{result.rows.map(user => <article key={user.id} style={{ background: "#fff", border: "1px solid #e8e9e2", borderRadius: 14, padding: 18, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}><div><strong>{user.name || "Unnamed user"}</strong><p style={{ color: "#68756e", fontSize: 13, margin: "5px 0" }}>{user.email}</p><p style={{ color: "#89938c", fontSize: 11, margin: 0 }}>Joined {new Date(user.createdAt).toLocaleDateString("en-GB")} · {user.merchant_count} merchant memberships · {user.order_count} buyer orders · {user.admin ? "Administrator" : "Standard account"}</p></div><form action={setAdminAccess}><input type="hidden" name="userId" value={user.id}/><input type="hidden" name="enabled" value={String(!user.admin)}/><button className={user.admin ? "btn btn-light" : "btn btn-primary"}>{user.admin ? "Revoke admin access" : "Grant admin access"}</button></form></article>)}
      {result.rows.length === 0 && <div style={{ background: "#fff", padding: 28, borderRadius: 14 }}>No matching users found.</div>}</div>
    <p style={{ color: "#89938c", fontSize: 12, marginTop: 16 }}>Showing up to 100 accounts. Account suspension, password resets and deletion are intentionally not exposed until session revocation and recovery workflows are in place.</p>
  </section></main>;
}
