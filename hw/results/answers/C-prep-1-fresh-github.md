# ตรวจเว็บจากโค้ดบน GitHub ด้วยป้ายจริง · คำตอบของ AI

เวลา: 2026-12-15 · วิธี: `git clone` repo สาธารณะลงโฟลเดอร์ใหม่ใน container → `cp .env.example .env` → `docker compose up -d --build` (3 คำสั่งตามสเปก)

| เรื่อง | ผล |
|---|---|
| ป้ายที่คาด | `hw-2a-anrv0j` |
| ผลตรวจ | health 200 · ทุก service ขึ้น · NGINX รีสตาร์ต 0 ครั้ง · `build-stamp` = `hw-2a-anrv0j` · `log_format` ของ NGINX ลงท้าย `hw-2a-anrv0j` · ไม่มีอะไรต้องแก้ |
| การแก้ | — |
| หมายเหตุการตรวจ | รอบแรกชนพอร์ตกับ stack `roadcount` ที่เปิดขึ้นเองหลัง container รีสตาร์ต ผลรอบนั้นจึงไม่นับ · หยุด stack เดิมชั่วคราวแล้วตรวจใหม่ · เปิดกลับแล้ว health 200 |
