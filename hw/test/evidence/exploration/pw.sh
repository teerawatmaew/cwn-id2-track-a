#!/bin/bash
# ตัวช่วย: บันทึกคำสั่ง playwright-cli ลง commands.txt แล้วรันจริง (รันจาก work/)
cd /workspace/plans/roadcount-test/work
echo "[${CH:-?}] playwright-cli -s=${S:-s1} $*" >> test/evidence/exploration/commands.txt
playwright-cli -s=${S:-s1} "$@"
