import type { Metadata } from "next";
import { Crimson_Pro, Inter, Spline_Sans_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const crimsonPro = Crimson_Pro({
  variable: "--font-crimson-pro",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const splineSansMono = Spline_Sans_Mono({
  variable: "--font-spline-sans-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "DMly — AI Instagram Sales & Support Agent",
  description:
    "Multi-tenant AI Instagram Sales & Support Agent with grounded catalog, RAG, and HITL inbox.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${crimsonPro.variable} ${splineSansMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(sessionStorage.getItem("dmly_splash_seen")==="1"||window.matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.dataset.splashSeen="1";}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-[#F3F7F4] font-sans text-[#202923]">
        {children}
      </body>
    </html>
  );
}
