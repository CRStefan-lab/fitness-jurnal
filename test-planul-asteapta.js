// Verificările „Planul te așteaptă” (v221) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// O săptămână fără niciun antrenament nu se numără din cele 8, iar după o pauză Azi, Antrenamentul și Planul spun același lucru.
//   node test-planul-asteapta.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// Verifică: o săptămână goală (rămâi la 4, „Bine ai revenit”), pauza lungă (revenirea spusă la fel pe cele trei ecrane, tot
// săptămâna 4), pauza în locul săptămânii ușoare (ciclul nou), pornirea pe un telefon care avea deja jurnal (trecutul nu se
// renumerotează, seturile vechi nu primesc marcajul săptămânii ușoare), copia fără cheia nouă; plus greșelile mici:
// „Plank + Dead bug” pornește de la țintă, „Iei o ganteră” la goblet, Planul fără bară pentru cine n-are bară; ro + en.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Test',emphasis:'echilibrat'};

(async function(){
  var browser=await pw.chromium.launch();
  // o = {now, weeks: [lunile ISO în care a lucrat], from: plan_wait_from, lang, mode, w, h, gear, prof}
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];
    page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now)});
    await page.goto('http://app.local/privacy.html');
    await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[];
      var z=function(n){return String(n).padStart(2,'0');};
      a.weeks.forEach(function(iso){
        var m=iso.split('-');
        prog.schedule.forEach(function(d,i){
          var ex=prog.exercises[d.exDay||d];if(!ex||!ex.list.some(function(e){return e.star;}))return;
          var dt=new Date(+m[0],m[1]-1,+m[2]+i);
          ex.list.forEach(function(e){for(var s=1;s<=e.sets;s++)rows.push({date:z(dt.getDate())+'.'+z(dt.getMonth()+1)+'.'+dt.getFullYear(),day:['LUNI','MARTI','MIERCURI','JOI','VINERI','SAMBATA','DUMINICA'][i],type:'antrenament',exercise:e.name,set:s,reps:10,kg:8,note:'',ts:+dt});});
        });
      });
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      ['onboarding_done','installHintDismissed','kp_used'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.from)localStorage.setItem('plan_wait_from',a.from);
      if(a.gear)localStorage.setItem('gear_load',JSON.stringify(a.gear));
    },Object.assign({prof:PROF},o));
    await page.goto('http://app.local/index.html');
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof planBack==='function';});
    await page.clock.runFor(900);
    page.o=o;return page;
  }
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(60);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  // ce spun cele trei ecrane
  async function say(page,n){
    var out={};
    out.azi=await page.evaluate(function(){showTab('azi');return document.querySelector('#azi-content .rb-say').innerText.trim();});
    await page.clock.runFor(500);await shot(page,n+'-1-azi');
    out.lbl=await page.evaluate(function(){return document.getElementById('azi-content').innerText;});
    out.lista=await page.evaluate(function(){showTab('lista');return document.querySelector('#lista-content .rb-lead').innerText.trim();});
    await page.clock.runFor(500);await shot(page,n+'-2-antrenamentul');
    out.top=await page.evaluate(function(){return document.querySelector('#lista-content .rb-wklink').innerText.trim();});
    out.foaie=await page.evaluate(function(){wkSheet();return document.getElementById('aziSheet').innerText;});
    await page.clock.runFor(500);await shot(page,n+'-3-saptamana');
    out.plan=await page.evaluate(function(){closeAziSheet(true);showTab('program');return document.querySelector('.rb-wkcap').innerText.trim();});
    out.now=await page.evaluate(function(){return document.querySelector('.rb-wkb.now').innerText.trim();});
    await page.evaluate(function(){document.querySelector('.rb-wks').scrollIntoView({block:'center'});});
    await page.clock.runFor(500);await shot(page,n+'-4-plan');
    out.ci=await page.evaluate(function(){return getCycleInfo();});
    assert(!page.errs.length,n+': fără erori',page.errs);
    return out;
  }
  // Săptămânile: 07.09, 14.09, 21.09 = 1–3; 28.09 = 4; 05.10 = 5; … 26.10 = 8 (după calendar)
  var W=['2026-09-07','2026-09-14','2026-09-21'];

  async function gol(){
    var p=await open({now:'2026-10-05T18:00:00',weeks:W,from:'2026-09-07'}),s=await say(p,'gol');
    assert(s.ci.week===4&&s.now==='4','o săptămână goală: tot săptămâna 4',s.ci);
    assert(s.azi==='Bine ai revenit. Planul a așteptat: continuăm cu săptămâna 4.','Azi: bine ai revenit',s.azi);
    assert(s.lista===s.azi,'Antrenamentul spune la fel',s.lista);
    assert(/Săptămâna 4 din 8/.test(s.top),'sus pe listă: săptămâna 4',s.top);
    assert(/săptămânile fără antrenament nu se numără din cele 8/.test(s.foaie),'foaia săptămânii explică',s.foaie);
    assert(/^Crești/.test(s.plan),'Plan: săptămâna de creștere',s.plan);
    await p.context().close();
  }
  async function pauza(){
    var p=await open({now:'2026-10-19T18:00:00',weeks:W,from:'2026-09-07'}),s=await say(p,'pauza');
    assert(s.ci.week===4&&s.ci.held,'după trei săptămâni goale: tot 4, iar revenirea nu se numără',s.ci);
    assert(/^(Ai făcut o pauză|Bine ai revenit\. Pornim)/.test(s.azi)&&s.lista===s.azi,'aceeași frază pe Azi și pe Antrenamentul',[s.azi,s.lista]);
    assert(/^Revii după pauză/.test(s.plan),'Plan: revii după pauză',s.plan);
    assert(!/Crești după cum|întâi repetări/.test(s.foaie),'foaia săptămânii nu spune „crești”',s.foaie);
    assert(/Încă o săptămână de revenire\. Apoi continui cu săptămâna 4/.test(s.foaie),'… și ce urmează',s.foaie);
    // al doilea ecran al săptămânii viitoare: 5 vine abia după revenire
    var mon=await p.evaluate(function(){return isoOfDate(planMonday(5));});
    assert(mon==='2026-11-09','săptămâna 5 în Plan: după revenire și săptămâna 4',mon);
    // „Merg direct pe greutățile de dinainte”: săptămâna se numără, fraza e „bine ai revenit”
    var sk=await p.evaluate(function(){showTab('azi');returnSkip();return [document.querySelector('#azi-content .rb-say').innerText.trim(),getCycleInfo()];});
    assert(/^Bine ai revenit/.test(sk[0])&&sk[1].week===4&&!sk[1].held,'direct pe greutățile vechi: săptămâna 4, numărată',sk);
    await p.context().close();
  }
  async function usoara(){
    var all=['2026-09-07','2026-09-14','2026-09-21','2026-09-28','2026-10-05','2026-10-12','2026-10-19'];
    var p=await open({now:'2026-11-02T18:00:00',weeks:all,from:'2026-09-07'}),s=await say(p,'usoara');
    assert(s.ci.cycle===2&&s.ci.week===1,'săptămâna 8 goală: începe ciclul 2',s.ci);
    assert(/^Bine ai revenit\. Pauza a ținut loc de săptămână ușoară/.test(s.azi)&&s.lista===s.azi,'fraza spune de ce',[s.azi,s.lista]);
    assert(!/Săptămâna trecută a fost cea ușoară/.test(s.foaie),'foaia nu spune că săptămâna trecută a fost ușoară',s.foaie);
    await p.context().close();
  }
  async function vechi(){
    // telefon cu jurnal de dinainte: săptămâna goală 28.09 s-a numărat atunci; acum e 02.11, a lucrat în rest
    var all=['2026-09-07','2026-09-14','2026-09-21','2026-10-05','2026-10-12','2026-10-19','2026-10-26'];
    var p=await open({now:'2026-11-02T10:00:00',weeks:all});
    var r=await p.evaluate(function(){return {from:localStorage.getItem('plan_wait_from'),ci:getCycleInfo(),dl:loadStore().rows.filter(function(x){return x.dl;}).map(function(x){return x.date;}).filter(function(d,i,a){return a.indexOf(d)===i;})};});
    assert(r.from==='2026-11-02','se aplică de la săptămâna de acum',r.from);
    assert(r.ci.cycle===2&&r.ci.week===1,'trecutul nu se renumerotează',r.ci);
    assert(r.dl.length===3&&r.dl.every(function(d){return /\.10\.2026$/.test(d)&&+d.slice(0,2)>=26;}),'săptămâna 8 veche primește marcajul ei, ca înainte',r.dl);
    await p.context().close();
    // era plecat când a venit versiunea nouă: planul îl așteaptă de unde l-a lăsat
    p=await open({now:'2026-10-19T18:00:00',weeks:W});
    r=await p.evaluate(function(){return {from:localStorage.getItem('plan_wait_from'),ci:getCycleInfo(),bk:BACKUP_KEYS.indexOf('plan_wait_from')>=0};});
    assert(r.from==='2026-09-28'&&r.ci.week===4,'plecat la actualizare: prima săptămână goală',r);
    assert(r.bk,'cheia e în copia de siguranță');
    // o săptămână notată în urmă se numără din nou
    var c=await p.evaluate(function(){addRow({date:'29.09.2026',day:'MARTI',type:'antrenament',exercise:sessList()[0].name,set:1,reps:8,kg:8,note:''});return getCycleInfo();});
    assert(c.week===5,'„am făcut-o, dar n-am notat”: săptămâna intră la loc',c);
    await p.context().close();
  }
  async function engleza(){
    var p=await open({now:'2026-10-05T18:00:00',weeks:W,from:'2026-09-07',lang:'en',mode:'dark',w:320,h:568});
    await p.waitForTimeout(80);
    var s=await say(p,'en');
    s.azi=await p.evaluate(function(){showTab('azi');return new Promise(function(r){Promise.resolve().then(function(){r(document.querySelector('#azi-content .rb-say').innerText.trim());});});});
    assert(/^Welcome back\. Your plan waited for you: we carry on with week 4\.$/.test(s.azi.replace(/\s+/g,' ')),'engleza, Azi',s.azi);
    var f=await p.evaluate(function(){wkSheet();return new Promise(function(r){Promise.resolve().then(function(){r(document.getElementById('aziSheet').innerText);});});});
    assert(!/[ăâîșț]/i.test(f),'engleza, foaia săptămânii',f);
    await p.context().close();
    p=await open({now:'2026-10-19T18:00:00',weeks:W,from:'2026-09-07',lang:'en'});await p.waitForTimeout(80);
    f=await p.evaluate(function(){wkSheet();return new Promise(function(r){Promise.resolve().then(function(){var t=document.getElementById('aziSheet').innerText;closeAziSheet(true);showTab('program');setTimeout(function(){r(t+' | '+document.querySelector('.rb-wkcap').innerText);},0);});});}).catch(function(e){return String(e);});
    assert(!/[ăâîșț]/i.test(f)&&/Back after a break/.test(f),'engleza, revenirea',f);
    await p.context().close();
  }
  async function mici(){
    // zi fără antrenament: „Plank + Dead bug” pornește de la ținta lui și se salvează din prima
    var p=await open({now:'2026-10-06T18:00:00',weeks:[],gear:{bars:[{id:'b1',name:'Bara mare',kg:20}],handle:0,plates:[20,10,5,2.5,1.25],dbStep:1}});
    var r=await p.evaluate(function(){
      var i=sessList().findIndex(function(e){return /Dead bug/.test(e.name);});if(i<0)return {i:i,l:sessList().map(function(e){return e.name;})};
      openSession(i);var v=sessCtx().v.reps;sessSave();
      return {i:i,v:v,saved:loadStore().rows.filter(function(x){return x.type==='antrenament';}).length};
    });
    assert(r.v===30&&r.saved===1,'Plank + Dead bug: pornește de la 30 și se salvează',r);
    // Planul nu pomenește bara sau discurile când n-ai
    var t=await p.evaluate(function(){closeSession();showTab('program');return [].slice.call(document.querySelectorAll('.rb-prow')).filter(function(x){return /Echipament/.test(x.innerText);})[0].innerText;});
    assert(/gantere fixe/.test(t)&&!/bara de|disc/.test(t),'Plan → Echipament: fără bară și discuri',t);
    await p.context().close();
    // goblet = o singură ganteră; la două gantere rămâne perechea
    p=await open({now:'2026-10-05T18:00:00',weeks:W,from:'2026-09-07',gear:{bars:[{id:'b1',name:'Bara mare',kg:20}],handle:0,plates:[20,10,5,2.5,1.25],dbStep:1}});
    r=await p.evaluate(function(){
      var o={};sessList().forEach(function(e,i){if(!isDumbbellEx(e))return;openSession(i);var x=document.getElementById('ssPlRow');if(x)o[oneDbEx(e)?'one':'two']=x.innerText.split('\n')[0];});return o;
    });
    assert(/^Iei o ganteră de/.test(r.one||''),'goblet: o ganteră',r);
    assert(!r.two||/^Iei perechea de/.test(r.two),'două gantere: perechea',r);
    await p.context().close();
  }
  await Promise.all([gol(),pauza(),usoara(),vechi(),engleza(),mici()]);
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  if(fail)process.exit(1);
})().catch(function(e){console.log('EROARE',e);process.exit(1);});
