-- งานค้นหา (background job) — แยกการประมวลผลออกจาก HTTP request ของเบราว์เซอร์
-- enqueue route สร้าง row (queued) แล้ว trigger processor → ออกจากหน้า/รีโหลดได้ งานไม่หลุด

create table if not exists public.research_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  params      jsonb not null default '{}'::jsonb,  -- {category, area, keywords, limit}
  status      text not null default 'queued'
              check (status in ('queued','running','done','error')),
  found       integer,
  inserted    integer,
  duplicates  integer,
  error       text,
  created_at  timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists research_jobs_owner_idx  on public.research_jobs(owner_id);
create index if not exists research_jobs_status_idx on public.research_jobs(status);

alter table public.research_jobs enable row level security;

-- เจ้าของสร้าง (enqueue) และอ่าน (poll) ของตัวเองได้
-- การ "อัปเดตสถานะ" ทำโดย processor ที่ใช้ service-role (ข้าม RLS) จึงไม่ต้องมี update policy
drop policy if exists "jobs owner select" on public.research_jobs;
create policy "jobs owner select" on public.research_jobs
  for select using (auth.uid() = owner_id);
drop policy if exists "jobs owner insert" on public.research_jobs;
create policy "jobs owner insert" on public.research_jobs
  for insert with check (auth.uid() = owner_id);
