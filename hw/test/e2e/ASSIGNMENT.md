# การแบ่งงานเขียน Playwright · ระยะ D4

รายการต่อไปนี้คัดตามกลุ่มใน `test/TEST-PLAN.md` หัวข้อ 9 (TC-PRI-1 และ TC-MOCK-1 อยู่ในกลุ่ม A ตามตารางกลุ่ม แม้ปรากฏซ้ำในส่วนอื่นของแผน)

| กลุ่ม | รหัส TC | จำนวน | ไฟล์สเปกที่จะเขียน |
|---|---|---:|---|
| A · R1–R4 · G7 · mock | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R2-4 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-PRI-1 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 | 21 | `tests/a-status.spec.ts` |
| B · G1–G6 · telemetry · security · upstream · failover | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G4-1 · TC-G5-1 · TC-G6-1 · TC-G6-2 · TC-TEL-1 · TC-SEC-1 · TC-LB-1 · TC-FO-1 | 12 | `tests/b-queue.spec.ts` |
| C · login · roles · override · reports · results · AI CLI | TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G8-1 · TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 · TC-RES-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-AI-4 · TC-AI-5 | 15 | `tests/c-access-report.spec.ts` · `tests/c-ai-cli.spec.ts` |
| **รวม** | **48 Test Case** | **48** | |

`specs/smoke.spec.ts` เป็น smoke เพิ่มเติม 1 ข้อสำหรับยืนยัน health API และล็อกอิน `staff1`; ชื่อ smoke ไม่ขึ้นต้นด้วย `TC-` จึงไม่ปะปนกับรายการ 48 ข้อข้างต้น
