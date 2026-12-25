let $=s=>document.querySelector(s),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),num=n=>n==null?'—':n.toLocaleString('ru-RU'),dec=n=>n==null?'—':n.toFixed(1).replace('.',','),pct=n=>n==null?'—':dec(n)+'%',dt=d=>d?d.split('-').reverse().join('.'):'Без даты',short=d=>dt(d).slice(0,5)
let colors=['#00ab5b','#337bfa','#875af6','#fa625b'],palette=['#ff7162','#ffb43e','#8764f8','#5298fc','#29c2aa','#91a2bc'],months='янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ')
const ico=(k,n=18)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[k]||''}</svg>`
const btn=(i,t,call,cls='')=>`<button class="${cls}" onclick="${call}" title="${t}">${i?ico(i):''}<span>${t}</span></button>`
const seg=(list,i,code)=>`<div class="seg">${list.map((x,j)=>`<button class="${i==j?'active':''}" onclick="${code.replace('@',j)}">${x}</button>`).join('')}</div>`
const opts=(a,v)=>a.map(k=>`<option ${v==k?'selected':''}>${esc(k)}</option>`).join('')
let tick
function toast(t){clearTimeout(tick);$('#toast').textContent=t;$('#toast').classList.add('on');tick=setTimeout(()=>$('#toast').classList.remove('on'),4200)}
const modal=$('#modal'),closeBox=()=>modal.close()
function box(title,body){modal.innerHTML=`<div class="boxTitle"><h2>${esc(title)}</h2><button class="plain" aria-label="Закрыть" onclick="closeBox()">${ico('X',22)}</button></div><div class="boxBody">${body}</div>`;modal.showModal();modal.scrollTop=0}
modal.onclick=e=>{if(!busy&&e.target===modal&&e.clientX<modal.getBoundingClientRect().left)closeBox()}
const rangeName=(a,b)=>a&&b?(a==b?dt(a):Number(a.slice(8))+(a.slice(0,7)==b.slice(0,7)?'':' '+months[+a.slice(5,7)-1]+(a.slice(0,4)!=b.slice(0,4)?' '+a.slice(0,4):''))+' — '+Number(b.slice(8))+' '+months[+b.slice(5,7)-1]+' '+b.slice(0,4)):'Все даты'
const dot=c=>`<i class="dot" style="background:${c}"></i>`
const empty=t=>`<div class="empty">${ico('Inbox',28)}${t||'Нет данных для выбранных условий'}</div>`
function demoRows(){
let seed=17,rand=()=>((seed=seed*16807%2147483647)/2147483647),rows=[]
let cities=['Москва','Екатеринбург','Новосибирск','Санкт-Петербург','Омск','Казань','Сургут','Челябинск','Пермь','Красноярск','Томск','Курган','Ишим','Самара','Уфа','Сочи','Владивосток']
let tr=[[94.2,95.8,94.6,96.9,95.5,93.1,94.2,96.8,95.3,96,98,96.6,95.9,97.5],[91.3,93,91.8,94.5,92.9,90.1,91.6,93.8,92.2,94.7,94,92.1,93.9,95.3]]
for(let day=-80;day<=0;day++)for(let f=0;f<2;f++){
let d=add('2026-12-20',day),n=Math.floor((day<-27?170:720)+rand()*185),p=day>=-13?tr[f][day+13]:91.2+rand()*4-f*2,late=Math.round(n*(100-p)/100)
for(let j=0;j<n;j++){
let idx=Math.floor(Math.pow(rand(),1.6)*cities.length),city=cities[idx],s=j<late?2:1,roll=rand(),fi=roll<.378?0:roll<.643?1:roll<.829?2:roll<.937?3:4
let why=['Опоздание прибытия транспорта','Доставка до двери после срока',rand()>.5?'Поздняя подготовка':'Остаток после подготовки в срок','Превышено время до отгрузки','Недостаточно данных об этапе'][fi]
rows.push({id:String(12000000000+rows.length*7),d,flow:flows[f],a:f?'Тюмень':city,b:f?city:'Тюмень',unit:'TYUM'+[40,14,32,8,7,44,55,26][Math.floor(rand()*8)],s,raw:s==1?'Своевременный':'Просроченный',factor:s==2?factors[fi]:'',why:s==2?why:'',fact:d,plan:s==2?add(d,-1):d,src:'Демо-данные'})
}}return rows}
function path(points){let d='';points.forEach((p,i)=>{if(!p)return
let a=points[i-1];if(!a)d+='M'+p;else{let x=(p[0]-a[0])*.39;d+=' C'+(a[0]+x)+','+a[1]+' '+(p[0]-x)+','+p[1]+' '+p}});return d}
function spark(arr,c,i){let v=arr.filter(x=>x!=null);if(v.length<2)return ''
let min=Math.min(...v),max=Math.max(...v),p=v.map((x,j)=>[j*100/(v.length-1),39-(x-min)*32/(max-min||1)])
return `<svg class="spark" viewBox="-1 0 102 49"><defs><linearGradient id="sp${i}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".24"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${path(p)} V49H0Z" fill="url(#sp${i})"/><path d="${path(p)}" stroke="${c}" stroke-width="2.15" fill="none"/></svg>`}
function delta(n,pp=true,reverse=false){if(n==null)return '—';let good=reverse?n<=0:n>=0;return `<b class="delta ${good?'good':'bad'}">${ico(n>0?'TrendingUp':n<0?'TrendingDown':'Minus',15)}${n>0?'+':''}${pp?dec(n)+' п.п.':num(n)}</b>`}
function cards(v,prev){let gr=group(v,r=>r.d).sort((a,b)=>a.key.localeCompare(b.key))
return '<div class="cards">'+['Общая своевременность','Входящая','Исходящая','Просрочено'].map((t,i)=>{
let c=colors[i],filter=arr=>i==1||i==2?arr.filter(r=>r.flow==flows[i-1]):arr,val=arr=>i==3?(arr.length?stats(arr).l:null):stats(arr).k,x=val(filter(v)),y=val(filter(prev))
return `<article class="card kpi" style="--tone:${c}"><div class="kt"><i>${ico(['Timer','ArrowDownLeft','ArrowUpRight','Clock3'][i],21)}</i>${t}</div><div class="value">${i==3?num(x):pct(x)}</div>${spark(gr.map(g=>val(filter(g.v))),c,i)}<div class="change">${x!=null&&y!=null?delta(x-y,i!=3,i==3)+' к пред. периоду':'Нет данных для сравнения'}</div></article>`
}).join('')+'</div>'}
let chartData=[]
function timeline(v){let h=`<section class="card timeline"><div class="sect"><h2>Динамика своевременности</h2>${seg(['Дни','Недели','Месяцы'],unit,'unit=@;render()')}</div>`
let g=group(v.filter(r=>r.d&&r.s),r=>period(r.d,unit)).sort((a,b)=>a.key.localeCompare(b.key))
let lines=[...new Set(v.filter(x=>x.s).map(r=>r.flow))].sort(),goal=+cfg.goal
chartData=g.map(x=>({date:x.key,k:lines.map(f=>stats(x.v.filter(r=>r.flow==f)).k),lines}))
let color=f=>colors[flows.indexOf(f)+1]
h+=`<div class="legend">${lines.map(f=>dot(color(f))+f).join('')}<i class="dash"></i>Цель ${goal}%</div>`
if(!g.length)return h+empty('Нет дат для графика')+'</section>'
let w=Math.max(275,Math.min(innerWidth*.52,770)),height=216,pad=43,r=w-20,all=chartData.flatMap(o=>o.k).filter(k=>k!=null)
let lo=Math.min(goal,...all),step=lo>=88?2:lo>=75?5:lo>=50?10:20,low=Math.max(0,Math.floor((lo-.8)/step)*step),high=Math.min(100,Math.max(low+4*step,Math.ceil((Math.max(goal,...all)+.8)/step)*step))
let y=p=>12+172*(high-p)/(high-low),x=i=>pad+(r-pad)*(g.length==1?.5:i/(g.length-1)),s=''
for(let j=low;j<=high;j+=step)s+=`<text x="0" y="${y(j)+4}">${j}%</text><path d="M${pad} ${y(j)}H${r}" stroke="#dfe4ec" stroke-dasharray="3 4"/>`
s+=`<path d="M${pad} ${y(goal)}H${r}" stroke="${colors[0]}" stroke-dasharray="6 5" stroke-width="1.5"/>`
lines.forEach((l,i)=>{let c=color(l),p=chartData.map((o,j)=>o.k[i]==null?null:[x(j),y(o.k[i])])
if(p.every(Boolean))s+=`<defs><linearGradient id="line${i}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".11"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${path(p)} V184H${x(0)}Z" fill="url(#line${i})"/>`
s+=`<path d="${path(p)}" stroke="${c}" stroke-width="2.7" fill="none"/>`
if(g.length<40)for(let q of p)if(q)s+=`<circle cx="${q[0]}" cy="${q[1]}" r="3.6" stroke="${c}" stroke-width="2.2" fill="white"/>`})
g.forEach((o,j)=>{if(j%Math.ceil(g.length/Math.floor((w-45)/43))==0)s+=`<text x="${x(j)}" y="211" text-anchor="middle">${unit==2?months[+o.key.slice(5,7)-1]:unit==1?'Н'+wk(o.key):short(o.key)}</text>`
let a=(r-pad)/Math.max(1,g.length-1)
s+=`<rect x="${x(j)-a/2}" width="${a}" height="202" fill="transparent" onpointerenter="tip(${j},${x(j)/w})" onclick="tip(${j},${x(j)/w})"/>`})
return h+`<div class="plot" onpointerleave="$('#tip').hidden=true"><svg viewBox="0 0 ${w} ${height}" preserveAspectRatio="none">${s}</svg><div id="tip" hidden></div></div></section>`}
function tip(j,x){let t=$('#tip'),o=chartData[j];t.hidden=false;t.innerHTML='<b>'+dt(o.date)+'</b>'+o.lines.map((l,i)=>'<div>'+l+' '+pct(o.k[i])+'</div>').join('');t.style.left='clamp(0px, '+(100*x)+'% - 65px, 100% - 165px)'}
let parts=[]
function donut(v){let late=v.filter(x=>x.s==2),n=late.length,g=group(late,x=>x.factor),a=0
parts=g;if(g.length>6)parts=g.slice(0,5).concat({key:'Остальные',l:g.slice(5).reduce((s,z)=>s+z.l,0),v:g.slice(5).flatMap(z=>z.v)})
let s=parts.map((o,i)=>{let len=o.l*100/n,gap=parts.length==1?0:Math.min(.55,len*.2),path=`<circle cx="60" cy="60" r="49" pathLength="100" fill="none" stroke="${palette[i]}" stroke-width="17" stroke-dasharray="${len-gap} 100" stroke-dashoffset="${-a}" onclick="drill(parts[${i}])"><title>${esc(o.key)} · ${num(o.l)}</title></circle>`;a+=len;return path}).join('')
return `<section class="card reasons"><div class="sect"><h2>Причины просрочек</h2><button class="plain" aria-label="Методика" onclick="help()">${ico('Info')}</button></div>${n?`<div class="ringarea"><div class="ring"><svg viewBox="0 0 120 120">${s}</svg><div><strong>${num(n)}</strong>просрочек</div></div><div class="key">${parts.map((o,i)=>`<button onclick="drill(parts[${i}])">${dot(palette[i])}<span>${esc(o.key)}</span><b>${pct(100*o.l/n)}</b></button>`).join('')}</div></div><button class="more" onclick="factorView()">Факторный анализ</button>`:empty('Нет просроченных накладных')}</section>`}
