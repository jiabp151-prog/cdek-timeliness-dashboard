/* Approved weekly aggregate snapshot. Never synthesizes or publishes invoice numbers. */
let published=true, publishedWeek=52, publishedCompare=[51,52], publishedRegistryWeek=52, publishedFilter=null, publishedRequest=0;
const publishedOrderCache=new Map();
const publishedStageKeys=['Вывоз с ПВЗ','Обработка на ПФО','До якоря','Последняя миля','Не определено'];
const summaryStageLabels=['Вывоз с ПВЗ','Обработка на ПФО','До якоря','Последняя миля','Затруднительные'];
const summaryAnchorLabels=['Опоздание транспорта','Поздняя подготовка транзитного ПФО','Остатки транзитного ПФО','Поздний якорь при своевременной встрече','Причина не установлена'];
const summaryPct=(a,b)=>b?(a*100/b).toFixed(2).replace('.',',')+'%':'—';
const summaryShare=(a,b)=>b?(a*100/b).toFixed(2).replace('.',',')+' п.п.':'—';
const summaryWeek=n=>publishedWeeks.find(w=>w.week===+n);
const summaryLabel=w=>w.week+' неделя · '+w.period;
function summarySwitch(){published=!published;if(!published&&!data.rows.length){published=true;upload();return}pg=0;page=0;filters={};subset=null;render()}
function summarySetWeek(n){publishedWeek=+n;render()}
function summaryNav(){
 $('#nav').innerHTML=titles.map((t,i)=>btn(['LayoutDashboard','FileText','GitCompare','Layers'][i],t,i===1?'publishedFilter=null;publishedRegistryWeek=publishedWeek;go(1)':'go('+i+')',pg===i?'current':'')).join('');
}
function summaryWeekSelect(){return '<select aria-label="Неделя" onchange="summarySetWeek(this.value)">'+publishedWeeks.map(w=>'<option value="'+w.week+'" '+(w.week===publishedWeek?'selected':'')+'>'+esc(summaryLabel(w))+'</option>').join('')+'</select>'}
function summaryKpis(w){
 const prev=summaryWeek(w.week-1),k=100*w.t/w.n,p=prev?100*prev.t/prev.n:null;
 const c=[['Исходящая своевременность',summaryPct(w.t,w.n),'Timer',p!=null?delta(k-p)+' к пред. неделе':'Первая неделя в сводке'],['В расчёте',num(w.n),'FileText',num(w.n+w.x)+' всего заказов'],['В срок',num(w.t),'ArrowUpRight',num(w.x)+' вне KPI'],['Просрочено',num(w.l),'Clock3',summaryShare(w.l,w.n)+' потерь KPI']];
 return '<div class="cards">'+c.map(([label,value,icon,sub],i)=>'<article class="card kpi summary-kpi" style="--tone:'+colors[i]+'"><div class="kt"><i>'+ico(icon,21)+'</i>'+label+'</div><div class="value">'+value+'</div><div class="change">'+sub+'</div></article>').join('')+'</div>';
}
function summaryTrend(){
 let vals=publishedWeeks.map(w=>w.t*100/w.n),goal=+cfg.goal||95,lo=Math.min(80,Math.floor(Math.min(goal,...vals)/5)*5-5),hi=Math.min(100,Math.max(95,Math.ceil(Math.max(goal,...vals)/5)*5));
 const width=Math.max(640,90+65*publishedWeeks.length), x=i=>60+65*i,y=k=>22+(hi-k)*144/(hi-lo);
 let ticks='';for(let i=lo;i<=hi;i+=5)ticks+='<text x="8" y="'+(y(i)+4)+'">'+i+'%</text><path d="M58 '+y(i)+'H'+(width-20)+'" stroke="#dfe4ec" stroke-dasharray="3 4"/>';
 let line='<path d="'+vals.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')+'" stroke="#875af6" stroke-width="3" fill="none"/>';
 let dots=publishedWeeks.map((w,i)=>'<g role="button" aria-label="'+esc(summaryLabel(w)+' '+summaryPct(w.t,w.n))+'" tabindex="0" onclick="summarySetWeek('+w.week+')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();summarySetWeek('+w.week+')}"><circle cx="'+x(i)+'" cy="'+y(vals[i])+'" r="'+(w.week===publishedWeek?7:4.5)+'" stroke="#875af6" stroke-width="2.5" fill="'+(w.week===publishedWeek?'#875af6':'white')+'"/><text x="'+x(i)+'" y="'+(y(vals[i])-12)+'" text-anchor="middle" style="fill:#3e2d69;font-weight:650">'+summaryPct(w.t,w.n)+'</text><text x="'+x(i)+'" y="194" text-anchor="middle">Н'+w.week+'</text></g>').join('');
 return '<section class="card timeline"><div class="sect"><h2>Динамика своевременности</h2><span class="badge">52 недели · прокрутка</span></div><div class="legend">'+dot('#875af6')+'Исходящая <i class="dash"></i>Цель '+goal+'%</div><div class="plot summary-plot"><svg style="min-width:'+width+'px" viewBox="0 0 '+width+' 205" aria-label="График исходящей своевременности за 1–52 недели">'+ticks+'<path d="M58 '+y(goal)+'H'+(width-20)+'" stroke="#00ab5b" stroke-dasharray="6 5"/>'+line+dots+'</svg></div></section>';
}
function summaryStageDetail(i){
 if(!detailUnlocked()){openDetail(()=>summaryStageDetail(i));return;}
 let w=summaryWeek(publishedWeek),rows=i===1?[['Поздняя подготовка',w.pfo[0]],['Подготовлены, но не отгружены в срок',w.pfo[1]]]:i===2?summaryAnchorLabels.map((s,k)=>[s,w.anchor[k]]):i===3?[['Дверь',w.last[0]],['ПВЗ',w.last[1]],['Постамат',w.last[2]]]:[[summaryStageLabels[i],w.stages[i]]];
 box(summaryStageLabels[i]+' · '+w.week+' неделя','<p>'+esc(w.period)+' · '+num(w.stages[i])+' просрочек · '+summaryShare(w.stages[i],w.n)+' вклада в потери KPI.</p>'+pairs(rows.map(([label,n])=>[label,num(n)+' · '+summaryShare(n,w.n)]))+'<div class="foot">'+btn('FileText','Накладные этапа','summaryRegistry('+i+')','primary')+'</div>'+(i===0?'<p>Кандидаты по вывозу с ПВЗ требуют проверки графика.</p>':i===4?'<p>Затруднительные для анализа случаи оставлены отдельной группой.</p>':''));
}
function summaryDonut(w){
 let offset=0;const circles=w.stages.map((n,i)=>{let l=100*n/w.l,gap=Math.min(.45,l/4),s='<circle cx="60" cy="60" r="49" pathLength="100" fill="none" stroke="'+palette[i]+'" stroke-width="17" stroke-dasharray="'+Math.max(0,l-gap)+' 100" stroke-dashoffset="'+(-offset)+'" onclick="summaryStageDetail('+i+')"><title>'+summaryStageLabels[i]+' · '+num(n)+'</title></circle>';offset+=l;return s}).join('');
 return '<section class="card reasons"><div class="sect"><h2>Причины просрочек</h2><button class="plain" aria-label="Методика" onclick="help()">'+ico('Info')+'</button></div><div class="ringarea"><div class="ring"><svg viewBox="0 0 120 120">'+circles+'</svg><div><strong>'+num(w.l)+'</strong>просрочек</div></div><div class="key">'+w.stages.map((n,i)=>'<button onclick="summaryStageDetail('+i+')">'+dot(palette[i])+'<span>'+summaryStageLabels[i]+'</span><b>'+summaryPct(n,w.l)+'</b></button>').join('')+'</div></div><button class="more" onclick="summaryFactors()">Факторный анализ</button></section>';
}
function summaryFactors(){
 if(!detailUnlocked()){openDetail(()=>summaryFactors());return;}
 let w=summaryWeek(publishedWeek);
 box('Факторный анализ · '+w.week+' неделя','<p>'+esc(w.period)+' · '+num(w.n)+' в расчёте · '+num(w.l)+' просрочек. Вклад от всей базы исходящих. Для 1–47 недель причины проверены по доступным данным 114, 476, 164; без подтверждения оставлены неопределёнными.</p>'+pairs(summaryStageLabels.map((k,i)=>[k,num(w.stages[i])+' · '+summaryShare(w.stages[i],w.n)]))+'<div class="foot">'+btn('FileText','Все просроченные накладные','summaryRegistry(-1)','primary')+'</div><h3>До якоря: причины</h3>'+pairs(summaryAnchorLabels.map((k,i)=>[k,num(w.anchor[i])+' · '+summaryShare(w.anchor[i],w.n)]))+'<h3>Наша территория</h3>'+pairs([['Вывоз ПВЗ',num(w.stages[0])],['Поздняя подготовка ПФО',num(w.pfo[0])],['Остатки ПФО',num(w.pfo[1])]])+'<h3>Последняя миля</h3>'+pairs([['Дверь',num(w.last[0])],['ПВЗ',num(w.last[1])],['Постамат',num(w.last[2])]]));
}
function summaryCity(i){
 if(!detailUnlocked()){openDetail(()=>summaryCity(i));return;}
 const w=summaryWeek(publishedWeek),c=w.cities[i];
 box('Тюмень → '+c.city,'<p>'+w.week+' неделя · '+esc(w.period)+' · '+num(c.count)+' просрочек по всем этапам · '+summaryShare(c.count,w.n)+' потерь KPI.</p>'+(c.otherCities?'<p>Объединено '+num(c.otherCities)+' направлений.</p>':'')+(c.causes?'<h3>Причины по этапам</h3>'+pairs(c.causes.map(([label,n])=>[label,num(n)+' · '+summaryShare(n,w.n)])):'<p>Объединено '+num(c.otherCities)+' направлений; точная разбивка по каждому в сводке не представлена.</p>')+'<div class="foot">'+btn('FileText','Накладные направления','summaryRegistry(-1,'+i+')','primary')+'</div>');
}
function summaryCityTable(w){
 const h='<section class="card summary-table"><div class="toolbar"><div><h2>Топ-10 проблемных направлений по всем категориям</h2><p class="summary-muted">Все просроченные накладные, независимо от этапа задержки. Нажмите на город для просмотра причин.</p></div></div>';
 return h+'<div class="scroll"><table><thead><tr><th>Направление</th><th>Просрочено</th><th>Вклад в KPI</th><th>Доля всех просрочек</th><th></th></tr></thead><tbody>'+w.cities.map((c,i)=>'<tr onclick="summaryCity('+i+')"><td><button class="summary-city" onclick="event.stopPropagation();summaryCity('+i+')">'+esc(c.city==='Остальные города'?c.city:'Тюмень → '+c.city)+'</button></td><td class="red">'+num(c.count)+'</td><td>'+summaryShare(c.count,w.n)+'</td><td>'+summaryPct(c.count,w.l)+'</td><td>'+ico('ChevronRight',16)+'</td></tr>').join('')+'<tr class="summary-total"><td>Итого просрочено</td><td>'+num(w.l)+'</td><td>'+summaryShare(w.l,w.n)+'</td><td>'+summaryPct(w.l,w.l)+'</td><td></td></tr></tbody></table></div></section>';
}
function summaryComparison(){
 let a=summaryWeek(publishedCompare[0]),b=summaryWeek(publishedCompare[1]);
 const sel=(i,label)=>'<label>'+label+'<select onchange="publishedCompare['+i+']=+this.value;render()">'+publishedWeeks.map(w=>'<option value="'+w.week+'" '+(w.week===publishedCompare[i]?'selected':'')+'>'+esc(summaryLabel(w))+'</option>').join('')+'</select></label>';
 let h='<section class="card pad"><div class="sect"><h2>Сравнение недель</h2><span class="badge">По исходящей</span></div><div class="grid">'+sel(0,'Базовая неделя')+sel(1,'Сравниваемая неделя')+'</div>';
 if(a===b)return h+empty('Выберите две разные недели')+'</section>';
 const m=[['В расчёте',w=>w.n],['В срок',w=>w.t],['Просрочено',w=>w.l,false,true],['Вне KPI',w=>w.x],['Своевременность',w=>100*w.t/w.n,true],['Потери своей территории',w=>100*(w.stages[0]+w.stages[1])/w.n,true,true],...summaryStageLabels.map((k,i)=>['Вклад · '+k,w=>100*w.stages[i]/w.n,true,true])];
 return h+'<div class="scroll"><table><thead><tr><th>Показатель</th><th>Н'+a.week+'</th><th>Н'+b.week+'</th><th>Изменение</th></tr></thead><tbody>'+m.map(([k,f,pp,rev])=>{let x=f(a),y=f(b),fmt=n=>pp?n.toFixed(2).replace('.',',')+'%':num(n);return '<tr><td>'+esc(k)+'</td><td>'+fmt(x)+'</td><td>'+fmt(y)+'</td><td>'+delta(y-x,pp,rev)+'</td></tr>'}).join('')+'</tbody></table></div></section><section class="card pad summary-table"><h2>Все недели</h2><div class="scroll"><table><thead><tr><th>Неделя</th><th>Период</th><th>В расчёте</th><th>Своевременно</th><th>Просрочено</th><th>Своевременность</th></tr></thead><tbody>'+publishedWeeks.map(w=>'<tr><td>'+w.week+'</td><td>'+esc(w.period)+'</td><td>'+num(w.n)+'</td><td>'+num(w.t)+'</td><td class="red">'+num(w.l)+'</td><td>'+summaryPct(w.t,w.n)+'</td></tr>').join('')+'</tbody></table></div></section>';
}

function summaryRegistry(stageIndex,cityIndex){
 if(!detailUnlocked()){openDetail(()=>summaryRegistry(stageIndex,cityIndex));return;}
 const w=summaryWeek(publishedWeek);
 publishedRegistryWeek=publishedWeek;state='2';search='';page=0;
 publishedFilter={stage:stageIndex<0?null:publishedStageKeys[stageIndex],late:true};
 if(cityIndex!==undefined) {
  const c=w.cities[cityIndex];
  if(c.city==='Остальные города')publishedFilter.other=w.cities.filter(x=>x.city!=='Остальные города').map(x=>x.city);
  else publishedFilter.city=c.city;
 }
 closeBox();go(1);
}
function summaryRegistryControls(){
 let filter=publishedFilter;
 let h='<section class="card"><div class="toolbar summary-register"><label>Период<select aria-label="Неделя накладных" onchange="publishedRegistryWeek=+this.value;publishedFilter=null;registryFactor=registryReason=String();page=0;render()"><option value="0" '+(!publishedRegistryWeek?'selected':'')+'>Все недели 1–52</option>'+publishedWeeks.map(w=>'<option value="'+w.week+'" '+(publishedRegistryWeek===w.week?'selected':'')+'>'+esc(summaryLabel(w))+'</option>').join('')+'</select></label><label class="search">'+ico('Search')+'<input id="q" placeholder="Поиск по номеру или городу" value="'+esc(search)+'" oninput="search=this.value;page=0;if(!publishedFetching)register()"></label><label>Статус<select aria-label="Статус" onchange="state=this.value;page=0;if(!publishedFetching)register()"><option value="">Все статусы</option>'+['Исключены','В срок','Просрочены'].map((x,i)=>'<option value="'+i+'" '+(state===String(i)?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+registryFactorControl()+registryReasonControl();
 if(filter)h+='<div class="chip">'+btn('X',esc(filter.city|| (filter.other?'Остальные города':filter.stage||'Все просрочки')),'publishedFilter=null;page=0;render()')+'</div>';
 h+='</div>'+((publishedRegistryWeek===0||summaryWeek(publishedRegistryWeek)?.registryScope==='late')?'<p class="summary-muted registry-coverage">За недели 1–47 доступен полный реестр просрочек; своевременные и исключённые накладные не выгружались. KPI берётся из сводки Superset. За 48–52 доступны все статусы.</p>':'')+'<div id="reg">'+empty('Загружаю накладные…')+'</div></section>';
 return h;
}
let publishedFetching=false;
async function publishedOrders(week){
 const keys=week?[week]:publishedWeeks.map(w=>w.week);
 const results=await Promise.all(keys.map(async n=>{
   if(!publishedOrderCache.has(n)){
    const p=secureReadJson('orders-'+n+'.json');
    publishedOrderCache.set(n,p);
    p.catch(()=>publishedOrderCache.delete(n));
   }
   return publishedOrderCache.get(n)
 }));
 return results.flat()
}
async function loadPublishedRegistry(){
 let request=++publishedRequest,week=publishedRegistryWeek;
 publishedFetching=true;selected=[];list=[];
 try{
  let records=await publishedOrders(week);
  if(request!==publishedRequest||pg!==1||!published)return;
  publishedFetching=false;
  const f=publishedFilter;
  selected=records.filter(r=>!f||(!f.late||r.s===2)&&(!f.stage||r.factor===f.stage)&&(!f.city||r.b===f.city)&&(!f.other||!f.other.includes(r.b)));
  refreshRegistryFactors();refreshRegistryReasons();register();
 }catch(e){if(request===publishedRequest&&pg===1&&published){publishedFetching=false;let r=$('#reg');if(r)r.innerHTML=empty('Не удалось загрузить накладные. Обновите страницу.');toast(e.message)}}
}
function detailCard(title){return '<section class="card pad"><div class="sect"><h2>'+esc(title)+'</h2><span class="badge">Закрыто</span></div><p>Для просмотра деталей необходим пароль.</p><button class="primary" onclick="openDetail()">Открыть детализацию</button></section>'}
function renderPublished(){
 summaryNav();
 const w=summaryWeek(publishedWeek);
 let h='<div class="top"><div class="title"><h1>'+['Исходящая своевременность','Накладные','Сравнение периодов','Шаблоны анализа'][pg]+'</h1>'+ (pg===0?overviewYearBadge():'') +'<span class="badge summary-badge">Фактические данные · 2026</span></div><div class="controls">'+(pg===0?summaryWeekSelect():'')+(data.rows.length?btn('FileText','Локальные данные','summarySwitch()'):'')+'</div></div>';
 h+='<div class="checks summary-checks"><span>Тюмень · 1–52 недели · 29.12.2025–27.12.2026 · общий обзор открыт · детализация по паролю</span></div>';
 if(pg===0)h+=overviewPublished(w)+(detailUnlocked()&&w.registryScope==='late'?'<section class="card pad summary-muted"><b>Исторические недели 1–47.</b> KPI и 66 011 просрочек сверены по Superset 124. Исторический охват: 476 — 64 780 заказов, 164 — 66 009, 114 — 15 749 заказов из выборки несвоевременного прихода на ПФО. Причина до якоря указана только при документированном отклонении; потери ПВЗ требуют проверки графика. Реестр содержит только просроченные накладные.</section>':'');
 if(pg===1)h+=(detailUnlocked()?summaryRegistryControls():detailCard('Реестр накладных'));
 if(pg===2)h+=summaryComparison();
 if(pg===3)h+=templates();
 $('#app').innerHTML=h;
 if(pg===1&&detailUnlocked())loadPublishedRegistry();
 if(pg===0)overviewLoadDaily(w);
}
async function downloadPublished(){
 if(!detailUnlocked()){openDetail(()=>downloadPublished());return;}
 if(pg===1&&publishedFetching)return toast('Дождитесь загрузки накладных');
 const b=$('.export');b.disabled=true;toast('Формирую Excel…');
 try{
  const w=new Worker('published-export.js');let buf=await new Promise((ok,no)=>{w.onmessage=({data})=>{w.terminate();data.error?no(Error(data.error)):ok(data.buf)};w.onerror=e=>{w.terminate();no(Error(e.message))};w.postMessage({weeks:publishedWeeks,orders:pg===1?list:[]})});
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=pg===1?'Накладные_'+(publishedRegistryWeek||'1-52')+'_2026.xlsx':'Исходящая_своевременность_1-52_2026.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);toast('Файл Excel готов');
 }catch(e){toast(e.message)}finally{b.disabled=false}
}

// Overview layout mirrors the incoming dashboard, uses only outgoing weekly and registry data.
const overviewColors=['#f1a344','#d9b866','#08a75c','#5688c3','#9aa4b4'];
function overviewAccess(){return typeof detailUnlocked!=='function'||detailUnlocked()}
function overviewDailyCard(){
 const locked=!overviewAccess();
 return '<section class="card pad ov-daily"><div class="sect"><h2>Динамика по дням</h2><span class="badge">Тюмень</span></div><div id="ov-daily" aria-live="polite">'+(locked?'<p class="ov-note">Дневная детализация защищена паролем.</p><button class="primary" onclick="openDetail()">Открыть детализацию</button>':'<p class="ov-note">Загружаю данные за неделю…</p>')+'</div></section>';
}
function overviewDailyRows(w,records){
 const m=w.period.match(/^(\d{2})\.(\d{2})(?:\.(\d{4}))?\s*[–—-]\s*(\d{2})\.(\d{2})\.(\d{4})$/);
 if(!m)return null;
 const year=m[3]||String(+m[6]-(+m[2]>+m[5]?1:0));
 const first=year+'-'+m[2]+'-'+m[1], days=Array.from({length:7},(_,i)=>({date:add(first,i),t:0,l:0}));
 const map=new Map(days.map(d=>[d.date,d]));let t=0,l=0;
 for(const r of records){
  if(r.s!==1&&r.s!==2)continue;
  const day=map.get(r.d);if(!day)return null;
  if(r.s===1){day.t++;t++}else{day.l++;l++}
 }
 if(l!==w.l||t!==w.t&&!(w.registryScope==='late'&&t===0))return null;
 return {days,full:w.registryScope!=='late'};
}
function overviewDailyAggregate(w){
 if(!Array.isArray(w.daily)||w.daily.length!==7)return null;
 const period=overviewDailyRows({...w,t:0,l:0,registryScope:'late'},[]);
 if(!period)return null;
 let t=0,l=0;
 const days=w.daily.map((r,i)=>{
  if(!Array.isArray(r)||r.length!==3||r[0]!==period.days[i].date||!Number.isSafeInteger(r[1])||!Number.isSafeInteger(r[2])||r[1]<0||r[2]<0)return null;
  t+=r[1];l+=r[2];return {date:r[0],t:r[1],l:r[2]};
 });
 return days.every(Boolean)&&t===w.t&&l===w.l?{days,full:true}:null;
}
function overviewDailyChart(w,records){
 const a=overviewDailyAggregate(w)||overviewDailyRows(w,records);
 if(!a)return '<p class="ov-note">Дневные данные не совпадают с недельной сводкой; график не показан.</p>';
 const max=Math.max(1,...a.days.map(d=>d.l));
 return '<p class="ov-note">'+(a.full?'Своевременность по дате итогового статуса':'Просрочки по дате итогового статуса · за эту неделю нет дневной базы KPI')+'</p><div class="ov-days">'+a.days.map(d=>{
  const label=d.date.slice(8)+'.'+d.date.slice(5,7), height=a.full?(d.t+d.l?100*d.t/(d.t+d.l):0):100*d.l/max;
  return '<div class="ov-day" title="'+esc(d.date+': '+(a.full?num(d.t)+' в срок, ':'')+num(d.l)+' просрочено')+'"><b>'+(a.full?summaryPct(d.t,d.t+d.l):num(d.l))+'</b><div class="ov-daybar"><i class="'+(a.full?'':'ov-latebar')+'" style="height:'+height.toFixed(2)+'%"></i></div><small>'+label+'</small>'+(a.full?'<small>'+num(d.l)+' проср.</small>':'')+'</div>';
 }).join('')+'</div>'+(a.full&&w.daily_source?'<p class="ov-note">'+esc(w.daily_source)+'</p>':'');
}
async function overviewLoadDaily(w){
 if(!overviewAccess())return;
 const el=$('#ov-daily');if(!el)return;
 try{const rows=overviewDailyAggregate(w)?[]:await publishedOrders(w.week);if($('#ov-daily')===el&&pg===0&&publishedWeek===w.week&&overviewAccess())el.innerHTML=overviewDailyChart(w,rows)}
 catch(e){if($('#ov-daily')===el)el.innerHTML='<p class="ov-note">Не удалось загрузить дневные данные. <button class="text" onclick="overviewLoadDaily(summaryWeek(publishedWeek))">Повторить</button></p>'}
}
function overviewYearTotals(){
 const b=publishedWeeks.reduce((s,w)=>s+w.n,0), t=publishedWeeks.reduce((s,w)=>s+w.t,0);
 return {b,t,l:b-t};
}
function overviewYearBadge(){
 const {b,t}=overviewYearTotals();
 return '<span class="ov-year-kpi" aria-label="Общая исходящая своевременность за 2026 год: '+summaryPct(t,b)+'"><strong>'+summaryPct(t,b)+'</strong><span>за 2026 год</span></span>';
}
function overviewAnnual(){
 const {b,t,l}=overviewYearTotals();
 return '<section class="card pad ov-space"><div class="sect"><h2>С начала 2026 года</h2><span class="badge">'+publishedWeeks.length+' завершённых недель</span></div><div class="ov-annual"><div><strong class="ov-green">'+summaryPct(t,b)+'</strong><span>Взвешенная своевременность</span></div><div><strong>'+num(b)+'</strong><span>В расчёте KPI</span></div><div><strong class="red">'+num(l)+'</strong><span>Просрочено</span></div></div><div class="ov-yearbars" aria-label="Своевременность по неделям">'+publishedWeeks.map(w=>'<button type="button" class="'+(w.week===publishedWeek?'pick':'')+'" aria-pressed="'+(w.week===publishedWeek)+'" title="'+esc(summaryLabel(w)+': '+summaryPct(w.t,w.n))+'" aria-label="'+esc(summaryLabel(w)+': '+summaryPct(w.t,w.n))+'" onclick="summarySetWeek('+w.week+')"><span class="ov-week-value" aria-hidden="true">'+summaryPct(w.t,w.n)+'</span><span class="ov-weektrack" aria-hidden="true"><i style="height:'+(w.n?100*w.t/w.n:0).toFixed(2)+'%"></i></span><small>'+w.week+'</small></button>').join('')+'</div><p class="ov-note">Нажмите на неделю для перехода к отчёту.</p></section>';
}
function overviewWeekTable(){
 return '<section class="card ov-space"><div class="toolbar"><div><h2>Сравнение недель</h2><p class="summary-muted">Выберите неделю для просмотра её показателей.</p></div></div><div class="scroll"><table><thead><tr><th>Неделя</th><th>Период</th><th>В расчёте KPI</th><th>Своевременность</th><th>Просрочки</th></tr></thead><tbody>'+publishedWeeks.map(w=>'<tr class="'+(w.week===publishedWeek?'ov-selected':'')+'" onclick="summarySetWeek('+w.week+')"><td><button class="summary-city" onclick="event.stopPropagation();summarySetWeek('+w.week+')" aria-label="'+esc(summaryLabel(w))+'">'+w.week+'</button></td><td>'+esc(w.period)+'</td><td>'+num(w.n)+'</td><td>'+summaryPct(w.t,w.n)+'</td><td class="red">'+num(w.l)+'</td></tr>').join('')+'</tbody></table></div></section>';
}
function overviewRanking(w){
 const h='<section class="card ov-space summary-table"><div class="toolbar"><div><h2>ТОП-10 проблемных городов назначения</h2><p class="summary-muted">Все категории · нажмите на город для просмотра причин и накладных.</p></div><span class="badge">Все категории</span></div>';
 const headers=['Город-получатель (ОЗД)','Просрочено','Доля просрочек','Влияние','Вывоз с ПВЗ','ПФО','До якоря','Последняя миля','Затруднительные'];
 return h+'<div class="scroll"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+w.cities.map((c,i)=>'<tr onclick="summaryCity('+i+')"><td><button class="summary-city" onclick="event.stopPropagation();summaryCity('+i+')">'+esc(c.city)+'</button>'+(c.otherCities?' <span class="summary-muted">('+num(c.otherCities)+')</span>':'')+'</td><td class="red">'+num(c.count)+'</td><td><div class="meter"><div><i style="width:'+(w.l?100*c.count/w.l:0)+'%"></i></div>'+summaryPct(c.count,w.l)+'</div></td><td>'+summaryShare(c.count,w.n)+'</td>'+summaryStageLabels.map((_,j)=>'<td>'+(c.stages?.[j]==null?'—':num(c.stages[j]))+'</td>').join('')+'</tr>').join('')+'<tr class="summary-total"><td>Итого</td><td>'+num(w.l)+'</td><td>'+summaryPct(w.l,w.l)+'</td><td>'+summaryShare(w.l,w.n)+'</td>'+w.stages.map(n=>'<td>'+num(n)+'</td>').join('')+'</tr></tbody></table></div></section>';
}
function overviewBreakdown(w){
 let offset=0;const grad=w.stages.map((n,i)=>{const a=offset;offset+=w.l?100*n/w.l:0;return overviewColors[i]+' '+a+'% '+offset+'%'}).join(',');
 return '<section class="card pad ov-structure"><div class="sect"><h2>Структура просрочек</h2><button class="plain" aria-label="Методика" onclick="help()">'+ico('Info')+'</button></div><div class="ov-ringarea"><div class="ov-ring" style="background:'+(w.l?'conic-gradient('+grad+')':'var(--edge)')+'"><div class="ov-ringinner"><strong>'+num(w.l)+'</strong><span>просрочек</span></div></div><div class="key">'+w.stages.map((n,i)=>'<button onclick="summaryStageDetail('+i+')" title="'+esc(summaryPct(n,w.l)+' всех просрочек')+'">'+dot(overviewColors[i])+'<span>'+summaryStageLabels[i]+'</span><b>'+num(n)+'</b></button>').join('')+'</div></div><p class="ov-note">Нажмите на этап, чтобы открыть соответствующие накладные.</p><button class="more" onclick="summaryFactors()">Факторный анализ</button></section>';
}
function overviewWeekDelta(d){
 const sign=d>0?'+':'';
 return '<b class="delta '+(d>=0?'good':'bad')+'">'+ico(d>0?'TrendingUp':d<0?'TrendingDown':'Minus',15)+sign+d.toFixed(2).replace('.',',')+' п.п.</b>';
}
function overviewKpis(w){
 const prev=summaryWeek(w.week-1);
 const items=[['Своевременность',summaryPct(w.t,w.n),prev?overviewWeekDelta(100*w.t/w.n-100*prev.t/prev.n)+' к пред. неделе':'От общего числа в KPI','ov-green'],['Просрочено',num(w.l),summaryShare(w.l,w.n)+' потерь','red'],['В расчёте KPI',num(w.n),num(w.t)+' своевременно',''],['Всего заказов',num(w.n+w.x),num(w.x)+' вне расчёта','']];
 return '<div class="cards ov-kpis">'+items.map(([label,value,note,c])=>'<article class="card kpi"><div class="kt">'+label+'</div><div class="value '+c+'">'+value+'</div><div class="change">'+note+'</div></article>').join('')+'</div>';
}
function overviewPublished(w){
 return '<div class="ov-dashboard">'+overviewKpis(w)+'<div class="charts ov-charts">'+overviewDailyCard()+overviewBreakdown(w)+'</div>'+overviewAnnual()+(overviewAccess()?overviewRanking(w):detailCard('ТОП-10 проблемных городов назначения'))+overviewWeekTable()+'</div>';
}
