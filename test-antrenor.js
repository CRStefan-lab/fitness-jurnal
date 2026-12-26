// Verificările antrenorului — rulează aplicația adevărată (index.html) într-un browser fără ecran și verifică
// ce propune antrenorul în situații fixe: săptămânile 1–8, „cât de greu a fost", săptămâna ușoară, ciclul 2,
// durerea, energia mică, exercițiile fără greutate, accesoriile, sub minimul de repetări, aparatele și cablul. Codul aplicației nu se atinge.
//   node test-antrenor.js            (are nevoie de Playwright cu Chromium)
// Ziua „de azi" e fixată (joi, 3 decembrie 2026), deci rezultatele nu depind de data rulării.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările antrenorului nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-03T10:00:00';
var pass=0,fail=0,fails=[];
function assert(c,msg,got){if(c){pass++;}else{fail++;fails.push(msg+(got!==undefined?'  → primit: '+JSON.stringify(got):''));console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}

var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
// Profiluri: sală (exerciții cu gantere/bară) și fără echipament (exerciții fără greutate)
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'masa',morningRoutine:true,name:'Test',emphasis:'echilibrat'};
var BW={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'bodyweight',hasBara:false,days:3,goal:'recomp',morningRoutine:true,name:'Test',emphasis:'echilibrat'};

// date relative la „azi" (3.12.2026)
function ro(daysAgo){var d=new Date(2026,11,3-daysAgo);return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();}
function iso(daysAgo){var d=new Date(2026,11,3-daysAgo);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function sets(name,daysAgo,kg,reps,n,extra){var a=[];for(var s=1;s<=(n||3);s++)a.push(Object.assign({type:'antrenament',date:ro(daysAgo),day:'LUNI',exercise:name,set:s,reps:reps,kg:kg,note:''},extra||{}));return a;}
function rir(name,daysAgo,v){return {type:'rir',date:ro(daysAgo),day:'LUNI',exercise:name,set:'',reps:'',kg:'',note:v};}

(async function(){
  var browser=await pw.chromium.launch();
  var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO'});
  await ctx.route('http://app.local/**',function(r){
    var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
    if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
    r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
  });
  await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
  var page=await ctx.newPage(),errors=[];
  page.on('pageerror',function(e){errors.push(e.message);});
  page.on('dialog',function(d){d.dismiss().catch(function(){});});
  await page.clock.install({time:new Date(NOW)});
  await page.goto('http://app.local/index.html');

  // Pregătește o stare (profil + program generat + jurnal + chei) și reîncarcă aplicația
  async function setup(o){
    await page.evaluate(function(o){
      localStorage.clear();
      var prog=ProgramGenerator.generateProgram(o.profile);
      // un accesoriu mic, anume (antrenorul nu-l mai pune singur în programul de sală): regulile accesoriilor se verifică pe el
      if(o.profile.equipment==='gym')prog.exercises.luni.list.push({star:false,name:'Ridicări laterale cu gantere',sets:3,target:'12–15'});
      localStorage.setItem('user_profile',JSON.stringify(o.profile));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:o.rows||[]}));
      Object.keys(o.keys||{}).forEach(function(k){localStorage.setItem(k,o.keys[k]);});
    },o);
    await page.reload();
    await page.waitForFunction(function(){return typeof getRecommendation==='function'&&typeof exercises==='object';});
  }
  // Exercițiile din program: [{name, sets, target, star}]
  async function listEx(){
    return page.evaluate(function(){var a=[];Object.keys(exercises).forEach(function(dk){(exercises[dk].list||[]).forEach(function(e){a.push({name:e.name,sets:e.sets,target:e.target,star:!!e.star});});});return a;});
  }
  async function rec(name,week,sets){
    return page.evaluate(function(a){var r=getRecommendation(a[0],a[1],a[2],true);return r?{action:r.action,target:r.target}:null;},[name,week,sets]);
  }
  async function acc(name){
    return page.evaluate(function(n){var m=null;Object.keys(exercises).forEach(function(dk){(exercises[dk].list||[]).forEach(function(e){if(e.name===n)m=e;});});var a=getAccessoryRec(n,m);return a?{type:a.type,target:a.targetStr}:null;},name);
  }

  // ── Programul de sală: exercițiul de bază și un accesoriu din aceeași zi
  await setup({profile:GYM});
  var all=await listEx();
  var STAR=all.filter(function(e){return e.star&&/gantere/i.test(e.name)&&/(\d+)[–-](\d+)/.test(e.target);})[0];
  var ACC=all.filter(function(e){return !e.star&&/Ridicări laterale cu gantere/.test(e.name);})[0];
  assert(!!STAR,'programul de sală are un exercițiu de bază cu gantere și interval de repetări');
  assert(!!ACC,'programul de sală are ridicări laterale cu gantere ca accesoriu');
  var N=STAR.name,S=STAR.sets,mm=STAR.target.match(/(\d+)[–-](\d+)/),MIN=+mm[1],MAX=+mm[2];
  console.log('Exercițiul de bază: '+N+' ('+S+' seturi × '+STAR.target+'); accesoriul: '+ACC.name+' ('+ACC.target+')');
  var mid=MIN; // la minimul intervalului, ca +2 repetări să nu se lovească de maxim

  section('Prima dată și săptămânile 1–2 (ciclul 1)');
  var r=await rec(N,3,S);
  assert(r&&r.action==='start','fără istoric → găsești greutatea de start',r);
  await setup({profile:GYM,rows:sets(N,3,20,mid,S)});
  r=await rec(N,1,S);assert(r&&r.action==='stabilize'&&r.target.indexOf('20 kg × '+mid)===0,'săpt. 1: aceeași greutate și repetări',r);
  r=await rec(N,2,S);assert(r&&r.action==='stabilize'&&r.target.indexOf('20 kg × '+mid)===0,'săpt. 2: aceeași greutate și repetări',r);

  section('Săptămânile 3–6: repetări până la capătul de sus, apoi greutate (v168: după cum îți merge)');
  function rirN(name,daysAgo,v){return {type:'rir',date:ro(daysAgo),day:'LUNI',exercise:name,set:'',reps:v,kg:'',note:v>=4?'easy':v<=0?'hard':'ok'};}
  var exp=await page.evaluate(function(a){return Coach.jumpPlan(20,a[1],1,a[0],a[1],null);},[MIN,MAX]);
  for(var wk=3;wk<=6;wk++){
    await setup({profile:GYM,rows:sets(N,3,20,mid,S)});
    r=await rec(N,wk,S);assert(r&&r.action==='add_rep'&&r.target==='20 kg × '+Math.min(mid+2,MAX)+' rep','săpt. '+wk+': +2 repetări la aceeași greutate (cel mult maximul)',r);
    await setup({profile:GYM,rows:sets(N,3,20,MAX,S)});
    r=await rec(N,wk,S);assert(r&&r.action==='add_kg'&&r.target==='21 kg × '+exp.reps+' rep','săpt. '+wk+': la capătul de sus → +1 kg, cu repetările care ies ('+exp.reps+')',r);
  }
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat([rir(N,3,'hard')])});
  r=await rec(N,4,S);assert(r&&r.action==='add_rep'&&r.target==='20 kg × '+(mid+1)+' rep','„la limită" (răspuns vechi) cu repetările făcute → o repetare în plus, nu pe loc',r);
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat([rirN(N,3,4)])});
  r=await rec(N,5,S);assert(r&&r.action==='add_rep'&&r.target==='20 kg × '+Math.min(mid+3,MAX)+' rep','4+ în rezervă → +3 repetări',r);
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat([rirN(N,3,1)])});
  r=await rec(N,6,S);assert(r&&r.action==='add_rep'&&r.target==='20 kg × '+(mid+1)+' rep','1 în rezervă → +1 repetare',r);

  section('Săptămâna 7: un set în plus; săptămâna 8: săptămâna ușoară');
  await setup({profile:GYM,rows:sets(N,3,20,mid,S)});
  r=await rec(N,7,S);assert(r&&r.action==='add_set'&&r.target.indexOf((S+1)+' seturi')>0,'săpt. 7: '+(S+1)+' seturi, aceleași greutăți',r);
  r=await rec(N,8,S);
  var dlS=Math.max(1,Math.round(S*0.5));
  assert(r&&r.action==='deload'&&r.target.indexOf('18 kg × '+mid+' rep')===0&&r.target.indexOf('fă doar '+dlS+' din '+S)>0,'săpt. 8: 90% din greutate (18 kg), '+dlS+' din '+S+' seturi',r);

  section('Săptămâna ușoară cerută și ciclul 2');
  await setup({profile:GYM,rows:sets(N,3,20,mid,S),keys:{manual_deload_until:iso(-4)}});
  r=await rec(N,4,S);assert(r&&r.action==='deload'&&r.target.indexOf('18 kg')===0,'săptămâna ușoară acceptată bate săptămâna din program',r);
  // ciclul 2: ultima ședință normală 20 kg, apoi o ședință de deload la 16 kg (dl:1) — revenirea pornește de la 20
  await setup({profile:GYM,rows:sets(N,10,20,mid,S).concat(sets(N,3,16,mid,S,{dl:1})),keys:{cycles_completed:'1'}});
  r=await rec(N,1,S);assert(r&&r.action==='stabilize'&&r.target.indexOf('20 kg')===0,'ciclul 2, săpt. 1: revii la greutatea dinainte de deload (20 kg, nu 16)',r);
  r=await rec(N,2,S);assert(r&&r.action==='add_rep'&&r.target.indexOf('20 kg')===0,'ciclul 2, săpt. 2: crești deja',r);

  section('Ținta nu se mișcă în timpul antrenamentului');
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat(sets(N,0,25,MAX,S))});
  r=await rec(N,3,S);assert(r&&r.target==='20 kg × '+Math.min(mid+2,MAX)+' rep','seturile salvate azi nu schimbă ținta de azi',r);

  section('Durere și energie');
  var aff=await page.evaluate(function(n){var z=Analytics.PAIN_ZONES||[];var ids=(Array.isArray(z)?z.map(function(x){return x.id||x;}):Object.keys(z));for(var i=0;i<ids.length;i++){if(Analytics.painAffects(ids[i],volumeInfoFor(n),n))return ids[i];}return null;},N);
  assert(!!aff,'există o zonă de durere care atinge exercițiul de bază',aff);
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat([{type:'durere',date:ro(0),day:'JOI',exercise:aff,set:'',reps:5,kg:'',note:'',ex:N}])});
  r=await rec(N,5,S);assert(r&&r.action==='pain_hold'&&r.target.indexOf('20 kg × '+mid)===0,'durere 5/10 notată azi → aceeași greutate, fără progresie',r);
  var today=[{type:'rating',date:ro(0),day:'JOI',exercise:'sleep',set:'',reps:'',kg:'',note:'3'},{type:'rating',date:ro(0),day:'JOI',exercise:'energy',set:'',reps:'',kg:'',note:'3'}];
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat(today)});
  r=await rec(N,5,S);assert(r&&r.action==='light'&&r.target.indexOf('18 kg × '+mid)===0&&r.target.indexOf('fă doar '+(S-1)+' din '+S)>0,'somn 3 și energie 3 → zi ușoară: 90% (18 kg), un set mai puțin',r);
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat([today[1]])});
  r=await rec(N,5,S);assert(r&&r.action==='energy_hold'&&r.target.indexOf('20 kg × '+mid)===0,'doar energia mică → menții greutatea',r);
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).concat([{type:'daymode',date:ro(0),day:'JOI',exercise:'mode',set:'',reps:'',kg:'',note:'usor'}])});
  r=await rec(N,5,S);assert(r&&r.action==='light','zi ușoară aleasă de tine → 90%',r);

  section('Accesorii (progresie dublă)');
  var am=ACC.target.match(/(\d+)[–-](\d+)/),AMIN=+am[1],AMAX=+am[2];
  await setup({profile:GYM,rows:sets(ACC.name,3,6,AMIN+1,3)});
  var a=await acc(ACC.name);assert(a&&a.type==='in_range'&&a.target===(AMIN+2)+' rep × 6 kg','în interval → +1 repetare',a);
  await setup({profile:GYM,rows:sets(ACC.name,3,6,AMAX,3)});
  a=await acc(ACC.name);var ar=a&&parseInt(a.target,10);
  assert(a&&a.type==='at_max'&&/× 6\.5 kg$/.test(a.target)&&ar>=AMIN&&ar<=AMAX,'la maxim → +0,5 kg (mușchi mic), cu repetările care ies',a);
  await setup({profile:GYM,rows:sets(ACC.name,3,6,AMAX,3),keys:{gear_load:JSON.stringify({bars:[{id:'m',name:'Bara mare',kg:20}],handle:0,dbStep:2})}});
  a=await acc(ACC.name);assert(a&&a.type==='over_top'&&a.target===(AMAX+1)+' rep × 6 kg','gantere fixe din 2 în 2: 6 → 8 kg e prea mult, deci încă o repetare la 6 kg',a);
  await setup({profile:GYM,rows:sets(ACC.name,3,6,AMIN-3,3)});
  a=await acc(ACC.name);assert(a&&a.type==='below_min'&&a.target===(AMIN-1)+' rep × 6 kg','sub minim → aceeași greutate, +2 repetări spre minim',a);
  await setup({profile:GYM,rows:sets(ACC.name,3,6,AMIN+1,3).concat([rir(ACC.name,3,'hard')])});
  a=await acc(ACC.name);assert(a&&a.type==='in_range'&&a.target===(AMIN+2)+' rep × 6 kg','„la limită" → tot o repetare în plus',a);
  await setup({profile:GYM,rows:sets(ACC.name,3,6,AMIN+1,3),keys:{manual_deload_until:iso(-4)}});
  a=await acc(ACC.name);assert(a&&a.type==='deload'&&a.target.indexOf('× 5.5 kg')>0,'săptămâna ușoară → 90% (5,5 kg)',a);

  section('Exerciții fără greutate');
  await setup({profile:BW});
  var bw=(await listEx()).filter(function(e){return e.star&&/(\d+)[–-](\d+)/.test(e.target);})[0];
  assert(!!bw,'programul fără echipament are un exercițiu de bază cu interval');
  var bm=bw.target.match(/(\d+)[–-](\d+)/),BMAX=+bm[2];
  await setup({profile:BW,rows:sets(bw.name,3,0,BMAX-2,bw.sets)});
  r=await rec(bw.name,3,bw.sets);assert(r&&r.action==='add_rep'&&r.target===BMAX+' rep','fără greutate, săpt. 3 → +2 repetări',r);
  await setup({profile:BW,rows:sets(bw.name,3,0,BMAX+3,bw.sets)});
  r=await rec(bw.name,4,bw.sets);assert(r&&r.action==='harder','cu 3 repetări peste interval → treci la varianta mai grea',r);
  r=await rec(bw.name,8,bw.sets);assert(r&&r.action==='deload','săpt. 8 → săptămâna ușoară și fără greutate',r);

  section('Ce vede omul pe ecran');
  await setup({profile:GYM,rows:sets(N,3,20,mid,S),keys:{program_cycle_start:iso(17)}});
  var w=await page.evaluate(function(){return getProgramWeek();});
  assert(w===3,'programul început acum 17 zile (luni, 16.11) → azi e săptămâna 3',w);
  r=await rec(N,w,S);
  var shown=await page.evaluate(function(a){return sessTargetNums({name:a[0],star:true,sets:a[1]});},[N,S]);
  assert(shown&&shown.kg===20&&shown.reps===Math.min(mid+2,MAX),'antrenamentul precompletează ținta: 20 kg × '+Math.min(mid+2,MAX),shown);
  // v187 (ownerul, 7 dec 2026: „3 kg × 10 → fă o repetare în plus, 3 kg × 12”): textul se socotește din cifre, iar deasupra stă „Ultima dată”
  var plan=await page.evaluate(function(a){var e=null;Object.keys(exercises).forEach(function(dk){(exercises[dk].list||[]).forEach(function(x){if(x.name===a)e=x;});});var p=rbPlanOf(e,0);return {lead:p.lead,note:p.note,last:p.lastTxt};},N);
  var addN=Math.min(mid+2,MAX)-mid,wordsN=addN===1?'o repetare':(addN===2?'două repetări':addN+' repetări');
  // v193: ținta spune și numărul de seturi, iar schimbarea stă pe rândul de dedesubt (.rb-leadch)
  assert(/^<span>Azi:<\/span> <span class="rb-leadn">\d+ seturi de<\/span> /.test(plan.lead)&&plan.lead.indexOf('</span> 20 kg × '+(mid+addN)+'<span class="rb-leadch"><span>'+wordsN+' în plus</span>.</span>')>0,'ecranul setului: „Azi: N seturi de 20 kg × '+(mid+addN)+'” și dedesubt „'+wordsN+' în plus”',plan.lead);
  assert(plan.lead.indexOf('O repetare în plus')<0||addN===1,'nu mai scrie „O repetare în plus” când sunt două',plan.lead);
  // v191: „Ultima dată” spune și ziua și câte seturi ai făcut („Ultima dată (30 nov.): 4 seturi, 20 kg × 8”)
  var lastPlain=String(plan.last||'').replace(/<[^>]+>/g,'');
  assert(/^Ultima dată \(\d+ [a-zăâîșț]+\.?\): \d+ seturi?, 20 kg × /.test(lastPlain)&&lastPlain.slice(-('20 kg × '+mid).length)==='20 kg × '+mid,'deasupra: „Ultima dată (ziua): N seturi, 20 kg × '+mid+'”',lastPlain);
  assert(plan.note==='+'+addN+' '+(addN===1?'repetare':'repetări'),'lista antrenamentului: „+'+addN+' repetări”',plan.note);
  await setup({profile:GYM,rows:sets(N,3,20,mid,S).slice(0,S-1).concat(sets(N,3,20,mid-1,S).slice(S-1)),keys:{program_cycle_start:iso(17)}});
  plan=await page.evaluate(function(a){var e=null;Object.keys(exercises).forEach(function(dk){(exercises[dk].list||[]).forEach(function(x){if(x.name===a)e=x;});});return rbPlanOf(e,0).lastTxt;},N);
  assert(/20 kg × \d+ <span>în medie<\/span>$/.test(plan)&&/^<span>Ultima dată<\/span>/.test(plan),'seturi diferite data trecută: „Ultima dată (ziua): … în medie”',plan);


  section('Sub minimul de repetări: aceeași greutate');
  await setup({profile:GYM,rows:sets(N,3,20,MIN-2,S),keys:{program_cycle_start:iso(17)}});
  r=await rec(N,3,S);assert(r&&r.action==='below_min'&&r.target==='20 kg × '+MIN+' rep','săpt. 3, cu 2 sub minim → 20 kg, ținta '+MIN+' repetări',r);
  r=await rec(N,5,S);assert(r&&r.action==='below_min'&&r.target==='20 kg × '+MIN+' rep','săpt. 5, sub minim → nu crește greutatea',r);
  shown=await page.evaluate(function(a){return sessTargetNums({name:a[0],star:true,sets:a[1]});},[N,S]);
  assert(shown&&shown.kg===20&&shown.reps===MIN,'antrenamentul precompletează 20 kg × '+MIN,shown);
  var note=await page.evaluate(function(a){var e=null;Object.keys(exercises).forEach(function(dk){(exercises[dk].list||[]).forEach(function(x){if(x.name===a)e=x;});});return rbPlanOf(e,0).note;},N);
  assert(note==='spre minimul de repetări','lista antrenamentului scrie „spre minimul de repetări"',note);

  section('Aparate și cablu: pași de 2,5 kg');
  await setup({profile:GYM});
  var mach=await page.evaluate(function(){var a=[];Object.keys(exercises).forEach(function(dk){(exercises[dk].list||[]).forEach(function(e){var q=exEquip(e.name);if(q&&(q.indexOf('aparate')>=0||q.indexOf('cablu')>=0)&&/(\d+)[–-](\d+)/.test(e.target))a.push({name:e.name,sets:e.sets,target:e.target,star:!!e.star});});});return a;});
  var MS=mach.filter(function(e){return e.star;})[0],MA=mach.filter(function(e){return !e.star;})[0];
  assert(!!MS&&!!MA,'programul de sală are exerciții la aparat sau cablu (de bază și accesorii)',mach.map(function(e){return e.name;}));
  if(MS){
    var msm=MS.target.match(/(\d+)[–-](\d+)/);
    await setup({profile:GYM,rows:sets(MS.name,3,40,+msm[2],MS.sets)});
    r=await rec(MS.name,5,MS.sets);assert(r&&r.action==='add_kg'&&r.target.indexOf('42.5 kg')===0,MS.name+', la capătul de sus → +2,5 kg',r);
  }
  if(MA){
    var mam=MA.target.match(/(\d+)[–-](\d+)/);
    await setup({profile:GYM,rows:sets(MA.name,3,40,+mam[2],3)});
    a=await acc(MA.name);assert(a&&a.type==='at_max'&&/× 42\.5 kg$/.test(a.target),MA.name+', la maxim → +2,5 kg',a);
  }

  section('Bara și discurile: ținta se poate pune (v162)');
  await setup({profile:GYM});
  var BB=await page.evaluate(function(){var a=null;Object.keys(exercises).forEach(function(dk){(exercises[dk].list||[]).forEach(function(e){if(!a&&e.star&&isBarbellEx(e)&&/(\d+)[–-](\d+)/.test(e.target))a={name:e.name,sets:e.sets,target:e.target};});});return a;});
  assert(!!BB,'programul de sală are un exercițiu de bază cu bara',BB);
  if(BB){
    var bm=+BB.target.match(/(\d+)[–-](\d+)/)[1];
    await setup({profile:GYM,rows:sets(BB.name,3,42.5,bm,BB.sets)});
    r=await page.evaluate(function(a){var x=getRecommendation(a[0],8,a[1],true);return {action:x.action,target:x.target,why:(x.whyList||[]).map(function(w){return w.text;}).join(' | ')};},[BB.name,BB.sets]);
    assert(r.action==='deload'&&r.target.indexOf('37.5 kg')===0,'săpt. 8 cu bara de 20: 90% din 42,5 = 38,5 kg nu se poate pune → 37,5 kg',r);
    assert(/38,5 kg nu se poate pune\. Iei 37,5 kg, varianta mai ușoară/.test(r.why),'„De ce așa?” spune de ce și în ce parte',r.why);
    await setup({profile:GYM,rows:sets(BB.name,3,42.5,bm,BB.sets),keys:{gear_load:JSON.stringify({bars:[{id:'m',name:'Bara mare',kg:20}],plates:[20,10,5,2.5,1.25,1,0.5]})}});
    r=await rec(BB.name,8,BB.sets);assert(r&&r.target.indexOf('38.5 kg')===0,'cu discuri de 1 și 0,5: 38,5 kg rămâne',r);
    await setup({profile:GYM,rows:sets(BB.name,3,42.5,bm,BB.sets),keys:{gear_load:JSON.stringify({bars:[{id:'m',name:'Bara mare',kg:20},{id:'s',name:'Bara scurtă',kg:7.5}]}),ex_bar:JSON.stringify((function(){var o={};o[BB.name]='s';return o;})())}});
    r=await rec(BB.name,8,BB.sets);assert(r&&r.target.indexOf('37.5 kg')===0,'pe bara scurtă de 7,5: 38,5 → 37,5 (7,5 + 2 × 15)',r);
    var bmax=+BB.target.match(/(\d+)[–-](\d+)/)[2];
    await setup({profile:GYM,rows:sets(BB.name,3,42.5,bmax,BB.sets),keys:{gear_load:JSON.stringify({bars:[{id:'m',name:'Bara mare',kg:20},{id:'s',name:'Bara scurtă',kg:7.5}]}),ex_bar:JSON.stringify((function(){var o={};o[BB.name]='s';return o;})())}});
    r=await rec(BB.name,5,BB.sets);assert(r&&r.action==='add_kg'&&r.target.indexOf('45 kg')===0,'creșterea de 2,5 kg rămâne neatinsă când se poate pune',r);
    // v165: locurile — antrenorul folosește ce e în locul de azi
    var HOME=JSON.stringify({bars:[{id:'m',name:'Bara mare',kg:20}],plates:[20,10,5,2.5,1.25,1,0.5]});
    await setup({profile:GYM,rows:sets(BB.name,3,42.5,bm,BB.sets),keys:{gear_load:HOME,gear_places:JSON.stringify({list:[{id:'alt'}],active:{id:'alt',until:'2026-12-03'}})}});
    r=await rec(BB.name,8,BB.sets);assert(r&&r.target.indexOf('37.5 kg')===0,'azi la sală (fără discuri de 1 și 0,5): 38,5 → 37,5',r);
    await setup({profile:GYM,rows:sets(BB.name,3,42.5,bm,BB.sets),keys:{gear_load:HOME,gear_places:JSON.stringify({list:[{id:'alt'}],active:{id:'alt',until:'2026-12-02'}})}});
    r=await rec(BB.name,8,BB.sets);assert(r&&r.target.indexOf('38.5 kg')===0,'sala a fost ieri: azi ești din nou Acasă, 38,5 kg rămâne',r);
    await setup({profile:GYM,rows:sets(BB.name,3,42.5,bm,BB.sets),keys:{gear_places:JSON.stringify({list:[{id:'alt'},{id:'l1',name:'La Ana',gear:{bars:[{id:'s',name:'Bara scurtă',kg:7.5}],plates:[10,5,2.5,1.25,1,0.5]}}],active:{id:'l1',until:'2026-12-05'}})}});
    r=await rec(BB.name,8,BB.sets);assert(r&&r.target.indexOf('38.5 kg')===0,'la Ana (bara de 7,5, discuri de 1 și 0,5): 38,5 kg se poate pune',r);
    r=await page.evaluate(function(){placePick('acasa');return {now:placeNowId(),active:placesGet().active};});
    assert(r.now==='acasa'&&r.active===null,'„Acasă” atins: locul ales se șterge',r);
  }
  // v165: ganterele fixe, din 2 în 2 kg
  if(STAR){
    var sm=+STAR.target.match(/(\d+)[–-](\d+)/)[1];
    await setup({profile:GYM,rows:sets(STAR.name,3,17,sm,STAR.sets),keys:{gear_load:JSON.stringify({bars:[{id:'m',name:'Bara mare',kg:20}],handle:0,dbStep:2})}});
    r=await page.evaluate(function(a){var x=getRecommendation(a[0],8,a[1],true);return {action:x.action,target:x.target,why:(x.whyList||[]).map(function(w){return w.text;}).join(' | ')};},[STAR.name,STAR.sets]);
    var tk=parseFloat(String(r.target).replace(',','.'));
    assert(tk%2===0,'gantere fixe din 2 în 2: ținta e o pereche care există ('+r.target+')',r);
    assert(/Ganterele tale cresc cu câte 2 kg/.test(r.why),'„De ce așa?” spune că ganterele cresc cu câte 2 kg',r.why);
    r=await page.evaluate(function(n){sessionExIdx=0;var lb=loadBaseOf(n);return lb&&{kind:lb.kind,next:Analytics.loadStep(17,lb.base,lb.plates,1)};},STAR.name);
    assert(r&&r.kind==='fix'&&r.next===18,'+ de la 17 sare la 18 (următoarea pereche)',r);
  }

  // v170: revenirea după o pauză lungă
  section('Revenirea după o pauză lungă (v170)');
  if(BB){
    var rb=+BB.target.match(/(\d+)[–-](\d+)/)[1];
    await setup({profile:GYM,rows:sets(BB.name,20,60,rb,BB.sets)});
    r=await page.evaluate(function(a){var x=getRecommendation(a[0],5,a[1],true);return {action:x.action,target:x.target,why:(x.whyList||[]).map(function(w){return w.text;}).join(' | ')};},[BB.name,BB.sets]);
    assert(r.action==='return'&&r.target.indexOf('52.5 kg × '+rb)===0,'20 de zile fără antrenament: 90% din 60 = 54 → 52,5 kg (se poate pune), aceleași repetări',r);
    assert(/Ultimul antrenament a fost acum 20 de zile/.test(r.why),'„De ce așa?” spune de câte zile',r.why);
    r=await page.evaluate(function(){return aziSentence(aziCtx());});
    assert(/Bine ai revenit|pauză|recuperare|liberă/.test(r),'Azi spune de pauză (sau e zi liberă)',r);
    await setup({profile:GYM,rows:sets(BB.name,20,60,rb,BB.sets).concat(sets(BB.name,1,52.5,rb,BB.sets,{rv:1}))});
    r=await rec(BB.name,5,BB.sets);assert(r&&r.action==='return'&&r.target.indexOf('52.5 kg')===0,'a doua zi după pauză: tot de la 60 (setul din revenire nu contează)',r);
    await setup({profile:GYM,rows:sets(BB.name,20,60,rb,BB.sets),keys:{return_skip:'2026-12-03'}});
    r=await rec(BB.name,5,BB.sets);assert(r&&r.action!=='return','„Merg direct pe greutățile de dinainte”: fără revenire',r);
    await setup({profile:GYM,rows:sets(BB.name,10,60,rb,BB.sets)});
    r=await rec(BB.name,5,BB.sets);assert(r&&r.action!=='return','10 zile: nu e pauză lungă',r);
    // peste 3 luni: procentul din greutățile de dinainte, iar după revenire crești de la ce ai făcut în ea
    await setup({profile:GYM,rows:sets(BB.name,105,60,rb,BB.sets).concat(sets(BB.name,5,47.5,rb,BB.sets,{rv:2}))});
    r=await page.evaluate(function(a){var x=getRecommendation(a[0],5,a[1],true);return {action:x.action,target:x.target,why:(x.whyList||[]).map(function(w){return w.text;}).join(' | '),restart:returnNow()&&returnNow().restart};},[BB.name,BB.sets]);
    assert(r.restart&&r.action==='return'&&r.target.indexOf('47.5 kg')===0,'100 de zile: tot 80% din 60 (nu din 47,5)',r);
    assert(/crești de la ce faci acum/.test(r.why),'„De ce așa?” spune că apoi crești de la ce faci acum',r.why);
    await setup({profile:GYM,rows:sets(BB.name,120,60,rb,BB.sets).concat(sets(BB.name,22,47.5,rb,BB.sets,{rv:2}),sets(BB.name,10,52.5,rb,BB.sets,{rv:2}))});
    r=await rec(BB.name,5,BB.sets);assert(r&&r.action!=='return'&&parseFloat(r.target)>=52.5&&parseFloat(r.target)<60,'după revenire: de la 52,5, nu de la 60',r);
    await setup({profile:GYM,rows:sets(BB.name,40,60,rb,BB.sets).concat(sets(BB.name,22,52.5,rb,BB.sets,{rv:1}),sets(BB.name,10,52.5,rb,BB.sets,{rv:1}))});
    r=await rec(BB.name,5,BB.sets);assert(r&&parseFloat(r.target)>=60,'după o pauză de o lună: înapoi la greutățile de dinainte',r);
  }

  assert(errors.length===0,'nicio eroare în aplicație',errors);
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
