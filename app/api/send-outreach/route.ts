import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/senders/email";
import { sendSms } from "@/lib/senders/sms";
import { hasOptOut } from "@/lib/templates";
import type { Channel, ContactUpdate } from "@/lib/supabase/types";

// หัวใจของระบบ: รับ batch งานส่ง → ตรวจ opt-out → ส่งผ่าน adapter →
// เขียน outreach_log → อัปเดตสถานะอัตโนมัติ ทำฝั่ง server เท่านั้น

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type SendJob = {
  contactId: string;
  channels: Channel[];
  email?: { subject: string; body: string };
  sms?: { body: string };
};

type ChannelResult = {
  channel: Channel;
  status: "sent" | "failed" | "skipped";
  error?: string;
};

type JobResult = {
  contactId: string;
  shopName: string;
  results: ChannelResult[];
};

const MAX_BATCH = 50;        // จำกัดจำนวนต่อรอบ รักษา sender reputation
const DELAY_MS = 400;        // rate limit: หน่วงระหว่างรายการ

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let payload: { jobs?: SendJob[] };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  const jobs = payload.jobs ?? [];
  if (jobs.length === 0) {
    return NextResponse.json({ error: "no jobs" }, { status: 400 });
  }
  if (jobs.length > MAX_BATCH) {
    return NextResponse.json(
      { error: `batch เกินขีดจำกัด (${MAX_BATCH})` },
      { status: 400 },
    );
  }

  // guardrail: ทุกข้อความการตลาดต้องมีบรรทัด opt-out
  for (const job of jobs) {
    if (job.channels.includes("email") && job.email && !hasOptOut(job.email.body)) {
      return NextResponse.json(
        { error: `ข้อความ email ของ ${job.contactId} ไม่มีบรรทัด opt-out` },
        { status: 422 },
      );
    }
    if (job.channels.includes("sms") && job.sms && !hasOptOut(job.sms.body)) {
      return NextResponse.json(
        { error: `ข้อความ SMS ของ ${job.contactId} ไม่มีบรรทัด opt-out` },
        { status: 422 },
      );
    }
  }

  const results: JobResult[] = [];
  let firstItem = true;

  for (const job of jobs) {
    if (!firstItem) await sleep(DELAY_MS);
    firstItem = false;

    const { data: contact } = await supabase
      .from("contacts")
      .select("*")
      .eq("id", job.contactId)
      .single();

    if (!contact) {
      results.push({
        contactId: job.contactId,
        shopName: "(ไม่พบ)",
        results: job.channels.map((c) => ({ channel: c, status: "failed", error: "not found" })),
      });
      continue;
    }

    const jobResult: JobResult = {
      contactId: contact.id,
      shopName: contact.shop_name,
      results: [],
    };

    // ตรวจ opt-out ก่อนเสมอ
    if (contact.opted_out) {
      for (const channel of job.channels) {
        await logSend(supabase, user.id, contact.id, channel, "skipped", null, null, "opted_out");
        jobResult.results.push({ channel, status: "skipped", error: "opted_out" });
      }
      results.push(jobResult);
      continue;
    }

    const update: ContactUpdate = {};

    for (const channel of job.channels) {
      // ตรวจว่ามีข้อมูลช่องทางนั้นจริง
      if (channel === "email" && !contact.email) {
        jobResult.results.push({ channel, status: "skipped", error: "ไม่มีอีเมล" });
        await logSend(supabase, user.id, contact.id, channel, "skipped", null, null, "no email");
        continue;
      }
      if (channel === "sms" && !contact.phone) {
        jobResult.results.push({ channel, status: "skipped", error: "ไม่มีเบอร์โทร" });
        await logSend(supabase, user.id, contact.id, channel, "skipped", null, null, "no phone");
        continue;
      }

      const body = channel === "email" ? job.email?.body : job.sms?.body;
      if (!body) {
        jobResult.results.push({ channel, status: "skipped", error: "ไม่มีข้อความ" });
        continue;
      }

      const send =
        channel === "email"
          ? await sendEmail(contact.email!, job.email!.subject, body)
          : await sendSms(contact.phone!, body);

      if (send.ok) {
        jobResult.results.push({ channel, status: "sent" });
        if (channel === "email") {
          update.email_status = "sent";
          update.email_sent_at = new Date().toISOString();
        } else {
          update.sms_status = "sent";
          update.sms_sent_at = new Date().toISOString();
        }
        await logSend(supabase, user.id, contact.id, channel, "sent", body, send.providerId ?? null, null);
      } else {
        jobResult.results.push({ channel, status: "failed", error: send.error });
        if (channel === "email") update.email_status = "failed";
        else update.sms_status = "failed";
        await logSend(supabase, user.id, contact.id, channel, "failed", body, null, send.error ?? null);
      }
    }

    // ถ้ามีช่องทางใดส่งสำเร็จ และ stage ยังเป็น new → เลื่อนเป็น contacted
    const anySent = jobResult.results.some((r) => r.status === "sent");
    if (anySent && contact.stage === "new") {
      update.stage = "contacted";
    }

    if (Object.keys(update).length > 0) {
      await supabase.from("contacts").update(update).eq("id", contact.id);
    }

    results.push(jobResult);
  }

  const summary = {
    sent: results.flatMap((r) => r.results).filter((r) => r.status === "sent").length,
    failed: results.flatMap((r) => r.results).filter((r) => r.status === "failed").length,
    skipped: results.flatMap((r) => r.results).filter((r) => r.status === "skipped").length,
  };

  return NextResponse.json({ results, summary });
}

async function logSend(
  supabase: ReturnType<typeof createClient>,
  ownerId: string,
  contactId: string,
  channel: Channel,
  status: "sent" | "failed" | "skipped",
  body: string | null,
  providerId: string | null,
  error: string | null,
) {
  await supabase.from("outreach_log").insert({
    owner_id: ownerId,
    contact_id: contactId,
    channel,
    status,
    message_body: body,
    provider_id: providerId,
    error,
  });
}
