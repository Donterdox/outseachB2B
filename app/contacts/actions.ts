"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tierForCategory } from "@/lib/tiers";
import type {
  ContactCategory,
  ContactInsert,
  SocialLink,
} from "@/lib/supabase/types";

function parseSocialLinks(raw: FormDataEntryValue | null): SocialLink[] {
  if (!raw || typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((l) => l && typeof l.url === "string" && l.url.trim())
        .map((l) => ({ type: String(l.type ?? "link"), url: String(l.url) }));
    }
  } catch {
    // ปล่อยให้กลายเป็น [] ถ้า parse ไม่ได้
  }
  return [];
}

function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function buildContactPayload(fd: FormData): ContactInsert {
  const category = (str(fd, "category") as ContactCategory | null) ?? null;
  const tierRaw = str(fd, "tier");
  const tier = tierRaw ? Number(tierRaw) : tierForCategory(category);

  const shopName = str(fd, "shop_name");
  if (!shopName) {
    throw new Error("shop_name is required");
  }

  return {
    shop_name: shopName,
    category,
    tier,
    phone: str(fd, "phone"),
    email: str(fd, "email"),
    website: str(fd, "website"),
    address: str(fd, "address"),
    notes: str(fd, "notes"),
    social_links: parseSocialLinks(fd.get("social_links")),
    stage: (str(fd, "stage") as ContactInsert["stage"]) ?? "new",
    source: "manual",
  };
}

export async function createContact(fd: FormData) {
  const supabase = createClient();
  const payload = buildContactPayload(fd);
  const { error } = await supabase.from("contacts").insert(payload);
  if (error) throw new Error(error.message);
  revalidatePath("/contacts");
  redirect("/contacts");
}

export async function updateContact(id: string, fd: FormData) {
  const supabase = createClient();
  const payload = buildContactPayload(fd);
  const { error } = await supabase.from("contacts").update(payload).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/contacts");
  revalidatePath("/pipeline");
  redirect("/contacts");
}

export async function deleteContact(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("contacts").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/contacts");
  revalidatePath("/pipeline");
}

export async function setOptedOut(id: string, optedOut: boolean) {
  const supabase = createClient();
  const { error } = await supabase
    .from("contacts")
    .update({ opted_out: optedOut })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/contacts");
}

// Import แบบ batch จาก CSV (parse แล้วฝั่ง client) — ตั้ง source='csv_import'
export type ImportRow = {
  shop_name: string;
  category?: ContactCategory | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  notes?: string | null;
};

export async function importContacts(
  rows: ImportRow[],
): Promise<{ inserted: number; skipped: number }> {
  const supabase = createClient();

  // dedupe ภายในไฟล์ก่อน ด้วย email+phone
  const seen = new Set<string>();
  const cleaned: ContactInsert[] = [];
  for (const r of rows) {
    const name = r.shop_name?.trim();
    if (!name) continue;
    const key = `${(r.email ?? "").toLowerCase()}|${r.phone ?? ""}`;
    if ((r.email || r.phone) && seen.has(key)) continue;
    if (r.email || r.phone) seen.add(key);
    const category = r.category ?? null;
    cleaned.push({
      shop_name: name,
      category,
      tier: tierForCategory(category),
      phone: r.phone?.trim() || null,
      email: r.email?.trim() || null,
      website: r.website?.trim() || null,
      address: r.address?.trim() || null,
      notes: r.notes?.trim() || null,
      source: "csv_import",
    });
  }

  if (cleaned.length === 0) return { inserted: 0, skipped: rows.length };

  const { data, error } = await supabase
    .from("contacts")
    .insert(cleaned)
    .select("id");
  if (error) throw new Error(error.message);

  revalidatePath("/contacts");
  return {
    inserted: data?.length ?? 0,
    skipped: rows.length - (data?.length ?? 0),
  };
}
