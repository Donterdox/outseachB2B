"use client";

import { useTransition } from "react";
import Link from "next/link";
import type { Contact, PipelineStage } from "@/lib/supabase/types";
import { STAGE_ORDER, STAGE_LABELS, CATEGORY_LABELS } from "@/lib/constants";
import { updateStage } from "./actions";

const COLUMN_TINT: Record<PipelineStage, string> = {
  new: "border-t-slate-400",
  contacted: "border-t-sky-400",
  replied: "border-t-indigo-400",
  interested: "border-t-amber-400",
  onboarded: "border-t-emerald-500",
  rejected: "border-t-rose-400",
};

export function PipelineBoard({ contacts }: { contacts: Contact[] }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {STAGE_ORDER.map((stage) => {
        const items = contacts.filter((c) => c.stage === stage);
        return (
          <div
            key={stage}
            className={`min-w-[230px] flex-1 rounded-lg border border-t-4 border-slate-200 bg-slate-50 ${COLUMN_TINT[stage]}`}
          >
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-sm font-semibold text-slate-700">
                {STAGE_LABELS[stage]}
              </span>
              <span className="rounded-full bg-white px-2 text-xs text-slate-500">
                {items.length}
              </span>
            </div>
            <div className="space-y-2 px-2 pb-3">
              {items.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-md border border-slate-200 bg-white p-2.5 shadow-sm ${
                    c.opted_out ? "opacity-50" : ""
                  }`}
                >
                  <Link
                    href={`/contacts/${c.id}/edit`}
                    className="text-sm font-medium text-slate-800 hover:text-brand"
                  >
                    {c.shop_name}
                  </Link>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {c.category ? CATEGORY_LABELS[c.category] : "—"}
                    {c.tier ? ` · T${c.tier}` : ""}
                  </div>
                  <select
                    value={c.stage}
                    disabled={pending}
                    onChange={(e) =>
                      startTransition(() =>
                        updateStage(c.id, e.target.value as PipelineStage),
                      )
                    }
                    className="mt-2 w-full rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-xs text-slate-600"
                  >
                    {STAGE_ORDER.map((s) => (
                      <option key={s} value={s}>
                        → {STAGE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              {items.length === 0 && (
                <p className="px-2 py-6 text-center text-xs text-slate-300">ว่าง</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
