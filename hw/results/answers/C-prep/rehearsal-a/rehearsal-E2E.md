# E2E · C1 · 10 รายการแรกของ ORDER ผ่านเว็บ (AI_MODE=gpu)

สร้างเมื่อ 2026-12-15T04:57:41Z ด้วย `hw/app/ai/deploy/e2e_report.py` · อ่านจากเว็บ `http://localhost:13430` ในชื่อ `staff1` · item ids saved by gpu-e2e.mjs (rehearsal-c1-items.json, batch 80459d8c-52aa-463d-aa60-af97a7260ddc)

build-stamp: ป้าย `hw-2a-anrv0j` · AI_MODE `gpu` · commit `3fc4ff9` · instance `dryrun-0000` · เวลาเซิร์ฟเวอร์ `2026-12-15T04:57:41.828Z`

| # | item | request_id | x_upstream | status | พบใน nginx_access.log |
|---|---|---|---|---|---|
| 1 | `a378ca1f` | `0d779fb1c63783eb3111af0f5e00229f` | `127.0.0.1:8101` (GPU 0) | ALERT | yes · status 200 · `127.0.0.1:8101` |
| 2 | `224918c7` | `db40e8b7505fe37c0d85adc0b28fbc36` | `127.0.0.1:8102` (GPU 0) | OK | yes · status 200 · `127.0.0.1:8102` |
| 3 | `c56b0431` | `a334025ac1ee1a363dc9fb28bc5c276e` | `127.0.0.1:8201` (GPU 1) | WARN | yes · status 200 · `127.0.0.1:8201` |
| 4 | `c1adf524` | `ab22eaf761abc5d4b798aee870eef65f` | `127.0.0.1:8202` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8202` |
| 5 | `7e5807da` | `c88413b5127524fad2e046f08376d5f3` | `127.0.0.1:8202` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8202` |
| 6 | `8553a518` | `f7530b0082294eec9ec8a78cc77a0304` | `127.0.0.1:8201` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8201` |
| 7 | `4adf003a` | `8c2d712b3ab9d5b118bd7d1d209af9db` | `127.0.0.1:8202` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8202` |
| 8 | `2a93c0f1` | `1d5b058c88bba6d2439f78973115c7ae` | `127.0.0.1:8201` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8201` |
| 9 | `977ded8d` | `4bfb9056c6f7d3ba7f5f0e21114bc34e` | `127.0.0.1:8202` (GPU 1) | WARN | yes · status 200 · `127.0.0.1:8202` |
| 10 | `7fe1361c` | `1c0d0b0bc694927dc883b2bcebffbf5c` | `127.0.0.1:8201` (GPU 1) | OK | yes · status 200 · `127.0.0.1:8201` |

กลุ่ม GPU ใน x_upstream: GPU 0 · GPU 1

ตรวจ request_id กับ `nginx_access.log` ของเครื่องที่เช่า: ผ่านทุกรายการ
