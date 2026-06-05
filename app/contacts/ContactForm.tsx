"use client";

import { useState } from "react";
import Link from "next/link";
import type { Contact, SocialLink } from "@/lib/supabase/types";
import { CATEGORY_LABELS, STAGE_LABELS } from "@/lib/constants";

type Props = {
  contact?: Contact;
  action: (fd: FormData) => Promise<void>;
};

const field = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm";
const label = "block text-sm font-medium text-slate-700 mb-1";

export function ContactForm({ contact, action }: Props) {
  const [links, setLinks] = useState<SocialLink[]>(contact?.social_links ?? []);

  return (
    <form action={action} className="max-w-2xl space-y-4">
      <input type="hidden" name="social_links" value={JSON.stringify(links)} />

      <div>
        <label className={label}>ชื่อร้าน *</label>
        <input
          name="shop_name"
          required
          defaultValue={contact?.shop_name ?? ""}
          className={field}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={label}>หมวด</label>
          <select name="category" defaultValue={contact?.category ?? ""} className={field}>
            <option value="">— เลือกหมวด —</option>
            {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-400">เว้นว่าง tier จะถูกจัดให้อัตโนมัติ</p>
        </div>
        <div>
          <label className={label}>Tier (1–3)</label>
          <input
            name="tier"
            type="number"
            min={1}
            max={3}
            defaultValue={contact?.tier ?? ""}
            className={field}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={label}>เบอร์โทร</label>
          <input name="phone" defaultValue={contact?.phone ?? ""} className={field} />
        </div>
        <div>
          <label className={label}>อีเมล</label>
          <input
            name="email"
            type="email"
            defaultValue={contact?.email ?? ""}
            className={field}
          />
        </div>
      </div>

      <div>
        <label className={label}>เว็บไซต์</label>
        <input name="website" defaultValue={contact?.website ?? ""} className={field} />
      </div>

      <div>
        <label className={label}>ที่อยู่</label>
        <input name="address" defaultValue={contact?.address ?? ""} className={field} />
      </div>

      <div>
        <label className={label}>โซเชียล / ลิงก์ (Line, IG, FB…)</label>
        <div className="space-y-2">
          {links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={l.type}
                onChange={(e) =>
                  setLinks(links.map((x, j) => (j === i ? { ...x, type: e.target.value } : x)))
                }
                placeholder="line / ig / fb"
                className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
              <input
                value={l.url}
                onChange={(e) =>
                  setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))
                }
                placeholder="https://…"
                className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => setLinks(links.filter((_, j) => j !== i))}
                className="px-2 text-rose-500"
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setLinks([...links, { type: "line", url: "" }])}
            className="text-sm text-brand hover:underline"
          >
            + เพิ่มลิงก์
          </button>
        </div>
      </div>

      {contact && (
        <div>
          <label className={label}>Stage</label>
          <select name="stage" defaultValue={contact.stage} className={field}>
            {Object.entries(STAGE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className={label}>โน้ต</label>
        <textarea
          name="notes"
          rows={3}
          defaultValue={contact?.notes ?? ""}
          className={field}
        />
      </div>

      <div className="flex gap-2 pt-2">
        <button
          type="submit"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-fg"
        >
          {contact ? "บันทึกการแก้ไข" : "เพิ่มร้าน"}
        </button>
        <Link
          href="/contacts"
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          ยกเลิก
        </Link>
      </div>
    </form>
  );
}
