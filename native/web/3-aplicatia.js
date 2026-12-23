// ═══════════════════════════════════════════════════════════════
// APLICAȚIA DE ANDROID, partea 2 (rulează după scriptul din index.html, înainte de „load”)
//
// Ce era limitat în browser trece pe telefon: pauza care sună cu ecranul stins, mementourile cu aplicația închisă,
// fișierul copiei automate, versiunea din Google Play. Funcțiile din index.html se îmbracă aici, nu se copiază:
// logica lor rămâne una singură. test-legaturi.js cere ca fiecare funcție îmbrăcată să existe încă.
// ═══════════════════════════════════════════════════════════════
(function(){
  'use strict';
  var N=window.FJ;if(!N)return;
  var T=I18N.T;
  document.documentElement.classList.add('nativ');

  // îmbracă o funcție din index.html: make primește varianta de acolo și întoarce ce se cheamă în locul ei
  function wrap(name,make){
    if(typeof window[name]!=='function'){console.error('Aplicația de Android: lipsește „'+name+'” din index.html');return;}
    window[name]=make(window[name]);
  }
  N.wrap=wrap;

  // ── PAUZA ── Ora de final o ține tot restTimerState; serviciul telefonului o urmează și cântă el melodia, și cu
  // aplicația pe ecran, ca finalul să fie mereu același. Dacă serviciul n-a pornit, sună pagina, ca în browser.
  var rest={on:false,mute:false};
  N.pauza=rest;
  function restNext(){
    try{
      var list=sessList(),ei=sessionKey===sessDayKey()?sessionExIdx:aziCurrentIdx(list);
      var nx=list[ei]?sessUpNext(list,ei):-1;
      if(nx<0)return list[ei]?T('Urmează finalul antrenamentului'):'';
      var n=exDoneCount(list[nx],nx)+1,all=effectiveSets(list[nx],nx);
      return T('Urmează:')+' '+T(list[nx].name)+', '+T('setul '+Math.min(n,all)+' din '+all);
    }catch(e){return '';}
  }
  function restSend(){
    if(!restTimerState.deadline)return;
    var cfg=getRestTimerCfg();
    rest.on=true;
    N.call('restStart',{
      deadline:restTimerState.deadline,total:Math.round(restTimerState.total*1000),sound:cfg.sound,melody:getMelodyId(),
      text:{title:T('Pauză'),next:restNext(),skip:T('Sunt gata'),doneTitle:T('Pauza s-a terminat'),chRun:T('Ceasul pauzei'),chDone:T('Pauza s-a terminat')}
    }).then(function(){restDiag('ceasul telefonului: pornit');},function(e){
      rest.on=false;restDiag('ceasul telefonului NU a pornit: '+(e&&e.message||e));
    });
  }
  wrap('startRestTimer',function(o){return function(a,b){
    o(a,b);
    if(!restTimerState.deadline)return;
    restSend();restAsk();
  };});
  wrap('restTimerAdjust',function(o){return function(d){o(d);restSend();};});
  wrap('stopRestTimer',function(o){return function(){
    var had=!!restTimerState.deadline;o();
    // după final, melodia se lasă să cânte: abia o pauză oprită de om oprește serviciul
    if(had&&rest.on){rest.on=false;N.call('restStop');}
  };});
  wrap('restTimerDone',function(o){return function(){
    rest.mute=rest.on;
    try{o();}finally{rest.mute=false;rest.on=false;}
  };});
  wrap('playBeep',function(o){return function(){if(!rest.mute)o();};});
  var buzz=navigator.vibrate&&navigator.vibrate.bind(navigator);
  if(buzz)navigator.vibrate=function(p){return rest.mute||buzz(p);};
  // trucurile de sunet ale browserului (melodia programată, pista de liniște care oprea muzica) nu mai au rost
  window.scheduleRestBeep=function(){return false;};
  window.startBgTrack=function(){};
  window.ensureAudio=function(){};

  // „+15 s” și „Sunt gata” din notificare, sau pauza schimbată cât pagina dormea
  function restFollow(r){
    if(r.d>0){
      if(!restTimerState.deadline||Math.abs(restTimerState.deadline-r.d)<200)return;
      restTimerState.deadline=r.d;restTimerState.total=r.t/1000;restRunSave();tickRestTimer();
    }else if(rest.on&&restTimerState.deadline&&restTimerState.deadline-Date.now()>1000){
      rest.on=false;
      if(sessionOpen)sessRestGo();else stopRestTimer();
    }
  }
  N.on('rest',restFollow);
  N.on('restEnd',function(){restDiag('ceasul telefonului: final');if(restTimerState.deadline)tickRestTimer();});
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&rest.on)restFollow(N.rest());});

  // Aplicația redeschisă în timpul pauzei: ora adevărată e a serviciului (poate ai apăsat „+15 s” cu ea închisă)
  (function(){
    var r=N.rest(),s=null;
    try{s=JSON.parse(localStorage.getItem(REST_RUN)||'null');}catch(e){}
    if(r.d>0&&s){s.d=r.d;s.t=r.t/1000;localStorage.setItem(REST_RUN,JSON.stringify(s));}
  })();

  // Voia pentru notificări se cere o singură dată, când are rost: la prima pauză. Fără ea melodia sună la fel.
  function restAsk(){
    if(Notification.permission!=='default'||N.get('nativ_pauza_intrebat'))return;
    N.set('nativ_pauza_intrebat','1');
    setTimeout(function(){
      appAsk({ttl:'Ceasul pauzei și pe ecranul blocat?',
        text:['Vezi cât mai e din pauză și ce urmează fără să deschizi telefonul. Pentru asta, Android te întreabă dacă aplicația are voie să trimită notificări.','Melodia de la sfârșit sună și fără.'],
        yes:'Da, întreabă-mă',no:'Nu acum',onYes:function(){Notification.requestPermission().then(function(p){if(p==='granted')restSend();});}});
    },900);
  }
  N.notifOff=function(){
    appAsk({ttl:'Notificările sunt oprite din telefon',text:['Android nu mai întreabă a doua oară. Le pornești din setările telefonului, la aplicația asta.'],
      yes:'Deschid setările telefonului',no:'Nu acum',onYes:function(){N.call('notifSettings');}});
  };

  // ── MEMENTOURILE ── Telefonul primește lista pe cinci săptămâni înainte, cu textul fiecărei zile, de câte ori se
  // schimbă ceva (setările lor, planul, jurnalul) și de fiecare dată când ieși din aplicație.
  var REM_DAYS=35;
  function p2(n){return String(n).padStart(2,'0');}
  function atLocal(d,time){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+'T'+time;}
  // ce spune notifBody() azi, pentru o zi care vine
  function bodyFor(d,off){
    if(!off)return T(notifBody());
    var sch=weekScheduleFor(planIso(mondayOf(d)))[(d.getDay()+6)%7],ex=exercises[sch.exDay];
    if(!isTrainingExDay(sch.exDay))return T('Azi e zi de recuperare. O plimbare ajunge.');
    var dur=String(ssDur(ex.duration,ssSetting()?ssMin(ssPairsOf(sch.exDay)):0)||'').replace('~','').trim();
    return T('Azi:')+' '+T(ex.label)+(/\d/.test(dur)?', '+T('cam '+dur):'')+'.'+(getProgramWeek(d)>=8?' '+T('Săptămâna ușoară.'):'');
  }
  function remItems(now){
    var a=[],c=getNotifCfg(),b=getBackupCfg(),d0=new Date(now);d0.setHours(0,0,0,0);
    var doneToday=getRowsForDate(today()).some(function(r){return r.type==='antrenament'||(r.type==='checklist'&&r.exercise==='antrenament'&&r.note==='DA');});
    var last=parseInt(localStorage.getItem('last_backup_ts')||'0',10),bkToday=last>=d0.getTime();
    for(var i=0;i<REM_DAYS;i++){
      var d=new Date(d0);d.setDate(d0.getDate()+i);
      if(c.enabled&&/^\d\d:\d\d$/.test(c.time)&&c.days.indexOf(d.getDay())>=0&&!(i===0&&doneToday)){
        var b0=bodyFor(d,i),tx=/^([^]+?)\.(?: ([^]+))?$/.exec(b0)||[b0,b0]; // prima propoziție = titlul: numele aplicației îl scrie oricum Android
        a.push({id:'antrenament',at:atLocal(d,c.time),title:tx[1],body:tx[2]||'',action:''});
      }
      var bk=b.freq==='daily'||(b.freq==='monthly'?d.getDate()===1:d.getDay()===0);
      if(b.enabled&&bk&&/^\d\d:\d\d$/.test(b.time)&&!(i===0&&bkToday)){
        a.push({id:'copie',at:atLocal(d,b.time),title:T('Copia de siguranță'),body:T('Atinge ca să salvezi tot ce ai notat.'),action:'backup'});
      }
    }
    return a;
  }
  N.mementouri=remItems;
  var remT=null,remLast='';
  function remSync(){
    clearTimeout(remT);remT=null;
    var items;try{items=remItems(Date.now());}catch(e){console.error('mementourile',e);return;}
    var s=JSON.stringify(items);if(s===remLast)return;
    remLast=s;
    N.call('setReminders',{items:items,channel:T('Mementouri')}).catch(function(e){remLast='';console.error('mementourile',e);});
  }
  function remSoon(){clearTimeout(remT);remT=setTimeout(remSync,500);}
  window.scheduleReminder=window.scheduleBackupReminder=remSoon;
  ['saveNotifCfg','saveBackupCfg','markBackupDone'].forEach(function(f){wrap(f,function(o){return function(c){o(c);remSoon();};});});
  document.addEventListener('visibilitychange',function(){if(document.hidden)remSync();});
  window.testNotif=function(){
    if(Notification.permission!=='granted'){showToast('Pornește întâi mementoul de antrenament.','var(--acc2)');return;}
    new Notification('Fitness Jurnal',{body:T('Notificarea de probă a ajuns. Așa arată mementoul de antrenament.')});
  };
  // atingerea mementoului de copie (cu aplicația deschisă sau închisă)
  function opened(a){if(a==='backup'&&!sessionOpen&&!document.querySelector('.onboarding.show')&&localStorage.getItem('onboarding_done'))setOpen('copie');}
  N.on('open',function(){opened(N.opened());});

  // ── COPIA AUTOMATĂ ── Fișierul ales stă într-o cheie a telefonului (un obiect din fereastra de fișiere nu se poate
  // pune în IndexedDB); restul (când scrie, ce întreabă, recitirea) e codul din index.html.
  var FKEY='nativ_fisier';
  window.acDb=function(mode,fn){
    var out=null;
    fn({
      get:function(){var s=N.get(FKEY);out=s?N.handle(JSON.parse(s)):null;},
      put:function(h){
        var old=N.get(FKEY);N.set(FKEY,JSON.stringify({uri:h.uri,name:h.name}));
        if(old&&JSON.parse(old).uri!==h.uri)N.call('forgetFile',{uri:JSON.parse(old).uri});
      },
      delete:function(){var s=N.get(FKEY);N.del(FKEY);if(s)N.call('forgetFile',{uri:JSON.parse(s).uri});}
    });
    return Promise.resolve(out);
  };
  wrap('acUI',function(o){return function(){
    o();
    var b=document.getElementById('acBox');if(!b)return;
    [].forEach.call(b.querySelectorAll('p'),function(p){
      p.textContent=p.textContent.replace(' Când browserul cere din nou voie, găsești butonul la finalul antrenamentului.','')
        .replace('Browserul cere din nou voie să scriu în fișier. O atingere, și merge mai departe.','Telefonul nu mă mai lasă să scriu în fișier. Alege-l din nou.');
    });
  };});
  // în browser voia se redă cu o atingere; aici se redă doar alegând fișierul din nou
  window.acAllow=function(){acOpen();};

  // ── VERSIUNEA ── vine din Google Play, nu din service worker
  window.appVerInfo=function(cb){cb(N.ver,0);};
  window.manualUpdateCheck=function(){N.call('openStore');};
  wrap('updateInfo',function(o){return function(){
    o();
    var v=document.getElementById('infoSw');if(v)v.innerHTML=appVerTxt(N.ver,0);
  };});

  // ── ASPECTUL ── culoarea temei în spatele paginii, ora și bateria închise sau deschise la culoare
  wrap('applyMode',function(o){return function(m){
    o(m);
    var bg=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    N.call('paintBars',{bg:bg,dark:document.documentElement.getAttribute('data-mode')==='dark'});
  };});

  // ── TEXTELE CARE DIFERĂ ──
  var st=document.createElement('style');
  st.textContent='html.nativ #restTimerBgRow,html.nativ #set-content [onclick*="restTimerBg"]{display:none!important}'+
    // întrebarea și mesajele despre fișier, peste ecranele de la prima pornire
    'html.nativ #askDlg{z-index:1510}html.nativ .toast{z-index:1511}';
  document.head.appendChild(st);
  function say(sel,txt){var el=document.querySelector(sel);if(el)el.textContent=txt;else console.error('Aplicația de Android: lipsește '+sel);}
  var np=document.createElement('p');np.className='rb-pnote';np.id='fjPauza';(document.getElementById('restTestBtn')||document.body).insertAdjacentElement('afterend',np);
  say('#setPauza>#fjPauza','Melodia sună și cu ecranul stins sau în altă aplicație, pe volumul media al telefonului. Muzica ta nu se oprește: se dă doar mai încet cât sună. Ceasul pauzei stă și pe ecranul blocat, dacă ai dat voie la notificări.');
  say('#keepScreenRow .notif-sub','cât ține antrenamentul');
  say('#setMemento>p.rb-pnote:last-child','Mementourile vin și cu aplicația închisă. Pot ajunge cu câteva minute mai târziu, ca telefonul să nu consume baterie.');
  say('#infoSwWait+p.rb-pnote','Versiunile noi vin din Google Play, ca la orice aplicație.');
  say('#infoSwBtn','Deschid pagina din Google Play');
  (function(){var r=document.getElementById('infoPwa');if(r)r.parentNode.hidden=true;})();

  // ── JURNALUL DIN BROWSER ── La prima pornire, pentru cine a folosit aplicația în browser: aduci copia și continui
  wrap('obRender',function(o){return function(){
    o();
    if(!obSt||obSt.step!==0||obSt.mode==='plan')return;
    var b=document.querySelector('#wizardContent .rb-primary');if(!b)return;
    b.insertAdjacentHTML('afterend','<button class="rb-textbtn" id="fjAduc" onclick="FJ.aduc()">Am deja jurnalul în browser</button>');
  };});
  N.aduc=function(){
    var c=document.getElementById('wizardContent');if(!c)return;
    c.innerHTML='<div class="ob-hd"><button class="rb-back" onclick="obRender()">'+RB_BACK+'Înapoi</button></div>'+
      '<p class="rb-say rb-say0 ob-q">Aduc jurnalul din browser</p>'+
      '<p class="rb-pnote">Alege fișierul în care aplicația din browser își face copia. Dacă e în Google Drive, apasă ☰ în fereastra care se deschide și alege contul tău.</p>'+
      '<button class="rb-primary c" style="margin-top:14px" onclick="FJ.aducFisier()">Aleg fișierul</button>'+
      '<p class="rb-pnote">Vin jurnalul, programul, setările și pozele. Aplicația din browser rămâne cum e.</p>'+
      '<p class="rb-pnote">Nu ai o copie? În aplicația din browser: Setări → Copie de siguranță → „O salvez pe telefon”.</p>';
  };
  N.aducFisier=function(){
    N.pick({keep:false}).then(function(f){return N.handle(f).getFile();}).then(function(f){return f.text();}).then(function(txt){
      var f=Analytics.copyRead(txt);
      if(f.kind!=='copie'){appAsk({ttl:'Nu e o copie a aplicației',text:['În fișierul ales nu e un jurnal. Alege altul: de obicei se numește „fitness-jurnal” sau „fitness-data”.']});return;}
      var o=f.obj,photos=sanitizePhotos(o.photos),set=(o.settings&&typeof o.settings==='object')?o.settings:null;
      delete o.photos;delete o.settings;o.rows=sanitizeRows(o.rows);if(!o.version)o.version=1;
      importApply(o,set,photos);
    }).catch(function(e){
      if(e.name==='AbortError')return;
      console.error(e);showToast('Nu am putut citi fișierul. Încearcă încă o dată.','var(--amber)');
    });
  };

  // ── PORNIREA ── (după „load”-ul din index.html)
  window.addEventListener('load',function(){
    _runVer=N.ver;safeRun(verSeenCheck);
    safeRun(remSync);
    if(restTimerState.deadline)restSend();
    safeRun(function(){opened(N.opened());});
    // mementourile aduse cu jurnalul din browser: pe telefonul ăsta încă n-au voie
    if((getNotifCfg().enabled||getBackupCfg().enabled)&&Notification.permission==='default'&&!N.get('nativ_mem_intrebat')){
      N.set('nativ_mem_intrebat','1');
      setTimeout(function(){
        appAsk({ttl:'Mementourile tale',text:['Le aveai pornite. Ca să vină și de aici, Android te întreabă dacă aplicația are voie să trimită notificări.'],yes:'Da, întreabă-mă',no:'Nu acum',onYes:function(){Notification.requestPermission();}});
      },1200);
    }
    requestAnimationFrame(function(){requestAnimationFrame(N.ready);});
  });
})();
