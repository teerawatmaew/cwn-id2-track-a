# System Design · RoadCount (โจทย์ 1 · แทร็ก A)

**ระบบ:** RoadCount — นับ `car` · `bus` · `truck` จากภาพกล้องตามแยก แล้วตัดสินความหนาแน่น
**แทร็ก:** A · YOLO11s Fine-tune · FastAPI Micro-batching · NGINX 1.27 `least_conn` + Passive Failover
**เลขผู้สอบ:** 2 · **ป้ายเครื่อง (`STUDENT_TAG`):** `hw-2a-<nonce6>` (เติมวัน T0)
**อ้างอิง:** [REQUIREMENTS.md](REQUIREMENTS.md) · [USER-STORIES.md](USER-STORIES.md) · [problems/01_roadcount.md](https://github.com/Tuchsanai/Teaching_CWN2026/blob/main/05_Final_Homework/problems/01_roadcount.md) · [README.md โจทย์กลาง](https://github.com/Tuchsanai/Teaching_CWN2026/blob/main/05_Final_Homework/README.md)

---

## 1. Architecture (Mermaid 1/4)

2 ฝั่งคุยกันด้วย HTTP โดยตรง **ไม่มี message broker**

1. **เครื่องเรา** (`hw/app/docker-compose.yml`): `web` (Next.js + Dispatcher ใน process เดียว · พอร์ต 3430) · `db` (PostgreSQL 16 · Outbox) · ชุดโหมดจำลอง `nginx` + `mock-ai-0` + `mock-ai-1`
2. **เครื่องที่เช่า 1 โหนด × 2 GPU** (`AI_MODE=gpu`): NGINX พอร์ต 8080 (พอร์ตเดียวที่เปิดออกอินเทอร์เน็ต) → FastAPI micro-batching พอร์ต `8101–8104` (GPU 0) และ `8201–8204` (GPU 1)

```mermaid
flowchart LR
    U["Browser / Playwright"] -->|"HTTP :3430"| WEB["web: Next.js + Rule Engine (lib/rules.ts)"]

    subgraph LOCAL["Local machine - docker compose"]
        WEB <-->|"SQL"| DB[("db: PostgreSQL 16 Outbox + audit")]
        WEB --> VOL["volume: /data/uploads"]
        DISP["Dispatcher loop inside web (G4 4:1 · G5 retry)"] <-->|"FOR UPDATE SKIP LOCKED"| DB
        DISP --> VOL
        MNGX["nginx :8080 least_conn + failover"]
        M0["mock-ai-0 :8101"]
        M1["mock-ai-1 :8201"]
        MNGX --> M0
        MNGX --> M1
        MNGX -->|"log_format hw"| MLOG["hw/app/logs/nginx_access.log"]
    end

    subgraph GPU["Rented node 2 GPU - label hw-2a-nonce6"]
        NGX["NGINX 1.27 :8080 least_conn + failover + API key"]
        G0["GPU 0: FastAPI micro-batch :8101-8104"]
        G1["GPU 1: FastAPI micro-batch :8201-8204"]
        NGX -->|"CUDA_VISIBLE_DEVICES=0"| G0
        NGX -->|"CUDA_VISIBLE_DEVICES=1"| G1
        NGX -->|"log_format hw"| GLOG["~/hw/results/serving/nginx_access.log"]
    end

    DISP -->|"AI_MODE=mock · Bearer key"| MNGX
    DISP -->|"AI_MODE=gpu · Bearer key"| NGX
```

**หลักการ**

- เครื่องที่เช่าเรียกกลับมาเครื่องเราไม่ได้ → **Dispatcher เป็นฝ่ายเรียก NGINX เสมอ**
- **กติกา R1–R4 + G7 คิดที่เว็บที่เดียว** (`web/lib/rules.ts`) · ฝั่งโมเดล/mock ส่งกลับแค่ `raw` + `answer`
- สลับโหมดด้วย `.env`: `AI_MODE=mock` → `AI_BASE_URL=http://nginx:8080` · `AI_MODE=gpu` → `AI_BASE_URL=http://<ip ของ Vast>:<พอร์ตที่ map ของ 8080>`
- R4 ใช้ขนาดภาพที่ **เว็บอ่านจากไฟล์จริงตอนรับ** (`image-size` อ่าน header JPG/PNG) ไม่เชื่อค่าจากโมเดล

---

## 2. ER Diagram (Mermaid 2/4)

```mermaid
erDiagram
    UNITS ||--o{ USERS : has
    UNITS ||--o{ BATCHES : owns
    USERS ||--o{ SESSIONS : holds
    USERS ||--o{ BATCHES : submits
    USERS ||--o{ OVERRIDES : performs
    BATCHES ||--|{ ITEMS : contains
    ITEMS ||--o{ DETECTIONS : produces
    ITEMS ||--o{ OVERRIDES : audited_by
    ITEMS ||--o{ ATTEMPTS : tried

    UNITS {
        text code PK
        text name
    }
    USERS {
        int id PK
        text username UK
        text password_hash
        text role
        text unit_code FK
    }
    SESSIONS {
        text token_hash PK
        int user_id FK
        timestamptz expires_at
    }
    BATCHES {
        uuid id PK
        text unit_code FK
        int submitted_by FK
        boolean urgent
        int item_count
        timestamptz created_at
    }
    ITEMS {
        uuid id PK
        uuid batch_id FK
        text unit_code FK
        date submit_date
        text original_filename
        bigint size_bytes
        text storage_path
        int image_w
        int image_h
        boolean urgent
        bigint enqueue_order UK
        text status
        text original_status
        int seq
        int attempts
        int cnt_car
        int cnt_bus
        int cnt_truck
        text x_upstream
        text x_request_id
        text last_error
        timestamptz created_at
        timestamptz finished_at
    }
    ATTEMPTS {
        bigint id PK
        uuid item_id FK
        int attempt_no
        int http_status
        text x_upstream
        text x_request_id
        int latency_ms
        timestamptz at
    }
    DETECTIONS {
        bigint id PK
        uuid item_id FK
        text cls
        numeric conf
        int x1
        int y1
        int x2
        int y2
    }
    OVERRIDES {
        bigint id PK
        uuid item_id FK
        int edited_by FK
        text status_before
        text status_after
        text reason
        timestamptz edited_at
    }
    DISPATCHER_STATE {
        int id PK
        boolean paused
        int consecutive_urgent
        int next_seq
    }
    UPSTREAM_STATS {
        text upstream PK
        int response_count
        timestamptz last_response_at
        timestamptz last_ok_at
        timestamptz last_fail_at
    }
```

- ดัชนี `items (status, urgent, created_at, enqueue_order) WHERE status = 'QUEUED'` สำหรับการหยิบ · `items (unit_code, submit_date)` สำหรับรายงาน · `items (created_at DESC)` สำหรับ `/results`
- `submit_date = (now() AT TIME ZONE 'Asia/Bangkok')::date` ตอนรับชุด (G9)
- `original_status` เขียนครั้งเดียวเมื่อได้สถานะแรก · `overrides` เพิ่มอย่างเดียว (G8)

---

## 3. Sequence Diagram (Mermaid 3/4)

```mermaid
sequenceDiagram
    actor S as Staff U1/U2
    participant W as web :3430
    participant DB as PostgreSQL Outbox
    participant D as Dispatcher
    participant N as NGINX :8080
    participant G as FastAPI GPU0/GPU1 or mock-ai
    actor R as Reviewer

    S->>W: POST /api/submit (files, urgent)
    W->>W: check G1 size, G2 type/bytes, G3 urgent max 5, read width x height
    W->>DB: BEGIN + advisory lock, count P (normal QUEUED+PROCESSING)
    alt normal batch and P + n > 200
        W-->>S: 429 + Retry-After (nothing saved)
    else accepted
        W->>DB: INSERT batch + items (QUEUED) COMMIT
        W-->>S: 201 Created
    end
    loop while not paused
        D->>DB: claim next item by G4 (FOR UPDATE SKIP LOCKED), set seq, PROCESSING
        loop until success or 3 sends
            D->>N: POST /v1/detect + Bearer key + X-Attempt
            N->>G: least_conn (next upstream on error/timeout)
            alt HTTP 200
                G-->>N: raw.boxes + answer
                N-->>D: 200 + X-Upstream + X-Request-Id
                D->>D: rules.ts: R1-R4 + G7
                D->>DB: save counts, boxes, status, original_status
            else non-200 or over 60 s
                N-->>D: 5xx / timeout
                D->>DB: attempts + 1, or ERROR after 3rd send
            end
        end
    end
    S->>W: GET /results (own unit)
    R->>W: POST /api/items/:id/override (reason 10+ chars)
    W->>DB: INSERT overrides, UPDATE status (keep original_status)
    R->>W: GET /report, /api/report/csv
```

---

## 4. State Diagram (Mermaid 4/4)

```mermaid
stateDiagram-v2
    [*] --> QUEUED : batch passes G1 G2 G3 G6
    QUEUED --> PROCESSING : claimed by G4, seq assigned, attempts 1
    PROCESSING --> PROCESSING : send failed and attempts below 3
    PROCESSING --> ERROR : 3rd send failed (G5)
    PROCESSING --> INVALID : short side below 320 px (R4)
    PROCESSING --> ALERT : T 31 or more, or truck 8 or more
    PROCESSING --> WARN : T 16-30, or big-vehicle share above 40 pct
    PROCESSING --> OK : none of the above
    OK --> WARN : reviewer override (G8)
    OK --> ALERT : reviewer override
    OK --> INVALID : reviewer override
    WARN --> OK : reviewer override
    WARN --> ALERT : reviewer override
    WARN --> INVALID : reviewer override
    ALERT --> OK : reviewer override
    ALERT --> WARN : reviewer override
    ALERT --> INVALID : reviewer override
    INVALID --> OK : reviewer override
    INVALID --> WARN : reviewer override
    INVALID --> ALERT : reviewer override
    ERROR --> [*] : final, staff may resubmit as new item
```

ลำดับการตัดสินใน `evaluateStatus()` (G7): R4 → `INVALID` ก่อน · แล้ว R1 (T ≥ 31) หรือ R3 → `ALERT` · แล้ว R1 (16–30) หรือ R2 → `WARN` · นอกนั้น `OK`

```ts
// web/lib/rules.ts (สาระสำคัญ · ค่าคงที่ทั้งหมดอยู่ไฟล์นี้ไฟล์เดียว)
export function evaluateStatus({ car, bus, truck, width, height }) {
  if (Math.min(width, height) < 320) return 'INVALID';      // R4
  const T = car + bus + truck, H = bus + truck;
  if (T >= 31 || truck >= 8) return 'ALERT';                // R1, R3
  if (T >= 16 || (T >= 1 && H * 100 > 40 * T)) return 'WARN'; // R1, R2
  return 'OK';
}
```

---

## 5. API contract · Dispatcher ↔ NGINX ↔ upstream

สัญญาเดียวกันทั้งโหมด GPU และโหมดจำลอง

| Method · Path | ผู้ตอบ | Auth | หน้าที่ |
|---|---|---|---|
| `GET /lb/health` | NGINX | ไม่ต้อง | `200 {"status":"ok"}` |
| `GET /health` | upstream | ไม่ต้อง | ความพร้อมของ process |
| `POST /v1/detect` | NGINX → upstream | `Authorization: Bearer <AI_API_KEY>` | ตรวจจับรถใน 1 ภาพ |

**Request** `POST /v1/detect` · `multipart/form-data` field `file` (ไบต์ภาพพร้อมชื่อไฟล์เดิม เช่น `c12_b1_t3.jpg`) · header `X-Attempt: 1|2|3` (ให้ mock ตอบ `fail2` ได้ถูกแม้ NGINX สลับ container) · `X-Item-Id: <uuid>` · timeout ฝั่ง Dispatcher 60 วินาที

**Response 200** · header `X-Request-Id` (32 hex · `$request_id`) และ `X-Upstream` (`$upstream_addr`) ที่ NGINX แนบด้วย `always`

```json
{
  "server": "gpu1-8201",
  "batch_size": 6,
  "model_ms": 14.2,
  "image": {"width": 640, "height": 640},
  "raw": {
    "boxes": [{"cls": "car", "conf": 0.9134, "xyxy": [12, 40, 118, 96]},
              {"cls": "truck", "conf": 0.2210, "xyxy": [300, 210, 420, 330]}],
    "conf_threshold": 0.25,
    "imgsz": 640
  },
  "answer": {"car": 1, "bus": 0, "truck": 0}
}
```

- `raw.boxes` = ทุกกรอบที่ `conf ≥ 0.10` · `conf` ทศนิยม 4 ตำแหน่ง · `xyxy` พิกเซลของภาพต้นฉบับ · `cls` ∈ `car` `bus` `truck`
- `raw.conf_threshold` = ค่าเดียวที่เลือกจาก validation (0.10–0.90) ใช้ตลอดทั้ง Baseline และโมเดลที่เทรน · `answer` นับเฉพาะกรอบที่ `conf ≥ conf_threshold`
- Baseline (`yolo11s.pt` ไม่เทรน) ใช้ endpoint เดียวกัน เลือกด้วย header `X-Model: baseline` · map COCO 2→`car` · 5→`bus` · 7→`truck` · คลาสอื่นทิ้ง
- Error: `400` ภาพอ่านไม่ได้ · `401` key ขาด/ผิด (NGINX ตรวจ) · `500` inference ล้ม หรือ mock `poison`/`fail2` · `502/503/504` upstream ล่มหรือเกินเวลา

**NGINX (โหมด GPU)**

```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-2a-<nonce6>';
access_log /root/hw/results/serving/nginx_access.log hw;
error_log  /root/hw/results/serving/nginx_error.log warn;

upstream detect {
    least_conn;
    server 127.0.0.1:8101 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8102 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8103 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8104 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8201 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8202 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8203 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8204 max_fails=1 fail_timeout=10s;
    keepalive 64;
}
# location /v1/ : ตรวจ Authorization กับ AI_API_KEY (ไม่ตรง → 401)
#   proxy_next_upstream error timeout non_idempotent;
#   add_header X-Request-Id $request_id always;  add_header X-Upstream $upstream_addr always;
```

- `nginx_c1.conf` = upstream `127.0.0.1:8101` ตัวเดียว (`MAX_BATCH=1`) · `nginx_c2.conf` = `127.0.0.1:8101` ตัวเดียว (micro-batching) · `nginx.conf` = แบบที่ 3 ข้างบน
- ล็อกไฟล์เดียวต่อเนื่องตั้งแต่ `serve` ถึง `failover` ไม่หมุนไฟล์ · upstream ทุกตัวเป็น `127.0.0.1`

---

## 6. Outbox และ Dispatcher (G3 · G4 · G5 · G6)

### G3 · ชุดด่วน
- `POST /api/submit` อนุญาตเฉพาะบทบาทผู้ส่งงาน · `urgent=true` ต้องมี 1–5 ไฟล์ (`MAX_URGENT = 5` ใน `rules.ts`) · เกิน → 400 ไม่บันทึก · ชุดปกติใช้ G1 (1–30)
- ตรวจทุกไฟล์ก่อน INSERT: magic bytes (`FF D8 FF` = JPG · `89 50 4E 47` = PNG) และ `size ≤ 5,242,880` (G2) และอ่าน `width × height`

### G6 · เพดาน 200 + HTTP 429
- ทำใน transaction เดียวพร้อม `pg_advisory_xact_lock(<คงที่>)` กัน `staff1` และ `staff2` ส่งพร้อมกัน
  1. ชุดด่วน → ข้ามการตรวจ G6
  2. ชุดปกติ → `P = count(*) FROM items WHERE urgent = false AND status IN ('QUEUED','PROCESSING')`
  3. `P + n > 200` → `ROLLBACK` · ลบไฟล์ชั่วคราว · ตอบ 429 + `Retry-After: max(60, ceil((P+n−200)/8)*60)` + ข้อความใน `submit-error`
  4. ผ่าน → INSERT `batches` + `items` (`QUEUED`, `enqueue_order` เพิ่มตามลำดับไฟล์) → `COMMIT`

### G4 · ลำดับ 4 : 1 และ `data-seq`
- ตาราง `dispatcher_state` 1 แถว: `paused` · `consecutive_urgent` · `next_seq`
- ทุกการหยิบอยู่ใน transaction ที่ล็อกแถว `dispatcher_state` (`FOR UPDATE`) เพื่อให้ `seq` เรียงแน่นอนแม้มี worker หลายตัว
  1. `paused` → ไม่หยิบ รอ 100 ms
  2. `normal_waiting = EXISTS(QUEUED AND urgent = false)`
  3. ถ้า `normal_waiting` และ `consecutive_urgent ≥ 4` → หยิบปกติที่เก่าที่สุด · `consecutive_urgent = 0`
  4. นอกนั้นหยิบด่วนที่เก่าที่สุดก่อน (`consecutive_urgent + 1`) · ไม่มีด่วน → หยิบปกติ (`consecutive_urgent = 0`)
  5. เรียงในกลุ่มด้วย `created_at, enqueue_order` · `next_seq + 1` → `seq` · `PROCESSING` · `attempts = 1` · `COMMIT` แล้วจึงส่ง HTTP นอก transaction
- worker พร้อมกัน 4 ตัว (ชุด 30 ภาพ × 200 ms ÷ 4 ≈ 1.5 วินาที < 60 วินาที)

### G5 · ลองซ้ำ ≤ 3 ครั้ง
- ส่งไม่สำเร็จ (HTTP ≠ 200 · เกิน 60 วินาที · เชื่อมต่อไม่ได้ · JSON แปลงไม่ได้) → บันทึก `attempts` แถวใหม่ · ถ้า `attempts < 3` เพิ่ม `attempts` แล้วส่งซ้ำด้วย `X-Attempt` ใหม่ (คง `seq` เดิม ไม่นับเป็นการหยิบใหม่ของ G4) · ครบ 3 → `ERROR` (`original_status = ERROR`)
- สำเร็จ → `evaluateStatus()` ด้วย `answer` + ขนาดภาพจริง → บันทึก `status` · `original_status` · `cnt_*` · `detections` · `x_upstream` · `x_request_id`
- `upstream_stats` นับทุกคำตอบ HTTP ที่ได้จาก upstream (รวม 500) แยกตาม `X-Upstream`

### `data-state` ของ `upstream-row`
- `down` เมื่อคำขอล่าสุดที่ส่งไป upstream นี้ล้มเหลว (`last_fail_at > last_ok_at`) **หรือ** ไม่มีคำตอบจาก upstream นี้ใน 30 วินาทีล่าสุดขณะที่ upstream อื่นมี · นอกนั้น `up`
- โหมดจำลองลงทะเบียน upstream ไว้ล่วงหน้า 2 ตัว (`mock-ai-0` · `mock-ai-1`) ให้มีแถวตั้งแต่เริ่ม

---

## 7. ข้อกำหนดของเว็บเพื่อการตรวจ (ครบ 5 ส่วน)

### ส่วนที่ 1 · การเปิดระบบ

```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```

- `GET http://127.0.0.1:3430/api/health` → 200 `{"status":"ok"}` ภายใน 600 วินาที โดยไม่แก้ไฟล์ใด (migrate + seed อัตโนมัติตอน `web` เริ่ม)
- `.env.example`: `AI_MODE=mock` · `AI_BASE_URL=http://nginx:8080` · `AI_API_KEY=hw-mock-key` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `BUG_MODE=0` · `MOCK_DELAY_MS=200` · `STUDENT_TAG=hw-2a-anrv0j` · `NONCE=anrv0jf5b9kf` · `VAST_INSTANCE_ID=` · `TZ=Asia/Bangkok`
- service: `web` · `db` · `nginx` · `mock-ai-0` · `mock-ai-1` (ไม่มี service อื่น · Dispatcher รันใน `web`)
- NGINX โหมดจำลอง: `least_conn` · `max_fails=1 fail_timeout=10s` · `proxy_next_upstream error timeout non_idempotent` · `log_format hw` → `hw/app/logs/nginx_access.log` (bind mount)
- ชุด 30 ภาพได้สถานะสุดท้ายครบภายใน 60 วินาที

### ส่วนที่ 2 · บัญชีทดสอบ (รหัสผ่าน `Hw-test-pass` · seed อัตโนมัติ)

| ชื่อผู้ใช้ | บทบาท | หน่วยงาน | เข้าได้ |
|---|---|---|---|
| `staff1` | ผู้ส่งงาน | `U1` (เขต 1) | `/submit` · `/results` (U1) |
| `staff2` | ผู้ส่งงาน | `U2` (เขต 2) | `/submit` · `/results` (U2) |
| `reviewer1` | ผู้ตรวจทาน | ทุกเขต | `/results` (ทุกเขต + แก้ผล) · `/report` |
| `admin1` | ผู้ดูแลระบบ | — | `/telemetry` เท่านั้น |

### ส่วนที่ 3 · ตัวประมวลผลจำลองและ API ทดสอบ

- `mock-ai-0` / `mock-ai-1` ใช้สัญญาเดียวกับข้อ 5 · ตรวจ Bearer key · หน่วง `MOCK_DELAY_MS`
- อ่านชื่อไฟล์ (ตัด path และนามสกุล) ตามลำดับ:
  1. มี `poison` (ไม่สนตัวพิมพ์) → 500 ทุกครั้ง
  2. มี `fail2` → `X-Attempt` 1–2 ตอบ 500 · ครั้งที่ 3 ตอบ 200 ตามปกติ
  3. regex `^c(\d+)_b(\d+)_t(\d+)` (ส่วนต่อท้ายได้ เช่น `c12_b1_t3_a.jpg`) → `answer` · ไม่ตรงรูปแบบ → `c5_b0_t0`
  4. สร้าง `raw.boxes` จำนวนเท่ากับ `answer` (`conf 0.9000`) · `conf_threshold 0.25` · ไม่ส่งสถานะ (เว็บคิดเอง)
- API ทดสอบ (เมื่อ `ENABLE_TEST_API=1` และ header `X-Test-Key: hw-test-key` · ไม่ตรง → 403)
  - `POST /api/test/reset` → ล้าง items/batches/detections/overrides/attempts/upstream_stats + ไฟล์อัปโหลด · คงผู้ใช้ · `paused=false` `consecutive_urgent=0` `next_seq=0`
  - `POST /api/test/dispatcher` `{"paused": true|false}` → หยุด/เปิดการหยิบ

### ส่วนที่ 4 · หน้าเว็บและ `data-testid`

| หน้า | เส้นทาง | `data-testid` |
|---|---|---|
| เข้าสู่ระบบ | `/login` | `login-username` · `login-password` · `login-submit` · `login-error` |
| ส่งงาน | `/submit` | `submit-files` (`input type=file multiple`) · `submit-urgent` · `submit-send` · `submit-error` |
| ผล | `/results` | `result-row` · ปุ่ม `override-open` ในแถว (เฉพาะผู้ตรวจทาน) |
| แก้ผล | กล่องโต้ตอบ | `override-status` (`select`) · `override-reason` · `override-submit` · `override-error` |
| รายงาน | `/report` | `report-date` (`input type=date`) · `report-row` · `report-export-csv` |
| สถานะระบบ | `/telemetry` | `telemetry-pending` · `upstream-row` |
| ทุกหน้า | footer | `build-stamp` = `STUDENT_TAG` · `AI_MODE` · short commit · เวลา UTC เซิร์ฟเวอร์ · (GPU) `VAST_INSTANCE_ID` |

- `result-row`: `data-item` (ชื่อไฟล์เดิม) · `data-unit` · `data-urgent` · `data-status` · `data-original-status` · `data-seq` (ว่างถ้ายังไม่ถูกหยิบ) · `data-attempts` · `data-upstream` · `data-request-id` · แสดง `car` `bus` `truck` · ใหม่อยู่บน · ไม่แบ่งหน้า ≥ 300 แถว · รีเฟรชเองทุก 2 วินาที
- `report-row`: `data-unit` · `data-ok-rate` (`70.0` หรือ `NA`) · `data-alert` (`red`/`none`) · `data-total` · `data-n-ok` · `data-n-warn` · `data-n-alert` · `data-n-invalid` · `data-n-error` · `total` นับเฉพาะ 5 สถานะสุดท้าย
- `upstream-row`: `data-upstream` · `data-state` · `data-count`
- G10 คิดด้วยจำนวนเต็ม: `D = OK+WARN+ALERT` · `rate10 = floor((2000·OK + D) / (2·D))` (ปัดครึ่งขึ้นที่หน่วย 0.1) · แดงเมื่อ `rate10 < 700`
- ไม่มีสิทธิ์ → redirect `/login` หรือ 403 · คำขอที่ถูกปฏิเสธแสดงข้อความใน `submit-error`/`override-error` และไม่บันทึกรายการใด

### ส่วนที่ 5 · การรองรับชุดทดสอบของผู้สอน (V1–V17)

| รหัส | สิ่งที่ตรวจ | กลไกในระบบ |
|---|---|---|
| V1 | health · ล็อกอิน 4 บัญชี · รหัสผิด · รายการปกติ `OK` | migrate + seed อัตโนมัติ · mock ค่าตั้งต้น `c5_b0_t0` → `OK` |
| V2–V5 | ค่าขอบ R1 · R2 · R3 · R4 | `evaluateStatus()` + ขนาดภาพจริงจากไฟล์ |
| V6 | G7 | ลำดับ `if` ใน `evaluateStatus()` |
| V7 | G1 30/31 · G2 5,242,880/+1 | ตรวจทั้งชุดก่อน INSERT |
| V8 | G3 5/6 · `data-urgent` | `MAX_URGENT = 5` |
| V9 | G4 ปกติ 10 + ด่วน 5+5 | claim transaction + `dispatcher_state` |
| V10 | G5 `fail2` / `poison` | `X-Attempt` + retry loop |
| V11 | G6 200/201 + `Retry-After: 60` | advisory lock + สูตรจำนวนเต็ม |
| V12 | G8 9/10/11 ตัวอักษร | `[...reason.trim()].length >= 10` + `overrides` |
| V13 | G9 · G10 · G11 | `lib/report.ts` + `rate10` + CSV 9 คอลัมน์ |
| V14 | G12 | `lib/access.ts` ตรวจทั้ง page และ API |
| V15 | 2 upstream มี `data-count` > 0 | `least_conn` + `upstream_stats` |
| V16 | stop `mock-ai-1` แล้ว 20 รายการไม่ `ERROR` | `proxy_next_upstream` + `max_fails=1` + retry ของ G5 |
| V17 | `BUG_MODE=1` ผิด ≥ 3 กติกา | สวิตช์ใน `rules.ts` และ Dispatcher ตาม `BUGS-SECRET.md` |

---

## 8. โครงโค้ดเป้าหมายใต้ `hw/app/`

```text
hw/app/
├── docker-compose.yml   web · db · nginx · mock-ai-0 · mock-ai-1
├── .env.example
├── logs/                nginx_access.log · nginx_error.log (โหมดจำลอง)
├── nginx/               nginx.conf (โหมดจำลอง)
├── mock-ai/             server (c<car>_b<bus>_t<truck> · poison · fail2)
├── web/                 Next.js + TypeScript · lib/rules.ts · lib/report.ts · lib/access.ts · dispatcher/ · db/
├── ai/
│   ├── train/           prepare_data.py (class-map 12→3 · split.json) · train.py (≤ 60 นาที) · eval_val.py
│   ├── serve/           server.py (FastAPI micro-batch) · nginx.conf · nginx_c1.conf · nginx_c2.conf · cluster.sh
│   ├── eval/            eval_hidden.py (Baseline + trained · ORDER · 4 คำขอพร้อมกัน)
│   └── loadgen/         loadgen.py (c1 · c2 · c3) · failover.py · summarize.py (นิยามเดียวกับ hw_checker)
└── dashboard/           Live Training Dashboard 1280×720 + capture.js (ทุก 20 วินาที · เบลอข้อมูลส่วนตัว)
```
