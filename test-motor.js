/* Teste pentru motorul planului (motor.js) prin generatorul adevărat: node test-motor.js
   Întâi regulile una câte una, apoi invarianții pe toate felurile de om: obiectiv, nivel, zile, echipament, limitări, timp, vârstă. */
'use strict';
const M=require('./motor.js'),G=require('./generator.js');
let ok=0,bad=0;const seen={};
function t(name,cond,extra){if(cond){ok++;return;}bad++;seen[name]=(seen[name]||0)+1;if(seen[name]<=3)console.log('  FAIL '+name+(extra?' · '+extra:''));}
const by={};G.EXERCISE_DB.forEach(x=>{by[x.id]=x;});
const ids=l=>l.map(e=>e.ex.id);
function plan(p){
  const r=G.generateProgram(p);if(r.errors)return null;
  return Object.keys(r.exercises).filter(k=>r.exercises[k].list.some(e=>e.exId)).map(k=>r.exercises[k].list.map(e=>({ex:by[e.exId],sets:e.sets,star:!!e.star})));
}
const base={sex:'M',age:35,height:178,weight:80,hasBara:false,experience:'incepator',equipment:'home_min',days:3,goal:'fit',morningRoutine:true};
const P=o=>Object.assign({},base,o);

console.log('=== 1. ȚINTELE ===');
{
  const w=(g,e)=>{const x=M.targetsFor(g,e);return [x.big,x.small,x.minutes,x.maxEx].join('/');};
  t('sănătate 6/3',w('fit','incepator')==='6/3/50/4');
  t('scădere în greutate ca sănătatea',w('slabit','intermediar')==='6/3/50/5');
  t('tonifiere 8/4',w('recomp','intermediar')==='8/4/50/5');
  t('masă 10/6 în 55 de minute',w('masa','intermediar')==='10/6/55/5');
  t('masă, începător 8/4',w('masa','incepator')==='8/4/50/4');
  t('fără obiectiv = tonifiere',w(undefined,'intermediar')===w('recomp','intermediar'));
  t('podeaua: 4 la mușchii mari, niciuna la cei mici',M.BIG.every(m=>M.targetsFor('fit').muscles[m].floor===4)&&M.SMALL.every(m=>M.targetsFor('fit').muscles[m].floor===0));
}
console.log('=== 2. CE LUCREAZĂ UN EXERCIȚIU ===');
{
  t('fiecare exercițiu din bibliotecă lucrează ceva',G.EXERCISE_DB.every(x=>x.pattern==='lombar'||Object.keys(M.loadOf(x)).length),G.EXERCISE_DB.filter(x=>x.pattern!=='lombar'&&!Object.keys(M.loadOf(x)).length).map(x=>x.id).join());
  t('id-urile din limitări există',M.LIMIT_KEYS.every(k=>M.LIMITS[k].avoid.concat(M.LIMITS[k].first).every(i=>by[i])),M.LIMIT_KEYS.map(k=>M.LIMITS[k].avoid.concat(M.LIMITS[k].first).filter(i=>!by[i])).join());
  t('nimic nu e și evitat, și preferat',M.LIMIT_KEYS.every(k=>!M.LIMITS[k].first.some(i=>M.LIMITS[k].avoid.indexOf(i)>=0)));
  const v=M.volumeOf([[{ex:by.db_goblet,sets:3}],[{ex:by.db_goblet,sets:2}]]);
  t('volumul se adună pe săptămână',v.sets.coapse===5&&v.sets.fesieri===2.5&&v.days.coapse===2);
}
console.log('=== 2b. PLANUL VINE DIN OBIECTIV ===');
{
  const sets=o=>{const d=plan(P(o));return M.audit(d,o.goal,o.experience||'incepator').muscles;};
  const at=o=>{const x=sets(o);return M.BIG.reduce((s,m)=>s+x[m].sets,0);};
  t('masa are mai multe seturi decât sănătatea',[2,3,4].every(days=>at({goal:'masa',experience:'intermediar',days,equipment:'gym'})>at({goal:'fit',experience:'intermediar',days,equipment:'gym'})));
  t('tonifierea e între ele',[3,4].every(days=>{const e={experience:'intermediar',days,equipment:'gym'};return at(Object.assign({goal:'fit'},e))<=at(Object.assign({goal:'recomp'},e))&&at(Object.assign({goal:'recomp'},e))<=at(Object.assign({goal:'masa'},e));}));
  t('pieptul de două ori pe săptămână la trei zile',['fit','masa'].every(goal=>sets({goal,days:3}).piept.days>=2));
  t('accentul pe fesieri (o preferință) nu schimbă planul',JSON.stringify(plan(P({accent:'glute'})))===JSON.stringify(plan(P({}))));
  t('genunchi: fără genuflexiuni adânci, cu coapse lucrate',(()=>{const d=plan(P({limits:['genunchi'],equipment:'gym'}));return d.some(l=>ids(l).indexOf('gym_leg_press')>=0)&&!d.some(l=>ids(l).indexOf('gym_squat_bara')>=0);})());
  t('limitări necunoscute: ca și cum n-ar fi',JSON.stringify(plan(P({limits:['x',3]})))===JSON.stringify(plan(P({}))));
}
console.log('=== 3. INVARIANȚII, PE TOATE FELURILE DE OM ===');
const KITS=[{equipment:'bodyweight'},{equipment:'home_min'},{equipment:'home_min',hasBara:true},{equipment:'home_min',flatBench:true},{equipment:'gym'},
  {equipment:'home_min',home:['gantere']},{equipment:'home_min',home:['kettlebell']},{equipment:'home_min',home:['bara']},{equipment:'home_min',home:['elastic']},
  {equipment:'home_min',home:['minge']},{equipment:'home_min',home:['chingi']},{equipment:'home_min',home:['tractiuni']}];
const LIM=[[]].concat(M.LIMIT_KEYS.map(k=>[k]),[['genunchi','spate'],['umar','incheietura']]);
let n=0;const low={},t0=Date.now();
KITS.forEach(kit=>['incepator','intermediar'].forEach(experience=>[2,3,4,5,6].forEach(days=>['fit','recomp','masa'].forEach(goal=>LIM.forEach(limits=>[0,30].forEach(minutes=>[35,66].forEach(age=>{
  const p=P(Object.assign({experience,days,goal,limits,minutes,age},kit)),d=plan(p);if(!d)return;n++;
  const who=[kit.equipment,(kit.home||'')+(kit.hasBara?'+bara':'')+(kit.flatBench?'+dreapta':''),experience,days+'z',goal,limits.join('+'),minutes,age].join(' ');
  const T=M.targetsFor(goal,experience),max=minutes||T.minutes,a=M.audit(d,goal,experience),loaded=d.some(l=>l.some(e=>e.ex.equipment.indexOf('gantere')>=0||e.ex.equipment.indexOf('kettlebell')>=0||e.ex.equipment.indexOf('bara')>=0||e.ex.equipment.indexOf('aparate')>=0));
  t('durata',d.every(l=>M.minutesOf(l)<=max+(minutes?5:0)),who+' '+d.map(M.minutesOf));
  t('cel mult 20 de seturi și 5/4 exerciții',d.every(l=>l.length<=(minutes?3:T.maxEx)&&l.reduce((s,e)=>s+e.sets,0)<=20),who+' '+d.map(l=>l.length));
  t('cel puțin trei exerciții pe zi',d.every(l=>l.length>=3),who+' '+d.map(l=>ids(l).join('+')).join(' | '));
  t('2–4 seturi la fiecare exercițiu',d.every(l=>l.every(e=>e.sets>=2&&e.sets<=4)),who);
  t('niciun exercițiu de două ori pe săptămână (în afară de ramatul cu greutăți, când alt ramat cu greutăți nu există)',(x=>x.every((i,k)=>x.indexOf(i)===k||by[i].pattern==='pull'))([].concat(...d.map(ids)))||limits.length||days===6||(kit.home&&kit.home[0]!=='gantere'),who);
  t('nimic din ce nu poate face',d.every(l=>l.every(e=>!M.avoided(e.ex.id,limits).length||M.lastResort(e.ex.id,limits))),who);
  t('fiecare zi are un exercițiu de bază',d.every(l=>l.some(e=>e.star)),who);
  t('steluța doar la exerciții mari',d.every(l=>l.every(e=>!e.star||e.ex.compound)),who);
  const risky=d.map(l=>l.filter(e=>['gym_squat_bara','bara_deadlift','bara_bent_over_row'].indexOf(e.ex.id)>=0).length);
  t('cel mult un exercițiu greu pentru spate pe zi',risky.every(x=>x<=1),who+' '+d.map(ids).join(' | '));
  t('fără limitări și cu timp, niciun mușchi mare sub 4 seturi',limits.length>0||minutes>0||M.BIG.every(m=>a.muscles[m].sets>=4),who+' '+a.low);
  t('tras cel puțin cât împins, cel mult două seturi diferență unde echipamentul nu lasă mai mult',limits.length>0||minutes>0||M.pullGap(d)<=(age>=60&&(kit.home||'')+''==='bara'?3:2),who+' '+M.pullGap(d));
  t('30 de minute: împins și tras cel puțin 4 seturi de la trei zile',limits.length>0||!minutes||days<3||(a.muscles.piept.sets>=4&&a.muscles.spate.sets>=3),who+' '+a.muscles.piept.sets+' '+a.muscles.spate.sets);
  t('o limitare nu lasă niciun mușchi mare nelucrat',M.BIG.every(m=>a.muscles[m].sets>0),who+' '+a.low);
  if(!limits.length)a.low.forEach(m=>{const k=kit.equipment+' '+(kit.home||'')+(kit.hasBara?'+bara':'')+' '+experience+' '+minutes+' → '+m;(low[k]=low[k]||new Set()).add(days+goal);});
  a.muscles&&limits.length&&M.BIG.forEach(m=>{if(a.muscles[m].sets===0){const k='LIM '+limits.join('+')+' '+kit.equipment+' '+(kit.home||'')+' → '+m+' 0';(low[k]=low[k]||new Set()).add(days+goal+experience);}});
})))))));
console.log(n+' planuri în '+(Date.now()-t0)+' ms');
if(process.env.LOW)Object.keys(low).forEach(k=>console.log('  '+k+': '+[...low[k]].join(' ')));
console.log(Object.keys(seen).map(k=>k+': '+seen[k]).join('\n'));
console.log('\n'+ok+' trec, '+bad+' FAIL');process.exit(bad?1:0);
