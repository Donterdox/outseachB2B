# Donterdox B2B Outreach

ระบบหาพาร์ทเนอร์ร้านค้าเพื่อ **ฝากขาย (consignment)** ของแบรนด์ดูแลช่องปาก Donterdox
เก็บ contact ร้าน → ร่างข้อความเชิญเป็นพาร์ทเนอร์ → เลือกช่องทางส่ง (SMS/Email/ทั้งคู่)
→ อัปเดตสถานะอัตโนมัติเมื่อส่งสำเร็จ ทุกการส่งมี audit log และต้องมีช่องทาง opt-out (PDPA)

อ่านบริบทเต็มได้ที่ [`CLAUDE.md`](./CLAUDE.md) และ skill [`SKILL.MD`](./SKILL.MD)

## Stack
- Next.js 14 (App Router) + TypeScript + Tailwind
- Supabase (Postgres + Auth + RLS)
- Resend (email) · Thai SMS gateway (sms) — แยกใน `lib/senders/` (adapter เดียว สลับ provider ง่าย)

## เริ่มใช้งาน

1. **ติดตั้ง dependencies**
   ```bash
   npm install
   ```

2. **ตั้งค่า env** — คัดลอก `.env.local.example` เป็น `.env.local` แล้วเติมค่าจริง
   (Supabase URL/keys, Resend key + from, SMS gateway endpoint/key/sender)

3. **รัน migration** — เอา SQL ใน `supabase/migrations/0001_init.sql` ไปรันใน Supabase
   (SQL editor หรือ `supabase db push`) สร้างตาราง `contacts`, `outreach_log`,
   `message_templates` พร้อมเปิด RLS ทุกตาราง

4. **(แนะนำ) สร้าง types จาก DB จริง** ทับไฟล์ที่เขียนไว้
   ```bash
   supabase gen types typescript --project-id <id> > lib/supabase/types.ts
   ```

5. **รัน dev**
   ```bash
   npm run dev
   ```
   เปิด http://localhost:3000 → สมัคร/ล็อกอินที่ `/login` (ถ้าปิด email confirmation ใน
   Supabase จะล็อกอินได้ทันที)

## AI Lead Research (Claude API + web search)
หน้า **Research** ให้ Claude ค้นหาร้านพันธมิตรจากข้อมูลธุรกิจสาธารณะ → คัดกรอง/ให้คะแนน →
เข้า **คิวรอตรวจ** (`lead_candidates`) → กดอนุมัติทีละราย จึงเข้า `contacts` (source `ai_research`)
เป็น human-in-the-loop ไม่ auto-insert/auto-ส่ง และอ้างอิงแหล่งทุกข้อมูล (ดู guardrail ใน CLAUDE.md ข้อ 3)

การค้นหารันเป็น **background job** (ตาราง `research_jobs`): หน้าเว็บสั่งงานแล้วได้ jobId ทันที งานหนัก
รันแยกที่ `/api/research/process` หน้า Research คอย poll สถานะ → **ออกจากหน้า/รีโหลด/ปิดแท็บ งานไม่หลุด**
ต้องตั้ง `ANTHROPIC_API_KEY` + `INTERNAL_API_SECRET` และรัน migration `0002` + `0003`
(บน Vercel serverless ดูหมายเหตุ deploy ใน CLAUDE.md — fire-and-forget trigger อาจถูกตัด ควรใช้ `waitUntil`/worker)

## โครงสร้าง
```
app/
  login/                เข้าสู่ระบบ (email + password, server actions)
  research/             ฟอร์มค้นหา + คิวรอตรวจ + อนุมัติ/ปฏิเสธ candidate
  contacts/             list/filter + form เพิ่มแก้ + import CSV
  compose/              ร่างข้อความ + เลือกช่องทาง + preview + ส่ง
  pipeline/             board ตาม stage (new → onboarded/rejected)
  api/research/         enqueue job (เร็ว) + process/ (worker: web search → structured output → คิว)
  api/send-outreach/    หัวใจ: ตรวจ opt-out → ส่ง → log → อัปเดตสถานะ + เลื่อน stage
lib/
  ai/                   prompts.ts (SuperPrompt + extraction) · research.ts (engine)
  supabase/             client (browser) + server + service-role + types
  senders/              email.ts (Resend) · sms.ts (Thai gateway) · interface ร่วม
  templates.ts          แทน {{shop_name}} + บังคับบรรทัด opt-out
  tiers.ts constants.ts จัด tier จาก category + label ภาษาไทย
middleware.ts           refresh session + กันหน้าใน /login ถ้ายังไม่ล็อกอิน
```

## Guardrail (PDPA) ที่ระบบบังคับ
- รับ contact ผ่านกรอกเอง/CSV เท่านั้น — `source` มีแค่ `manual` / `csv_import` (ไม่มี scraper)
- ส่งแบบ review-then-send + rate limit (หน่วง 400ms/รายการ, สูงสุด 50/รอบ)
- ทุกข้อความต้องมีบรรทัด opt-out — ระบบเติมให้อัตโนมัติถ้าไม่มี และ route จะปฏิเสธถ้าขาด
- ตรวจ `opted_out` ก่อนส่งทุกครั้ง ถ้า true → ข้าม + log `skipped`

## หมายเหตุด้านความปลอดภัย (deps)
ตรึงไว้ที่ **Next.js 14.2.35** (เวอร์ชัน 14 ล่าสุดที่ patch แล้ว) เพื่อคง App Router ตามสเปก
`npm audit` ยังขึ้น advisory ของ Next ที่ปิดสนิทได้ด้วยการอัปเป็น Next 16 ซึ่งเป็น breaking
change — ถ้าต้องการเคลียร์ทั้งหมด แจ้งได้ จะ migrate ขึ้น 16 ให้แยกเป็นงานต่างหาก
