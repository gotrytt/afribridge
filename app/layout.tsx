import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "AfriBridge Commerce | African products, connected to the world", description: "Discover distinctive products from Nigerian makers and businesses, for diaspora buyers around the world." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
