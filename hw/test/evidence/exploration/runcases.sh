#!/bin/bash
# runcases.sh '<python list>'  -> สร้าง _run.js แล้วรัน run-code
cd /workspace/plans/roadcount-test/work
python3 test/evidence/exploration/mk.py "$1" || exit 1
playwright-cli -s=${S:-s1} run-code --filename test/evidence/exploration/_run.js 2>&1 | sed -n '/### Result/,/### Ran/p;/### Error/,+5p' | tr -d '\n' | sed 's/","/"\n"/g'; echo
