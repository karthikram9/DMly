"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/inbox", label: "Inbox" },
  { href: "/dashboard/knowledge", label: "Knowledge Base" },
  { href: "/dashboard/simulator", label: "IG Simulator" },
] as const;

export function DashboardNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard navigation" className="flex flex-col gap-1.5">
      {NAV_ITEMS.map((item) => {
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-[10px] px-3.5 py-2.5 text-[14px] font-medium transition-colors duration-100 ease-out ${
              isActive
                ? "bg-[#16794C] text-white"
                : "text-[#202923] hover:bg-[#D3DDD5]/60"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
