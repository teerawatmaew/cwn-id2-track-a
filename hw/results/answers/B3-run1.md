# B3 รอบ 1 · คำตอบของ AI

เวลา: 2026-12-11T07:08:06Z · run `roadcount-20261211-134523` · 13:45–14:04 (19 นาที) · หลักฐาน: [B3-run1/](B3-run1/)

## ผล
- ok 9 · bad_output 2 (B02 โลโก้ · B09 เทรน ไม่ APPROVED ใน 2 รอบ) · blocked 3 (B07 · B12 · B13)
- tokens: Codex 11 ครั้ง · Claude 6 ครั้ง ([B3-run1/stats.txt](B3-run1/stats.txt)) · โควตาหลังรอบ: Codex ใช้ 7% ของรอบเดือน · Claude รอบ 5 ชม. 34% สัปดาห์ 27%

## สาเหตุ
1. **B02:** บัญชี Codex แพลน free ไม่มีเครื่องมือ `image_gen` ([out/B02.md](B3-run1/out/B02.md))
2. **ไฟล์ไม่ครบ ทั้งที่สถานะ ok:** prompt ที่ export มีบรรทัด "เขียนเฉพาะ <output>" แต่เกณฑ์ done ของผมระบุหลายไฟล์ → Codex เขียนไฟล์เดียวแล้วรายงานว่าเกณฑ์ไม่ครบ (B01 ไม่มี `.env.example` `schema.sql` · B04 ไม่มี Dockerfile `nginx.conf` · B08 ไม่มี `common.py` · B10 ไม่มี `cluster.sh` NGINX · B11 มีแค่ loadgen)
3. **B09:** เกณฑ์ "เทรนบน 2 GPU หยุดก่อน 60 นาที" ตรวจใน container ไม่ได้ และ dry-run ล้มเพราะไม่มี `common.py` (ผลจากข้อ 2)

## แก้แผน (ยังไม่ใช้โทเค็น)
- `blocks.json`: ทุกบล็อกระบุ "ไฟล์ของบล็อกนี้" · B02 ให้วาดด้วย Python + Pillow · B09 เกณฑ์ = รองรับ 2 GPU + ตัวตัดเวลา (ตรวจจากโค้ด) + dry-run ด้วย NONCE ทดสอบ
- `graph.json` หลัง export: เปลี่ยนบรรทัด "เขียนเฉพาะ <output>" เป็น "ห้ามแก้ไฟล์ที่บล็อกอื่นรับผิดชอบ · เขียนได้ทุกไฟล์ของบล็อกนี้" (11 บล็อก) · prompt ภาพของ B02 → Pillow · ผ่าน validate_graph และ dry-run ([graph-fixed-for-run2.json](B3-run1/graph-fixed-for-run2.json))
