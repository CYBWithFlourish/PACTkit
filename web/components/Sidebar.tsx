"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/docs", label: "Getting started" },
  { href: "/docs/policy", label: "Policy engine" },
  { href: "/docs/paykit", label: "Payment kit" },
  { href: "/docs/security", label: "Security" },
  { href: "/docs/deploy", label: "Deployment" },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="md:sticky md:top-6 md:self-start">
      <p className="mb-3 text-xs uppercase tracking-widest text-white/40">Reference</p>
      <ul className="space-y-1 text-sm">
        {items.map((item) => {
          const active = path === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`block border-l px-3 py-1.5 ${active ? "border-emerald text-emerald" : "border-transparent text-white/70 hover:text-white"}`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
