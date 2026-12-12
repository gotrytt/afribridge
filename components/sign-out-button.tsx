"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useFirebase } from "@/lib/firebase/provider";

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const { signOutUser } = useFirebase();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    setPending(true);
    try {
      await signOutUser();
      router.push("/");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={pending}
      className={className ?? "btn btn-secondary"}
    >
      <LogOut className="w-4 h-4" aria-hidden="true" />
      <span>{pending ? "Signing out…" : "Sign out"}</span>
    </button>
  );
}
