# รับ nonce และใส่ป้ายเครื่องจริง · คำตอบของ AI

เวลา: 2026-12-15 · ที่มา: ผู้สอนแจกในตารางลงทะเบียน (คอลัมน์ nonce ของเลขผู้สอบ 2)

| เรื่อง | ค่า |
|---|---|
| nonce | `anrv0jf5b9kf` · ตรวจแล้ว 12 ตัวอักษร `a–z` `0–9` |
| ป้ายเครื่อง | `hw-2a-anrv0j` |
| SEED | `686155665` (sha256 ของ nonce · 8 ตัวแรก ฐาน 16) |
| ไฟล์ที่แก้ | `hw/app/.env.example` (`STUDENT_TAG` · `NONCE`) · `submission.json` (`tag`) · `hw/docs/DESIGN.md` · `hw/DELIVERY.md` |
| branch `evidence-live` | สร้างแบบไม่มีประวัติร่วมกับ `main` · มีไฟล์เดียว `evidence/live/TAG` = `hw-2a-anrv0j` · push 1 ครั้งตามขั้นที่ 1 ของระบบหลักฐาน |
| ยังรอ | ชุดวัดผลลับ (`hidden_eval/` + `manifest.csv`) · `recorder.py` + sha256 · `hw_checker` |
