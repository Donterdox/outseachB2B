import { createClient } from "@/lib/supabase/server";
import type { LeadCandidate, ResearchJob } from "@/lib/supabase/types";
import { ResearchView } from "./ResearchView";

export const dynamic = "force-dynamic";

export default async function ResearchPage() {
  const supabase = createClient();
  const [{ data }, { data: latestJob }] = await Promise.all([
    supabase
      .from("lead_candidates")
      .select("*")
      .eq("status", "pending_review")
      .order("fit_score", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("research_jobs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Research</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          ให้ AI ค้นหาร้านพันธมิตรจาก <strong>ข้อมูลธุรกิจสาธารณะ</strong> แล้วคัดกรอง
          ให้คะแนนความเหมาะสม → รายชื่อจะเข้า <strong>คิวรอตรวจ</strong> ด้านล่าง
          คุณกดอนุมัติทีละรายก่อนเข้าตาราง Contacts (ไม่ auto-insert / ไม่ auto-ส่ง)
        </p>
      </div>
      <ResearchView
        pending={(data as LeadCandidate[]) ?? []}
        latestJob={(latestJob as ResearchJob | null) ?? null}
      />
    </div>
  );
}
