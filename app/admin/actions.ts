"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { pool } from "@/lib/db";

export async function setAdminAccess(formData: FormData) {
  const session = await requireAdmin();
  const userId = String(formData.get("userId") || "").trim();
  const enabled = String(formData.get("enabled") || "") === "true";
  if (!userId || userId.length > 200 || userId === session.user.id && !enabled) return;
  if (enabled) {
    await pool.query("INSERT INTO user_roles(user_id,role) VALUES($1,'admin') ON CONFLICT DO NOTHING", [userId]);
  } else {
    await pool.query("DELETE FROM user_roles WHERE user_id=$1 AND role='admin'", [userId]);
  }
  await pool.query(
    "INSERT INTO audit_logs(actor_id,action,entity_type,metadata) VALUES($1,$2,'user',$3::jsonb)",
    [session.user.id, enabled ? "admin_access_granted" : "admin_access_revoked", JSON.stringify({ targetUserId: userId })]
  );
  revalidatePath("/admin");
  revalidatePath("/admin/users");
}

export async function moderateListing(formData: FormData) {
  const session = await requireAdmin();
  const productId = String(formData.get("productId") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !["draft", "published", "archived"].includes(status)) return;
  const updated = await pool.query<{ id: string; organization_id: string }>(
    `UPDATE products p SET status=$1,updated_at=now()
     FROM organizations o
     WHERE p.id=$2 AND o.id=p.organization_id
       AND ($1 <> 'published' OR o.status='approved')
     RETURNING p.id,p.organization_id`,
    [status, productId]
  );
  if (!updated.rowCount) return;
  await pool.query(
    "INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,'product',$4,$5::jsonb)",
    [session.user.id, updated.rows[0].organization_id, `admin_listing_${status}`, productId, JSON.stringify({ status })]
  );
  revalidatePath("/admin/listings");
  revalidatePath("/marketplace");
}

export async function setCategoryActive(formData: FormData) {
  const session = await requireAdmin();
  const categoryId = String(formData.get("categoryId") || "");
  const active = String(formData.get("active") || "") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(categoryId)) return;
  const result = await pool.query("UPDATE categories SET active=$1 WHERE id=$2 RETURNING id", [active, categoryId]);
  if (!result.rowCount) return;
  await pool.query(
    "INSERT INTO audit_logs(actor_id,action,entity_type,metadata) VALUES($1,$2,'category',$3::jsonb)",
    [session.user.id, active ? "category_activated" : "category_deactivated", JSON.stringify({ categoryId })]
  );
  revalidatePath("/admin");
  revalidatePath("/admin/listings");
  revalidatePath("/marketplace");
}
