import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/rubik";
import "./globals.css";
import { CarMark } from "./icons.tsx";
import { testLinksEnabled } from "./test-mode.ts";

export const metadata: Metadata = {
  title: "Car Quote Compare",
  description: "Compare itemised, binding on-road car quotes from dealers in your city.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <header className="site-header">
          <div className="bar">
            <Link href="/" className="brand">
              <CarMark /> Car Quote Compare
            </Link>
            <nav>
              {testLinksEnabled() && <span className="badge warn">Test build</span>}
              <Link href="/">New request</Link>
              <Link href="/prices">Dealer prices</Link>
              {testLinksEnabled() && <Link href="/test/links">Test links</Link>}
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <div className="bar">
            <span>Itemised, all-in quotes for a named car, each with a date the price holds until.</span>
            <Link href="/privacy">Privacy notice</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
