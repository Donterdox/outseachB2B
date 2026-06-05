"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  Channel,
  Contact,
  MessageTemplate,
} from "@/lib/supabase/types";
import { CATEGORY_LABELS } from "@/lib/constants";
import { renderTemplate, hasOptOut, OPTOUT_LINE_TH } from "@/lib/templates";

type JobResult = {
  contactId: string;
  shopName: string;
  results: { channel: Channel; status: string; error?: string }[];
};

const DEFAULT_EMAIL_SUBJECT =
  "ชวน {{shop_name}} ร่วมเป็นพาร์ทเนอร์ Donterdox (ฝากขาย ไม่มีต้นทุนสต็อก)";
const DEFAULT_EMAIL_BODY = `เรียนเจ้าของร้าน {{shop_name}}

Donterdox แบรนด์ดูแลช่องปากดีไซน์พรีเมียม อยากชวนร้านของคุณวางจำหน่ายแบบ
ฝากขาย — ไม่ต้องซื้อสต็อก เราดูแลการเติมและสรุปยอดให้

หากสนใจ ตอบกลับอีเมลนี้หรือทักไลน์เพื่อพูดคุยรายละเอียดได้เลยครับ
${OPTOUT_LINE_TH}

— ทีม Donterdox`;
const DEFAULT_SMS_BODY = `Donterdox ชวน {{shop_name}} ฝากขายสินค้าดูแลช่องปาก ไม่ต้องลงทุนสต็อก สนใจตอบกลับข้อความนี้ ${OPTOUT_LINE_TH}`;

function ensureOptOut(body: string, line: string): string {
  return hasOptOut(body) ? body : `${body.trimEnd()}\n${line}`;
}

export function ComposeView({
  contacts,
  templates,
}: {
  contacts: Contact[];
  templates: MessageTemplate[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [channels, setChannels] = useState<Channel[]>(["email"]);

  const [emailSubject, setEmailSubject] = useState(DEFAULT_EMAIL_SUBJECT);
  const [emailBody, setEmailBody] = useState(DEFAULT_EMAIL_BODY);
  const [smsBody, setSmsBody] = useState(DEFAULT_SMS_BODY);

  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<JobResult[] | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const emailTemplates = templates.filter((t) => t.channel === "email");
  const smsTemplates = templates.filter((t) => t.channel === "sms");

  const selectedContacts = useMemo(
    () => contacts.filter((c) => selected.has(c.id)),
    [contacts, selected],
  );

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleChannel(ch: Channel) {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch],
    );
  }

  function applyTemplate(t: MessageTemplate) {
    if (t.channel === "email") {
      if (t.subject) setEmailSubject(t.subject);
      setEmailBody(t.body);
    } else {
      setSmsBody(t.body);
    }
  }

  const preview = selectedContacts[0];

  async function handleSend() {
    setError(null);
    setResults(null);
    setSummary(null);

    if (selectedContacts.length === 0) {
      setError("เลือกร้านอย่างน้อย 1 ร้าน");
      return;
    }
    if (channels.length === 0) {
      setError("เลือกช่องทางอย่างน้อย 1 ช่องทาง");
      return;
    }

    const safeEmailBody = ensureOptOut(emailBody, OPTOUT_LINE_TH);
    const safeSmsBody = ensureOptOut(smsBody, OPTOUT_LINE_TH);

    const jobs = selectedContacts.map((c) => ({
      contactId: c.id,
      channels: channels.filter(
        (ch) => (ch === "email" && c.email) || (ch === "sms" && c.phone),
      ),
      email: channels.includes("email")
        ? {
            subject: renderTemplate(emailSubject, c),
            body: renderTemplate(safeEmailBody, c),
          }
        : undefined,
      sms: channels.includes("sms")
        ? { body: renderTemplate(safeSmsBody, c) }
        : undefined,
    }));

    setSending(true);
    try {
      const res = await fetch("/api/send-outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobs }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "ส่งไม่สำเร็จ");
      } else {
        setResults(data.results);
        setSummary(
          `ส่งสำเร็จ ${data.summary.sent} · ล้มเหลว ${data.summary.failed} · ข้าม ${data.summary.skipped}`,
        );
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  }

  const textarea = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono";

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      {/* เลือกร้าน */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">
            เลือกร้าน ({selected.size})
          </h2>
          <button
            onClick={() =>
              setSelected(
                selected.size === contacts.length
                  ? new Set()
                  : new Set(contacts.map((c) => c.id)),
              )
            }
            className="text-xs text-brand hover:underline"
          >
            {selected.size === contacts.length ? "ล้าง" : "เลือกทั้งหมด"}
          </button>
        </div>
        <div className="max-h-[520px] space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
          {contacts.length === 0 && (
            <p className="p-4 text-center text-sm text-slate-400">
              ยังไม่มีร้าน (ที่ไม่ได้ opt-out) — เพิ่มในหน้า Contacts ก่อน
            </p>
          )}
          {contacts.map((c) => (
            <label
              key={c.id}
              className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={selected.has(c.id)}
                onChange={() => toggle(c.id)}
                className="mt-1"
              />
              <span className="text-sm">
                <span className="font-medium text-slate-800">{c.shop_name}</span>
                <span className="ml-1 text-xs text-slate-400">
                  {c.category ? CATEGORY_LABELS[c.category] : ""}
                </span>
                <span className="block text-xs text-slate-400">
                  {c.email ? "✉" : "✗✉"} {c.phone ? "✆" : "✗✆"}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* ร่างข้อความ */}
      <div className="space-y-4">
        <div className="flex gap-4">
          {(["email", "sms"] as Channel[]).map((ch) => (
            <label key={ch} className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={channels.includes(ch)}
                onChange={() => toggleChannel(ch)}
              />
              {ch === "email" ? "Email" : "SMS"}
            </label>
          ))}
        </div>

        {channels.includes("email") && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-700">Email</h3>
              {emailTemplates.length > 0 && (
                <select
                  onChange={(e) => {
                    const t = emailTemplates.find((x) => x.id === e.target.value);
                    if (t) applyTemplate(t);
                  }}
                  defaultValue=""
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                >
                  <option value="">ใช้เทมเพลต…</option>
                  {emailTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <input
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="หัวข้ออีเมล"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)} rows={9} className={textarea} />
            {!hasOptOut(emailBody) && (
              <p className="text-xs text-amber-600">
                ⚠ ยังไม่มีบรรทัด opt-out — ระบบจะเติมให้อัตโนมัติก่อนส่ง
              </p>
            )}
          </div>
        )}

        {channels.includes("sms") && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-700">
                SMS <span className="text-xs font-normal text-slate-400">({smsBody.length} ตัวอักษร)</span>
              </h3>
              {smsTemplates.length > 0 && (
                <select
                  onChange={(e) => {
                    const t = smsTemplates.find((x) => x.id === e.target.value);
                    if (t) applyTemplate(t);
                  }}
                  defaultValue=""
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                >
                  <option value="">ใช้เทมเพลต…</option>
                  {smsTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <textarea value={smsBody} onChange={(e) => setSmsBody(e.target.value)} rows={4} className={textarea} />
            {!hasOptOut(smsBody) && (
              <p className="text-xs text-amber-600">
                ⚠ ยังไม่มีบรรทัด opt-out — ระบบจะเติมให้อัตโนมัติก่อนส่ง
              </p>
            )}
          </div>
        )}

        {/* preview ร้านแรก */}
        {preview && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">
              ตัวอย่างสำหรับ: {preview.shop_name}
            </h3>
            {channels.includes("email") && (
              <div className="mb-3 text-sm">
                <div className="font-medium">{renderTemplate(emailSubject, preview)}</div>
                <pre className="mt-1 whitespace-pre-wrap font-sans text-slate-600">
                  {renderTemplate(ensureOptOut(emailBody, OPTOUT_LINE_TH), preview)}
                </pre>
              </div>
            )}
            {channels.includes("sms") && (
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-600">
                {renderTemplate(ensureOptOut(smsBody, OPTOUT_LINE_TH), preview)}
              </pre>
            )}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={handleSend}
            disabled={sending}
            className="rounded-md bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-fg disabled:opacity-40"
          >
            {sending ? "กำลังส่ง…" : `ส่งถึง ${selected.size} ร้าน`}
          </button>
          {summary && <span className="text-sm text-slate-700">{summary}</span>}
          {error && <span className="text-sm text-rose-600">{error}</span>}
        </div>

        {results && (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">ร้าน</th>
                  <th className="px-3 py-2">ผล</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r.contactId}>
                    <td className="px-3 py-2">{r.shopName}</td>
                    <td className="px-3 py-2">
                      {r.results.map((x, i) => (
                        <span
                          key={i}
                          className={`mr-2 rounded px-1.5 py-0.5 text-xs ${
                            x.status === "sent"
                              ? "bg-emerald-100 text-emerald-700"
                              : x.status === "failed"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {x.channel}: {x.status}
                          {x.error ? ` (${x.error})` : ""}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
