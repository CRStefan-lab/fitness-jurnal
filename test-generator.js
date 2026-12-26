/* Test harness pentru generator.js — rulează cu: node test-generator.js */
var G=require('./generator.js');
var pass=0,fail=0;
function assert(cond,msg){
  if(cond){pass++;}
  else{fail++;console.error('  ❌ FAIL: '+msg);}
}

var PERSONAS=[
  {name:'Tu (referință)',p:{sex:'M',age:38,height:178,weight:90,experience:'intermediar',equipment:'home_min',hasBara:true,days:4,goal:'recomp',morningRoutine:true}},
  {name:'Formă și sănătate (F, 3 zile, gantere)',p:{sex:'F',age:44,height:167,weight:64,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:true}},
  {name:'Iubita (slăbit, acasă gantere)',p:{sex:'F',age:32,height:165,weight:68,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'slabit',morningRoutine:true}},
  {name:'Prieten sală (masă)',p:{sex:'M',age:28,height:182,weight:75,experience:'intermediar',equipment:'gym',days:4,goal:'masa',morningRoutine:false}},
  {name:'Bodyweight begin (F, slăbit)',p:{sex:'F',age:45,height:170,weight:80,experience:'incepator',equipment:'bodyweight',days:3,goal:'slabit',morningRoutine:true}},
  {name:'Senior 58 (M, recomp, sală)',p:{sex:'M',age:58,height:175,weight:95,experience:'incepator',equipment:'gym',days:3,goal:'recomp',morningRoutine:true}},
  {name:'Bodyweight intermediar (M)',p:{sex:'M',age:25,height:180,weight:70,experience:'intermediar',equipment:'bodyweight',days:4,goal:'masa',morningRoutine:true}},
  {name:'2 zile, acasă (F, recomp)',p:{sex:'F',age:40,height:168,weight:66,experience:'incepator',equipment:'home_min',hasBara:false,days:2,goal:'recomp',morningRoutine:true}},
  {name:'5 zile, sală (M, masă)',p:{sex:'M',age:27,height:185,weight:82,experience:'intermediar',equipment:'gym',days:5,goal:'masa',morningRoutine:false}},
  {name:'6 zile, acasă + bară (F, fesieri)',p:{sex:'F',age:30,height:165,weight:60,experience:'intermediar',equipment:'home_min',hasBara:true,days:6,goal:'recomp',emphasis:'glute',morningRoutine:true}}
];

console.log('══════ TESTE GENERATOR ══════\n');

PERSONAS.forEach(function(persona){
  console.log('▸ '+persona.name);
  var r=G.generateProgram(persona.p);
  assert(!r.errors,'fără erori de validare ('+JSON.stringify(r.errors)+')');
  if(r.errors)return;

  // 1. Structura: toate zilele au listă
  var dayKeys=Object.keys(r.exercises);
  assert(dayKeys.length>=4,'minim 4 zile definite (are '+dayKeys.length+')');
  assert(r.schedule.length===7,'schedule acoperă 7 zile calendaristice');
  r.schedule.forEach(function(k){assert(!!r.exercises[k],'schedule referă zi existentă: '+k);});

  // 2. Zilele active au exerciții + minim 1 ⭐
  var trainingDays=0,totalStars=0;
  dayKeys.forEach(function(k){
    var day=r.exercises[k];
    var stars=day.list.filter(function(e){return e.star;}).length;
    var isRecovery=day.label.toLowerCase().indexOf('recovery')>=0;
    if(!isRecovery){
      trainingDays++;
      totalStars+=stars;
      assert(day.list.length>=3,k+': minim 3 exerciții (are '+day.list.length+')');
      assert(stars>=1,k+': minim 1 exercițiu ⭐ (are '+stars+')');
    }
  });
  assert(trainingDays===persona.p.days,'zile antrenament = '+persona.p.days+' (are '+trainingDays+')');

  // 3. Echipament respectat (verificăm prin exId → DB)
  var avail=G.EQUIPMENT_PROFILES[persona.p.equipment].available.slice();
  if(persona.p.equipment==='home_min'&&persona.p.hasBara)avail.push('bara');
  dayKeys.forEach(function(k){
    r.exercises[k].list.forEach(function(e){
      if(!e.exId)return; // recovery items fără exId
      var db=G.EXERCISE_DB.find(function(x){return x.id===e.exId;});
      assert(!!db,'exId valid: '+e.exId);
      if(db){
        db.equipment.forEach(function(eq){
          assert(avail.indexOf(eq)>=0,k+'/'+e.name+': echipament "'+eq+'" indisponibil pentru profil '+persona.p.equipment);
        });
        if(persona.p.experience==='incepator'){
          assert(db.level===1,k+'/'+e.name+': nivel '+db.level+' la începător');
          assert(!db.risky,k+'/'+e.name+': exercițiu risky la începător');
        }
      }
    });
  });

  // 4. Fără duplicate în aceeași zi
  dayKeys.forEach(function(k){
    var ids=r.exercises[k].list.filter(function(e){return e.exId;}).map(function(e){return e.exId;});
    var uniq={};ids.forEach(function(i){uniq[i]=true;});
    assert(ids.length===Object.keys(uniq).length,k+': fără exerciții duplicate');
  });

  // 5. Volum: vârstă 55+ → ⭐ max 3 seturi
  if(persona.p.age>=55){
    dayKeys.forEach(function(k){
      r.exercises[k].list.forEach(function(e){
        if(e.star)assert(e.sets<=3,'senior: ⭐ '+e.name+' max 3 seturi (are '+e.sets+')');
      });
    });
  }

  // 6. Nutriție sanity
  var n=r.nutrition;
  assert(n.kcal>=1200&&n.kcal<=4000,'kcal rezonabile: '+n.kcal);
  assert(n.protein>=persona.p.weight*1.5,'proteine >= 1.5g/kg: '+n.protein+'g');
  assert(n.carbs>=50,'carbs >= 50g: '+n.carbs);
  var kcalCheck=n.protein*4+n.carbs*4+n.fat*9;
  assert(Math.abs(kcalCheck-n.kcal)<200,'macros ≈ kcal ('+kcalCheck+' vs '+n.kcal+')');
  if(persona.p.goal==='slabit')assert(n.kcal<n.tdee,'slăbit: kcal < TDEE');
  if(persona.p.goal==='masa')assert(n.kcal>n.tdee,'masă: kcal > TDEE');

  // 7. Checklist scalat
  assert(r.checklist.length===6,'checklist 6 items');
  assert(r.checklist[0].lbl.indexOf(String(n.protein))>=0,'checklist proteine scalate');

  // 8. Morning routines
  if(persona.p.morningRoutine!==false){
    assert(!!r.morningRoutines,'morning routines generate');
    dayKeys.forEach(function(k){assert(!!r.morningRoutines[k],'morning pentru '+k);});
  }else{
    assert(r.morningRoutines===null,'morning dezactivat la cerere');
  }

  // 9. Ghid acoperă exercițiile folosite
  var usedNames={};
  dayKeys.forEach(function(k){r.exercises[k].list.forEach(function(e){if(e.exId)usedNames[e.name]=true;});});
  Object.keys(usedNames).forEach(function(nm){
    assert(r.ghid.some(function(g){return g.name===nm;}),'ghid pentru: '+nm);
  });

  // 10. Warnings afișate
  if(r.warnings.length)console.log('  ⚠️ warnings: '+r.warnings.join(' | '));

  // Sumar vizual
  var sampleDay=dayKeys.find(function(k){return r.exercises[k].list.some(function(e){return e.star;});});
  console.log('  kcal '+n.kcal+' · P'+n.protein+' C'+n.carbs+' F'+n.fat+' · '+persona.p.days+' zile · ex/zi activă: '+
    dayKeys.filter(function(k){return r.exercises[k].label.toLowerCase().indexOf('recovery')<0;}).map(function(k){return r.exercises[k].list.length;}).join(','));
  console.log('  ex. zi ['+sampleDay+']: '+r.exercises[sampleDay].list.map(function(e){return (e.star?'⭐':'')+e.name.slice(0,30);}).join(' · '));
  console.log('');
});

// 11. Validare inputs invalide
var bad=G.generateProgram({sex:'X',age:200,height:50,weight:500,experience:'pro',equipment:'spatiu',days:7,goal:'zbor'});
assert(bad.errors&&bad.errors.length>=5,'inputs invalide → erori multiple ('+(bad.errors?bad.errors.length:0)+')');
var missing=G.generateProgram(null);
assert(missing.errors&&missing.errors.length,'profil null → eroare');

// 12. Determinism: aceleași inputs → același output
var p1=G.generateProgram(PERSONAS[0].p);
var p2=G.generateProgram(PERSONAS[0].p);
assert(JSON.stringify(p1.exercises)===JSON.stringify(p2.exercises),'determinist: aceleași inputs → același program');

// 13. Split 4 zile: eticheta zilei = conținutul, inclusiv la începători (maxEx=4)
// Bug istoric: slice-ul tăia ultimul slot → luni fără triceps, marți fără gambe
console.log('▸ Split 4 zile — acoperire etichetă (începător + intermediar)');
[['incepator','home_min'],['incepator','bodyweight'],['incepator','gym'],['intermediar','home_min'],['intermediar','gym']].forEach(function(cfg){
  var r=G.generateProgram({sex:'F',age:30,height:165,weight:62,experience:cfg[0],equipment:cfg[1],hasBara:false,days:4,goal:'slabit',morningRoutine:true});
  assert(!r.errors,'4 zile '+cfg.join('/')+': fără erori');
  if(r.errors)return;
  var patterns=function(dayKey){
    return r.exercises[dayKey].list.map(function(e){
      var db=G.EXERCISE_DB.find(function(x){return x.id===e.exId;});
      return db?db.pattern:null;
    });
  };
  assert(patterns('luni').indexOf('triceps')>=0,cfg.join('/')+': luni (Piept/Umeri/Triceps) are exercițiu de triceps');
  assert(patterns('luni').indexOf('push_h')>=0,cfg.join('/')+': luni are împins orizontal');
  // bodyweight n-are izo_umeri la nivel 1 — fallback-ul legitim e spate_post (Y-T raises)
  var umeri=patterns('luni');
  assert(umeri.indexOf('izo_umeri')>=0||umeri.indexOf('spate_post')>=0,cfg.join('/')+': luni are izolare umeri (sau fallback spate_post)');
  assert(patterns('marti').indexOf('gambe')>=0,cfg.join('/')+': marți (Picioare) are gambe');
  assert(patterns('marti').indexOf('squat')>=0,cfg.join('/')+': marți are squat');
  assert(patterns('marti').indexOf('hinge')>=0,cfg.join('/')+': marți are hinge');
});
console.log('');

// 14. Accent picioare-fesieri (preferință, nu sex)
console.log('▸ Accent glute — 4 zile și 3 zile, începător + intermediar');
var basisP={sex:'F',age:30,height:165,weight:62,experience:'incepator',equipment:'home_min',hasBara:false,days:4,goal:'slabit',morningRoutine:true};
[['incepator',4],['intermediar',4],['incepator',3],['intermediar',3]].forEach(function(cfg){
  var p=Object.assign({},basisP,{experience:cfg[0],days:cfg[1],emphasis:'glute'});
  var r=G.generateProgram(p);
  assert(!r.errors,'glute '+cfg.join('/')+': fără erori');
  if(r.errors)return;
  var patterns=function(dayKey){
    return r.exercises[dayKey].list.map(function(e){
      var db=G.EXERCISE_DB.find(function(x){return x.id===e.exId;});
      return db?db.pattern:null;
    });
  };
  var allPatterns=[];
  Object.keys(r.exercises).forEach(function(k){allPatterns=allPatterns.concat(patterns(k));});
  var gluteCount=allPatterns.filter(function(x){return x==='glute';}).length;
  assert(gluteCount>=2,'glute '+cfg.join('/')+': minim 2 exerciții glute/săpt (are '+gluteCount+')');
  if(cfg[1]===4){
    assert(r.exercises.marti.label.indexOf('Fesieri')>=0,'glute '+cfg.join('/')+': eticheta marți = Picioare & Fesieri');
    assert(patterns('marti').indexOf('glute')>=0,'glute '+cfg.join('/')+': marți conține glute');
    assert(patterns('marti').indexOf('squat')>=0,'glute '+cfg.join('/')+': marți păstrează squat');
    assert(patterns('marti').indexOf('gambe')>=0,'glute '+cfg.join('/')+': marți păstrează gambe');
    assert(patterns('luni').indexOf('triceps')>=0,'glute '+cfg.join('/')+': luni păstrează triceps');
  }else{
    assert(patterns('luni').indexOf('glute')>=0,'glute '+cfg.join('/')+': Full Body A conține glute');
  }
});
// echilibrat / lipsă = identic cu comportamentul de dinainte (backwards compat)
var rDefault=G.generateProgram(basisP);
var rEchilibrat=G.generateProgram(Object.assign({},basisP,{emphasis:'echilibrat'}));
assert(JSON.stringify(rDefault.exercises)===JSON.stringify(rEchilibrat.exercises),'emphasis lipsă ≡ echilibrat (backwards compat)');
var rBad=G.generateProgram(Object.assign({},basisP,{emphasis:'brate'}));
assert(rBad.errors&&rBad.errors.length,'emphasis invalid → eroare');
console.log('');

// 15. Dimineața pe nivel: începătorii primesc variante regresate, intermediarii nu
console.log('▸ Dimineață — regresii pentru începători');
var mBeg=G.generateProgram(Object.assign({},basisP,{experience:'incepator'}));
var mInt=G.generateProgram(Object.assign({},basisP,{experience:'intermediar'}));
assert(mBeg.morningRoutines.luni.list.some(function(e){return e.name.indexOf('genunchi')>=0;}),'începător: flotările de dimineață sunt pe genunchi');
assert(mInt.morningRoutines.luni.list.some(function(e){return e.name==='Flotări lente';}),'intermediar: flotări clasice dimineața');
assert(mBeg.morningRoutines.luni.list.length===mInt.morningRoutines.luni.list.length,'aceleași sloturi de dimineață la ambele niveluri');
mBeg.morningRoutines.luni.list.forEach(function(e){
  assert(mInt.morningRoutines.luni.list.some(function(x){return x.id===e.id;}),'id-ul '+e.id+' există la ambele niveluri (ghidurile funcționează)');
});
console.log('');

// 16. Programul TĂU (referință) conține exercițiile cheie așteptate
var ref=G.generateProgram(PERSONAS[0].p);
var refNames=[];
Object.keys(ref.exercises).forEach(function(k){ref.exercises[k].list.forEach(function(e){refNames.push(e.name);});});
assert(refNames.indexOf('Împins gantere bancă înclinată 30–45°')>=0,'referință: împins înclinat prezent');
assert(refNames.indexOf('Goblet squat')>=0,'referință: goblet prezent');
assert(refNames.indexOf('Hip thrust cu bara pe bancă plată')>=0,'referință: hip thrust bara prezent (hasBara)');


// 17. Invarianți pe TOATE combinațiile de profil (2592+) — ce nu prind personele de mai sus
console.log('▸ Invarianți pe toate combinațiile');
var DBI={};G.EXERCISE_DB.forEach(function(e){DBI[e.id]=e;});
var combos=0,bad={};
function flag(k,msg){if(!bad[k]){bad[k]=0;console.error('  ❌ '+k+': '+msg);}bad[k]++;}
['M','F'].forEach(function(sex){[25,47,60].forEach(function(age){['incepator','intermediar'].forEach(function(exp){
  [['bodyweight',false],['home_min',false],['home_min',true],['gym',false]].forEach(function(eq){
    G.allowedDays(eq[0]).forEach(function(days){G.GOALS.forEach(function(goal){['echilibrat','glute'].forEach(function(emph){
      var prof={sex:sex,age:age,height:sex==='M'?178:165,weight:sex==='M'?85:65,experience:exp,equipment:eq[0],hasBara:eq[1],days:days,goal:goal,emphasis:emph,morningRoutine:true};
      var r=G.generateProgram(prof);combos++;
      var tag=sex+'/'+age+'/'+exp+'/'+eq[0]+(eq[1]?'+bară':'')+'/'+days+'z/'+goal+'/'+emph;
      if(r.errors){flag('erori',tag+' '+JSON.stringify(r.errors));return;}
      if(r.warnings.length)flag('warnings',tag+' '+r.warnings.join('; '));
      var trainDays=0;
      Object.keys(r.exercises).forEach(function(k){
        var list=r.exercises[k].list;
        if(!list.some(function(e){return e.exId;}))return; // zi de recuperare
        trainDays++;
        var ids=list.map(function(e){return e.exId;});
        if(!list.some(function(e){return e.star;}))flag('fără ⭐',tag+' '+k);
        ids.forEach(function(id,i){
          if(ids.indexOf(id)!==i)flag('duplicat în zi',tag+' '+k+' '+id);
          var ex=DBI[id];
          if(ex.regressionOf&&ids.indexOf(ex.regressionOf)>=0)flag('regresie+progresie',tag+' '+k+' '+id);
          var t=list[i].target;
          if(ex.timeBased&&t.indexOf('sec')<0)flag('timp fără sec',tag+' '+id+' '+t);
          if(/\/(parte|picior)/.test(t)&&!ex.unilateral)flag('/parte pe bilateral',tag+' '+id+' '+t);
        });
        if(ids.filter(function(id){return DBI[id].pattern==='glute';}).length>1)flag('2× glute în zi',tag+' '+k);
      });
      if(trainDays!==days)flag('nr. zile',tag+' are '+trainDays);
      var n=r.nutrition;
      if(Math.abs(n.protein*4+n.carbs*4+n.fat*9-n.kcal)>10)flag('macro≠kcal',tag+' '+n.kcal);
      if(n.waterL>4.5)flag('apă',tag+' '+n.waterL);
    });});});
  });
});});});
assert(combos>1000,'combinații generate: '+combos);
['erori','warnings','fără ⭐','duplicat în zi','regresie+progresie','timp fără sec','/parte pe bilateral','2× glute în zi','nr. zile','macro≠kcal','apă'].forEach(function(k){
  assert(!bad[k],'invariant „'+k+'" ('+(bad[k]||0)+' cazuri)');
});
// v174: „Formă și sănătate" (fit) = mâncare de menținere; exercițiile nu depind de obiectiv
(function(){
  console.log('▸ v174 — obiectivul „Formă și sănătate”');
  assert(G.GOALS.join(',')==='fit,slabit,recomp,masa','cele patru obiective ('+G.GOALS.join(',')+')');
  var base={sex:'M',age:38,height:178,weight:80,days:3};
  var f=G.calcNutrition(Object.assign({},base,{goal:'fit'})),rc=G.calcNutrition(Object.assign({},base,{goal:'recomp'})),ms=G.calcNutrition(Object.assign({},base,{goal:'masa'}));
  assert(Math.abs(f.kcal-f.tdee)<=5,'fit: caloriile = consumul, fără deficit ('+f.kcal+' față de '+f.tdee+')');
  assert(rc.kcal<f.kcal&&f.kcal<ms.kcal,'fit stă între tonifiere și masă ('+rc.kcal+' < '+f.kcal+' < '+ms.kcal+')');
  assert(f.protein===Math.round(80*1.6),'fit: proteină 1,6 g/kg ('+f.protein+' g)');
  assert(Math.abs(f.protein*4+f.carbs*4+f.fat*9-f.kcal)<=10,'fit: macro-urile = caloriile');
  assert(f.stepsTarget==='8.000–10.000','fit sub 60 de ani: 8–10 mii de pași ('+f.stepsTarget+')');
  assert(G.calcNutrition(Object.assign({},base,{goal:'fit',age:60})).stepsTarget==='6.000–8.000','fit de la 60 de ani: 6–8 mii de pași');
  assert(/^Mănânci cam cât consumi/.test(f.principles[0])&&!f.principles.some(function(x){return /Cântărește mâncarea|mai puțin decât|mai mult decât/.test(x);}),'fit: principiile vorbesc de menținere, fără cântărit și fără deficit');
  assert(/1,6 g pe kilogram/.test(f.principles[1]),'fit: proteina din principii e 1,6 g/kg');
  var prof={sex:'F',age:34,height:166,weight:63,experience:'incepator',equipment:'home_min',hasBara:false,days:3,morningRoutine:true};
  var pf=G.generateProgram(Object.assign({},prof,{goal:'fit'})),pr=G.generateProgram(Object.assign({},prof,{goal:'recomp'}));
  assert(pf&&!pf.errors,'fit: programul se generează');
  assert(JSON.stringify(pf.exercises)===JSON.stringify(pr.exercises)&&JSON.stringify(pf.schedule)===JSON.stringify(pr.schedule),'obiectivul nu schimbă exercițiile sau zilele');
  assert(pf.meta.goal==='fit'&&/^Te antrenezi regulat/.test(pf.meta.goalNotes),'fit: nota obiectivului');
  assert(pf.checklist[2].lbl.indexOf('8.000–10.000')>=0,'fit: pașii din lista zilnică');
  var bad=G.generateProgram(Object.assign({},prof,{goal:'culturism'}));
  assert(bad.errors&&bad.errors.indexOf('obiectiv invalid')>=0,'obiectiv necunoscut: respins');
  var low=G.calcNutrition({sex:'F',age:75,height:150,weight:42,days:2,goal:'fit'});
  assert(low.kcal>=1200,'fit: pragul minim rămâne ('+low.kcal+')');
})();
// ── v232: proteina 1,6 g/kg (1,8 la „Masă musculară"), și la programele făcute înainte ──
(function(){
  console.log('▸ v232 — ținta de proteină');
  var base={sex:'M',age:30,height:178,weight:78,days:3},N=function(g,o){return G.calcNutrition(Object.assign({},base,{goal:g},o||{}));};
  assert(N('fit').protein===125&&N('slabit').protein===125&&N('recomp').protein===125,'78 kg: 125 g la formă, slăbit și tonifiere');
  assert(N('masa').protein===140,'78 kg: 140 g la masă musculară ('+N('masa').protein+')');
  var old={bmr:1,tdee:2350,kcal:1900,protein:172,fat:70,carbs:146,waterL:2.7,principles:['Deficit ~20% — pierdere.','Proteine la fiecare masă — 2.2 g/kg corp = 172 g/zi.','Zero calorii lichide.']},copy=JSON.stringify(old);
  var now=G.nutritionProtNow(old,'slabit');
  assert(now.protein===125&&now.kcal===1900&&now.carbs===146+47&&now.protKg===1.6,'program vechi: proteina coboară, caloriile rămân, diferența trece la carbohidrați ('+JSON.stringify(now)+')');
  assert(now.principles[1]==='Proteine la fiecare masă — 1,6 g/kg corp = 125 g/zi.','principiul spune cifra nouă ('+now.principles[1]+')');
  assert(JSON.stringify(old)===copy,'programul păstrat nu se atinge');
  assert(G.nutritionProtNow(now,'slabit')===now,'a doua oară nu mai coboară');
  assert(G.nutritionProtNow(N('slabit'),'slabit').protein===125,'un program nou rămâne cum e');
  assert(G.nutritionProtNow({protein:140,carbs:200,kcal:2500},'masa').protein===140&&G.nutritionProtNow({protein:125,carbs:200,kcal:2300},'fit').protein===125,'masă și formă: neschimbate');
  assert(G.nutritionProtNow(null,'fit')===null,'fără nutriție: nimic');
  var ref=G.nutritionProtNow({protein:209,carbs:90,kcal:2000,principles:['x','Proteine la fiecare masă — 2.2 g/kg (pe greutatea de referință 95 kg) = 209 g/zi.']},'slabit');
  assert(ref.principles[1]==='Proteine la fiecare masă — 1,6 g/kg (pe greutatea de referință 95 kg) = 152 g/zi.','și cu greutate de referință ('+ref.principles[1]+')');
  // v238: programele vechi arată textele noi (textNow, la afișare); un text nou sau necunoscut trece neschimbat
  assert(G.textNow(now.principles[1])==='Proteine la fiecare masă: 125 g pe zi (1,6 g pe kilogram de corp).','text vechi → nou: proteina ('+G.textNow(now.principles[1])+')');
  assert(G.textNow(ref.principles[1])==='Proteine la fiecare masă: 152 g pe zi (1,6 g pe kilogram, socotite la 95 kg).','text vechi → nou: proteina cu referință ('+G.textNow(ref.principles[1])+')');
  assert(/^Caloriile sunt la cel mai mic nivel sigur \(1200 pe zi\)/.test(G.textNow('Caloriile sunt la pragul minim sigur (1200 kcal) — nu coborâm mai jos; progresul vine din pași și antrenament.')),'text vechi → nou: caloriile minime');
  ['Deficit ~20% — pierdere ~0.5-0.8 kg/săpt. Mai rapid = pierzi mușchi.','Surplus ~10% — creștere lentă și curată. Mai mult = grăsime.','Deficit moderat ~12% — recompoziție: pierzi grăsime, menții/crești mușchiul.','Menținere — mănânci cam cât consumi. Greutatea stă pe loc; forța și condiția cresc din antrenament.','Post intermitent (ex. 19:6) = unealtă opțională pentru controlul caloriilor, nu magie.','Cântărește mâncarea — estimările din ochi sunt greșite cu 30-50%.','Zero calorii lichide (suc, alcool) — cea mai ușoară economie.','În deficit mare: MENȚINEREA greutăților la ⭐ = succes. Stagnarea nu e alarmă — e mușchi apărat.','În surplus: progresul la exercițiile de bază ar trebui constant. Stagnare 2+ săpt. = verifică somn/calorii.','Recomp: progres lent la exercițiile de bază + talie în scădere = plan perfect. Răbdare.','Formă și sănătate: vii regulat, greutățile urcă încet, greutatea corpului stă cam pe loc. Asta e reușita.'].forEach(function(t){
    var n=G.textNow(t);assert(n!==t&&!/—|~| = /.test(n)&&G.textNow(n)===n,'text vechi → nou: '+t.slice(0,40)+' → '+n);});
  var T=G.targetsProtNow,a={kcalMin:1750,kcalMax:1750,meals:4,regime:'none',protMin:172,protMax:172};
  assert(T(a,'slabit',178,[80,78]).protMax===125&&T(a,'slabit',178,[80,78]).kcalMin===1750,'„Așa fac": proteina veche a aplicației coboară, caloriile nu');
  assert(T({protMin:170,protMax:170},'slabit',178,[80,78]).protMin===170,'cifra pusă de om rămâne');
  assert(T({protMin:140,protMax:172},'slabit',178,[78]).protMax===172,'intervalul pus de om rămâne');
  assert(T({protMin:172,protMax:172,pk:1},'slabit',178,[78]).protMin===172,'salvată după v232: rămâne chiar dacă e aceeași cifră');
  var bad=[];['M','F'].forEach(function(s){[45,60,78,95,120].forEach(function(w){[2,3,4,6].forEach(function(d){G.GOALS.forEach(function(g){
    var n=N(g,{sex:s,weight:w,days:d});if(Math.abs(n.protein*4+n.carbs*4+n.fat*9-n.kcal)>10||n.carbs<50)bad.push([s,w,d,g].join());
  });});});});
  assert(!bad.length,'macro-urile = caloriile pe toate combinațiile ('+bad.slice(0,3)+')');
  // cine e deja prea slab sau are sub 18 ani nu primește mâncare mai puțină
  var cnt=0,cut=[];['M','F','N'].forEach(function(s){[16,17,18,30,50,65,80].forEach(function(a){for(var h=145;h<=205;h+=10)for(var w=35;w<=200;w+=5)[2,3,4,5,6].forEach(function(d){G.GOALS.forEach(function(g){
    var n=N(g,{sex:s,age:a,height:h,weight:w,days:d}),bmi=w/(h*h/1e4),safe=bmi<18.5||a<18;cnt++;
    if(safe&&n.kcal<n.tdee-10)cut.push([s,a,h,w,d,g].join());
    if((safe&&(g==='slabit'||g==='recomp'))!==!!n.foodWhy)cut.push('why '+[s,a,h,w,d,g].join());
  });});});});
  assert(!cut.length,'nimeni prea slab sau sub 18 ani nu primește mai puțină mâncare, '+cnt+' de combinații ('+cut.slice(0,3)+')');
  var fg=G.foodGoal;assert(fg('slabit',30,170,53).why==='sub'&&fg('slabit',30,170,54).why===''&&fg('recomp',17,170,70).why==='minor'&&fg('masa',17,170,70).goal==='masa'&&fg('masa',17,170,70).noLess,'pragurile: IMC 18,5 și 18 ani');
})();
// Obezitate: macro-urile nu mai explodează, rămân consecvente cu caloriile
var ob=G.calcNutrition({sex:'M',age:40,height:175,weight:150,days:3,goal:'slabit'});
assert(ob.protein<=220,'150 kg: proteine pe greutatea de referință ('+ob.protein+' g)');
assert(Math.abs(ob.protein*4+ob.carbs*4+ob.fat*9-ob.kcal)<=10,'150 kg: macro-urile = caloriile');
assert(ob.waterL<=4.5,'150 kg: apa plafonată ('+ob.waterL+' L)');
// ⭐ primește hip thrust-ul cel mai bun (4 zile, fesieri, gantere fără bară)
var gl=G.generateProgram({sex:'F',age:30,height:165,weight:60,experience:'intermediar',equipment:'home_min',hasBara:false,days:4,goal:'recomp',emphasis:'glute',morningRoutine:true});
var starGlute=gl.exercises.vineri.list.filter(function(e){return e.star&&DBI[e.exId].pattern==='glute';})[0];
assert(starGlute&&starGlute.exId==='db_hip_thrust','4 zile fesieri: ⭐ de vineri = hip thrust cu gantera ('+(starGlute&&starGlute.exId)+')');
// Bodyweight 4 zile: ziua de spate are biceps
var bw4=G.generateProgram({sex:'M',age:25,height:180,weight:70,experience:'incepator',equipment:'bodyweight',days:4,goal:'masa',morningRoutine:true});
assert(bw4.exercises.joi.list.some(function(e){return DBI[e.exId].pattern==='biceps';}),'bodyweight 4 zile: joi are biceps');
// v149: „Nu spun" la sexul biologic — programul e același, energia e la mijloc între cele două formule
(function(){
  var base={age:30,height:170,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'recomp',morningRoutine:true};
  var pm=G.generateProgram(Object.assign({sex:'M'},base)),pf=G.generateProgram(Object.assign({sex:'F'},base)),pn=G.generateProgram(Object.assign({sex:'N'},base));
  assert(!pn.errors,'sex nespus: programul se generează');
  assert(JSON.stringify(pn.exercises)===JSON.stringify(pm.exercises),'sex nespus: aceleași exerciții');
  assert(pn.nutrition.bmr===Math.round((pm.nutrition.bmr+pf.nutrition.bmr)/2),'sex nespus: metabolismul de bază la mijloc ('+pn.nutrition.bmr+')');
  assert(pn.nutrition.kcal>pf.nutrition.kcal&&pn.nutrition.kcal<pm.nutrition.kcal,'sex nespus: energia între cele două');
  assert(pn.nutrition.protein===pm.nutrition.protein&&pn.nutrition.waterL===pm.nutrition.waterL,'sex nespus: proteina și apa nu depind de sex');
  var low=G.calcNutrition({sex:'N',age:70,height:150,weight:40,days:2,goal:'slabit'});
  assert(low.kcal>=1350,'sex nespus: pragul de jos e 1.350 kcal ('+low.kcal+')');
  assert(G.generateProgram(Object.assign({sex:'X'},base)).errors,'altă literă rămâne greșeală');
})();
console.log('');
// v153: fiecare exercițiu are căutarea YouTube și reperul variantei („În clip, verifică”)
console.log('\n▸ Video — căutare + reper la fiecare exercițiu');
G.EXERCISE_DB.forEach(function(e){
  assert(typeof e.yt==='string'&&e.yt.length>5,'căutare yt: '+e.id);
  assert(e.ghid&&typeof e.ghid.vezi==='string'&&e.ghid.vezi.length>10&&e.ghid.vezi.length<110,'reper vezi: '+e.id);
});

// v184: textele din „Cum se face” stau singure: fără trimiteri la alt exercițiu („ca la …”), la ghid sau la „Cum se face”
// (foaia în care sunt), iar la exercițiile pe bancă poziția băncii se spune direct, în „Ce îți trebuie” (`ghid.banca`)
console.log('\n▸ v184 — textele din „Cum se face” fără trimiteri; banca spusă direct');
G.EXERCISE_DB.forEach(function(e){
  var g=e.ghid||{};
  ['start','move','err','tip','vezi'].forEach(function(k){
    if(g[k])assert(!/\b(ca|la fel ca)( la)? (împins|glute|genuflex|flotăr|ramat|fandăr|exercițiul)|Cum se face|\bghidul?\b|vezi /i.test(g[k]),'fără trimiteri: '+e.id+'.'+k+' = '+g[k]);
  });
  if(e.equipment.indexOf('banca')>=0)assert(typeof g.banca==='string'&&g.banca.length>=4&&g.banca.length<60&&/^(plată|înclinată|aproape)/.test(g.banca),'banca spusă direct: '+e.id);
});

// ═══ v175: CORECTURILE DIN AUDITUL DUPĂ STUDII ═══
console.log('\n▸ v175 — auditul: tras de sus + ramat, fără dubluri, spatele coapsei, ordinea zilelor, intervale proprii');
(function(){
  var DB={};G.EXERCISE_DB.forEach(function(e){DB[e.id]=e;});
  var WD=['luni','marti','miercuri','joi','vineri','sambata','duminica'];
  var FAM={push_h:'push',push_v:'push',pull:'pull',squat:'legs',hinge:'legs',glute:'legs',lunge:'legs'};
  var n=0,bad={dup:[],twoV:[],noH:[],pullups:[],size:[],star:[],warn:[],consec:[],gen:[]};
  ['M','F'].forEach(function(sex){[22,47,60].forEach(function(age){['incepator','intermediar'].forEach(function(xp){
  [['bodyweight',false],['home_min',false],['home_min',true],['gym',false]].forEach(function(eq){G.allowedDays(eq[0]).forEach(function(d){['echilibrat','glute'].forEach(function(em){
    var r=G.generateProgram({sex:sex,age:age,height:170,weight:70,experience:xp,equipment:eq[0],hasBara:eq[1],days:d,goal:'fit',emphasis:em,morningRoutine:true});n++;
    var tag=[sex,age,xp,eq[0]+(eq[1]?'+bara':''),d,em].join('/'),seen={},subs=[],starFam={};
    if(r.meta.gen!==G.GEN)bad.gen.push(tag);
    if(r.warnings.length)bad.warn.push(tag+': '+r.warnings.join('; '));
    Object.keys(r.exercises).forEach(function(k){
      var l=r.exercises[k].list.filter(function(e){return e.exId;}),v=0;if(!l.length)return;
      if(l.length<3||l.length>(xp==='incepator'?4:5))bad.size.push(tag+' '+k+': '+l.length);
      if(!l.some(function(e){return e.star;}))bad.star.push(tag+' '+k);
      starFam[k]={};
      l.forEach(function(e){
        var x=DB[e.exId];
        if(seen[e.exId])bad.dup.push(tag+': '+e.name+' ('+seen[e.exId]+', '+k+')');seen[e.exId]=k;
        if(e.exId==='bw_tractiuni')bad.pullups.push(tag+' '+k);
        if(x.pattern==='pull'&&x.compound){subs.push(x.sub);if(x.sub==='v')v++;}
        if(e.star&&FAM[x.pattern])starFam[k][FAM[x.pattern]]=1;
      });
      if(v>=2)bad.twoV.push(tag+' '+k);
    });
    if(eq[0]==='gym'&&subs.length>=2&&(subs.indexOf('h')<0||subs.indexOf('v')<0))bad.noH.push(tag+': '+subs.join(','));
    // la 5 zile: aceeași familie ca exercițiu de bază nu vine în două zile de antrenament la rând
    if(d===5)for(var i=0;i<6;i++){
      var a=r.schedule[i],b=r.schedule[i+1];if(a===b||!starFam[a]||!starFam[b])continue;
      Object.keys(starFam[a]).forEach(function(f){if(starFam[b][f])bad.consec.push(tag+': '+f+' '+a+'→'+b);});
    }
  });});});});});});
  assert(!bad.gen.length,'fiecare program poartă versiunea generatorului (meta.gen = '+G.GEN+')');
  assert(!bad.warn.length,'niciun exercițiu de bază fără acoperire ('+bad.warn.slice(0,3).join(' · ')+')');
  assert(!bad.dup.length,'NICIUN exercițiu de două ori pe săptămână, în '+n+' programe ('+bad.dup.slice(0,3).join(' · ')+')');
  assert(!bad.twoV.length,'nicio zi cu două trageri de sus ('+bad.twoV.slice(0,3).join(' · ')+')');
  assert(!bad.noH.length,'la sală, tragerile au și un ramat, și o tragere de sus ('+bad.noH.slice(0,3).join(' · ')+')');
  assert(!bad.pullups.length,'tracțiunile la bară nu se pun singure în program ('+bad.pullups.slice(0,3).join(' · ')+')');
  assert(!bad.size.length,'fiecare zi are 3–5 exerciții (cel mult 4 la începători) ('+bad.size.slice(0,3).join(' · ')+')');
  assert(!bad.star.length,'fiecare zi de antrenament are un exercițiu de bază ('+bad.star.slice(0,3).join(' · ')+')');
  assert(!bad.consec.length,'la 5 zile, aceeași familie nu e exercițiu de bază două zile la rând ('+bad.consec.slice(0,3).join(' · ')+')');
  function names(r,k){return r.exercises[k].list.map(function(e){return e.name;});}
  function gen(o){return G.generateProgram(Object.assign({sex:'M',age:30,height:178,weight:80,goal:'fit',morningRoutine:true},o));}
  // tragerile la sală
  var g3=gen({experience:'intermediar',equipment:'gym',days:3}),g4=gen({experience:'intermediar',equipment:'gym',days:4});
  assert(names(g3,'luni').indexOf('Tracțiuni la helcometru (lat pulldown)')>=0&&names(g3,'miercuri').indexOf('Ramat gantere sprijinit pe bancă înclinată')>=0,'sală, 3 zile: luni tragere de sus, miercuri ramat ('+names(g3,'miercuri').join(', ')+')');
  var j4=g4.exercises.joi.list.filter(function(e){return DB[e.exId].pattern==='pull';}).map(function(e){return DB[e.exId].sub;}).join('');
  assert(j4==='vh','sală, 4 zile, joi: o tragere de sus și un ramat ('+j4+')');
  // spatele coapsei la 4 zile
  var t4=g4.exercises.marti.list.map(function(e){return e.exId;});
  assert(t4.indexOf('gym_leg_curl')>=0&&t4.filter(function(id){return DB[id].pattern==='squat';}).length===1,'sală, 4 zile, marți: leg curl în locul celei de-a doua genuflexiuni ('+t4.join(', ')+')');
  assert(g4.exercises.marti.list.length===5,'ziua nu se lungește: tot 5 exerciții');
  var h4=gen({experience:'intermediar',equipment:'home_min',hasBara:false,days:4}).exercises.marti.list.map(function(e){return e.exId;});
  assert(h4.indexOf('bw_sliding_leg_curl')>=0&&h4.indexOf('db_sumo')<0,'acasă, 4 zile, intermediar: leg curl cu prosopul în locul celei de-a doua genuflexiuni ('+h4.join(', ')+')');
  var b4=gen({experience:'incepator',equipment:'gym',days:4}).exercises.marti.list.map(function(e){return e.exId;});
  assert(b4.length===4&&b4.filter(function(id){return DB[id].pattern==='squat';}).length===1&&b4.indexOf('gym_leg_curl')<0,'începător, 4 zile: ca înainte, 4 exerciții, o singură genuflexiune ('+b4.join(', ')+')');
  var gl4=gen({experience:'intermediar',equipment:'home_min',hasBara:false,days:4,emphasis:'glute'}).exercises.marti.list.map(function(e){return e.exId;});
  assert(gl4.indexOf('bw_hip_thrust_un_picior')>=0&&gl4.indexOf('bw_hip_thrust')<0,'accent pe fesieri, acasă, intermediar: hip thrust pe un picior, nu cel fără greutate pe două ('+gl4.join(', ')+')');
  // ordinea zilelor la 5 zile
  var g5=gen({experience:'intermediar',equipment:'gym',days:5});
  assert(g5.exercises.marti.label==='Spate / Biceps'&&g5.exercises.miercuri.label==='Picioare'&&/Upper/.test(g5.exercises.joi.label),'5 zile: împins, tras, picioare, sus, jos');
  // intervalele proprii
  var T=function(id,t){return G.targetFor(DB[id],{target:t});};
  assert(T('bw_tractiuni','10–15')==='5–10'&&T('bw_tractiuni','8–12')==='5–10','tracțiunile la bară: 5–10 oriunde ar fi puse');
  assert(T('bw_squat','8–12')==='12–25'&&T('bw_glute_bridge','8–12')==='12–25'&&T('bw_hip_thrust','10–15')==='12–25','genuflexiuni, glute bridge și hip thrust fără greutate: 12–25');
  assert(T('bw_hip_thrust_un_picior','8–12')==='8–15/parte'&&T('bw_flotari_banca','8–12')==='10–20','variantele noi au intervalul lor');
  assert(T('db_goblet','8–12')==='8–12'&&T('bw_flotari','6–10')==='6–10'&&T('bw_plank','12–20')==='30–45 sec','celelalte rămân pe intervalul locului');
  var bw=gen({experience:'incepator',equipment:'bodyweight',days:4});
  assert(names(bw,'luni').indexOf('Flotări cu mâinile pe bancă')>=0&&names(bw,'vineri').indexOf('Flotări pe genunchi')>=0,'fără echipament, 4 zile, începător: două variante ușoare, nu flotări clasice (v222)');
  assert(names(bw,'joi').indexOf('Ramat cu prosop la ușă')>=0&&names(bw,'joi').indexOf('Ramat sub masă cu genunchii îndoiți')>=0,'joi: două ramaturi diferite, nu același de două ori');
  // perechile ușor → greu nu stau în aceeași zi
  ['incepator','intermediar'].forEach(function(xp){[2,3,4].forEach(function(d){['echilibrat','glute'].forEach(function(em){
    var r=gen({experience:xp,equipment:'bodyweight',days:d,emphasis:em});
    Object.keys(r.exercises).forEach(function(k){var ids=r.exercises[k].list.map(function(e){return e.exId;});ids.forEach(function(id){if(id&&DB[id].regressionOf)assert(ids.indexOf(DB[id].regressionOf)<0,'varianta ușoară și cea grea nu în aceeași zi: '+id+' ('+xp+'/'+d+'/'+em+'/'+k+')');});});
  });});});
  // explicațiile din fișa exercițiului: ținta proprie spune de ce, iar leg curl-ul din a doua zi de picioare își știe rostul
  G.EXERCISE_DB.forEach(function(e){if(e.repsWhy)assert(!!e.reps&&(e.repsWhy==='long'||e.repsWhy==='short'||e.repsWhy==='fast'),'repsWhy doar cu `reps`, long, short sau fast: '+e.id);if(e.repsWhy==='long')assert(e.equipment.length===0,'„ținta mai lungă” doar la exerciții fără greutate: '+e.id);});
  ['bw_squat','bw_glute_bridge','bw_hip_thrust','bw_flotari_banca','bw_tractiuni'].forEach(function(id){assert(!!DB[id].repsWhy,'exercițiul cu țintă proprie spune de ce: '+id);});
  [['gym',false],['home_min',false],['home_min',true]].forEach(function(e2){
    var r=gen({experience:'intermediar',equipment:e2[0],hasBara:e2[1],days:4}),w=[];
    Object.keys(r.exercises).forEach(function(k){r.exercises[k].list.forEach(function(x){if(x.why)w.push(k+':'+x.why+':'+DB[x.exId].pattern+'/'+DB[x.exId].sub);});});
    assert(w.join()==='marti:ham:hinge/knee','4 zile, '+e2[0]+': exercițiul pentru spatele coapsei își știe rostul ('+w.join()+')');
  });
  var rg=gen({experience:'intermediar',equipment:'gym',days:4,emphasis:'glute'}),wg=0;
  Object.keys(rg.exercises).forEach(function(k){rg.exercises[k].list.forEach(function(x){if(x.why)wg++;});});
  assert(wg===0,'cu accent pe fesieri locul e al unui exercițiu de fesieri: fără explicația despre spatele coapsei');
  // numele vechi
  assert(G.byName('Extensii triceps cu ganteră')&&G.byName('Extensii triceps cu ganteră').id==='db_extensii_triceps','numele vechi „Extensii triceps cu ganteră” e recunoscut');
  assert(G.byName('Deadlift cu bara (când ești pregătit)').id==='bara_deadlift','numele vechi „Deadlift cu bara (când ești pregătit)” e recunoscut');
  assert(G.byName('Goblet squat').id==='db_goblet'&&G.byName('Nu există')===null&&G.byName('constructor')===null,'căutarea după nume: cele din bibliotecă, nimic altceva');
  Object.keys(G.NAME_ALIAS).forEach(function(nm){assert(!G.EXERCISE_DB.some(function(e){return e.name===nm;})&&DB[G.NAME_ALIAS[nm]],'numele vechi nu ține locul unuia din bibliotecă: '+nm);});
})();

// ═══ v222 — EXERCIȚIUL PE MĂSURA TA ═══
(function(){
  var DB={};G.EXERCISE_DB.forEach(function(e){DB[e.id]=e;});
  var P=function(o){return G.generateProgram(Object.assign({sex:'F',age:35,height:165,weight:65,experience:'incepator',equipment:'bodyweight',hasBara:false,days:3,goal:'fit',emphasis:'echilibrat',morningRoutine:true},o));};
  var ids=function(r){var o=[];Object.keys(r.exercises).forEach(function(k){r.exercises[k].list.forEach(function(e){if(e.exId)o.push(e.exId);});});return o;};
  Object.keys(G.STEP_UP).forEach(function(a){var x=DB[a],y=DB[G.STEP_UP[a]];
    assert(x&&y&&G.noKg(x)&&x.equipment.join()===y.equipment.join()&&x.pattern===y.pattern,'treapta leagă două exerciții fără greutate din aceeași grupă: '+a);
    assert(G.stepDown(G.STEP_UP[a]).indexOf(a)>=0,'treapta se citește și invers: '+a);});
  G.EXERCISE_DB.forEach(function(e){if(e.regressionOf)assert(G.STEP_UP[e.id]===e.regressionOf,'varianta ușoară are treapta ei: '+e.id);});
  var bad=[],old=[],chair=0;
  ['bodyweight','home_min','gym'].forEach(function(eq){[false,true].forEach(function(b){G.allowedDays(eq).forEach(function(d){['echilibrat','glute'].forEach(function(em){[30,47,60,72].forEach(function(age){
    var bg=ids(P({equipment:eq,hasBara:b&&eq==='home_min',days:d,emphasis:em,age:age})),it=ids(P({equipment:eq,hasBara:b&&eq==='home_min',days:d,emphasis:em,age:age,experience:'intermediar'}));
    if(bg.indexOf('bw_flotari')>=0)bad.push([eq,d,age].join('/'));
    if(it.indexOf('bw_flotari_genunchi')>=0||it.indexOf('bw_squat_scaun')>=0)bad.push('i '+[eq,d,age].join('/'));
    if(age<60&&bg.indexOf('bw_squat_scaun')>=0)bad.push('scaun '+age);
    if(age>=60&&eq==='bodyweight'){if(bg.indexOf('bw_squat_scaun')>=0)chair++;else bad.push('fără scaun '+d);}
    if(age>=60)it.concat(bg).forEach(function(id){if(DB[id].risky||id==='gym_squat_bara'||id==='bw_pike_pushup')old.push(id);});
  });});});});});
  assert(!bad.length,'începătorii pornesc cu flotările ușoare, intermediarii nu, scaunul doar de la 60 de ani ('+bad.slice(0,4).join(', ')+')');
  assert(chair>0,'de la 60 de ani, începător fără echipament: ridicări de pe scaun');
  assert(!old.length,'de la 60 de ani: fără squat cu bara, îndreptări și ramat cu bara, pike întreg ('+old.slice(0,4).join(', ')+')');
  assert(G.GEN===undefined||G.GEN===2,'programele deja făcute nu primesc propunere din asta (GEN rămâne 2)');
})();

// ═══ v223 — BANCA DREAPTĂ ═══
(function(){
  var DB={};G.EXERCISE_DB.forEach(function(e){DB[e.id]=e;});
  assert(G.needsIncline(DB.db_impins_inclinat)&&G.needsIncline(DB.db_impins_deasupra)&&!G.needsIncline(DB.db_impins_orizontal)&&!G.needsIncline(DB.db_goblet),'ce cere o bancă care se ridică se citește din ghid');
  var inc=[],only=[],len=[],long=[],pull=[];
  ['incepator','intermediar'].forEach(function(xp){[false,true].forEach(function(b){[2,3,4,5,6].forEach(function(d){['echilibrat','glute'].forEach(function(em){[30,47,62].forEach(function(age){
    var p={sex:'M',age:age,height:178,weight:80,experience:xp,equipment:'home_min',hasBara:b,days:d,goal:'fit',emphasis:em,morningRoutine:true};
    var n=G.generateProgram(p),f=G.generateProgram(Object.assign({flatBench:true},p)),k0=[xp,b,d,em,age].join('/');
    Object.keys(f.exercises).forEach(function(k){
      var L=f.exercises[k].list,N=n.exercises[k].list;if(L.length>N.length)len.push(k0+'/'+k);
      if(L.reduce(function(s,e){return s+e.sets;},0)>20||parseInt(String(f.exercises[k].duration).replace(/\D*(\d+).*/,'$1'),10)>55)long.push(k0+'/'+k);
      L.forEach(function(e){if(e.exId&&G.needsIncline(DB[e.exId]))inc.push(k0+':'+e.exId);if(e.star&&DB[e.exId].pattern==='pull'&&!DB[e.exId].equipment.length&&!N.some(function(y){return y.exId===e.exId;}))pull.push(k0+':'+e.exId);});
      N.forEach(function(e){if(e.exId&&DB[e.exId].flatOnly)only.push(k0+':'+e.exId);});
    });
  });});});});});
  assert(!inc.length,'cu banca dreaptă niciun exercițiu pe banca înclinată ('+inc.slice(0,3).join(', ')+')');
  assert(!only.length,'cu banca înclinată programele rămân cum erau ('+only.slice(0,3).join(', ')+')');
  assert(!len.length&&!long.length,'nimic adăugat: aceleași locuri, sub 55 de minute și 20 de seturi ('+len.concat(long).slice(0,3).join(', ')+')');
  assert(!pull.length,'ramatul de bază rămâne cu greutăți ('+pull.slice(0,3).join(', ')+')');
})();

// ═══ CE AI ÎN CASĂ (25 dec 2026): programul din ce a bifat omul, pe toate combinațiile ═══
(function(){
  var DB={};G.EXERCISE_DB.forEach(function(e){DB[e.id]=e;});
  var K=G.HOME_KIT,bad={eq:[],fam:[],size:[],dup:[],twin:[],err:[],bench:[],use:[],heavy:[]},n=0,used={};
  var FAM={push_h:'push',push_v:'push',pull:'pull',squat:'legs',hinge:'legs',glute:'legs',lunge:'legs'};
  // Lista e lungă acum: toate combinațiile de greutăți și bănci, fiecare singură, cu câte un lucru din cele noi și cu toate; apoi
  // toate combinațiile dintre lucrurile noi, pe un om obișnuit
  var VECHI=['gantere','banca','kettlebell','bara','tractiuni'],NOI=K.filter(function(k){return VECHI.indexOf(k)<0;}),liste=[],sub=function(l,m){return l.filter(function(k,i){return m&(1<<i);});};
  for(var m=0;m<32;m++)[[]].concat(NOI.map(function(k){return [k];}),[NOI]).forEach(function(x){liste.push([sub(VECHI,m).concat(x),x.length?1:0]);});
  for(m=0;m<(1<<NOI.length);m++)liste.push([sub(NOI,m),2]);
  liste.forEach(function(q){
    var home=K.filter(function(k){return q[0].indexOf(k)>=0;}),hp=G.homeProfile(home);
    G.allowedDays(hp.equipment,home).forEach(function(d){['incepator','intermediar'].forEach(function(xp){(q[1]===2?['echilibrat']:['echilibrat','glute']).forEach(function(em){(q[1]===2?[47]:[30,47,62]).forEach(function(age){(q[1]?[0]:[0,8,24]).forEach(function(kb){
      if(kb&&home.indexOf('kettlebell')<0)return;
      var p=Object.assign({sex:'F',age:age,height:166,weight:66,experience:xp,days:d,goal:'fit',emphasis:em,morningRoutine:true},hp);if(kb)p.kbMin=kb;
      var r=G.generateProgram(p),tag=[home.join('+')||'nimic',xp,d,em,age,kb].join('/'),week={},fam={push:0,pull:0,legs:0},gear=0;n++;
      if(r.errors){bad.err.push(tag+r.errors);return;}
      Object.keys(r.exercises).forEach(function(k){
        var l=r.exercises[k].list.filter(function(e){return e.exId;});if(!l.length)return;
        if(l.length>(xp==='incepator'?4:5)||l.length<3||l.reduce(function(a,e){return a+e.sets;},0)>20||l.length*9+8>55)bad.size.push(tag+' '+k);
        l.forEach(function(e){var x=DB[e.exId];used[e.exId]=1;
          if(x.equipment.some(function(q){return home.indexOf(q)<0;}))bad.eq.push(tag+' '+x.id);
          if(week[x.id])bad.dup.push(tag+' '+x.id);week[x.id]=1;
          if(x.compound&&FAM[x.pattern])fam[FAM[x.pattern]]+=e.sets;
          if(x.equipment.length)gear++;
          if(home.indexOf('banca')>=0&&x.noBench)bad.bench.push(tag+' '+x.id);
          if(G.kbTooHeavy(x,p))bad.heavy.push(tag+' '+x.id);
        });
      });
      Object.keys(week).forEach(function(id){if(DB[id].twin&&(week[DB[id].twin]||Object.keys(week).some(function(o){return o!==id&&DB[o].twin===DB[id].twin;})))bad.twin.push(tag+' '+id);});
      if(fam.push<4||fam.pull<4||fam.legs<4)bad.fam.push(tag+JSON.stringify(fam));
      if(hp.equipment==='home_min'&&!gear&&!(kb===24&&age>=60))bad.use.push(tag);
    });});});});});
  });
  var all=function(k,t){assert(!bad[k].length,t+' ('+bad[k].length+' din '+n+': '+bad[k].slice(0,3).join(', ')+')');};
  all('err','niciun program respins');all('eq','doar cu ce a bifat omul');all('size','3–5 exerciții pe zi, sub 55 de minute și 20 de seturi');
  all('dup','niciun exercițiu de două ori pe săptămână');all('twin','aceeași mișcare nu vine și cu ganteră, și cu kettlebell');
  all('bench','cu bancă, nimic din mișcările „fără bancă”');all('fam','măsura de sănătate: cel puțin 4 seturi la împins, tras și picioare');
  all('use','cine are o greutate în casă o folosește');all('heavy','un kettlebell greu nu ajunge la mișcările mici');
  var nou=G.EXERCISE_DB.filter(function(e){return (e.noBench||e.onlyBar||e.equipment.some(function(k){return k==='kettlebell'||NOI.indexOf(k)>=0;}))&&!e.equipment.some(function(k){return k==='cablu';})&&!used[e.id];}).map(function(e){return e.id;});
  assert(nou.join()==='db_pullover_podea,kb_swing,kb_pullover,el_antirot,mini_lateral,mg_perete,mg_extensii,mg_rostogolire,md_rotiri,ch_squat','fiecare exercițiu nou ajunge în vreun program; câteva se aleg doar din Plan ('+nou.join(', ')+')');
  assert(G.availOf({equipment:'home_min',hasBara:true}).join()==='gantere,banca,bara'&&G.availOf({equipment:'bodyweight'}).join()===''&&G.availOf({equipment:'gym',home:['kettlebell']}).indexOf('aparate')>=0,'fără lista bifată rămâne regula veche; la sală lista nu contează');
  // programele fără lista bifată nu primesc nimic nou
  var leak=[];[['bodyweight',false],['home_min',false],['home_min',true],['gym',false]].forEach(function(q){G.allowedDays(q[0]).forEach(function(d){['incepator','intermediar'].forEach(function(xp){
    var r=G.generateProgram({sex:'M',age:35,height:178,weight:80,experience:xp,equipment:q[0],hasBara:q[1],days:d,goal:'fit',morningRoutine:true});
    Object.keys(r.exercises).forEach(function(k){r.exercises[k].list.forEach(function(e){var x=DB[e.exId];if(x&&(x.noBench||x.onlyBar||x.twin||(q[0]!=='gym'&&x.equipment.some(function(k){return NOI.indexOf(k)>=0;}))))leak.push(x.id);});});});});});
  assert(!leak.length,'programele de dinainte rămân cum erau ('+leak.slice(0,3).join(', ')+')');
  var w=G.EXERCISE_DB.filter(function(e){return e.equipment.indexOf('kettlebell')>=0&&!(e.startKg>0&&/kettlebell/.test(e.name));}).map(function(e){return e.id;});
  assert(!w.length,'fiecare exercițiu cu kettlebell are greutatea de pornire și își spune greutatea în nume ('+w.join(', ')+')');
})();

// ═══ v224 — PRIMUL ANTRENAMENT MAI BLÂND ═══
(function(){
  var en=/press|curl|squat|bridge|thrust|lunge|row|fly|pull|raise|plank|dead|crusher|dips|crunch|superman|bodyweight|pec deck|pike|diamond/i;
  var L=G.EXERCISE_DB,no=L.filter(function(e){return en.test(e.name)&&!e.ro&&!e.nume;}).map(function(e){return e.id;});
  assert(!no.length,'fiecare nume englezesc e spus și pe românește ('+no.join(', ')+')');
  assert(L.every(function(e){return !e.ro||(e.ro.length<=42&&!/[.]$/.test(e.ro)&&!en.test(e.ro));}),'pe românește: scurt, fără punct, fără cuvinte englezești');
  var w=L.filter(function(e){return e.equipment.indexOf('gantere')>=0&&!(e.startKg>0);}).map(function(e){return e.id;});
  assert(!w.length,'fiecare exercițiu cu gantere are greutatea de pornire ('+w.join(', ')+')');
})();

// ═══ v176 — PAZA SCOPULUI ═══
// Aplicația e pentru oameni care vor să fie în formă și sănătoși, nu pentru culturism: antrenamente scurte și simple.
// Orice schimbare a generatorului trebuie să treacă pe aici, pe TOATE combinațiile, la toate obiectivele și vârstele.
console.log('\n▸ v176 — paza scopului: scurt, simplu, aceleași exerciții la orice obiectiv; echilibrul de la 60 de ani');
(function(){
  var n=0,bad={dur:[],sets:[],size:[],rec:[],morn:[],goal:[],bal:[],steps:[]},maxDur=0,maxSets=0;
  ['M','F','N'].forEach(function(sex){[22,47,59,60,72].forEach(function(age){['incepator','intermediar'].forEach(function(xp){
  [['bodyweight',false],['home_min',false],['home_min',true],['gym',false]].forEach(function(eq){G.allowedDays(eq[0]).forEach(function(d){['echilibrat','glute'].forEach(function(em){
    var first=null;
    ['fit','slabit','recomp','masa'].forEach(function(goal){
      var r=G.generateProgram({sex:sex,age:age,height:170,weight:70,experience:xp,equipment:eq[0],hasBara:eq[1],days:d,goal:goal,emphasis:em,morningRoutine:true});n++;
      var tag=[sex,age,xp,eq[0]+(eq[1]?'+bara':''),d,em,goal].join('/'),sig=[];
      Object.keys(r.exercises).forEach(function(k){
        var day=r.exercises[k],l=day.list.filter(function(e){return e.exId;});
        sig.push(k+':'+day.list.map(function(e){return e.name+'|'+e.sets+'|'+e.target;}).join(','));
        if(!l.length){
          // ziua fără antrenament: doar ceva ușor, fără exerciții de bază și fără „Pași parcurși” (mersul se notează ca minute)
          if(day.list.length>2||day.list.some(function(e){return e.star;}))bad.rec.push(tag+' '+k);
          if(day.list.some(function(e){return /^Pași/.test(e.name);}))bad.steps.push(tag+' '+k);
          return;
        }
        var m=/(\d+)/.exec(day.duration||''),du=m?+m[1]:0,sets=l.reduce(function(a,e){return a+e.sets;},0);
        if(du>maxDur)maxDur=du;if(sets>maxSets)maxSets=sets;
        if(!du||du>55)bad.dur.push(tag+' '+k+': '+day.duration);
        if(sets>20)bad.sets.push(tag+' '+k+': '+sets);
        if(l.length>(xp==='incepator'?4:5))bad.size.push(tag+' '+k+': '+l.length);
      });
      Object.keys(r.morningRoutines).forEach(function(k){
        var ml=r.morningRoutines[k].list,hasB=ml.some(function(e){return e.id===G.MORNING_BALANCE.id;});
        if(ml.length>(age>=G.BALANCE_AGE?5:4))bad.morn.push(tag+' '+k+': '+ml.length);
        if(hasB!==(age>=G.BALANCE_AGE))bad.bal.push(tag+' '+k);
        if(hasB&&ml[ml.length-1].id!==G.MORNING_BALANCE.id)bad.bal.push(tag+' '+k+' (nu e ultimul)');
      });
      sig=sig.join(' ; ');
      if(first===null)first=sig;else if(sig!==first)bad.goal.push(tag);
    });
  });});});});});});
  assert(!bad.dur.length,'niciun antrenament peste 55 de minute, în '+n+' programe (cel mai lung: '+maxDur+') ('+bad.dur.slice(0,3).join(' · ')+')');
  assert(!bad.sets.length,'nicio zi cu peste 20 de seturi (cea mai plină: '+maxSets+') ('+bad.sets.slice(0,3).join(' · ')+')');
  assert(!bad.size.length,'cel mult 5 exerciții pe zi, 4 la începători ('+bad.size.slice(0,3).join(' · ')+')');
  assert(!bad.rec.length,'ziua fără antrenament rămâne ușoară: cel mult două activități, niciuna de bază ('+bad.rec.slice(0,3).join(' · ')+')');
  assert(!bad.steps.length,'„Pași parcurși” nu mai e activitate în listă: ziua fără antrenament e zi de mers ('+bad.steps.slice(0,3).join(' · ')+')');
  assert(!bad.morn.length,'dimineața are cel mult 4 mișcări (5 de la 60 de ani) ('+bad.morn.slice(0,3).join(' · ')+')');
  assert(!bad.bal.length,'echilibrul e în fiecare dimineață de la 60 de ani, ultimul, și deloc sub 60 ('+bad.bal.slice(0,3).join(' · ')+')');
  assert(!bad.goal.length,'obiectivul nu schimbă exercițiile, seturile sau țintele ('+bad.goal.slice(0,3).join(' · ')+')');
  // șablonul de dimineață nu e atins de varianta pentru 60+
  var r60=G.generateProgram({sex:'F',age:64,height:165,weight:68,experience:'incepator',equipment:'bodyweight',hasBara:false,days:3,goal:'fit',emphasis:'echilibrat',morningRoutine:true});
  var r30=G.generateProgram({sex:'F',age:30,height:165,weight:68,experience:'incepator',equipment:'bodyweight',hasBara:false,days:3,goal:'fit',emphasis:'echilibrat',morningRoutine:true});
  assert(r60.morningRoutines.luni.list.length===r30.morningRoutines.luni.list.length+1,'la 64 de ani dimineața are o mișcare în plus față de 30 de ani');
  assert(G.MORNING_TEMPLATES.full.list.every(function(e){return e.id!==G.MORNING_BALANCE.id;}),'șablonul comun rămâne neschimbat');
  assert(r60.morningRoutines.luni.list[r60.morningRoutines.luni.list.length-1].target==='30 sec/picior','un minut: 30 de secunde pe fiecare picior');
})();

console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
process.exit(fail?1:0);
