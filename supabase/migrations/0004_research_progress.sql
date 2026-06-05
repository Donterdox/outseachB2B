-- ความคืบหน้าระหว่างค้นสืบ (live progress) — processor เขียนเป็นระยะ, UI poll มาแสดง
alter table public.research_jobs
  add column if not exists progress_step text,                       -- สเต็ปล่าสุด (ข้อความ)
  add column if not exists progress_log  jsonb not null default '[]'::jsonb; -- [{at, msg}]
