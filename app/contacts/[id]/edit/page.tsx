import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ContactForm } from "../../ContactForm";
import { updateContact } from "../../actions";

export const dynamic = "force-dynamic";

export default async function EditContactPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createClient();
  const { data: contact } = await supabase
    .from("contacts")
    .select("*")
    .eq("id", params.id)
    .single();

  if (!contact) notFound();

  // bind id เข้า server action
  const action = updateContact.bind(null, params.id);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">แก้ไข: {contact.shop_name}</h1>
      <ContactForm contact={contact} action={action} />
    </div>
  );
}
