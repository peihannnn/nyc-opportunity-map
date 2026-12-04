import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";

import { SiteHeader } from "@/components/site/SiteHeader";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NYC Opportunity Map",
  description:
    "Verified entry-level and student jobs with NYC government agencies, from the city's official open data and reviewed before publishing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} flex min-h-screen flex-col bg-slate-50 antialiased`}
      >
        <a
          href="#main-content"
          className="sr-only z-[1000] rounded-md bg-white px-4 py-2 font-medium text-blue-800 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to main content
        </a>

        <SiteHeader />

        <div id="main-content" className="flex-1">
          {children}
        </div>

        <footer className="mt-auto border-t border-slate-200 bg-white">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-slate-600 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <p>Credible NYC pathways, collected with care.</p>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap gap-x-5 gap-y-2"
            >
              <Link
                href="/data-sources"
                className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-4 hover:text-blue-900"
              >
                Data sources and limitations
              </Link>
              <Link
                href="/product"
                className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-4 hover:text-blue-900"
              >
                Product and engineering story
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
