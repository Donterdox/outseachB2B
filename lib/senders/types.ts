// Adapter interface ร่วม — เปลี่ยนผู้ให้บริการ = แก้แค่ไฟล์ adapter ไม่กระทบ flow อื่น
export type SendResult = {
  ok: boolean;
  providerId?: string;
  error?: string;
};
