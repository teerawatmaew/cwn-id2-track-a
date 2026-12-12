| User Story | ระดับ | Requirement (FR · BR · NFR) | Test Case (โหมดจำลอง) | ผล (รอบหลัก + รันซ้ำ 2 รอบ) | ส่วนที่ต้องใช้ GPU |
|---|---|---|---|---|---|
| US-01 เข้าสู่ระบบตามบทบาทและเขต | Must | FR-01 FR-10 · G12 · NFR-05 NFR-08 | TC-TEL-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 7/7 ทั้ง 3 การรัน | — |
| US-02 ส่งภาพเป็นชุด 1–30 | Must | FR-02 FR-03 · G1 · NFR-04 | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 | ผ่าน 6/6 ทั้ง 3 การรัน | — |
| US-03 ตรวจชนิดและขนาดไฟล์ | Must | FR-02 · G2 · NFR-05 | TC-R4-4 · TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 | ผ่าน 7/7 ทั้ง 3 การรัน | — |
| US-04 ติ๊กงานด่วน ≤ 5 | Must | FR-02 FR-03 · G3 · NFR-06 | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 | ผ่าน 6/6 ทั้ง 3 การรัน | — |
| US-05 ด่วนก่อนแบบ 4 : 1 | Must | FR-03 FR-04 · G4 · NFR-06 | TC-G4-1 · TC-G5-1 · TC-LB-1 · TC-FO-1 · TC-SEC-1 | ผ่าน 5/5 ทั้ง 3 การรัน | — |
| US-06 คิวเต็ม 429 + Retry-After | Must | FR-02 FR-03 · G6 · NFR-06 | TC-G1-1 · TC-G2-1 · TC-G2-2 · TC-G3-1 · TC-G6-1 · TC-G6-2 · TC-TEL-1 | ผ่าน 7/7 ทั้ง 3 การรัน | — |
| US-07 นับรถ 3 ชนิด + ความหนาแน่น | Must | FR-05 FR-14 FR-15 · R1 · NFR-02 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-4 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 · TC-LB-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-AI-4 | ผ่าน 15/15 ทั้ง 3 การรัน | รอระยะ M/C: รัน FR-14 FR-15 บน GPU · คุณภาพโมเดลบนชุดวัดผลลับ |
| US-08 สัดส่วนรถใหญ่ > 40% | Must | FR-05 · R2 · NFR-02 | TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R2-4 · TC-PRI-2 · TC-AI-1 | ผ่าน 6/6 ทั้ง 3 การรัน | รอระยะ M/C: คุณภาพโมเดลบนชุดวัดผลลับ |
| US-09 รถบรรทุก ≥ 8 | Must | FR-05 · R3 · NFR-02 | TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-PRI-1 · TC-PRI-2 · TC-AI-1 | ผ่าน 6/6 ทั้ง 3 การรัน | รอระยะ M/C: คุณภาพโมเดลบนชุดวัดผลลับ |
| US-10 ภาพเล็กเกิน + ลำดับสถานะ | Must | FR-03 FR-05 · R4, G7 · NFR-08 | TC-R3-1 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-PRI-1 · TC-PRI-2 · TC-AI-1 | ผ่าน 8/8 ทั้ง 3 การรัน | — |
| US-11 ดูผลเขตตัวเอง | Must | FR-06 FR-10 · G12 · NFR-08 | TC-G3-1 · TC-G4-1 · TC-TEL-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 9/9 ทั้ง 3 การรัน | — |
| US-12 ดูทุกเขต + กรองปัญหา | Should | FR-06 · G12 · NFR-08 | TC-G3-1 · TC-G4-1 · TC-TEL-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 9/9 ทั้ง 3 การรัน | — |
| US-13 แก้สถานะพร้อมเหตุผล | Must | FR-07 FR-10 · G8, G12 · NFR-06 | TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G8-1 · TC-G9-2 | ผ่าน 5/5 ทั้ง 3 การรัน | — |
| US-14 รายงานอัตราปกติรายวัน | Must | FR-08 · G9, G12 · NFR-06 | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 | ผ่าน 4/4 ทั้ง 3 การรัน | — |
| US-15 สีแดง < 70.0 | Must | FR-08 · G10 · NFR-08 | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 | ผ่าน 4/4 ทั้ง 3 การรัน | — |
| US-16 ดาวน์โหลด CSV | Must | FR-08 · G11 · NFR-08 | TC-G9-1 · TC-G9-2 · TC-G10-1 · TC-G11-1 | ผ่าน 4/4 ทั้ง 3 การรัน | — |
| US-17 หน้า `/telemetry` | Must | FR-09 FR-10 · G12 · NFR-03 | TC-G6-1 · TC-TEL-1 · TC-LB-1 · TC-FO-1 · TC-LOGIN-1 · TC-LOGIN-2 · TC-G12-1 · TC-G12-2 · TC-G9-1 · TC-RES-1 | ผ่าน 10/10 ทั้ง 3 การรัน | รอระยะ M/C: Failover บน GPU |
| US-18 2 GPU + Failover + ลองซ้ำ + API key | Must | FR-04 FR-12 FR-15 · G5 · NFR-03 NFR-05 | TC-G4-1 · TC-G5-1 · TC-LB-1 · TC-FO-1 · TC-SEC-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 | ผ่าน 8/8 ทั้ง 3 การรัน | รอระยะ M/C: รัน FR-15 บน GPU · Failover บน GPU |
| US-19 p95 ≤ 500 ms | Should | FR-15 · — · NFR-01 | TC-LB-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 | ผ่าน 4/4 ทั้ง 3 การรัน | รอระยะ M/C: รัน FR-15 บน GPU · SLO serving |
| US-20 ความแม่นของโมเดล | Must | FR-14 FR-15 FR-16 · R1–R3 · NFR-02 NFR-07 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R2-4 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-PRI-1 · TC-PRI-2 · TC-MOCK-1 · TC-MOCK-2 · TC-LB-1 · TC-AI-1 · TC-AI-2 · TC-AI-3 · TC-AI-4 · TC-AI-5 | ผ่าน 23/23 ทั้ง 3 การรัน | รอระยะ M/C: รัน FR-14 FR-15 FR-16 บน GPU · คุณภาพโมเดลบนชุดวัดผลลับ |
