import { signIn, signUp } from "./actions";

export const dynamic = "force-dynamic";

export default function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string; message?: string };
}) {
  return (
    <div className="mx-auto mt-12 max-w-sm">
      <h1 className="text-xl font-semibold text-brand-fg">เข้าสู่ระบบ Donterdox Outreach</h1>
      <p className="mt-1 text-sm text-slate-500">
        ระบบนี้สำหรับเจ้าของแบรนด์ — ข้อมูล contact ถูกป้องกันด้วย RLS ต่อบัญชี
      </p>

      {searchParams.error && (
        <p className="mt-4 rounded-md bg-rose-50 p-2 text-sm text-rose-700">
          {searchParams.error}
        </p>
      )}
      {searchParams.message && (
        <p className="mt-4 rounded-md bg-emerald-50 p-2 text-sm text-emerald-700">
          {searchParams.message}
        </p>
      )}

      <form className="mt-6 space-y-3">
        <input
          name="email"
          type="email"
          required
          placeholder="อีเมล"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          name="password"
          type="password"
          required
          minLength={6}
          placeholder="รหัสผ่าน"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <button
            formAction={signIn}
            className="flex-1 rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-fg"
          >
            เข้าสู่ระบบ
          </button>
          <button
            formAction={signUp}
            className="flex-1 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            สมัครใหม่
          </button>
        </div>
      </form>
    </div>
  );
}
