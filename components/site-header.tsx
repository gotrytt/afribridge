"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart/provider";
import { useFirebase } from "@/lib/firebase/provider";

export function SiteHeader() {
  const pathname = usePathname();
  const { authReady, firebaseUser, isAdmin } = useFirebase();
  const { totalCount, openDrawer } = useCart();

  const links = [
    { href: "/marketplace", label: "Marketplace" },
    { href: "/concierge", label: "Concierge" },
    ...(firebaseUser
      ? [
          { href: "/dashboard", label: "Shop" },
          { href: "/dashboard/orders", label: "Orders" },
          {
            href: isAdmin ? "/admin" : "/merchant/dashboard",
            label: isAdmin ? "Admin" : "Merchant",
          },
        ]
      : [
          { href: "/merchant/apply", label: "Sell" },
        ]),
  ];

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand-wordmark">
          Afri<span>Bridge</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {links.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${active ? " active" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0">
          {!authReady ? (
            <span className="inline-block h-10 w-24 skeleton-line" />
          ) : firebaseUser || totalCount > 0 ? (
            <button
              type="button"
              onClick={openDrawer}
              className="btn btn-primary"
              aria-label={`Open shopping bag with ${totalCount} items`}
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>Bag</span>
              <span className="num">({totalCount})</span>
            </button>
          ) : (
            <Link href="/sign-in" className="btn btn-primary">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
