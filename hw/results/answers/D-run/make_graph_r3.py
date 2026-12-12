import json, sys

src = open(__file__.replace("d_graph_a3.py", "d_graph_a.py"), encoding="utf-8").read().split("\nblocks = [\n")[0]
ns = {}
exec(src, ns)
W, APP, HEAD, TAIL = ns["W"], ns["APP"], ns["HEAD"], ns["TAIL"]

CTX = ("บริบทรอบ 3: รอบ 2 (R01–R04) ผ่าน 48/48 ทั้ง 3 การรันในโหมดปกติ · ล่าบั๊กรอบ 2 มี TC-FO-1 ล้มในโหมดบั๊ก (หลังเปิด mock-ai-1 คืน ส่ง 2 ภาพแล้วได้ upstream 1 ค่า คาด 2) และ BUG-HUNT.md รอบ 2 แนะนำให้ยืนยันซ้ำ · "
       "ผู้สอบรันซ้ำเฉพาะ TC-FO-1 แล้ว เก็บผลที่ test/evidence/bughunt/fo1-recheck/: โหมดบั๊ก 3/3 ผ่าน (bugmode-x3.json · .log) · โหมดปกติ 2/3 ผ่าน ล้ม 1 ครั้งด้วยอาการเดียวกัน (normal-x3.json · .log) · "
       "แปลว่า TC-FO-1 ไม่คงที่ทั้งสองโหมด: assertion ท้าย TC (ส่ง 2 ภาพหลังเปิดคืนแล้วต้องได้ 2 upstream ต่างกัน) ขึ้นกับจังหวะของ least_conn ซึ่งโจทย์ไม่ได้กำหนด (V16 ตรวจว่าครบ 20 ได้ OK ไม่มี ERROR และ mock-ai-1 เป็น down) จึงเป็นสคริปต์ผิด · "
       "ผลรอบ 1 อยู่ที่ test/evidence/round1/ ห้ามแก้หรือลบ\n")

blocks = [
    dict(id="R05", acc="cyolo", deps=[], diff=3, title="แก้ TC-FO-1 ที่ไม่คงที่ + รันชุดเต็ม 3 รอบ + GIF + TEST-REPORT รอบ 3 (D4)",
         detail=("ก่อนเริ่ม ย้ายผลรอบ 2 ไปเก็บ: test/e2e/results/{results,repeat-2,repeat-3}.json และ log → test/evidence/round2/results/ · TEST-REPORT.md → test/evidence/round2/TEST-REPORT-round2.md (ห้ามแก้ไฟล์ที่ย้ายแล้ว) · "
                 "แก้ assertion ท้าย TC-FO-1 ใน test/e2e/specs/ ให้ไม่ขึ้นกับจังหวะการกระจาย: หลังเปิด mock-ai-1 คืนและ poll จน NGINX เห็น 2 upstream แล้ว ส่ง 10 ภาพผ่านหน้าเว็บ ทุกแถวต้อง OK และ data-upstream ต้องมี 2 ค่า (ถ้าแผนต้องปรับ แก้ข้อความผลที่คาดของ TC-FO-1 ใน TEST-PLAN.md และเพิ่มแถว 'ประวัติการแก้' รอบ 3) · "
                 "รัน TC-FO-1 ซ้ำ 5 ครั้ง (--repeat-each 5 · RESULTS_JSON=test/e2e/results/fo1-x5.json) ต้องผ่าน 5/5 · "
                 "จากนั้นลบ test/e2e/test-results และ evidence/gif/*.gif เก่า · รันชุดเต็มด้วย video → test/e2e/results/results.json + run.log · สร้าง GIF ทุก TC ใหม่ (< 3,000,000 ไบต์ ≤ 20 วินาที กว้าง 960 · รวม ≤ 90 MB) · รันซ้ำอีก 2 รอบ (repeat-2.json · repeat-3.json · log) · "
                 "เขียน test/TEST-REPORT.md ใหม่ทั้งไฟล์ แบบเดียวกับรอบ 2 แต่มีคอลัมน์ ผลรอบ 1 · ผลรอบ 2 · รอบ 3 (หลัก) · repeat-2 · repeat-3 · ประวัติรอบ: รอบ 1 46/48 (TC-G2-1 เว็บผิด · TC-AI-3 แผนผิดร่วมกับระบบผิด) → แก้ → รอบ 2 48/48 ×3 → พบ TC-FO-1 ไม่คงที่จากการรันซ้ำ (อ้าง fo1-recheck) จัดเป็นสคริปต์ผิด → แก้ → รอบ 3 · "
                 "ประเมิน Exit Criteria ทีละข้อด้วยตัวเลขจริง (นับ TC-FO-1 เป็น TC ไม่คงที่ที่พบและแก้แล้ว) · ตารางขนาด GIF · "
                 "ไฟล์ของบล็อกนี้: test/TEST-REPORT.md · test/e2e/results/ · test/evidence/round2/ · evidence/gif/ · test/e2e/specs/ (เฉพาะ TC-FO-1 และข้อที่เป็นสคริปต์ผิด) · test/TEST-PLAN.md (เฉพาะ TC-FO-1 และประวัติการแก้)"),
         done="fo1-x5.json ผ่าน 5/5 · ทุก TC ใน TEST-PLAN.md มีผลใน TEST-REPORT.md และมี GIF ตามเพดาน · จำนวนในรายงานตรงกับ results.json repeat-2.json repeat-3.json · ผลรอบ 2 อยู่ใน test/evidence/round2/",
         output="test/TEST-REPORT.md"),
    dict(id="R06", acc="yolo", deps=["R05"], diff=2, title="ล่าบั๊กกับเว็บ BUG_MODE=1 รอบ 3 แบบไม่ดูเฉลย (D5)",
         detail=("ย้าย test/evidence/bughunt/ ทั้งโฟลเดอร์ (รวม fo1-recheck/) ไปที่ test/evidence/round2/bughunt/ และ test/BUG-HUNT.md → test/evidence/round2/BUG-HUNT-round2.md แล้วสร้าง test/evidence/bughunt/ ใหม่ · "
                 "เปิดโหมดบั๊กด้วยคำสั่งนี้เท่านั้น (ห้ามเปิดอ่านไฟล์ในโฟลเดอร์นั้น): cd " + APP + " && BUG_MODE=1 docker compose up -d --no-deps web · รอ /api/health = 200 · "
                 "รันชุดเต็มด้วยสคริปต์รอบ 3 โดยไม่แก้สคริปต์ (RESULTS_JSON=" + W + "/test/evidence/bughunt/results-bugmode.json) log ที่ test/evidence/bughunt/run-bugmode.log · "
                 "เทียบกับ test/e2e/results/results.json (โหมดปกติรอบ 3) → compare.json (ทุก TC: ผลโหมดปกติ · ผลโหมดบั๊ก · จับได้หรือไม่) · TC ที่ผ่านในโหมดปกติแต่ไม่ผ่านในโหมดบั๊ก = จับได้ · ถ้ามี TC ที่จับได้แต่สงสัยว่าไม่คงที่ ให้รันซ้ำเฉพาะข้อนั้น 3 ครั้งในโหมดบั๊กก่อนสรุป · GIF ของ TC ที่จับได้ที่ test/evidence/bughunt/gif/ (< 3,000,000 ไบต์ ≤ 20 วินาที) · "
                 "เขียน test/BUG-HUNT.md ใหม่ ส่วน 'ผลแบบไม่ดูเฉลย': วิธีรัน · เวลา UTC · ตารางเทียบ · TC ที่จับได้ · อาการ (ค่าที่คาด vs ค่าที่ได้) · สมมติฐานว่าเป็นบั๊กของกติกาใด · จำนวนบั๊กที่คาดว่าจับได้ (นับตามกติกาที่ต่างกัน) · เทียบกับรอบ 1 และรอบ 2 (อธิบายเรื่อง TC-FO-1 ด้วยผล fo1-recheck) · "
                 "เว้นหัวข้อ 'เทียบกับ BUGS-SECRET.md' ไว้ว่าง (ผู้สอบเติมเองภายหลัง) · สุดท้ายคืนโหมดปกติ: cd " + APP + " && BUG_MODE=0 docker compose up -d --no-deps web · รอ health 200 · รัน specs/smoke.spec.ts ด้วย RESULTS_JSON=" + W + "/test/evidence/bughunt/results-smoke-after-restore.json (ห้ามเขียนทับ test/e2e/results/results.json) · "
                 "ไฟล์ของบล็อกนี้: test/BUG-HUNT.md · test/evidence/bughunt/ · test/evidence/round2/bughunt/ · test/evidence/round2/BUG-HUNT-round2.md"),
         done="results-bugmode.json และ run-bugmode.log มีจริง · BUG-HUNT.md มี TC ที่จับได้ตรงกับ compare.json · ผลรอบ 2 อยู่ใน test/evidence/round2/ · results.json ของโหมดปกติไม่ถูกเขียนทับ · เว็บกลับเป็น BUG_MODE=0 และ smoke ผ่าน",
         output="test/BUG-HUNT.md"),
]

nodes = []
for b in blocks:
    reads = "\n".join(f"- {W}/{x['output']} (ผลของ {x['id']}: {x['title']})" for x in blocks if x["id"] in b["deps"])
    p = HEAD + CTX + f"คุณรับผิดชอบบล็อก {b['id']} (1 ใน {len(blocks)} บล็อกของระยะ D รอบ 3): {b['title']}\nรายละเอียดงาน: {b['detail']}\nเกณฑ์เสร็จ: {b['done']}"
    if reads:
        p += "\nไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์):\n" + reads
    p += TAIL
    nodes.append(dict(id=b["id"], depends_on=b["deps"], difficulty=b["diff"], cwd=W, timeout=3600, prompt=p, account=b["acc"]))

g = dict(goal="ระยะ D รอบ 3 · RoadCount (โจทย์ 1 แทร็ก A)", defaults=dict(difficulty=1, timeout=3600), nodes=nodes)
json.dump(g, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
bl = [dict(id=b["id"], title=b["title"], skill=b["acc"], depends_on=b["deps"], output=b["output"], done=b["done"]) for b in blocks]
json.dump(bl, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(nodes), "nodes")
