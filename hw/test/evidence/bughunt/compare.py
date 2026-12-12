import json,re,sys
def load(p):
    d=json.load(open(p)); out={}
    def walk(ss):
        for s in ss:
            for sp in s.get('specs',[]):
                m=re.match(r'^(TC-[A-Z0-9-]+)',sp['title'])
                if not m: continue
                t=sp['tests'][0]; r=t['results'][-1]
                err=''
                if r.get('errors'): err=re.sub(r'\x1b\[[0-9;]*m','',r['errors'][0].get('message',''))[:600]
                vid=[a['path'] for a in r.get('attachments',[]) if a['name']=='video']
                out[m.group(1)]=dict(title=sp['title'],status=r['status'],err=err,video=vid[0] if vid else None,dur=r['duration'])
            walk(s.get('suites',[]))
    walk(d['suites']); return out
n=load('e2e/results/results.json'); b=load('evidence/bughunt/results-bugmode.json')
rows=[]
for k in sorted(set(n)|set(b)):
    nn=n.get(k,{}).get('status','-'); bb=b.get(k,{}).get('status','-')
    rows.append(dict(tc=k,title=(b.get(k) or n.get(k))['title'],normal=nn,bugmode=bb,caught=(nn=='passed' and bb!='passed'),bug_error=b.get(k,{}).get('err',''),bug_video=b.get(k,{}).get('video')))
json.dump(rows,open('evidence/bughunt/compare.json','w'),ensure_ascii=False,indent=1)
for r in rows:
    if r['normal']!=r['bugmode'] or r['bugmode']!='passed': print(r['tc'],r['normal'],r['bugmode'],r['caught']);print('  ',r['bug_error'][:500].replace('\n','\n   '))
print(len(rows),sum(r['caught'] for r in rows))
