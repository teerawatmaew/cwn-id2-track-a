import sys,json,re
# ใช้: mk.py <cases-python-expr> -> เขียน _run.js
cases = eval(sys.argv[1])
src = open('/workspace/plans/roadcount-test/work/test/evidence/exploration/submit_batches.js').read().replace('__CASES__', json.dumps(cases, ensure_ascii=False), 1)
open('/workspace/plans/roadcount-test/work/test/evidence/exploration/_run.js','w').write(src)
