// ตัวช่วย normalize สำหรับ dedupe contact/candidate (ชื่อ/host/เบอร์/อีเมล)
export function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

export function digits(s: string | null | undefined): string {
  return (s ?? "").replace(/\D/g, "");
}

export function host(url: string | null | undefined): string {
  if (!url) return "";
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).host.replace(
      /^www\./,
      "",
    );
  } catch {
    return norm(url);
  }
}
