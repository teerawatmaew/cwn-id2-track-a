# B1 · คำตอบของ AI · แตกงานเป็นบล็อก

เวลา: 2026-12-11T06:24:22Z · ไฟล์ผล: [plan/blocks.json](../../plan/blocks.json) · [plan/dag.png](../../plan/dag.png)

- `doctor`: พร้อม ([B1-dag/doctor.txt](B1-dag/doctor.txt)) · ใน container มีบัญชีพร้อมมากกว่านี้ แต่งานเดี่ยวใช้เฉพาะ `yolo1` และ `cyolo2` ของผู้สอบ
- 13 บล็อก · สกิล 4 แบบ: `cyolo` 7 · `review` 3 (B03 กติกา · B05 Dispatcher · B09 เทรน) · `yolo` 2 · `image` 1
- `dag`: OK ไม่มี ERROR · สายวิกฤต B01 → B03 → B06 → B07 → B13 ยาว 9.6M token ([B1-dag/dag-check.txt](B1-dag/dag-check.txt))
- nonce/ป้ายเครื่องไม่ hard-code (อ่านจาก env `NONCE` · `STUDENT_TAG`) · class map 12 → 3 คลาสตาม TEST-DATA.md · ห้ามใช้ split test
