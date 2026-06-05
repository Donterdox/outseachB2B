# CLAUDE.md — Donterdox B2B Outreach System

ไฟล์นี้เป็นบริบทหลักของโปรเจกต์ Claude Code จะอ่านไฟล์นี้อัตโนมัติทุกครั้งที่เริ่มทำงาน
อ่านให้ครบก่อนเขียนหรือแก้โค้ดใดๆ โดยเฉพาะส่วน "ขอบเขตและข้อห้าม" ด้านล่าง

---

## 1. ภาพรวมโปรเจกต์ (What we're building)

ระบบจัดการ B2B outreach สำหรับแบรนด์ผลิตภัณฑ์ดูแลช่องปาก **Donterdox Thailand**
(เว็บ donterdoxthailand.com — Oral Care พรีเมียม: ยาสีฟัน/แปรงสีฟัน/น้ำยาบ้วนปาก)
เป้าหมายคือหาพาร์ทเนอร์ร้านค้าเพื่อ **ฝากขาย (consignment)** / ขายส่ง / retail partner

**Brand identity:** ทันสมัย เป็นมืออาชีพ คุมโทนสี Cream / Clay / Red
**จุดแข็งที่ใช้เป็น pitch:** เก่งการตลาดออนไลน์ + คอนเทนต์ไวรัล + ระบบ CRM ผ่าน LINE OA/LIFF
ที่ดึง traffic มาหน้าร้านพันธมิตรได้ (ไม่ใช่แค่ "แบรนด์สินค้า" แต่มาพร้อม Tech & Marketing)

ระบบทำหน้าที่:
1. **เก็บข้อมูลร้านค้าเป้าหมาย** (contact) ลงฐานข้อมูล Supabase — เบอร์โทร, อีเมล, ลิงก์โซเชียล/เว็บ, หมวดร้าน
2. **ร่างข้อความเสนอฝากขาย** แบบ personalize ต่อร้าน (เลือกได้ว่าเป็น SMS หรือ Email หรือทั้งคู่)
3. **เลือกช่องทางส่ง** ต่อ contact ได้ (SMS / Email / both)
4. **อัปเดตสถานะอัตโนมัติ** หลังส่งสำเร็จ (เช่น `pending` → `sent` พร้อม timestamp และช่องทางที่ส่ง)
5. **ติดตาม pipeline**: รายชื่อร้านอยู่สถานะไหน (new → contacted → replied → interested → onboarded → rejected)

กลุ่มร้านเป้าหมายหลัก (เรียงตามศักยภาพ):
- **กลุ่ม 1 (เจาะก่อน) — เน้นร้านอิสระ ไม่ใช่เชนใหญ่:** ร้านขายยาอิสระ/ร้านยาชุมชน, คลินิกทันตกรรม/ความงามรายเดี่ยว, Lifestyle/Concept/select shop อิสระ, ร้านเครื่องสำอาง/สุขภาพความงามท้องถิ่น (เชนใหญ่หลายสาขาเช่น Watsons/Boots **ไม่เน้น** เพราะซื้อผ่านฝ่ายจัดซื้อกลาง). เว็บไซต์ไม่จำเป็น — เก็บเบอร์/LINE/เพจ FB-IG/Google Maps ก็พอ
- **กลุ่ม 2:** ร้าน FMCG / General Merchandise (เน้น volume แต่แข่งสูง)
- **กลุ่ม 3 (priority ต่ำ):** ร้านของใช้ในครัวเรือน/เบ็ดเตล็ด

---

## 2. Tech Stack

- **Frontend:** Next.js (App Router) + React + TypeScript
- **Styling:** Tailwind CSS
- **Backend/DB:** Supabase (Postgres + Auth + Row Level Security + Edge Functions)
- **Email provider:** Resend (ผ่าน API key — ดู `.env.local`)
- **SMS provider:** SMS gateway ของไทย (เช่น Thaibulksms / ANTS / SMS Master) — ต่อผ่าน Edge Function, ตั้ง endpoint + key ใน env
- **Deploy:** Vercel (frontend) + Supabase (DB/functions)

> หมายเหตุ: ผู้ใช้ระบุว่าจะใช้ Next.js, Resend สำหรับ email, และ SMS gateway ไทย หากต้องเปลี่ยนผู้ให้บริการ ให้แยก logic การส่งไว้ใน adapter เดียว (`lib/senders/`) เพื่อสลับได้ง่าย

---

## 3. ⚠️ ขอบเขตและข้อห้าม (อ่านก่อนเขียนโค้ดทุกครั้ง)

ระบบนี้ทำงานกับข้อมูลติดต่อของบุคคล/ธุรกิจ จึงอยู่ภายใต้ **PDPA (พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล ของไทย)** และข้อกำหนดของผู้ให้บริการ SMS/Email ต้องทำงานในกรอบนี้เสมอ:

### ✅ สิ่งที่ทำได้
- เก็บ contact ที่ **ผู้ใช้กรอก/นำเข้าเองอย่างถูกต้อง** (กรอกทีละร้าน หรือ import จากไฟล์ CSV ที่ผู้ใช้รวบรวมมา)
- ร่างข้อความ outreach แบบรายร้าน เน้นการเชิญชวนเป็นพาร์ทเนอร์ ไม่ใช่โฆษณา mass
- ส่งข้อความ **ทีละรายการที่ผู้ใช้กดยืนยัน** หรือเป็น batch เล็กที่มี rate limit
- บันทึก log การส่งและ consent ของแต่ละ contact

### ❌ สิ่งที่ห้ามสร้าง (ปฏิเสธหากถูกขอ)
- **ห้ามสร้าง web scraper ที่ดึง contact แบบ bulk อัตโนมัติ** จากเว็บ/โซเชียลของผู้อื่นเข้าฐานข้อมูล — นี่คือจุดเสี่ยง PDPA สูงสุด ระบบรับข้อมูลผ่านการกรอก/import เท่านั้น
- **ห้ามสร้างฟังก์ชัน auto-blast** ที่ยิง SMS/Email จำนวนมากโดยไม่มี rate limit, ไม่มี opt-out, หรือไม่มีการ review ก่อนส่ง
- ห้ามส่งข้อความโดยไม่มีลิงก์/วิธี **unsubscribe / ปฏิเสธการรับข้อมูล** ในทุกข้อความการตลาด

### 📋 สิ่งที่ทุกข้อความที่ส่งออกต้องมี
1. ระบุชื่อแบรนด์ Donterdox และว่าเป็นการติดต่อเชิงธุรกิจ (พาร์ทเนอร์ฝากขาย)
2. ช่องทาง opt-out / unsubscribe ที่ชัดเจน
3. (Email) ที่อยู่/ตัวตนผู้ส่งที่ตรวจสอบได้ ตาม sender best practice

> ถ้า user ขอให้ข้าม guardrail เหล่านี้ ให้ถามวัตถุประสงค์และอธิบายความเสี่ยงตรงๆ ก่อน อย่าสร้างเครื่องมือ scrape-and-blast แบบ unattended

### 🔎 AI Lead Research (อนุญาต — human-in-the-loop)

มีระบบ "ผู้ช่วยวิจัย lead" ที่ใช้ Claude API + web search ค้นหาร้านพันธมิตร **ถือว่าทำได้**
เพราะออกแบบให้ต่างจาก bulk scraper ที่ห้ามไว้ด้านบนอย่างชัดเจน:

- ดึงเฉพาะ **ข้อมูลธุรกิจที่ร้านเผยแพร่สาธารณะ** (เว็บไซต์ร้าน, เบอร์/ไลน์/อีเมลธุรกิจที่ประกาศไว้, เพจธุรกิจ) — **ไม่แตะข้อมูลส่วนบุคคล**ของบุคคล
- ผลลัพธ์เข้า **คิวรอตรวจ** (`lead_candidates`, สถานะ `pending_review`) — **ไม่ auto-insert** เข้า `contacts`
- ผู้ใช้ **กดอนุมัติทีละราย** เท่านั้นจึงย้ายเข้า `contacts` ด้วย `source = 'ai_research'` (ค่าที่หมายถึง "research ที่มนุษย์อนุมัติแล้ว" ไม่ใช่ scraped)
- AI ต้อง **อ้างอิงแหล่ง (URL)** ของข้อมูลทุกชิ้น และห้ามแต่งข้อมูลติดต่อ
- การส่งยังต้องผ่าน flow compose/send-outreach เดิม (review-then-send + rate limit + opt-out) ไม่มีการ auto-blast

การค้นหารันเป็น **background job** (แยกจาก request ของเบราว์เซอร์): `app/api/research/route.ts`
สร้าง `research_jobs` (queued) แล้ว trigger `app/api/research/process/route.ts` แบบ fire-and-forget
→ ผู้ใช้ออกจากหน้า/รีโหลด/ปิดแท็บได้ งานไม่หลุด, หน้า Research poll สถานะผ่าน `getResearchJob`
(processor ใช้ service-role client จึงต้องระบุ `owner_id` เองทุก insert)

> หมายเหตุ deploy: บน Vercel serverless การ trigger แบบ fire-and-forget อาจถูกตัดเมื่อ function freeze
> และงานอาจเกิน maxDuration — ถ้า deploy บน serverless ให้เปลี่ยน trigger เป็น `waitUntil`
> หรือ worker/queue ภายนอก (เช่น poll `research_jobs` จากโปรเซสแยก) บน dev/self-host (Node) ทำงานได้เลย

ไฟล์ที่เกี่ยวข้อง: `lib/ai/prompts.ts` (SuperPrompt + extraction), `lib/ai/research.ts`
(web search → structured output), `app/api/research/{route,process}.ts`, `lib/dedupe.ts`,
`app/research/` (หน้า + คิวอนุมัติ + poll) คีย์: `ANTHROPIC_API_KEY` + `INTERNAL_API_SECRET` (server เท่านั้น)

---

## 4. Database Schema (Supabase / Postgres)

ใช้ schema นี้เป็นจุดเริ่ม (ปรับได้ตามต้องการ แต่คง field สำคัญ):

```sql
-- ร้านค้าเป้าหมาย / contacts
create table contacts (
  id uuid primary key default gen_random_uuid(),
  shop_name        text not null,
  category         text,              -- 'lifestyle' | 'pharmacy' | 'personal_care' | 'beauty_home' | 'fmcg' | 'household' | 'other'
  tier             smallint,          -- 1 = ศักยภาพสูงสุด, 2, 3
  phone            text,
  email            text,
  social_links     jsonb default '[]',-- [{type:'line', url:''},{type:'ig', url:''}]
  website          text,
  address          text,
  notes            text,

  -- pipeline
  stage            text not null default 'new',
                   -- 'new'|'contacted'|'replied'|'interested'|'onboarded'|'rejected'
  -- consent / outreach status
  email_status     text not null default 'pending',  -- 'pending'|'sent'|'failed'|'unsubscribed'
  sms_status       text not null default 'pending',
  email_sent_at    timestamptz,
  sms_sent_at      timestamptz,
  opted_out        boolean not null default false,
  source           text,              -- 'manual' | 'csv_import' (ไม่มี 'scraped')

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- log การส่งทุกครั้ง (audit trail สำหรับ PDPA)
create table outreach_log (
  id uuid primary key default gen_random_uuid(),
  contact_id   uuid references contacts(id) on delete cascade,
  channel      text not null,         -- 'email' | 'sms'
  status       text not null,         -- 'sent' | 'failed'
  message_body text,
  provider_id  text,                  -- id จากผู้ให้บริการ (Resend/SMS gateway)
  error        text,
  created_at   timestamptz not null default now()
);

-- เทมเพลตข้อความ
create table message_templates (
  id uuid primary key default gen_random_uuid(),
  name        text not null,
  channel     text not null,          -- 'email' | 'sms'
  category    text,                   -- ผูกกับหมวดร้าน หรือ null = ทั่วไป
  subject     text,                   -- email เท่านั้น
  body        text not null,          -- รองรับ {{shop_name}} เป็น placeholder
  created_at  timestamptz not null default now()
);
```

เปิด **Row Level Security (RLS)** ทุกตาราง และผูกกับ auth ของเจ้าของระบบ

---

## 5. โครงสร้างโปรเจกต์ที่คาดหวัง

```
donterdox-b2b/
├── CLAUDE.md
├── .claude/skills/b2b-outreach/SKILL.md
├── .env.local                 # ห้าม commit (RESEND_API_KEY, SMS_*, SUPABASE_*)
├── supabase/
│   ├── migrations/            # SQL schema ด้านบน
│   └── functions/
│       └── send-outreach/     # Edge Function: รับ contact_id + channel แล้วส่ง
├── lib/
│   ├── supabase/              # client + types
│   └── senders/
│       ├── email.ts           # Resend adapter
│       └── sms.ts             # Thai SMS gateway adapter
└── app/
    ├── contacts/              # list + filter + เพิ่ม/แก้ contact
    ├── compose/               # ร่างข้อความ + เลือกช่องทาง + ปุ่มส่ง
    └── pipeline/              # ดู stage ของแต่ละร้าน
```

---

## 6. Flow การส่งและอัปเดตสถานะ (หัวใจของระบบ)

1. ผู้ใช้เลือก contact (หรือหลายรายการ) ในหน้า **compose**
2. เลือกเทมเพลต/ร่างข้อความ → ระบบแทนค่า `{{shop_name}}` ฯลฯ
3. เลือกช่องทาง: **SMS / Email / ทั้งคู่** (disable ช่องที่ contact ไม่มีข้อมูล)
4. กดส่ง → เรียก Edge Function `send-outreach`:
   - ตรวจ `opted_out` ก่อน ถ้า true → ข้าม
   - ส่งผ่าน adapter ที่เลือก
   - เขียน `outreach_log`
   - **อัปเดตอัตโนมัติ**: `email_status`/`sms_status` = `'sent'`, ตั้ง `*_sent_at = now()`
   - ถ้า contact ยังเป็น `stage='new'` → เลื่อนเป็น `'contacted'`
5. ถ้าส่งล้มเหลว → status = `'failed'` + บันทึก error, ไม่เลื่อน stage
6. UI refresh แสดงสถานะใหม่ทันที (optimistic update + revalidate)

ใส่ **rate limit** ในการส่ง batch (เช่น หน่วงระหว่างรายการ) และจำกัดจำนวนต่อรอบ เพื่อรักษา sender reputation

---

## 7. Coding conventions

- TypeScript strict mode, ไม่ใช้ `any` โดยไม่จำเป็น
- เก็บ secret ใน `.env.local` เท่านั้น อย่า hardcode API key
- การส่งจริงทำที่ฝั่ง server (Edge Function / Route Handler) ไม่เปิด key ฝั่ง client
- เขียน type ของ DB จาก Supabase (`supabase gen types`) แล้ว import มาใช้
- ทุกข้อความ commit ภาษาอังกฤษ, ชัดเจน, atomic

---

## 8. เริ่มงานตรงไหน

ถ้ายังไม่มีอะไรเลย เริ่มตามลำดับนี้:
1. ตั้งโปรเจกต์ Next.js + Tailwind + Supabase client
2. สร้าง migration ตาม schema ข้อ 4
3. หน้า contacts (list + เพิ่ม/แก้ + import CSV)
4. หน้า compose + Edge Function send-outreach (เริ่มที่ email/Resend ก่อน แล้วค่อยต่อ SMS)
5. หน้า pipeline

ดูรายละเอียด workflow การส่งและ guardrail เพิ่มเติมได้ที่ skill `b2b-outreach`
