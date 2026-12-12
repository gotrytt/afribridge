"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/admin-nav";
import type { DemoMerchant, MerchantStatus } from "@/lib/demo-data/types";
import {
  adminListMerchants,
  adminUpdateMerchantStatus,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

export default function AdminMerchantsPage() {
  const router = useRouter();
  const { authReady, firebaseUser, isAdmin } = useFirebase();
  const [merchants, setMerchants] = useState<DemoMerchant[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMerchants = useCallback(async () => {
    setLoading(true);
    try {
      setMerchants(await adminListMerchants());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && !firebaseUser)
      router.replace("/sign-in?next=/admin/merchants");
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) void loadMerchants();
    else if (authReady) setLoading(false);
  }, [authReady, firebaseUser, isAdmin, loadMerchants]);

  async function setStatus(merchantId: string, status: MerchantStatus) {
    if (!firebaseUser) return;
    await adminUpdateMerchantStatus(
      merchantId,
      status,
      `Status set to ${status} by administrator.`,
      firebaseUser.uid,
    );
    await loadMerchants();
  }

  return (
    <AdminShell
      title="Merchant Approvals"
      subtitle="Verify Nigerian maker workshops before their products appear in Stripe checkout."
    >
      {loading ? (
        <div className="h-56 skeleton-line rounded-2xl" />
      ) : (
        <div className="space-y-4">
          {merchants.map((m) => (
            <div
              key={m.id}
              className="surface-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <h2 className="text-base font-bold text-[#14211a]">{m.name}</h2>
                  <span className="text-xs font-semibold text-[#176b4b] capitalize">
                    {m.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-xs text-[#5c6a61]">
                  {m.city ?? "Nigeria"} · {m.contactEmail ?? "No email"}
                </p>
                <p className="text-xs text-[#5c6a61] max-w-2xl">
                  {m.description}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setStatus(m.id, "approved")}
                  className="btn btn-primary text-xs py-2"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => setStatus(m.id, "needs_information")}
                  className="btn btn-secondary text-xs py-2"
                >
                  Request Info
                </button>
                <button
                  type="button"
                  onClick={() => setStatus(m.id, "suspended")}
                  className="btn btn-secondary text-xs py-2"
                >
                  Suspend
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
