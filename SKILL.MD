---
name: b2b-outreach
description: Build and operate the Donterdox B2B consignment outreach system — storing shop contacts in Supabase, drafting personalized SMS/Email partner-invitation messages, choosing send channels per contact, and auto-updating send status after delivery. Use this skill whenever the user wants to add or import shop contacts, draft or send outreach messages (SMS or email), wire up the Resend or Thai SMS gateway, build the contacts/compose/pipeline screens, or work on send-status tracking and consignment lead management — even if they only mention "ส่งเมล", "ดึง contact", "เก็บเบอร์", or "ร่างจดหมาย" without naming the full system.
---

# B2B Outreach System (Donterdox)

ระบบหาพาร์ทเนอร์ร้านค้าเพื่อ **ฝากขาย (consignment)**: เก็บ contact ร้านลง Supabase → ร่างข้อความเสนอ → เลือกช่องทางส่ง (SMS/Email/ทั้งคู่) → อัปเดตสถานะอัตโนมัติเมื่อส่งสำเร็จ

อ่าน `CLAUDE.md` ที่ root ของโปรเจกต์ควบคู่กันเสมอ — มี schema, stack, และข้อห้ามฉบับเต็ม สรุปสาระสำคัญและขั้นตอนปฏิบัติอยู่ในไฟล์นี้

---

## หลักการสำคัญที่สุด (ก่อนทำอะไร)

ระบบนี้แตะข้อมูลส่วนบุคคล จึงอยู่ใต้ PDPA และ policy ของผู้ให้บริการ SMS/Email **เป้าหมายคือ outreach ที่ถูกกฎหมายและ conversion สูง ไม่ใช่ spam จำนวนมาก**

- รับ contact ผ่าน **การกรอกเอง หรือ import CSV ที่ผู้ใช้รวบรวมมา** เท่านั้น — **ไม่สร้าง bulk web scraper** ที่ดึง contact คนอื่นเข้าฐานข้อมูลอัตโนมัติ
- **ไม่สร้าง auto-blast** แบบยิงรัวไม่มี rate limit / ไม่มี opt-out / ไม่มี review ก่อนส่ง
- ทุกข้อความต้อง: ระบุตัวตนแบรนด์, เป็นการเชิญพาร์ทเนอร์รายร้าน, มีช่องทาง opt-out

ถ้า user ขอข้ามข้อเหล่านี้ ให้ถามวัตถุประสงค์ อธิบายความเสี่ยงตรงๆ แล้วเสนอทางที่ปลอดภัยกว่า (ติดต่อผ่านช่องทางธุรกิจที่ร้านเปิดไว้, ส่งแบบ review-then-send)

---

## โครงสร้างข้อมูล (สรุป — ฉบับเต็มใน CLAUDE.md)

สามตารางหลัก:
- `contacts` — ร้านเป้าหมาย + pipeline `stage` + `email_status`/`sms_status` + `opted_out` + `source`
- `outreach_log` — บันทึกการส่งทุกครั้ง (audit trail สำหรับ PDPA)
- `message_templates` — เทมเพลตต่อช่องทาง/หมวดร้าน รองรับ placeholder `{{shop_name}}`

`source` มีได้แค่ `'manual'` หรือ `'csv_import'` — ไม่มี `'scraped'`

---

## Workflow: เพิ่ม/นำเข้า contact

1. **กรอกทีละร้าน**: ฟอร์มมี shop_name (required), category, tier, phone, email, social_links, website, notes
2. **Import CSV**: ให้ผู้ใช้ map คอลัมน์ → field, validate (อีเมล/เบอร์ format), ตั้ง `source='csv_import'`, dedupe ด้วย email+phone
3. จัด `tier` อัตโนมัติจาก `category`:
   - lifestyle / personal_care / beauty_home / pharmacy → tier 1
   - fmcg / general_merchandise → tier 2
   - household / misc → tier 3
4. หน้า list: filter ตาม category/tier/stage/status, search ตามชื่อ, sort tier ขึ้นก่อน

---

## Workflow: ร่างข้อความ (compose)

1. เลือก contact หนึ่งหรือหลายรายการ
2. เลือกเทมเพลตตาม channel + category (หรือร่างสด)
3. แทน placeholder: `{{shop_name}}` ฯลฯ — preview ต่อร้านก่อนส่ง
4. โทนข้อความ: เชิญเป็นพาร์ทเนอร์ฝากขายแบบ exclusive, สั้น, สุภาพ, ชูจุดเด่นดีไซน์/พรีเมียมของแบรนด์, ปิดท้ายด้วยช่องทางตอบรับ + opt-out
5. **ต้องมีบรรทัด opt-out** ในทุกข้อความ (เช่น "หากไม่สะดวกรับข้อมูล แจ้งกลับเพื่อยกเลิกได้")

**ตัวอย่างโครงข้อความ Email (เชิญฝากขาย):**
```
Subject: ชวน {{shop_name}} ร่วมเป็นพาร์ทเนอร์ Donterdox (ฝากขาย ไม่มีต้นทุนสต็อก)

เรียนเจ้าของร้าน {{shop_name}}

Donterdox แบรนด์ดูแลช่องปากดีไซน์พรีเมียม อยากชวนร้านของคุณวางจำหน่ายแบบ
ฝากขาย — ไม่ต้องซื้อสต็อก เราดูแลการเติมและสรุปยอดให้

หากสนใจ ตอบกลับอีเมลนี้หรือทักไลน์ [link] ได้เลยครับ
หากไม่สะดวกรับข้อมูล แจ้งกลับเพื่อยกเลิกได้ ขออภัยในความไม่สะดวก

— ทีม Donterdox
```

---

## Workflow: ส่ง + อัปเดตสถานะอัตโนมัติ (หัวใจ)

ทำฝั่ง server เสมอ (Edge Function `send-outreach`) ห้ามเปิด API key ฝั่ง client

ขั้นตอนต่อ contact:
1. รับ `contact_id` + `channels` (`['email']` / `['sms']` / `['email','sms']`)
2. โหลด contact → ถ้า `opted_out=true` → ข้าม + log `status='skipped'`
3. ตรวจว่ามีข้อมูลช่องทางนั้นจริง (มี email/phone)
4. ส่งผ่าน adapter (`lib/senders/email.ts` = Resend, `lib/senders/sms.ts` = Thai gateway)
5. **อัปเดตอัตโนมัติเมื่อสำเร็จ**:
   - `email_status`/`sms_status` → `'sent'`
   - `email_sent_at`/`sms_sent_at` → `now()`
   - ถ้า `stage='new'` → `'contacted'`
6. เขียน `outreach_log` (channel, status, body, provider_id)
7. ถ้าล้มเหลว → status `'failed'` + error, ไม่เลื่อน stage
8. UI: optimistic update แล้ว revalidate

**Batch**: ใส่ rate limit (หน่วงระหว่างรายการ + จำกัดจำนวนต่อรอบ) แสดง progress + สรุปผล sent/failed/skipped

---

## Adapter pattern (สลับผู้ให้บริการได้)

แยก logic การส่งใน `lib/senders/` ให้ทั้งสองมี interface เดียว:
```ts
type SendResult = { ok: boolean; providerId?: string; error?: string };
async function sendEmail(to: string, subject: string, body: string): Promise<SendResult>
async function sendSms(to: string, body: string): Promise<SendResult>
```
เปลี่ยน provider = แก้แค่ไฟล์ adapter ไม่กระทบ flow ส่วนอื่น อ่าน key จาก env (`RESEND_API_KEY`, `SMS_API_KEY`, `SMS_ENDPOINT`, `SMS_SENDER`)

---

## ลำดับการสร้าง (ถ้าเริ่มจากศูนย์)

1. Next.js + Tailwind + Supabase client + types
2. Migration ตาม schema (เปิด RLS ทุกตาราง)
3. หน้า contacts: list/filter + ฟอร์มเพิ่มแก้ + import CSV
4. หน้า compose + เทมเพลต + Edge Function `send-outreach` (ทำ **email/Resend ก่อน** แล้วค่อยต่อ SMS)
5. หน้า pipeline (kanban หรือ table ตาม stage)
6. ทดสอบ flow: เพิ่ม contact → ร่าง → ส่ง → เช็คว่า status เปลี่ยนและมี log

## เช็กลิสต์ก่อนถือว่าเสร็จ

- [ ] ส่ง email/sms แล้ว status อัปเดตอัตโนมัติ + มี row ใน `outreach_log`
- [ ] `opted_out` ถูกข้ามจริง
- [ ] ทุกเทมเพลตมีบรรทัด opt-out
- [ ] API key อยู่ใน env ไม่หลุดฝั่ง client
- [ ] batch มี rate limit
- [ ] ไม่มีโค้ด scraper / auto-blast ในระบบ