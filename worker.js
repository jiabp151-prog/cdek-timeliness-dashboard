importScripts('core.js','xlsx.full.min.js','jszip.min.js','style.js','export.js')
const ids=['Номер заказа','Номер накладной','Накладная','№ накладной','Заказ','ID','Номер отправления','Номер'],statuses=['Св-ть общая','Своевременность общая','Общая своевременность','Итоговый статус','Статус','Своевременность'],codes=['Код причины','Код отклонения','Код'],why=['Причина','Причина отклонения','Причина просрочки','Комментарий'],units=['Подразделение','Офис','Склад']
async function each(file,rule,fn){
let arr=new Uint8Array(await file.arrayBuffer()),csv=/\.(csv|txt)$/i.test(file.name)
if(csv){let t=new TextDecoder().decode(arr);if(t.includes('�'))t=new TextDecoder('windows-1251').decode(arr);arr=t}
let wb=XLSX.read(arr,{type:csv?'string':'array',raw:true,dense:true,cellFormula:false,cellHTML:false,cellText:false})
let count=0
let isRef=name=>/^(справочник|правила|справка)$/i.test(name.trim()),embedded=wb.SheetNames.some(isRef)
for(let name of [...wb.SheetNames].sort((a,b)=>isRef(b)-isRef(a))){
if(rule&&embedded&&!isRef(name))continue
let lookup=rule||isRef(name)
let sheet=wb.Sheets[name];if(!sheet['!ref'])continue
let rows=XLSX.utils.sheet_to_json(sheet,{header:1,blankrows:false}),i=rows.slice(0,40).findIndex(r=>r.some(h=>(lookup?[...ids,...codes]:ids).some(l=>norm(l)==norm(h))))
if(i<0)continue
let ix=new Map(rows[i].map((h,i)=>[norm(h),i]).filter(Boolean)),cache=new Map()
function pos(keys){let k=keys[0];if(cache.has(k))return cache.get(k);let p=keys.map(x=>ix.get(norm(x))).find(v=>v!=null);cache.set(k,p);return p}
let has=(...keys)=>pos(keys)!=null
let kind=lookup?'Справочник':has('Подготовлен в срок')?'476':has('Первичный приход до катоффа')?'114':has('ШК грузоместа')?'164':'124'
if(!rule&&kind=='124'&&!has(...statuses)&&!has('Дата','Время для расчета итогового статуса по св-ти','Факт','Дата доставки','Дата факта','Дата расчета','Дата статуса','Фактическая дата доставки'))continue
let skipped=0,used=0
for(let row of rows.slice(i+1)){let get=(...keys)=>str(row[pos(keys)]),id=get(...ids),code=get(...codes)
if(!id&&!(lookup&&code)){skipped++;continue}
fn({kind,id,code,get});count++;used++}
logs.push({name:file.name+' · '+name,kind,used,skipped})}
if(!count)throw Error(file.name+' — проверьте заголовки и формат. Нужен номер заказа и дата или статус. В справочнике допустим код причины.')}
async function doc(file){
let z=await JSZip.loadAsync(await file.arrayBuffer()),t=(await z.file('word/document.xml').async('string')).replace(/<\/w:p>/g,'\n').replace(/<[^>]*>/g,'').replace(/ /g,' '),n=norm(t)
if(n.includes('своевременности')&&n.includes('озд')&&n.includes('якор'))return {kind:'Доставка',name:file.name,exclude:['Авиакарго','Забор груза','Возврат'].filter(x=>n.includes(norm(x)))}
if(n.includes('грузомест')&&n.includes('обработк')&&n.includes('отгрузк'))return {kind:'Обработка',name:file.name,five:(t.match(/(?:MSK367|MSK342|NSK97|SPB119)/gi)||[]).filter((x,i,a)=>a.indexOf(x)==i),hours:Number(t.match(/не менее (\d+) час/)?.[1]||3)}
throw Error(file.name+' — не удалось определить справку СДЭК. Поддерживаются две справки по доставке и обработке или табличный справочник.')}
let logs=[]
async function run({files,refs,config,saved}){
logs=[];let rules=refs.length?{docs:[],lookups:[]}:saved||{docs:[],lookups:[]}
function ruleRow({get:g,id,code}){return [id?'i'+id:'c'+norm(code),{raw:g(...statuses),why:g(...why),unit:g(...units),factor:g('Этап','Фактор')}]}
for(let f of refs)if(/\.docx$/i.test(f.name))rules.docs.push(await doc(f));else await each(f,true,r=>rules.lookups.push(ruleRow(r)))
let map=new Map;for(let [k,v] of rules.lookups){if(map.has(k)&&JSON.stringify(map.get(k))!=JSON.stringify(v))throw Error('Разные правила для ключа '+k.slice(1));map.set(k,v)}
let rows=[],pvz=new Map,pfo=new Map,move=new Map,delivery=rules.docs.find(x=>x.kind=='Доставка'),work=rules.docs.find(x=>x.kind=='Обработка'),matched=0
function push(m,k,v){if(!m.has(k))m.set(k,[]);m.get(k).push(v)}
for(let f of files){postMessage({msg:'Читаю '+f.name});await each(f,false,({kind,id,code,get:g})=>{
if(kind=='Справочник'){let [k,v]=ruleRow({get:g,id,code});if(!map.has(k)){map.set(k,v);rules.lookups.push([k,v])}else if(JSON.stringify(map.get(k))!=JSON.stringify(v))throw Error('Разные правила для ключа '+k.slice(1));return}
if(kind=='114'){let t=g('Первичный приход до катоффа'),days=g('От перв. прихода до отгрузки, дн')
if(/ПВЗ/i.test(g('Тип офиса-отправителя'))&&((t=='Да'&&+days>=1)||(t=='Нет'&&+days>=2)))pvz.set(id,days+' дн. до отгрузки, приход '+(t=='Да'?'до':'после')+' катоффа. Сверьте график вывоза.')
return}
if(kind=='476'){let o=office(g('Текущий офис'))
push(pfo,id,{o,prev:office(g('Предыдущий офис')),next:office(g('Следующий офис')),time:g('Время первой операции'),p:g('Подготовлен в срок'),s:g('Отгружено в срок'),doc:g('Номер входящего документа отправки'),out:g('Номер документа фактической отгрузки'),plan:g('Планируемое время прибытия входящей отправки'),fact:g('Фактическое время прибытия входящей отправки'),delay:g('От план. до факт. прибытия входящего транспорта, ч'),gm:g('Штрихкод ГМ'),norm:work?(work.five.includes(o)?5:work.hours):null});return}
if(kind=='164'){push(move,id,[g('ШК грузоместа'),g('Время встречи в первом ПФО, местное'),g('Время прихода в первом ПФО, местное'),g('Время консолидации в первом ПФО, местное'),g('Время отправки из первого ПФО, местное'),g('Время прихода в ОЗД, местное')]);return}
let a=office(g('Город-отправитель','Город отправителя','Откуда','Город отправления')||g('Город-отправитель (по заказу)'))||'—',b=office(g('Город ОЗД')||g('Город-получатель','Город получателя','Куда','Город назначения','Город-получатель (по заказу)'))||'—'
let direct=norm(g('Поток','Тип потока','Тип направления','Тип своевременности','Тип','Направление')),flow=config.flow||(/вход/.test(direct)?flows[0]:/исход/.test(direct)?flows[1]:norm(a)==norm(config.city)?flows[1]:norm(b)==norm(config.city)?flows[0]:/вход/i.test(f.name)?flows[0]:'Не указан')
let out=flow==flows[1],unit=office(g('Офис-отправитель')),end=office(g('ОЗД')),m=map.get('i'+id)||map.get('c'+norm(code))
if(m)matched++
let raw=g(...statuses)||m?.raw||'',s=status(raw),plan=g('Дата доставки по услуге','План','Плановая дата доставки','Плановая дата'),fact=g('Время для расчета итогового статуса по св-ти','Факт','Фактическая дата доставки','Дата факта','Дата доставки'),d=parseDay(fact||g('Дата','Дата расчета','Дата статуса','Дата отчета')),why0=m?.why||g(...why),service=g('Сервис-режим','Сервис','Тариф'),ex=delivery?.exclude.find(x=>norm(service.split(',')[0])==norm(x))
if(!raw&&ex)raw='Исключён тариф '+ex
if(!raw&&parseDay(plan)&&parseDay(fact)&&config.byDates){s=parseDay(fact)>parseDay(plan)?2:1;raw='По датам'}
rows.push({id,d,a,b,unit:m?.unit||g(...units)||(out?unit:end)||'—',flow,s,raw,plan,fact,service,why:s?why0:g('Причина некорректности')||why0||(ex?'Исключён тариф '+ex:raw||'Нет статуса'),anchor:g('Св-ть до якоря'),tr:g('Св-ть по встрече транспорта'),last:['двери','ПВЗ','постамата'].map(x=>g('Св-ть до '+x)),src:f.name,factor:s==2?m?.factor||g('Этап','Фактор'):'',match:!!m,code,first:office(g('Первый ПФО')),end})
})}
if(!rows.length)throw Error('Добавьте основную детализацию доставки (124) вместе с дополнительными файлами.')
let list=dedup(rows)
for(let r of list){if(r.s!=2)continue
let {id,anchor,tr}=r,ev=r.ev=(pfo.get(id)||[]).sort((a,b)=>(Date.parse(a.time)||0)-(Date.parse(b.time)||0));r.move=move.get(id)||[]
let own=e=>!!e.o&&e.o==(config.office||r.first),prep=ev.find(e=>own(e)&&e.p==='0'),rest=ev.find(e=>own(e)&&e.p==='1'&&e.s==='0'),aa=status(anchor),tt=status(tr)
function set(i,w){r.factor=factors[i];r.why=r.why||w}
if(r.factor){r.why=r.why||'Этап указан в данных';continue}
if(r.flow!=flows[1]){r.factor=r.why||factors[4];r.why=r.why||'Нет причины в источнике';continue}
if(pvz.has(id))set(3,'Кандидат на задержку вывоза. '+pvz.get(id))
else if(prep||rest){let e=prep||rest;r.flight=e.out;set(2,(prep?'Поздняя подготовка':'Остаток после подготовки в срок')+' · '+e.o)}
else if(logs.some(l=>l.kind=='476')&&!ev.length)set(4,'Нет записи в выгрузке ПФО')
else if(aa==2||!aa&&tt==2){
let e=ev.find(e=>!own(e)&&(e.p==='0'||e.p==='1'&&e.s==='0'||+e.delay>=3&&e.plan&&e.fact))
if(e){let late=+e.delay>=3&&e.plan&&e.fact;r.flight=late?e.doc:e.out;set(0,(late?'Опоздание прибытия ≥ 3 ч (признак) · '+e.prev+' → ':e.p==='0'?'Поздняя подготовка · ':'Остаток · ')+e.o)}
else set(0,tt==1?'Встреча в срок, якорь просрочен. Причина не установлена':'Причина не установлена')}
else if(aa==1||!aa&&tt==1){let i=r.last.findIndex(x=>status(x)==2)
set(1,i>=0?['Дверь','ПВЗ','Постамат'][i]:/дверь$/i.test(r.service)?'Дверь':/постамат$/i.test(r.service)?'Постамат':/склад$/i.test(r.service)?'ПВЗ':'Канал не указан')}
else set(4,'Этап не установлен')
if(!pfo.size||!logs.some(x=>x.kind=='114'))r.prelim=true
}
return {rows:list,logs,rules,matched}}
onmessage=async({data})=>{try{if(data.export){let buf=await excel(data);postMessage({buf},[buf])}else postMessage(await run(data))}catch(e){postMessage({error:e.message||String(e)})}}
