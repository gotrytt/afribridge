"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LayoutDashboard, Package, ShieldCheck, Store, Users } from "lucide-react";
import { SignOutButton } from "./sign-out-button";

const ADMIN_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users & Seed", icon: Users },
  { href: "/admin/merchants", label: "Merchants", icon: Store },
  { href: "/admin/listings", label: "Products", icon: Package },
  { href: "/admin/orders", label: "Stripe Orders", icon: ShieldCheck },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin sections" className="flex flex-col gap-1">
      {ADMIN_ITEMS.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              active
                ? "bg-[#176b4b] text-white"
                : "text-[#5c6a61] hover:bg-[#ecebe4] hover:text-[#14211a]"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col">
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand-wordmark">
            Afri<span>Bridge</span>
          </Link>
          <nav className="nav-links" aria-label="Workspace switch">
            <Link href="/dashboard" className="nav-link">
              Buyer Store
            </Link>
            <Link href="/marketplace" className="nav-link">
              Marketplace
            </Link>
            <Link href="/merchant/dashboard" className="nav-link">
              Merchant Portal
            </Link>
            <Link href="/admin" className="nav-link active">
              Admin Console
            </Link>
          </nav>
          <SignOutButton />
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 grid lg:grid-cols-[240px_1fr] gap-8 items-start">
        <aside className="surface-card p-4 lg:sticky lg:top-24">
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-[#5c6a61]">
            Platform Console
          </p>
          <AdminNav />
        </aside>

        <section className="min-w-0 space-y-6">
          <div className="border-b border-[rgba(20,33,26,0.09)] pb-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              AfriBridge Operations
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#14211a]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-[#5c6a61]">{subtitle}</p>
          </div>
          {children}
        </section>
      </div>
    </div>
  );
}
