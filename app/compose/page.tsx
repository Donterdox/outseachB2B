import { createClient } from "@/lib/supabase/server";
import type { Contact, MessageTemplate } from "@/lib/supabase/types";
import { ComposeView } from "./ComposeView";

export const dynamic = "force-dynamic";

export default async function ComposePage() {
  const supabase = createClient();

  const [{ data: contacts }, { data: templates }] = await Promise.all([
    supabase
      .from("contacts")
      .select("*")
      .eq("opted_out", false)
      .order("tier", { ascending: true, nullsFirst: false })
      .order("shop_name", { ascending: true }),
    supabase.from("message_templates").select("*").order("created_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Compose</h1>
        <p className="mt-1 text-sm text-slate-500">
          เลือกร้าน → ร่างข้อความ (รองรับ {"{{shop_name}}"}) → เลือกช่องทาง → ตรวจทาน → ส่ง
          ทุกข้อความต้องมีบรรทัด opt-out (ระบบเติมให้ถ้าไม่มี)
        </p>
      </div>
      <ComposeView
        contacts={(contacts as Contact[]) ?? []}
        templates={(templates as MessageTemplate[]) ?? []}
      />
    </div>
  );
}
