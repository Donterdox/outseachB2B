import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Contact } from "@/lib/supabase/types";
import { ContactsView } from "./ContactsView";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("contacts")
    .select("*")
    .order("tier", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  const contacts: Contact[] = data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Contacts</h1>
          <p className="text-sm text-slate-500">
            ร้านเป้าหมายทั้งหมด {contacts.length} ร้าน · เรียง tier สูงก่อน
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/contacts/import"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Import CSV
          </Link>
          <Link
            href="/contacts/new"
            className="rounded-md bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-fg"
          >
            + เพิ่มร้าน
          </Link>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
          เชื่อมต่อ Supabase ไม่ได้: {error.message}
          <br />
          ตรวจสอบค่าใน <code>.env.local</code> และรัน migration ใน{" "}
          <code>supabase/migrations</code> ก่อน
        </div>
      ) : (
        <ContactsView contacts={contacts} />
      )}
    </div>
  );
}
