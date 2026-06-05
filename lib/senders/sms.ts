import "server-only";
import type { SendResult } from "./types";

// Thai SMS gateway adapter (เช่น Thaibulksms / ANTS / SMS Master)
// endpoint/key/sender อ่านจาก env — payload ด้านล่างเป็นรูปแบบกลาง ๆ
// ปรับ field ให้ตรงสเปคของ gateway ที่เลือกใช้จริง (ดู doc ของผู้ให้บริการ)
export async function sendSms(to: string, body: string): Promise<SendResult> {
  const endpoint = process.env.SMS_ENDPOINT;
  const apiKey = process.env.SMS_API_KEY;
  const sender = process.env.SMS_SENDER;

  if (!endpoint || !apiKey || !sender) {
    return {
      ok: false,
      error: "SMS_ENDPOINT / SMS_API_KEY / SMS_SENDER is not configured",
    };
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        sender,
        msisdn: normalizePhone(to),
        message: body,
      }),
    });

    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      // gateway บางเจ้าตอบ plain text
    }

    if (!res.ok) {
      return { ok: false, error: `SMS gateway ${res.status}: ${text.slice(0, 200)}` };
    }

    const providerId =
      parsed && typeof parsed === "object"
        ? ((parsed as Record<string, unknown>).id as string | undefined) ??
          ((parsed as Record<string, unknown>).message_id as string | undefined)
        : undefined;

    return { ok: true, providerId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// แปลงเป็นรูปแบบไทยมาตรฐาน (0xxxxxxxxx -> 66xxxxxxxxx) สำหรับ gateway ที่ต้องการ
function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("0")) return `66${digits.slice(1)}`;
  return digits;
}
