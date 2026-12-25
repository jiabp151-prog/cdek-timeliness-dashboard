const xml=x=>String(x).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function summary(v,city,end){
const {t,n,l}=stats(v),late=v.filter(r=>r.s==2),[an,last,pfo,pvz]=factors.map(f=>late.filter(r=>r.factor==f)),unk=late.filter(r=>!factors.slice(0,4).includes(r.factor)),cities=group(an,r=>r.b),rest=cities.slice(10).reduce((s,c)=>s+c.l,0),rc=Math.max(cities.length-10,0)
let a={...tpl.labels},c={1:Date.parse(end||limits(v)[1]||dateStr(Date.now()))/86400000+25569,2:n?t/n:'Нет данных',4:n,5:t,6:pfo.length+pvz.length,7:pvz.length,8:pfo.length,9:an.length,20:rest,21:last.length,22:unk.length,24:l,25:n?l/n:''},f={2:'IF(C4=0,"Нет данных",C5/C4)',6:'SUM(C7:C8)',20:'C9-SUM(C10:C19)',24:'C4-C5',25:'IF(C4=0,"",C24/C4)'}
let breakdown=(v,fn)=>group(v,fn).map(x=>x.l+' — '+x.key).join('\n')
let d={6:'ПВЗ и ПФО своей территории',7:breakdown(pvz,r=>r.unit)+'\nСверить график вывоза',8:breakdown(pfo,r=>r.why),9:'После выделения своей территории'+(late.some(r=>r.prelim)?'. Предварительный разбор':''),20:rc+' городов',21:breakdown(last,r=>r.why),22:breakdown(unk,r=>r.why),40:rest+' заказов, '+rc+' городов'}
for(let i=0;i<10;i++){let x=cities[i];c[i+10]=x?.l||0;if(!x)continue;a[i+10]=a[i+30]=x.key;d[i+30]=city+' — '+x.l+'\n'+breakdown(x.v,r=>r.why+(r.flight?' · '+r.flight:''))}
for(let i=26;i<=42;i++){c[i]=n?c[i-20]/n:'';f[i]='IF(C4=0,"",C'+(i-20)+'/C4)'}
let z='<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"/></sheetViews>'+tpl.cols+'<sheetData>'
for(let i=1;i<=42;i++){
let h=Math.min(409,Math.max(tpl.h[i]||16,d[i]?d[i].split('\n').reduce((s,t)=>s+Math.max(1,Math.ceil(t.length/38)),0)*16+7:0))
z+='<row r="'+i+'" ht="'+h+'" customHeight="1">'
for(let j of 'ABCDE'){let key=j+i,val=({A:a,C:c,D:d})[j]?.[i],fm=j=='C'&&f[i]
z+='<c r="'+key+'" s="'+tpl.fmt[key]+'"'+(fm?' t="'+(typeof val=='string'?'str':'n')+'"><f>'+xml(fm)+'</f><v>'+xml(val)+'</v></c>':val==null?'/>' :typeof val=='number'?'><v>'+val+'</v></c>':' t="inlineStr"><is><t>'+xml(val)+'</t></is></c>')}
z+='</row>'}
return z+'</sheetData><mergeCells count="'+tpl.merge.length+'">'+tpl.merge.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells></worksheet>'}
async function excel({rows,city,end,comparison,template,demo}){
let wb=XLSX.utils.book_new()
function tab(name,arr,width){let ws=XLSX.utils.aoa_to_sheet(arr);ws['!cols']=arr[0].map((x,i)=>({wch:width?.[i]||Math.max(18,String(x).length+4)}));if(arr.length>1)ws['!autofilter']={ref:ws['!ref']};XLSX.utils.book_append_sheet(wb,ws,name)}
if(template){
tab('Накладные',[['Номер заказа','Дата','Поток','Город-отправитель','Город ОЗД','Подразделение','Св-ть общая','Код причины'],['000001','2026-12-18','Входящая','Москва','Тюмень','TYUM40','Просроченный','П1'],['000002','2026-12-19','Исходящая','Тюмень','Омск','TYUM14','Своевременный','']])
tab('Справочник',[['Код причины','Этап','Причина'],['П1','Последняя миля','Доставка до двери после срока']],[18,30,56])
return XLSX.write(wb,{type:'array',bookType:'xlsx'})}
let out=rows.filter(r=>r.flow==flows[1]),fmt=x=>x==null?'—':x.toFixed(2).replace('.',',')+'%',s=stats(rows)
if(out.length)tab('Исходящая по этапам',[['']])
let head=['В расчёте','В срок','Просрочено','Исключено','Своевременность'],vals=z=>[z.n,z.t,z.l,z.x,fmt(z.k)]
tab(demo?'Сводка ДЕМО':'Сводка',[['Поток',...head],['Все потоки',...vals(s)],...group(rows,r=>r.flow).map(g=>[g.key,...vals(g)])],[28])
for(let [label,fn] of [['Направления',route],['Подразделения',r=>r.unit],['Дни',r=>r.d],['Недели с понедельника',r=>period(r.d,1)],['Месяцы',r=>r.d.slice(0,7)]]){
let groups=group(rows,fn);if(label!='Направления'&&label!='Подразделения')groups.sort((a,b)=>a.key.localeCompare(b.key))
tab(label,[[label,...head],...groups.map(g=>[g.key,...vals(g)])],[55])}
let fac=[['Поток','Фактор','Причина или признак','Документ','Просрочено','Вклад в базу потока, п.п.']]
for(let g of group(rows,r=>r.flow))for(let b of group(g.v.filter(r=>r.s==2),r=>JSON.stringify([r.factor,r.why,r.flight])))fac.push([g.key,...JSON.parse(b.key),b.l,100*b.l/g.n])
tab('Факторы',fac,[20,35,76,25,18,30])
if(comparison)tab('Сравнение',comparison,[44,36,36,22])
tab('Накладные',[['Номер заказа','Период','Поток','Откуда','Куда','Подразделение','Статус','Фактор','Причина или признак','Документ','До якоря','Встреча','ДДУ','Расчётное событие','Сервис','Повторы','Источник','Разбор','Справочник'],...rows.map(r=>[r.id,r.d,r.flow,r.a,r.b,r.unit,r.raw,r.factor,r.why,r.flight,r.anchor,r.tr,r.plan,r.fact,r.service,r.dups||0,r.src,r.prelim?'Предварительный':'',r.match?'Есть совпадение':''])],[21,16,19,30,30,20,36,30,78,25,28,28,25,32,45,12,56])
let ev=rows.flatMap(r=>(r.ev||[]).map(e=>[r.id,e.gm,e.prev,e.o,e.next,e.doc,e.plan,e.fact,e.delay,e.time,e.p,e.s,e.out]))
if(ev.length)tab('Обработка',[['Заказ','Грузоместо','Из','Офис','В','Документ','Прибытие план','Прибытие факт','Отклонение, ч','Первая операция','Подготовлен в срок','Отгружено в срок','Отгрузка'],...ev],[20,25,15,15,15,24,32,32,18,32])
let mv=rows.flatMap(r=>(r.move||[]).map(e=>[r.id,...e]))
if(mv.length)tab('Движение',[['Заказ','Грузоместо','Встреча ПФО','Приход ПФО','Консолидация','Отправка ПФО','Приход в ОЗД'],...mv],[20,26,32,32,32,32,32])
let buf=XLSX.write(wb,{type:'array',bookType:'xlsx',compression:true})
if(!out.length)return buf
let z=await JSZip.loadAsync(buf);z.file('xl/styles.xml',tpl.styles);z.file('xl/worksheets/sheet1.xml',summary(out,city,end));return z.generateAsync({type:'arraybuffer',compression:'DEFLATE'})}
