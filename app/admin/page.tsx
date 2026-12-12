"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Sparkles } from "lucide-react";
import { AdminShell } from "@/components/admin-nav";
import type { DemoAuditLog } from "@/lib/demo-data/types";
import {
  adminListAuditLogs,
  adminListMerchants,
  adminListOrders,
  adminListProducts,
  adminListUsers,
  formatMoney,
  getSeedStatus,
  seedMarketplaceToFirestore,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

export default function AdminOverviewPage() {
  const router = useRouter();
  const { authReady, firebaseUser, isAdmin } = useFirebase();

  const [stats, setStats] = useState({
    users: 0,
    merchants: 0,
    products: 0,
    orders: 0,
    revenueMinor: 0,
  });
  const [logs, setLogs] = useState<DemoAuditLog[]>([]);
  const [seeded, setSeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [u, m, p, o, l, s] = await Promise.all([
        adminListUsers(),
        adminListMerchants(),
        adminListProducts(),
        adminListOrders(),
        adminListAuditLogs(),
        getSeedStatus(),
      ]);
      const revenueMinor = o
        .filter((ord) => ord.paymentStatus === "succeeded")
        .reduce((sum, ord) => sum + ord.totalAmountMinor, 0);

      setStats({
        users: u.length,
        merchants: m.length,
        products: p.length,
        orders: o.length,
        revenueMinor,
      });
      setLogs(l.slice(0, 8));
      setSeeded(s.seeded);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && !firebaseUser) {
      router.replace("/sign-in?next=/admin");
    }
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) {
      void loadOverview();
    } else if (authReady) {
      setLoading(false);
    }
  }, [authReady, firebaseUser, isAdmin, loadOverview]);

  async function handleSeed() {
    if (!firebaseUser) return;
    setSeeding(true);
    setSeedNotice(null);
    try {
      const res = await seedMarketplaceToFirestore(firebaseUser.uid);
      setSeedNotice(
        `Seeded ${res.productsAdded} products, ${res.usersAdded} test users, and ${res.ordersAdded} Stripe orders.`,
      );
      await loadOverview();
    } catch (err) {
      setSeedNotice(err instanceof Error ? err.message : "Seeding failed.");
    } finally {
      setSeeding(false);
    }
  }

  if (!authReady || !firebaseUser) {
    return (
      <AdminShell title="Platform Overview" subtitle="Loading console…">
        <div className="h-40 skeleton-line rounded-2xl" />
      </AdminShell>
    );
  }

  if (!isAdmin) {
    return (
      <AdminShell
        title="Administrator Access Required"
        subtitle="Only verified administrator accounts can access platform operations."
      >
        <div className="surface-card p-8 space-y-4">
          <p className="text-sm text-[#5c6a61]">
            Signed in as <strong>{firebaseUser.email}</strong>. Sign in with the
            verified administrator Google account or return to the Buyer Store.
          </p>
          <Link href="/dashboard" className="btn btn-primary">
            Go to Buyer Store
          </Link>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Marketplace Operations"
      subtitle="Live Firestore metrics, Stripe order volume, and one-click test seeding."
    >
      <div className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-[#176b4b] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-[#14211a]">
              {seeded
                ? "Firestore test catalogue and users are populated"
                : "Seed Firestore with 18 test products & 10 test users"}
            </p>
            <p className="text-xs text-[#5c6a61]">
              Idempotent batch seeding of categories, buyers, approved workshops,
              18 products, and sample Stripe orders.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={seeding}
          onClick={handleSeed}
          className="btn btn-primary shrink-0"
        >
          {seeding ? "Seeding…" : "Seed Test Products & Users"}
        </button>
      </div>

      {seedNotice && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#eef7f0] border border-[#cfe5d4] text-[#176b4b] text-sm flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{seedNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 skeleton-line rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-card p-5">
            <p className="text-xs text-[#5c6a61]">Users</p>
            <p className="mt-1 text-3xl font-extrabold num text-[#14211a]">
              {stats.users}
            </p>
          </div>
          <div className="surface-card p-5">
            <p className="text-xs text-[#5c6a61]">Workshops</p>
            <p className="mt-1 text-3xl font-extrabold num text-[#14211a]">
              {stats.merchants}
            </p>
          </div>
          <div className="surface-card p-5">
            <p className="text-xs text-[#5c6a61]">Products</p>
            <p className="mt-1 text-3xl font-extrabold num text-[#14211a]">
              {stats.products}
            </p>
          </div>
          <div className="surface-card p-5">
            <p className="text-xs text-[#5c6a61]">Paid Stripe Volume</p>
            <p className="mt-1 text-3xl font-extrabold num text-[#176b4b]">
              {formatMoney(stats.revenueMinor, "GBP")}
            </p>
          </div>
        </div>
      )}

      <div className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(20,33,26,0.09)]">
          <h2 className="text-base font-bold text-[#14211a]">
            Recent Operational Audit Logs
          </h2>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-sm text-[#5c6a61]">
            No audit entries recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-[rgba(20,33,26,0.07)]">
            {logs.map((log) => (
              <div
                key={log.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#14211a]">
                    {log.action}
                  </span>
                  {log.summary && (
                    <span className="text-[#5c6a61] ml-2">· {log.summary}</span>
                  )}
                </div>
                <span className="num text-[#5c6a61]">
                  {new Date(log.createdAt).toLocaleString("en-GB")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
