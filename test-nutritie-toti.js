// Nutriția pentru orice om (v232) — trece ecranul Nutriției, „De ce așa?” și „Cifrele mele” prin toate felurile de oameni:
// sex (și „Nu spun”), vârstă de la 16 la 80 de ani, înălțime, greutate de la foarte slab la foarte greu, toate obiectivele.
//   • nicio cifră lipsă („undefined”, „NaN”), porții între 2 și 8, caloriile = proteină + carbohidrați + grăsimi;
//   • cine e deja prea slab sau are sub 18 ani nu primește niciodată mâncare mai puțină, și îi spune de ce;
//   • antrenorul nu-i propune „scoate o gustare”; la ceilalți propunerile rămân;
//   • un plan făcut înainte, cu mâncare mai puțină, se potrivește la pornire; totul și în engleză, fără text românesc.
//   node test-nutritie-toti.js       (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',G=require('./generator.js');
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,700):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var NOW='2026-12-09T10:00:00';

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode){
    var ctx=await browser.newContext({viewport:{width:320,height:640},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[],en=lang==='en',L=function(a,b){return en?b:a;};
    page.on('pageerror',function(e){errors.push(e.message);});
    await page.clock.install({time:new Date(NOW)});
    // un plan făcut înainte de v232: 17 ani, slăbit, cu mâncare mai puțină și cu proteina veche
    var prof={sex:'F',age:17,height:165,weight:58,bodySet:1,experience:'incepator',equipment:'bodyweight',days:3,goal:'slabit'};
    var prog=G.generateProgram(Object.assign({},prof,{age:18}));delete prog.nutrition.protKg;delete prog.nutrition.foodWhy;
    prog.nutrition.protein=128;prog.nutrition.carbs=100;prog.nutrition.kcal=1420;
    await page.addInitScript(function(o){if(localStorage.getItem('custom_program'))return;localStorage.setItem('custom_program',JSON.stringify(o.prog));localStorage.setItem('user_profile',JSON.stringify(o.prof));localStorage.setItem('app_lang',o.lang);localStorage.setItem('app_mode',o.mode);localStorage.setItem('first_tips','1');},{prog:prog,prof:prof,lang:lang,mode:mode});
    await page.goto('http://app.local/index.html');
    await page.waitForFunction(function(){return typeof nutMainHtml==='function'&&document.readyState==='complete';});await page.clock.runFor(900);
    var shot=async function(n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,lang+'-'+n+'.png')});};

    console.log('\n▸ ['+lang+'] planul făcut înainte, la 17 ani');
    await page.evaluate(function(){showTab('nutritie');initNutritie();});await page.clock.runFor(400);
    var o=await page.evaluate(function(){var n=nutNums();return {k:n.kmin,t:customNutrition.tdee,p:n.prot,txt:document.getElementById('nut-content').innerText,wide:document.documentElement.scrollWidth>innerWidth};});
    assert(Math.abs(o.k-o.t)<=5&&o.p===Math.round(58*1.6),'mâncarea e de menținere, proteina 1,6 g pe kilogram',o);
    assert(o.txt.indexOf(L('Până la 18 ani nu-ți propun să mănânci mai puțin','Until you\'re 18 I won\'t suggest eating less'))>=0&&!o.wide,'spune de ce și încape la 320 px',o.txt.slice(0,300));
    await shot('17-ani');

    console.log('▸ ['+lang+'] toate felurile de oameni');
    var r=await page.evaluate(function(lang){
      var bad=[],n=0,box=document.createElement('div'),st=loadStore();document.body.appendChild(box);
      var sheet=[];var oldSheet=window.openAziSheet;window.openAziSheet=function(t,h){sheet.push(t+' '+h);};
      ['M','F','N'].forEach(function(s){[16,17,18,30,45,65,80].forEach(function(a){[150,170,195].forEach(function(h){[16,18.3,18.7,22,29.5,31,46].forEach(function(b){['fit','slabit','recomp','masa'].forEach(function(g){
        var w=Math.round(b*h*h/1e4*10)/10;if(w<35||w>250)return;n++;
        var p={sex:s,age:a,height:h,weight:w,bodySet:1,experience:'incepator',equipment:'bodyweight',days:3,goal:g};
        localStorage.setItem('user_profile',JSON.stringify(p));customMeta.goal=g;customNutrition=ProgramGenerator.calcNutrition(p);_nutBase=null;
        var tag=[s,a,h,w,g].join(' '),x=nutNums(),bmi=w/(h*h/1e4),safe=bmi<18.5||a<18;
        var say=function(m,e){if(bad.length<12)bad.push(tag+': '+m+' '+(e||''));};
        sheet=[];box.innerHTML=nutMainHtml();nutWhySheet();nutNumsSheet();
        var main=box.textContent;box.innerHTML+=sheet.join('');if(window.I18N&&lang==='en')I18N.tree(box);
        var all=box.textContent;
        if(/undefined|NaN|null|Infinity/.test(all))say('cifră lipsă');
        if(lang==='en'&&/[ăâîșțĂÂÎȘȚ]/.test(all))say('text românesc',(all.match(/.{0,40}[ăâîșțĂÂÎȘȚ].{0,40}/)||[])[0]);
        if(!(x.por>=2&&x.por<=8))say('porții',x.por);
        if(Math.abs(x.prot*4+x.carb*4+x.fat*9-x.kmin)>10)say('macro ≠ calorii');
        if(x.kmin<(s==='F'?1200:s==='N'?1350:1500))say('sub pragul minim',x.kmin);
        if(safe&&x.kmin<customNutrition.tdee-10)say('mâncare mai puțină pentru cine n-ar trebui',x.kmin);
        if(!safe&&g==='slabit'&&customNutrition.tdee>1.3*1500&&x.kmin>customNutrition.tdee*.85)say('slăbitul nu mai scade nimic',x.kmin+' / '+customNutrition.tdee);
        var says=/nu-ți propun/.test(main);if(says!==(safe&&(g==='slabit'||g==='recomp')))say('explicația',says);
      });});});});});
      window.openAziSheet=oldSheet;box.remove();return {bad:bad,n:n};
    },lang);
    assert(r.n>1500&&!r.bad.length,'toate cele '+r.n+' de feluri de oameni',r.bad);
    console.log('  '+r.n+' de oameni diferiți, câte trei ecrane');

    console.log('▸ ['+lang+'] cântarul: nimeni prea slab sau sub 18 ani nu primește „scoate o gustare”');
    var kc=await page.evaluate(function(){
      var out={};[['prea slab',30,170,50],['17 ani',17,170,70],['adult',30,170,70]].forEach(function(c){['fit','slabit','recomp','masa'].forEach(function(g){
        var p={sex:'F',age:c[1],height:c[2],weight:c[3],bodySet:1,days:3,goal:g,equipment:'bodyweight',experience:'incepator'};
        localStorage.setItem('user_profile',JSON.stringify(p));customMeta.goal=g;customNutrition=ProgramGenerator.calcNutrition(p);_nutBase=null;
        ['kcal_advice_until','kcal_advice_last'].forEach(function(k){localStorage.removeItem(k);});
        var st=loadStore();st.rows=st.rows.filter(function(r){return r.type!=='masuratoare';});
        for(var i=0;i<9;i++){var d=new Date(2026,11,9-24+i*3);st.rows.push({type:'masuratoare',date:('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear(),weight:Math.round((c[3]-1.9+.08*3*i)*10)/10,ts:d.getTime()});}
        saveStore(st);var v=nutVerdict();out[c[0]+' '+g]=v?v.ask+'|'+v.t:null;
      });});return out;
    });
    Object.keys(kc).forEach(function(k){if(/^adult/.test(k)){if(k!=='adult masa')assert(/^less/.test(kc[k])||(k==='adult recomp'&&/^(less|null)/.test(kc[k])),k+': urcă, propune o gustare mai puțin',kc[k]);}
      else assert(!/^less/.test(kc[k])&&!/scoate|Scoate/.test(kc[k]),k+': urcă, nu propune mai puțină mâncare',kc[k]);});

    await page.evaluate(function(){var st=loadStore();st.rows=st.rows.filter(function(r){return r.type!=='masuratoare';});saveStore(st);
      var p={sex:'F',age:34,height:170,weight:50,bodySet:1,days:3,goal:'slabit',equipment:'bodyweight',experience:'incepator'};localStorage.setItem('user_profile',JSON.stringify(p));customMeta.goal='slabit';customNutrition=ProgramGenerator.calcNutrition(p);_nutBase=null;initNutritie();window.scrollTo(0,0);});
    await page.clock.runFor(400);await shot('prea-slab');
    await page.evaluate(function(){nutWhySheet();});await page.clock.runFor(600);await shot('prea-slab-de-ce');
    var wide=await page.evaluate(function(){return document.documentElement.scrollWidth>innerWidth;});assert(!wide,'încape la 320 px');
    assert(!errors.length,'fără erori în pagină',errors);
    await ctx.close();
  }
  await Promise.all([run('ro','light'),run('en','dark')]);
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
