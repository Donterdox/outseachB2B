import Link from "next/link";

const CARDS = [
  {
    href: "/contacts",
    title: "Contacts",
    desc: "เก็บ/นำเข้าร้านเป้าหมาย จัด tier และดูสถานะการส่ง",
  },
  {
    href: "/compose",
    title: "Compose",
    desc: "ร่างข้อความเสนอฝากขาย เลือกช่องทาง แล้วส่งแบบ review-then-send",
  },
  {
    href: "/pipeline",
    title: "Pipeline",
    desc: "ดูว่าร้านแต่ละแห่งอยู่ stage ไหน (new → onboarded)",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold text-slate-900">
          ระบบหาพาร์ทเนอร์ฝากขาย Donterdox
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          เก็บ contact ร้าน → ร่างข้อความเชิญเป็นพาร์ทเนอร์ → เลือกช่องทางส่ง (SMS/Email/ทั้งคู่)
          → อัปเดตสถานะอัตโนมัติเมื่อส่งสำเร็จ ทุกการส่งมี log และต้องมีช่องทาง opt-out
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {CARDS.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand hover:shadow"
          >
            <h2 className="text-lg font-semibold text-brand-fg">{c.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{c.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
