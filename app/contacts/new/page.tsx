import { ContactForm } from "../ContactForm";
import { createContact } from "../actions";

export default function NewContactPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">เพิ่มร้านใหม่</h1>
      <ContactForm action={createContact} />
    </div>
  );
}
