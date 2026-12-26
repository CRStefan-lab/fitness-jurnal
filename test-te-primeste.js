// Verificările „Te primește înapoi” și „De unde pornești” (v242) — reguli pure + aplicația adevărată într-un browser fără ecran.
//   node test-te-primeste.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi; ONLY=reguli doar regulile)
// Verifică: o singură zi sărită rămâne cu cartonașul ei; de la două la rând, Azi spune „Nu ai nimic de recuperat”, nu mai cere nimic în urmă
// (nici după ce revii), nu aduce alte propuneri și arată cu ce mergem mai departe; „Îl fac azi”, „Rămâne mâine”; pauza de peste 14 zile și
// răceala; omul care n-a început; programul fără greutăți. „De unde pornești”: când se cere, ce se scrie, pulsul doar dimineața, „Nu acum”.
var fs=require('fs'),path=require('path'),A=require('./analytics.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}

// ── regulile ──
(function(){
  var N=function(d){return A.dayNum(d);},M=function(d,p){return {date:d,n:N(d),exDay:'A',weekday:0,paused:!!p};};
  var a=A.absence({missed:[M('14.10.2026')],trained:[N('12.10.2026')],ref:'15.10.2026'});
  assert(!a.now&&!Object.keys(a.runs).length,'o zi sărită nu e absență',a);
  a=A.absence({missed:[M('16.10.2026'),M('14.10.2026')],trained:[N('09.10.2026'),N('12.10.2026')],ref:'18.10.2026'});
  assert(!a.now&&!a.runs['14.10.2026'],'două la rând, dar în mai puțin de o săptămână: încă nu',a);
  a=A.absence({missed:[M('16.10.2026'),M('14.10.2026')],trained:[N('09.10.2026'),N('12.10.2026')],ref:'19.10.2026'});
  assert(!a.now,'exact o săptămână: cine vine doar lunea n-a lipsit',a);
  a=A.absence({missed:[M('16.10.2026'),M('14.10.2026')],trained:[N('09.10.2026'),N('12.10.2026')],ref:'20.10.2026'});
  assert(a.now&&a.now.days===8&&a.now.missed[1].date==='16.10.2026'&&a.runs['14.10.2026'],'două la rând: absență, cu zilele în ordine',a);
  a=A.absence({missed:[M('12.10.2026'),M('16.10.2026')],trained:[N('14.10.2026')],ref:'17.10.2026'});
  assert(!a.now&&!Object.keys(a.runs).length,'două sărite, cu un antrenament între ele: nu e absență',a);
  a=A.absence({missed:[M('12.10.2026'),M('14.10.2026')],trained:[N('09.10.2026'),N('17.10.2026')],ref:'19.10.2026'});
  assert(!a.now&&a.back===2&&a.runs['12.10.2026']&&a.runs['14.10.2026'],'după ce ai revenit: absența s-a încheiat, zilele ei nu se mai cer',a);
  a=A.absence({missed:[M('12.10.2026'),M('14.10.2026')],trained:[N('09.10.2026'),N('17.10.2026')],ref:'17.10.2026'});
  assert(!!a.now,'antrenamentul de azi nu schimbă fraza la mijlocul lui',a);
  a=A.absence({missed:[M('12.10.2026',1),M('14.10.2026')],trained:[N('09.10.2026')],ref:'17.10.2026'});
  assert(!a.now,'pauza aleasă de om nu se numără',a);
  a=A.absence({missed:[M('12.10.2026'),M('14.10.2026')],trained:[],ref:'15.10.2026'});
  assert(a.now&&a.now.last===null&&a.now.days===null,'niciun antrenament încă',a);
  assert(!A.absence().now,'fără date');
  var w=A.missedDays([],{ref:'05.10.2026',active:[1,0,1,0,1,0,0],exDayOf:['A','r','B','r','C','r','r'],lists:{}}),w2=A.missedDays([],{ref:'05.10.2026',whole:true,active:[1,0,1,0,1,0,0],exDayOf:['A','r','B','r','C','r','r'],lists:{}});
  assert(w.missed.length===0&&w2.missed.length===3,'săptămâna încheiată se citește întreagă',[w.missed.length,w2.missed.length]);
  var B=function(o){return A.formBase(Object.assign({firstN:N('05.10.2026'),hist:{waist:[],pulse:[]},hour:18,ref:'06.10.2026'},o));};
  assert(B({}).waist&&B({}).pulse,'a doua zi: talia și pulsul');
  assert(!B({ref:'05.10.2026'}),'nu în ziua primului antrenament');
  assert(B({ref:'18.10.2026'})&&!B({ref:'19.10.2026'}),'cel mult două săptămâni');
  assert(!B({no:true})&&!B({firstN:null}),'„Sar peste” și omul fără antrenament');
  var h={waist:[{n:1,v:80}],pulse:[]};
  assert(!B({hist:h})&&B({hist:h,hour:8})&&!B({hist:h,hour:8}).waist,'pulsul singur: doar dimineața');
  assert(!B({hist:{waist:[1],pulse:[1]},hour:8}),'amândouă notate: nimic');
})();

var pw=null;if(process.env.ONLY!=='reguli'){try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Maria',emphasis:'echilibrat'};
function done(){console.log('\nRezultat: '+pass+' PASS · '+fail+' FAIL');process.exit(fail?1:0);}
if(!pw)return done();

(async function(){
  var browser=await pw.chromium.launch();
  // o = {now, days: zilele ISO lucrate după plan, start: ziua programului, lang, mode, w, h, prof, ls: chei în plus}
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now)});
    await page.goto('http://app.local/privacy.html');
    await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[],z=function(n){return String(n).padStart(2,'0');};
      prog.generatedAt=a.start+'T08:00:00.000Z';if(prog.meta)prog.meta.generatedAt=prog.generatedAt;
      a.days.forEach(function(iso){
        var m=iso.split('-'),dt=new Date(+m[0],m[1]-1,+m[2],18),i=(dt.getDay()+6)%7,d=prog.schedule[i],ex=prog.exercises[d.exDay||d];if(!ex)return;
        ex.list.forEach(function(e){for(var s=1;s<=e.sets;s++)rows.push({date:z(dt.getDate())+'.'+z(dt.getMonth()+1)+'.'+dt.getFullYear(),day:['LUNI','MARTI','MIERCURI','JOI','VINERI','SAMBATA','DUMINICA'][i],type:'antrenament',exercise:e.name,set:s,reps:10+Math.floor((dt-new Date(2026,9,5))/6048e5),kg:a.prof.equipment==='bodyweight'?'':8,note:'',ts:+dt});});
      });
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      ['onboarding_done','installHintDismissed','kp_used','first_tips'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      Object.keys(a.ls||{}).forEach(function(k){localStorage.setItem(k,a.ls[k]);});
    },Object.assign({prof:PROF,start:'2026-10-05'},o));
    await page.goto('http://app.local/index.html');
    await page.waitForFunction(function(){return typeof absNow==='function'&&typeof planBack==='function';});
    await page.clock.runFor(900);
    return page;
  }
  var n=0;
  async function see(p,name){
    var r=await p.evaluate(function(){var q=function(s){var e=document.querySelector('#azi-content '+s);return e?e.innerText.replace(/\s+/g,' ').trim():'';};
      return {say:q('.rb-say'),card:q('.coach-card'),n:document.querySelectorAll('#azi-content .note').length,all:document.getElementById('azi-content').innerText,over:document.documentElement.scrollWidth>innerWidth};});
    if(SHOTS){await p.waitForTimeout(60);await p.screenshot({path:path.join(SHOTS,String(++n).padStart(2,'0')+'-'+name+'.png')});}
    assert(!p.errs.length,name+': fără erori',p.errs);assert(!r.over,name+': nimic în afara ecranului');
    assert(r.n<=1,name+': cel mult un cartonaș',r.n);
    return r;
  }
  // luni, miercuri, vineri, de la 5 octombrie
  var W1=['2026-10-05','2026-10-07','2026-10-09'],W3=W1.concat(['2026-10-12','2026-10-14','2026-10-16','2026-10-19','2026-10-21','2026-10-23']);
  var p,r;

  // o singură zi sărită: cartonașul ei, ca înainte
  p=await open({now:'2026-10-22T18:00:00',days:W3.slice(0,7)});r=await see(p,'o-zi');
  assert(/^A rămas nefăcut antrenamentul de miercuri/.test(r.card)&&!/Bine ai revenit/.test(r.say),'o zi sărită: cartonașul zilei',r);await p.context().close();

  // zece zile, zi liberă, a doua zi e antrenament: joi 5 noiembrie, ultimul pe 26 octombrie
  p=await open({now:'2026-11-05T18:00:00',days:W3.concat(['2026-10-26'])});r=await see(p,'zece-zile');
  assert(r.say==='Bine ai revenit. Nu ai nimic de recuperat.','fraza de întoarcere',r.say);
  assert(/^Mergem mai departe mâine: Tot corpul/.test(r.card)&&/continuăm de unde ai rămas/.test(r.card),'ce urmează și de unde',r.card);
  assert(!/nefăcut|nefăcute|sărit/i.test(r.card),'fără „nefăcut” în cartonaș',r.card);
  r=await p.evaluate(function(){absOk();return {n:document.querySelectorAll('#azi-content .coach-card').length,say:document.querySelector('#azi-content .rb-say').innerText};});
  assert(r.n===0&&/^Bine ai revenit/.test(r.say),'„Rămâne mâine”: cartonașul pleacă, fraza rămâne',r);
  await p.clock.setFixedTime(new Date('2026-11-06T18:00:00'));await p.reload();await p.waitForFunction(function(){return typeof absNow==='function';});await p.waitForTimeout(100);
  r=await see(p,'ziua-de-antrenament');
  assert(r.say==='Bine ai revenit. Nu ai nimic de recuperat.'&&!r.card,'ziua de antrenament: fraza, fără cartonaș',[r.say,r.card]);
  assert(/Încep/.test(r.all),'butonul „Încep”');
  r=await p.evaluate(function(){aziToggle('why');var w=document.querySelector('#azi-content .rb-panel').innerText;showTab('lista');return [w,document.querySelector('#lista-content .rb-lead').innerText.trim()];});
  assert(/acum 11 zile/.test(r[0])&&/aproape întreagă/.test(r[0])&&/nu se adună/.test(r[0]),'„De ce așa?” explică',r[0]);
  assert(r[1]==='Bine ai revenit. Nu ai nimic de recuperat.','Antrenamentul spune la fel',r[1]);
  await p.context().close();

  // „Îl fac azi”
  p=await open({now:'2026-11-05T18:00:00',days:W3.concat(['2026-10-26'])});
  r=await p.evaluate(function(){var l=document.querySelector('#azi-content .coach-card strong span:last-child').innerText;[].slice.call(document.querySelectorAll('#azi-content .coach-card button')).filter(function(b){return /Îl fac azi/.test(b.innerText);})[0].click();return [l,document.getElementById('azi-content').innerText,document.querySelector('#azi-content .rb-say').innerText];});
  assert(r[1].indexOf(r[0])>=0&&/Încep/.test(r[1])&&/^Bine ai revenit/.test(r[2]),'„Îl fac azi” aduce antrenamentul, cu aceeași frază',r);
  // îl face pe tot: mâine nu-l mai cere o dată, următorul e luni
  r=await p.evaluate(function(){sessList().forEach(function(e,i){for(var s=1;s<=e.sets;s++)addRow({date:today(),day:'JOI',type:'antrenament',exercise:e.name,set:s,reps:14,kg:8,note:'',ts:Date.now()+i*10+s,sts:Date.now()});});preloadToday();renderToday();var c=document.querySelector('#azi-content .coach-card');return [document.querySelector('#azi-content .rb-say').innerText,c?c.innerText:''];});
  assert(r[0]==='Gata pe azi. Ne vedem luni.'&&!/pauză/.test(r[1]),'după antrenament: „Gata pe azi”, fără săptămâna ușoară propusă',r);
  await p.clock.setFixedTime(new Date('2026-11-06T18:00:00'));await p.reload();await p.waitForFunction(function(){return typeof absNow==='function';});await p.waitForTimeout(100);
  r=await see(p,'mutat-pe-ieri');
  assert(!/Tot corpul C/.test(r.all)&&!/nefăcut/.test(r.all)&&!/Bine ai revenit/.test(r.say),'a doua zi nu-l cere iar',[r.say,r.card]);await p.context().close();
  // săptămâna ușoară din program: nu promite „de unde ai rămas”
  p=await open({now:'2026-11-05T18:00:00',days:W3.concat(['2026-10-26']),ls:{manual_deload_until:'2026-11-08'}});r=await see(p,'saptamana-usoara');
  assert(/Săptămână ușoară/.test(r.card)&&!/de unde ai rămas/.test(r.card),'săptămâna ușoară, spusă',r.card);await p.context().close();

  // după ce ai revenit, ce a rămas din absență nu se mai cere: ultimul 21 oct., nefăcute 23, 26 și 28, făcut 30; sâmbătă 31
  p=await open({now:'2026-10-31T18:00:00',days:W3.slice(0,8).concat(['2026-10-30'])});r=await see(p,'dupa-revenire');
  assert(!/nefăcut/.test(r.all)&&!/Bine ai revenit/.test(r.say),'a doua zi după revenire: nimic în urmă',[r.say,r.card]);await p.context().close();

  // sâmbătă, cu toată săptămâna nefăcută: azi e loc pentru cel de vineri
  p=await open({now:'2026-10-24T18:00:00',days:W3.slice(0,6)});r=await see(p,'azi-e-loc');
  assert(/^Mergem mai departe azi/.test(r.card)&&/Nu azi/.test(r.card),'zi liberă potrivită: azi',r.card);await p.context().close();
  // duminică: luni sunt aceiași mușchi, deci mergem mai departe luni, fără „Îl fac azi”
  p=await open({now:'2026-10-25T18:00:00',days:W3.slice(0,6)});r=await see(p,'duminica');
  assert(/^Mergem mai departe mâine/.test(r.card)&&!/Îl fac azi/.test(r.card),'duminică: de luni',r.card);await p.context().close();

  // o săptămână goală: spune și unde a așteptat planul
  p=await open({now:'2026-11-03T18:00:00',days:W3});r=await see(p,'saptamana-goala');
  assert(/^Bine ai revenit/.test(r.say)&&/Planul te-a așteptat la săptămâna 4/.test(r.card),'planul a așteptat',[r.say,r.card]);await p.context().close();
  // peste două săptămâni, zi liberă: pornim mai ușor
  p=await open({now:'2026-11-12T18:00:00',days:W3});r=await see(p,'peste-doua-saptamani');
  assert(/^Bine ai revenit/.test(r.say)&&/pornim mai ușor/.test(r.card)&&!/de unde ai rămas/.test(r.card),'peste 14 zile: mai ușor',[r.say,r.card]);await p.context().close();
  p=await open({now:'2026-11-13T18:00:00',days:W3});r=await see(p,'peste-doua-saptamani-antrenament');
  assert(/^Bine ai revenit\. Pornim ceva mai ușor/.test(r.say)&&!r.card,'ziua de antrenament: primit și aici, cu pornirea mai ușoară',[r.say,r.card]);await p.context().close();

  // n-a început niciodată
  p=await open({now:'2026-10-13T18:00:00',days:[]});r=await see(p,'n-a-inceput');
  assert(/^Primul antrenament e mâine/.test(r.card)&&!/Bine ai revenit/.test(r.say),'omul care n-a început',[r.say,r.card]);await p.context().close();
  // propunerile oprite: rămâne doar fraza
  p=await open({now:'2026-11-05T18:00:00',days:W3.concat(['2026-10-26']),ls:{coach_tips:'0'}});r=await see(p,'fara-propuneri');
  assert(/^Bine ai revenit/.test(r.say)&&!r.card,'propunerile oprite',[r.say,r.card]);await p.context().close();
  // fără greutăți
  p=await open({now:'2026-11-05T18:00:00',days:W3.concat(['2026-10-26']),prof:Object.assign({},PROF,{equipment:'bodyweight'})});r=await see(p,'fara-greutati');
  assert(/de unde ai rămas/.test(r.card)&&!/greutăți/.test(r.card),'fără greutăți: repetări',r.card);await p.context().close();
  // engleza, telefon mic, închis
  p=await open({now:'2026-11-05T18:00:00',days:W3.concat(['2026-10-26']),lang:'en',mode:'dark',w:320,h:568});await p.waitForTimeout(150);r=await see(p,'en-320');
  assert(/^Welcome back/.test(r.say)&&/^We carry on tomorrow/.test(r.card)&&!/[ăâîșț]/.test(r.card),'engleza',[r.say,r.card]);await p.context().close();

  // ── De unde pornești ──
  p=await open({now:'2026-10-05T20:00:00',days:['2026-10-05']});r=await see(p,'ziua-intai');
  assert(!/pornești/.test(r.card),'nu în ziua primului antrenament',r.card);await p.context().close();
  p=await open({now:'2026-10-06T09:00:00',days:['2026-10-05']});r=await see(p,'de-unde-pornesti');
  assert(/^De unde pornești\./.test(r.card)&&/Peste opt săptămâni/.test(r.card),'a doua zi: de unde pornești',r.card);
  await p.evaluate(function(){formOpen(1);});await p.clock.runFor(500);if(SHOTS)await p.screenshot({path:path.join(SHOTS,'foaia.png')});
  r=await p.evaluate(function(){var t=document.getElementById('aziSheet').innerText;document.getElementById('formWaist').value='82,5';formSave();
    return {t:t,tab:curTabName,w:getMeasurements().slice(-1)[0],card:(document.querySelector('#azi-content .coach-card')||{}).innerText||''};});
  assert(/Orice cifră e bună/.test(r.t)&&!/Reperul/.test(r.t)&&/Pulsul de dimineață/.test(r.t),'foaia explică',r.t);
  assert(r.tab==='azi'&&r.w&&+r.w.waist===82.5,'se notează și rămâi pe Azi',[r.tab,r.w]);
  assert(/^Pulsul de dimineață/.test(r.card.trim()),'dimineața mai cere doar pulsul',r.card);
  r=await p.evaluate(function(){formOpen(1);var x=!!document.getElementById('formWaist');document.getElementById('formPulse').value='68';formSave();return {x:x,h:formHist(),card:(document.querySelector('#azi-content .coach-card')||{}).innerText||'',fin:localStorage.getItem('form_done')};});
  assert(!r.x&&r.h.pulse[0].v===68&&!/Pulsul/.test(r.card)&&r.fin===null,'pulsul singur; verificarea de la capăt rămâne',r);await p.context().close();
  // întâi pulsul: apoi rămâne doar talia
  p=await open({now:'2026-10-06T09:00:00',days:['2026-10-05']});
  r=await p.evaluate(function(){formOpen(1);document.getElementById('formPulse').value='62';formSave();var c=document.querySelector('#azi-content .coach-card').innerText;formOpen(1);return {c:c,p:!!document.getElementById('formPulse'),w:!!document.getElementById('formWaist'),t:document.getElementById('toast').innerText};});
  assert(/^Mai rămâne talia/.test(r.c.trim())&&!r.p&&r.w&&/Mai rămâne talia/.test(r.t),'după puls: doar talia',r);await p.context().close();
  // programul făcut cu trei săptămâni înainte de primul antrenament
  p=await open({now:'2026-10-13T09:00:00',start:'2026-09-21',days:['2026-10-12']});r=await see(p,'inceput-tarziu');
  assert(/^De unde pornești/.test(r.card),'se numără de la primul antrenament',r.card);await p.context().close();
  p=await open({now:'2026-10-06T18:00:00',days:['2026-10-05']});
  r=await p.evaluate(function(){formBaseNo();return [(document.querySelector('#azi-content .coach-card')||{}).innerText||'',BACKUP_KEYS.indexOf('form_base_no')>=0];});
  assert(!/pornești/.test(r[0])&&r[1],'„Sar peste”: nu mai întreabă, și în copie',r);await p.context().close();
  p=await open({now:'2026-10-20T18:00:00',days:W1.concat(['2026-10-12','2026-10-14','2026-10-16','2026-10-19'])});r=await see(p,'dupa-doua-saptamani');
  assert(!/pornești/.test(r.card),'după două săptămâni nu mai vine',r.card);await p.context().close();
  p=await open({now:'2026-10-06T09:00:00',days:['2026-10-05'],lang:'en',w:320,h:568});await p.waitForTimeout(150);r=await see(p,'en-baza');
  assert(/Where you’re starting from/.test(r.card)&&!/[ăâîșț]/.test(r.card),'engleza: de unde pornești',r.card);await p.context().close();

  await browser.close();done();
})().catch(function(e){console.log(e);process.exit(1);});
