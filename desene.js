/* DESENELE EXERCIȚIILOR (v229): omulețul din iconiță, în două poziții: cum începi și unde ajungi. Desen propriu, făcut din încheieturi
   (șold, umeri, mâini, tălpi), nimic luat din altă parte. Coatele și genunchii se calculează singure, deci brațele și picioarele au
   mereu aceeași lungime. Un exercițiu nou: o intrare în D (cheia = id-ul din generator.js), apoi `node test-desene.js`.

   Poza:  H [x,y] șoldul (sau S [x,y] umărul, L [x,y,unghi] corpul drept pornind din gleznă)   t înclinarea trunchiului (0 = drept,
          90 = spre dreapta, −90 = spre stânga)   h capul (unghi, implicit ca trunchiul)
          m [x,y,cot] mâna din față, n [x,y,cot] cealaltă (fără n: ca m)   g [x,y,vârfx,vârfy] talpa din față, k cealaltă   K genunchiul, dacă nu iese singur
          f:1 = văzut din față, u:1 = văzut de sus: m, g sunt [distanța de mijloc, y, cot], în oglindă
   Obiecte (o): vezi OB. Mâna ține (w): g gantera culcată, v gantera în picioare, d gantera văzută din capăt, b bara cu discuri, i mânerul,
          m mingea medicinală, r roata pentru abdomen, k kettlebellul care atârnă din mână (k180 = cu bila în sus, k90 / k-90 = pe o parte).
   Banda, chinga: fa ['elastic',x,y] = de la mână la punctul acela (fa2 = și de la cealaltă mână, în oglindă), fg = de la talpă, mm = între mâini,
          mb = banda scurtă de deasupra genunchilor. P.o = obiecte doar în poziția aceea, P.W ['m',x,y] = o greutate pusă undeva anume.
   Podeaua e la y = 150. Săgeata (s): [x1,y1,x2,y2,arcuire], în prima poziție. */
(function(root){
'use strict';
var TR=44,CP=17,BR=23,AB=22,CO=33,GA=33; // trunchi, umăr–cap, braț, antebraț, coapsă, gambă
function n(x){return Math.round(x*10)/10;}
function dir(t){t=t*Math.PI/180;return [Math.sin(t),-Math.cos(t)];}
function plus(p,d,l){return [p[0]+d[0]*l,p[1]+d[1]*l];}
// Încheietura din mijloc (cot, genunchi): a = capătul de sus, b = cel de jos, s = în ce parte se îndoaie
function mij(a,b,l1,l2,s){
  var x=b[0]-a[0],y=b[1]-a[1],d=Math.sqrt(x*x+y*y)||.01,D=Math.min(d,l1+l2-.01);
  var c=(l1*l1-l2*l2+D*D)/(2*D),h=Math.sqrt(Math.max(0,l1*l1-c*c));
  return [a[0]+x/d*c-y/d*h*s,a[1]+y/d*c+x/d*h*s];
}
// Mâna prea departe se trage înapoi, ca brațul să nu se lungească
var DEP=0; // cu cât a fost ținta mai departe decât ajunge brațul sau piciorul (test-desene.js)
function atinge(a,b,l){var x=b[0]-a[0],y=b[1]-a[1],d=Math.sqrt(x*x+y*y);if(d-l>DEP)DEP=d-l;return d>l?[a[0]+x/d*l,a[1]+y/d*l]:[b[0],b[1]];}
function lin(p,w,c){return '<path d="M'+p.map(function(q){return n(q[0])+' '+n(q[1]);}).join('L')+'" class="'+c+'" stroke-width="'+w+'"/>';}
function gol(p,w){return lin(p,w,'z');}
function drept(x,y,w,h,r,c,t){return '<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" rx="'+r+'" class="'+c+'"'+(t?' transform="rotate('+t+')"':'')+'/>';}
// Kettlebellul, cu mâna pe mâner
var KB='<path d="M-5 8L-6 1Q-6 -2 -3 -2H3Q6 -2 6 1L5 8" class="w0" stroke-width="3.4"/><circle cy="13" r="8.6" class="w"/>';
// Ce ține în mână, desenat în punctul p
function greu(k,p){
  var x=n(p[0]),y=n(p[1]),h='';
  if(k.charAt(0)==='k')return '<g transform="translate('+x+' '+y+') rotate('+(k.slice(1)||0)+')">'+KB+'</g>';
  if(k==='g'||k==='v')h=drept(-12,-2,24,4,1,'w')+drept(-14,-7.5,7,15,2.5,'w')+drept(7,-7.5,7,15,2.5,'w');
  else if(k==='d')h='<circle r="8" class="w"/><circle r="2.4" class="q"/>';
  else if(k==='b')h='<circle r="17" class="w"/><circle r="3" class="q"/>';
  else if(k==='m')h='<circle r="9.5" class="w"/>';
  else if(k==='r')h='<circle r="10" class="w"/><circle r="3" class="q"/>';
  else if(k==='i')h='<circle r="4.2" class="w"/>';
  else if(k==='l')h=drept(-46,-2,92,4,2,'w');
  else if(k==='B')h=drept(-74,-2,148,4,2,'w')+drept(-66,-15,7,30,3,'w')+drept(59,-15,7,30,3,'w');
  return '<g transform="translate('+x+' '+y+')'+(k==='v'?' rotate(90)':'')+'">'+h+'</g>';
}
// Lucrurile din jur. Fiecare = [tip, …cifre]
var OB={
  banca:function(x1,x2,y){return drept(x1,y,x2-x1,8,3,'p')+lin([[x1+9,y+8],[x1+9,148]],4,'o')+lin([[x2-9,y+8],[x2-9,148]],4,'o');},
  // spătar: de la șold (x,y), lung l, înclinat ca trunchiul (t), pe partea sp; plus șezutul
  spatar:function(x,y,l,t,sp,sez){var d=dir(t),q=[-d[1]*sp,d[0]*sp],a=plus([x,y],q,11),b=plus(a,d,l);return lin([a,b],8,'pl')+(sez?lin([[x-6*sez,y+11],[x+20*sez,y+11]],8,'pl')+lin([[x+8*sez,y+15],[x+8*sez,148]],4,'o'):'')+lin([plus(a,d,l*.6),[plus(a,d,l*.6)[0],148]],4,'o');},
  scaun:function(x,y,s){return lin([[x-14,y],[x+16,y]],6,'pl')+lin([[x-13*s,y],[x-15*s,y-44]],5,'pl')+lin([[x-12,y+3],[x-13,148]],4,'o')+lin([[x+14,y+3],[x+15,148]],4,'o');},
  masa:function(x1,x2,y){return lin([[x1+8,y],[x1+8,148]],5,'o')+lin([[x2-8,y],[x2-8,148]],5,'o')+drept(x1,y-6,x2-x1,7,2,'p');},
  usa:function(x,y){return drept(x,-8,9,157,1,'p')+lin([[x,y],[x-7,y]],4,'w0');},
  fir:function(x1,y1,x2,y2){return lin([[x1,y1],[x2,y2]],2,'c');},
  elastic:function(x1,y1,x2,y2){return lin([[x1,y1],[x2,y2]],3,'w0');},
  minge:function(x,y,r){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="p"/>';},
  paralele:function(x1,x2,y){return lin([[x1+8,y],[x1+8,148]],4,'o')+lin([[x2-8,y],[x2-8,148]],4,'o')+lin([[x1,y],[x2,y]],6,'pl');},
  prosop:function(x1,y1,x2,y2){return lin([[x1,y1],[x2,y2]],4.5,'w0');},
  stalp:function(x,y){return drept(x-5,y,10,149-y,3,'p');},
  brat:function(x1,x2,y){return drept(Math.min(x1,x2),y-4,Math.abs(x2-x1),8,3,'p');},
  rola:function(x,y,r){return '<circle cx="'+x+'" cy="'+y+'" r="'+(r||6)+'" class="p"/>';},
  placa:function(x,y,l,t){var d=dir(t);return lin([plus([x,y],d,-l/2),plus([x,y],d,l/2)],6,'pl');},
  scandura:function(x1,x2,y1,y2){return drept(x1-4,y1,x2-x1+8,y2-y1,5,'p');},
  bara:function(x,y){return '<circle cx="'+x+'" cy="'+y+'" r="4" class="p"/>';},
  baraL:function(y){return drept(30,y-2.5,140,5,2.5,'p');},
  treapta:function(x1,x2,y){return drept(x1,y,x2-x1,150-y,2,'p');},
  gantera:function(x,y){return greu('g',[x,y]);},discuri:function(x,y){return greu('b',[x,y]);},kettlebell:function(x,y){return greu('k',[x,y-12]);}
};
function lateral(P,obj){
  var H=P.H,t=P.t||0,d=dir(t),S,fa=P.g,fb=P.k||P.g;
  if(P.L){d=dir(t=P.L[2]);H=plus([P.L[0],P.L[1]],d,CO+GA);fa=fb=[P.L[0],P.L[1]].concat(P.L.slice(3));}
  if(P.S)H=plus(P.S,d,-TR);
  S=plus(H,d,TR);
  var C=plus(S,dir(P.h==null?t:P.h),CP);
  function picior(f,s,K,c){
    var A=atinge(H,f,CO+GA),k=K||mij(H,A,CO,GA,s==null?-1:s),v=f.length>3&&f[2]!=null?[f[2],f[3]]:[A[0]+12,A[1]+1.5];
    return [[H,k,A],[A,v],c];
  }
  function brat(m){var M=atinge(S,m,BR+AB);return [S,mij(S,M,BR,AB,m[2]==null?1:m[2]),M];}
  var a=picior(fa,fa[4],P.K),b=picior(fb,fb[4],P.K2||(P.k?null:P.K)),h='',B=P.m?brat(P.m):null,Bn=P.n?brat(P.n):B;
  if(P.k)h+='<g class="far">'+lin(b[0],10,'l')+lin(b[1],8,'l')+'</g>';
  if(P.n)h+='<g class="far">'+lin(Bn,8.5,'l')+'</g>'+(P.wn?greu(P.wn,Bn[2]):'');
  h+=lin(a[0],10.5,'l')+lin(a[1],8,'l');
  h+=lin([plus(H,d,2),plus(S,d,-5)],17,'l')+lin([plus(S,d,-4),C],7,'l')+'<circle cx="'+n(C[0])+'" cy="'+n(C[1])+'" r="10.5" class="f"/>';
  if(obj)h+=obj; // ce stă pe el (gantera pe șolduri)
  if(B){if(P.w&&!P.wt)h+=greu(P.w,B[2]);h+=gol(B,12.5)+lin(B,8.5,'l');if(P.w&&P.wt)h+=greu(P.w,B[2]);}
  return h;
}
// Din față (f) sau de sus (u): în oglindă față de x = 100
function fata(P){
  var y=P.y==null?36:P.y,hy=P.hy==null?80:P.hy,lat=P.lat||14,h='',c=P.c||[100,P.u?y-2:y-CP];
  [-1,1].forEach(function(z){
    if(!P.u){var g=P.g||[9,146],hp=[100+z*7,hy],A=atinge(hp,[100+z*g[0],g[1]],CO+GA),k=P.K?[100+z*P.K[0],P.K[1]]:mij(hp,A,CO,GA,-z*(g[2]==null?1:g[2]));h+=lin([hp,k,A],10.5,'l')+lin([A,[A[0]+z*(P.la?-0:4),A[1]+(P.la?7:1.5)]],8,'l');}
  });
  var tr=P.u?lin([[100-lat+3,y],[100+lat-3,y]],19,'l'):'<path d="M'+(100-lat)+' '+(y+1)+'H'+(100+lat)+'L108 '+hy+'H92Z" class="l f" stroke-width="9"/>';
  function brate(){var r='';[-1,1].forEach(function(z){var S=[100+z*(lat+1),y+1],mm=z<0&&P.q||P.m,M=atinge(S,[100+z*mm[0],mm[1]],BR+AB),B=[S,mij(S,M,BR,AB,z*(P.m[2]==null?-1:P.m[2])),M];
    r+=gol(B,12.5)+lin(B,8.5,'l')+(P.w&&P.w!=='l'&&P.w!=='B'&&!(z<0&&P.q)?greu(P.w,M):'');});return r;}
  h+=tr;
  if(P.w==='l'||P.w==='B')h+=greu(P.w,[100,P.m[1]]);
  var cap=lin([[100,y],c],7,'l')+'<circle cx="'+c[0]+'" cy="'+c[1]+'" r="10.5" class="f"/>';
  if(P.u)h+=brate()+'<circle cx="100" cy="'+c[1]+'" r="13" class="zf"/><circle cx="100" cy="'+c[1]+'" r="10.5" class="f"/><path d="M96 '+(c[1]-10)+'L100 '+(c[1]-15)+'L104 '+(c[1]-10)+'Z" class="f"/>';
  else if(P.jos)h+=brate()+'<circle cx="'+c[0]+'" cy="'+c[1]+'" r="13" class="zf"/>'+cap;else h+=cap+brate();
  return h;
}
function sageata(s){
  var x=s[2]-s[0],y=s[3]-s[1],l=Math.sqrt(x*x+y*y)||1,q=s[4]||0,cx=(s[0]+s[2])/2-y/l*q,cy=(s[1]+s[3])/2+x/l*q;
  var a=Math.atan2(s[3]-cy,s[2]-cx),v=function(z){return n(s[2]-8*Math.cos(a+z))+' '+n(s[3]-8*Math.sin(a+z));};
  return '<path d="M'+s[0]+' '+s[1]+'Q'+n(cx)+' '+n(cy)+' '+s[2]+' '+s[3]+'M'+v(.55)+'L'+s[2]+' '+s[3]+'L'+v(-.55)+'" class="s" stroke-width="3"/>';
}
function obiecte(l){return (l||[]).map(function(o){return OB[o[0]].apply(null,o.slice(1));}).join('');}
function X(a,b){var r={},k;for(k in a)r[k]=a[k];for(k in b)r[k]=b[k];return r;}

// ── Pozițiile de bază, refolosite ──
var ST={H:[92,80],g:[92,146]};                                             // în picioare
var JOS={H:[73,112],t:24,g:[92,146]};                                      // genuflexiune
var FA={H:[94,108],t:3,g:[124,146],k:[56,142,65,148]};                     // fandare
var CUL={H:[112,102],t:-90,g:[146,146]};                                   // culcat pe banca plată
var SEZ={H:[92,108],t:-6,g:[124,146]};                                     // așezat, cu spătar
var INC={H:[112,112],t:-60,g:[150,146]};                                   // culcat pe banca înclinată
var PIEPT={H:[62,98],t:52,g:[28,142,40,148],h:58};                        // cu pieptul pe banca înclinată
var SOL={H:[108,139],t:-90,g:[142,146]};                                   // culcat pe spate, genunchii îndoiți
var BURTA={H:[104,140],t:-90,g:[169,144,181,147]};                         // culcat pe burtă
var BP=['banca',56,132,112],BI=['spatar',112,112,58,-60,-1,1],BS=['spatar',92,108,56,-6,-1,1],BQ=['spatar',62,98,58,52,1];
var POD={S:[60,139],t:-118,h:-90,g:[134,146],m:[104,143]};                 // podul: șoldurile sus
var HT0={S:[62,104],t:-48,h:-62,g:[132,146]},HT1={S:[62,104],t:-90,h:-84,g:[132,146]},HB=['banca',24,68,113];
var PO0=X(SOL,{S:[60,139],g:[134,146],m:[98,122]}),PO1=X(POD,{m:[90,107]});                       // podul, cu o greutate pe șolduri
var RA={H:[72,86],t:72,g:[84,146],k:[52,144],n:[128,106]},RS=['scaun',134,110,-1];                 // aplecat, cu o mână pe scaun
var RD={H:[72,86],t:62,g:[92,146]};                                        // aplecat, fără sprijin
var FATA={f:1,m:[22,81]};
var FL={f:1,la:1,w:'d'},FB=[['scandura',84,116,6,92]],DS={u:1,w:'i'};
var CAB=['stalp',164,-6];

// ── Exercițiile: a = începi, b = ajungi ──
var D={
  // piept
  db_impins_inclinat:{o:[BI],a:X(INC,{m:[82,70],w:'d',wt:1}),b:X(INC,{m:[74,44],w:'d',wt:1}),s:[104,72,98,44,0]},
  db_impins_orizontal:{o:[BP],a:X(CUL,{m:[70,58],w:'d',wt:1}),b:X(CUL,{m:[78,86],w:'d',wt:1}),s:[94,58,97,86,0]},
  gym_bench_bara:{o:[BP],a:X(CUL,{m:[70,58],w:'b'}),b:X(CUL,{m:[80,86],w:'b'}),s:[102,58,105,84,0]},
  gym_chest_press:{o:[BS,['stalp',22,20]],a:X(SEZ,{m:[104,76],w:'i',wt:1}),b:X(SEZ,{m:[131,72],w:'i',wt:1}),s:[116,62,142,60,0]},
  bw_flotari:{a:{L:[36,142,69,46,147],m:[139,147]},b:{L:[36,142,79,46,147],m:[139,147]},s:[160,98,160,126,0]},
  bw_flotari_banca:{o:[['banca',132,180,114]],a:{L:[44,142,48,54,147],m:[139,111]},b:{L:[44,142,63,54,147],m:[139,111]},s:[84,62,100,80,0]},
  bw_flotari_genunchi:{a:{H:[93,128],t:57,g:[42,132,34,124],K:[66,145],m:[134,147]},b:{H:[97,137],t:76,g:[42,132,34,124],K:[66,145],m:[134,147]},s:[156,96,156,122,0]},
  bw_flotari_declinate:{o:[['banca',10,44,104]],a:{L:[34,97,93,40,102],m:[146,146]},b:{L:[34,97,104,40,102],m:[146,146]},s:[176,96,176,124,0]},
  db_fluturari:{sus:2,f:1,o:FB,a:X(FL,{m:[10,44]}),b:X(FL,{m:[59,42]}),s:[128,64,160,60,6]},
  db_fluturari_plat:{sus:2,f:1,o:FB,a:X(FL,{m:[10,44]}),b:X(FL,{m:[59,42]}),s:[128,64,160,60,6]},
  gym_pec_deck:{sus:1,a:X(DS,{m:[59,26]}),b:X(DS,{m:[9,-6]}),s:[156,10,124,-10,8]},
  // umeri
  db_impins_deasupra:{o:[BS],a:X(SEZ,{m:[98,56],w:'d',wt:1}),b:X(SEZ,{m:[90,20],w:'d',wt:1}),s:[118,54,114,22,0]},
  db_impins_picioare:{f:1,a:X(FATA,{m:[26,24,1],w:'d'}),b:X(FATA,{m:[16,-8,1],w:'d'}),s:[150,26,146,-6,0]},
  bara_ohp:{f:1,a:X(FATA,{m:[24,32,1],w:'B'}),b:X(FATA,{m:[22,-9,1],w:'B'}),s:[186,30,186,-6,0]},
  gym_shoulder_press:{o:[BS,['stalp',22,20]],a:X(SEZ,{m:[100,56],w:'i',wt:1}),b:X(SEZ,{m:[92,20],w:'i',wt:1}),s:[118,54,114,22,0]},
  bw_pike_pushup:{a:{H:[92,82],t:128,h:140,g:[58,138,70,147],m:[152,147]},b:{H:[98,84],t:140,h:150,g:[58,138,70,147],m:[152,147]},s:[166,98,164,122,0]},
  bw_pike_genunchi:{a:{H:[74,116],t:84,h:96,g:[40,145,32,147],m:[146,147]},b:{H:[78,115],t:104,h:118,g:[40,145,32,147],m:[146,147]},s:[160,96,160,120,0]},
  db_ridicari_laterale:{f:1,a:X(FATA,{m:[24,80],w:'d'}),b:X(FATA,{m:[58,38],w:'d'}),s:[140,78,164,52,10]},
  cable_lateral:{f:1,o:[['stalp',30,20]],fa:['fir',34,144],a:X(FATA,{m:[20,80],q:[22,81],w:'i'}),b:X(FATA,{m:[58,38],q:[22,81],w:'i'}),s:[140,78,164,52,10]},
  // triceps
  gym_overhead_cablu:{o:[['stalp',22,-6]],a:{H:[86,80],t:14,g:[104,146],k:[64,144],m:[80,20,1],w:'i',wt:1},b:{H:[86,80],t:14,g:[104,146],k:[64,144],m:[122,6,1],w:'i',wt:1},fa:['fir',26,20],s:[96,0,118,-6,-3]},
  db_extensii_triceps:{a:X(ST,{m:[92,-9],w:'v',wt:1}),b:X(ST,{m:[73,20,1],w:'v',wt:1}),s:[72,-12,54,10,-6]},
  db_skull_crusher:{o:[BP],a:X(CUL,{m:[60,58],w:'d',wt:1}),b:X(CUL,{m:[42,84,1],w:'d',wt:1}),s:[44,54,30,76,-6]},
  cable_pushdown:{o:[CAB,['brat',120,166,-4]],a:X(ST,{m:[113,50],w:'i',wt:1}),b:X(ST,{m:[102,79],w:'i',wt:1}),fa:['fir',124,0],s:[134,50,130,78,0]},
  bw_flotari_inguste:{a:{L:[36,142,69,46,147],m:[133,147]},b:{L:[36,142,79,46,147],m:[133,147]},s:[160,98,160,126,0]},
  bw_dips_banca:{o:[['banca',22,72,110]],a:{S:[74,64],t:-8,g:[137,144,141,134],m:[64,107]},b:{S:[74,86],t:-6,g:[137,144,141,134],m:[64,107]},s:[102,66,102,92,0]},
  // picioare
  db_goblet:{a:X(ST,{m:[109,48],w:'v',wt:1}),b:X(JOS,{m:[108,82],w:'v',wt:1}),s:[134,58,134,92,0]},
  gym_squat_bara:{a:X(ST,{m:[90,38],w:'b'}),b:X(JOS,{t:32,m:[94,76],w:'b'}),s:[136,54,136,92,0]},
  gym_leg_press:{o:[['spatar',72,124,56,-48,-1]],a:{H:[72,124],t:-48,g:[117,84,111,73],m:[72,123]},b:{H:[72,124],t:-48,g:[98,104,92,93],m:[72,123]},fp:1,s:[150,62,130,84,0]},
  db_sumo:{f:1,a:{f:1,y:42,hy:86,g:[32,146,0],m:[4,85,1],w1:'v'},b:{f:1,y:62,hy:106,g:[32,146],K:[37,113],m:[4,105,1],w1:'v'},s:[166,60,166,94,0]},
  bw_squat:{a:X(ST,{m:[136,40]}),b:X(JOS,{m:[136,72]}),s:[156,54,156,92,0]},
  db_goblet_scaun:{o:[['scaun',66,117,1]],a:{H:[92,80],g:[98,146],m:[109,48],w:'v',wt:1},b:{H:[70,106],t:12,g:[98,146],m:[92,72],w:'v',wt:1},s:[134,58,134,88,0]},
  bw_squat_scaun:{o:[['scaun',66,117,1]],a:{H:[70,106],t:12,g:[98,146],m:[94,84]},b:{H:[92,80],g:[98,146],m:[104,58]},s:[130,96,130,56,0]},
  bw_bulgarian:{o:[['banca',14,50,112]],a:{H:[92,82],t:3,g:[108,146],k:[44,107,34,109],m:[97,78]},b:{H:[88,108],t:12,g:[108,146],k:[44,107,34,109],m:[98,100]},s:[140,60,140,92,0]},
  gym_leg_extension:{o:[['spatar',72,96,50,-8,-1,1]],a:{H:[72,96],t:-8,g:[106,128],K:[105,96],m:[74,100]},b:{H:[72,96],t:-8,g:[137,90,141,79],K:[105,95],m:[74,100]},ro:[10,-2],s:[130,126,148,102,-8]},
  db_rdl:{a:X(ST,{m:[101,80],w:'d',wt:1}),b:{H:[72,86],t:78,g:[92,146],m:[110,118],w:'d',wt:1},s:[126,74,132,106,4]},
  bara_deadlift:{a:{H:[64,106],t:62,g:[92,146],m:[101,130],w:'b'},b:X(ST,{m:[99,80],w:'b'}),s:[140,118,140,82,0]},
  gym_leg_curl:{o:[['spatar',72,96,50,-8,-1,1]],a:{H:[72,96],t:-8,g:[137,96,141,85],K:[105,95],m:[74,100]},b:{H:[72,96],t:-8,g:[95,127],K:[105,96],m:[74,100]},ro:[1,9],s:[150,106,124,132,10]},
  bw_rdl_un_picior:{o:[['scaun',148,106,1]],a:{H:[100,80],g:[100,146],m:[133,62]},b:{H:[84,82],t:55,g:[100,146],k:[27,118,22,108],m:[133,62]},s:[72,140,40,124,8]},
  bw_glute_bridge:{a:X(SOL,{S:[60,139],g:[134,146],m:[104,143]}),b:POD,s:[104,112,104,92,0]},
  bw_single_bridge:{a:X(SOL,{S:[60,139],g:[134,146],k:[168,118,176,110],m:[104,143]}),b:X(POD,{k:[158,86,166,78]}),s:[92,112,92,92,0]},
  bw_sliding_leg_curl:{a:{S:[56,139],t:-104,h:-90,g:[162,142,166,132],m:[92,147]},b:{S:[56,139],t:-122,h:-90,g:[122,142,126,132],m:[92,147]},pr:1,s:[166,122,136,122,0]},
  bara_hip_thrust:{o:[HB],a:X(HT0,{m:[92,120]}),b:X(HT1,{m:[100,90]}),pe:'discuri',s:[128,96,128,72,0]},
  db_hip_thrust:{o:[HB],a:X(HT0,{m:[88,117]}),b:X(HT1,{m:[98,92]}),pe:'gantera',s:[128,96,128,72,0]},
  bw_hip_thrust:{o:[HB],a:X(HT0,{m:[92,124]}),b:X(HT1,{m:[100,99]}),s:[122,100,122,76,0]},
  bw_hip_thrust_un_picior:{o:[HB],a:X(HT0,{k:[142,110],m:[92,124]}),b:X(HT1,{k:[150,84],K2:[128,82],m:[100,99]}),s:[104,96,104,74,0]},
  db_step_back:{a:X(ST,{m:[92,81],w:'g',wt:1}),b:X(FA,{m:[97,109],w:'g',wt:1}),s:[72,132,44,132,8]},
  bw_fandari:{a:X(ST,{m:[96,76]}),b:X(FA,{m:[99,103]}),s:[72,132,44,132,8]},
  db_calf:{a:X(ST,{m:[92,81],w:'g',wt:1}),b:{H:[94,69],g:[93,135,104,146],m:[94,70],w:'g',wt:1},s:[126,140,126,116,0]},
  gym_calf:{o:[['treapta',94,124,136],['stalp',134,40]],a:{H:[92,72],g:[91,138,104,132],m:[126,50]},b:{H:[96,56],g:[95,122,106,132],m:[128,38]},s:[158,120,158,94,0]},
  bw_calf:{o:[['treapta',94,124,136]],a:{H:[92,72],g:[91,138,104,132],m:[92,73]},b:{H:[96,56],g:[95,122,106,132],m:[96,57]},s:[138,120,138,94,0]},
  // spate
  db_ramat_sprijinit:{o:[BQ],a:X(PIEPT,{m:[97,116],w:'d',wt:1}),b:X(PIEPT,{m:[78,88],w:'d',wt:1}),s:[122,118,110,92,4]},
  bara_bent_over_row:{a:{H:[72,86],t:62,g:[92,146],m:[110,110],w:'b'},b:{H:[72,86],t:62,g:[92,146],m:[94,88],w:'b'},s:[140,110,132,86,0]},
  gym_lat_pulldown:{o:[['stalp',160,-14],['brat',98,164,-14],['banca',66,112,119]],a:{H:[88,108],t:-4,g:[118,146],m:[98,20],w:'i',wt:1},b:{H:[88,108],t:-10,g:[118,146],m:[98,60],w:'i',wt:1},fa:['fir',102,-10],s:[122,22,122,54,0]},
  gym_seated_row:{o:[['stalp',172,40],['banca',44,92,121],['placa',136,122,34,8]],a:{H:[68,111],t:10,g:[128,120,134,109],m:[116,76],w:'i',wt:1},b:{H:[68,111],t:-4,g:[128,120,134,109],m:[86,84],w:'i',wt:1},fa:['fir',168,78],s:[122,58,96,60,0]},
  bw_row_masa:{o:[['masa',52,150,78]],a:{L:[164,142,-80,168,131],m:[56,79]},b:{L:[164,142,-65,168,131],m:[58,79,1]},s:[30,124,30,96,0]},
  bw_row_supinat:{o:[['masa',52,150,78]],a:{L:[164,142,-80,168,131],m:[56,79]},b:{L:[164,142,-65,168,131],m:[58,79,1]},s:[30,124,30,96,0]},
  bw_row_masa_genunchi:{o:[['masa',52,150,78]],a:{S:[60,124],t:-92,g:[136,146],m:[58,79]},b:{S:[60,102],t:-70,g:[136,146],m:[58,79,1]},s:[30,124,30,96,0]},
  bw_prosop_row:{o:[['usa',158,80]],a:{L:[126,145,-30],m:[112,66]},b:{L:[126,145,-11],m:[122,64]},fa:['prosop',151,80],s:[88,18,118,18,0]},
  bw_tractiuni:{f:1,o:[['baraL',-6]],a:{f:1,y:38,hy:82,m:[24,-6,1],g:[7,148]},b:{f:1,y:8,hy:52,m:[24,-6,1],g:[7,118]},s:[164,70,164,40,0]},
  db_ramat_un_brat:{o:[['banca',32,142,117]],a:{H:[72,86],t:84,g:[70,146],k:[40,112,30,113],m:[116,126],n:[130,114],w:'g',wt:1},b:{H:[72,86],t:84,g:[70,146],k:[40,112,30,113],m:[88,96],n:[130,114],w:'g',wt:1},s:[160,124,160,96,0]},
  db_pullover:{o:[BP],a:X(CUL,{m:[70,58],w:'v',wt:1}),b:X(CUL,{m:[25,90],w:'v',wt:1}),s:[54,50,28,68,-8]},
  gym_reverse_pec_deck:{sus:1,a:X(DS,{m:[9,-6]}),b:X(DS,{m:[59,26]}),s:[124,-10,156,10,-8]},
  db_reverse_fly:{f:1,a:{f:1,jos:1,y:62,hy:81,lat:17,c:[100,74],m:[12,108],w:'d'},b:{f:1,jos:1,y:62,hy:81,lat:17,c:[100,74],m:[60,58],w:'d'},s:[128,106,154,80,10]},
  db_reverse_fly_banca:{f:1,o:[['placa',100,100,60,0]],a:{f:1,jos:1,y:62,hy:81,lat:17,c:[100,74],m:[12,108],w:'d'},b:{f:1,jos:1,y:62,hy:81,lat:17,c:[100,74],m:[60,58],w:'d'},s:[128,106,154,80,10]},
  cable_face_pull:{o:[CAB],a:X(ST,{m:[136,32],w:'i',wt:1}),b:X(ST,{t:-4,m:[108,26,-1],w:'i',wt:1}),fa:['fir',160,30],s:[138,12,114,10,0]},
  bw_yt_raises:{a:X(BURTA,{m:[16,147]}),b:X(BURTA,{h:-84,m:[18,122]}),s:[30,132,28,108,0]},
  bw_snow_angel:{sus:2,f:1,a:{f:1,la:1,m:[30,82]},b:{f:1,la:1,m:[28,-6,1]},s:[146,78,148,8,18]},
  bw_superman:{a:X(BURTA,{m:[16,147]}),b:{H:[104,140],t:-80,h:-74,g:[168,126,180,122],m:[20,116]},s:[30,132,28,108,0]},
  // biceps
  bw_prosop_curl:{o:[['scaun',74,119,1]],a:{H:[78,108],t:2,g:[122,138,133,133],k:[102,146],m:[112,92]},b:{H:[78,108],t:2,g:[122,126,133,121],k:[102,146],m:[102,72]},fp2:1,s:[140,94,134,70,0]},
  db_incline_curl:{o:[['spatar',108,112,60,-38,-1,1]],a:{H:[108,112],t:-38,g:[144,146],m:[80,122],w:'d',wt:1},b:{H:[108,112],t:-38,g:[144,146],m:[98,88],w:'d',wt:1},s:[102,128,118,102,10]},
  db_flexii_alternante:{a:X(ST,{m:[96,81],w:'g',wt:1}),b:X(ST,{m:[110,46],n:[94,81],w:'d',wn:'g',wt:1}),s:[122,82,130,54,8]},
  gym_preacher_curl:{o:[['placa',108,76,40,130],['stalp',112,86],['banca',52,92,119]],a:{H:[72,108],t:16,g:[104,146],m:[122,88],w:'i',wt:1},b:{H:[72,108],t:16,g:[104,146],m:[108,56],w:'i',wt:1},s:[140,86,130,56,8]},
  db_hammer:{a:X(ST,{m:[96,81],w:'g',wt:1}),b:X(ST,{m:[110,46],w:'v',wt:1}),s:[122,82,130,54,8]},
  cable_biceps:{o:[CAB],a:X(ST,{m:[100,80],w:'i',wt:1}),b:X(ST,{m:[110,46],w:'i',wt:1}),fa:['fir',160,144],s:[122,78,128,52,6]},
  // abdomen
  gym_cable_crunch:{o:[['stalp',24,-6],['brat',26,62,-4]],a:{H:[88,113],t:10,g:[58,145,48,147],m:[106,52],w:'i',wt:1},b:{H:[86,113],t:72,h:112,g:[58,145,48,147],m:[138,116],w:'i',wt:1},fa:['fir',60,0],s:[130,48,152,80,-10]},
  db_abdomene:{a:X(SOL,{S:[64,139],g:[142,146],m:[78,124],w:'g',wt:1}),b:X(SOL,{t:-46,h:-36,g:[142,146],m:[90,96],w:'g',wt:1}),s:[56,112,70,88,-6]},
  bw_hanging_leg_raise:{o:[['bara',92,-10]],a:{H:[92,80],m:[92,-9],g:[92,146]},b:{H:[96,79],t:-5,m:[92,-9],g:[128,98]},s:[126,132,142,108,8]},
  bw_plank:{a:{L:[34,142,79,44,147],m:[166,146]},una:1},
  bw_dead_bug:{a:{H:[108,139],t:-90,g:[142,106],K:[110,106],m:[66,95]},b:{H:[108,139],t:-90,g:[173,134,177,124],k:[142,106],K2:[110,106],m:[22,132],n:[66,95]},s:[154,104,172,120,-6]},
  bw_ridicari_picioare:{a:{H:[104,139],t:-90,g:[169,142,173,132],m:[100,147]},b:{H:[104,139],t:-90,g:[108,74,98,70],m:[100,147]},s:[160,126,128,82,14]},
  db_suitcase_carry:{a:X(ST,{m:[92,81],w:'g',wt:1}),b:{H:[92,81],g:[112,144],k:[70,142,80,148],m:[92,82],w:'g',wt:1},s:[126,112,154,112,0]},
  // ce ai în casă: gantere fără bancă
  db_impins_podea:{a:X(SOL,{m:[66,95],w:'d',wt:1}),b:X(SOL,{m:[76,121],w:'d',wt:1}),s:[94,94,97,118,0]},
  db_ramat_scaun:{o:[RS],a:X(RA,{m:[112,116],w:'d',wt:1}),b:X(RA,{m:[92,92],w:'d',wt:1}),s:[52,112,52,86,0]},
  db_ramat_aplecat:{a:X(RD,{m:[110,110],w:'d',wt:1}),b:X(RD,{m:[94,88],w:'d',wt:1}),s:[140,110,132,86,0]},
  db_pullover_podea:{a:X(SOL,{m:[66,95],w:'v',wt:1}),b:X(SOL,{m:[24,121],w:'v',wt:1}),s:[50,86,26,102,-8]},
  db_glute_bridge:{a:X(PO0,{}),b:X(PO1,{}),pe:'gantera',s:[122,112,122,90,0]},
  // doar bara
  bara_rdl:{a:X(ST,{m:[99,80],w:'b'}),b:{H:[72,86],t:78,g:[92,146],m:[110,116],w:'b'},s:[136,78,142,106,4]},
  bara_glute_bridge:{a:X(PO0,{m:[92,124]}),b:X(PO1,{}),pe:'discuri',s:[128,112,128,90,0]},
  bara_biceps:{a:X(ST,{m:[100,80],w:'b'}),b:X(ST,{m:[111,48],w:'b'}),s:[130,84,138,56,8]},
  // kettlebell
  kb_impins_podea:{a:X(SOL,{m:[66,95],w:'k',wt:1}),b:X(SOL,{m:[76,117],w:'k',wt:1}),s:[94,92,97,116,0]},
  kb_impins_sus:{f:1,a:X(FATA,{m:[26,24,1],q:[22,81],w:'k'}),b:X(FATA,{m:[16,-8,1],q:[22,81],w:'k'}),s:[150,26,146,-6,0]},
  kb_goblet:{a:X(ST,{m:[108,46],w:'k',wt:1}),b:X(JOS,{m:[108,80],w:'k',wt:1}),s:[134,58,134,92,0]},
  kb_rdl:{a:X(ST,{m:[101,80],w:'k',wt:1}),b:{H:[72,86],t:78,g:[92,146],m:[110,114],w:'k',wt:1},s:[126,74,132,106,4]},
  kb_swing:{a:{H:[70,90],t:66,g:[92,146],m:[82,106],w:'k40',wt:1},b:X(ST,{m:[134,50],w:'k-90',wt:1}),s:[128,112,150,76,-10]},
  kb_glute_bridge:{a:X(PO0,{}),b:X(PO1,{}),pe:'kettlebell',s:[122,112,122,90,0]},
  kb_fandari:{a:X(ST,{m:[108,46],w:'k',wt:1}),b:X(FA,{m:[112,74],w:'k',wt:1}),s:[72,132,44,132,8]},
  kb_ramat:{o:[RS],a:X(RA,{m:[112,114],w:'k',wt:1}),b:X(RA,{m:[92,90],w:'k',wt:1}),s:[52,112,52,86,0]},
  kb_ramat_doua:{a:X(RD,{m:[110,108],w:'k',wt:1}),b:X(RD,{m:[94,86],w:'k',wt:1}),s:[140,110,132,86,0]},
  kb_pullover:{a:X(SOL,{m:[66,95],w:'k180',wt:1}),b:X(SOL,{m:[24,121],w:'k90',wt:1}),s:[48,78,20,98,-8]},
  kb_biceps:{a:X(ST,{m:[100,80],w:'k',wt:1}),b:X(ST,{m:[110,46],w:'k',wt:1}),s:[126,84,134,56,8]},
  kb_triceps:{a:X(ST,{m:[92,-4],w:'k180',wt:1}),b:X(ST,{m:[73,20,1],w:'k',wt:1}),s:[72,-12,54,10,-6]},
  kb_calf:{o:[['treapta',94,124,136],['stalp',134,40]],a:{H:[92,72],g:[91,138,104,132],m:[90,73],n:[126,50],w:'k',wt:1},b:{H:[96,56],g:[95,122,106,132],m:[94,57],n:[128,38],w:'k',wt:1},s:[158,120,158,94,0]},
  kb_carry:{a:X(ST,{m:[92,81],w:'k',wt:1}),b:{H:[92,81],g:[112,144],k:[70,142,80,148],m:[92,82],w:'k',wt:1},s:[126,112,154,112,0]},
  // benzi elastice
  el_impins:{sus:1,o:[['elastic',80,49,120,49]],a:X(DS,{w:0,m:[24,18,1]}),b:X(DS,{w:0,m:[15,-7]}),fa:['elastic',120,49],fa2:1,s:[142,18,142,-8,0]},
  el_impins_sus:{f:1,a:X(FATA,{m:[26,24,1]}),b:X(FATA,{m:[16,-8,1]}),fa:['elastic',110,147],fa2:1,s:[150,26,146,-6,0]},
  el_tras_sus:{o:[['usa',166,80]],a:{H:[84,113],t:6,g:[54,145,44,147],K:[81,145],m:[124,40]},b:{H:[84,113],t:-4,g:[54,145,44,147],K:[81,145],m:[102,72]},fa:['elastic',166,2],s:[128,58,116,84,4]},
  el_ramat:{a:{H:[62,139],t:8,g:[127,140,133,128],m:[112,104]},b:{H:[62,139],t:-4,g:[127,140,133,128],m:[78,114]},fa:['elastic',134,132],s:[116,88,88,92,0]},
  el_squat:{a:X(ST,{m:[102,42]}),b:X(JOS,{m:[104,76]}),fa:['elastic',96,147],s:[134,58,134,92,0]},
  el_rdl:{a:X(ST,{m:[101,80]}),b:{H:[72,86],t:78,g:[92,146],m:[110,114]},fa:['elastic',98,147],s:[126,74,132,104,4]},
  el_laterale:{f:1,a:X(FATA,{m:[24,80]}),b:X(FATA,{m:[58,38]}),fa:['elastic',110,147],fa2:1,s:[140,78,164,52,10]},
  el_fata:{sus:1,a:X(DS,{w:0,m:[14,-6]}),b:X(DS,{w:0,m:[59,24]}),mm:1,s:[126,-10,156,8,-8]},
  el_biceps:{a:X(ST,{m:[97,81]}),b:X(ST,{m:[110,46]}),fa:['elastic',98,147],s:[124,84,132,56,8]},
  el_triceps:{a:X(ST,{m:[73,20,1]}),b:X(ST,{m:[92,-9]}),fa:['elastic',74,147],o:[],s:[54,10,72,-12,6]},
  el_antirot:{sus:1,o:[['placa',22,22,50,0]],a:X(DS,{w:0,m:[7,14,-1]}),b:X(DS,{w:0,m:[6,-7]}),fa:['elastic',24,22],s:[128,16,128,-8,0]},
  mini_pod:{a:X(SOL,{S:[60,139],g:[134,146],m:[104,143]}),b:POD,mb:1,s:[104,112,104,92,0]},
  mini_lateral:{f:1,a:{f:1,y:44,hy:88,m:[12,72,1],g:[14,146]},b:{f:1,y:44,hy:88,m:[12,72,1],g:[34,146]},mb:1,s:[150,120,176,120,0]},
  // mingea mare
  mg_leg_curl:{y:74,a:{S:[50,139],t:-106,h:-90,g:[153,101,157,89],m:[90,143],o:[['minge',150,127,22]]},b:{S:[50,139],t:-126,h:-90,g:[120,101,126,90],m:[90,143],o:[['minge',116,127,22]]},s:[172,96,146,96,0]},
  mg_abdomene:{o:[['minge',92,126,23]],a:{H:[112,112],t:-84,h:-94,g:[148,146],m:[92,94]},b:{H:[112,112],t:-52,h:-42,g:[148,146],m:[98,88]},s:[52,92,62,64,-6]},
  mg_perete:{o:[['stalp',44,-10]],a:{H:[88,80],g:[102,146],m:[128,46],o:[['minge',65,72,15]]},b:{H:[85,110],g:[116,146],m:[128,72],o:[['minge',61,96,15]]},s:[150,56,150,92,0]},
  mg_extensii:{y:66,o:[['minge',106,126,23]],a:{H:[88,106],t:108,g:[30,138,26,148],m:[150,120,-1]},b:{H:[88,106],t:74,g:[30,138,26,148],m:[150,84,-1]},s:[168,118,166,86,-6]},
  mg_rostogolire:{a:{H:[70,112],t:46,g:[40,145,32,147],K:[66,145],m:[126,102],o:[['minge',130,126,23]]},b:{H:[80,115],t:70,g:[40,145,32,147],K:[66,145],m:[158,102],o:[['minge',160,126,23]]},s:[122,52,152,56,0]},
  // mingea medicinală
  md_squat:{a:X(ST,{m:[110,50],w:'m',wt:1}),b:X(JOS,{m:[110,84],w:'m',wt:1}),s:[134,58,134,92,0]},
  md_impins_sus:{a:X(ST,{m:[110,44],w:'m',wt:1}),b:X(ST,{m:[96,-8],w:'m',wt:1}),s:[130,36,122,-2,0]},
  md_fandari:{a:X(ST,{m:[110,50],w:'m',wt:1}),b:X(FA,{m:[114,78],w:'m',wt:1}),s:[72,132,44,132,8]},
  md_rotiri:{sus:1,a:{u:1,m:[34,4],q:[-18,6],W:['m',134,0]},b:{u:1,m:[-18,6,1],q:[34,4],W:['m',66,0]},s:[126,-14,76,-14,-6]},
  // chingi sau inele
  ch_ramat:{y:-16,a:{L:[126,145,-30],m:[113,42]},b:{L:[126,145,-13],m:[116,50]},fa:['elastic',156,-16],s:[62,20,88,14,0]},
  ch_flotari:{y:-16,a:{L:[48,143,38,54,148],m:[133,97]},b:{L:[48,143,50,54,148],m:[133,97]},fa:['elastic',84,-16],s:[158,70,162,96,0]},
  ch_squat:{y:-16,a:X(ST,{m:[134,48]}),b:X(JOS,{m:[134,64]}),fa:['elastic',162,-16],s:[154,54,154,92,0]},
  ch_leg_curl:{a:{S:[50,139],t:-106,h:-90,g:[153,112,157,100],m:[90,143]},b:{S:[50,139],t:-126,h:-90,g:[122,108,128,97],m:[90,143]},fg:[138,-16],o:[['brat',128,148,-16]],s:[176,104,150,100,0]},
  ch_biceps:{y:-16,a:{L:[126,145,-30],m:[112,34]},b:{L:[126,145,-20],m:[100,18,1]},fa:['elastic',156,-16],s:[62,22,80,14,0]},
  ch_fata:{y:-16,a:{L:[126,145,-26],m:[116,34]},b:{L:[126,145,-14],m:[118,-4]},fa:['elastic',162,-16],s:[134,34,138,4,4]},
  // bare paralele
  pr_dips:{o:[['paralele',58,134,78]],a:{S:[94,34],t:2,g:[70,122,60,126],m:[96,77]},b:{S:[101,56],t:16,g:[62,140,52,143],m:[96,77,1]},s:[146,40,146,64,0]},
  pr_genunchi:{o:[['paralele',58,134,78]],a:{S:[94,34],t:0,g:[95,143],m:[95,77]},b:{S:[94,34],t:-6,g:[126,112],m:[95,77]},s:[138,134,146,110,8]},
  pr_ramat:{o:[['paralele',40,150,78]],a:{L:[164,142,-80,168,131],m:[56,79]},b:{L:[164,142,-65,168,131],m:[58,79,1]},s:[30,124,30,96,0]},
  // roata
  ro_genunchi:{a:{H:[72,113],t:66,g:[40,145,32,147],K:[66,145],m:[122,139],w:'r'},b:{H:[86,119],t:86,g:[40,145,32,147],K:[66,145],m:[170,139],w:'r'},s:[128,74,158,80,0]},
  ro_perete:{o:[['stalp',166,-10]],a:{H:[70,112],t:66,g:[40,145,32,147],K:[66,145],m:[118,138],w:'r'},b:{H:[78,115],t:76,g:[40,145,32,147],K:[66,145],m:[150,139],w:'r'},s:[118,66,142,72,0]}
};

// ── Pașii, pe înțelesul cuiva care n-a făcut niciodată mișcarea: cum te așezi, ce faci, cum te întorci. Traducerea e în i18n-en.js ──
var PASI={
  db_impins_inclinat:["Te așezi pe banca înclinată, cu spatele și capul lipite de ea și tălpile pe podea.","Ții ganterele lângă piept, cu palmele spre picioare, și le împingi în sus până ai brațele aproape întinse.","Le cobori încet, numărând până la doi, până ajung iar lângă piept."],
  db_impins_orizontal:["Te culci pe bancă, cu tălpile pe podea și ganterele deasupra pieptului, brațele întinse.","Îndoi coatele și cobori ganterele încet, până lângă piept.","Le împingi înapoi sus, fără să le lovești una de alta."],
  bw_flotari:["Pui palmele pe podea, sub umeri, și întinzi picioarele în spate. Corpul e drept, din cap până la călcâie.","Îndoi coatele și cobori pieptul aproape de podea.","Împingi podeaua și te ridici, cu corpul la fel de drept."],
  bw_flotari_banca:["Pui mâinile pe marginea canapelei sau a unui scaun lipit de perete. Faci pași în spate până corpul e drept ca o scândură.","Îndoi coatele și apropii pieptul de margine, încet.","Împingi și te întorci cu brațele întinse."],
  bw_flotari_genunchi:["Te sprijini pe palme și pe genunchi, cu ceva moale sub ei. Corpul e drept de la genunchi până la cap.","Îndoi coatele și cobori pieptul spre podea. Fesele coboară odată cu el.","Împingi podeaua și te ridici."],
  db_impins_deasupra:["Stai pe bancă, cu spatele lipit de spătar. Ții ganterele la umeri, cu palmele față în față.","Împingi ganterele în sus, până brațele sunt aproape întinse.","Le cobori încet, până la nivelul urechilor."],
  db_impins_picioare:["Stai în picioare, cu ganterele la umeri și palmele față în față.","Strângi abdomenul și fesele, apoi împingi ganterele în sus.","Le cobori încet la umeri, fără să te lași pe spate."],
  bw_pike_genunchi:["Stai în patru labe, cu palmele mai în față decât umerii și greutatea pe mâini.","Îndoi coatele și cobori fruntea spre podea, între mâini.","Împingi podeaua și te ridici."],
  db_ridicari_laterale:["Stai drept, cu ganterele pe lângă corp și coatele puțin îndoite.","Ridici brațele în lateral, doar până la înălțimea umerilor.","Le cobori încet. Dacă trebuie să te legeni, greutatea e prea mare."],
  db_extensii_triceps:["Ții o singură ganteră cu amândouă mâinile, deasupra capului.","Îndoi doar coatele și cobori gantera în spatele capului. Coatele rămân lângă urechi.","Întinzi brațele și o ridici înapoi."],
  bw_dips_banca:["Stai cu spatele la un scaun lipit de perete și te sprijini cu palmele pe marginea lui. Picioarele sunt întinse în față.","Îndoi coatele și cobori fesele spre podea, pe lângă scaun.","Împingi în palme și te ridici."],
  db_goblet:["Ții o ganteră în picioare, lipită de piept, cu amândouă mâinile. Tălpile stau cât umerii de depărtate.","Cobori ca și cum te-ai așeza pe un scaun. Genunchii merg în direcția vârfurilor, călcâiele rămân pe podea.","Împingi în călcâie și te ridici drept."],
  bw_squat:["Stai cu tălpile cât umerii de depărtate și întinzi brațele în față, pentru echilibru.","Cobori ca și cum te-ai așeza pe un scaun, cu călcâiele pe podea.","Împingi în călcâie și te ridici drept."],
  db_goblet_scaun:["Ții o ganteră lipită de piept, cu amândouă mâinile, și stai în fața unui scaun lipit de perete.","Te așezi încet pe scaun, fără să te lași greu pe el.","Împingi în călcâie și te ridici."],
  bw_squat_scaun:["Stai pe marginea unui scaun lipit de perete, cu tălpile puțin în spatele genunchilor.","Te apleci puțin în față și te ridici în picioare, fără mâini.","Te așezi la loc încet, numărând până la trei."],
  bw_bulgarian:["Stai cu spatele la un scaun și pui pe el laba unui picior. Celălalt picior e cu un pas mare în față.","Îndoi genunchiul din față și cobori drept în jos.","Împingi în călcâiul din față și te ridici. Faci toate repetările, apoi schimbi piciorul."],
  bw_rdl_un_picior:["Stai pe un picior, cu genunchiul puțin îndoit, și te ții cu o mână de spătarul unui scaun greu.","Te apleci din șold, cu spatele drept, iar celălalt picior merge drept în spate.","Când te trage în spatele coapsei, te ridici strângând fesele. Faci toate repetările, apoi schimbi piciorul."],
  db_rdl:["Stai în picioare, cu ganterele în fața coapselor și genunchii puțin îndoiți.","Împingi fesele în spate, ca și cum ai închide o ușă cu ele. Ganterele coboară pe lângă picioare, spatele rămâne drept.","Când simți că te trage în spatele coapselor, te ridici strângând fesele."],
  bw_glute_bridge:["Te culci pe spate, cu genunchii îndoiți și tălpile pe podea, aproape de fese.","Împingi în călcâie și ridici bazinul, până corpul e drept de la umeri la genunchi.","Strângi fesele o secundă, apoi cobori încet."],
  bw_single_bridge:["Te culci pe spate, cu o talpă pe podea și celălalt picior întins în aer.","Împingi în călcâiul de pe podea și ridici bazinul.","Cobori încet. Faci toate repetările, apoi schimbi piciorul."],
  db_hip_thrust:["Stai pe podea, cu spatele de sus sprijinit pe marginea băncii și gantera pe șolduri. Banca e lipită de perete.","Împingi în călcâie și ridici bazinul, până corpul e drept de la umeri la genunchi. Ții gantera cu mâinile.","Strângi fesele o secundă, apoi cobori încet."],
  bara_hip_thrust:["Stai pe podea, cu spatele de sus sprijinit pe marginea băncii și bara pe șolduri, cu un prosop sub ea.","Împingi în călcâie și ridici bazinul, până corpul e drept de la umeri la genunchi.","Strângi fesele o secundă, apoi cobori încet."],
  bw_hip_thrust:["Stai pe podea, cu spatele de sus sprijinit pe marginea canapelei și tălpile pe podea.","Împingi în călcâie și ridici bazinul, până corpul e drept de la umeri la genunchi.","Strângi fesele două secunde, apoi cobori încet."],
  db_step_back:["Stai drept, cu câte o ganteră în fiecare mână, pe lângă corp.","Faci un pas mare în spate și cobori, până genunchiul din spate ajunge aproape de podea.","Împingi în călcâiul din față și te întorci în picioare. Apoi celălalt picior."],
  bw_fandari:["Stai drept, cu mâinile pe șolduri.","Faci un pas mare în spate și cobori, până genunchiul din spate ajunge aproape de podea.","Împingi în călcâiul din față și te întorci în picioare. Apoi celălalt picior."],
  db_calf:["Stai drept, cu ganterele pe lângă corp.","Te ridici pe vârfuri cât poți de sus și stai o secundă.","Cobori călcâiele încet."],
  bw_calf:["Stai cu vârfurile pe o treaptă și călcâiele în aer. Te ții de perete. Merge și pe podea.","Te ridici pe vârfuri cât poți de sus și stai o secundă.","Cobori călcâiele încet, sub nivelul treptei."],
  db_ramat_sprijinit:["Te apleci cu pieptul și burta pe banca înclinată, cu bărbia peste capătul ei. Ganterele atârnă în jos.","Tragi ganterele spre șolduri, cu coatele pe lângă corp, și apropii omoplații.","Le lași în jos încet, până brațele sunt întinse."],
  db_ramat_un_brat:["Sprijini pe bancă genunchiul și mâna de aceeași parte. Spatele e drept, paralel cu podeaua, iar gantera atârnă în cealaltă mână.","Tragi gantera spre șold, cu cotul pe lângă corp.","O lași în jos încet. Faci toate repetările, apoi schimbi mâna."],
  gym_lat_pulldown:["Stai pe scaunul aparatului și prinzi bara puțin mai larg decât umerii.","Tragi bara până la piept, ducând coatele în jos.","O lași să urce încet, până brațele sunt întinse."],
  gym_seated_row:["Stai așezat, cu tălpile pe suport, spatele drept și mânerele în mâini.","Tragi mânerele spre burtă și apropii omoplații.","Le lași înapoi încet. Doar brațele se mișcă, nu și spatele."],
  bw_prosop_row:["Treci un prosop solid peste clanțele unei uși închise. Încerci întâi dacă ține.","Prinzi capetele și te lași pe spate, cu corpul drept și brațele întinse.","Tragi pieptul spre ușă, apropiind omoplații, apoi te lași înapoi încet."],
  bw_row_masa_genunchi:["Te culci sub o masă solidă și prinzi marginea ei. Genunchii sunt îndoiți, bazinul ridicat. Încerci întâi dacă masa ține.","Tragi pieptul spre masă și apropii omoplații.","Cobori încet, până brațele sunt întinse."],
  bw_row_masa:["Te culci sub o masă solidă și prinzi marginea ei. Corpul e drept, sprijinit pe călcâie. Încerci întâi dacă masa ține.","Tragi pieptul spre masă și apropii omoplații.","Cobori încet, până brațele sunt întinse."],
  db_pullover:["Te culci pe bancă și ții o ganteră cu amândouă mâinile deasupra pieptului.","Duci gantera în arc peste cap, cu coatele puțin îndoite, cât e comod.","O aduci înapoi deasupra pieptului, pe același drum."],
  db_reverse_fly:["Te apleci din șolduri, cu spatele drept, până pieptul e aproape paralel cu podeaua. Ganterele atârnă în jos.","Deschizi brațele în lateral, ca niște aripi, până la înălțimea umerilor.","Le cobori încet. Coatele rămân puțin îndoite tot timpul."],
  gym_reverse_pec_deck:["Stai cu pieptul lipit de spătarul aparatului și ții mânerele în față.","Deschizi brațele în lateral și apropii omoplații o secundă.","Le aduci înapoi încet."],
  bw_yt_raises:["Te culci pe burtă, cu brațele întinse în față, puțin depărtate, ca litera Y.","Ridici brațele de pe podea, cu degetele mari în sus, și stai o secundă.","Apoi le duci în lateral, ca litera T, și le cobori. Fruntea rămâne spre podea."],
  bw_snow_angel:["Te culci pe burtă, cu fruntea pe un prosop și brațele pe lângă corp.","Ridici puțin brațele și le duci în arc larg până deasupra capului.","Le aduci înapoi pe același drum, încet, fără să atingi podeaua."],
  bw_superman:["Te culci pe burtă, cu brațele întinse înainte.","Ridici brațele și picioarele deodată, puțin, și stai două secunde.","Cobori încet. Privirea rămâne în podea."],
  bw_prosop_curl:["Stai pe scaun, treci prosopul pe sub o talpă și prinzi capetele cu palmele în sus.","Tragi prosopul spre umeri, îndoind coatele, în timp ce piciorul împinge în jos.","Cobori la fel de încet, tot împingând cu piciorul. Coatele stau lipite de corp."],
  db_incline_curl:["Stai pe banca înclinată, cu spatele lipit de ea. Brațele atârnă în jos, cu palmele în față.","Îndoi coatele și ridici ganterele spre umeri. Umerii nu se mișcă.","Le cobori încet, până brațele sunt întinse de tot."],
  db_flexii_alternante:["Stai drept, cu ganterele pe lângă corp.","Îndoi un cot și ridici gantera spre umăr, întorcând palma în sus. Cotul stă lângă corp.","O cobori încet, apoi faci la fel cu cealaltă mână."],
  db_hammer:["Stai drept, cu ganterele pe lângă corp și palmele față în față.","Îndoi coatele și ridici ganterele, fără să întorci palmele, ca și cum ai ține un ciocan.","Le cobori încet, până brațele sunt întinse."],
  gym_cable_crunch:["Stai în genunchi, cu spatele la aparat, și ții frânghia lângă tâmple.","Îți rotunjești spatele și duci coatele spre genunchi, strângând abdomenul.","Te ridici încet. Șoldurile rămân pe loc."],
  db_abdomene:["Te culci pe spate, cu genunchii îndoiți și o ganteră ținută la piept.","Ridici capul și umerii, strângând abdomenul. Nu tragi din gât.","Cobori încet, până umerii ating podeaua."],
  bw_plank:["Te sprijini pe antebrațe și pe vârfurile picioarelor, cu coatele sub umeri.","Ții corpul drept ca o scândură, cu abdomenul și fesele strânse.","Respiri normal. Când mijlocul începe să cadă, te oprești."],
  bw_dead_bug:["Te culci pe spate, cu brațele spre tavan și genunchii ridicați, îndoiți.","Cobori încet un braț peste cap și întinzi piciorul opus. Mijlocul rămâne lipit de podea.","Te întorci și faci la fel cu celălalt braț și celălalt picior."],
  gym_overhead_cablu:["Stai cu spatele la aparat și ții frânghia în spatele capului, cu coatele lângă urechi.","Întinzi brațele în față și în sus.","Te întorci încet, mișcând doar antebrațele."],
  db_reverse_fly_banca:["Te culci cu pieptul pe banca înclinată, cu bărbia peste capătul ei. Ganterele atârnă în jos.","Deschizi brațele în lateral, ca niște aripi, până la înălțimea umerilor.","Le cobori încet. Pieptul rămâne pe bancă."],
  db_sumo:["Stai cu picioarele mult depărtate și vârfurile în afară. Ții o ganteră cu amândouă mâinile, în fața ta.","Cobori drept în jos, cu spatele drept. Genunchii merg în direcția vârfurilor.","Împingi în călcâie și te ridici, strângând fesele."],
  db_fluturari:["Te culci pe banca înclinată, cu ganterele deasupra pieptului și palmele față în față.","Deschizi brațele în lateral, cu coatele puțin îndoite, până simți pieptul întins.","Le aduci înapoi, ca și cum ai îmbrățișa un copac."],
  db_fluturari_plat:["Te culci pe bancă, cu ganterele deasupra pieptului și palmele față în față.","Deschizi brațele în lateral, cu coatele puțin îndoite, până ajung la nivelul băncii.","Le aduci înapoi, ca și cum ai îmbrățișa un copac."],
  gym_chest_press:["Reglezi scaunul ca mânerele să fie la nivelul pieptului și stai cu spatele lipit de spătar.","Împingi mânerele înainte, până brațele sunt aproape întinse.","Le lași înapoi încet, spre piept."],
  cable_lateral:["Stai cu o parte spre aparat și ții mânerul cu mâna din partea cealaltă. Cablul vine de jos.","Ridici brațul în lateral, doar până la înălțimea umărului.","Îl cobori încet. Faci toate repetările, apoi schimbi mâna."],
  gym_leg_press:["Stai pe aparat cu spatele lipit de spătar și tălpile pe platformă, cât umerii de depărtate.","Cobori platforma încet, până genunchii sunt îndoiți cât la un scaun.","Împingi înapoi, fără să întinzi genunchii de tot."],
  gym_calf:["Stai la aparat cu vârfurile pe platformă și călcâiele în aer.","Te ridici pe vârfuri cât poți de sus și stai o secundă.","Cobori călcâiele încet, sub nivelul platformei."],
  gym_preacher_curl:["Stai pe scaun, cu brațele întinse pe perna înclinată și pieptul lipit de ea.","Îndoi coatele și ridici greutatea spre umeri.","Cobori încet, până brațele sunt aproape întinse."],
  gym_shoulder_press:["Reglezi scaunul ca mânerele să fie la nivelul umerilor și stai cu spatele lipit de spătar.","Împingi mânerele în sus, până brațele sunt aproape întinse.","Le lași în jos încet, până la umeri."],
  db_impins_podea:["Te culci pe podea, cu genunchii îndoiți. Ții ganterele deasupra pieptului, cu brațele întinse.","Îndoi coatele și cobori încet, până brațele ating ușor podeaua.","Te oprești o clipă, apoi împingi ganterele înapoi sus."],
  db_ramat_scaun:["Pui o mână pe un scaun lipit de perete și te apleci, cu spatele drept. Gantera atârnă în cealaltă mână.","Tragi gantera spre șold, cu cotul pe lângă corp.","O lași în jos încet. Faci toate repetările, apoi schimbi mâna."],
  db_ramat_aplecat:["Stai cu genunchii puțin îndoiți și împingi fesele în spate, până te apleci pe jumătate. Spatele e drept, ganterele atârnă.","Tragi ganterele spre șolduri și apropii omoplații.","Le lași în jos încet. Trunchiul rămâne nemișcat."],
  db_pullover_podea:["Te culci pe podea, cu genunchii îndoiți. Ții o ganteră cu amândouă mâinile deasupra pieptului.","Duci gantera în arc peste cap, cu coatele puțin îndoite, până aproape de podea.","O aduci înapoi deasupra pieptului, pe același drum."],
  db_glute_bridge:["Te culci pe spate, cu genunchii îndoiți și tălpile pe podea. Gantera stă pe șolduri, pe un prosop, și o ții cu mâinile.","Împingi în călcâie și ridici bazinul, până corpul e drept de la umeri la genunchi.","Strângi fesele o secundă, apoi cobori încet."],
  bara_rdl:["Stai în picioare, cu bara în fața coapselor și genunchii puțin îndoiți.","Împingi fesele în spate, ca și cum ai închide o ușă cu ele. Bara coboară lipită de picioare, spatele rămâne drept.","Când simți că te trage în spatele coapselor, te ridici strângând fesele."],
  bara_glute_bridge:["Stai pe podea și rulezi bara până pe șolduri, cu un prosop gros sub ea. Te culci pe spate, cu genunchii îndoiți.","Împingi în călcâie și ridici bazinul, până corpul e drept de la umeri la genunchi. Ții bara cu mâinile.","Strângi fesele o secundă, apoi cobori încet."],
  bara_biceps:["Stai drept și ții bara cu palmele în față, cât umerii de depărtate.","Îndoi coatele și ridici bara spre umeri. Coatele stau lângă corp.","O cobori încet, până brațele sunt întinse. Dacă trebuie să te legeni, e prea grea."],
  kb_impins_podea:["Te culci pe podea și ții kettlebellul cu o mână deasupra pieptului. Bila stă pe antebraț, încheietura e dreaptă.","Îndoi cotul și cobori încet, până brațul atinge ușor podeaua.","Împingi înapoi sus. Faci toate repetările, apoi schimbi mâna."],
  kb_impins_sus:["Stai în picioare și aduci kettlebellul la umăr cu amândouă mâinile. Apoi îl ții cu una, cu bila pe antebraț.","Strângi abdomenul și fesele și împingi brațul în sus, lângă ureche.","Cobori încet la umăr. Faci toate repetările, apoi schimbi mâna."],
  kb_goblet:["Ții kettlebellul la piept, cu amândouă mâinile. Tălpile stau cât umerii de depărtate.","Cobori ca și cum te-ai așeza pe un scaun. Genunchii merg în direcția vârfurilor, călcâiele rămân pe podea.","Împingi în călcâie și te ridici drept."],
  kb_rdl:["Stai în picioare, cu kettlebellul ținut în fața coapselor cu amândouă mâinile și genunchii puțin îndoiți.","Împingi fesele în spate, ca și cum ai închide o ușă cu ele. Kettlebellul coboară drept, spatele rămâne drept.","Când simți că te trage în spatele coapselor, te ridici strângând fesele."],
  kb_swing:["Pui kettlebellul pe podea, la un pas în față. Împingi fesele în spate, cu spatele drept, și îl prinzi cu amândouă mâinile.","Îl tragi printre picioare, apoi te îndrepți repede din șolduri. El urcă singur până la piept; brațele doar îl țin.","Îl lași să cadă înapoi printre picioare și împingi iar fesele în spate."],
  kb_glute_bridge:["Te culci pe spate, cu genunchii îndoiți și tălpile pe podea. Kettlebellul stă pe șolduri, pe un prosop, și îl ții de mâner.","Împingi în călcâie și ridici bazinul, până corpul e drept de la umeri la genunchi.","Strângi fesele o secundă, apoi cobori încet."],
  kb_fandari:["Stai drept și ții kettlebellul la piept, cu amândouă mâinile.","Faci un pas mare în spate și cobori, până genunchiul din spate ajunge aproape de podea.","Împingi în călcâiul din față și te întorci în picioare. Apoi celălalt picior."],
  kb_ramat:["Pui o mână pe un scaun lipit de perete și te apleci, cu spatele drept. Kettlebellul atârnă în cealaltă mână.","Tragi kettlebellul spre șold, cu cotul pe lângă corp.","Îl lași în jos încet. Faci toate repetările, apoi schimbi mâna."],
  kb_ramat_doua:["Ții kettlebellul cu amândouă mâinile și împingi fesele în spate, până te apleci pe jumătate. Spatele e drept.","Tragi kettlebellul spre buric, cu coatele pe lângă corp, și apropii omoplații.","Îl lași în jos încet. Trunchiul rămâne nemișcat."],
  kb_pullover:["Te culci pe podea, cu genunchii îndoiți. Ții kettlebellul cu amândouă mâinile deasupra pieptului.","Îl duci în arc peste cap, cu coatele puțin îndoite, până aproape de podea.","Îl aduci înapoi deasupra pieptului, pe același drum."],
  kb_biceps:["Stai drept și ții kettlebellul cu amândouă mâinile, de părțile laterale ale mânerului.","Îndoi coatele și îl ridici spre piept. Coatele stau lângă corp.","Îl cobori încet, până brațele sunt întinse."],
  kb_triceps:["Ții kettlebellul cu amândouă mâinile, deasupra capului.","Îndoi doar coatele și îl cobori în spatele capului. Coatele rămân lângă urechi.","Întinzi brațele și îl ridici înapoi."],
  kb_calf:["Stai cu vârfurile pe o treaptă și călcâiele în aer. Ții kettlebellul într-o mână, cu cealaltă te ții de perete.","Te ridici pe vârfuri cât poți de sus și stai o secundă.","Cobori călcâiele încet, sub nivelul treptei."],
  kb_carry:["Stai drept, cu kettlebellul într-o singură mână, pe lângă corp.","Mergi încet prin cameră, cu pași mici, fără să te apleci spre greutate.","La jumătatea timpului schimbi mâna. N-ai loc? Mergi pe loc."],
  el_impins:["Treci banda pe după spate, sub brațe, și ții capetele lângă piept. Un picior stă puțin în față.","Împingi mâinile înainte, până brațele sunt aproape întinse.","Le aduci înapoi încet. Banda nu te trage, o ții tu."],
  el_impins_sus:["Calci cu tălpile pe mijlocul benzii și ții capetele la umeri.","Împingi mâinile în sus, până brațele sunt întinse. Burta stă încordată.","Cobori încet, până la umeri."],
  el_tras_sus:["Prinzi banda sus, în ușa închisă. Tragi întâi o dată de probă. Îngenunchezi cu fața la ea.","Tragi mâinile spre umeri, ducând coatele în jos, pe lângă corp.","Le lași să urce încet, până brațele sunt întinse."],
  el_ramat:["Te așezi pe podea, cu banda trecută pe după tălpi și capetele în mâini. Spatele e drept.","Tragi mâinile spre burtă, cu coatele pe lângă corp, și apropii omoplații.","Întinzi brațele încet. Trunchiul rămâne nemișcat."],
  el_squat:["Calci cu tălpile pe bandă, cât umerii de depărtate, și ții capetele la umeri.","Cobori ca și cum te-ai așeza pe un scaun. Călcâiele rămân pe podea.","Împingi în călcâie și te ridici drept."],
  el_rdl:["Calci cu tălpile pe bandă și ții capetele scurt, cu brațele întinse în jos.","Împingi fesele în spate și te apleci cu spatele drept, până simți întinderea în spatele coapsei.","Te ridici împingând șoldurile înainte și strângi fesele."],
  el_laterale:["Calci banda cu o talpă și ții capetele pe lângă corp.","Ridici brațele în lateral, până la înălțimea umerilor.","Le cobori încet, fără să lași banda să le tragă."],
  el_fata:["Ții banda în fața pieptului, cu brațele întinse. Mâinile sunt cât umerii de depărtate.","Depărtezi mâinile în lateral, până banda îți atinge pieptul.","Revii încet. Brațele rămân întinse."],
  el_biceps:["Calci pe bandă și ții capetele cu palmele înainte, brațele pe lângă corp.","Îndoi coatele și ridici mâinile spre umeri. Coatele stau lângă corp.","Cobori încet, până brațele sunt întinse."],
  el_triceps:["Calci pe un capăt al benzii. Celălalt îl ții cu amândouă mâinile în spatele capului.","Întinzi brațele în sus. Coatele stau lângă urechi.","Îndoi coatele încet și cobori mâinile în spatele capului."],
  el_antirot:["Prinzi banda în ușa închisă, la înălțimea pieptului. Stai cu umărul spre ușă și mâinile la piept.","Întinzi brațele drept în față și stai o secundă. Nu lași banda să te rotească.","Aduci mâinile înapoi la piept. Apoi faci la fel cu partea cealaltă."],
  mini_pod:["Te culci pe spate, cu genunchii îndoiți și banda scurtă pusă deasupra genunchilor.","Împingi în călcâie și ridici bazinul. Genunchii împing banda în lateral.","Stai o secundă sus, apoi cobori încet."],
  mini_lateral:["Pui banda scurtă deasupra genunchilor și îndoi puțin genunchii.","Faci pași mici în lateral. Banda rămâne întinsă.","Faci la fel înapoi, cu piciorul celălalt."],
  gym_leg_curl:["Te așezi în aparat, cu spatele lipit de spătar, genunchii la marginea scaunului și rola pe partea din spate a gleznelor.","Îndoi genunchii și tragi rola în jos, spre scaun, cât poți.","Întinzi picioarele încet, fără să lași greutățile să se lovească."],
  bw_ridicari_picioare:["Te culci pe spate, cu picioarele întinse și mâinile sub fese.","Ridici picioarele întinse, până arată spre tavan. Dacă e greu, îndoi puțin genunchii.","Le cobori încet, fără să atingi podeaua. Mijlocul rămâne lipit de podea."],
  mg_leg_curl:["Te culci pe spate, cu călcâiele pe minge și palmele pe podea. Ridici bazinul.","Îndoi genunchii și tragi mingea spre tine. Bazinul rămâne sus.","Împingi mingea încet înapoi, până picioarele sunt întinse."],
  mg_abdomene:["Te așezi pe minge și mergi cu tălpile înainte, până mijlocul spatelui stă pe ea.","Strângi abdomenul și ridici umerii. Bărbia nu se lipește de piept.","Cobori încet, până te întinzi peste minge."],
  mg_perete:["Pui mingea între mijlocul spatelui și perete. Tălpile stau cu un pas mai în față.","Cobori încet, cu mingea rulând pe perete, până coapsele sunt aproape orizontale.","Împingi în călcâie și te ridici."],
  mg_extensii:["Te întinzi cu burta pe minge și te sprijini pe vârfurile picioarelor. Mâinile stau lângă cap.","Ridici trunchiul, până corpul e drept. Nu mai sus.","Cobori încet peste minge."],
  mg_rostogolire:["Stai în genunchi, pe ceva moale, cu antebrațele pe minge.","Rostogolești mingea înainte, încet, cât poți ține spatele drept.","Strângi abdomenul și o tragi înapoi."],
  md_squat:["Ții mingea la piept cu amândouă mâinile. Tălpile stau cât umerii de depărtate.","Cobori ca și cum te-ai așeza pe un scaun. Călcâiele rămân pe podea.","Împingi în călcâie și te ridici drept."],
  md_impins_sus:["Stai drept și ții mingea la piept, cu amândouă mâinile.","Împingi mingea în sus, până brațele sunt întinse deasupra capului.","O cobori încet, până la piept."],
  md_fandari:["Stai drept și ții mingea la piept.","Faci un pas mare în spate și cobori, până genunchiul din spate e aproape de podea.","Împingi în piciorul din față și revii. Apoi schimbi piciorul."],
  md_rotiri:["Te așezi pe podea, cu genunchii îndoiți și mingea la piept. Te lași puțin pe spate, cu spatele drept.","Rotești umerii și mingea spre dreapta.","Treci încet spre stânga. O dreaptă și o stângă = o repetare."],
  ch_ramat:["Prinzi chingile sus, în ușa închisă sau de o bară. Tragi întâi de probă. Ții mânerele și te lași pe spate.","Tragi pieptul spre mâini, cu coatele pe lângă corp.","Revii încet, până brațele sunt întinse. Corpul rămâne drept."],
  ch_flotari:["Stai cu spatele la prindere și ții mânerele în fața pieptului, cu brațele întinse. Te apleci înainte.","Îndoi coatele și cobori pieptul între mâini. Corpul e drept ca o scândură.","Împingi și revii, până brațele sunt întinse."],
  ch_squat:["Ții mânerele în față, cu brațele aproape întinse. Tălpile stau cât umerii de depărtate.","Cobori ca și cum te-ai așeza pe un scaun. Chingile te ajută să-ți ții echilibrul.","Împingi în călcâie și te ridici, fără să te tragi în mâini."],
  ch_leg_curl:["Te culci pe spate și pui călcâiele în chingi, aproape de podea. Ridici bazinul.","Tragi călcâiele spre fese. Bazinul rămâne sus.","Întinzi picioarele încet."],
  ch_biceps:["Ții mânerele cu palmele spre tine și te lași pe spate, cu corpul drept.","Îndoi coatele și aduci mâinile spre frunte. Coatele rămân sus.","Întinzi brațele încet."],
  ch_fata:["Ții mânerele cu brațele întinse în față și te lași puțin pe spate.","Deschizi brațele în sus, ca litera Y. Coatele rămân întinse.","Revii încet, cu corpul drept."],
  pr_dips:["Te sprijini pe bare, cu brațele întinse și genunchii îndoiți.","Îndoi coatele și cobori încet, până umerii ajung la nivelul coatelor.","Împingi în bare și te ridici, până brațele sunt întinse."],
  pr_genunchi:["Te sprijini pe bare, cu brațele întinse și picioarele atârnând.","Ridici genunchii spre piept, fără să te legeni.","Cobori picioarele încet."],
  pr_ramat:["Te culci sub bare și le prinzi. Corpul e drept, sprijinit pe călcâie; mai ușor, cu genunchii îndoiți.","Tragi pieptul spre bare și apropii omoplații.","Cobori încet, până brațele sunt întinse."],
  ro_genunchi:["Stai în genunchi, pe ceva moale, cu mâinile pe roată, sub umeri.","Rostogolești roata înainte, încet, cât poți ține spatele drept.","Strângi abdomenul și tragi roata înapoi."],
  ro_perete:["Stai în genunchi, pe ceva moale, cu fața la perete și mâinile pe roată.","Rostogolești roata înainte, până atinge peretele. El te oprește la timp.","Strângi abdomenul și tragi roata înapoi."]
};

// Banda scurtă, pe coapse, puțin deasupra genunchilor
function scurta(P){
  if(P.f){var hy=P.hy==null?80:P.hy,A=atinge([107,hy],[100+P.g[0],P.g[1]],CO+GA),k=mij([107,hy],A,CO,GA,-(P.g[2]==null?1:P.g[2])),x=k[0]-1+5,y=k[1]-7;return lin([[200-x,y],[x,y]],5,'w0');}
  var H=P.H||plus(P.S,dir(P.t||0),-TR),G=atinge(H,P.g,CO+GA),K=mij(H,G,CO,GA,-1),q=[H[0]+(K[0]-H[0])*.72,H[1]+(K[1]-H[1])*.72],l=Math.sqrt(Math.pow(K[0]-H[0],2)+Math.pow(K[1]-H[1],2)),n0=[-(K[1]-H[1])/l*7,(K[0]-H[0])/l*7];
  return lin([[q[0]-n0[0],q[1]-n0[1]],[q[0]+n0[0],q[1]+n0[1]]],5,'w0');
}
function cadru(e,P,sag){
  var ob=obiecte(e.o)+obiecte(P.o),h=P.u||P.la?'':'<path d="M6 150H194" class="t" stroke-width="2.5"/>',pe='';
  if(e.fa){var M=P.f||P.u?[100+P.m[0],P.m[1]]:P.m;ob+=OB[e.fa[0]](M[0],M[1],e.fa[1],e.fa[2]);}
  if(e.fa2)ob+=OB.elastic(100-P.m[0],P.m[1],200-e.fa[1],e.fa[2]);
  if(e.fg)ob+=OB.elastic(P.g[0],P.g[1]-2,e.fg[0],e.fg[1]);
  if(e.mm)ob+=OB.elastic(100-P.m[0],P.m[1],100+P.m[0],P.m[1]);
  if(e.ro){ob+=OB.rola(P.g[0]+e.ro[0],P.g[1]+e.ro[1],6);}
  if(e.fp)ob+=OB.placa(P.g[0]+5,P.g[1]-9,40,-32);
  if(e.fp2)ob+=OB.prosop(P.m[0],P.m[1],P.g[0]+5,P.g[1]+4);
  if(e.pr)ob+=OB.prosop(P.g[0]-10,148,P.g[0]+10,148);
  if(e.pe){var d=dir(P.t),H=P.H||plus(P.S,d,-TR);pe=OB[e.pe](H[0]-2-d[1]*0,H[1]-(e.pe==='discuri'?14:17));}
  var om=P.f||P.u?fata(P):lateral(P,pe);
  if(e.mb)om+=scurta(P);
  if(P.W)om+=greu(P.W[0],[P.W[1],P.W[2]]);
  if(P.w1)om+=greu(P.w1,[100,P.m[1]+8]);
  return h+ob+om+(sag?sageata(sag):'');
}
// Cât loc ocupă pe înălțime (la fel în amândouă pozițiile, ca omul să nu-și schimbe mărimea)
function sus(e){
  if(e.sus===1)return [-18,78];
  var y=100,v=function(k){if(k<y)y=k;};
  [e.a,e.b].forEach(function(P){if(!P)return;
    if(P.f)v((P.y==null?36:P.y)-28);
    else{var d=dir(P.L?P.L[2]:P.t||0),S=P.S||plus(P.L?plus([P.L[0],P.L[1]],d,CO+GA):P.H,d,TR);v(plus(S,dir(P.h==null?(P.L?P.L[2]:P.t||0):P.h),CP)[1]-11);}
    if(P.m)v(P.m[1]-(P.w==='b'||P.w==='B'?18:P.w==='k180'?22:P.w?15:5));
    if(P.k)v(P.k[1]-10);
    if(e.fp)v(P.g[1]-34); // placa de la talpă
  });
  if(e.y!=null)v(e.y); // chinga prinsă sus, picioarele pe minge
  if(e.s)v(Math.min(e.s[1],e.s[3])-5);
  (e.o||[]).forEach(function(o){if(/stalp|usa|brat|^bara/.test(o[0]))v(-16);});
  y=Math.max(-26,Math.floor(y));
  return [y,(e.sus?160:154)-y];
}
// Desenul unui exercițiu: [prima poziție, a doua] ca svg; null dacă n-are
function desen(id){
  var e=D[id];if(!e)return null;
  var v=sus(e),f=function(P,s){return '<svg viewBox="0 '+v[0]+' 200 '+v[1]+'" aria-hidden="true">'+cadru(e,P,s)+'</svg>';};
  DEP=0;var a=f(e.a,e.una?null:e.s),b=e.una?'':f(e.b);
  return {a:a,b:b,sus:!!e.sus,dep:DEP};
}
var API={desen:desen,pasi:function(id){return PASI[id]||null;},D:D,PASI:PASI,mij:mij};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.Desene=API;
})(typeof window!=='undefined'?window:this);
