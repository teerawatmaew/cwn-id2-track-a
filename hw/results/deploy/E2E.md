# E2E · C1 · 10 รายการแรกของ ORDER ผ่านเว็บ (AI_MODE=gpu)

สร้างเมื่อ 2026-12-21T07:48:06Z ด้วย `hw/app/ai/deploy/e2e_report.py` · อ่านจากเว็บ `http://localhost:13430` ในชื่อ `staff1` · item ids saved by gpu-e2e.mjs (c1-items.json, batch b7d7c5a7-be89-437b-9b43-180fd755bb3e)

build-stamp: ป้าย `hw-2a-anrv0j` · AI_MODE `gpu` · commit `7d21718` · instance `67088063` · เวลาเซิร์ฟเวอร์ `2026-12-21T07:48:06.502Z`

| # | item | request_id | x_upstream | status | พบใน nginx_access.log |
|---|---|---|---|---|---|
| 1 | `8df7e56d` | `cf7cc0cb0591389283048b79776cbf44` | `127.0.0.1:8104` (GPU 0) | WARN | yes · status 200 · `127.0.0.1:8104` |
| 2 | `18c15efe` | `31f9d2ce0936f303e525d4d3d706996e` | `127.0.0.1:8103` (GPU 0) | WARN | yes · status 200 · `127.0.0.1:8103` |
| 3 | `f96f9148` | `b932020e21a68066e059a02cd283930b` | `127.0.0.1:8203` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8203` |
| 4 | `016d23cf` | `9e13e1b377b131b3510b45d3a9440f0a` | `127.0.0.1:8204` (GPU 1) | WARN | yes · status 200 · `127.0.0.1:8204` |
| 5 | `66450f72` | `ddedaa398f748cbab79719a433069eea` | `127.0.0.1:8202` (GPU 1) | WARN | yes · status 200 · `127.0.0.1:8202` |
| 6 | `e10cfbd9` | `a0b32d54b4d6859306fb091565f6fb98` | `127.0.0.1:8102` (GPU 0) | OK | yes · status 200 · `127.0.0.1:8102` |
| 7 | `003d57bb` | `6c58de76be2f1d21e27df80eccdaffce` | `127.0.0.1:8201` (GPU 1) | WARN | yes · status 200 · `127.0.0.1:8201` |
| 8 | `5533fb86` | `a69065565176a6f915c31d92c17aa6a9` | `127.0.0.1:8101` (GPU 0) | OK | yes · status 200 · `127.0.0.1:8101` |
| 9 | `bc55ae5a` | `ed9b941d7faf4d138b32b156380456ca` | `127.0.0.1:8203` (GPU 1) | WARN | yes · status 200 · `127.0.0.1:8203` |
| 10 | `28bc620e` | `9929052bcda41216ee1da6b84e61946f` | `127.0.0.1:8204` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8204` |

กลุ่ม GPU ใน x_upstream: GPU 0 · GPU 1

ตรวจ request_id กับ `nginx_access.log` ของเครื่องที่เช่า: ผ่านทุกรายการ
