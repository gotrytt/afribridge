"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { AdminShell } from "@/components/admin-nav";
import type { AppRole, DemoUser } from "@/lib/demo-data/types";
import {
  adminListUsers,
  adminUpdateUserRoles,
  seedMarketplaceToFirestore,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

export default function AdminUsersPage() {
  const router = useRouter();
  const { authReady, firebaseUser, isAdmin } = useFirebase();

  const [users, setUsers] = useState<DemoUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await adminListUsers());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && !firebaseUser) router.replace("/sign-in?next=/admin/users");
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) void loadUsers();
    else if (authReady) setLoading(false);
  }, [authReady, firebaseUser, isAdmin, loadUsers]);

  async function toggleRole(user: DemoUser, role: AppRole) {
    const has = user.roles.includes(role);
    const next: AppRole[] = has
      ? user.roles.filter((r) => r !== role)
      : [...user.roles, role];
    await adminUpdateUserRoles(user.id, next);
    await loadUsers();
  }

  async function handleSeed() {
    if (!firebaseUser) return;
    setSeeding(true);
    setNotice(null);
    try {
      const res = await seedMarketplaceToFirestore(firebaseUser.uid);
      setNotice(
        `Seeded ${res.usersAdded} test users and ${res.productsAdded} products into Firestore.`,
      );
      await loadUsers();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <AdminShell
      title="Users & Seed Accounts"
      subtitle="Manage user roles and populate test buyers and Nigerian merchants in Firestore."
    >
      {isAdmin && (
        <div className="flex items-center justify-between gap-4 surface-card p-4">
          <p className="text-sm text-[#5c6a61]">
            Showing <strong className="num text-[#14211a]">{users.length}</strong>{" "}
            registered & seeded accounts
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="btn btn-primary"
          >
            {seeding ? "Seeding…" : "Seed Test Users & Products"}
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#eef7f0] border border-[#cfe5d4] text-[#176b4b] text-sm flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="h-56 skeleton-line rounded-2xl" />
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[rgba(20,33,26,0.09)] text-xs text-[#5c6a61]">
                <th className="px-5 py-3.5 font-semibold">Name</th>
                <th className="px-5 py-3.5 font-semibold">Email</th>
                <th className="px-5 py-3.5 font-semibold">Roles</th>
                <th className="px-5 py-3.5 font-semibold text-right">
                  Toggle Access
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(20,33,26,0.07)]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#faf9f6]">
                  <td className="px-5 py-3.5 font-semibold text-[#14211a]">
                    {u.name}
                  </td>
                  <td className="px-5 py-3.5 text-[#5c6a61]">{u.email}</td>
                  <td className="px-5 py-3.5 text-xs text-[#14211a] capitalize">
                    {u.roles.join(" · ")}
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                    {(["buyer", "merchant", "admin"] as AppRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleRole(u, r)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                          u.roles.includes(r)
                            ? "bg-[#14211a] text-white border-[#14211a]"
                            : "bg-white text-[#5c6a61] border-[rgba(20,33,26,0.14)]"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
