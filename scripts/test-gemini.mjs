// ทดสอบ Gemini (grounding + JSON) แบบแยกเดี่ยว — วัดเวลา + โชว์ error (debug)
// รัน: node scripts/test-gemini.mjs   (ต้องตั้ง GEMINI_API_KEY ใน .env.local ก่อน)
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, "")]),
);

if (!env.GEMINI_API_KEY) {
  console.log("❌ ยังไม่ได้ตั้ง GEMINI_API_KEY ใน .env.local");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
const MODEL = "gemini-2.5-flash";
const t0 = Date.now();
const el = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;

try {
  console.log(`[${el()}] เฟส 1: ค้นด้วย Google Search grounding…`);
  const r1 = await ai.models.generateContent({
    model: MODEL,
    contents: "หาร้านขายยาอิสระหรือ lifestyle shop ในย่านอารีย์ กรุงเทพ 2 ร้าน พร้อมเบอร์/เพจ/แผนที่",
    config: {
      systemInstruction: "คุณเป็นผู้ช่วยค้นข้อมูลร้านค้าจริงจากข้อมูลธุรกิจสาธารณะ ตอบสั้น ๆ พร้อมช่องทางติดต่อ",
      tools: [{ googleSearch: {} }],
    },
  });
  const queries = r1.candidates?.[0]?.groundingMetadata?.webSearchQueries ?? [];
  console.log(`[${el()}] ✅ เฟส 1 จบ — คำค้นที่ใช้: ${queries.length}`, queries.slice(0, 5));
  console.log("dossier (200 ตัวแรก):\n", (r1.text ?? "").slice(0, 200));

  console.log(`\n[${el()}] เฟส 2: สรุปเป็น JSON…`);
  const r2 = await ai.models.generateContent({
    model: MODEL,
    contents: `แปลงข้อมูลนี้เป็น JSON ตาม schema:\n${r1.text ?? ""}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          candidates: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                shop_name: { type: Type.STRING },
                public_phone: { type: Type.STRING, nullable: true },
                fit_score: { type: Type.INTEGER },
              },
              required: ["shop_name", "fit_score"],
            },
          },
        },
        required: ["candidates"],
      },
    },
  });
  const parsed = JSON.parse(r2.text ?? "{}");
  console.log(`[${el()}] ✅ เฟส 2 จบ — ได้ ${parsed.candidates?.length ?? 0} ร้าน`);
  console.log(JSON.stringify(parsed, null, 2).slice(0, 500));
  console.log(`\n🎉 สำเร็จทั้งหมดใน ${el()}`);
} catch (e) {
  console.log(`\n❌ ERROR ที่ ${el()}`);
  console.log("message:", e?.message);
  if (e?.status) console.log("status :", e.status);
}
