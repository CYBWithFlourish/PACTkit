"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/docs", label: "Docs" },
  { href: "/demo", label: "Demo" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link href="/" className="flex items-center gap-3">
          <img src="/logo.jpg" alt="PACT Kit" className="h-9 w-9" />
          <span className="text-sm font-semibold tracking-wide">PACT Kit</span>
        </Link>
        <nav className="flex items-center gap-5 text-sm text-white/70">
          {links.map((link) => {
            const active = path === link.href || path.startsWith(`${link.href}/`);
            return (
              <Link key={link.href} href={link.href} className={active ? "text-emerald" : "hover:text-white"}>
                {link.label}
              </Link>
            );
          })}
          <a href="https://github.com/CYBWithFlourish/PACTkit" className="hover:text-white">
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
