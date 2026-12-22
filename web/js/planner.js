// 서진이의 뜨거운 겨울: 시간표 · 월 달력 · 독서기록 · 숙제 (web/planner/index.html 의 화면 코드)
import { openPlannerDb } from './planner-db.js?v=__V__';

const $=i=>document.getElementById(i),D='일월화수목금토',ORD=[0,1,2,3,4,5,6];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const min=t=>{const[a,b]=String(t).split(':');return a*60+ +b};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dt=s=>{const[y,m,d]=s.split('-');return new Date(y,m-1,d)};
const today=()=>iso(new Date());
const dayIso=d=>{const n=new Date();n.setDate(n.getDate()-n.getDay()+d+wk*7);return iso(n)};
const wd=d=>{const[,m,x]=dayIso(d).split('-');return +m+'/'+ +x};
const hits=(r,x)=>r.dates?.length?r.dates.includes(x):r.days.includes(dt(x).getDay())&&!r.skip?.includes(x);
const clash=(a,b)=>a.dates?.length?a.dates.some(x=>hits(b,x)):b.dates?.length?b.dates.some(x=>hits(a,x)):a.days.some(d=>b.days.includes(d));
const gap=s=>Math.round((dt(s)-dt(today()))/864e5);
const nice=s=>{const d=dt(s),g=gap(s),t=`${d.getMonth()+1}월 ${d.getDate()}일 ${D[d.getDay()]}요일`;return g==0?'오늘, '+t:g==1?'내일, '+t:t};
const SAMPLE=[['수학 학원',[1,3,5],'16:00','17:30','2층 201호','문제집 챙기기',0],['영어 학원',[2,4],'16:30','18:00','','단어 시험 보는 날',2],['피아노',[1,4],'18:30','19:20','','',5],['태권도',[2,3,5],'18:30','19:30','','도복 챙기기',1],['미술',[6],'10:00','11:30','','앞치마',3]].map((a,i)=>({id:'s'+i,name:a[0],days:a[1],start:a[2],end:a[3],place:a[4],memo:a[5],color:a[6],emoji:['🐻','🦊','🎹','🐶','🎨'][i]}));
const KIND={events:{nm:'일정',title:'일정 이름',date:'날짜',memo:'메모 (선택)',ph:'예: 겨울 방학식'},books:{nm:'책',title:'책 제목',date:'읽은 날',memo:'느낀 점 (선택)',ph:''},homework:{nm:'숙제',title:'숙제 내용',date:'언제까지',memo:'메모 (선택)',ph:'예: 문제집 32~35쪽'}};
const CATS={plan:'classes',cal:'events',book:'books',hw:'homework'};
const S={classes:[],events:[],books:[],homework:[]},ok={},bad={};
let demo=false,db=null,login=false,cat='plan',view='day',day=new Date().getDay(),edit=null,rec=null,last=null,timer,slow=false,note='';
let openX='',delR=null,delD=new Set(),dm='',wk=0,pickD=new Set(),pm=today().slice(0,7);
let sel=today(),mon=sel.slice(0,7);
const EMO=['','🐰','🍩','🐳','🐻','🐱','🐶','🦊','🐼','🐥','🦄','🐙','🍓','🍀','⭐','🎨','🎹','⚽','🪽','👼','📘','📚','📐','🧮','💯','✏️','🧩','🚀','🌈','😎'];
const em=r=>r.emoji?`<i class="em" style="font-style:normal" aria-hidden="true">${esc(r.emoji)}</i>`:'',nm=r=>r.name+(r.emoji?' '+r.emoji:''),subj=s=>{const c=S.classes.find(c=>c.name==s.trim());return c?nm(c):s.includes('학교')?s+' 🏫':s};
const data=()=>demo?SAMPLE:S.classes;
const byTime=(a,b)=>min(a.start)-min(b.start)||min(a.end)-min(b.end);
const onD=(x,a=data())=>a.filter(r=>hits(r,x)).sort(byTime),on=d=>onD(dayIso(d));
const clean=(col,id,o)=>{
  if(!o)return null;const s=k=>String(o[k]??''),t=/^\d\d:\d\d$/;
  if(col=='classes')return t.test(o.start)&&t.test(o.end)&&Array.isArray(o.days)?{id,name:s('name'),days:o.days.map(Number),dates:(Array.isArray(o.dates)?o.dates:[]).map(String).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x)).sort(),start:o.start,end:o.end,skip:(Array.isArray(o.skip)?o.skip:[]).map(String).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x)).sort(),place:s('place'),memo:s('memo'),emoji:s('emoji').slice(0,8),color:(o.color|0)%7}:null;
  return /^\d{4}-\d\d-\d\d$/.test(o.date)?{id,title:s('title'),date:o.date,memo:s('memo'),author:s('author'),subject:s('subject'),stars:Math.max(0,Math.min(5,o.stars|0)),done:!!o.done}:null};
const say=(a,b)=>{$('next').textContent=a;$('sub').textContent=b};

function head(){
  const c=CATS[cat];$('add').textContent=(cat=='plan'?'학원':KIND[c].nm)+' 추가';$('add').disabled=!ok[c];
  if(login)return say('로그인이 필요해요','로그인하면 시간표와 숙제가 보여요.');
  if(!ok[c]&&!(demo&&cat=='plan'))return bad[c]?say('불러오지 못했어요','잠시 뒤에 다시 열어 주세요.'):slow?say('연결이 늦어지고 있어요','인터넷 연결을 확인해 주세요. 연결되면 자동으로 보여요.'):say('불러오는 중','잠시만 기다려 주세요.');
  if(cat=='cal'){const n=S.events.filter(r=>r.date>=today()).sort((a,b)=>a.date<b.date?-1:1)[0];return n?say('다가오는 '+n.title,nice(n.date)):say('한 달을 한눈에','학원과 읽은 책도 날짜마다 함께 보여요.')}
  if(cat=='book'){const k=S.books.filter(r=>r.date.slice(0,7)==today().slice(0,7)).length;return S.books.length?say(k?`이번 달에 ${k}권 읽었어요`:'이번 달 첫 책을 기다려요',`지금까지 모두 ${S.books.length}권`):say('아직 기록한 책이 없어요','읽은 책을 하나씩 모아 보세요.')}
  if(cat=='hw'){const L=S.homework.filter(r=>!r.done),t=L.filter(r=>gap(r.date)==0).length,o=L.filter(r=>gap(r.date)<0).length;
    return L.length?say(`남은 숙제 ${L.length}개`,[o&&`날짜 지난 것 ${o}개`,t?`오늘까지 ${t}개`:!o&&'오늘까지인 숙제는 없어요'].filter(Boolean).join(' · ')):S.homework.length?say('숙제를 다 끝냈어요','새 숙제가 생기면 추가해 주세요.'):say('등록한 숙제가 없어요','숙제를 추가하고 끝나면 체크하세요.')}
  if(!data().length)return say('아직 등록한 학원이 없어요','학원을 추가하면 다음 수업이 여기에 보여요.');
  const n=new Date(),m=n.getHours()*60+n.getMinutes(),now=onD(today()).find(r=>min(r.start)<=m&&m<min(r.end));
  if(now)return say((now.name+' 수업 중 '+now.emoji).trim(),now.end+'에 끝나요'+(now.place?' · '+now.place:''));
  for(let i=0;i<200;i++){
    const x=iso(new Date(n.getFullYear(),n.getMonth(),n.getDate()+i)),r=onD(x).find(r=>i||min(r.start)>m);
    if(r){const w=i==0?'오늘':i==1?'내일':i<7?D[dt(x).getDay()]+'요일':nice(x),g=min(r.start)-m;
      return say(('다음은 '+r.name+' '+r.emoji).trim(),w+' '+r.start+(i?'':g<60?' · '+g+'분 남음':' · '+Math.floor(g/60)+'시간 '+(g%60?g%60+'분 ':'')+'남음')+(r.place?' · '+r.place:''))}
  }
  say('예정된 수업이 없어요','등록한 날짜가 모두 지났어요.');
}
const classRow=r=>`<button class="item c${r.color}" data-id="${esc(r.id)}"><time>${r.start}<small>~${r.end}</small></time><div>${em(r)}<b>${esc(r.name)}</b>${r.place?`<span>${esc(r.place)}</span>`:''}${r.memo?`<span>${esc(r.memo)}</span>`:''}</div></button>`;
const attr=(col,r)=>`data-col="${col}" data-id="${esc(r.id)}"`;
const star=n=>n?`<span aria-label="별점 ${n}점">${'★'.repeat(n)}${'☆'.repeat(5-n)}</span>`:'';
const card=(col,r,lead='')=>`<button class="card" ${attr(col,r)}>${lead?`<small>${lead}</small>`:''}<b>${esc(r.title)}</b>${r.author?`<span>${esc(r.author)}</span>`:''}${col=='books'?star(r.stars):''}${r.memo?`<span>${esc(r.memo)}</span>`:''}</button>`;
const hwRow=(r,when=true)=>{const g=gap(r.date);return `<div class="hw ${r.done?'done':''}"><button class="chk" data-chk="${esc(r.id)}" aria-pressed="${r.done}" aria-label="${esc(r.title)} 끝냄"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="card" ${attr('homework',r)}><small class="${!r.done&&g<0?'late':''}">${esc([subj(r.subject),when&&(!r.done&&g<0?`${-g}일 지남`:nice(r.date)+(r.done?'':'까지'))].filter(Boolean).join(' · ')||'숙제')}</small><b>${esc(r.title)}</b>${r.memo?`<span>${esc(r.memo)}</span>`:''}</button></div>`};
const empty=t=>`<div class="empty">${t}</div>`;

function drawPlan(){
  const td=wk?-1:new Date().getDay(),k=x=>{const d=dt(x);return `${d.getMonth()+1}월 ${d.getDate()}일`};
  $('wkT').textContent=k(dayIso(0))+' ~ '+k(dayIso(6));$('wkN').hidden=!wk;
  $('tDay').setAttribute('aria-pressed',view=='day');$('tWeek').setAttribute('aria-pressed',view=='week');
  $('dayView').hidden=view!='day';$('weekView').hidden=view!='week';
  $('days').innerHTML=ORD.map(d=>`<button data-d="${d}" class="${d==td?'now':''}" aria-pressed="${d==day}" aria-label="${wd(d)} ${D[d]}요일${d==td?' 오늘':''} ${on(d).length}개">${D[d]}<small>${wd(d)}</small></button>`).join('');
  const L=on(day);
  $('list').innerHTML=L.length?L.map(classRow).join(''):!ok.classes?'':data().length?empty(wd(day)+' '+D[day]+'요일은 학원이 없어요.')
    :'<div class="empty"><p>오른쪽 위 ‘학원 추가’로 첫 학원을 넣어 보세요.</p><button data-demo style="background:var(--field)">예시 시간표 구경하기</button></div>';
  const all=data(),lo=Math.floor(Math.min(14*60,...all.map(r=>min(r.start)))/60),hi=Math.ceil(Math.max(20*60,...all.map(r=>min(r.end)))/60),H=(hi-lo)*56;
  $('grid').innerHTML='<div></div>'+ORD.map(d=>`<div class="h ${d==td?'now':''}">${D[d]}<small>${wd(d)}</small></div>`).join('')
    +`<div class="hrs" style="height:${H}px">${Array.from({length:hi-lo},(_,i)=>`<i style="top:${i*56+3}px">${lo+i}</i>`).join('')}</div>`
    +ORD.map(d=>{
      const ends=[],a=on(d).map(r=>{let k=ends.findIndex(e=>e<=min(r.start));if(k<0)k=ends.length;ends[k]=min(r.end);return[r,k]}),n=ends.length||1;
      return `<div class="col" style="height:${H}px">${a.map(([r,k])=>`<button class="blk c${r.color}" data-id="${esc(r.id)}" data-x="${dayIso(d)}" aria-label="${esc(r.name)} ${r.start}부터 ${r.end}까지" style="top:${(min(r.start)-lo*60)/60*56}px;height:${Math.max(18,(min(r.end)-min(r.start))/60*56-2)}px;left:${k/n*100}%;width:${100/n}%">${esc(r.name)}${em(r)}</button>`).join('')}</div>`}).join('');
}
function drawCal(){
  const[y,m]=mon.split('-').map(Number),first=new Date(y,m-1,1),pad=first.getDay(),len=new Date(y,m,0).getDate();
  $('mon').textContent=`${y}년 ${m}월`;
  let h=[0,1,2,3,4,5,6].map(d=>`<div class="h">${D[d]}</div>`).join('')+'<i></i>'.repeat(pad);
  for(let i=1;i<=len;i++){
    const s=mon+'-'+String(i).padStart(2,'0');
    const L=[...S.events.filter(r=>r.date==s).map(r=>[r.title,'ev']),...onD(s,S.classes).map(r=>[r.name,'c'+r.color,em(r)]),...S.books.filter(r=>r.date==s).map(r=>[r.title,'bo'])];
    h+=`<button data-date="${s}" class="${s==today()?'now':''}" aria-pressed="${s==sel}" aria-label="${m}월 ${i}일, ${L.length}개"><em>${i}</em>${L.slice(0,L.length>3?2:3).map(([t,c,e=''])=>`<u class="${c}"><span>${esc(t)}</span>${e}</u>`).join('')}${L.length>3?`<u>+${L.length-2}</u>`:''}</button>`}
  $('month').innerHTML=h;
  $('selT').textContent=nice(sel);
  const E=S.events.filter(r=>r.date==sel),C=onD(sel,S.classes),B=S.books.filter(r=>r.date==sel);
  $('selL').innerHTML=E.map(r=>card('events',r,'일정')).join('')+C.map(classRow).join('')+B.map(r=>card('books',r,'읽은 책')).join('')||empty('이날은 아무것도 없어요.');
}
const GOAL={n:10,from:'2026-12-01',to:'2027-02-28'};
function shelf(){
  if(!ok.books)return '';
  const B=S.books.filter(r=>r.date>=GOAL.from&&r.date<=GOAL.to).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0),n=B.length,rows=Math.max(1,Math.ceil(n/10));
  const H=[92,80,98,86,94,82,100,88,78,96],C=['#ffc3cd','#ffe7a8','#c3ecd6','#d1d9fb','#ffd6ba'];let h='';
  for(let k=0;k<rows;k++)h+=`<div class="shelf">${H.map((p,i)=>{const j=k*10+i,r=B[j],s=`height:${p}%`;return r?`<button class="spine" ${attr('books',r)} aria-label="${j+1}번째 책 ${esc(r.title)}" style="${s};background:${C[j%5]}"><span>${esc(r.title)}</span></button>`:j<GOAL.n?`<div class="slot" style="${s}">${j+1}</div>`:'<div></div>'}).join('')}</div>`;
  return `<div class="gr goal"><div class="gt"><b>12월~2월 독서 목표</b><b>${n}/${GOAL.n}권</b></div><p>${n>=GOAL.n?'목표 달성! 책장을 다 채웠어요':n?`${GOAL.n-n}권 더 읽으면 책장이 가득 차요`:'첫 책을 읽고 책장에 꽂아 보세요'}</p>${h}</div>`;
}
function drawBook(){
  const L=[...S.books].sort((a,b)=>a.date<b.date?1:-1);let p='';
  $('book').innerHTML=shelf()+(L.map(r=>{const k=r.date.slice(0,7),d=dt(r.date),t=k!=p?`<h2>${d.getFullYear()}년 ${d.getMonth()+1}월</h2>`:'';p=k;return t+card('books',r,`${d.getMonth()+1}월 ${d.getDate()}일`)}).join('')||(ok.books?empty('오른쪽 위 ‘책 추가’로 읽은 책을 남겨 보세요.'):''));
}
function graph(){
  const A=S.homework,n=A.length,k=A.filter(r=>r.done).length;if(!n)return '';
  const p=Math.floor(k/n*100),G=new Map();
  for(const r of A){const s=r.subject.trim()||'기타',g=G.get(s)||[0,0];g[1]++;if(r.done)g[0]++;G.set(s,g)}
  const pos=s=>{const i=S.classes.findIndex(c=>c.name==s);return s=='기타'?999:i<0?99:i};
  return `<div class="gr"><div class="ring"><svg viewBox="0 0 120 120" width="112" height="112" role="img" aria-label="${p}퍼센트 완료"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--line)" stroke-width="15"/>${p?`<circle cx="60" cy="60" r="48" fill="none" stroke="var(--fill)" stroke-width="15" stroke-linecap="round" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 60 60)"/>`:''}<text x="60" y="69" text-anchor="middle">${p}%</text></svg><p>${n}개 중 ${k}개 끝냈어요<small>${n-k?`${n-k}개 남았어요`:'모두 끝냈어요!'}</small></p></div>${[...G].sort((a,b)=>pos(a[0])-pos(b[0])).map(([s,[d,t]])=>`<div class="bar"><span>${esc(subj(s))}</span><div><i style="width:${d/t*100}%"></i></div><span>${d}/${t}</span></div>`).join('')}</div>`;
}
function drawHw(){
  const s=(a,b)=>a.date<b.date?-1:a.date>b.date?1:0,L=S.homework.filter(r=>!r.done).sort(s),F=S.homework.filter(r=>r.done).sort((a,b)=>s(b,a));
  $('hw').innerHTML=graph()+(L.length?'<h2>해야 할 숙제</h2>'+L.map(r=>hwRow(r)).join(''):'')+(F.length?'<h2>끝낸 숙제</h2>'+F.map(r=>hwRow(r)).join(''):'')||(ok.homework?empty('오른쪽 위 ‘숙제 추가’로 첫 숙제를 넣어 보세요.'):'');
}
function draw(){
  head();
  document.body.dataset.cat=cat;for(const k in CATS)$(k).hidden=k!=cat;
  $('cats').querySelectorAll('button').forEach(b=>b.dataset.cat==cat?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  ({plan:drawPlan,cal:drawCal,book:drawBook,hw:drawHw})[cat]();
  $('msg').textContent=demo&&cat=='plan'?'지금 보이는 건 예시예요. 학원을 추가하면 사라져요.':note;
}
const vals=()=>({emoji:$('emos').querySelector(':checked')?.value||'',name:$('name').value.trim(),days:$('mB').checked?[]:[...$('dpick').querySelectorAll(':checked')].map(e=>+e.value),dates:$('mB').checked?[...pickD].sort():[],start:$('start').value,end:$('end').value,place:$('place').value.trim(),memo:$('memo').value.trim(),color:+($('cols').querySelector(':checked')?.value||0)});
function drawPick(){
  const by=$('mB').checked,[y,m]=pm.split('-').map(Number),pad=new Date(y,m-1,1).getDay(),len=new Date(y,m,0).getDate();
  $('dpick').hidden=by;$('dcal').hidden=!by;$('pmT').textContent=`${y}년 ${m}월`;
  $('pgrid').innerHTML=[0,1,2,3,4,5,6].map(d=>`<small>${D[d]}</small>`).join('')+'<i></i>'.repeat(pad)+Array.from({length:len},(_,i)=>{const x=pm+'-'+String(i+1).padStart(2,'0');return `<button type="button" data-pd="${x}" class="${x==today()?'now':''}" aria-pressed="${pickD.has(x)}" aria-label="${m}월 ${i+1}일">${i+1}</button>`}).join('');
  $('pn').textContent=pickD.size?`${pickD.size}일 골랐어요: `+[...pickD].sort().map(x=>{const[,a,b]=x.split('-');return +a+'/'+ +b}).join(', '):'수업하는 날짜를 모두 눌러 주세요.';
}
const movePick=n=>{const[y,m]=pm.split('-');pm=iso(new Date(y,m-1+n,1)).slice(0,7);drawPick()};
function open(o,id){
  const by=!!(o.dates?.length||!o.days.length);pickD=new Set(o.dates||[]);
  pm=([...pickD].sort().find(x=>x>=today())||[...pickD].sort().pop()||dayIso(day)).slice(0,7);
  $('mA').checked=!by;$('mB').checked=by;drawPick();
  edit=id||null;$('dt').textContent=id?'학원 수정':'학원 추가';$('del').hidden=!id;$('err').textContent='';
  for(const k of['name','start','end','place','memo'])$(k).value=o[k]||'';
  $('dpick').querySelectorAll('input').forEach(e=>e.checked=o.days.includes(+e.value));
  $('cols').querySelectorAll('input').forEach(e=>e.checked=+e.value==o.color);
  $('emos').querySelectorAll('input').forEach(e=>e.checked=e.value==(o.emoji||''));
  if(!$('dlg').open)$('dlg').showModal();
}
const vals2=()=>({title:$('rtitle').value.trim(),date:$('rdate').value,memo:$('rmemo').value.trim(),...(rec.col=='books'?{author:$('rauthor').value.trim(),stars:+($('stars').querySelector(':checked')?.value||0)}:{}),...(rec.col=='homework'?{subject:$('rsubject').value.trim(),done:rec.done}:{})});
function open2(col,o,id){
  const k=KIND[col];rec={col,id:id||null,done:!!o.done};
  $('rt').textContent=k.nm+(id?' 수정':' 추가');$('rtl').textContent=k.title;$('rdl').textContent=k.date;$('rml').textContent=k.memo;$('rtitle').placeholder=k.ph;
  $('fauthor').hidden=$('fstars').hidden=col!='books';$('fsubject').hidden=col!='homework';
  for(const f of['title','date','memo','author','subject'])$('r'+f).value=o[f]||'';
  $('stars').querySelectorAll('input').forEach(e=>e.checked=+e.value==o.stars);
  $('subs').innerHTML=[...new Set(['학교',...S.classes.map(r=>r.name)])].map(n=>`<option value="${esc(n)}">`).join('');
  $('rdel').hidden=!id;$('rerr').textContent='';
  if(!$('dlg2').open)$('dlg2').showModal();
}
const put=(c,id,o)=>db.doc(c+'/'+id).set(o),rm=(c,id)=>db.doc(c+'/'+id).delete();
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function toast(t,u){$('tt').textContent=t;$('undo').hidden=!u;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,6000)}
const NOSAVE='저장하지 못했어요. 인터넷 연결이나 편집 권한을 확인해 주세요.';
async function remove(c,id,btn,dlg,err){
  const r=S[c].find(r=>r.id==id);if(!r)return dlg.close();
  btn.disabled=true;
  try{await rm(c,id);last=[c,r];dlg.close();toast((r.name||r.title)+' 삭제했어요.',true)}catch{err.textContent='삭제하지 못했어요. 다시 시도해 주세요.'}
  btn.disabled=false}

$('dpick').innerHTML=ORD.map(d=>`<label><input type="checkbox" id="d${d}" value="${d}" aria-label="${D[d]}요일"><span>${D[d]}</span></label>`).join('');
$('cols').innerHTML=['연두','노랑','하늘','민트','분홍','코랄','연핑크'].map((n,i)=>`<label class="c${i}"><input type="radio" name="color" id="c${i}" value="${i}" aria-label="${n}"><span></span></label>`).join('');
$('emos').innerHTML=EMO.map((x,i)=>`<label><input type="radio" name="emoji" id="em${i}" value="${x}" aria-label="${x||'이모지 없음'}"><span>${x||'없음'}</span></label>`).join('');
$('stars').innerHTML=[1,2,3,4,5].map(n=>`<label><input type="radio" name="star" id="st${n}" value="${n}"><span>${n}점</span></label>`).join('');
$('cats').onclick=e=>{const b=e.target.closest('[data-cat]');if(b){cat=b.dataset.cat;draw();scrollTo(0,0)}};
$('add').onclick=()=>{
  if(cat=='plan'){demo=false;draw();open({days:[day],start:'16:00',end:'17:00',emoji:EMO[1+S.classes.length%17],color:S.classes.length%6})}
  else open2(CATS[cat],{date:cat=='cal'?sel:today()})};
$('tDay').onclick=()=>{view='day';draw()};$('tWeek').onclick=()=>{view='week';draw()};
$('days').onclick=e=>{const b=e.target.closest('[data-d]');if(b){day=+b.dataset.d;draw();$('days').querySelector(`[data-d="${day}"]`).focus()}};
$('wkP').onclick=()=>{wk--;draw()};$('wkF').onclick=()=>{wk++;draw()};$('wkN').onclick=()=>{wk=0;day=new Date().getDay();draw()};
$('mA').onchange=$('mB').onchange=drawPick;$('pmP').onclick=()=>movePick(-1);$('pmF').onclick=()=>movePick(1);
$('pgrid').onclick=e=>{const b=e.target.closest('[data-pd]');if(!b)return;const x=b.dataset.pd;pickD.has(x)?pickD.delete(x):pickD.add(x);drawPick();$('pgrid').querySelector(`[data-pd="${x}"]`).focus()};
const move=n=>{const[y,m]=mon.split('-');mon=iso(new Date(y,m-1+n,1)).slice(0,7);sel=mon==today().slice(0,7)?today():mon+'-01';draw()};
$('prev').onclick=()=>move(-1);$('fwd').onclick=()=>move(1);$('tod').onclick=()=>{sel=today();mon=sel.slice(0,7);draw()};
$('month').onclick=e=>{const b=e.target.closest('[data-date]');if(b){sel=b.dataset.date;draw();$('month').querySelector(`[data-date="${sel}"]`).focus()}};
document.querySelector('main').addEventListener('click',async e=>{
  if(e.target.closest('[data-demo]')){demo=true;if(!on(day).length)day=1;return draw()}
  const c=e.target.closest('[data-chk]');
  if(c){const r=S.homework.find(r=>r.id==c.dataset.chk);if(!r)return;c.disabled=true;const{id,...o}=r;
    try{await put('homework',id,{title:o.title,date:o.date,memo:o.memo,subject:o.subject,done:!o.done});toast(o.done?'다시 해야 할 숙제로 옮겼어요.':'숙제 하나 끝!')}catch{toast(NOSAVE)}
    c.disabled=false;return}
  const b=e.target.closest('[data-id]');if(!b)return;
  if(b.dataset.col){const r=S[b.dataset.col].find(r=>r.id==b.dataset.id);if(r)open2(b.dataset.col,r,r.id);return}
  if(demo&&cat=='plan')return toast('예시는 고칠 수 없어요. ‘학원 추가’를 눌러 주세요.');
  const r=S.classes.find(r=>r.id==b.dataset.id);if(r){openX=b.dataset.x||(cat=='cal'?sel:dayIso(day));open(r,r.id)}});
$('cancel').onclick=()=>$('dlg').close();$('rcancel').onclick=()=>$('dlg2').close();
$('form').onsubmit=async e=>{
  e.preventDefault();const o=vals();
  const no=!o.name?'학원 이름을 적어 주세요.':!o.days.length&&!o.dates.length?($('mB').checked?'날짜를 하나 이상 골라 주세요.':'요일을 하나 이상 골라 주세요.'):!o.start||!o.end?'시작과 끝 시간을 넣어 주세요.':min(o.end)<=min(o.start)?'끝 시간이 시작보다 늦어야 해요.':'';
  if(no){$('err').textContent=no;return}
  const old=S.classes.find(r=>r.id==edit);o.skip=o.dates.length||!old?[]:old.skip;
  const id=edit||nid(),hit=S.classes.find(r=>r.id!=id&&clash(r,o)&&min(r.start)<min(o.end)&&min(o.start)<min(r.end));
  $('save').disabled=true;
  try{await put('classes',id,o);$('dlg').close();if(o.dates.length){const x=o.dates.find(x=>x>=today())||o.dates[o.dates.length-1];day=dt(x).getDay();wk=0;wk=Math.round((dt(x)-dt(dayIso(day)))/6048e5);draw()}else if(!o.days.includes(day)){day=o.days[0];draw()}toast(hit?`저장했어요. ${hit.name} 시간과 겹쳐요.`:'저장했어요.')}
  catch{$('err').textContent=NOSAVE}
  $('save').disabled=false};
$('form2').onsubmit=async e=>{
  e.preventDefault();const o=vals2(),k=KIND[rec.col];
  const no=!o.title?k.title+'을'+' 적어 주세요.':!o.date?'날짜를 골라 주세요.':'';
  if(no){$('rerr').textContent=no;return}
  $('rsave').disabled=true;
  try{await put(rec.col,rec.id||nid(),o);$('dlg2').close();if(cat=='cal'){sel=o.date;mon=sel.slice(0,7);draw()}toast('저장했어요.')}
  catch{$('rerr').textContent=NOSAVE}
  $('rsave').disabled=false};
function drawDel(){
  const[y,m]=dm.split('-').map(Number),pad=new Date(y,m-1,1).getDay(),len=new Date(y,m,0).getDate(),w=!delR.dates.length;
  $('dmT').textContent=`${y}년 ${m}월`;
  $('dgrid').innerHTML=[0,1,2,3,4,5,6].map(d=>`<small>${D[d]}</small>`).join('')+'<i></i>'.repeat(pad)+Array.from({length:len},(_,i)=>{const x=dm+'-'+String(i+1).padStart(2,'0'),can=w?delR.days.includes(dt(x).getDay()):delR.dates.includes(x);return `<button type="button" data-pd="${x}" ${can?'':'disabled'} class="${x==today()?'now':''}" aria-pressed="${delD.has(x)}" aria-label="${m}월 ${i+1}일">${i+1}</button>`}).join('');
  $('dn').textContent=delD.size?'빠지는 날: '+[...delD].sort().map(x=>{const[,a,b]=x.split('-');return +a+'/'+ +b}).join(', '):'수업을 뺄 날짜를 눌러 주세요.';
}
const moveDel=n=>{const[y,m]=dm.split('-');dm=iso(new Date(y,m-1+n,1)).slice(0,7);drawDel()};
$('dmP').onclick=()=>moveDel(-1);$('dmF').onclick=()=>moveDel(1);
$('dgrid').onclick=e=>{const b=e.target.closest('[data-pd]');if(!b||b.disabled)return;const x=b.dataset.pd;delD.has(x)?delD.delete(x):delD.add(x);$('derr').textContent='';drawDel();$('dgrid').querySelector(`[data-pd="${x}"]`).focus()};
$('del').onclick=()=>{
  delR=S.classes.find(r=>r.id==edit);if(!delR)return $('dlg').close();
  delD=new Set(delR.dates.length?[]:delR.skip);const has=openX&&hits(delR,openX);if(has)delD.add(openX);
  dm=(has?openX:delR.dates.find(x=>x>=today())||delR.dates[0]||today()).slice(0,7);
  $('delT').textContent=nm(delR)+' 삭제';$('derr').textContent='';drawDel();$('dlg').close();$('dlg3').showModal()};
$('dclose').onclick=()=>$('dlg3').close();
$('dall').onclick=()=>remove('classes',delR.id,$('dall'),$('dlg3'),$('derr'));
$('dsome').onclick=async()=>{
  const r=S.classes.find(r=>r.id==delR.id);if(!r)return $('dlg3').close();
  const pick=[...delD].sort(),w=!r.dates.length;
  if(w?pick.join()==r.skip.join():!pick.length){$('derr').textContent='날짜를 먼저 눌러 주세요.';return}
  const left=r.dates.filter(x=>!delD.has(x));
  if(!w&&!left.length)return remove('classes',r.id,$('dsome'),$('dlg3'),$('derr'));
  const{id,...o}=r;$('dsome').disabled=true;
  try{await put('classes',id,w?{...o,skip:pick}:{...o,dates:left});last=['classes',r];$('dlg3').close();toast('고른 날짜만 바꿨어요.',true)}catch{$('derr').textContent=NOSAVE}
  $('dsome').disabled=false};
$('rdel').onclick=()=>remove(rec.col,rec.id,$('rdel'),$('dlg2'),$('rerr'));
$('undo').onclick=async()=>{if(!last)return;const[c,{id,...o}]=last;try{await put(c,id,o);last=null;$('toast').hidden=true}catch{toast('되돌리지 못했어요.',true)}};
setInterval(head,20000);

draw();

(async()=>{
  setTimeout(()=>{slow=true;head()},10000);
  try{db=await openPlannerDb()}catch{for(const c in S)bad[c]=true;return head()}
  if(!db){
    login=true;head();
    document.querySelector('main').innerHTML='<div class="empty" style="margin-top:16px"><p>단어 암기장에 로그인하면 시간표가 보여요.</p><a href="../#/login">로그인하러 가기</a></div>';
    $('cats').hidden=true;return}
  for(const c in S)db.collection(c).onSnapshot(s=>{
    S[c]=s.docs.map(d=>clean(c,d.id,d.data())).filter(Boolean);ok[c]=true;draw()},
  ()=>{bad[c]=true;draw()});
})();
