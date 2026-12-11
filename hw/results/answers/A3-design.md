# A3 · คำตอบของ AI · Design

เวลา: 2026-12-11T04:38:42Z · ไฟล์ผล: [docs/DESIGN.md](../../docs/DESIGN.md)

- Mermaid 4 ภาพ: Architecture (flowchart) · ER (11 ตาราง) · Sequence · State
- API contract `POST /v1/detect` · Baseline เลือกด้วย header `X-Model: baseline`
- Outbox/Dispatcher: G3 (ตรวจก่อน INSERT) · G4 (`dispatcher_state` + claim transaction) · G5 (`X-Attempt` + retry ≤ 3) · G6 (advisory lock + สูตร Retry-After)
- ข้อกำหนดของเว็บเพื่อการตรวจครบ 5 ส่วน + ตาราง V1–V17 → กลไกในระบบ
- ไม่ระบุว่าบั๊กของ `BUG_MODE=1` อยู่ที่กติกาไหน (อ้าง BUGS-SECRET.md เท่านั้น) เพื่อให้ระยะ D5 หาบั๊กได้โดยไม่รู้ล่วงหน้า

## ตรวจว่า Mermaid แสดงผลได้

- 2026-12-11T04:39Z render ทั้ง 4 ภาพด้วย mermaid@11 (jsDelivr) ในเบราว์เซอร์ Playwright → `d0: OK` · `d1: OK` · `d2: OK` · `d3: OK`
- ภาพหน้าจอ: [A3-mermaid/design-mermaid-render.png](A3-mermaid/design-mermaid-render.png)
- ลอง mermaid-cli ก่อนแต่เปิด headless browser ในเครื่องไม่ได้ จึงเปลี่ยนมาใช้ Playwright
