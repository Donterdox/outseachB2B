"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { Contact, ContactCategory, PipelineStage } from "@/lib/supabase/types";
import { CATEGORY_LABELS, STAGE_LABELS } from "@/lib/constants";
import { deleteContact, setOptedOut } from "./actions";

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-slate-100 text-slate-600",
  sent: "bg-emerald-100 text-emerald-700",
  failed: "bg-rose-100 text-rose-700",
  unsubscribed: "bg-amber-100 text-amber-700",
};

export function ContactsView({ contacts }: { contacts: Contact[] }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ContactCategory | "">("");
  const [stage, setStage] = useState<PipelineStage | "">("");
  const [tier, setTier] = useState<string>("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (q && !c.shop_name.toLowerCase().includes(q)) return false;
      if (category && c.category !== category) return false;
      if (stage && c.stage !== stage) return false;
      if (tier && String(c.tier ?? "") !== tier) return false;
      return true;
    });
  }, [contacts, search, category, stage, tier]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อร้าน…"
          className="min-w-[200px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ContactCategory | "")}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">ทุกหมวด</option>
          {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={stage}
          onChange={(e) => setStage(e.target.value as PipelineStage | "")}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">ทุก stage</option>
          {Object.entries(STAGE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">ทุก tier</option>
          <option value="1">Tier 1</option>
          <option value="2">Tier 2</option>
          <option value="3">Tier 3</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">ร้าน</th>
              <th className="px-3 py-2">หมวด / Tier</th>
              <th className="px-3 py-2">ติดต่อ</th>
              <th className="px-3 py-2">Stage</th>
              <th className="px-3 py-2">Email / SMS</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                  ไม่มีร้านที่ตรงเงื่อนไข
                </td>
              </tr>
            )}
            {filtered.map((c) => (
              <tr key={c.id} className={c.opted_out ? "opacity-50" : ""}>
                <td className="px-3 py-2">
                  <div className="font-medium text-slate-900">{c.shop_name}</div>
                  {c.opted_out && (
                    <span className="text-xs text-amber-600">opted out</span>
                  )}
                </td>
                <td className="px-3 py-2 text-slate-600">
                  {c.category ? CATEGORY_LABELS[c.category] : "—"}
                  {c.tier ? <span className="ml-1 text-xs text-slate-400">·T{c.tier}</span> : null}
                </td>
                <td className="px-3 py-2 text-slate-600">
                  <div>{c.phone ?? "—"}</div>
                  <div className="text-xs text-slate-400">{c.email ?? ""}</div>
                </td>
                <td className="px-3 py-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                    {STAGE_LABELS[c.stage]}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <span className={`rounded px-1.5 py-0.5 text-xs ${STATUS_BADGE[c.email_status]}`}>
                      ✉ {c.email_status}
                    </span>
                    <span className={`rounded px-1.5 py-0.5 text-xs ${STATUS_BADGE[c.sms_status]}`}>
                      ✆ {c.sms_status}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="flex justify-end gap-2 text-xs">
                    <Link href={`/contacts/${c.id}/edit`} className="text-brand hover:underline">
                      แก้ไข
                    </Link>
                    <button
                      onClick={() =>
                        startTransition(() => setOptedOut(c.id, !c.opted_out))
                      }
                      disabled={pending}
                      className="text-amber-600 hover:underline"
                    >
                      {c.opted_out ? "เปิดรับ" : "opt-out"}
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`ลบ ${c.shop_name}?`))
                          startTransition(() => deleteContact(c.id));
                      }}
                      disabled={pending}
                      className="text-rose-600 hover:underline"
                    >
                      ลบ
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-400">แสดง {filtered.length} จาก {contacts.length} ร้าน</p>
    </div>
  );
}
