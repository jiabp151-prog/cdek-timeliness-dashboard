importScripts('xlsx.full.min.js');
onmessage=({data:{weeks,orders=[]}})=>{try{
 const book=XLSX.utils.book_new();
 const stage=['ПВЗ','ПФО','До якоря','Последняя миля','Затруднительные'],anchor=['Опоздание транспорта','Поздняя подготовка','Остатки','Поздний якорь','Не установлена'];
 const add=(name,rows,widths)=>{const s=XLSX.utils.aoa_to_sheet(rows);s['!cols']=widths.map(w=>({wch:w}));XLSX.utils.book_append_sheet(book,s,name);return s};
 const summary=add('Сводка',[['Неделя','Период','В расчете','В срок','Просрочено','Вне KPI','Своевременность',...stage],...weeks.map(w=>[w.week,w.period,w.n,w.t,w.l,w.x,w.t/w.n,...w.stages])],[11,28,15,15,15,15,20,16,16,16,20,20]);
 weeks.forEach((w,i)=>summary['G'+(i+2)].z='0.00%');
 const s=add('Причины до якоря',[['Неделя','Группа','Просрочено','Вклад в KPI'],...weeks.flatMap(w=>anchor.map((a,i)=>[w.week,a,w.anchor[i],w.anchor[i]/w.n]))],[11,36,16,18]);for(let i=2;i<=1+weeks.length*anchor.length;i++)s['D'+i].z='0.00%';
 const city=add('Направления',[['Неделя','Город','Просрочено (все категории)','Вклад в KPI','Причины'],...weeks.flatMap(w=>w.cities.map(c=>[w.week,c.city,c.count,c.count/w.n,c.causes?c.causes.map(([k,n])=>n+' — '+k).join('; '):c.otherCities+' городов']))],[11,25,24,18,80]);for(let i=2;i<=1+weeks.reduce((a,w)=>a+w.cities.length,0);i++)city['D'+i].z='0.00%';
 if(orders.length)add('Накладные',[['Номер заказа','Неделя','Дата статуса','Отправитель','Город ОЗД','Офис','Статус','Фактор','Причина','Документ','Узкое место','Далее','План','Факт','Отклонение, ч','Доказательство'],...orders.map(r=>[r.id,r.week,r.d,r.a,r.b,r.unit,r.raw,r.factor||'',r.why||'',r.flight||'',r.factorEvidence?.office||'',r.factorEvidence?.next||'',r.factorEvidence?.plan||'',r.factorEvidence?.fact||'',r.factorEvidence?.delay||'',r.factorEvidence?.evidence||''])],[20,12,16,20,20,15,20,25,48,25,20,20,22,22,16,70]);
 const buf=XLSX.write(book,{type:'array',bookType:'xlsx'});postMessage({buf},[buf]);
}catch(e){postMessage({error:e.message})}};
