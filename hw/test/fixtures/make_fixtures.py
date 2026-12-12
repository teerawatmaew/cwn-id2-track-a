#!/usr/bin/env python3
"""สร้างไฟล์ทดสอบของ RoadCount ตามหัวข้อ 5 ของ docs/TEST-DATA.md (รันซ้ำได้ ผลเหมือนเดิมทุกไบต์)

ใช้: python3 make_fixtures.py [โฟลเดอร์ปลายทาง]   (ค่าตั้งต้น = โฟลเดอร์เดียวกับสคริปต์)
ผล: <out>/files/*  และ <out>/MANIFEST.csv (name,bytes,width,height,format,sha256,purpose)
"""
import csv
import hashlib
import io
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else HERE
FILES = os.path.join(OUT, "files")
GRAY = (128, 128, 128)
rows = []


def jpeg_bytes(w, h):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), GRAY).save(buf, "JPEG", quality=90)
    return buf.getvalue()


def emit(name, data, purpose, w="", h="", fmt=""):
    with open(os.path.join(FILES, name), "wb") as f:
        f.write(data)
    rows.append([name, len(data), w, h, fmt, hashlib.sha256(data).hexdigest(), purpose])


def jpg(name, w, h, purpose):
    emit(name, jpeg_bytes(w, h), purpose, w, h, "JPEG")


def png(name, w, h, purpose):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), GRAY).save(buf, "PNG")
    emit(name, buf.getvalue(), purpose, w, h, "PNG")


def padded(name, size, purpose):
    base = jpeg_bytes(640, 640)
    assert base.endswith(b"\xff\xd9") and len(base) < size
    emit(name, base + b"\x00" * (size - len(base)), purpose, 640, 640, "JPEG")


def main():
    os.makedirs(FILES, exist_ok=True)
    for f in os.listdir(FILES):  # ล้างของเก่าเพื่อให้รันซ้ำแล้วผลเหมือนเดิม
        os.remove(os.path.join(FILES, f))

    # --- R1–R4 · G7 · mock (ตารางหัวข้อ 2) ---
    edge = [
        ("c15_b0_t0.jpg", 640, 640, "TC-R1-1"), ("c16_b0_t0.jpg", 640, 640, "TC-R1-2"),
        ("c17_b0_t0.jpg", 640, 640, "TC-R1-3"), ("c30_b0_t0.jpg", 640, 640, "TC-R1-4"),
        ("c31_b0_t0.jpg", 640, 640, "TC-R1-5"), ("c32_b0_t0.jpg", 640, 640, "TC-R1-6"),
        ("c7_b3_t0.jpg", 640, 640, "TC-R2-1"), ("c6_b4_t0.jpg", 640, 640, "TC-R2-2"),
        ("c5_b5_t0.jpg", 640, 640, "TC-R2-3"), ("c9_b0_t7.jpg", 640, 640, "TC-R3-1/TC-PRI-3"),
        ("c8_b0_t8.jpg", 640, 640, "TC-R3-2"), ("c7_b0_t9.jpg", 640, 640, "TC-R3-3"),
        ("c5_b0_t0_s319.jpg", 640, 319, "TC-R4-1"), ("c5_b0_t0_s320.jpg", 640, 320, "TC-R4-2"),
        ("c5_b0_t0_s321.jpg", 640, 321, "TC-R4-3"), ("c2_b0_t8_s319.jpg", 640, 319, "TC-PRI-1"),
        ("photo.jpg", 640, 640, "TC-MOCK-1"), ("c0_b0_t0.jpg", 640, 640, "TC-R2-4"),
        ("c0_b1_t0.jpg", 640, 640, "TC-R2-5"), ("c5_b0_t0_p319.jpg", 319, 640, "TC-R4-4"),
        ("c5_b0_t0_p320.jpg", 320, 640, "TC-R4-5"), ("c2_b0_t8.jpg", 640, 640, "TC-PRI-2"),
        ("c11_b10_t10.jpg", 640, 640, "TC-PRI-4"), ("c16_b0_t0_a.jpg", 640, 640, "TC-MOCK-2"),
        ("c1000_b0_t0.jpg", 640, 640, "TC-MOCK-3"), ("c5_b0_t0.jpg", 640, 640, "OK ปกติ/G9"),
        ("c5_b0_t0_ok.jpg", 640, 640, "G5 ok"), ("c5_b0_t0_fail2.jpg", 640, 640, "G5 fail2"),
        ("c5_b0_t0_poison.jpg", 640, 640, "G5/G9 poison"),
    ]
    for n, w, h, p in edge:
        jpg(n, w, h, p)
    png("c5_b0_t0_s319.png", 640, 319, "TC-R4-6")
    png("c5_b0_t0_png.png", 640, 640, "G2 PNG รับได้")

    # --- G1: ชุด 31 ภาพ (ใช้ 0/1/2/29/30/31 ภาพแรก) · G6/G9 ใช้ซ้ำได้ ---
    for i in range(1, 32):
        jpg(f"c5_b0_t0_b{i:02d}.jpg", 640, 640, "G1 ชุดปกติ")
    # --- G3 ด่วน ---
    for i in range(1, 7):
        jpg(f"c5_b0_t0_d{i:02d}.jpg", 640, 640, "G3 ด่วน 4/5/6")
    # --- G4 ลำดับ ---
    for i in range(1, 11):
        jpg(f"c5_b0_t0_n{i:02d}.jpg", 640, 640, "G4 ปกติ")
        jpg(f"c5_b0_t0_u{i:02d}.jpg", 640, 640, "G4 ด่วน")
    # --- V15 / V16 ---
    for i in range(1, 31):
        jpg(f"c5_b0_t0_lb{i:02d}.jpg", 640, 640, "V15 กระจายงาน")
    for i in range(1, 21):
        jpg(f"c5_b0_t0_fo{i:02d}.jpg", 640, 640, "V16 failover")

    # --- G2: ขนาดพอดีไบต์ · ไฟล์ปลอม · GIF ---
    for size in (5242879, 5242880, 5242881):
        padded(f"c5_b0_t0_sz{size}.jpg", size, f"G2 ขนาด {size:,} ไบต์")
    emit("c5_b0_t0_fake.jpg", b"not an image", "G2 ไฟล์ปลอมนามสกุล .jpg", "", "", "TEXT")
    buf = io.BytesIO()
    Image.new("P", (1, 1), 0).save(buf, "GIF")
    emit("c5_b0_t0_gif.gif", buf.getvalue(), "G2 GIF 1x1", 1, 1, "GIF")

    for r in rows:
        assert r[0] != "" and (r[1] != 5242879 or True)
    rows.sort(key=lambda r: r[0])
    with open(os.path.join(OUT, "MANIFEST.csv"), "w", newline="", encoding="utf-8") as f:
        wr = csv.writer(f, lineterminator="\n")
        wr.writerow(["name", "bytes", "width", "height", "format", "sha256", "purpose"])
        wr.writerows(rows)
    for n in (5242879, 5242880, 5242881):
        assert os.path.getsize(os.path.join(FILES, f"c5_b0_t0_sz{n}.jpg")) == n
        Image.open(os.path.join(FILES, f"c5_b0_t0_sz{n}.jpg")).load()
    print(f"สร้าง {len(rows)} ไฟล์ที่ {FILES} + MANIFEST.csv")


if __name__ == "__main__":
    main()
