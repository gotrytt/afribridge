import type { Metadata } from "next";
import "./globals.css";
import { FirebaseProvider } from "@/lib/firebase/provider";
import { CartProvider } from "@/lib/cart/provider";
import { CartDrawer } from "@/components/cart-drawer";

export const metadata: Metadata = {
  title: "AfriBridge Commerce | Nigerian makers, delivered to the UK",
  description:
    "Discover curated Nigerian textiles, skincare, ceramics, pantry staples and leather goods with instant Stripe checkout.",
  openGraph: {
    title: "AfriBridge Commerce | Nigerian makers, delivered to the UK",
    description:
      "Discover curated Nigerian textiles, skincare, ceramics, pantry staples and leather goods with instant Stripe checkout.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <FirebaseProvider>
          <CartProvider>
            {children}
            <CartDrawer />
          </CartProvider>
        </FirebaseProvider>
      </body>
    </html>
  );
}
