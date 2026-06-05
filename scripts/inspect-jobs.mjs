// อ่านสถานะ research_jobs ล่าสุด เพื่อดูว่า job ตายตรงไหน (debug เท่านั้น)
// รัน: node scripts/inspect-jobs.mjs
import fs from "fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, "")]),
);

const db = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);

const { data, error } = await db
  .from("research_jobs")
  .select("id,status,progress_step,progress_log,error,found,inserted,duplicates,created_at,finished_at")
  .order("created_at", { ascending: false })
  .limit(5);

if (error) {
  console.log("DB ERROR:", error.message);
  process.exit(1);
}
if (!data?.length) {
  console.log("ไม่มี research_jobs เลย");
  process.exit(0);
}

for (const j of data) {
  console.log("=".repeat(60));
  console.log("id        :", j.id);
  console.log("status    :", j.status);
  console.log("created   :", j.created_at);
  console.log("finished  :", j.finished_at ?? "(ยังไม่จบ)");
  console.log("found/ins :", j.found, "/", j.inserted, "| dup:", j.duplicates);
  console.log("error     :", j.error ?? "(none)");
  console.log("last step :", j.progress_step ?? "(none)");
  const log = Array.isArray(j.progress_log) ? j.progress_log : [];
  console.log(`log (${log.length}):`);
  for (const e of log.slice(-8)) console.log("    ", e.at, "—", e.msg);
}
