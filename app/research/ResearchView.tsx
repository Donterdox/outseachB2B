"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  ContactCategory,
  LeadCandidate,
  ProgressEntry,
  ResearchJob,
} from "@/lib/supabase/types";
import { CATEGORY_LABELS } from "@/lib/constants";
import { approveCandidate, rejectCandidate, getResearchJob } from "./actions";

function scoreColor(score: number | null): string {
  if (score == null) return "bg-slate-100 text-slate-500";
  if (score >= 75) return "bg-emerald-100 text-emerald-700";
  if (score >= 50) return "bg-amber-100 text-amber-700";
  return "bg-rose-100 text-rose-700";
}

const POLL_MS = 3000;

export function ResearchView({
  pending,
  latestJob,
}: {
  pending: LeadCandidate[];
  latestJob: ResearchJob | null;
}) {
  const router = useRouter();
  const [category, setCategory] = useState<ContactCategory | "">("");
  const [area, setArea] = useState("");
  const [keywords, setKeywords] = useState("");
  const [limit, setLimit] = useState(5);
  const [provider, setProvider] = useState<"gemini" | "claude">("gemini");

  // job ที่กำลังติดตามอยู่ (poll สถานะ) — ติดตามต่อเฉพาะ job ที่ยัง active และ "เพิ่ง" สร้าง
  // (ถ้า running/queued ค้างเกิน 10 นาที ถือว่าตาย เช่นโดน restart ระหว่างทาง → ไม่ resume)
  const STALE_MS = 10 * 60 * 1000;
  const initialActive =
    latestJob &&
    (latestJob.status === "queued" || latestJob.status === "running") &&
    Date.now() - new Date(latestJob.created_at).getTime() < STALE_MS
      ? latestJob.id
      : null;
  const [activeJobId, setActiveJobId] = useState<string | null>(initialActive);
  const [jobStatus, setJobStatus] = useState<ResearchJob["status"] | null>(
    initialActive ? latestJob!.status : null,
  );
  const [step, setStep] = useState<string | null>(
    initialActive ? (latestJob!.progress_step ?? null) : null,
  );
  const [log, setLog] = useState<ProgressEntry[]>(
    initialActive ? (latestJob!.progress_log ?? []) : [],
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [stalled, setStalled] = useState(false); // ค้างที่ queued นานผิดปกติ
  const [pendingAction, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastStep = useRef<string | null>(null); // สเต็ปล่าสุดที่เห็น (ใช้ตรวจค้าง)
  const stuckTicks = useRef(0); // จำนวน poll ที่สเต็ปไม่ขยับ

  const field = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm";
  const busy = activeJobId !== null;

  const stopPolling = useCallback(() => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  // poll สถานะ job ที่ติดตามอยู่
  useEffect(() => {
    if (!activeJobId) return;
    let cancelled = false;

    async function tick() {
      const job = await getResearchJob(activeJobId!);
      if (cancelled || !job) return;
      setJobStatus(job.status);
      setStep(job.progress_step ?? null);
      setLog(job.progress_log ?? []);
      // ตรวจงานค้าง: นับ poll ที่สเต็ปไม่ขยับ
      // - queued ไม่เริ่ม ~12 วิ (4 tick) → processor ไม่ทำงาน
      // - running แต่สเต็ปนิ่ง ~36 วิ (12 tick) → งานน่าจะตาย (เช่นโดน restart)
      if (job.status === "queued" || job.status === "running") {
        if (job.progress_step === lastStep.current) {
          stuckTicks.current += 1;
        } else {
          stuckTicks.current = 0;
          lastStep.current = job.progress_step ?? null;
        }
        const limit = job.status === "queued" ? 4 : 12;
        if (stuckTicks.current >= limit) setStalled(true);
      } else {
        stuckTicks.current = 0;
      }
      if (job.status === "done") {
        stopPolling();
        setActiveJobId(null);
        setMsg(
          `เสร็จแล้ว · พบ ${job.found ?? 0} · เพิ่มเข้าคิว ${job.inserted ?? 0} · ซ้ำ/ข้าม ${job.duplicates ?? 0}`,
        );
        router.refresh(); // โหลดคิวรอตรวจใหม่
      } else if (job.status === "error") {
        stopPolling();
        setActiveJobId(null);
        setErr(job.error ?? "ค้นหาไม่สำเร็จ");
      }
    }

    tick(); // เช็คทันทีหนึ่งครั้ง
    timer.current = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [activeJobId, router, stopPolling]);

  async function runResearch() {
    setErr(null);
    setMsg(null);
    setStalled(false);
    stuckTicks.current = 0;
    lastStep.current = null;
    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, area, keywords, limit, provider }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "สั่งงานไม่สำเร็จ");
        return;
      }
      setJobStatus("queued");
      setStep("เข้าคิวแล้ว…");
      setLog([]);
      setActiveJobId(data.jobId); // เริ่ม poll
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  const statusLabel =
    jobStatus === "queued"
      ? "เข้าคิวแล้ว…"
      : jobStatus === "running"
        ? "กำลังค้นสืบ…"
        : null;

  return (
    <div className="space-y-6">
      {/* ฟอร์มค้นหา */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">หมวด</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ContactCategory | "")}
              disabled={busy}
              className={field}
            >
              <option value="">ทุกหมวด (เน้น Tier 1)</option>
              {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">พื้นที่</label>
            <input
              value={area}
              onChange={(e) => setArea(e.target.value)}
              disabled={busy}
              placeholder="เช่น ทองหล่อ, เชียงใหม่"
              className={field}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">คีย์เวิร์ดเพิ่มเติม</label>
            <input
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              disabled={busy}
              placeholder="เช่น concept store, ของแต่งบ้าน"
              className={field}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">จำนวน (สูงสุด 25)</label>
            <input
              type="number"
              min={1}
              max={25}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              disabled={busy}
              className={field}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as "gemini" | "claude")}
            disabled={busy}
            title="เลือก AI ที่ใช้ค้นหา"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="gemini">AI: Gemini (ฟรี)</option>
            <option value="claude">AI: Claude (พรีเมียม)</option>
          </select>
          <button
            onClick={runResearch}
            disabled={busy}
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-fg disabled:opacity-40"
          >
            {busy ? (statusLabel ?? "กำลังทำงาน…") : "เริ่มค้นหา"}
          </button>
          {busy && (
            <span className="flex items-center gap-2 text-sm text-slate-600">
              <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />
              {step ?? statusLabel ?? "กำลังทำงาน…"}
            </span>
          )}
          {!busy && msg && <span className="text-sm text-slate-600">{msg}</span>}
          {!busy && err && <span className="text-sm text-rose-600">{err}</span>}
        </div>

        {busy && !stalled && (
          <p className="mt-1 text-xs text-slate-400">
            ออกจากหน้านี้ได้เลย งานทำต่อเบื้องหลัง — กลับมาดูผล/สถานะได้
          </p>
        )}

        {stalled && (
          <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
            <p className="font-medium">งานไม่คืบหน้านานผิดปกติ — processor อาจไม่เริ่ม/หยุดทำงาน (เช่นโดน restart)</p>
            <p className="mt-1">กด "ลองใหม่อีกครั้ง" ได้เลย หรือถ้าเป็นซ้ำ ๆ ให้ตรวจ (ดู error ที่ terminal ของ <code>npm run dev</code>):</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              <li><code>SUPABASE_SERVICE_ROLE_KEY</code> ตั้งใน <code>.env.local</code> แล้วหรือยัง (processor ใช้ตัวนี้)</li>
              <li><code>ANTHROPIC_API_KEY</code> ถูกต้องไหม</li>
              <li>รัน migration <code>0003</code> + <code>0004</code> แล้วหรือยัง</li>
            </ul>
            <button
              onClick={runResearch}
              className="mt-2 rounded-md border border-amber-400 bg-white px-3 py-1 font-medium text-amber-800 hover:bg-amber-100"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        )}

        {/* timeline ความคืบหน้า */}
        {busy && log.length > 0 && (
          <ol className="mt-3 max-h-40 space-y-1 overflow-y-auto rounded-md bg-slate-50 p-3 text-xs text-slate-500">
            {log.slice(-8).map((e, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-slate-300">
                  {new Date(e.at).toLocaleTimeString("th-TH", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
                <span>{e.msg}</span>
              </li>
            ))}
          </ol>
        )}

        <p className="mt-2 text-xs text-slate-400">
          ระบบดึงเฉพาะข้อมูลธุรกิจสาธารณะและอ้างอิงแหล่งทุกข้อมูล — โปรดตรวจทานก่อนอนุมัติ
        </p>
      </div>

      {/* คิวรอตรวจ */}
      <div>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">
          คิวรอตรวจ ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400">
            ยังไม่มี candidate รอตรวจ — ลองกด "เริ่มค้นหา" ด้านบน
          </p>
        ) : (
          <div className="space-y-3">
            {pending.map((c) => (
              <CandidateCard key={c.id} c={c} pending={pendingAction} start={startTransition} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CandidateCard({
  c,
  pending,
  start,
}: {
  c: LeadCandidate;
  pending: boolean;
  start: (cb: () => void) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">{c.shop_name}</span>
            <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${scoreColor(c.fit_score)}`}>
              fit {c.fit_score ?? "—"}
            </span>
            {c.category && (
              <span className="text-xs text-slate-400">
                {CATEGORY_LABELS[c.category]}
                {c.tier ? ` · T${c.tier}` : ""}
              </span>
            )}
          </div>
          {c.area && <div className="mt-0.5 text-xs text-slate-400">📍 {c.area}</div>}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => start(() => approveCandidate(c.id))}
            disabled={pending}
            className="rounded-md bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-fg disabled:opacity-40"
          >
            อนุมัติ → Contacts
          </button>
          <button
            onClick={() => start(() => rejectCandidate(c.id))}
            disabled={pending}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            ปฏิเสธ
          </button>
        </div>
      </div>

      {c.fit_reason && <p className="mt-2 text-sm text-slate-600">{c.fit_reason}</p>}

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {c.website && (
          <a href={c.website} target="_blank" rel="noreferrer" className="text-brand hover:underline">
            🌐 {c.website}
          </a>
        )}
        {c.public_phone && <span>✆ {c.public_phone}</span>}
        {c.public_email && <span>✉ {c.public_email}</span>}
        {c.social_links?.map((l, i) => (
          <a key={i} href={l.url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
            {l.type}
          </a>
        ))}
      </div>

      {c.sources?.length > 0 && (
        <div className="mt-2 border-t border-slate-100 pt-2">
          <span className="text-xs text-slate-400">แหล่งอ้างอิง: </span>
          {c.sources.map((s, i) => (
            <a
              key={i}
              href={s}
              target="_blank"
              rel="noreferrer"
              className="mr-2 text-xs text-slate-400 underline hover:text-slate-600"
            >
              [{i + 1}]
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
