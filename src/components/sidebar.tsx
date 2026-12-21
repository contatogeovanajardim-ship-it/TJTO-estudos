"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LogOut } from "lucide-react";
import { NAV } from "@/lib/nav";
import { Icon } from "./icon";

export function Sidebar({ systemName, userName, logout }: { systemName: string; userName: string; logout: () => Promise<void> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => (href === "/" || href === "/escritorio" ? pathname === href : pathname.startsWith(href));

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <span className="font-semibold">{systemName}</span>
        <button className="btn-ghost px-2" onClick={() => setOpen(true)} aria-label="Abrir menu">
          <Menu size={18} />
        </button>
      </header>

      {open && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-surface transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4">
          <span className="truncate text-[15px] font-semibold tracking-tight">{systemName}</span>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Fechar menu">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {NAV.map((group) => (
            <div key={group.title} className="mb-4">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{group.title}</div>
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm ${
                    isActive(item.href) ? "bg-accent-soft font-medium text-accent" : "text-ink-soft hover:bg-muted hover:text-ink"
                  }`}
                >
                  <Icon name={item.icon} size={16} strokeWidth={1.8} />
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm">
          <span className="truncate text-ink-soft">{userName}</span>
          <form action={logout}>
            <button className="text-ink-soft hover:text-ink" title="Sair" aria-label="Sair">
              <LogOut size={16} />
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
