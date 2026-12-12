import json, sys

# reuse W/APP/HEAD/TAIL from round 1 without running its main body
src = open(__file__.replace("d_graph_a2.py", "d_graph_a.py"), encoding="utf-8").read().split("\nblocks = [\n")[0]
ns = {}
exec(src, ns)
W, APP, HEAD, TAIL = ns["W"], ns["APP"], ns["HEAD"], ns["TAIL"]

CTX = ("บริบทรอบ 2: รอบ 1 (T01–T10) เสร็จแล้ว ผลรอบ 1 เก็บไว้ที่ test/evidence/round1/ (TEST-REPORT-round1.md · BUG-HUNT-round1.md · NOTES-A/B/C · results/ · bughunt/ · run-round1.log) ห้ามแก้หรือลบโฟลเดอร์นี้ · "
       "รอบ 1 ผ่าน 46/48 ทั้ง 3 การรัน ไม่ผ่าน 2 ข้อ: TC-G2-1 (NGINX ตอบ 413 กับไฟล์ ≤ 5 MB) และ TC-AI-3 (tag ใน nginx_access.log ไม่ใช่ค่าที่ส่งด้วย --tag) · "
       "หลังรอบ 1 ผู้พัฒนาแก้แล้ว build ใหม่ (BUG_MODE=0): (1) NGINX หน้า AI ตั้ง client_max_body_size 6m → ไฟล์ 5,242,879 และ 5,242,880 ไบต์ประมวลผลได้ · "
       "(2) ช่อง tag ท้ายบรรทัด nginx_access.log เดิมเป็นข้อความคงที่ในไฟล์ตั้งค่า ตอนนี้อ่านจาก STUDENT_TAG ของเครื่อง (ค่าเดียวกับส่วนแรกของ build-stamp) · "
       "ตามโจทย์ (spec/README.md หัวข้อ 'รูปแบบล็อก NGINX' และ K2) tag ในล็อกคือป้ายเครื่องคงที่ ไม่ใช่ค่าต่อคำขอ ผลที่คาดของ TC-AI-3 ที่ให้ล็อกมี tag จาก --tag ใด ๆ จึงไม่ตรงโจทย์ · "
       "(3) ผลตอบของ POST /api/items/<id>/override มี editedBy · editedAt (ISO UTC) · reason · statusBefore เพิ่ม (G8 ประวัติผู้แก้และเวลา)\n")

blocks = [
    dict(id="R01", acc="yolo", deps=[], diff=2, title="ปรับ Test Plan ตามผลรอบ 1 (TC-AI-3 · TC-G8-1)",
         detail=("ผู้เขียน Test Plan (yolo1 · Claude) ปรับ test/TEST-PLAN.md: "
                 "TC-AI-3 ให้ผลที่คาดตรงโจทย์: อ่านป้ายเครื่องจากส่วนแรกของ build-stamp ก่อน แล้วส่งค่านั้นเป็น --tag ของ loadgen.py/eval_hidden.py · คาดว่า tag ใน raw output · tag ท้ายบรรทัด nginx_access.log ที่ request_id ตรงกัน และป้ายใน build-stamp เป็นค่าเดียวกันทุกบรรทัด (ส่วนอื่นของ TC คงเดิม) · "
                 "TC-G8-1 ให้ตรวจประวัติจริง: ผลตอบของ override ที่สำเร็จต้องมี editedBy = reviewer1 · editedAt เป็นเวลา UTC ไม่เกิน 60 วินาทีจากเวลาที่ส่ง · reason หลัง trim · statusBefore = WARN (ตัดเงื่อนไข 'ถ้าไม่มีให้บันทึก' ออก) · "
                 "เพิ่มแถวใน 'ประวัติการแก้' (รอบ 2: เหตุผลของแต่ละข้อ) · ตอบคำถาม Q-2 ว่าดูประวัติได้จากผลตอบของ override · "
                 "ใน test/PLAN-REVIEW.md เติมท้ายช่องผลการแก้ของข้อที่เกี่ยวกับประวัติ G8 ว่า 'รอบ 2: ผู้พัฒนาเพิ่ม editedBy/editedAt ในผลตอบ · TC-G8-1 ตรวจแล้ว' (ห้ามแก้ข้อความของผู้ตรวจ) · "
                 "เกณฑ์ D2 ต้องคงครบ (≥ 30 TC · 17 ข้อขั้นต่ำ · Traceability ทุก FR-01…FR-16 และ BR · Exit Criteria) · ไฟล์ของบล็อกนี้: test/TEST-PLAN.md · test/PLAN-REVIEW.md"),
         done="TC-AI-3 และ TC-G8-1 มีผลที่คาดใหม่ตามรายละเอียด · ประวัติการแก้มีแถวรอบ 2 · เกณฑ์ D2 ยังครบ",
         output="test/TEST-PLAN.md"),
    dict(id="R02", acc="cyolo", deps=["R01"], diff=3, title="แก้สคริปต์ TC-AI-3 · TC-G8-1 ตามแผนรอบ 2",
         detail=("แก้ test/e2e/specs/ ของ TC-AI-3 และ TC-G8-1 ให้ตรงผลที่คาดใหม่ใน TEST-PLAN.md (ห้ามปรับผลที่คาดให้ตรงกับเว็บ) · TC-AI-3 อ่านป้ายจาก build-stamp ด้วย Playwright แล้วส่งเป็น --tag และจับคู่บรรทัดล็อกด้วย request_id · "
                 "รัน TC-AI-3 · TC-G8-1 · TC-G2-1 ด้วย RESULTS_JSON=test/e2e/results/r2-check.json (ห้ามเขียนทับ results.json) · ถ้ายังไม่ผ่านให้ยืนยันด้วยวิธีที่สอง (GET /api/items · curl · log) แล้วบันทึกใน test/e2e/NOTES-R2.md (รหัส · ผลที่คาด · ผลที่ได้ · เว็บผิด/แผนผิด/สคริปต์ผิด เพราะอะไร) · "
                 "ไฟล์ของบล็อกนี้: test/e2e/specs/ (เฉพาะ test ของ 2 TC นี้) · test/e2e/lib/ (เพิ่มฟังก์ชันได้) · test/e2e/NOTES-R2.md · test/e2e/results/r2-check.json"),
         done="TC-AI-3 · TC-G8-1 · TC-G2-1 รันแล้วไม่มีข้อที่ล้มเพราะสคริปต์ · NOTES-R2.md สรุปผล 3 ข้อ",
         output="test/e2e/NOTES-R2.md"),
    dict(id="R03", acc="cyolo", deps=["R02"], diff=3, title="รันทุก TC 3 รอบ + GIF + TEST-REPORT.md รอบ 2 (D4)",
         detail=("ลบ test/e2e/test-results และ evidence/gif/*.gif เก่า · รันชุดเต็มด้วย video (ผลไป test/e2e/results/results.json · log test/e2e/results/run.log) · สร้าง GIF ทุก TC ใหม่จากรอบนี้ → evidence/gif/TC-*.gif (< 3,000,000 ไบต์ ≤ 20 วินาที กว้าง 960 · รวม ≤ 90 MB) · "
                 "รันชุดเต็มซ้ำอีก 2 รอบโดยไม่แก้อะไร (RESULTS_JSON=test/e2e/results/repeat-2.json และ repeat-3.json · log repeat-2.log repeat-3.log) · ถ้ามีข้อที่ล้มเพราะสคริปต์ผิด ให้แก้แล้วเริ่มรันทั้ง 3 รอบใหม่ และบันทึกว่าแก้อะไร · ก่อนจัดข้อใดเป็นเว็บผิดให้ยืนยันด้วยวิธีที่สองและตรวจว่า assertion ถูก · "
                 "เขียน test/TEST-REPORT.md ใหม่ทั้งไฟล์: สภาพแวดล้อม (build-stamp อ่านจากหน้าเว็บ · เวลา UTC · Playwright) · ประวัติรอบ: รอบ 1 (อ้าง evidence/round1/TEST-REPORT-round1.md: 46/48 ทั้ง 3 การรัน) → ผู้พัฒนาแก้ → รอบ 2 · "
                 "จัดสาเหตุของ 2 ข้อที่ไม่ผ่านในรอบ 1 ใหม่ให้ถูก: TC-G2-1 = เว็บผิด (NGINX จำกัดขนาด body · แก้แล้ว) · TC-AI-3 = แผนผิด (ผลที่คาดให้ล็อกมี tag ต่อคำขอ ขัดกับโจทย์ที่ tag คือป้ายเครื่อง) ร่วมกับระบบผิด (tag เป็นข้อความคงที่ ไม่ได้อ่านจาก STUDENT_TAG · แก้แล้ว) · "
                 "สรุปจำนวน ผ่าน/ไม่ผ่าน/ทั้งหมด ของทั้ง 3 รอบ (ตรงกับไฟล์ json) · ตารางรายข้อทุก TC ใน TEST-PLAN.md: รหัส · ชื่อ · ผลรอบ 1 · ผลรอบ 2 (หลัก) · repeat-2 · repeat-3 · เวลา · ลิงก์ GIF (../evidence/gif/TC-….gif) · สาเหตุเมื่อไม่ผ่าน (เว็บผิด/แผนผิด/สคริปต์ผิด พร้อมหลักฐาน) · "
                 "ตรวจซ้ำข้อที่มีประวัติข้อบกพร่อง (รอบ 1 → รอบ 2) · ประเมิน Exit Criteria ทีละข้อด้วยตัวเลขจริง · รายการข้อบกพร่อง (แก้แล้ว/ยังเปิด) · ตารางขนาด GIF (ใหญ่สุด · รวม · ยาวสุด) · "
                 "ไฟล์ของบล็อกนี้: test/TEST-REPORT.md · test/e2e/results/ · evidence/gif/ · แก้ test/e2e/specs/ และ lib/ ได้เฉพาะข้อที่เป็นสคริปต์ผิด"),
         done="ทุก TC ใน TEST-PLAN.md มีผลใน TEST-REPORT.md และมี GIF < 3,000,000 ไบต์ ≤ 20 วินาที · จำนวนในรายงานตรงกับ results.json repeat-2.json repeat-3.json · ทุกข้อที่ไม่ผ่าน (รวมของรอบ 1) มีการจัดสาเหตุพร้อมหลักฐาน",
         output="test/TEST-REPORT.md"),
    dict(id="R04", acc="yolo", deps=["R03"], diff=2, title="ล่าบั๊กกับเว็บ BUG_MODE=1 รอบ 2 แบบไม่ดูเฉลย (D5)",
         detail=("ย้ายผลล่าบั๊กรอบ 1 ไม่ต้องทำ (เก็บไว้แล้วที่ test/evidence/round1/bughunt/ และ BUG-HUNT-round1.md) · ลบ test/evidence/bughunt/ เดิมแล้วสร้างใหม่ · "
                 "เปิดโหมดบั๊กด้วยคำสั่งนี้เท่านั้น (ห้ามเปิดอ่านไฟล์ในโฟลเดอร์นั้น): cd " + APP + " && BUG_MODE=1 docker compose up -d --no-deps web · รอ /api/health = 200 · "
                 "รันชุดเต็มเดิมโดยไม่แก้สคริปต์ (RESULTS_JSON=" + W + "/test/evidence/bughunt/results-bugmode.json) log ที่ test/evidence/bughunt/run-bugmode.log · "
                 "เทียบกับ test/e2e/results/results.json (โหมดปกติรอบ 2) → compare.json (ทุก TC: ผลโหมดปกติ · ผลโหมดบั๊ก · จับได้หรือไม่) · TC ที่ผ่านในโหมดปกติแต่ไม่ผ่านในโหมดบั๊ก = จับได้ · GIF ของ TC ที่จับได้ที่ test/evidence/bughunt/gif/ (< 3,000,000 ไบต์ ≤ 20 วินาที) · "
                 "เขียน test/BUG-HUNT.md ใหม่ ส่วน 'ผลแบบไม่ดูเฉลย': วิธีรัน · เวลา UTC · ตารางเทียบ · TC ที่จับได้ · อาการ (ค่าที่คาด vs ค่าที่ได้) · สมมติฐานว่าเป็นบั๊กของกติกาใด · จำนวนบั๊กที่คาดว่าจับได้ (นับตามกติกาที่ต่างกัน) · เทียบกับรอบ 1 (evidence/round1/BUG-HUNT-round1.md) · "
                 "เว้นหัวข้อ 'เทียบกับ BUGS-SECRET.md' ไว้ว่าง (ผู้สอบเติมเองภายหลัง) · สุดท้ายคืนโหมดปกติ: cd " + APP + " && BUG_MODE=0 docker compose up -d --no-deps web · รอ health 200 · รัน specs/smoke.spec.ts ด้วย RESULTS_JSON=" + W + "/test/evidence/bughunt/results-smoke-after-restore.json (ห้ามเขียนทับ test/e2e/results/results.json) · "
                 "ไฟล์ของบล็อกนี้: test/BUG-HUNT.md · test/evidence/bughunt/"),
         done="results-bugmode.json และ run-bugmode.log มีจริง · BUG-HUNT.md มี TC ที่จับได้ตรงกับ compare.json · test/e2e/results/results.json ยังเป็นผลชุดเต็มของ R03 · เว็บกลับเป็น BUG_MODE=0 และ smoke ผ่าน",
         output="test/BUG-HUNT.md"),
]

nodes = []
for b in blocks:
    reads = "\n".join(f"- {W}/{x['output']} (ผลของ {x['id']}: {x['title']})" for x in blocks if x["id"] in b["deps"])
    p = HEAD + CTX + f"คุณรับผิดชอบบล็อก {b['id']} (1 ใน {len(blocks)} บล็อกของระยะ D รอบ 2): {b['title']}\nรายละเอียดงาน: {b['detail']}\nเกณฑ์เสร็จ: {b['done']}"
    if reads:
        p += "\nไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์):\n" + reads
    p += TAIL
    nodes.append(dict(id=b["id"], depends_on=b["deps"], difficulty=b["diff"], cwd=W, timeout=3600, prompt=p, account=b["acc"]))

g = dict(goal="ระยะ D รอบ 2 · RoadCount (โจทย์ 1 แทร็ก A)", defaults=dict(difficulty=1, timeout=3600), nodes=nodes)
json.dump(g, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
bl = [dict(id=b["id"], title=b["title"], skill=b["acc"], depends_on=b["deps"], output=b["output"], done=b["done"]) for b in blocks]
json.dump(bl, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(nodes), "nodes")
