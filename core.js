const factors=['До якоря','Последняя миля','Обработка на ПФО','Вывоз с ПВЗ','Не определено'], flows=['Входящая','Исходящая']
const dateStr=d=>new Date(d).toISOString().slice(0,10), add=(d,n)=>dateStr(Date.parse(d)+86400000*n), monday=d=>add(d,-((new Date(d).getUTCDay()+6)%7)),wk=d=>{let m=monday(d),y=add(m,3).slice(0,4);return 1+Math.round((Date.parse(m)-Date.parse(monday(y+'-01-04')))/604800000)}
const period=(d,u)=>!d?'Без даты':u==1?monday(d):u==2?d.slice(0,7)+'-01':d
const route=r=>r.a+' → '+r.b
function group(rows,key){let m=new Map;for(let r of rows){let k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m].map(([key,v])=>({key,v,...stats(v)})).sort((a,b)=>b.l-a.l||b.n-a.n||String(a.key).localeCompare(String(b.key),'ru'))}
function stats(v){let l=0,t=0;for(let r of v){if(r.s==1)t++;if(r.s==2)l++}let n=t+l;return {n,l,t,x:v.length-n,k:n?t*100/n:null}}
function limits(v){let a='',b='';for(let r of v)if(r.d){if(!a||r.d<a)a=r.d;if(r.d>b)b=r.d}return [a,b]}
const norm=x=>String(x??'').trim().toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]/g,'')
const str=x=>x==null||/^(nan|nat|null)$/i.test(String(x).trim())?'':String(x).trim()
const office=x=>str(x).split(',')[0].trim()
function status(x){let n=norm(x);return /^(своевременн(ая|ый|о|ые)|всрок|вовремя|да|1|онтайм|ontime)$/.test(n)?1:/^(просроч(ен|ка|ено|ена|ены|енный|енная|енные)|опоздание|невсрок|несвоевременно|нет|0|late)$/.test(n)?2:0}
function parseDay(x){let s=str(x),m;if(!s)return '';if(/^\d{5}(\.\d+)?$/.test(s))return dateStr((Math.floor(+s)-25569)*86400000)
if(m=s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/))s=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')
s=s.slice(0,10);return /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&dateStr(s)==s?s:''}
function dedup(rows){let m=new Map;for(let r of rows){let o=m.get(r.id);if(!o)m.set(r.id,r);else{if(o.s!==r.s||o.conflict){o.s=0;o.conflict=true;o.factor='';o.why='Конфликт итоговых статусов';o.raw='Конфликт'}o.dups=(o.dups||0)+1+(r.dups||0)}}return [...m.values()]}

