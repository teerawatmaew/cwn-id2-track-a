# board.md · run roadcount-20261211-134523
กระดานความรู้กลาง: อ่านก่อนเริ่มงาน เพิ่มข้อค้นพบแบบต่อท้ายเท่านั้น (ระบุผู้เขียนและเวลา)

- [2026-12-11 13:46:37 · B01@cyolo2] `docker compose config` ผ่าน; ตอนนี้ยังไม่มี `.env.example` หรือ `web/db/schema.sql` ใน app/

- [2026-12-11 13:48:34 · B08@cyolo2] ใน `app/` ยังไม่พบ `common.py` หรือชุดข้อมูล `vehicles-q0x2v`; จึงยังตรวจเกณฑ์จำนวนภาพและ `results/train/split.json` ไม่ได้.

- [2026-12-11 13:50:46 · B03#w1@yolo1] `web/lib/rules.ts` holds every R1–R4/G1–G12 constant and function and imports nothing. Main functions: `evaluateStatus` · `validateBatchSize` (G1/G3) · `validateImageFile`/`readImageSize` (G2, reads the real width×height from JPG/PNG headers) · `pickNext` (G4) · `withinTimeout`/`shouldRetry` (G5) · `checkQueueCap` (G6, returns `retryAfter`) · `validateOverride`/`textLength` (G8) · `summarizeUnit`/`reportCsv`/`bangkokDate` (G9–G11) · `pageAccess`/`apiAccess`/`canSeeUnit` (G12). `report.ts`, `access.ts` and `image.ts` just re-export these.

- [2026-12-11 13:50:46 · B03#w1@yolo1] Role values are `'staff' | 'reviewer' | 'admin'`. The seed and session code must use these exact strings.

- [2026-12-11 13:50:46 · B03#w1@yolo1] G5: a response at exactly 60 s counts as success. The Dispatcher's abort timer must be longer than 60000 ms; use `withinTimeout(ms)` from `rules.ts`.

- [2026-12-11 13:50:46 · B03#w1@yolo1] Run the tests with `node --experimental-strip-types --test web/lib/rules.test.mts` (Node 22). The `.mts` extension keeps the test out of Next.js's type-check. BUG_MODE is read on every call, not once at startup.

- [2026-12-11 13:50:46 · B03#w1@yolo1] TEST-DATA says `นับรถบัสเกิน` is 11 code points, but it is actually 12. It is still ≥ 10, so the G8 result doesn't change.

- [2026-12-11 13:51:17 · B03#r1@cyolo2] ตรวจยืนยัน unit test ผ่าน 189/189 ทั้งสองโหมดครับ.

- [2026-12-11 13:53:33 · B11@cyolo2] `ai/eval/eval_hidden.py`, `failover.py` และ `summarize.py` ยังไม่มีใน app; ข้อจำกัดงานนี้ให้เขียนได้เฉพาะ `loadgen.py`

- [2026-12-11 13:55:37 · B09#w1@yolo1] `ai/train/train.py` (B09) เป็นทั้งตัวเทรนและตัววัด validation: `train` (ค่าตั้งต้น) เทรน 2 GPU · `eval` วัด Baseline (COCO 2/5/7) เทียบกับรุ่นที่เทรน เลือก conf_threshold จาก validation แล้วเขียน `val_predictions.jsonl`, `val-metrics.json` และใส่ค่าลง `train-config.json` · `recompute --file` คำนวณซ้ำ · `selftest` ตรวจสูตร · dry-run ใช้ `--dry-run` · ยังไม่มีไฟล์ `eval_val.py` แยก ถ้าต้องมีตามที่ DESIGN.md ระบุ ให้บล็อกที่รับผิดชอบเขียนเป็นตัวเรียก `train.py eval`

- [2026-12-11 13:55:37 · B09#w1@yolo1] ผลเทรนเขียนลง `app/results/train/` ซึ่งเป็นค่าตั้งต้นเดียวกับ prepare_data.py: `train-log.csv` (`tag,ts_utc,step,epoch,train_loss,lr,gpu_mem_mb` 1 แถวต่อ 1 optimizer step) และ `val-log.csv` (`tag,ts_utc,epoch,step,val_loss,val_metric=mAP50`) เขียนต่อท้ายทันทีระหว่างเทรน ให้ Dashboard (B12) อ่านสดได้

- [2026-12-11 13:55:37 · B09#w1@yolo1] ยังไม่มี `ai/train/common.py` และไม่มีบล็อกไหนในแผนรับเขียน · ระหว่างนี้ train.py คิด SEED เองด้วยสูตร sha256(NONCE)[:8] จาก env NONCE หรือ hw/nonce.txt · แต่ prepare_data.py ต้องใช้ common.py (SEED, ORDER) จริง ๆ ถ้าไม่มีจะหยุดทำงานทันที

- [2026-12-11 13:55:37 · B09#w1@yolo1] ultralytics 8.4.x ไม่พึ่ง PyYAML แล้ว สคริปต์ที่ `import yaml` ต้องติดตั้ง pyyaml เองหรือใช้ `ultralytics.utils.YAML`

- [2026-12-11 13:56:41 · B09#r1@cyolo2] `train.py` ผ่าน `py_compile` และ `selftest`; ยังไม่มี `eval_val.py` แยก และยังไม่มีผลทดสอบเทรนจริงบน 2 GPU.

- [2026-12-11 13:57:00 · B05#w1@yolo1] `web/dispatcher/index.ts` does not import `pg`. Whoever starts it (instrumentation or a route) must pass their own pool: `ensureDispatcher({ pool })`. It starts 4 workers, one dispatcher per process. Other optional settings: `aiBaseUrl`, `aiApiKey`, `aiMode` (read from env by default), and `uploadDir` (default `UPLOAD_DIR` or `/data/uploads`; a relative `items.storage_path` is resolved against it).

- [2026-12-11 13:57:00 · B05#w1@yolo1] The dispatcher's SQL uses the table and column names from the ER diagram in DESIGN §2. The schema must have: `dispatcher_state(id=1, paused, consecutive_urgent, next_seq)` · `upstream_stats(upstream PK, response_count, last_response_at, last_ok_at, last_fail_at)` · `attempts(item_id, attempt_no, http_status, x_upstream, x_request_id, latency_ms, at)` · `detections(item_id, cls, conf, x1, y1, x2, y2)` · `items(... status, original_status, seq, attempts, cnt_car/bus/truck, x_upstream, x_request_id, last_error, finished_at, image_w, image_h, storage_path, original_filename, urgent, created_at, enqueue_order)`.

- [2026-12-11 13:57:00 · B05#w1@yolo1] Helpers for B06: `setPaused(pool, bool)` for `/api/test/dispatcher` · `ensureDispatcherState(pool)` · `registerUpstreams(pool)` (adds the `mock-ai-0`/`mock-ai-1` rows; workers re-add them every 5 s while idle, so a reset is covered). In mock mode, X-Upstream is mapped by port: 8101 → `mock-ai-0`, 8201 → `mock-ai-1`. The nginx mock config must keep those ports.

- [2026-12-11 13:57:00 · B05#w1@yolo1] Rows in `upstream_stats` are counted per upstream that actually answered, which is the last address in X-Upstream (500 counts too). Earlier addresses in the list, and 502/503/504 that nginx generates itself, only set `last_fail_at`. If an item is deleted by a reset while it is being sent, the dispatcher writes nothing for it.

- [2026-12-11 13:57:43 · B06@yolo1] B01 left web/ without package.json, tsconfig, Dockerfile, db/schema.sql or seed. B06 tested against a reference schema and seed at /workspace/.agent-team/roadcount-20261211-134523/work/B06-harness/schema.sql and seed.mjs (DESIGN §2 tables, pre-registers mock-ai-0/1 in upstream_stats). Needed deps: next@15 react@19 pg @types/pg.

- [2026-12-11 13:57:43 · B06@yolo1] users.password_hash must be `scrypt$<salt hex>$<key hex>` (64-byte key; `hashPassword` in web/lib/password.ts) or bcrypt `$2…` (checked in SQL with crypt(), needs pgcrypto). Session cookie is `rc_session` (HttpOnly, SameSite=Lax, 12 h).

- [2026-12-11 13:57:43 · B06@yolo1] web/lib/db.ts exports `pool()`, `query()`, `withTx()` and `SUBMIT_LOCK_KEY` (advisory lock for G6 and test/reset). B13 can pass `pool()` to B05's dispatcher. Uploads go to `UPLOAD_DIR` (default /data/uploads) as `<item id>.jpg|png`, with an absolute storage_path.

- [2026-12-11 13:57:43 · B06@yolo1] API surface: /api/auth/{login,logout,me} · POST /api/submit (field files, files[] or file, plus urgent) · GET /api/items?status= · POST /api/items/:id/override {status,reason} · GET /api/report?date= · /api/report/csv?date= · GET /api/telemetry → {pending, upstreams:[{upstream,state,count}]} · /api/test/{reset,dispatcher}. Pages can call `requirePage(path)` from lib/session.ts.

- [2026-12-11 13:57:43 · B06@yolo1] web/middleware.ts guards /submit /results /report /telemetry (signed out → 307 /login · wrong role → 403). It looks up the role by fetching http://127.0.0.1:$PORT/api/auth/me (override with INTERNAL_ORIGIN). It deliberately does not match /api/* so large multipart bodies never pass through middleware.

- [2026-12-11 14:01:17 · B05#w2@yolo1] G5 ใน dispatcher ตอนนี้ตัดสินจากเวลาจริงที่ยังไม่ปัดเศษ (`withinTimeout(rawMs)`) ไม่มีการหัก slack แล้ว ส่วน timer สำหรับยกเลิกคำขอตั้งไว้ที่ 60.5 วินาที ดังนั้นคำตอบที่ช้ากว่า 60000 ms แม้แค่เล็กน้อยจะนับว่าไม่สำเร็จ ถ้าต้องการทดสอบเคส 59/60/61 วินาทีโดยไม่ต้องรอจริง ให้ส่ง `now` (นาฬิกาปลอม) เข้า `sendDetect({..., now})`

- [2026-12-11 14:01:17 · B05#w2@yolo1] ชุดตรวจ B05 อยู่ที่ /workspace/.agent-team/roadcount-20261211-134523/work/B05-check/check.test.ts (`npx tsx --test` + postgres:16-alpine ที่พอร์ต 55432 + schema ของ B06-harness) ครอบคลุม G4 ตามลำดับใน TEST-DATA และ G5 ok/fail2/poison/JSON ผิดรูป รันผ่าน 9/9 แล้ว บล็อกที่ทำ web/db/schema.sql จริงนำไปใช้ต่อได้

- [2026-12-11 14:02:16 · B09#w2@yolo1] `ai/train/eval_val.py` now exists and calls `train.py eval`. Usage: `eval_val.py [--dry-run]` · `--selftest` · `--recompute <jsonl>`. It writes `conf_threshold` and `imgsz` (plus `image_size` with the same value) into `results/train/train-config.json`.

- [2026-12-11 14:02:16 · B09#w2@yolo1] `train.py train` refuses to run without 2 CUDA GPUs (CPU only with `--dry-run`). It starts no new epoch past `--budget-min` 52, and a watchdog terminates the job at `--kill-min` 56 and keeps best.pt from the last finished epoch. In train-config.json, `epochs` is the number of epochs actually completed and `epochs_planned` is the number requested. It also writes `results/train/train-state.json`, updated every epoch.

- [2026-12-11 14:02:22 · B05#r2@cyolo2] รันชุดตรวจ B05 ซ้ำกับ PostgreSQL 16 แล้วผ่าน 9/9 รวมลำดับ G4 จาก TEST-DATA และ retry กรณี JSON ผิดรูป.

- [2026-12-11 14:03:47 · B09#r2@cyolo2] ตรวจแล้ว `py_compile` และ metric selftest ผ่าน แต่ dry-run หยุดเพราะไม่มีค่า nonce และยังไม่มีผลเทรนจริงบน 2 GPU.
