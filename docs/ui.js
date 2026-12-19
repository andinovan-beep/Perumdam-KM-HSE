'use strict';
const pages={'#beranda':'Dashboard','#bagian-jaringan':'Pekerjaan jaringan','#bagian-temuan':'Temuan & tindakan','#bagian-inspeksi':'Inspeksi','#bagian-insiden':'Laporan insiden','#bagian-izin':'Izin kerja'};
function route(){
 if(serverMode){
  $('#loginScreen').hidden=true;
  $('.workspace').hidden=false;
  $('#logoutDemo').hidden=true;
 }else if(window.showDemoLoginIfNeeded&&window.showDemoLoginIfNeeded())return;
 const hash=pages[location.hash]?location.hash:'#beranda', dashboard=hash==='#beranda';
 document.querySelectorAll('[data-dashboard]').forEach(x=>x.hidden=!dashboard);
 document.querySelectorAll('.layout>section').forEach(x=>x.hidden='#'+x.id!==hash);
 document.querySelectorAll('.navlinks a').forEach(a=>{if(a.hash===hash)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 $('#pageTitle').textContent=pages[hash];
 document.title=pages[hash]+' · PDAM Makassar HSE';
 window.scrollTo(0,0);
}
window.removeEventListener('hashchange',decorateNav);
window.addEventListener('hashchange',route);
$('#menuToggle').onclick=()=>{const collapsed=document.body.classList.toggle('nav-collapsed');$('#menuToggle').setAttribute('aria-expanded',String(!collapsed))};
$('#today').textContent=new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:'Asia/Makassar'}).format(new Date())+' · WITA';
function scopedRows(){return {
 findings:state.findings.filter(x=>matches(x,x.due)),
 inspections:state.inspections.filter(x=>matches(x,x.date)),
 incidents:state.incidents.filter(x=>matches(x,x.date)),
 permits:state.permits.filter(x=>matches(x,x.start))
}}
function visibleFindings(){const f=$('#filter').value,q=$('#search').value.trim().toLowerCase();return scopedRows().findings.filter(x=>(f==='all'||(f==='late'?late(x):x.status===f))&&(!q||[x.title,x.area,x.pic].join(' ').toLowerCase().includes(q)))}
const svgNS='http://www.w3.org/2000/svg';
function svgEl(tag,attrs,text){const node=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text!==undefined)node.textContent=text;return node}
function drawTrend(rows){
 const box=$('#trendChart');box.replaceChildren();
 const all=[...rows.incidents.map(x=>({...x,series:0})),...rows.inspections.map(x=>({...x,series:1}))];
 if(!all.length){box.append(el('p','Belum ada insiden atau inspeksi pada periode ini.','empty'));return}
 const dates=[...new Set(all.map(x=>x.date.slice(0,7)))].sort();
 const counts=dates.map(date=>[0,1].map(series=>all.filter(x=>x.series===series&&x.date.startsWith(date)).length));
 const max=Math.max(1,...counts.flat()),svg=svgEl('svg',{viewBox:'0 0 560 230',role:'img','aria-label':'Jumlah insiden dan inspeksi per bulan',class:'chart-svg'});
 svg.append(svgEl('title',{},dates.map((d,i)=>d+': '+counts[i][0]+' insiden, '+counts[i][1]+' inspeksi').join('; ')));
 for(let i=0;i<=4;i++){const y=190-i*40;svg.append(svgEl('line',{x1:35,x2:540,y1:y,y2:y,stroke:'#e9eef1'}));svg.append(svgEl('text',{x:26,y:y+4,'text-anchor':'end',fill:'#7b8991','font-size':11},String(Math.ceil(max/4)*i)))}
 const top=Math.ceil(max/4)*4,step=490/dates.length;
 dates.forEach((date,i)=>{
  const x=40+i*step,bw=Math.min(22,step*.28);
  counts[i].forEach((n,k)=>{const height=n/top*160;svg.append(svgEl('rect',{x:x+step/2+(k-1)*bw,y:190-height,width:bw-2,height,rx:3,fill:k?'#3489d9':'#e25d62'}))});
  if(dates.length<=6||i%Math.ceil(dates.length/6)===0)svg.append(svgEl('text',{x:x+step/2,y:213,'text-anchor':'middle',fill:'#7b8991','font-size':10},date));
 });box.append(svg);
}
function renderDashboard(){
 const rows=scopedRows();drawTrend(rows);
 $('#networkState').textContent='';
 const areas=$('#areaChart');areas.replaceChildren();
 const totals=new Map();for(const x of [...rows.incidents,...rows.inspections])totals.set(x.area,(totals.get(x.area)||0)+1);
 const sorted=[...totals].sort((a,b)=>b[1]-a[1]);
 if(!sorted.length)areas.append(el('p','Belum ada data area pada filter ini.','empty'));
 for(const [area,count] of sorted.slice(0,6)){const item=el('div',undefined,'area-row'),line=el('div',undefined,'row'),track=el('div',undefined,'bar-track'),bar=el('div',undefined,'bar-fill');line.append(el('span',area),el('strong',String(count)));bar.style.width=(count/sorted[0][1]*100)+'%';track.append(bar);item.append(line,track);areas.append(item)}
 const records=$('#recentRecords');records.replaceChildren();
 const recent=[...rows.inspections.map(x=>({title:'Inspeksi · '+x.area,sub:x.checked.length+'/4 poin sesuai',date:x.date,icon:'☑'})),...rows.incidents.map(x=>({title:x.title,sub:x.kind+' · '+x.area,date:x.date,icon:'⚠'})),...rows.permits.map(x=>({title:x.title,sub:'Izin kerja · '+x.area,date:x.start,icon:'▤'}))].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 if(!recent.length)records.append(el('p','Belum ada catatan pada filter ini.','empty'));
 for(const x of recent){const item=el('div',undefined,'activity-item'),body=el('div');body.append(el('b',x.title),el('small',x.sub+' · '+nice(x.date)));item.append(el('span',x.icon,'activity-icon'),body);records.append(item)}
 const statuses=$('#permitSummary');statuses.replaceChildren();
 for(const status of ['diajukan','ditinjau','ditutup']){const row=el('div',undefined,'status-count');row.append(el('span',statusName[status]),el('strong',String(rows.permits.filter(x=>x.status===status).length)));statuses.append(row)}
 const expired=rows.permits.filter(x=>x.status!=='ditutup'&&x.end<iso(new Date())).length;
 const row=el('div',undefined,'status-count');row.append(el('span','Masa berlaku lewat'),el('strong',String(expired),'flag'));statuses.append(row);
}
let selectedPermit=null;
const baseExtraList=extraList;
extraList=function(group,rows){
 if(group!=='permits'){baseExtraList(group,rows);return}
 const status=$('#permitStatus').value,q=$('#permitSearch').value.trim().toLowerCase();
 rows=rows.filter(x=>(status==='all'||x.status===status)&&(!q||[x.id,x.title,x.area,x.pic].join(' ').toLowerCase().includes(q)));
 const box=$('#permits');box.replaceChildren();
 if(!rows.length){box.append(el('p','Tidak ada izin yang cocok dengan filter.','empty'));return}
 if(!rows.some(x=>x.id===selectedPermit))selectedPermit=rows[0].id;
 const layout=el('div',undefined,'permit-layout'),list=el('div'),detail=el('aside',undefined,'context-panel');detail.setAttribute('aria-label','Detail izin terpilih');
 for(const x of rows){const button=el('button',undefined,'permit-choice');button.type='button';button.setAttribute('aria-pressed',String(x.id===selectedPermit));button.append(el('strong',x.title),el('small',x.area+' · '+nice(x.start)),el('span',statusName[x.status],'pill '+(x.status==='ditutup'?'done':'review')));button.onclick=()=>{selectedPermit=x.id;render()};list.append(button)}
 const x=rows.find(x=>x.id===selectedPermit);detail.append(el('h3','Detail izin kerja'),el('span',statusName[x.status],'pill '+(x.status==='ditutup'?'done':'review')));
 const dl=el('dl',undefined,'detail-list');for(const [key,value] of [['No. catatan',x.id],['Pekerjaan',x.title],['Area',x.area],['PIC',x.pic],['Tanggal mulai',nice(x.start)],['Tanggal akhir',nice(x.end)]])dl.append(el('dt',key),el('dd',value));detail.append(dl);
 showAttachments(detail,x);
 if(x.end<iso(new Date())&&x.status!=='ditutup')detail.append(el('p','Masa berlaku telah lewat. Tinjau catatan sesuai prosedur perusahaan.','flag'));
 const label=el('label','Status catatan'),select=el('select');for(const status of ['diajukan','ditinjau','ditutup']){const option=el('option',statusName[status]);option.value=status;select.append(option)}select.value=x.status;label.append(select);detail.append(label);
 const save=el('button','Simpan status','primary');save.type='button';save.style.marginTop='12px';save.onclick=()=>change(next=>{next.permits.find(r=>r.id===x.id).status=select.value},'Status catatan izin disimpan.');detail.append(save,el('p','Status ini merupakan pencatatan lokal, bukan persetujuan resmi.'));
 layout.append(list,detail);box.append(layout);
};
const baseRender=render;
render=function(){baseRender();renderDashboard()};
$('#permitStatus').onchange=render;$('#permitSearch').oninput=render;
$('#export').onclick=()=>{
 if(!ready){msg('Halaman belum siap.',true);return}
 const rows=[['Temuan','Area','PIC','Prioritas','Tenggat','Status'],...visibleFindings().map(x=>[x.title,x.area,x.pic,x.priority,x.due,x.status==='done'?'Selesai':'Terbuka'])];
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=el('a');a.href=url;a.download='temuan-hse-'+iso(new Date())+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);msg((rows.length-1)+' temuan diekspor sesuai filter.');
};
// Rebind existing filter listeners to the extended renderer.
for(const id of ['#month','#year','#areaFilter','#filter'])$(id).onchange=render;
$('#search').oninput=render;
route();
if(ready)render();
