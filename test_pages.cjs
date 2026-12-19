// Browser smoke test against an isolated local data store. Requires Python and Chrome.
const fs=require('fs'),path=require('path'),{spawn}=require('child_process'),assert=require('assert/strict');
const root=__dirname,qa=path.join(root,'.qa');fs.mkdirSync(qa,{recursive:true});
const data=fs.mkdtempSync(path.join(qa,'data-'));
const port=20000+process.pid%10000,debugPort=port+10000,base='http://127.0.0.1:'+port+'/Perumdam-KM-HSE';
const python=process.env.HSE_TEST_PYTHON||'python';
const chrome=process.env.HSE_TEST_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server=spawn(process.execPath,['-e',`const http=require('http'),fs=require('fs'),path=require('path');http.createServer((req,res)=>{const assets={'/Perumdam-KM-HSE/':['index.html','text/html'],'/Perumdam-KM-HSE/ui.js':['ui.js','text/javascript'],'/Perumdam-KM-HSE/ui.css':['ui.css','text/css'],'/Perumdam-KM-HSE/logo-pdam.png':['logo-pdam.png','image/png']};const file=assets[req.url];if(!file){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':file[1]});res.end(fs.readFileSync(path.join('docs',file[0])))}).listen(`+port+`, '127.0.0.1');`],{cwd:root,windowsHide:true,stdio:'pipe'});
const browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port='+debugPort,'--user-data-dir='+path.join(data,'browser'),'about:blank'],{windowsHide:true,stdio:'pipe'});
browser.stderr.on('data',d=>process.stderr.write(d));
let ws;const errors=[],pending=new Map();let seq=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){try{const r=await fn();if(r)return r}catch{}await sleep(100)}throw Error('Timed out waiting for application')}
function cdp(method,params={}){const id=++seq;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})}
async function evaluate(expression){const result=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value}
async function go(hash){await evaluate(`location.hash=${JSON.stringify(hash)}`);await sleep(150)}
async function saveForm(id,values){await evaluate(`(()=>{const form=document.getElementById(${JSON.stringify(id)});for(const [key,value] of Object.entries(${JSON.stringify(values)}))form.elements[key].value=value;form.requestSubmit()})()`);await until(()=>evaluate('!busy'));assert.equal(await evaluate("document.getElementById('toast').textContent.includes('disimpan')"),true)}
(async()=>{try{
 await until(async()=> {const r=await fetch(base+'/');await r.text();return r.ok});
 const targets=await until(async()=>await (await fetch('http://127.0.0.1:'+debugPort+'/json',{signal:AbortSignal.timeout(500)})).json());
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id){const p=pending.get(msg.id);pending.delete(msg.id);if(msg.error)p.reject(msg.error);else p.resolve(msg.result)}else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params)};
 await cdp('Runtime.enable');await cdp('Page.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1050,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:base+'/'});
 await until(()=>evaluate("typeof ready!=='undefined' && ready && typeof scopedRows==='function'"));
 assert.equal(await evaluate("document.querySelectorAll('.layout>section:not([hidden])').length"),0);
 assert.equal(await evaluate("document.getElementById('logoMissing')===null && document.querySelector('.identity img').naturalWidth>0"),true);
 assert.equal(await evaluate("document.querySelectorAll('#trendChart svg').length"),1);
 const screenshot=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(qa,'dashboard-desktop.png'),Buffer.from(screenshot.data,'base64'));
 await go('#bagian-insiden');
 await saveForm('incidentForm',{title:'Uji laporan kebocoran',area:'Area uji',pic:'Tim uji',kind:'Nyaris celaka',date:'2026-12-19'});
 assert.equal(await evaluate('state.incidents.length'),1);
 await go('#bagian-jaringan');
 await saveForm('jobForm',{ticket:'SPK-TEST-01',area:'Area uji',pic:'Tim uji',date:'2026-12-19',risk:'Sedang'});
 assert.equal(await evaluate('state.jobs.length'),1);
 await evaluate("[...document.querySelectorAll('#jobList button')].find(b=>b.textContent==='Catat selesai').click()");
 assert.equal(await evaluate('state.jobs[0].status'),'open');
 await evaluate("(()=>{const f=document.getElementById('jobForm');f.elements.ticket.value='SPK-TEST-01';f.elements.area.value='Area uji';f.elements.pic.value='Tim uji';f.requestSubmit()})()");
 assert.equal(await evaluate("document.getElementById('toast').textContent.includes('sudah dipakai')"),true);
 assert.equal(await evaluate('state.jobs.length'),1);
 await go('#bagian-izin');
 await saveForm('permitForm',{title:'Uji pekerjaan pipa',area:'Area uji',pic:'Tim uji',start:'2026-12-19',end:'2026-12-20'});
 assert.equal(await evaluate("document.querySelector('#permits .detail-list').textContent.includes('Uji pekerjaan pipa')"),true);
 await evaluate("document.querySelector('#permits select').value='ditinjau';document.querySelector('#permits .primary').click()");await until(()=>evaluate('!busy'));
 assert.equal(await evaluate('state.permits[0].status'),'ditinjau');
 await evaluate("document.getElementById('permitSearch').value='no match';document.getElementById('permitSearch').dispatchEvent(new Event('input'))");
 assert.equal(await evaluate("document.querySelectorAll('.permit-choice').length"),0);
 await go('#bagian-inspeksi');
 await saveForm('inspectionForm',{area:'Area uji',date:'2026-12-19'});
 await go('#bagian-temuan');
 await saveForm('findingForm',{title:'Uji temuan',area:'Area uji',pic:'Tim uji',priority:'Tinggi',due:'2026-12-20'});
 await evaluate("document.getElementById('areaFilter').value='Area uji';document.getElementById('areaFilter').dispatchEvent(new Event('change'))");
 assert.equal(await evaluate('visibleFindings().length'),1);
 await evaluate("window.csvCapture='';window.originalBlob=Blob;window.Blob=class extends originalBlob{constructor(parts,options){super(parts,options);if(options?.type?.startsWith('text/csv'))window.csvCapture=parts.join('')}};document.getElementById('export').click();window.Blob=originalBlob");
 assert.equal(await evaluate("csvCapture.includes('Uji temuan') && !csvCapture.includes('APAR terhalang')"),true);
 await go('#beranda');assert.equal(await evaluate("document.getElementById('incidentModule').textContent"),'1');
 const stored=await evaluate('JSON.parse(localStorage.getItem(STORAGE_KEY))');assert.equal(stored.state.permits[0].status,'ditinjau');
 await cdp('Page.reload');await until(()=>evaluate("typeof ready!=='undefined' && ready"));assert.equal(await evaluate('state.incidents.length'),1);
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(200);
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
 const mobile=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(path.join(qa,'dashboard-mobile.png'),Buffer.from(mobile.data,'base64'));
 for(const hash of ['#bagian-jaringan','#bagian-insiden','#bagian-inspeksi','#bagian-izin','#bagian-temuan']){await go(hash);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,hash+' overflow');assert.equal(await evaluate("document.querySelectorAll('.layout>section:not([hidden])').length"),1)}
 assert.deepEqual(errors,[]);console.log('PASS: navigation, assets, charts, incident/inspection/finding/permit saves, permit status and search, filtered CSV, persistence, mobile layout, no JS errors.');
 console.log('Screenshots: '+path.join(qa,'dashboard-desktop.png')+' and dashboard-mobile.png');
}finally{try{await cdp('Browser.close')}catch{}if(ws)ws.close();browser.kill();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
