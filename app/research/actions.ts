"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { tierForCategory } from "@/lib/tiers";
import type { ResearchJob } from "@/lib/supabase/types";

// poll สถานะ job (scoped ด้วย RLS ของ owner) — UI เรียกซ้ำทุกไม่กี่วินาที
export async function getResearchJob(jobId: string): Promise<ResearchJob | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("research_jobs")
    .select("*")
    .eq("id", jobId)
    .single();
  return (data as ResearchJob) ?? null;
}

// อนุมัติ candidate → ย้ายเข้าตาราง contacts (source = 'ai_research')
// นี่คือจุด "มนุษย์ยืนยัน" ก่อนข้อมูลเข้าระบบจริง (human-in-the-loop)
export async function approveCandidate(id: string) {
  const supabase = createClient();

  const { data: c, error: loadErr } = await supabase
    .from("lead_candidates")
    .select("*")
    .eq("id", id)
    .single();
  if (loadErr || !c) throw new Error(loadErr?.message ?? "candidate not found");
  if (c.status === "approved") return; // กันกดซ้ำ

  const { data: contact, error: insErr } = await supabase
    .from("contacts")
    .insert({
      shop_name: c.shop_name,
      category: c.category,
      tier: c.tier ?? tierForCategory(c.category),
      phone: c.public_phone,
      email: c.public_email,
      website: c.website,
      social_links: c.social_links,
      address: c.area,
      notes: c.fit_reason
        ? `[AI research] ${c.fit_reason}`
        : "[AI research]",
      source: "ai_research",
    })
    .select("id")
    .single();
  if (insErr) throw new Error(insErr.message);

  const { error: updErr } = await supabase
    .from("lead_candidates")
    .update({ status: "approved", approved_contact_id: contact!.id })
    .eq("id", id);
  if (updErr) throw new Error(updErr.message);

  revalidatePath("/research");
  revalidatePath("/contacts");
  revalidatePath("/pipeline");
}

export async function rejectCandidate(id: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from("lead_candidates")
    .update({ status: "rejected" })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/research");
}
