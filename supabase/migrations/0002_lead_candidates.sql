-- AI lead research — คิวรออนุมัติ (human-in-the-loop)
-- AI หา candidate ร้านจากข้อมูลธุรกิจสาธารณะ → เก็บที่นี่ในสถานะ pending_review
-- ผู้ใช้กดอนุมัติ → ค่อยย้ายเข้าตาราง contacts (source = 'ai_research')
-- ไม่ auto-insert เข้า contacts และไม่ auto-ส่ง (กรอบ PDPA)

-- เพิ่ม 'ai_research' เป็น source ที่ถูกต้องใน contacts (มาจาก research ที่ "ผู้ใช้อนุมัติแล้ว")
alter table public.contacts drop constraint if exists contacts_source_check;
alter table public.contacts
  add constraint contacts_source_check
  check (source in ('manual','csv_import','ai_research'));

create table if not exists public.lead_candidates (
  id uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,

  shop_name     text not null,
  category      text,
  tier          smallint,
  website       text,
  public_phone  text,                 -- เฉพาะเบอร์ธุรกิจที่ร้านประกาศสาธารณะ
  public_email  text,                 -- เฉพาะอีเมลธุรกิจที่ร้านประกาศสาธารณะ
  social_links  jsonb not null default '[]'::jsonb,
  area          text,

  fit_score     smallint,             -- 0..100 ความเหมาะกับ ICP ของ Donterdox
  fit_reason    text,
  sources       jsonb not null default '[]'::jsonb,  -- array ของ URL อ้างอิงต่อข้อมูล

  research_query text,                -- query ที่ทำให้เจอ candidate นี้
  status        text not null default 'pending_review'
                check (status in ('pending_review','approved','rejected','duplicate')),
  approved_contact_id uuid references public.contacts(id) on delete set null,

  created_at    timestamptz not null default now()
);

create index if not exists lead_candidates_owner_idx  on public.lead_candidates(owner_id);
create index if not exists lead_candidates_status_idx on public.lead_candidates(status);

alter table public.lead_candidates enable row level security;

drop policy if exists "candidates owner all" on public.lead_candidates;
create policy "candidates owner all" on public.lead_candidates
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
