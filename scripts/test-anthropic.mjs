// ทดสอบ Anthropic web_search call แบบแยกเดี่ยว — วัดเวลา + โชว์ error ดิบ (debug)
// รัน: node scripts/test-anthropic.mjs
import fs from "fs";
import Anthropic from "@anthropic-ai/sdk";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, "")]),
);

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 });
const t0 = Date.now();
const el = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;

console.log("เริ่มเรียก Anthropic (model=claude-opus-4-8, web_search, effort=low)…");

try {
  const stream = client.messages.stream({
    model: "claude-opus-4-8",
    max_tokens: 3000,
    thinking: { type: "adaptive" },
    output_config: { effort: "low" },
    system: "คุณเป็นผู้ช่วยค้นข้อมูล ใช้ web_search หาข้อมูลจริง ตอบสั้น ๆ และแนบ URL",
    tools: [{ type: "web_search_20260209", name: "web_search" }],
    messages: [
      {
        role: "user",
        content: "หาร้าน lifestyle/concept store ในกรุงเทพ 2 ร้าน พร้อมเว็บไซต์ทางการ",
      },
    ],
  });

  stream.on("contentBlock", (b) => {
    const block = b;
    if (block.type === "server_tool_use") {
      console.log(`[${el()}] 🔍 web_search:`, block.input?.query ?? block.input);
    } else if (block.type === "web_search_tool_result") {
      const n = Array.isArray(block.content) ? block.content.length : "?";
      console.log(`[${el()}] 📄 ผลค้นหากลับมา ${n} รายการ`);
    } else if (block.type === "text") {
      console.log(`[${el()}] ✍️  text block (${block.text.length} ตัวอักษร)`);
    }
  });

  let resp = await stream.finalMessage();
  console.log(`[${el()}] turn จบ — stop_reason=${resp.stop_reason}`);

  let guard = 0;
  while (resp.stop_reason === "pause_turn" && guard++ < 8) {
    console.log(`[${el()}] pause_turn → ทำต่อ (รอบ ${guard})`);
    const s2 = client.messages.stream({
      model: "claude-opus-4-8",
      max_tokens: 3000,
      thinking: { type: "adaptive" },
      output_config: { effort: "low" },
      system: "คุณเป็นผู้ช่วยค้นข้อมูล ใช้ web_search หาข้อมูลจริง ตอบสั้น ๆ และแนบ URL",
      tools: [{ type: "web_search_20260209", name: "web_search" }],
      messages: [
        { role: "user", content: "หาร้าน lifestyle/concept store ในกรุงเทพ 2 ร้าน พร้อมเว็บไซต์ทางการ" },
        { role: "assistant", content: resp.content },
      ],
    });
    s2.on("contentBlock", (b) => {
      if (b.type === "server_tool_use") console.log(`[${el()}] 🔍`, b.input?.query);
    });
    resp = await s2.finalMessage();
    console.log(`[${el()}] turn จบ — stop_reason=${resp.stop_reason}`);
  }

  const text = resp.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  console.log(`\n✅ สำเร็จใน ${el()} | usage:`, resp.usage);
  console.log("ข้อความตอบ (200 ตัวแรก):\n", text.slice(0, 200));
} catch (e) {
  console.log(`\n❌ ERROR ที่ ${el()}`);
  console.log("name   :", e?.name);
  console.log("status :", e?.status);
  console.log("message:", e?.message);
  if (e?.error) console.log("error  :", JSON.stringify(e.error).slice(0, 500));
}
