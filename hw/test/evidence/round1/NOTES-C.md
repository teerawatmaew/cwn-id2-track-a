# บันทึกผลกลุ่ม C

รัน `specs/group-c-access-report.spec.ts` และ `specs/group-c-ai-cli.spec.ts` ด้วย `RESULTS_JSON=test/e2e/results/group-c.json` · ผล **ผ่าน 14 · ไม่ผ่าน 1** จาก 15 TC · ไม่มีข้อที่ล้มเพราะสคริปต์ทดสอบ

| ไฟล์ | TC |
|---|---|
| `specs/group-c-access-report.spec.ts` | TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G8-1 · TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 · TC-RES-1 |
| `specs/group-c-ai-cli.spec.ts` | TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-AI-4 · TC-AI-5 |

## ข้อที่ไม่ผ่าน

### TC-AI-3 · `loadgen.py` / `eval_hidden.py` ยิง NGINX จำลอง

| หัวข้อ | รายละเอียด |
|---|---|
| ผลที่คาด (TEST-PLAN 5.3) | คำขอสำเร็จและมี `tag=hw-2a-test01` ในบรรทัด `nginx_access.log` |
| ผลที่ได้ | สคริปต์ผ่าน: raw output มี 450 คำขอ ทุกคำขอ `status=200`, `error=null`, `tag=hw-2a-test01`; พบ upstream ครบสองที่อยู่ · `summarize.py`, `eval_hidden.py` และ `--help` ทั้งสามคำสั่งผ่าน · assertion เรื่อง tag ใน log ไม่ผ่าน เพราะบรรทัด log ใช้ `hw-2a-<nonce6>` |
| วิธีที่สองที่ใช้ยืนยัน | จับคู่ `request_id` ของ raw output กับ `nginx_access.log`: พบครบ **450/450** รายการ · ทุกบรรทัดตรงกันมี status `200` และ upstream สองที่อยู่ตาม raw output แต่ tag ใน log เป็น `hw-2a-<nonce6>` ทั้งหมด |
| สรุป | **ระบบ/สภาพแวดล้อมผิดตามเกณฑ์แผน** (ไม่ใช่สคริปต์): NGINX จำลองที่เปิดอยู่บันทึก tag คงที่เป็น placeholder แม้ CLI ระบุ `--tag hw-2a-test01` และผลดิบเก็บ tag ถูกต้อง · ไฟล์หลักฐาน CLI: `test/evidence/ai/loadgen_raw.jsonl` |

## ข้อสังเกตที่ผ่านตามแผน

- **TC-G8-1:** override API และ `/api/items` ไม่แสดงฟิลด์ประวัติผู้แก้/เวลา/เหตุผลก่อน-หลังที่มองเห็นได้ · ตรวจ UI/API เท่านั้นตามข้อจำกัดใน TEST-PLAN; ยืนยันสถานะที่เห็นเป็น `OK` และ `data-original-status`/`originalStatus` ยังคง `WARN`
- **TC-G12-2:** reviewer1 แก้ผลและอ่าน CSV ได้ตามบทบาท; staff1/staff2 และ admin1 ถูกปฏิเสธ override/CSV ตามเมทริกซ์ · staff ส่งงานได้ตามสิทธิ์
- **TC-RES-1:** ใช้ชื่อไฟล์ไม่ซ้ำที่มี suffix mock รองรับ เพื่อให้ได้ 301 รายการจริงโดยไม่ชนการ deduplicate ชื่อเดิม · ตรวจแถวแรก/ตัวกรอง/ข้อมูลครบทุกแถว
