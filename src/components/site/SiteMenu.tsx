"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

/** Le menu du site sur téléphone et tablette : les ancres, puis les deux actions. */
export function SiteMenu({
  links,
  account,
  trial,
  labels,
}: {
  links: { href: string; label: string }[];
  account: { href: string; label: string };
  trial: string;
  labels: { open: string; close: string; nav: string };
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  const Icon = open ? X : Menu;
  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? labels.close : labels.open}
        onClick={() => setOpen((v) => !v)}
        className="grid h-10 w-10 place-items-center rounded-[10px] border-[1.5px] border-trait bg-white text-encre"
      >
        <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
      </button>
      {open && (
        <div id="site-menu" className="absolute inset-x-0 top-full border-b border-trait bg-papier px-5 pb-6 pt-2">
          <nav aria-label={labels.nav} className="flex flex-col">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-trait py-3.5 text-[17px] font-semibold text-encre"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-5 grid gap-3">
            <a href="/demo" className="btn-primary h-12 text-base">
              {trial}
            </a>
            <a href={account.href} className="btn-secondary h-12 text-base">
              {account.label}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
