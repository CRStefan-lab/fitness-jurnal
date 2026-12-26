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
  // ── MESAJELE ANTRENORULUI ── Când lipsești, cel mult trei: a doua zi, după șase zile, după două săptămâni. Apoi liniște,
  // și de la mementouri, până te întorci. Pornesc de la primul antrenament nefăcut de după ultimul făcut, deci se mută
  // singure când te antrenezi sau schimbi planul. nativ_mesaje = '1' da / '0' nu; nativ_mesaje_stare = {l: ziua ultimului
  // antrenament, sent: primul fel care n-a plecat încă în absența asta (3 = toate), at: {felul: ora}, ce urmează}.
  var MSG_AFTER=[1,6,14],MSG_KEY='nativ_mesaje',MSG_ST='nativ_mesaje_stare';
  var MSG_DAY=['Luni n-a ieșit? Se întâmplă.','Marți n-a ieșit? Se întâmplă.','Miercuri n-a ieșit? Se întâmplă.','Joi n-a ieșit? Se întâmplă.','Vineri n-a ieșit? Se întâmplă.','Sâmbătă n-a ieșit? Se întâmplă.','Duminică n-a ieșit? Se întâmplă.'];
  function msgOn(){return N.get(MSG_KEY)==='1'&&Notification.permission==='granted';}
  function dayAt(d0,n){var d=new Date(d0);d.setDate(d0.getDate()+n);return d;}
  // „Partea de sus, cam 45 de minute”; null într-o zi fără antrenament
  function workoutOf(d){
    var k=weekScheduleFor(planIso(mondayOf(d)))[(d.getDay()+6)%7].exDay,ex=exercises[k];
    if(!ex||!isTrainingExDay(k)||isPtKey(k))return null;
    var dur=String(ssDur(ex.duration,ssSetting()?ssMin(ssPairsOf(k)):0)||'').replace('~','').trim();
    return T(ziNm(ex.label))+(/\d/.test(dur)?', '+T('cam '+dur):'');
  }
  // Ora: a mementoului; altfel cu o jumătate de oră înainte de când începi de obicei; altfel 18:00. Niciodată înainte de 9 sau după 20.
  function msgTime(rows){
    var c=getNotifCfg(),u=null,m=18*60;
    if(c.enabled&&/^\d\d:\d\d$/.test(c.time))m=+c.time.slice(0,2)*60+ +c.time.slice(3);
    else if((u=Analytics.usualStart(rows)))m=Math.round((u.min-30)/15)*15;
    m=Math.max(9*60,Math.min(20*60,m));
    return p2(Math.floor(m/60))+':'+p2(m%60);
  }
  // Antrenamentele nefăcute de după ultimul făcut, trecute și viitoare: {miss: numărul zilei primului (sau null), gone: ziua din care
  // Azi spune și el „nu ai nimic de recuperat” (Analytics.absence: două nefăcute și opt zile)}
  function msgMiss(rows,d0,last){
    var A=Analytics,lists={},no=missedDismissMap(),later=missedLaterMap(),mon=mondayOf(new Date((last+.5)*864e5)),best=null,all=[];
    allExKeys().forEach(function(k){lists[k]=(exercises[k].list||[]).map(function(e){return e.name;});});
    var use=rows.filter(function(r){return r.type!=='antrenament'||isRIRRelevant(r.exercise);}),since=programSince(rows);
    for(var m=new Date(mon);m<=dayAt(d0,REM_DAYS)&&(best===null||all.length<2);m.setDate(m.getDate()+7)){
      var sch=weekScheduleFor(planIso(m));
      A.missedDays(use,{ref:new Date(m),whole:true,active:sch.map(function(x){return isTrainingExDay(x.exDay)&&!isPtKey(x.exDay);}),exDayOf:sch.map(function(x){return x.exDay;}),lists:lists,since:since}).missed.forEach(function(x){
        if(x.paused||x.n<=last)return;
        all.push(x.n);
        if(no[x.date])return; // „Sar peste”
        var n=later[x.date]?Math.max(x.n,A.dayNum(later[x.date])||0):x.n; // „Îl fac duminică”
        if(best===null||n<best)best=n;
      });
    }
    return {miss:best,gone:all.length>1?Math.max(all[1]+1,last+8):Infinity};
  }
  // → {l, sent, items: mesajele care urmează (k = felul), quiet: ziua de la care e liniște, ca număr} sau null (oprite, fără jurnal, doar cu instructorul)
  function msgPlan(now){
    if(!msgOn()||ptOnly())return null;
    var A=Analytics,rows=loadStore().rows,d0=new Date(now);d0.setHours(0,0,0,0);
    var tn=A.dayNum(d0),last=null,st={},cold=careColdOn();
    rows.forEach(function(r){var n=A.dayNum(r.date);if(n!=null&&n<=tn&&(last===null||n>last)&&A.sesDay(r,isRIRRelevant))last=n;});
    if(last===null)return null;
    try{st=JSON.parse(N.get(MSG_ST)||'{}')||{};}catch(e){}
    var here=atLocal(d0,p2(new Date(now).getHours())+':'+p2(new Date(now).getMinutes()));
    var sent=st.l===last?+st.sent||0:0;
    if(st.l===last)Object.keys(st.at||{}).forEach(function(k){if(st.at[k]<=here)sent=Math.max(sent,+k+1);});
    var mm=msgMiss(rows,d0,last),miss=mm.miss,time=msgTime(rows),items=[];
    if(miss===null)return {l:last,sent:sent,items:[],quiet:Infinity};
    MSG_AFTER.forEach(function(g,k){
      var n=miss+g;
      if(k===1){n=Math.max(n,mm.gone);if(n>miss+MSG_AFTER[2]-3)return;}
      // ziua în care ești în aplicație n-are nevoie de mesaj: vezi același lucru pe Azi. Cât ești răcit, doar ultimul.
      if(k<sent||n<=tn||(cold&&k<2))return;
      var d=dayAt(d0,n-tn),w=workoutOf(d),b=A.busyAt(busyGet(),planIso(d)),tx;
      if(k===1&&b&&busyMode(b)!=='full')return; // program schimbat: săptămânile au regula lor
      if(k===0)tx=[MSG_DAY[(dayAt(d0,miss-tn).getDay()+6)%7],w?T('Azi continuăm:')+' '+w+'.':T('Îți arăt cum merge săptămâna mai departe.')];
      else if(k===1)tx=['Nu ai nimic de recuperat.',w?T('Azi continuăm:')+' '+w+'.':T('Îți arăt de unde continuăm.')];
      else tx=['Planul te așteaptă.',T('Când revii, pornim mai ușor. Până atunci, liniște.')];
      items.push({id:'mesaj',at:atLocal(d,time),title:T(tx[0]),body:tx[1],action:'azi',k:k});
    });
    // dacă ai deschis aplicația și după al treilea, mementourile tale mai vin două săptămâni
    return {l:last,sent:sent,items:items,quiet:Math.max(miss+MSG_AFTER[2],tn+(miss+MSG_AFTER[2]<=tn?MSG_AFTER[2]:0))};
  }
  function msgSave(p){
    if(!p)return; // oprite: ce a plecat deja rămâne ținut minte
    var at={};p.items.forEach(function(x){at[x.k]=x.at;});
    N.set(MSG_ST,JSON.stringify({l:p.l,sent:p.sent,at:at}));
  }
  function msgSet(on){
    if(!on){N.set(MSG_KEY,'0');msgUI();remSoon();return;}
    Promise.resolve(Notification.permission==='granted'?'granted':Notification.requestPermission()).then(function(p){
      N.set(MSG_KEY,p==='granted'?'1':'0');
      if(p!=='granted')N.notifOff();
      msgUI();remSoon();
    });
  }
  N.mesaje=msgPlan;N.mesajeSet=msgSet;
  // Întrebarea vine o singură dată, când ieși din ecranul de final al primului antrenament terminat (nu o zi sărită sau de recuperare);
  // după primul copac de pe Azi
  var doneSeen=false;
  wrap('rbDoneHtml',function(o){return function(c){doneSeen=!currentWorkoutDate&&!ptOnly()&&c.setsToday>0&&isTrainingExDay(c.sch.exDay);return o(c);};});
  wrap('showTab',function(o){return function(){
    var was=doneSeen&&curTabName==='lista',r=o.apply(this,arguments); // ecranul de final stă în fila „lista”
    if(was&&curTabName!=='lista'&&!sessionOpen){doneSeen=false;setTimeout(msgAsk,3500);}
    return r;
  };});
  function msgAsk(){
    if(N.get(MSG_KEY)||sessionOpen||document.querySelector('.modal.show'))return;
    N.set(MSG_KEY,'0'); // fără răspuns = nu; se pornește oricând din Setări → Mementouri
    appAsk({ttl:'Vrei să-ți scriu dacă lipsești?',text:['Îți spun de unde continuăm. Cel mult trei mesaje, apoi liniște până te întorci.'],
      yes:'Da, scrie-mi',no:'Nu acum',onYes:function(){msgSet(true);}});
  }
  function msgUI(){
    var t=document.getElementById('fjMesaje');if(t)t.checked=msgOn();
  }
  document.getElementById('notifConfig').insertAdjacentHTML('afterend','<div class="notif-row"><div style="flex:1">'+
    '<div class="notif-lbl">Mesajele antrenorului</div><div class="notif-sub">cel mult trei când lipsești, apoi liniște</div></div>'+
    '<label class="sw"><input type="checkbox" id="fjMesaje" aria-label="Mesajele antrenorului" onchange="FJ.mesajeSet(this.checked)"><span class="slider"></span></label></div>');
  wrap('setMemTxt',function(o){return function(){
    var t=o();if(!msgOn())return t;
    return (t==='oprite'?'':t+', ')+'<span>mesajele antrenorului</span>';
  };});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)msgUI();}); // voia se poate da sau lua din setările telefonului

  // ── PAȘII ── (punctul 5 din „greu de lăsat”) Vin singuri din Health Connect, doar dacă omul a spus „da”. Apar în ziua de mers și în
  // „Mișcarea săptămânii”. Nu intră singuri la cele 150 de minute: contează cât de alert mergi, nu doar câți pași faci. Se citesc cu
  // aplicația deschisă și stau doar în memorie: nici în jurnal, nici în copii. nativ_pasi: '1' = da, '0' = nu; lipsă = încă n-am întrebat
  // (întrebarea stă pe Azi cel mult trei zile de mers, `nativ_pasi_vaz`; apoi rămâne doar rândul din foaie).
  var PAS_KEY='nativ_pasi',PAS_VAZ='nativ_pasi_vaz',pas={can:false,ok:false,days:{}},pasT=0;
  function pasOn(){return pas.ok&&N.get(PAS_KEY)==='1';}
  function pasFmt(n){return '<span data-noi18n>'+n.toLocaleString(window.APP_LANG==='en'?'en-US':'ro-RO')+'</span>';}
  function pasTxt(n){return pasFmt(n)+' <span>'+(n===1?'pas':roCount(n,'','pași').replace(/^\d+ /,''))+'</span>';}
  // azi și media zilelor dinainte (azi nu s-a încheiat); media doar din cel puțin trei zile
  function pasSum(){
    var t=todayISO(),l=Object.keys(pas.days).filter(function(k){return k<t&&pas.days[k]>0;}),s=l.reduce(function(a,k){return a+pas.days[k];},0);
    return {azi:pas.days[t]||0,med:l.length>=3?Math.round(s/l.length/100)*100:0};
  }
  function pasRead(){
    var key=JSON.stringify([pas.can,pasOn(),pas.days]);pasT=Date.now();
    return N.call('steps',{days:N.get(PAS_KEY)==='1'?8:0}).then(function(r){
      pas={can:!!(r&&r.can),ok:!!(r&&r.ok),days:(r&&r.days)||{}};
      if(JSON.stringify([pas.can,pasOn(),pas.days])!==key)pasDraw();
    },function(e){console.warn('pașii',e&&e.message||e);});
  }
  function pasAskNow(){
    if(N.get(PAS_KEY)!==null)return false;
    var v=(N.get(PAS_VAZ)||'').split(',').filter(Boolean),t=todayISO();
    if(v.indexOf(t)>=0)return true;
    if(v.length>=3)return false;
    v.push(t);N.set(PAS_VAZ,v.join(','));return true;
  }
  function pasDraw(){
    if(document.getElementById('fjPasi'))moveSheetRefresh();
    if(curTabName==='azi'&&!sessionOpen)renderToday();
  }
  wrap('aziMoveHtml',function(o){return function(c,training,noIv){
    var h=o(c,training,noIv);
    if(training||!pas.can||c.dateOverride)return h;
    var n=pasOn()?pasSum().azi:0;
    if(n)h=h.replace(/(<b>Mersul<\/b><small>[^]*?<\/small>)/,function(x){return x+'<small class="fj-pas"><span>Azi:</span> '+pasTxt(n)+'</small>';});
    // întrebarea vine o dată, sub „Mersul”, după primul antrenament, fără alt rând lângă ea
    if(!noIv&&aziHasWorked()&&/<b>Mersul/.test(h)&&!/rb-ivrow/.test(h)&&pasAskNow())
      h+='<div class="rb-move fj-pasq">'+rbRow('Vrei să-ți văd pașii?','îi citesc din telefon, nu pleacă de pe el','FJ.pasi.ask()')+'</div>';
    return h;
  };});
  wrap('moveSheetHtml',function(o){return function(){
    var h=o();if(!pas.can)return h;
    var i=h.indexOf('</div>',h.indexOf('rb-mvq'))+6,x=''; // imediat sub „+10 / +20 / +30”
    if(pasOn()){
      var s=pasSum(),gol=!s.azi&&!s.med;
      x='<div class="rb-lab" id="fjPasi"><span>Pașii</span><span>din telefon</span></div>'+
        '<div class="rb-prw"><span>Azi</span><b>'+(s.azi?pasTxt(s.azi):'<span>încă nu am primit</span>')+'</b></div>'+
        (s.med?'<div class="rb-prw"><span>Media ultimelor zile</span><b>'+pasTxt(s.med)+'</b></div>':'')+
        '<p class="rb-pnote">'+(gol?'Unele telefoane numără abia de acum înainte. Dacă nici mâine nu apare nimic, pornește legătura cu Health Connect din aplicația ta de pași sau din a ceasului.'
          :'<span>O mie de pași în plus pe zi ajută, și dacă pornești de la puțin.</span> <span>Pașii nu intră singuri la minute: ai mers și în pas alert? Trece minutele mai sus.</span>')+'</p>'+
        '<button class="rb-inl fj-pasoff" onclick="FJ.pasi.off()">Nu mai arăta pașii</button>';
    }else x='<div class="rb-move" id="fjPasi">'+rbRow('Pașii din telefon','azi și media ultimelor zile','FJ.pasi.ask()')+'</div>';
    return h.slice(0,i)+x+h.slice(i);
  };});
  function pasAsk(){
    appAsk({ttl:'Pașii din telefon',text:['Îți arăt câți pași ai făcut azi și în ultimele zile. Îi citesc doar cât ai aplicația deschisă, nu îi salvez și nu îi trimit nimănui.'],
      yes:'Da, arată-mi',no:'Nu acum',onYes:function(){
        var t0=Date.now();
        N.call('askSteps').then(function(r){
          N.set(PAS_KEY,r&&r.ok?'1':'0');
          if(!(r&&r.ok)){
            // după două refuzuri Android nici nu mai întreabă (răspunde pe loc): rămân setările lui
            if(Date.now()-t0<600)pasNo();else showToast('Bine. Îi pornești când vrei din „Mișcarea săptămânii”.',null,true);
            pasDraw();return;
          }
          pasRead().then(function(){pasDraw();if(!pasSum().azi)showToast('Gata. Unele telefoane numără abia de acum înainte.',null,true);});
        },pasNo);
      },onNo:function(){if(N.get(PAS_KEY)===null)N.set(PAS_KEY,'0');pasDraw();}});
  }
  function pasNo(){
    appAsk({ttl:'Telefonul nu mi-a dat voie',text:['Poți da voie pentru pași din setările telefonului, la „Health Connect”.'],yes:'Deschide setările',no:'Nu acum',
      onYes:function(){N.set(PAS_KEY,'1');pasT=0;N.call('stepsSettings').catch(function(){showToast('Telefonul nu are Health Connect.',null,true);});}});
  }
  N.pasi={ask:pasAsk,off:function(){N.set(PAS_KEY,'0');pas.days={};pasDraw();showToast('Bine. Îi pornești la loc tot de aici.',null,true);},read:pasRead,sum:pasSum};
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&Date.now()-pasT>20000)pasRead();});

  function remItems(now){
    var mp=null;try{mp=msgPlan(now);}catch(e){console.error('mementourile',e);}
    remMsg=mp;
    var msgDays={},quiet=mp?mp.quiet:Infinity,tn=Analytics.dayNum(new Date(now));
    if(mp)mp.items.forEach(function(x){msgDays[x.at.slice(0,10)]=1;});
    var a=mp?mp.items.map(function(x){return {id:x.id,at:x.at,title:x.title,body:x.body,action:x.action};}):[],c=getNotifCfg(),b=getBackupCfg(),d0=new Date(now);d0.setHours(0,0,0,0);
    var doneToday=getRowsForDate(today()).some(function(r){return r.type==='antrenament'||(r.type==='checklist'&&r.exercise==='antrenament'&&r.note==='DA');});
    var last=parseInt(localStorage.getItem('last_backup_ts')||'0',10),bkToday=last>=d0.getTime();
    for(var i=0;i<REM_DAYS;i++){
      var d=new Date(d0);d.setDate(d0.getDate()+i);
      if(tn+i>=quiet)break;                        // după al treilea mesaj, liniște
      if(msgDays[atLocal(d,'').slice(0,10)])continue; // cel mult o notificare pe zi: vorbește antrenorul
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
  var remT=null,remLast='',remMsg=null;
  function remSync(){
    clearTimeout(remT);remT=null;
    var items;try{items=remItems(Date.now());}catch(e){console.error('mementourile',e);return;}
    msgSave(remMsg);
    var s=JSON.stringify(items);if(s===remLast)return;
    remLast=s;
    N.call('setReminders',{items:items,channel:T('Mementouri')}).catch(function(e){remLast='';console.error('mementourile',e);});
  }
  function remSoon(){clearTimeout(remT);remT=setTimeout(remSync,500);}
  window.scheduleReminder=window.scheduleBackupReminder=remSoon;
  ['saveNotifCfg','saveBackupCfg','markBackupDone'].forEach(function(f){wrap(f,function(o){return function(c){o(c);remSoon();};});});
  // și când revii: mesajul de azi nu mai vine peste antrenamentul pe care tocmai îl începi
  document.addEventListener('visibilitychange',remSync);
  wrap('addRow',function(o){return function(r){var x=o.apply(this,arguments);if(r&&r.type==='antrenament')remSoon();return x;};});
  window.testNotif=function(){
    if(Notification.permission!=='granted'){showToast('Pornește întâi mementoul de antrenament.','var(--acc2)');return;}
    new Notification('Fitness Jurnal',{body:T('Notificarea de probă a ajuns. Așa arată mementoul de antrenament.')});
  };
  // atingerea mementoului de copie (cu aplicația deschisă sau închisă)
  // și a unui mesaj al antrenorului
  function opened(a){
    if(!a||sessionOpen||document.querySelector('.onboarding.show')||!localStorage.getItem('onboarding_done'))return;
    if(a==='backup')setOpen('copie');
    else if(a==='azi')showTab('azi');
  }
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
    'html.nativ #askDlg{z-index:1510}html.nativ .toast{z-index:1511}'+
    'html.nativ .fj-pas{margin-top:2px;color:var(--text)}html.nativ .fj-pasq{border:0;margin:0;padding:10px 0}html.nativ .fj-pasoff{display:block;min-height:40px;margin-top:4px;text-decoration:none}';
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
    safeRun(remSync);safeRun(msgUI);pasRead();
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
