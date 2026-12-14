import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Hermes Hosting", description: "User-controlled local agent runtime and self-hosting controls" };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }
