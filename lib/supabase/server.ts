import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// Supabase client สำหรับฝั่ง server (Server Components / Route Handlers)
// ใช้ session ของผู้ใช้ผ่าน cookies — RLS ทำงานตาม auth.uid()
export function createClient() {
  const cookieStore = cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // เรียกจาก Server Component — middleware จะ refresh session แทน
          }
        },
      },
    },
  );
}

// Service-role client — ใช้เฉพาะงาน server ที่ต้องข้าม RLS (เช่น เขียน outreach_log
// หลังส่งสำเร็จ). ห้าม import เข้าโค้ดฝั่ง client เด็ดขาด
export function createServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  }
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    key,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
