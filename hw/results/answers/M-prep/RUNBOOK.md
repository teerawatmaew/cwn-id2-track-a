# คู่มือรันวันเช่าเครื่อง · แทร็ก A ข้อ 1 RoadCount (ร่าง · ซ้อมบน CPU แล้ว)

ใช้หลังได้ของวัน T0 ครบ: nonce · `hidden_eval/` + `manifest.csv` · `recorder.py` + sha256 · ชื่อ repository ตรวจ
ทุกคำสั่งในหน้านี้ซ้อมด้วย nonce ปลอม `dryrun000000` แล้ว ผลซ้อมอยู่ที่ [dryrun/](dryrun/) · ค่าความเร็วบน CPU ใช้แทนค่าบน GPU ไม่ได้

## 0 · ก่อนเช่า (เครื่องเรา)

| ลำดับ | ทำอะไร | ตรวจว่า |
|---|---|---|
| 0.1 | สร้าง branch `evidence-live` แบบ orphan มีไฟล์ `evidence/live/TAG` = `hw-2a-<nonce6>` แล้ว push 1 ครั้ง | เห็น branch บน GitHub |
| 0.2 | สร้าง fine-grained token `hw-evidence-2a` (7 วัน · repository นี้เท่านั้น · Contents: Read and write) เก็บใน `.env` นอก repo ชื่อ `GH_EVIDENCE_TOKEN` | ไม่อยู่ใน `git status` |
| 0.3 | ดาวน์โหลด `recorder.py` แล้ว `sha256sum recorder.py` ตรงกับที่ผู้สอนประกาศ | ค่าตรง |
| 0.4 | ล็อกอิน Vast.ai ด้วยตัวเองใน Playwright แล้วเก็บ storage state นอก repo (ใช้กับช่อง 1 ของ dashboard และวิดีโอย้อนตรวจ) | ไม่อยู่ใน repo |
| 0.5 | ตั้ง `.env` ของเว็บ: `STUDENT_TAG=hw-2a-<nonce6>` · `AI_API_KEY=<ค่าลับใหม่>` | เว็บแสดงป้ายใหม่ใน `build-stamp` |
| 0.6 | เลือกเครื่อง: 1 เครื่อง GPU รุ่นเดียวกัน 2 ใบ VRAM ≥ 24 GB · เปิดพอร์ต 8080 · label = `hw-2a-<nonce6>` | ต้องให้ผู้ใช้อนุมัติก่อนเช่า |

## 1 · เปิดเครื่องและ recorder (`setup` · ~15 นาที)

```bash
# เก็บ vast_instance_start.json (ลบ extra_env · jupyter_token · onstart · ssh_key ก่อน)
export GH_EVIDENCE_TOKEN=github_pat_...      # พิมพ์ใน shell เท่านั้น
git clone --branch evidence-live --single-branch \
  https://x-access-token:${GH_EVIDENCE_TOKEN}@github.com/teerawatmaew/cwn-id2-track-a.git ~/evidence
mkdir -p ~/hw/results && echo setup > ~/hw/PHASE
nohup python3 recorder.py --nonce "$NONCE" --examinee 2a \
  --repo ~/evidence --watch ~/hw/results --phase-file ~/hw/PHASE > ~/recorder.log 2>&1 &
cp vast_instance_start.json ~/evidence/evidence/live/

git clone https://github.com/teerawatmaew/cwn-id2-track-a.git ~/repo   # หรือ scp โฟลเดอร์ hw/app
export A=~/repo/hw/app NONCE=<nonce> STUDENT_TAG=hw-2a-${NONCE:0:6} AI_API_KEY=<ค่าเดียวกับ .env ของเว็บ>
echo $NONCE > ~/hw/nonce.txt; mkdir -p ~/hw/work ~/hw/logs
# NGINX 1.27 จาก nginx.org (apt ของ Ubuntu/Debian ให้ 1.26)
pip install -r $A/ai/train/requirements.txt -r $A/ai/serve/requirements.txt
python $A/ai/train/eval_val.py --selftest            # ต้องได้ 50.0 / 7.5 / 0.0 / 9.1
python $A/ai/train/prepare_data.py | tail -3          # train 2634 · val 458 · ไม่ดาวน์โหลด split test
# scp hidden_eval/ (ภาพ + manifest.csv) ไปไว้ที่ ~/hw/hidden_eval/  (นอก results/)
nohup python $A/dashboard/server.py > ~/hw/logs/dashboard.log 2>&1 &
```

ไฟล์ที่ได้: `results/train/split.json` · `class-map.json` · `DATA-CARD.md`

เครื่องเรา: `ssh -L 8765:127.0.0.1:8765 ...` แล้วเปิดตัวจับภาพ

```bash
node hw/app/dashboard/capture.js --phase train --out frames --vast-state <storage state นอก repo> \
  --upload-cmd 'scp -P <port> {file} root@<host>:~/evidence/evidence/live/timelapse/frames/'
```

ดูภาพแรกด้วยตาว่าเบลออีเมล ยอดเงิน และ API key แล้ว (ยังไม่เคยทดสอบกับหน้า Vast.ai จริง)

## 2 · เทรน (`train` · ≤ 60 นาที · สคริปต์หยุดเองราว 52 นาที ตัดแข็งที่ 56)

```bash
echo train > ~/hw/PHASE
cd ~/hw/work && python $A/ai/train/train.py train 2>&1 | tee ~/hw/logs/train-stdout.log
```

ไฟล์ที่ได้: `train-log.csv` · `val-log.csv` · `train-config.json` · `curves.png` · `model-card.json` · `weights/best.pt`

## 3 · วัด validation (`eval` · ~3 นาที · ตัวจับภาพเปลี่ยนเป็น `--phase eval`)

```bash
echo eval > ~/hw/PHASE
python $A/ai/train/eval_val.py        # เลือก conf_threshold บน validation แล้วเขียนลง train-config.json
```

ไฟล์ที่ได้: `train/val_predictions.jsonl` · `val-metrics.json`

## 4 · เปิดระบบและต่อเว็บ (`serve` · C1)

```bash
echo serve > ~/hw/PHASE
bash $A/ai/serve/cluster.sh up c3      # 4 process ต่อ GPU · 8101-8104 / 8201-8204 · NGINX :8080
```

เครื่องเรา: `.env` ของเว็บ `AI_MODE=gpu` · `AI_BASE_URL=http://<ip>:<พอร์ตที่ Vast map ให้ 8080>` · `AI_API_KEY` ค่าเดียวกัน → ส่ง 10 รายการแรกของ `ORDER` ผ่านเว็บ → อัด `evidence/gif/gpu-e2e.gif` (เห็น `build-stamp` และ `/telemetry` upstream 2 กลุ่ม `up`) → เขียน `results/deploy/E2E.md`

## 5 · วัดชุดวัดผลลับ (`eval` · ~3 นาที)

```bash
echo eval > ~/hw/PHASE
python $A/ai/eval/eval_hidden.py --model baseline && python $A/ai/eval/eval_hidden.py --model trained
```

ไฟล์ที่ได้: `results/quality/baseline_predictions.jsonl` · `predictions.jsonl` · `manifest.csv`

## 6 · วัดความจุ 3 แบบ (`load` · ~30-40 นาที)

```bash
echo load > ~/hw/PHASE
C=$A/ai/serve/cluster.sh; L=$A/ai/loadgen
bash $C up c1 && python $L/loadgen.py --config c1
bash $C up c2 && python $L/loadgen.py --config c2
bash $C up c3 && python $L/loadgen.py --config c3     # ระหว่างนี้ส่งงานผ่านเว็บแล้วอัด gpu-load.gif
python $L/summarize.py
```

ไฟล์ที่ได้: `results/serving/loadgen_raw.jsonl` · `nginx_access.log` · `nginx_error.log` · `nginx_c1.conf` · `nginx_c2.conf` · `nginx.conf` · `summary.json`

`/telemetry` นับเฉพาะงานที่ผ่านเว็บ ไม่นับ loadgen จึงต้องส่งงานผ่านเว็บระหว่างอัด `gpu-load.gif`

## 7 · Failover (`failover` · ~3 นาที)

```bash
echo failover > ~/hw/PHASE
python $L/failover.py && python $L/summarize.py     # หยุด 82xx ทั้งหมดวินาทีที่ 30 · เปิดกลับหลัง 90 วินาที
```

ไฟล์ที่ได้: `failover_timeline.json` และ `summary.json` ส่วน failover · อัด `gpu-failover.gif` ช่วงวินาทีที่ 25-45

## 8 · ก่อนปิดเครื่อง

- เขียน `results/train/COMPARE.md` และ `results/serving/SERVING.md` **บนเครื่องที่เช่า** ให้ sha256 อยู่ใน heartbeat
- รวม timelapse เป็น `train.mp4` / `eval.mp4` (คำสั่ง ffmpeg ในสเปกขั้นที่ 4) วางที่ `~/evidence/evidence/live/timelapse/`
- `bash $C down`

## 9 · ปิดงาน (`teardown`) ตามสเปกขั้นที่ 7

`echo teardown > ~/hw/PHASE` → `vast_instance_end.json` → คัดลอก `~/hw/results/` กลับโดยไม่แก้ → รอ push รอบสุดท้าย → ลบเครื่อง → `instances_empty.txt` → วิดีโอย้อนตรวจภายใน 60 นาที → บิล CSV หลัง 1-24 ชั่วโมง → push ไฟล์ปิดงาน → ลบ token → `results/cost.md` → tag `hw-final` + Release `best.pt`

## ความเสี่ยงที่ยังทดสอบไม่ได้

- เส้นทาง CUDA: เทรน 1 GPU (AMP · batch 32) และ process 4 ตัว × 2 โมเดลต่อ GPU ยังไม่เคยรันจริง
- ตัวเลข p95 และความจุบน GPU · loadgen ที่ 256 ผู้ใช้อาจเป็นคอขวดเอง
- หน้า Vast.ai จริงกับการเบลอ · พอร์ตที่ Vast map ให้ 8080
