"use client";

import { useState } from "react";

export function PayOrderButton({ orderId, enabled }: { orderId: string; enabled: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function pay() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "Unable to start checkout.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start checkout.");
      setPending(false);
    }
  }

  return <div>
    <button className="btn btn-primary" disabled={pending || !enabled} onClick={pay}>
      {!enabled ? "Stripe test mode not configured" : pending ? "Opening secure checkout…" : "Pay securely with Stripe"}
    </button>
    {!enabled && <p style={{ fontSize: 12, color: "#68756e", marginTop: 6 }}>Add a Stripe test secret key to enable checkout.</p>}
    {error && <p role="alert" style={{ fontSize: 12, color: "#b42318", marginTop: 6 }}>{error}</p>}
  </div>;
}
