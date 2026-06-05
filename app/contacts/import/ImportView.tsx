"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ContactCategory } from "@/lib/supabase/types";
import { CATEGORY_LABELS } from "@/lib/constants";
import { importContacts, type ImportRow } from "../actions";

// field ที่ map ได้ (key ของ ImportRow)
const FIELDS = [
  { key: "shop_name", label: "ชื่อร้าน *" },
  { key: "category", label: "หมวด" },
  { key: "phone", label: "เบอร์โทร" },
  { key: "email", label: "อีเมล" },
  { key: "website", label: "เว็บไซต์" },
  { key: "address", label: "ที่อยู่" },
  { key: "notes", label: "โน้ต" },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

const CATEGORY_VALUES = Object.keys(CATEGORY_LABELS) as ContactCategory[];

// CSV parser แบบรองรับ quoted field และ comma ในเครื่องหมายคำพูด
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
  }
  return rows;
}

function guessCategory(raw: string): ContactCategory | null {
  const v = raw.trim().toLowerCase();
  if (CATEGORY_VALUES.includes(v as ContactCategory)) return v as ContactCategory;
  return null;
}

export function ImportView() {
  const router = useRouter();
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<FieldKey, number>>(
    {} as Record<FieldKey, number>,
  );
  const [result, setResult] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(String(reader.result ?? ""));
      if (parsed.length === 0) return;
      const [head, ...rest] = parsed;
      setHeaders(head);
      setDataRows(rest);
      setResult(null);

      // เดา mapping จากชื่อ header
      const auto = {} as Record<FieldKey, number>;
      head.forEach((h, idx) => {
        const k = h.trim().toLowerCase();
        if (/(ชื่อ|name|shop|ร้าน)/.test(k) && auto.shop_name == null) auto.shop_name = idx;
        else if (/(หมวด|category|type)/.test(k)) auto.category = idx;
        else if (/(เบอร์|phone|tel|มือถือ)/.test(k)) auto.phone = idx;
        else if (/(email|อีเมล|mail)/.test(k)) auto.email = idx;
        else if (/(web|เว็บ|url|site)/.test(k)) auto.website = idx;
        else if (/(address|ที่อยู่)/.test(k)) auto.address = idx;
        else if (/(note|โน้ต|หมายเหตุ)/.test(k)) auto.notes = idx;
      });
      setMapping(auto);
    };
    reader.readAsText(file, "utf-8");
  }

  const shopNameMapped = mapping.shop_name != null;

  function buildRows(): ImportRow[] {
    return dataRows.map((cells) => {
      const get = (k: FieldKey) =>
        mapping[k] != null ? (cells[mapping[k]]?.trim() ?? "") : "";
      const categoryRaw = get("category");
      return {
        shop_name: get("shop_name"),
        category: categoryRaw ? guessCategory(categoryRaw) : null,
        phone: get("phone") || null,
        email: get("email") || null,
        website: get("website") || null,
        address: get("address") || null,
        notes: get("notes") || null,
      };
    });
  }

  function doImport() {
    const rows = buildRows().filter((r) => r.shop_name);
    if (rows.length === 0) {
      setResult("ไม่มีแถวที่มีชื่อร้าน");
      return;
    }
    startTransition(async () => {
      try {
        const res = await importContacts(rows);
        setResult(`นำเข้าสำเร็จ ${res.inserted} ร้าน · ข้าม/ซ้ำ ${res.skipped}`);
        setTimeout(() => router.push("/contacts"), 1200);
      } catch (err) {
        setResult(`ผิดพลาด: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
  }

  const preview = headers.length ? buildRows().slice(0, 5) : [];

  return (
    <div className="space-y-5">
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={onFile}
        className="block text-sm"
      />

      {headers.length > 0 && (
        <>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">จับคู่คอลัมน์</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <label key={f.key} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-slate-600">{f.label}</span>
                  <select
                    value={mapping[f.key] ?? ""}
                    onChange={(e) =>
                      setMapping((m) => {
                        const next = { ...m };
                        if (e.target.value === "") delete next[f.key];
                        else next[f.key] = Number(e.target.value);
                        return next;
                      })
                    }
                    className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                  >
                    <option value="">— ไม่ใช้ —</option>
                    {headers.map((h, idx) => (
                      <option key={idx} value={idx}>
                        {h || `คอลัมน์ ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {!shopNameMapped && (
              <p className="mt-3 text-sm text-rose-600">ต้องจับคู่ "ชื่อร้าน" ก่อนนำเข้า</p>
            )}
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  {FIELDS.map((f) => (
                    <th key={f.key} className="px-3 py-2">
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2">{r.shop_name || <span className="text-rose-400">—</span>}</td>
                    <td className="px-3 py-2">{r.category ?? "—"}</td>
                    <td className="px-3 py-2">{r.phone ?? "—"}</td>
                    <td className="px-3 py-2">{r.email ?? "—"}</td>
                    <td className="px-3 py-2">{r.website ?? "—"}</td>
                    <td className="px-3 py-2">{r.address ?? "—"}</td>
                    <td className="px-3 py-2">{r.notes ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={doImport}
              disabled={!shopNameMapped || pending}
              className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-fg disabled:opacity-40"
            >
              {pending ? "กำลังนำเข้า…" : `นำเข้า ${dataRows.length} แถว`}
            </button>
            {result && <span className="text-sm text-slate-600">{result}</span>}
          </div>
        </>
      )}
    </div>
  );
}
