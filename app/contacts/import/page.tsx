import { ImportView } from "./ImportView";

export default function ImportPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Import contacts จาก CSV</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          อัปโหลดไฟล์ CSV ที่คุณรวบรวมเอง → จับคู่คอลัมน์กับ field → ตรวจทาน → นำเข้า
          (ตั้ง source = csv_import และ dedupe ด้วย email/phone โดยอัตโนมัติ)
        </p>
      </div>
      <ImportView />
    </div>
  );
}
