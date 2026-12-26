// Gama largă de echipamente (ownerul, 25 dec 2026: „poate adăugăm un search sau pe categorii, făcute să fie ușor de ales… mulți au și
// mingi… dacă vrem să ajungem global trebuie acoperită o gamă largă”) — aplicația adevărată într-un browser fără ecran:
//   • „Ce ai acasă?” pe categorii și cu căutare (română, engleză, fără diacritice, celelalte nume), la prima pornire și în Plan;
//   • benzile: banda 1–5 pe ecranul setului, în jurnal; ținta, recordul și graficul doar din dățile cu aceeași bandă;
//   • mingi, chingi, paralele, roată: doar repetări; vesta; variantele de la sală;
//   • mișcare: coardă, box, trambulină, înot, sport cu mingea, fără întrebări despre ele;
//   • 320×568–375×780, română + engleză, deschis + închis.
//   node test-echipamente.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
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
        if(x.tagName==='BUTTON'&&q.height<40&&!x.closest('p')&&!x.closest('.rb-cap')&&x.textContent.trim()&&!x.classList.contains('rb-wklink')&&!x.classList.contains('rb-chlink'))bad.push('buton mic '+Math.round(q.height)+' '+(x.textContent||'').slice(0,30));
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
      var prof=Object.assign({sex:'F',age:42,height:168,weight:70,experience:a.o.exp||'incepator',days:3,goal:'fit',emphasis:'echilibrat',morningRoutine:false},a.list?ProgramGenerator.homeProfile(a.list):{equipment:'gym'});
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

  var B=function(d,n,k,b,rep){return {type:'antrenament',date:d,day:'',exercise:k,set:n,reps:rep,kg:0,note:'',b:b,ts:1,sts:1};};
  async function alege(li){
    var lang=['ro','en'][li],en=lang==='en',L=function(r,e){return en?e:r;};
    section('['+lang+'] „Ce ai acasă?”: categorii și căutare');
    var p=await open({lang:lang,w:320,h:568,mode:en?'dark':'light'});
    await p.evaluate(function(){obNext();obSet('goal','fit');obSet('gear','home_min');obNext();});
    var cats=await p.evaluate(function(){return KIT_CAT.map(function(c){return c[0];});});
    for(var i=0;i<cats.length;i++){await p.evaluate(function(c){if(_kitUi.open!==c)kitOpen(c);},cats[i]);await tidy(p,'categoria '+cats[i]+' încape','#wizardContent',en);}
    await shot(p,lang+'-e1-categorii');
    var s=await p.evaluate(function(){
      var all=[].concat.apply([],KIT_CAT.map(function(c){return c[2];})),bad=all.filter(function(k){return !KIT_NM[k]||!(KIT_LC[k]||CD_LC[k])||!KIT_SYN[k]||!RB_EQ[k];});
      return {n:all.length,bad:bad,lipsa:ProgramGenerator.HOME_KIT.concat(Analytics.CARDIO_HOME).filter(function(k){return all.indexOf(k)<0;}),dublu:all.length-Object.keys(all.reduce(function(o,k){o[k]=1;return o;},{})).length};
    });
    assert(s.n===23&&!s.bad.length&&!s.lipsa.length&&!s.dublu,'fiecare lucru e într-o categorie, o singură dată, cu nume, desen și căutare',s);
    var Q={haltere:'gantere',dumbbells:'gantere','minge':'minge,medicinala',fitball:'minge',TRX:'chingi','banda elastica':'elastic,mini','Bandă':'elastic,mini,banda','de box':'box',treadmill:'banda','jump rope':'coarda',coarda:'coarda',inele:'chingi','bara de tracțiuni':'tractiuni',sandbag:'medicinala','ab wheel':'roata'};
    s=await p.evaluate(function(Q){return Object.keys(Q).filter(function(q){return kitFind(q).items.join()!==Q[q];}).map(function(q){return q+' → '+kitFind(q).items.join();});},Q);
    assert(!s.length,'căutarea găsește și celelalte nume',s);
    await p.type('#kitQ','trx');s=await p.evaluate(function(){return {n:document.querySelectorAll('#kitList .rb-kitb').length,f:document.activeElement.id,c:document.querySelectorAll('.rb-kitc').length};});
    assert(s.n===1&&s.c===0&&s.f==='kitQ','scrii și rămâne doar ce ai căutat; tastatura nu se închide',s);
    await p.evaluate(function(){document.querySelector('#kitList .rb-kitb').click();});assert(await p.evaluate(function(){return obSt.home.join()==='chingi'&&document.getElementById('kitQ').value==='trx'&&!document.querySelector('#kitFoot .rb-primary').disabled;}),'bifat din căutare, căutarea rămâne');
    var say=[['scaun','folosesc oricum'],['inot','Mișcarea săptămânii'],['smith','Sală completă'],['xyz','N-am găsit asta']];
    for(i=0;i<say.length;i++){await p.evaluate(function(q){kitSearch(q);},say[i][0]);await tidy(p,'răspuns la „'+say[i][0]+'”','#wizardContent',en);if(!en){var t=await txt(p,'#kitList');assert(t.indexOf(say[i][1])>=0,'„'+say[i][0]+'”: spune ce faci cu el',t);}}
    await p.evaluate(function(){kitSearch('');obKit('minge');obKit('coarda');});t=await txt(p,'#kitList');
    assert(t.indexOf(L('minge mare','exercise ball'))>=0&&t.indexOf(L('coardă de sărit','jump rope'))>=0,'categoria închisă spune ce ai bifat',t);
    await p.evaluate(function(){obNext();});assert(await p.evaluate(function(){return obSt.step===3;}),'fără greutăți: nu întreabă de kilograme');
    await p.evaluate(function(){obNext();obSet('exp','incepator');});await p.clock.runFor(400);await p.evaluate(function(){obSet('time',0);});await p.clock.runFor(2500);await tidy(p,'„Planul tău”','#wizardContent',en);
    await reloads(p,function(){obDone();});
    s=await p.evaluate(function(){var eq={},bad=[],m=0;realWorkKeys().forEach(function(k){m=Math.max(m,exercises[k].list.length);exercises[k].list.forEach(function(e){if(!isBodyweightEx(e.name))bad.push(e.name);exDbOf(e.name).equipment.forEach(function(x){eq[x]=1;});});});return {eq:Object.keys(eq).sort().join(),bad:bad,m:m,own:cardioOwn().join(),main:cdMain()};});
    assert(s.eq==='chingi,minge'&&!s.bad.length&&s.m<=4&&s.own==='coarda'&&s.main===null,'planul: chingi și minge, doar repetări, cel mult patru exerciții; coarda nu ține locul mersului',s);
    await done(p,'prima pornire');
  }
  async function benzi(li){
    var lang=['ro','en'][li],en=lang==='en',L=function(r,e){return en?e:r;};
    section('['+lang+'] benzile');
    var p=await open({lang:lang,w:360,h:640,mode:en?'dark':'light'});await plan(p,['elastic'],{exp:'intermediar'});
    var nm=await p.evaluate(function(){var l=exercises[schedule[4].exDay].list,e=l.filter(function(e){return isBandEx(e.name);})[0];return {n:e.name,i:l.indexOf(e),s:e.sets};});
    var rows=[];['30.11.2026','02.12.2026','04.12.2026'].forEach(function(d,k){for(var n=1;n<=nm.s;n++)rows.push(B(d,n,nm.n,k<2?1:2,k<2?20+k:12));});
    await plan(p,['elastic'],{exp:'intermediar',rows:rows});await p.clock.setSystemTime(new Date('2026-12-11T18:00:00'));await reloads(p,function(){location.reload();});
    await p.evaluate(function(i){openSession(i);},nm.i);var t=await txt(p,'#sesiune-content');
    assert(await p.evaluate(function(){return bandCur(sessList()[sessionExIdx].name)===2&&document.querySelectorAll('.rb-bands button.on').length===1&&document.querySelector('.rb-bands .on').textContent==='2';}),'pornește de la banda ultimei dăți',t);
    assert(t.indexOf(L('12 repetări','12 reps'))>=0&&!/20 rep|21 rep/.test(t)&&t.indexOf('kg')<0,'„Ultima dată” și ținta: din dățile cu banda 2, fără kilograme',t);
    await tidy(p,'setul cu banda','#sesiune-content',en,1);await shot(p,lang+'-e2-banda');
    assert(await p.evaluate(function(){var a=document.querySelector('.rb-foot2').getBoundingClientRect().bottom;return a<=innerHeight+1&&!sessFitOver(document.getElementById('sesiune-content'));}),'ecranul setului încape pe 360×640');
    await p.evaluate(function(){bandPick(1);});t=await txt(p,'#sesiune-content');assert(t.indexOf(L('21 de repetări','21 reps'))>=0,'cu banda 1: istoricul ei',t);
    await p.evaluate(function(){bandPick(3);});t=await txt(p,'#sesiune-content');assert(t.indexOf(L('Prima dată cu banda asta.','First time with this band.'))>=0,'o bandă nouă',t);
    await p.evaluate(function(){sessSnapSave();});await reloads(p,function(){location.reload();});assert(await p.evaluate(function(n){return bandCur(n)===3;},nm.n),'banda aleasă rămâne după o reîncărcare');
    await p.evaluate(function(i){bandPick;openSession(i);bandPick(2);sessCtx().v.reps=14;sessSave();},nm.i);
    var s=await p.evaluate(function(n){var r=loadStore().rows.filter(function(r){return r.exercise===n&&r.date===getEffectiveDateRo();});return {r:r,san:sanitizeRows([{type:'antrenament',date:'11.12.2026',exercise:n,set:1,reps:9,b:'4'},{type:'antrenament',date:'11.12.2026',exercise:n,set:2,reps:9,b:99}]).map(function(x){return x.b;})};},nm.n);
    assert(s.r.length===1&&s.r[0].b===2&&s.r[0].kg===0&&s.r[0].note==='PR:reps','rândul ține minte banda; recordul e pe banda ei (14 față de 12, deși cu banda 1 ai făcut 21)',s);assert(s.san[0]===4&&s.san[1]===undefined,'la import, banda se curăță',s.san);
    await p.evaluate(function(){stopRestTimer();sessRestEnded();});await tidy(p,'după primul set','#sesiune-content',en);t=await txt(p,'.rb-sets');assert(t.indexOf(L('banda 2','band 2'))>=0,'chenarul setului spune banda',t);
    await p.evaluate(function(){sessPickSet(1);bandPick(3);sessSave();});s=await p.evaluate(function(n){return {b:loadStore().rows.filter(function(r){return r.exercise===n&&r.date===getEffectiveDateRo();})[0].b,x:setData[n][1].b};},nm.n);assert(s.b===3&&s.x===3,'banda se poate corecta',s);
    await p.evaluate(function(){closeSession();showTab('progres');jurOpen();});await p.clock.runFor(800);t=await p.evaluate(function(){return document.body.innerText;});assert(t.indexOf(L('banda 3','band 3'))>=0,'Jurnalul spune banda',t.slice(0,900));
    await p.evaluate(function(n){openEdit(getEffectiveDateRo(),encKey(n),1);document.getElementById('editReps').value=15;saveEdit();},nm.n);s=await p.evaluate(function(n){return loadStore().rows.filter(function(r){return r.exercise===n&&r.date===getEffectiveDateRo();}).map(function(r){return r.reps+'/'+r.b;}).join();},nm.n);assert(s==='15/3','corectat din Jurnal, banda rămâne',s);
    await p.evaluate(function(n){openGuideByName(encKey(n));},nm.n);await tidy(p,'fișa','#guideModal',en);await done(p,'benzi');
  }
  async function restul(li){
    var lang=['ro','en'][li],en=lang==='en',L=function(r,e){return en?e:r;},t,s;
    section('['+lang+'] mișcare fără aparat, Plan, vesta, sala');
    var p=await open({lang:lang,w:320,h:568});await plan(p,['gantere'],{cg:{coarda:{own:1},bicicleta:{own:1}}});
    await p.evaluate(function(){showTab('azi');});assert(await p.evaluate(function(){return cdMain()==='bicicleta';}),'pe Azi: bicicleta, nu coarda');
    await p.evaluate(function(){moveSheet();cdPick(today());});await tidy(p,'ce ai făcut','#aziSheet',en);await shot(p,lang+'-e3-ce-ai-facut');
    var K=['coarda','box','trambulina','inot','sport','schi'];
    for(var i=0;i<K.length;i++){
      await p.evaluate(function(k){cdSheet(k,today());[].forEach.call(document.querySelectorAll('#aziSheet details'),function(d){d.open=true;});},K[i]);await tidy(p,'notarea '+K[i],'#aziSheet',en);
      s=await p.evaluate(function(){return /undefined|null|NaN/.test(document.getElementById('aziSheet').innerText);});assert(!s,'nimic gol la '+K[i]);
    }
    await p.evaluate(function(){closeAziSheet(true);cdOpen('coarda');});assert(await p.evaluate(function(){return cdS&&cdS.k==='coarda'&&cdS.min===5&&!!document.getElementById('cd_min');}),'coarda: fără întrebări despre ea, cinci minute la început');
    await p.evaluate(function(){cdStep('min',1);cdStep('j',1);cdFeel('ok');cdSave();cdSheet('inot',today());cdStep('d',1);});t=await txt(p,'#cdCalc');assert(t===L('Ritm: 3:45 la 100 de metri','Pace: 3:45 per 100 meters'),'înot: ritmul la suta de metri',t);
    await p.evaluate(function(){cdSave();});s=await p.evaluate(function(){return loadStore().rows.filter(function(r){return r.type==='miscare';}).map(function(r){return r.exercise+r.reps+JSON.stringify(r.c);}).join(' ')+' '+moveWeekNow().total;});assert(s==='coarda6{"j":200} inot15{"d":400} 21','amândouă în jurnal, minutele se adună',s);
    await p.evaluate(function(){closeAziSheet(true);showTab('progres');cdProg('inot');});await tidy(p,'pagina înotului','#progres-content',en,1);
    await p.evaluate(function(){showTab('program');planGearSheet();});await tidy(p,'Echipament','#aziSheet',en);
    await p.evaluate(function(){gearSub();planKitSheet();});var before=await p.evaluate(function(){return localStorage.custom_program;});
    await p.evaluate(function(){kitOpen('miscare');planKitFlip('box');});s=await p.evaluate(function(){return {o:cardioOwn().join(),d:document.querySelector('#kitFoot .rb-primary').disabled};});assert(s.o==='bicicleta,coarda,box'&&s.d,'mișcarea se ține minte pe loc, fără să refacă planul',s);await tidy(p,'Ce am acasă','#aziSheet',en);
    await p.evaluate(function(){kitSearch('vest');planKitFlip('vesta');kitSearch('');planKitFlip('elastic');planKitFlip('mini');planKitFlip('minge');planKitFlip('roata');planKitFlip('chingi');});await tidy(p,'Ce am acasă, multe','#aziSheet',en);
    await reloads(p,function(){planKitSave();});await p.evaluate(function(){showTab('program');});await tidy(p,'Plan','#tab-program',en);
    s=await p.evaluate(function(b){return {h:getProfile().home.join(),same:localStorage.custom_program===b,t:planGearTxt(),v:bwHarderOf(ProgramGenerator.EXERCISE_DB.filter(function(x){return /rucsac cu cărți/.test((ProgramGenerator.BW_HARDER||{})[x.id]||'');})[0])};},before);
    assert(!s.same&&s.h.split(',').length===7&&s.t.indexOf('și încă 3</span>')>0&&s.v.indexOf('vesta')>=0,'plan nou; rândul din Plan rămâne scurt; vesta în locul rucsacului',s);
    await reloads(p,function(){planUndo();});assert(await p.evaluate(function(b){return localStorage.custom_program===b;},before),'„M-am răzgândit”');
    await plan(p,null,{});s=await p.evaluate(function(){
      var o={},bad=[];realWorkKeys().forEach(function(k){exercises[k].list.forEach(function(e){if(exDbOf(e.name).equipment.some(function(x){return ['elastic','minge','chingi','medicinala','paralele','roata','mini'].indexOf(x)>=0;}))bad.push(e.name);var w=swapOptions(e.name,k,99);if(w)w.alts.forEach(function(a){a.equipment.forEach(function(x){o[x]=1;});});});});return {bad:bad,o:Object.keys(o).join()};});
    assert(!s.bad.length&&/chingi/.test(s.o),'la sală: nu intră singure în plan, dar se pot alege',s);
    await done(p,'restul');
  }
  await Promise.all([alege(0),alege(1),benzi(0),benzi(1),restul(0),restul(1)]);

  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  if(fail)process.exit(1);
})().catch(function(e){console.error(e);process.exit(1);});
