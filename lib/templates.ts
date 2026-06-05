import type { Contact } from "./supabase/types";

// แทนค่า placeholder แบบ {{field}} ในเทมเพลตข้อความ
// รองรับ field ของ contact ที่ปลอดภัยต่อการแสดงผล
const ALLOWED_FIELDS: (keyof Contact)[] = [
  "shop_name",
  "category",
  "phone",
  "email",
  "website",
  "address",
];

export function renderTemplate(template: string, contact: Contact): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => {
    if ((ALLOWED_FIELDS as string[]).includes(key)) {
      const value = contact[key as keyof Contact];
      return value == null ? "" : String(value);
    }
    return match; // placeholder ที่ไม่รู้จัก ปล่อยไว้ให้เห็นว่าพิมพ์ผิด
  });
}

// บรรทัด opt-out มาตรฐาน — ทุกข้อความต้องมี (PDPA guardrail)
export const OPTOUT_LINE_TH =
  "หากไม่สะดวกรับข้อมูล แจ้งกลับเพื่อยกเลิกได้ ขออภัยในความไม่สะดวก";

// ตรวจว่าข้อความมีบรรทัด opt-out หรือไม่ (heuristic ภาษาไทย)
export function hasOptOut(body: string): boolean {
  return /ยกเลิก|unsubscribe|ปฏิเสธการรับ|opt[- ]?out/i.test(body);
}
