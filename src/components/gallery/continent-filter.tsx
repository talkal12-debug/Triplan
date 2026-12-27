"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type Item = { id: string; continents: string[]; node: React.ReactNode };
type Option = { key: string; label: string; count: number };

/**
 * Continent chips above the ready-made plans. The cards are rendered on the server and
 * passed in; this only decides which to show. A plan that crosses continents shows under each.
 */
export function ContinentFilter({ items, options, allLabel, label }: { items: Item[]; options: Option[]; allLabel: string; label: string }) {
  const [active, setActive] = useState<string | null>(null);
  const shown = active ? items.filter((i) => i.continents.includes(active)) : items;
  const chip = (key: string | null, text: string, count: number) => (
    <button
      key={key ?? "all"}
      type="button"
      aria-pressed={active === key}
      onClick={() => setActive(key)}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active === key ? "border-primary bg-primary text-primary-foreground" : "border-foreground/20 bg-card hover:border-foreground/50",
      )}
    >
      {text}
      <span className={cn("tabular-nums", active === key ? "opacity-80" : "text-muted-foreground")}>{count}</span>
    </button>
  );
  return (
    <>
      <div role="group" aria-label={label} className="mt-6 flex flex-wrap gap-2">
        {chip(null, allLabel, items.length)}
        {options.map((o) => chip(o.key, o.label, o.count))}
      </div>
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2" aria-live="polite">
        {shown.map((i) => (
          <li key={i.id} className="flex flex-col gap-3 overflow-hidden rounded-md border bg-card p-5">
            {i.node}
          </li>
        ))}
      </ul>
    </>
  );
}
