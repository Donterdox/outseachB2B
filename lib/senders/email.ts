import "server-only";
import { Resend } from "resend";
import type { SendResult } from "./types";

// Resend adapter — อ่าน key จาก env, ส่งจริงฝั่ง server เท่านั้น
export async function sendEmail(
  to: string,
  subject: string,
  body: string,
): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) {
    return { ok: false, error: "RESEND_API_KEY / RESEND_FROM is not configured" };
  }

  try {
    const resend = new Resend(apiKey);
    // body เป็น plain text — แปลง newline เป็น <br/> สำหรับ HTML แบบง่าย
    const html = body
      .split("\n")
      .map((line) => escapeHtml(line))
      .join("<br/>");

    const { data, error } = await resend.emails.send({
      from,
      to,
      subject,
      text: body,
      html,
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, providerId: data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
