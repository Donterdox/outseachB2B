-- Donterdox B2B Outreach — initial schema
-- ดู CLAUDE.md ข้อ 4 สำหรับรายละเอียด field
-- เปิด RLS ทุกตาราง และผูกกับ auth ของเจ้าของระบบ

-- ====================================================================
-- contacts: ร้านค้าเป้าหมาย + pipeline + สถานะ outreach
-- ====================================================================
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,

  shop_name        text not null,
  category         text,              -- 'lifestyle'|'pharmacy'|'personal_care'|'beauty_home'|'fmcg'|'household'|'other'
  tier             smallint,          -- 1 = ศักยภาพสูงสุด, 2, 3
  phone            text,
  email            text,
  social_links     jsonb not null default '[]'::jsonb, -- [{type:'line', url:''}]
  website          text,
  address          text,
  notes            text,

  -- pipeline
  stage            text not null default 'new'
                   check (stage in ('new','contacted','replied','interested','onboarded','rejected')),

  -- consent / outreach status
  email_status     text not null default 'pending'
                   check (email_status in ('pending','sent','failed','unsubscribed')),
  sms_status       text not null default 'pending'
                   check (sms_status in ('pending','sent','failed','unsubscribed')),
  email_sent_at    timestamptz,
  sms_sent_at      timestamptz,
  opted_out        boolean not null default false,
  source           text not null default 'manual'
                   check (source in ('manual','csv_import')),  -- ไม่มี 'scraped' โดยเจตนา

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists contacts_owner_idx   on public.contacts(owner_id);
create index if not exists contacts_stage_idx   on public.contacts(stage);
create index if not exists contacts_tier_idx    on public.contacts(tier);
create index if not exists contacts_category_idx on public.contacts(category);

-- ====================================================================
-- outreach_log: บันทึกการส่งทุกครั้ง (audit trail สำหรับ PDPA)
-- ====================================================================
create table if not exists public.outreach_log (
  id uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id   uuid references public.contacts(id) on delete cascade,
  channel      text not null check (channel in ('email','sms')),
  status       text not null check (status in ('sent','failed','skipped')),
  message_body text,
  provider_id  text,                  -- id จากผู้ให้บริการ (Resend / SMS gateway)
  error        text,
  created_at   timestamptz not null default now()
);

create index if not exists outreach_log_contact_idx on public.outreach_log(contact_id);
create index if not exists outreach_log_owner_idx   on public.outreach_log(owner_id);

-- ====================================================================
-- message_templates: เทมเพลตต่อช่องทาง/หมวดร้าน
-- ====================================================================
create table if not exists public.message_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  channel     text not null check (channel in ('email','sms')),
  category    text,                   -- ผูกกับหมวดร้าน หรือ null = ทั่วไป
  subject     text,                   -- email เท่านั้น
  body        text not null,          -- รองรับ {{shop_name}} เป็น placeholder
  created_at  timestamptz not null default now()
);

create index if not exists templates_owner_idx on public.message_templates(owner_id);

-- ====================================================================
-- updated_at trigger สำหรับ contacts
-- ====================================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists contacts_set_updated_at on public.contacts;
create trigger contacts_set_updated_at
  before update on public.contacts
  for each row execute function public.set_updated_at();

-- ====================================================================
-- Row Level Security — เจ้าของระบบเห็น/แก้ได้เฉพาะ row ของตัวเอง
-- ====================================================================
alter table public.contacts          enable row level security;
alter table public.outreach_log      enable row level security;
alter table public.message_templates enable row level security;

-- contacts
drop policy if exists "contacts owner select" on public.contacts;
create policy "contacts owner select" on public.contacts
  for select using (auth.uid() = owner_id);
drop policy if exists "contacts owner insert" on public.contacts;
create policy "contacts owner insert" on public.contacts
  for insert with check (auth.uid() = owner_id);
drop policy if exists "contacts owner update" on public.contacts;
create policy "contacts owner update" on public.contacts
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "contacts owner delete" on public.contacts;
create policy "contacts owner delete" on public.contacts
  for delete using (auth.uid() = owner_id);

-- outreach_log (เขียนจากฝั่ง server ด้วย service role เป็นหลัก; เจ้าของอ่านของตัวเองได้)
drop policy if exists "log owner select" on public.outreach_log;
create policy "log owner select" on public.outreach_log
  for select using (auth.uid() = owner_id);
drop policy if exists "log owner insert" on public.outreach_log;
create policy "log owner insert" on public.outreach_log
  for insert with check (auth.uid() = owner_id);

-- message_templates
drop policy if exists "templates owner all" on public.message_templates;
create policy "templates owner all" on public.message_templates
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
