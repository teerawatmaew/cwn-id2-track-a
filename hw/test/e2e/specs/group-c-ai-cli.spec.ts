import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { reset } from '../lib/api';
import { showEvidence } from '../lib/evidence';
import { fixturePath } from '../lib/fixtures';

const ROOT=path.resolve(__dirname,'../../..');
const EVIDENCE=path.join(ROOT,'test/evidence/ai');
const AI=path.join(ROOT,'sut/ai');
const run=(command:string,args:string[],options: {cwd?:string,env?:NodeJS.ProcessEnv,timeout?:number}={})=>{
  const {execFileSync}=require('node:child_process') as typeof import('node:child_process');
  try { const stdout=execFileSync(command,args,{cwd:options.cwd||ROOT,env:options.env||process.env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:options.timeout||120_000}); return {code:0,stdout,stderr:''}; }
  catch(e:any) { return {code:typeof e.status==='number'?e.status:1,stdout:String(e.stdout||''),stderr:String(e.stderr||e.message||'')}; }
};
async function evidence(page:Page,title:string,command:string,result:{code:number,stdout:string,stderr:string}[]) { await showEvidence(page,title,{command,result:result.map(r=>({exit:r.code,stdout:r.stdout,stderr:r.stderr}))}); }
function mkdir(p:string){fs.mkdirSync(p,{recursive:true});}
function iso(base:number,seconds:number){return new Date(base+seconds*1000).toISOString().replace('.000Z','Z');}

test.beforeEach(async({request,baseURL})=>{await reset(request,baseURL);});

test('TC-AI-1 FR-15 selftest, compute_metrics และ 10 status edges',async({page})=>{
  const command='python3 sut/ai/train/train.py selftest'; const self=run('python3',['sut/ai/train/train.py','selftest']);
  const py=`from train import compute_metrics,status_of\nc=lambda car,bus,truck:{'car':car,'bus':bus,'truck':truck}\nrows=[(c(13,1,2),c(12,1,2)),(c(18,0,1),c(20,0,1)),(c(3,1,7),c(3,1,8)),(c(5,0,0),c(5,0,0))]\nprint(compute_metrics(rows))\nprint(compute_metrics(rows+[(None,c(5,0,0))]))\nfor x in [c(15,0,0),c(16,0,0),c(30,0,0),c(31,0,0),c(6,4,0),c(5,5,0),c(9,0,7),c(8,0,8),c(0,0,0),c(0,1,0)]: print(x,status_of(x))`;
  const metrics=run('python3',['-c',py],{cwd:ROOT,env:{...process.env,PYTHONPATH:path.join(AI,'train')}});
  await evidence(page,'TC-AI-1 · ผลคำสั่ง Python',command+'\npython3 -c <compute_metrics/status_of>',[self,metrics]);
  expect(self.code).toBe(0); expect(self.stdout).toContain('"status_agreement": 50.0'); expect(self.stdout).toContain('SELFTEST PASS'); expect(metrics.code).toBe(0);
  expect(metrics.stdout).toContain("'status_agreement': 50.0"); expect(metrics.stdout).toContain("'wape_car': 7.5"); expect(metrics.stdout).toContain("'wape_bus': 0.0"); expect(metrics.stdout).toContain("'wape_truck': 9.1"); expect(metrics.stdout).toContain("'status_agreement': 40.0"); expect(metrics.stdout).toContain("'wape_car': 17.8");
  for(const status of ['OK','WARN','ALERT']) expect((metrics.stdout.match(new RegExp(status,'g'))||[]).length).toBeGreaterThan(0);
});

test('TC-AI-2 summarize สูตร p95 · error rate · capacity · failover',async({page})=>{
  const dataDir=path.join(ROOT,'test/fixtures/ai'); mkdir(dataDir); mkdir(EVIDENCE);
  const raw:string[]=[]; const fixed=Date.parse('2026-12-12T12:00:00Z');
  const add=(config:string,n:number,runNo:number,start:number,offset:number,duration:number,status=200,error:null|string=null)=>raw.push(JSON.stringify({config,n,run:runNo,level_start:iso(fixed,start),t_start:iso(fixed,start+offset),t_end:iso(fixed,start+offset+duration/1000),status,error}));
  for(let i=0;i<19;i++) add('c1',1,1,0,10+2*i,10+10*i); add('c1',1,1,0,48,600); add('c1',1,1,0,5,10,500,'warmup'); add('c1',1,1,0,70,10);
  add('c1',1,2,100,10,10,500,'ignored run');
  for(let i=0;i<20;i++) add('c1',2,1,200,10+i*2,i<18?100:600);
  for(let i=0;i<100;i++) add('c1',4,1,400,10+i*.4,100,i===0?500:200,i===0?'synthetic error':null);
  fs.writeFileSync(path.join(dataDir,'loadgen_raw_synth.jsonl'),raw.join('\n')+'\n');
  const t0='2026-12-12T13:00:00Z'; const timeline={t0_utc:t0,n_users:2}; fs.writeFileSync(path.join(dataDir,'failover_timeline_synth.json'),JSON.stringify(timeline,null,2));
  const frows=[5,29.9,30,39.9,45,89].map((t,i)=>JSON.stringify({config:'failover',n:2,run:1,level_start:t0,t_start:iso(Date.parse(t0),t),t_end:iso(Date.parse(t0),t+.1),status:i===1||i===2||i===3?500:200,error:i===1||i===2||i===3?'synthetic':null}));
  const all=[...raw,...frows]; fs.writeFileSync(path.join(dataDir,'loadgen_raw_synth.jsonl'),all.join('\n')+'\n');
  const command='python3 sut/ai/loadgen/summarize.py test/fixtures/ai/loadgen_raw_synth.jsonl --timeline test/fixtures/ai/failover_timeline_synth.json --output test/evidence/ai/summary_synth.json';
  const a=run('python3',['sut/ai/loadgen/summarize.py','test/fixtures/ai/loadgen_raw_synth.jsonl','--timeline','test/fixtures/ai/failover_timeline_synth.json','--output','test/evidence/ai/summary_synth.json']);
  const tb={...timeline}; const bTimeline=path.join(dataDir,'failover_timeline_synth_b.json'); fs.writeFileSync(bTimeline,JSON.stringify(tb));
  const bRows=[...frows,JSON.stringify({config:'failover',n:2,run:1,level_start:t0,t_start:iso(Date.parse(t0),40),t_end:iso(Date.parse(t0),40.1),status:500,error:'at boundary'})];
  fs.writeFileSync(path.join(dataDir,'loadgen_raw_synth_b.jsonl'),bRows.join('\n')+'\n');
  const b=run('python3',['sut/ai/loadgen/summarize.py','test/fixtures/ai/loadgen_raw_synth_b.jsonl','--timeline',bTimeline,'--output','test/evidence/ai/summary_synth_b.json']);
  const malformed=path.join(dataDir,'loadgen_raw_bad.jsonl'); fs.writeFileSync(malformed,'not-json\n'); const c=run('python3',['sut/ai/loadgen/summarize.py',malformed,'--output','test/evidence/ai/bad.json']);
  await evidence(page,'TC-AI-2 · summarize.py',command,[a,b,c]); expect(a.code).toBe(0); expect(b.code).toBe(0); expect(c.code).toBe(2);
  const result=JSON.parse(fs.readFileSync(path.join(EVIDENCE,'summary_synth.json'),'utf8'));
  expect(result.c1.levels.find((x:any)=>x.n===1)).toMatchObject({requests:20,errors:0,p95_ms:190,pass:true}); expect(result.c1.levels.find((x:any)=>x.n===2)).toMatchObject({p95_ms:600,pass:false}); expect(result.c1.levels.find((x:any)=>x.n===4)).toMatchObject({requests:100,errors:1,error_rate_pct:1,pass:false}); expect(result.c1.capacity).toBe(1); expect(result.c2.capacity).toBe(0); expect(result.failover).toMatchObject({errors_0_30:1,errors_30_40:2,errors_40_90:0,pass:true});
  const bad=JSON.parse(fs.readFileSync(path.join(EVIDENCE,'summary_synth_b.json'),'utf8')); expect(bad.failover).toMatchObject({errors_40_90:1,pass:false});
});

test('TC-AI-3 loadgen/eval ยิง NGINX mock และสคริปต์ช่วย',async({page})=>{
  const aiDir=path.join(ROOT,'test/fixtures/ai'); mkdir(aiDir); mkdir(EVIDENCE);
  fs.writeFileSync(path.join(aiDir,'manifest.csv'),'id\nc7_b3_t0.jpg\nc8_b0_t8.jpg\nc16_b0_t0.jpg\nphoto.jpg\n');
  await page.goto('/login');
  const stampText=await page.getByTestId('build-stamp').innerText();
  const tag=stampText.split('·')[0].trim();
  expect(tag,'build-stamp includes the fixed machine tag').toBeTruthy();
  const logPath=`${process.env.E2E_APP_DIR ?? '/workspace/plans/roadcount/app'}/logs/nginx_access.log`; const logStart=fs.statSync(logPath).size;
  for(const output of ['loadgen_raw.jsonl','predictions.jsonl']) { const file=path.join(EVIDENCE,output); if(fs.existsSync(file)) fs.unlinkSync(file); }
  const args=['sut/ai/loadgen/loadgen.py','--config','c3','--levels','1,2','--warmup','1','--duration','5','--manifest','test/fixtures/ai/manifest.csv','--images','test/fixtures/files','--nonce','testnonce001','--tag',tag!,'--output','test/evidence/ai/loadgen_raw.jsonl'];
  const load=run('python3',args,{timeout:120_000}); const summary=run('python3',['sut/ai/loadgen/summarize.py','test/evidence/ai/loadgen_raw.jsonl','--warmup','1','--duration','5','--output','test/evidence/ai/loadgen_summary.json']);
  const evalResult=run('python3',['sut/ai/eval/eval_hidden.py','--model','trained','--manifest','test/fixtures/ai/manifest.csv','--images','test/fixtures/files','--nonce','testnonce001','--tag',tag!,'--output','test/evidence/ai/predictions.jsonl']);
  const helps=[['loadgen.py',['sut/ai/loadgen/loadgen.py','--help']],['failover.py',['sut/ai/loadgen/failover.py','--help']],['eval_hidden.py',['sut/ai/eval/eval_hidden.py','--help']]].map(([,argv])=>run('python3',argv as string[]));
  const access=fs.readFileSync(logPath,'utf8').slice(logStart);
  await evidence(page,'TC-AI-3 · loadgen/eval_hidden',`python3 ${args.join(' ')}\npython3 sut/ai/loadgen/summarize.py ...\npython3 sut/ai/eval/eval_hidden.py --model trained ...`,[load,summary,evalResult,...helps,{code:0,stdout:access,stderr:''}]);
  expect(load.code).toBe(0); const rows=fs.readFileSync(path.join(EVIDENCE,'loadgen_raw.jsonl'),'utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x)); expect(rows.length).toBeGreaterThan(0); expect(rows.every((x:any)=>x.status===200&&x.error===null&&x.tag===tag)).toBeTruthy(); expect(new Set(rows.map((x:any)=>x.x_upstream)).size).toBe(2);
  const logLines=access.split(/\r?\n/).filter(Boolean).map(line=>line.split('|')); const byRequestId=new Map(logLines.map(fields=>[fields[0],fields]));
  for(const row of rows) { const logged=byRequestId.get(row.request_id); expect(logged,`nginx log entry for ${row.request_id}`).toBeTruthy(); expect(logged?.at(-1),`machine tag for ${row.request_id}`).toBe(tag); }
  expect(summary.code).toBe(0); const s=JSON.parse(fs.readFileSync(path.join(EVIDENCE,'loadgen_summary.json'),'utf8')); expect(s.c3.capacity).toBe(2); expect(s.c3.levels.every((x:any)=>x.errors===0&&x.p95_ms<=500&&x.pass)).toBeTruthy();
  expect(evalResult.code).toBe(0); expect(evalResult.stdout).toContain('wrote 4 ordered predictions'); expect(evalResult.stdout).toContain('errors=0'); for(const h of helps) expect(h.code).toBe(0);
  const preds=fs.readFileSync(path.join(EVIDENCE,'predictions.jsonl'),'utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x)); expect(preds).toHaveLength(4); expect(preds.map((x:any)=>x.answer)).toContainEqual({car:7,bus:3,truck:0});
});

test('TC-AI-4 prepare_data arguments, class map, split test isolation, minimum count',async({page})=>{
  const aiDir=path.join(ROOT,'test/fixtures/ai'); mkdir(aiDir); mkdir(EVIDENCE); const mini=path.join(aiDir,'vehicles-mini');
  const make=run('python3',['-c',`from PIL import Image\nfrom pathlib import Path\np=Path(${JSON.stringify(mini)})\nfor split,n in [('train',4),('validation',2),('test',3)]:\n (p/split/'images').mkdir(parents=True,exist_ok=True); (p/split/'labels').mkdir(parents=True,exist_ok=True)\n for i in range(n):\n  name=f'{split}-{i}.jpg'; Image.new('RGB',(32,32),(i*20,0,0)).save(p/split/'images'/name); (p/split/'labels'/f'{split}-{i}.txt').write_text('5 0.5 0.5 0.5 0.5\\n')`]);
  const commands=[['prepare help',['sut/ai/train/prepare_data.py','--help']],['train help',['sut/ai/train/train.py','train','--help']],['eval help',['sut/ai/train/eval_val.py','--help']]] as const;
  const help=commands.map(([,args])=>run('python3',[...args])); const mapping=run('python3',['-c','from prepare_data import CATEGORY_TO_CLASS,TRAIN_COUNT,VALIDATION_COUNT; print(CATEGORY_TO_CLASS); print(TRAIN_COUNT,VALIDATION_COUNT)'],{env:{...process.env,PYTHONPATH:path.join(AI,'train')}});
  const discover=run('python3',['-c',`from pathlib import Path\nfrom prepare_data import discover_images\nprint('\\n'.join(map(str,discover_images(Path(${JSON.stringify(mini)})))) )`],{env:{...process.env,PYTHONPATH:path.join(AI,'train')}});
  const prep=run('python3',['sut/ai/train/prepare_data.py','--source','test/fixtures/ai/vehicles-mini','--output','test/evidence/ai/prep'],{env:{...process.env,NONCE:'testnonce001'}});
  await evidence(page,'TC-AI-4 · prepare_data / map / split',`python3 sut/ai/train/prepare_data.py --help\npython3 sut/ai/train/train.py train --help\npython3 sut/ai/train/eval_val.py --help\npython3 -c <class map and discover_images>\npython3 sut/ai/train/prepare_data.py --source test/fixtures/ai/vehicles-mini --output test/evidence/ai/prep`,[make,...help,mapping,discover,prep]);
  expect(make.code).toBe(0); for(const h of help) expect(h.code).toBe(0); expect(help[0].stdout).toContain('--source'); expect(help[0].stdout).toContain('--output'); expect(help[1].stdout).toContain('--dry-run'); expect(help[1].stdout).toContain('--budget-min');
  expect(mapping.code).toBe(0); for(const mappingText of ['5: 0','1: 1','3: 1','4: 1','7: 1','2: 2','6: 2','8: 2','9: 2','10: 2','11: 2','12: 2']) expect(mapping.stdout).toContain(mappingText); expect(mapping.stdout).toContain('2634 458');
  expect(discover.code).toBe(0); const paths=discover.stdout.trim().split(/\r?\n/); expect(paths).toHaveLength(6); expect(paths.some(x=>path.relative(mini,x).split(path.sep).includes('test'))).toBe(false); expect(prep.code).not.toBe(0); expect(prep.stderr+prep.stdout).toContain('Need at least 3092 eligible train/validation images; found 6');
});

test('TC-AI-5 dashboard has four cards and live API',async({page})=>{
  const out=path.join(ROOT,'test/fixtures/ai/train-mini'); mkdir(out); mkdir(EVIDENCE);
  fs.writeFileSync(path.join(out,'train-log.csv'),'epoch,step,train_loss\n1,10,2.0\n2,20,1.0\n3,30,0.5\n'); fs.writeFileSync(path.join(out,'val-log.csv'),'epoch,val_loss,val_metric\n1,3.0,0.1\n2,2.0,0.2\n3,1.0,0.3\n');
  const port=18765; let stdout=''; let stderr=''; const server:ChildProcess=spawn('python3',['sut/dashboard/server.py'],{cwd:ROOT,env:{...process.env,DASHBOARD_PORT:String(port),TRAIN_RESULTS:'test/fixtures/ai/train-mini',STUDENT_TAG:'hw-2a-test01'},stdio:['ignore','pipe','pipe']}); server.stdout?.on('data',chunk=>stdout+=chunk.toString()); server.stderr?.on('data',chunk=>stderr+=chunk.toString());
  try {
    let ready=false; for(let i=0;i<50&&!ready;i++) { if(server.exitCode!==null) throw new Error(`dashboard exited ${server.exitCode}: ${stdout} ${stderr}`); try { const r=await page.request.get(`http://127.0.0.1:${port}/api/live`,{timeout:1000}); ready=r.ok(); } catch {} if(!ready) await new Promise(resolve=>setTimeout(resolve,200)); } expect(ready,`dashboard startup: ${stdout} ${stderr}`).toBe(true);
    await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded',timeout:20_000}); const cards=page.locator('article.card'); await expect(cards).toHaveCount(4);
    for(const label of ['Vast.ai instance','GPU telemetry','Training curves','Evaluation progress']) await expect(page.locator('body')).toContainText(label);
    for(const selector of ['#utc','#tag','#phase']) await expect(page.locator(selector)).toBeVisible();
    const live=await page.request.get(`http://127.0.0.1:${port}/api/live`); expect(live.status()).toBe(200); const json=await live.json(); expect(json).toHaveProperty('latest'); expect(json).toHaveProperty('gpus'); expect(json).toHaveProperty('eval'); expect(json).toHaveProperty('instance'); expect(json).toHaveProperty('phase'); expect(json).toHaveProperty('tag'); expect(json.latest).toMatchObject({step:'30',train_loss:'0.5',val_loss:'1.0',map:'0.3'}); expect(json.gpus.available).toBe(false);
    const missing=await page.request.get(`http://127.0.0.1:${port}/nope`); expect(missing.status()).toBe(404);
    await evidence(page,'TC-AI-5 · dashboard HTTP/API',`python3 sut/dashboard/server.py (DASHBOARD_PORT=${port})`,[{code:0,stdout:JSON.stringify(json,null,2),stderr:''}]);
  } finally { server.kill('SIGTERM'); await new Promise<void>(resolve=>{if(server.exitCode!==null)resolve(); else {server.once('exit',()=>resolve()); setTimeout(()=>{server.kill('SIGKILL');resolve();},2500);}}); }
});
