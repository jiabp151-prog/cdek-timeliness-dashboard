(() => {
  'use strict';
  const form=document.querySelector('#unlock-form'), password=document.querySelector('#site-password');
  const status=document.querySelector('#gate-status'), button=document.querySelector('#unlock-button');
  const gate=document.querySelector('#gate'), shell=document.querySelector('#app-shell');
  let sessionKey=null, unlocked=false, pending=null;
  window.detailUnlocked=()=>unlocked;
  function closeGate(){gate.hidden=true;shell.inert=false;pending=null;password.value='';status.textContent='';}
  window.openDetail=(action)=>{if(unlocked){if(typeof action==='function')action();return;}pending=action;gate.hidden=false;shell.inert=true;status.textContent='';password.focus();};
  document.querySelector('#cancel-button').addEventListener('click',()=>{if(!button.disabled)closeGate()});
  gate.addEventListener('keydown',e=>{if(e.key==='Escape'&&!button.disabled)closeGate()});
  async function get(name){
    const res=await fetch(name+'?v=filters20261229',{cache:'no-store',credentials:'omit'});
    if(!res.ok) throw new Error('Файл недоступен');
    return res;
  }
  async function derive(pass){
    const cfg=await (await get('vault.json')).json();
    if(cfg.version!==1||cfg.iterations<600000)throw new Error('Неподдерживаемая версия защиты');
    const salt=Uint8Array.from(atob(cfg.salt),c=>c.charCodeAt(0));
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:cfg.iterations},material,{name:'AES-GCM',length:256},false,['decrypt']);
  }
  async function decrypt(name,key){
    const bytes=new Uint8Array(await (await get(name+'.enc')).arrayBuffer());
    if(bytes.length<28)throw new Error('Повреждённый файл');
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:new TextEncoder().encode(name),tagLength:128},key,bytes.slice(12));
    const decoded=await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    return JSON.parse(decoded);
  }
  window.secureReadJson=async function(name){
    if(!unlocked||!sessionKey||!/^orders-\d{1,2}\.json$/.test(name))throw new Error('Требуется пароль');
    return decrypt(name,sessionKey);
  };
  function load(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.async=false;s.onload=ok;s.onerror=()=>no(new Error('Ошибка загрузки приложения'));document.head.append(s)})}
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(button.disabled||unlocked)return;
    const pass=password.value;password.value='';button.disabled=true;status.textContent='Проверяю пароль…';
    try{
      if(!window.isSecureContext||!crypto.subtle)throw new Error('Нужен современный браузер и HTTPS');
      const key=await derive(pass);
      const summary=await decrypt('summary.json',key);
      if(!Array.isArray(summary)||!summary.length)throw new Error('Повреждённый отчёт');
      sessionKey=key;window.publishedWeeks=summary;unlocked=true;
    }catch(err){
      status.textContent=err.name==='OperationError'?'Неверный пароль. Попробуйте ещё раз.':'Не удалось открыть данные. Проверьте соединение и попробуйте снова.';
      button.disabled=false;password.focus();return;
    }
    const action=pending;
    closeGate();button.disabled=false;
    document.querySelector('#lock-button').textContent='Закрыть детализацию';
    if(typeof render==='function')render();
    if(typeof action==='function')action();
  });
  document.querySelector('#lock-button').addEventListener('click',()=>{if(unlocked){sessionKey=null;unlocked=false;location.reload()}else window.openDetail()});
  addEventListener('pagehide',()=>{sessionKey=null;unlocked=false});
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
