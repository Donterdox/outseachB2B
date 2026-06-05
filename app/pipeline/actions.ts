"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { PipelineStage } from "@/lib/supabase/types";

export async function updateStage(id: string, stage: PipelineStage) {
  const supabase = createClient();
  const { error } = await supabase.from("contacts").update({ stage }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/pipeline");
  revalidatePath("/contacts");
}
