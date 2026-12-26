// „Lucrezi cu ce ai în casă” și aparatele de mișcare — rulează aplicația adevărată (index.html) într-un browser fără ecran:
//   • prima pornire: „Ce ai acasă?”, bifezi (kettlebell, bicicletă…), planul folosește doar atât; doar cu o bicicletă = forța cu corpul;
//   • Plan → „Ce am acasă”: refaci planul, iar „M-am răzgândit” îl întoarce;
//   • aparatul: o singură dată „Cum e bicicleta ta?”, apoi la notat apar doar cifrele pe care le are;
//   • notarea: ultima dată, ce propune antrenorul, viteza medie, corectarea, ștergerea; minutele intră în cele 150;
//   • pe Azi aparatul ține locul mersului; la sală, orice aparat din „Mișcarea săptămânii”; istoricul în Progres;
//   • programul de la început (al ownerului) și cel făcut înainte rămân cum erau; copia duce aparatele;
//   • 320×568–412×915, română + engleză, deschis + închis: nimic în afara ecranului, nimic netradus.
//   node test-ce-ai-in-casa.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,700):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var NOW='2026-12-10T14:00:00'; // joi, zi fără antrenament la planul de luni / miercuri / vineri

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    o=o||{};
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page._ctx=ctx;page._errors=[];
    page.on('pageerror',function(e){page._errors.push(e.message);});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');await ready(page);
    await reloads(page,function(o){localStorage.clear();localStorage.setItem('app_lang',o.lang||'ro');localStorage.setItem('kp_used','1');if(o.mode)localStorage.setItem('app_mode',o.mode);if(o.ls)Object.keys(o.ls).forEach(function(k){localStorage.setItem(k,typeof o.ls[k]==='string'?o.ls[k]:JSON.stringify(o.ls[k]));});location.reload();},o);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof obOpen==='function'&&document.readyState==='complete';});await page.clock.runFor(900);}
  async function reloads(page,fn,arg){
    await page.evaluate(function(){window._veche=1;});
    await page.evaluate(fn,arg).catch(function(){});
    for(var i=0;i<100;i++){
      if(await page.evaluate(function(){return !window._veche&&document.readyState==='complete';}).catch(function(){return false;}))break;
      if(i%5===4)await page.clock.runFor(1500).catch(function(){});
      await page.waitForTimeout(80);
    }
    await ready(page);
  }
  async function txt(page,sel){await page.clock.runFor(400);await page.waitForTimeout(60);return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' '):'';},sel);}
  async function shot(page,n){if(!SHOTS)return;await page.clock.runFor(1500);await page.waitForTimeout(1200);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  async function done(page,name){assert(!page._errors.length,name+': nicio eroare în pagină',page._errors);await page._ctx.close();}
  // Nimic în afara ecranului, nicio literă sub 13 px, butoane de cel puțin 40 px; în engleză, nimic rămas în română
  async function tidy(page,name,sel,en,late){ // late = așteaptă și alunecarea ecranului
    await page.clock.runFor(400);await page.waitForTimeout(late?700:60);
    var r=await page.evaluate(function(a){
      var W=document.documentElement.clientWidth,bad=[],e=document.querySelector(a.sel);if(!e)return ['lipsește '+a.sel];
      [].forEach.call(e.querySelectorAll('*'),function(x){
        if(x.closest('svg')||x.closest('.rb-sky')||!x.offsetParent)return;var q=x.getBoundingClientRect();if(!q.width||!q.height)return;
        if(q.right>W+1||q.left<-1)bad.push('iese '+x.className+' '+(x.textContent||'').slice(0,30));
        if(x.tagName==='BUTTON'&&q.height<40&&!x.closest('p')&&!x.closest('.rb-cap')&&x.textContent.trim()&&!x.classList.contains('rb-wklink'))bad.push('buton mic '+Math.round(q.height)+' '+(x.textContent||'').slice(0,30));
        var own=[].some.call(x.childNodes,function(n){return n.nodeType===3&&n.textContent.trim();});
        if(own&&parseFloat(getComputedStyle(x).fontSize)<13)bad.push('literă mică '+x.textContent.slice(0,30));
        if(own&&(x.scrollWidth>x.clientWidth+2)&&getComputedStyle(x).display!=='inline')bad.push('text tăiat '+x.textContent.slice(0,30));
      });
      if(a.en){
        var tw=document.createTreeWalker(e,4),n;
        while(n=tw.nextNode()){var p=n.parentElement;if(p.closest('[data-noi18n]')||!p.offsetParent)continue;var t=n.textContent;if(/[ăâîșțĂÂÎȘȚ]/.test(t)||/\b(minute mai|bicicleta|banda|cu motor|gantere|dată|ultima|pentru|kettlebellul|nimic)\b/i.test(t))bad.push('netradus: '+t.slice(0,70));}
        [].forEach.call(e.querySelectorAll('[aria-label]'),function(x){if(/[ăâîșț]/i.test(x.getAttribute('aria-label')))bad.push('netradus (aria): '+x.getAttribute('aria-label'));});
      }
      return bad;
    },{sel:sel,en:!!en});
    assert(!r.length,name,r);
  }
  // Un program făcut din lista de lucruri de acasă (sau pentru sală), plus ce mai vrea testul
  async function plan(page,list,o){
    await reloads(page,function(a){
      var prof=Object.assign({sex:'F',age:42,height:168,weight:70,experience:'incepator',days:3,goal:'fit',emphasis:'echilibrat',morningRoutine:false},a.list?ProgramGenerator.homeProfile(a.list):{equipment:'gym'});
      if(a.o.kb)prof.kbMin=a.o.kb[0];
      var res=ProgramGenerator.generateProgram(prof);res.meta.generatedAt='2026-11-30T08:00:00Z';
      if(a.o.noHome){delete prof.home;}
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},prof)));localStorage.setItem('custom_program',JSON.stringify(res));localStorage.setItem('program_cycle_start','2026-12-07');localStorage.setItem('first_tips','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,2,4],ts:1}));localStorage.setItem('missed_dismiss',JSON.stringify(['07.12.2026','09.12.2026']));localStorage.setItem('coach_tips','0');
      if(a.o.kb)localStorage.setItem('gear_load',JSON.stringify({bars:[{id:'mare',name:'Bara mare',kg:20}],handle:null,plates:[20,10,5],kb:a.o.kb}));
      if(a.o.cg)localStorage.setItem('cardio_gear',JSON.stringify(a.o.cg));
      if(a.o.rows)localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.o.rows}));
      location.reload();
    },{list:list,o:o||{}});
  }
  var R=function(d,k,m,c,f){return {type:'miscare',date:d,day:'',exercise:k,set:'',reps:m,kg:'',note:'',c:c,f:f,ts:1};};
  var BANDA={own:1,ok:1,s:{motor:'motor',vmax:14,incl:'proc',imax:12,arata:['dist','puls']}};

  // ───────────────────────────────────────────────────────────
  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en',L=function(r,e){return en?e:r;};
    section('['+lang+'] prima pornire: un kettlebell și o bicicletă');
    var p=await open({lang:lang,h:740});
    await p.evaluate(function(){obNext();obSet('goal','fit');obSet('gear','home_min');obNext();});
    var t=await txt(p,'#wizardContent');
    assert(t.indexOf(L('Ce ai acasă?','What do you have at home?'))>=0,'întreabă ce ai acasă',t);
    assert(await p.evaluate(function(){return document.querySelectorAll('.rb-kitc').length===5&&document.querySelectorAll('.rb-kitb').length===4&&document.querySelector('#wizardContent .rb-primary').disabled;}),'cinci categorii, prima deschisă; fără nimic bifat nu trece mai departe');
    await p.evaluate(function(){obKit('kettlebell');obKit('bicicleta');});await tidy(p,'grila încape','#wizardContent',en);await shot(p,lang+'-1-ce-ai');
    await p.evaluate(function(){obNext();});t=await txt(p,'#wizardContent');
    assert(t.indexOf(L('Kettlebellul tău, în kg','Your kettlebell, in kg'))>=0&&!/discuri|plates/i.test(t),'întreabă doar de kettlebell',t);
    await p.evaluate(function(){obGxKb(12);});await tidy(p,'greutățile kettlebellului','#wizardContent',en);await shot(p,lang+'-2-kg');
    await p.evaluate(function(){obNext();obNext();obSet('exp','incepator');obNext();});await p.clock.runFor(400);await p.evaluate(function(){obSet('time',0);});await p.clock.runFor(2500);
    t=await txt(p,'#wizardContent');assert(t.indexOf(L('Exercițiile folosesc doar ce ai: kettlebell și greutatea corpului. În zilele de pauză: bicicletă.','The exercises use only what you have: kettlebell and your body weight. On rest days: bike.'))>=0,'„Planul tău” spune ce folosește',t);
    await tidy(p,'„Planul tău”','#wizardContent',en);await shot(p,lang+'-3-planul');
    await reloads(p,function(){obDone();});
    var s=await p.evaluate(function(){
      var need={};realWorkKeys().forEach(function(k){exercises[k].list.forEach(function(e){var d=exDbOf(e.name);(d&&d.equipment||[]).forEach(function(x){need[x]=1;});});});
      return {need:Object.keys(need),home:getProfile().home,own:cardioOwn(),kb:JSON.parse(localStorage.gear_load).kb,max:Math.max.apply(null,realWorkKeys().map(function(k){return exercises[k].list.length;}))};
    });
    assert(s.need.every(function(x){return ['kettlebell','bodyweight','saltea'].indexOf(x)>=0;}),'exercițiile cer doar kettlebellul',s);
    assert(s.home.join()==='kettlebell'&&s.own.join()==='bicicleta'&&s.kb.join()==='12','ce ai bifat e păstrat',s);assert(s.max<=4,'cel mult patru exerciții la un începător',s);
    await p.evaluate(function(){showTab('program');});await tidy(p,'Plan','#tab-program',en);
    await done(p,'prima pornire');

    section('['+lang+'] doar o bicicletă: forța cu greutatea corpului, bicicleta în zilele dintre antrenamente');
    p=await open({lang:lang,h:740});
    await p.evaluate(function(){obNext();obSet('goal','fit');obSet('gear','home_min');obNext();obKit('bicicleta');});
    t=await txt(p,'#wizardContent');assert(t.indexOf(L('Forța o faci cu greutatea corpului','Strength is done with your body weight'))>=0,'spune cum faci forța',t);
    await p.evaluate(function(){obNext();});t=await txt(p,'#wizardContent');assert(t.indexOf(L('Kettlebellul','kettlebell'))<0&&await p.evaluate(function(){return obSt.step;})>=3,'nu întreabă de greutăți',t);
    await p.evaluate(function(){obNext();obSet('exp','incepator');});await p.clock.runFor(400);await p.evaluate(function(){obSet('time',0);});await p.clock.runFor(2500);
    await reloads(p,function(){obDone();});
    s=await p.evaluate(function(){var bad=[];realWorkKeys().forEach(function(k){exercises[k].list.forEach(function(e){if(!isBodyweightEx(e.name))bad.push(e.name);});});return {bad:bad,eq:getProfile().equipment,own:cardioOwn()};});
    assert(!s.bad.length&&s.own.join()==='bicicleta','toate exercițiile fără greutăți',s);
    await done(p,'doar bicicletă');

    section('['+lang+'] aparatul: o singură dată cum e, apoi doar cifrele lui');
    p=await open({lang:lang,mode:en?'dark':'light'});
    await plan(p,['kettlebell'],{kb:[12],cg:{bicicleta:{own:1}}});
    await p.evaluate(function(){showTab('azi');});t=await txt(p,'#azi-content');
    assert(t.indexOf(L('Azi e zi de mișcare: 15 minute pe bicicletă','Today is a movement day: 15 minutes on the bike'))>=0,'Azi: bicicleta, nu mersul',t);
    assert(t.indexOf(L('Am mers pe jos, 30 de minute','I went for a walk, 30 minutes'))>=0,'mersul rămâne la îndemână',t);
    assert(await p.evaluate(function(){return [].filter.call(document.querySelectorAll('#azi-content .rb-pill.on'),function(b){return b.offsetParent;}).length===1;}),'un singur buton plin pe Azi');
    await tidy(p,'Azi','#azi-content',en);await shot(p,lang+'-4-azi');
    await p.evaluate(function(){document.querySelector('#azi-content .rb-block .rb-pill.on').click();});t=await txt(p,'#aziSheet');
    assert(t.indexOf(L('Cum e bicicleta ta?','What’s your bike like?'))>=0&&t.indexOf(L('La notat îți cer: minutele, rezistența și, dacă vrei, distanța.','When you log, I’ll ask for: the minutes, resistance and, if you like, the distance.'))>=0,'prima dată întreabă cum e',t);
    await tidy(p,'cum e bicicleta','#aziSheet',en);await shot(p,lang+'-5-cum-e');
    await p.evaluate(function(){cdProf('fel','afara');});t=await txt(p,'#aziSheet');assert(t.indexOf(L('rezistență','resistance'))<0,'pe afară nu întreabă de rezistență',t);
    await p.evaluate(function(){cdProf('fel','spinning');cdProf('rez','mec');});assert(await p.evaluate(function(){return cdP.s.trepte===0;}),'mecanică: de obicei fără cifre');
    await p.evaluate(function(){cdProf('rez','electro');cdProf('trepte',16);cdProf('arata','ritm');cdProfSave();});
    s=await p.evaluate(function(){return {g:JSON.parse(localStorage.cardio_gear),y:document.querySelector('#aziSheet .modal-content').scrollTop,f:cdS.fs.map(function(f){return f.k;}).join()};});
    assert(s.g.bicicleta.s.rez==='electro'&&s.g.bicicleta.s.trepte===16&&s.f==='r,rm,d'&&s.y===0,'păstrat; la notat: rezistența, rotațiile, distanța',s);
    t=await txt(p,'#aziSheet');assert(t.indexOf(L('Prima dată ia-o ușor','Take it easy the first time'))>=0&&t.indexOf(L('întreabă întâi medicul','ask your doctor first'))>=0,'prima dată: ușor, cu nota despre medic',t);
    await p.evaluate(function(){[].forEach.call(document.querySelectorAll('#aziSheet details'),function(d){d.open=true;});});await tidy(p,'notarea','#aziSheet',en);await shot(p,lang+'-6-notez');
    // − / + și scrisul în căsuță; limitele sunt ale aparatului
    await p.evaluate(function(){cdStep('min',1);cdStep('r',1);document.getElementById('cd_d').value='6,5';cdIn('d');});
    t=await txt(p,'#cdCalc');assert(t===L('Viteza medie: 19,5 km/h','Average speed: 19.5 km/h'),'viteza medie, socotită',t);
    await p.evaluate(function(){document.getElementById('cd_r').value='40';cdIn('r');cdSave();});assert(await p.evaluate(function(){return document.getElementById('aziSheet').classList.contains('show')&&!cdToday();}),'rezistența 40 din 16: nu se scrie, spune cât poate fi');
    await p.evaluate(function(){document.getElementById('cd_r').value='5';cdIn('r');cdFeel('usor');cdSave();});
    s=await p.evaluate(function(){var r=loadStore().rows.filter(function(r){return r.type==='miscare';});return {n:r.length,r:r[0],w:moveWeekNow().total};});
    assert(s.n===1&&s.r.exercise==='bicicleta'&&s.r.reps===20&&s.r.c.r===5&&s.r.c.d===6.5&&s.r.f==='usor'&&s.w===20,'un rând în jurnal, minutele intră în săptămână',s);
    t=await txt(p,'#azi-content');assert(t.indexOf(L('Mișcarea de azi e făcută.','Today’s movement is done.'))>=0,'Azi: făcută',t);await tidy(p,'Azi, după','#azi-content',en);
    // mersul se adaugă lângă, nu peste; minutele aparatului nu se șterg din „−”
    await p.evaluate(function(){moveSheet();moveStep(10);moveStep(-5);moveStep(-5);moveStep(-5);});
    s=await p.evaluate(function(){return {t:moveTodayMin(),cd:cdMinOn(today())};});assert(s.t===20&&s.cd===20,'„−” se oprește la minutele aparatului',s);
    await tidy(p,'Mișcarea săptămânii','#aziSheet',en);await shot(p,lang+'-7-saptamana');
    // corectarea din foaie te întoarce în ea; ștergerea
    await p.evaluate(function(){cdOpen('bicicleta',today(),1);});t=await txt(p,'#aziSheet');assert(t.indexOf(L('Șterg ce am notat aici','Delete what I logged here'))>=0,'ziua notată se deschide la corectat',t);
    await p.evaluate(function(){cdStep('min',1);cdSave();});assert(await p.evaluate(function(){return moveTodayMin()===25&&!!document.querySelector('#aziSheet .rb-mvwk');}),'corectat, înapoi în „Mișcarea săptămânii”');
    await p.evaluate(function(){cdOpen('bicicleta',today(),1);cdDel();});assert(await p.evaluate(function(){return moveTodayMin()===0&&loadStore().deleted&&Object.keys(loadStore().deleted).length>0;}),'șters, cu urma pentru sincronizare');
    await done(p,'aparatul');

    section('['+lang+'] banda, a cincea oară: ce propune, Progres, sala, 320 px');
    p=await open({lang:lang,w:320,h:568});
    var rows=[R('01.12.2026','banda',20,{v:4.5,i:0,d:1.4},'ok'),R('03.12.2026','banda',25,{v:4.5,i:0},'ok'),R('05.12.2026','banda',30,{v:5,i:0,d:2.4},'usor'),R('08.12.2026','banda',30,{v:5,i:1,d:2.5},'usor')];
    await plan(p,['gantere'],{cg:{banda:BANDA},rows:rows});
    await p.evaluate(function(){showTab('azi');});await tidy(p,'Azi, 320 px','#azi-content',en);
    await p.evaluate(function(){cdOpen('banda');});t=await txt(p,'#aziSheet');
    assert(t.indexOf(L('Ultima dată (8 dec.): 30 de minute · 5 km/h · înclinare 1% · ușor','Last time (Dec 8): 30 minutes · 5 km/h · incline 1% · easy'))>=0||en,'ultima dată, cu tot',t);
    assert(t.indexOf(L('Puțin mai înclinat decât data trecută.','A little steeper than last time.'))>=0&&await p.evaluate(function(){return cdS.c.i===2&&cdS.c.v===5;}),'propune înclinarea, nu alergatul',t);
    await tidy(p,'banda, 320 px','#aziSheet',en);
    await p.evaluate(function(){cdProf&&aziSub(cdReopen,'cd');cdProfSheet('banda');});await tidy(p,'cum e banda, 320 px','#aziSheet',en);
    await p.evaluate(function(){cdProf('incl','none');cdProfSave();});assert(await p.evaluate(function(){return !!document.getElementById('cd_v')&&!document.getElementById('cd_i')&&cdS.c.i===undefined;}),'fără înclinare: câmpul dispare, înapoi la notat');
    await p.evaluate(function(){closeAziSheet(true);showTab('progres');});t=await txt(p,'#progres-content');assert(t.indexOf(L('Aparate și sport','Machines and sports'))>=0,'rândul din Progres',t);
    await p.evaluate(function(){cdProg('banda');cdProgM('v');});t=await txt(p,'#progres-content');assert(t.indexOf(L('4 dăți · 105 minute cu totul','4 times · 105 minutes in total'))>=0,'pagina aparatului',t);
    assert(await p.evaluate(function(){return document.querySelectorAll('#progres-content .cd-prw').length===4&&!!document.querySelector('#progres-content .rb-bigchart');}),'graficul și toate dățile');await tidy(p,'pagina aparatului, 320 px','#progres-content',en,1);await shot(p,lang+'-8-progres');
    await p.evaluate(function(){moveSheet();cdPick(today());});await tidy(p,'pe ce aparat, 320 px','#aziSheet',en);
    await p.evaluate(function(){cdSheet('scari',today());});await p.evaluate(function(){cdFeel('ok');cdSave();});assert(await p.evaluate(function(){var r=cdToday();return r&&r.kind==='scari'&&r.c.r===4&&!!document.querySelector('#aziSheet .rb-mvwk');}),'un aparat de la sală, fără întrebări despre el');
    for(var ki=0;ki<6;ki++){var kk=['bicicleta','banda','eliptica','vaslit','stepper','scari'][ki];await p.evaluate(function(k){cdSheet(k,today());[].forEach.call(document.querySelectorAll('#aziSheet details'),function(d){d.open=true;});},kk);await tidy(p,'notarea '+kk,'#aziSheet',en);if(kk!=='scari'){await p.evaluate(function(k){cdProfSheet(k);},kk);await tidy(p,'cum e '+kk,'#aziSheet',en);}}
    await done(p,'banda');

    section('['+lang+'] Plan → „Ce am acasă” și „M-am răzgândit”');
    p=await open({lang:lang});await plan(p,['gantere','banca'],{});
    var before=await p.evaluate(function(){return localStorage.custom_program;});
    await p.evaluate(function(){showTab('program');planGearSheet();});await tidy(p,'Echipament','#aziSheet',en);await shot(p,lang+'-9-echipament');
    await p.evaluate(function(){gearSub();planKitSheet();planKitFlip('gantere');planKitFlip('banca');planKitFlip('kettlebell');planKitKb(16);});await tidy(p,'Ce am acasă','#aziSheet',en);await shot(p,lang+'-10-ce-am');
    await reloads(p,function(){planKitSave();});
    s=await p.evaluate(function(){var bad=[];realWorkKeys().forEach(function(k){exercises[k].list.forEach(function(e){if((exDbOf(e.name).equipment||[]).some(function(x){return x==='gantere'||x==='banca';}))bad.push(e.name);});});return {bad:bad,home:getProfile().home.join(),kb:gearHome().kb.join()};});
    assert(!s.bad.length&&s.home==='kettlebell'&&s.kb==='16','planul refăcut doar pe kettlebell',s);t=await txt(p,'#tab-program');assert(t.indexOf(L('Plan refăcut pentru: kettlebell.','Plan rebuilt for: kettlebell.'))>=0,'spune ce a făcut',t);await tidy(p,'Plan refăcut','#tab-program',en);
    await reloads(p,function(){planUndo();});assert(await p.evaluate(function(b){return localStorage.custom_program===b&&getProfile().home.join()==='gantere,banca';},before),'„M-am răzgândit” întoarce planul');
    // antrenamentul cu kettlebell: rândul de sub greutate, − / + doar pe ce ai
    await plan(p,['kettlebell'],{kb:[12,16]});await p.clock.setSystemTime(new Date('2026-12-11T18:00:00'));await reloads(p,function(){location.reload();});
    s=await p.evaluate(function(){var k=schedule[todayIdx()].exDay,i=exercises[k].list.findIndex(function(e){return isKbEx(e);});openSession(i);return {i:i,n:exercises[k].list[i].name};});
    await tidy(p,'setul cu kettlebell ('+s.n+')','#sesiune-content',en,true);await shot(p,lang+'-11-set');
    s=await p.evaluate(function(){var o=[];sessStep('kg',1);o.push(sessCtx().v.kg);sessStep('kg',1);o.push(sessCtx().v.kg);sessStep('kg',1);o.push(sessCtx().v.kg);return o;}).catch(function(e){return String(e);});
    assert(Array.isArray(s)&&s.every(function(v){return [12,16].indexOf(parseFloat(v))>=0;}),'− / + merg doar pe kettlebellurile bifate',s);
    await done(p,'Plan');
  }

  // ───────────────────────────────────────────────────────────
  section('ce nu se schimbă: programul de la început, programele făcute înainte, copia, exportul');
  var p=await open({ls:{legacy_program:'1',fitness_jurnal_v1:{version:1,rows:[{type:'antrenament',date:'08.12.2026',day:'MARȚI',exercise:'Goblet squat',set:1,reps:10,kg:24,note:'',ts:1}]}}});
  var s=await p.evaluate(function(){showTab('azi');return {cd:cardioOwn().length,t:document.getElementById('azi-content').innerText,list:exercises.luni.list.map(function(e){return e.name;}).join()};});
  assert(s.cd===0&&s.t.indexOf('bicicletă')<0,'fără aparate: Azi ca înainte',s);
  await p.evaluate(function(){showTab('progres');});assert((await txt(p,'#progres-content')).indexOf('Aparate și sport')<0,'Progres ca înainte');
  await p.evaluate(function(){planGearSheet();cdOwnFlip('eliptica');});assert(await p.evaluate(function(){return cardioOwn().join()==='eliptica'&&!localStorage.custom_program&&exercises.luni.list.length>0;}),'poate bifa un aparat fără să i se schimbe programul');
  var after=await p.evaluate(function(){return exercises.luni.list.map(function(e){return e.name;}).join();});assert(after===s.list,'exercițiile lui sunt aceleași');await done(p,'programul de la început');
  p=await open();await plan(p,['gantere','banca','bara'],{noHome:true,cg:{banda:BANDA},rows:[R('08.12.2026','banda',30,{v:5,i:1},'usor')]});
  s=await p.evaluate(function(){return {av:homeAvail(getProfile()).join(),bk:JSON.stringify(buildBackup&&BACKUP_KEYS.indexOf('cardio_gear')>=0),r:sanitizeRows([{type:'miscare',date:'08.12.2026',exercise:'banda',reps:'30',c:{v:'5',x:'<b>'},f:'zz'}])[0]};});
  assert(s.av==='gantere,banca,bara','profilul vechi (fără listă) = gantere, bancă, bară',s);assert(s.bk==='true'&&JSON.stringify(s.r.c)==='{"v":5}'&&s.r.f===undefined,'copia duce aparatele, iar rândurile din afară se curăță',s);
  await done(p,'programul făcut înainte');

  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  if(fail)process.exit(1);
})().catch(function(e){console.error(e);process.exit(1);});
