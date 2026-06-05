import type { ContactCategory } from "./supabase/types";

// จัด tier อัตโนมัติจาก category (ดู SKILL.MD)
// lifestyle/personal_care/beauty_home/pharmacy -> 1
// fmcg/general_merchandise -> 2
// household/misc -> 3
export function tierForCategory(category: ContactCategory | null | undefined): number {
  switch (category) {
    case "lifestyle":
    case "personal_care":
    case "beauty_home":
    case "pharmacy":
    case "dental_clinic":
      return 1;
    case "fmcg":
      return 2;
    case "household":
      return 3;
    default:
      return 3;
  }
}
