import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./login/actions";

export const metadata: Metadata = {
  title: "Donterdox B2B Outreach",
  description: "ระบบหาพาร์ทเนอร์ร้านค้าฝากขาย Donterdox",
};

const NAV = [
  { href: "/research", label: "Research" },
  { href: "/contacts", label: "Contacts" },
  { href: "/compose", label: "Compose" },
  { href: "/pipeline", label: "Pipeline" },
];

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return (
    <html lang="th">
      <body>
        <div className="min-h-screen">
          <header className="border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
              <Link href="/" className="text-lg font-semibold text-brand-fg">
                Donterdox <span className="font-normal text-slate-400">· Outreach</span>
              </Link>
              {user && (
                <nav className="flex items-center gap-1">
                  {NAV.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-brand-fg"
                    >
                      {item.label}
                    </Link>
                  ))}
                  <span className="ml-2 hidden text-xs text-slate-400 sm:inline">
                    {user.email}
                  </span>
                  <form action={signOut}>
                    <button className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100">
                      ออก
                    </button>
                  </form>
                </nav>
              )}
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        </div>
      </body>
    </html>
  );
}
