import type { ContactCategory, PipelineStage } from "./supabase/types";

export const CATEGORY_LABELS: Record<ContactCategory, string> = {
  lifestyle: "Lifestyle / Concept Store",
  pharmacy: "ร้านขายยา / Health & Beauty เชน",
  dental_clinic: "คลินิกทันตกรรม",
  personal_care: "เครื่องสำอาง / ของใช้ส่วนบุคคล",
  beauty_home: "Beauty & Home Care",
  fmcg: "FMCG / General Merchandise",
  household: "ของใช้ในครัวเรือน / เบ็ดเตล็ด",
  other: "อื่น ๆ",
};

export const STAGE_LABELS: Record<PipelineStage, string> = {
  new: "ใหม่",
  contacted: "ติดต่อแล้ว",
  replied: "ตอบกลับ",
  interested: "สนใจ",
  onboarded: "ร่วมแล้ว",
  rejected: "ปฏิเสธ",
};

// ลำดับ stage สำหรับ pipeline board
export const STAGE_ORDER: PipelineStage[] = [
  "new",
  "contacted",
  "replied",
  "interested",
  "onboarded",
  "rejected",
];

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).map(
  ([value, label]) => ({ value: value as ContactCategory, label }),
);
