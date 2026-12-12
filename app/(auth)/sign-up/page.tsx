import { Suspense } from "react";
import { AuthPortal } from "@/components/auth-portal";

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <AuthPortal initialMode="sign-up" />
    </Suspense>
  );
}
