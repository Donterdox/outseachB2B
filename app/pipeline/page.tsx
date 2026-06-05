import { createClient } from "@/lib/supabase/server";
import type { Contact } from "@/lib/supabase/types";
import { STAGE_ORDER, STAGE_LABELS } from "@/lib/constants";
import { PipelineBoard } from "./PipelineBoard";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const supabase = createClient();
  const { data } = await supabase
    .from("contacts")
    .select("*")
    .order("tier", { ascending: true, nullsFirst: false });

  const contacts: Contact[] = data ?? [];
  const counts = STAGE_ORDER.map(
    (s) => contacts.filter((c) => c.stage === s).length,
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Pipeline</h1>
        <p className="mt-1 text-sm text-slate-500">
          {STAGE_ORDER.map((s, i) => `${STAGE_LABELS[s]} ${counts[i]}`).join(" · ")}
        </p>
      </div>
      <PipelineBoard contacts={contacts} />
    </div>
  );
}
