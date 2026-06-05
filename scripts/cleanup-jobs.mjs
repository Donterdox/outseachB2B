// เคลียร์ job ที่ค้าง running/queued เกิน 5 นาที (เช่นโดน restart ระหว่างทาง) → mark error
// รัน: node scripts/cleanup-jobs.mjs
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

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
const { data, error } = await db
  .from("research_jobs")
  .update({ status: "error", error: "ยกเลิก (ค้างเกิน 5 นาที / โดน restart)", finished_at: new Date().toISOString() })
  .in("status", ["queued", "running"])
  .lt("created_at", cutoff)
  .select("id");

if (error) console.log("ERROR:", error.message);
else console.log(`เคลียร์ job ค้าง ${data?.length ?? 0} รายการ`);
