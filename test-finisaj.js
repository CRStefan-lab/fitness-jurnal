// Verificările v220, trecerea de finețe (ownerul, 23 dec 2026: „o trecere de finețe, aceleași spații, iconițe și mișcări peste tot”).
// Ce se păzește, pe toate ecranele din Plan, Progres, Nutriție, Setări și Jurnal, nu doar pe cele de azi:
//   - ecranele de detaliu au același antet: butonul de întoarcere, desenul, numele și un rând mic, lipit de marginea de sus;
//   - deasupra fiecărei secțiuni e aceeași distanță (22 px; 16 px sub antet sau sub vorba antrenorului), pusă din CSS, nu pe fiecare rând;
//   - nicio literă sub 13 px (în afara desenelor), nimic nu iese din ecran, cel mult un buton plin;
//   - foile care doar se închid au „Gata” cu chenar, nu plin; săptămâna și luna alunecă în partea în care mergi.
//   node test-finisaj.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
// [nume, cum se deschide, are antetul ecranelor de detaliu]
var SCR=[
  ['Plan',function(){showTab('program');},0],['Exercițiile mele',function(){planGo('ex');},1],['O zi din plan',function(){planGo('main');planDay(1);},1],['Zilele mele',function(){planGo('main');planOpenZile();},1],
  ['Verificarea planului',function(){planGo('main');planCheckSheet();},1],['O propunere',function(){vfStep(1);},1],['Săptămâna, zi cu zi',function(){vfAll();vfOpen(1);},1],
  ['Progres',function(){showTab('progres');progGo('main');},0],['Toate exercițiile',function(){progGo('all');},1],['Un exercițiu',function(){progSt.ex='Goblet squat';progGo('ex');},1],['Greutatea',function(){progGo('greutate');},1],
  ['Măsurători',function(){progGo('masuratori');},1],['Poze',function(){progGo('poze');},1],['Forma ta',function(){progGo('forma');},1],['Repere',function(){progGo('repere');},1],
  ['Harta',function(){progGo('harta');},1],['Forță estimată',function(){progGo('forta');},1],['Procent de grăsime',function(){progGo('grasime');},1],
  ['Jurnal',function(){progGo('main');showTab('istoric');changeWeek(-1);},1],
  ['Nutriție',function(){showTab('nutritie');nutGo('main');},0],['Datele mele',function(){nutGo('body');},1],['Țintele mele',function(){nutGo('tinte');},1],['Cifrele pe larg',function(){nutGo('vechi');},1],
  ['Setări',function(){nutGo('main');showTab('setari');setGo('main');},1],['Culori',function(){setGo('culori');},1],['Pauza dintre seturi',function(){setGo('pauza');},1],['Memento-uri',function(){setGo('memento');},1],['Copie de siguranță',function(){setGo('copie');},1],['Starea aplicației',function(){setGo('despre');},1]
];
function seed(o){
  localStorage.clear();var S=function(k,v){localStorage.setItem(k,v);};
  S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',o.lang||'ro');S('app_mode',o.dark?'dark':'light');S('kp_used','1');S('adv_mode','1');
  S('legacy_program','1');S('program_cycle_start','2026-11-02');S('user_profile',JSON.stringify({sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1}));
  var st={version:1,rows:[]};
  ['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026'].forEach(function(d,i){
    var p=d.split('.'),t=+new Date(+p[2],p[1]-1,+p[0],18,30);
    ['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'].forEach(function(nm){for(var s=1;s<=3;s++){t+=150000;st.rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:nm,set:s,reps:9,kg:12+2*i,note:s===1&&i===4?'PR:kg':'',ts:t,sts:t});}});
    st.rows.push({type:'masuratoare',date:d,day:'',note:'',weight:84-i*0.3,waist:92-i,neck:39,chest:102,biceps:35,thigh:58,calf:38,hip:98,ts:t+5});
  });
  S('fitness_jurnal_v1',JSON.stringify(st));
}
function look(){
  var v=function(e){return e.offsetParent!==null&&e.getClientRects().length>0;},sec=document.querySelector('.sec.act'),o={};
  var all=[].filter.call(sec.querySelectorAll('*'),v);
  o.over=document.documentElement.scrollWidth-innerWidth;
  o.small=[];all.forEach(function(e){if(e.closest('svg,[data-noi18n].rest-diag'))return;var own=[].some.call(e.childNodes,function(n){return n.nodeType===3&&n.data.trim();});if(own&&parseFloat(getComputedStyle(e).fontSize)<13)o.small.push((e.className||e.tagName)+':'+e.textContent.trim().slice(0,30));});
  // plin = butonul mare de pe ecran (pastilele alese, `on`, sunt răspunsuri, nu butoane)
  o.full=all.filter(function(e){return e.matches('.rb-primary,.btn-acc');}).length;
  var heads=all.filter(function(e){return e.matches('.rb-head');}),h=heads[0];
  o.heads=heads.length;
  if(h){var hr=h.getBoundingClientRect(),h1=h.querySelector('h1');o.head={top:Math.round(hr.top+scrollY),left:Math.round(hr.left),w:Math.round(hr.width),back:!!h.querySelector('.rb-back'),h1:h1?h1.innerText.trim():'',px:h1?getComputedStyle(h1).fontSize:'',small:!!h.querySelector('.rb-ttl small'),ico:!!h.querySelector('.rb-ttl svg'),icoW:h.querySelector('.rb-ttl svg')?h.querySelector('.rb-ttl svg').getBoundingClientRect().width:0};}
  o.labs=all.filter(function(e){return e.matches('.rb-lab');}).map(function(e){return {p:parseFloat(getComputedStyle(e).paddingTop),inl:!!e.style.paddingTop,first:!!(e.previousElementSibling&&e.previousElementSibling.matches('.rb-head,.rb-coach')),t:e.innerText.trim().slice(0,24)};});
  return o;
}
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||760},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:o.move?'no-preference':'reduce'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date('2026-12-08T18:40:00+02:00')});
    await page.goto('http://app.local/index.html');await page.evaluate(seed,o);await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&document.getElementById('azi-content').innerHTML.length>50;});
    return {page:page,ctx:ctx};
  }
  async function screens(o){
    var a=await open(o),page=a.page,tag='['+(o.w||375)+(o.lang?' '+o.lang:'')+(o.dark?' închis':'')+'] ',px={},ico={};
    for(var i=0;i<SCR.length;i++){
      var s=SCR[i];await page.evaluate(s[1]);await page.waitForTimeout(40);await page.evaluate(function(){window.scrollTo(0,0);});
      var r=await page.evaluate(look),n=tag+s[0]+': ';
      if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,(o.w||375)+(o.lang||'')+(o.dark?'d':'')+'-'+('0'+i).slice(-2)+'.png'),fullPage:true});}
      assert(r.over<=0,n+'nimic nu iese din ecran',r.over);
      assert(!r.small.length,n+'nicio literă sub 13 px',r.small.slice(0,4));
      assert(r.full<=1,n+'cel mult un buton plin',r.full);
      if(s[2]){
        assert(r.heads===1&&r.head.back&&r.head.ico&&r.head.h1&&r.head.small,n+'antetul: întoarcerea, desenul, numele și rândul mic',r.head);
        if(r.head){assert(r.head.top===0&&r.head.left===0&&r.head.w===(o.w||375),n+'antetul e lipit sus și ține toată lățimea',r.head);px[r.head.px]=1;ico[r.head.icoW]=1;}
      }else assert(r.heads===0,n+'ecranul principal începe cu antrenorul, fără antet de detaliu',r.heads);
      assert(r.labs.every(function(l){return !l.inl&&l.p===(l.first?16:22);}),n+'aceeași distanță deasupra fiecărei secțiuni',r.labs.filter(function(l){return l.inl||l.p!==(l.first?16:22);}));
    }
    assert(Object.keys(px).length===1,tag+'titlurile au toate aceeași mărime',px);
    assert(Object.keys(ico).length===1,tag+'desenele din antet au toate aceeași mărime',ico);
    assert(!page.errs.length,tag+'fără erori',page.errs);await a.ctx.close();
  }
  async function foi(){
    var a=await open({}),page=a.page;
    var F=[['Mișcarea săptămânii','moveSheet()'],['Cifrele mele','showTab("nutritie");nutNumsSheet()'],['De ce aceste repere?','nutWhySheet()'],['Zilele de cântar','nutDaysSheet()'],['Obiectiv','showTab("program");planGoalSheet()'],['Săptămâna din program','wkSheet()'],['Cum e făcut programul','planWhySheet()']];
    for(var i=0;i<F.length;i++){
      await page.evaluate(function(c){if(document.getElementById('aziSheet').classList.contains('show'))closeAziSheet(true);(0,eval)(c);},F[i][1]);
      var r=await page.evaluate(function(){var m=document.getElementById('aziSheet'),v=function(e){return e.offsetParent!==null;};return {full:[].filter.call(m.querySelectorAll('.rb-primary,.btn-acc'),v).length,ghost:[].filter.call(m.querySelectorAll('.btn-ghost'),v).length};});
      assert(r.full===0&&r.ghost===1,'foaia „'+F[i][0]+'” doar se închide: un singur „Gata”, cu chenar',r);
    }
    // corectarea unui set: greutatea întâi, ca peste tot
    await page.evaluate(function(){closeAziSheet(true);showTab('istoric');changeWeek(-1);document.querySelector('.hist-set:not(.add)').click();});
    var e=await page.evaluate(function(){var m=document.getElementById('editModal'),i=[].map.call(m.querySelectorAll('input'),function(x){return x.id;});return {i:i,full:m.querySelectorAll('.rb-primary').length,del:!document.getElementById('editDel').hidden,t:document.getElementById('editTtl').textContent,sub:document.getElementById('editSub').textContent};});
    assert(e.i.join()==='editKg,editReps'&&e.full===1&&e.del&&e.t==='Setul 1'&&/· marți, 1 decembrie$/.test(e.sub),'corectarea unui set: „kg × repetări”, un buton plin, „Șterg setul” la vedere',e);
    await page.fill('#editKg','21');await page.fill('#editReps','8');await page.press('#editReps','Enter');
    var w=await page.evaluate(function(){return loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date==='01.12.2026'&&r.exercise==='Goblet squat'&&r.set===1;})[0];});
    assert(+w.kg===21&&+w.reps===8,'corectarea se salvează la locul ei',w);
    // Jurnalul: fără zerouri, iar comparația abia când săptămâna s-a încheiat
    var j=await page.evaluate(function(){var x=function(){return document.getElementById('weekSummary').innerText;},o=[x()];changeWeek(1);o.push(x());return o;});
    assert(/^15 seturi · la fel ca săptămâna dinainte$/.test(j[0])&&j[1]==='','rândul săptămânii: doar ce ai făcut, fără „0 bife”',j);
    var part=await page.evaluate(function(){var st=loadStore();st.rows.push({type:'antrenament',date:'08.12.2026',day:'MARȚI',exercise:'Goblet squat',set:1,reps:9,kg:20,note:'',ts:Date.now(),sts:Date.now()});saveStore(st);renderHistoric();return document.getElementById('weekSummary').innerText;});
    assert(part==='1 set','săptămâna în curs nu se compară cu una întreagă',part);
    // ce s-a mutat e la un pas
    var p=await page.evaluate(function(){showTab('setari');setGo('main');var m=document.getElementById('set-content').innerText;setGo('pauza');var s=document.getElementById('setPauza').innerText;showTab('progres');progGo('main');return {m:m,s:s,next:document.querySelectorAll('.rz-next').length};});
    assert(/Pauza dintre seturi\s+[^\n]*cu sunet la sfârșit/.test(p.m)&&p.m.indexOf('Sună și cu ecranul stins')<0&&p.s.indexOf('Sună și cu ecranul stins')>=0&&p.s.indexOf('Sunet la sfârșitul pauzei')>=0,'sunetele pauzei stau într-un singur loc, la „Pauza dintre seturi”');
    assert(p.next<=1,'rezumatele: un singur rând cu ce urmează',p.next);
    assert(!page.errs.length,'foile: fără erori',page.errs);await a.ctx.close();
  }
  async function alunecă(){
    var a=await open({move:1}),page=a.page;
    var r=await page.evaluate(function(){
      var L=[],f=Element.prototype.animate;Element.prototype.animate=function(k){if(k[0]&&/translateX/.test(k[0].transform||''))L.push([(this.className||this.id)+'',k[0].transform]);return f.apply(this,arguments);};
      var o={},run=function(n,fn){L=[];fn();o[n]=L.slice();};
      showTab('program');run('plan',function(){planWeek(8);});run('planAcelasi',function(){planWeek(8);});
      showTab('progres');progGo('main');run('luna',function(){progMonth(-1);});showTab('istoric');run('jurnal',function(){changeWeek(-1);});return o;});
    assert(r.plan.length>=7&&r.plan.every(function(x){return x[1]==='translateX(18px)';}),'Plan: săptămâna următoare vine din dreapta',r.plan);
    assert(!r.planAcelasi.length,'Plan: aceeași săptămână nu se mișcă',r.planAcelasi);
    assert(r.luna.length===1&&r.luna[0][1]==='translateX(-18px)','Progres: luna dinainte vine din stânga',r.luna);
    assert(r.jurnal.length===1&&r.jurnal[0][1]==='translateX(-18px)','Jurnal: săptămâna dinainte vine din stânga',r.jurnal);
    await a.ctx.close();
  }
  var L=[screens({}),screens({w:320,h:568,lang:'en'}),screens({w:360,h:640,dark:1}),screens({w:412,h:915}),foi(),alunecă()];
  await Promise.all(L.map(function(p){return p.catch(function(e){fail++;console.log('  ✗ '+e.message);});}));
  await browser.close();
  console.log('\n'+(fail?'✗ ':'✓ ')+pass+' verificări trecute, '+fail+' picate');
  process.exit(fail?1:0);
})();
