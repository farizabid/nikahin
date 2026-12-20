"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/budget", label: "Rencana Budget", icon: Wallet },
  { href: "/pengeluaran", label: "Pengeluaran", icon: Receipt },
] as const;

export function BudgetSectionTabs() {
  const pathname = usePathname();

  return (
    <div className="relative z-10 flex items-center">
      <nav
        aria-label="Submenu Budget dan Pengeluaran"
        className="inline-flex items-center gap-1 rounded-full border border-brand-primary/12 bg-surface-card/95 p-1 shadow-sm"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors",
                active
                  ? "bg-brand-primary text-white shadow-sm"
                  : "text-ink-secondary hover:bg-brand-tint hover:text-brand-primary",
              )}
            >
              <Icon
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  active ? "text-brand-accent-light" : "text-current",
                )}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
