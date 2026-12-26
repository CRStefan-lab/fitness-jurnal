/* ═══════════════════════════════════════════════════════════════
   FITNESS JURNAL — GENERATOR DE PROGRAM PERSONALIZAT
   Rule-based, determinist (aceleași inputs → același program).
   Motorul de 8 săptămâni (progresie + deload + cicluri) rămâne
   identic pentru toate obiectivele — generatorul produce doar
   "combustibilul": exerciții, split, volum, nutriție, checklist.

   Rulează și în browser (window.ProgramGenerator) și în Node (tests).
   NU e încă referențiat din index.html — integrarea vine separat.
   ═══════════════════════════════════════════════════════════════ */
(function(root){
'use strict';

/* ───────────────────────────────────────────────────────────────
   BIBLIOTECA DE EXERCIȚII
   equipment: 'gantere','banca','bara','tractiuni','cablu','aparate', 'kettlebell', 'elastic' (bandă lungă), 'mini' (bandă scurtă),
              'chingi' (TRX sau inele), 'paralele', 'minge' (mare), 'medicinala' (sau sac de nisip), 'roata'
   pattern:  push_h, push_v, izo_umeri, izo_piept, triceps,
             squat, hinge, lunge, gambe, glute,
             pull, spate_post, biceps, core
   level: 1 = începător ok · 2 = necesită tehnică/forță de bază
   prio:  ordinea de preferință în pattern (mai mic = preferat)
   reps:  intervalul propriu de repetări (îl păstrează oriunde e pus) · repsWhy: de ce e altul ('long' = fără greutate,
          primele repetări sunt ușoare · 'short' = greu de la prima repetare) · half: grupa care primește jumătate din set
   sub:   felul mișcării în grupele amestecate · regressionOf: id-ul variantei mai grele a aceleiași mișcări
   oneDb: true → la gantere se lucrează cu UNA singură (goblet, ramat cu un braț…): calculatorul numără discurile pentru una, nu pentru două (v207)
   gymOnly: true → doar profil sală (necesită rack/siguranță)
   risky: true → marcat "opțional, când tehnica e solidă"
   ─────────────────────────────────────────────────────────────── */
var EXERCISE_DB=[
  // ── PUSH ORIZONTAL (piept) ──
  {id:'db_impins_inclinat',name:'Împins gantere bancă înclinată 30–45°',muscle:'Piept',pattern:'push_h',equipment:['gantere','banca'],level:1,compound:true,starEligible:true,prio:1,
   yt:'incline dumbbell press 30 degree bench form',ghid:{banca:'înclinată la 30°; 45° dacă a ta nu are treapta asta',vezi:'banca înclinată la 30°, nu mai mult de 45°; coatele la 45° față de corp',start:'Bancă la 30° (ideal); dacă banca ta nu are treapta asta, 45° e acceptabil. Gantere la nivelul pieptului, coate la 45° față de corp.',move:'Împingi în sus ușor spre interior. Cobori lent 2 sec cu întindere completă.',err:'Coatele prea depărtate de corp. Banca mai ridicată de 45°: lucrează umărul în loc de piept.',tip:'30° e unghiul optim pentru pieptul superior; la 45° lucrează mai mult umărul, peste 45° nu are rost (Rodríguez-Ridao 2020).'}},
  {id:'db_impins_orizontal',name:'Împins gantere bancă orizontală 0°',muscle:'Piept',pattern:'push_h',equipment:['gantere','banca'],level:1,compound:true,starEligible:true,prio:2,
   yt:'flat dumbbell bench press form',ghid:{banca:'plată',vezi:'banca plată, gantere (nu bară), coborâre lentă până la piept',start:'Bancă plată (0°). Gantere deasupra pieptului, brațe întinse.',move:'Cobori controlat la piept, împingi înapoi sus.',err:'Ganterele se ating sus cu impact. Cobori prea rapid.',tip:'Picioarele ferme pe podea, omoplații strânși.'}},
  {id:'gym_bench_bara',name:'Împins cu bara la bancă (bench press)',muscle:'Piept',pattern:'push_h',equipment:['bara','banca'],level:2,compound:true,starEligible:true,prio:1,gymOnly:true,
   yt:'barbell bench press form tutorial',ghid:{banca:'plată',vezi:'bara în rack, priza puțin mai lată decât umerii, fesele rămân pe bancă',start:'Bancă plată (0°) în rack. Priza puțin mai lată decât umerii.',move:'Cobori bara la piept controlat, împingi exploziv.',err:'Lași bara să sară din piept. Fesele se ridică de pe bancă.',tip:'La sală, rogi pe cineva să stea lângă tine sau pui opritoarele barei.'}},
  {id:'gym_chest_press',name:'Chest press la aparat',muscle:'Piept',pattern:'push_h',equipment:['aparate'],level:1,compound:true,starEligible:true,prio:3,
   yt:'machine chest press form',ghid:{vezi:'mânerele la nivelul pieptului, umerii jos, departe de urechi',start:'Reglează scaunul: mânerele la nivelul pieptului.',move:'Împingi înainte complet, revii controlat.',err:'Umerii se ridică spre urechi.',tip:'Bun pentru început: aparatul îți ține mișcarea dreaptă.'}},
  {id:'bw_flotari',name:'Flotări clasice',muscle:'Piept',pattern:'push_h',equipment:[],level:1,compound:true,starEligible:true,prio:4,
   yt:'push up proper form',ghid:{vezi:'corpul drept ca o scândură, coatele spre spate, nu deschise lateral',start:'Plank cu brațele la lățimea umerilor, corp drept.',move:'Cobori controlat până pieptul aproape atinge podeaua, împingi sus.',err:'Șoldurile cad. Coatele ies drept în lateral.',tip:'Prea greu? Fă-le cu mâinile pe bancă. Prea ușor? Picioarele ridicate.'}},
  // v175: varianta ușoară a flotărilor, ca începătorul fără echipament să nu aibă aceleași flotări de două ori pe săptămână
  {id:'bw_flotari_banca',regressionOf:'bw_flotari',reps:'10–20',repsWhy:'long',name:'Flotări cu mâinile pe bancă',muscle:'Piept',pattern:'push_h',equipment:[],level:1,compound:true,starEligible:true,prio:5.5,
   yt:'incline push up hands on bench form',ghid:{vezi:'mâinile sus, pe o bancă sau pe un scaun stabil, picioarele pe podea, corpul drept',start:'Mâinile pe marginea unei bănci, a unui scaun stabil lipit de perete sau a canapelei, la lățimea umerilor. Picioarele în spate, corpul drept ca o scândură.',move:'Cobori pieptul spre margine cu coatele spre spate, împingi înapoi sus.',err:'Șoldurile cad sau rămân sus. Coatele deschise lateral.',tip:'Cu cât sprijinul e mai jos, cu atât e mai greu. Când faci ușor 20, treci la flotările clasice, pe podea.'}},
  // v222: a doua variantă ușoară, ca începătorul fără echipament să nu primească flotări clasice în niciuna dintre zile
  {id:'bw_flotari_genunchi',regressionOf:'bw_flotari',reps:'10–20',repsWhy:'long',name:'Flotări pe genunchi',muscle:'Piept',pattern:'push_h',equipment:[],level:1,compound:true,starEligible:true,easyOnly:true,prio:5.7,
   yt:'knee push up proper form',ghid:{vezi:'genunchii pe podea, corpul drept de la genunchi până la umeri, coatele spre spate',start:'Genunchii pe un covor sau pe un prosop împăturit, mâinile sub umeri. Corpul drept de la genunchi până la cap.',move:'Cobori pieptul spre podea cu coatele spre spate, împingi înapoi sus.',err:'Fesele rămân sus. Cobori doar capul, nu pieptul.',tip:'Strângi fesele și abdomenul, ca mijlocul să nu cadă. Când faci ușor 20, treci la flotările clasice.'}},
  {id:'bw_flotari_declinate',name:'Flotări cu picioarele ridicate',muscle:'Piept superior',pattern:'push_h',equipment:[],level:2,compound:true,starEligible:true,prio:5,
   yt:'decline push up feet elevated form',ghid:{vezi:'picioarele pe scaun sau bancă, mâinile pe podea, spatele drept',start:'Flotare cu picioarele pe scaun/bancă.',move:'Cobori controlat, împingi sus. Accent pe pieptul superior.',err:'Mijlocul cade.',tip:'Ții abdomenul încordat tot timpul.'}},

  // ── PUSH VERTICAL (umeri) ──
  {id:'db_impins_deasupra',name:'Împins gantere deasupra capului (bancă 80–90°)',muscle:'Umeri',pattern:'push_v',equipment:['gantere','banca'],level:1,compound:true,starEligible:true,prio:1,
   yt:'seated dumbbell shoulder press form',ghid:{banca:'aproape dreaptă, la 80–90°',vezi:'așezat pe bancă aproape verticală (80–90°), gantere de la umeri în sus',start:'Bancă 80–90°. Gantere la nivelul umerilor, palme față în față.',move:'Împingi în sus până brațele aproape întinse. Cobori la urechi.',err:'Spatele se arcuiește.',tip:'Ții abdomenul încordat tot timpul.'}},
  // v223: pentru banca dreaptă, care nu se ridică (`flatOnly`: nu se dau și nu se propun decât atunci)
  {id:'db_impins_picioare',name:'Împins gantere deasupra capului, din picioare',muscle:'Umeri',pattern:'push_v',equipment:['gantere'],level:1,compound:true,starEligible:true,flatOnly:true,prio:1.5,
   yt:'standing dumbbell overhead press form',ghid:{vezi:'în picioare, ganterele pornesc de la umeri și urcă drept, fără să se lase pe spate',start:'În picioare, tălpile la lățimea șoldurilor. Ganterele la nivelul umerilor, palmele față în față.',move:'Strângi fesele și abdomenul, împingi în sus până brațele sunt aproape întinse. Cobori încet la umeri.',err:'Te lași pe spate ca să împingi. Îți iei avânt din genunchi.',tip:'Dacă spatele se arcuiește, iei gantere mai ușoare sau stai pe marginea băncii.'}},
  {id:'bara_ohp',name:'Împins cu bara deasupra capului (OHP)',muscle:'Umeri',pattern:'push_v',equipment:['bara'],level:2,compound:true,starEligible:true,prio:2,
   yt:'standing barbell overhead press form',ghid:{vezi:'în picioare, bara pornește de la clavicule și urcă pe lângă față',start:'Stând, bara la clavicule, priza la lățimea umerilor.',move:'Împingi vertical pe lângă față, blochezi sus. Cobori controlat.',err:'Mijlocul se arcuiește mult. Bara ocolește prin față în loc să urce drept.',tip:'Strângi fesele: îți țin spatele drept.'}},
  {id:'gym_shoulder_press',name:'Shoulder press la aparat',muscle:'Umeri',pattern:'push_v',equipment:['aparate'],level:1,compound:true,starEligible:true,prio:3,
   yt:'machine shoulder press form',ghid:{vezi:'scaunul reglat cu mânerele la umeri, spatele lipit de spătar',start:'Scaun reglat: mânerele la nivelul umerilor.',move:'Împingi sus complet, revii controlat.',err:'Umerii ridicați spre urechi.',tip:'Spatele lipit de spătar.'}},
  {id:'bw_pike_pushup',name:'Pike push-up',muscle:'Umeri',pattern:'push_v',equipment:[],level:2,compound:true,starEligible:true,prio:4,
   yt:'pike push up form',ghid:{vezi:'corpul în V întors, fesele sus; coboară capul, nu pieptul',start:'Poziție V inversat — fese sus, palme pe podea.',move:'Cobori capul spre podea, împingi înapoi.',err:'Corpul prea întins: devine o flotare obișnuită.',tip:'Așa lucrezi umerii fără greutăți.'}},
  {id:'bw_pike_genunchi',regressionOf:'bw_pike_pushup',name:'Pike push-up pe genunchi',muscle:'Umeri',pattern:'push_v',equipment:[],level:1,compound:true,starEligible:true,prio:5,
   yt:'pike push up on knees beginner',ghid:{vezi:'pe genunchi, fesele spre călcâie, greutatea pe umeri',start:'În patru labe, fesele spre călcâie, palmele în față — greutatea pe umeri.',move:'Cobori fruntea spre podea îndoind coatele, împingi înapoi.',err:'Coatele ies drept în lateral.',tip:'De aici pornești. Când devine ușor, o faci cu picioarele întinse.'}},

  // ── IZOLĂRI UMERI ──
  {id:'db_ridicari_laterale',name:'Ridicări laterale cu gantere',muscle:'Umeri lateral',pattern:'izo_umeri',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:1,
   yt:'dumbbell lateral raise form',ghid:{vezi:'brațele urcă lateral doar până la umeri, fără balans',start:'Stând, gantere pe lângă corp, coate ușor îndoite.',move:'Ridici lateral până la umeri. Cobori lent.',err:'Îți iei avânt. Ridici mai sus de umeri.',tip:'Greutate mică: ca și cum ai turna apă dintr-un pahar.'}},
  {id:'cable_lateral',name:'Ridicări laterale la cablu',muscle:'Umeri lateral',pattern:'izo_umeri',equipment:['cablu'],level:1,compound:false,starEligible:false,prio:2,
   yt:'cable lateral raise form',ghid:{vezi:'cablul jos, lângă corp; brațul urcă lateral până la umăr',start:'Cablul jos, lateral față de corp.',move:'Ridici brațul lateral până la umăr.',err:'Corpul se înclină.',tip:'Cablul trage la fel de tare pe toată mișcarea.'}},

  // ── IZOLĂRI PIEPT ──
  {id:'db_fluturari',name:'Fluturări gantere bancă înclinată',muscle:'Piept',pattern:'izo_piept',equipment:['gantere','banca'],level:1,compound:false,starEligible:false,prio:1,
   yt:'incline dumbbell fly form',ghid:{banca:'înclinată la 30°; 45° dacă a ta nu are treapta asta',vezi:'banca înclinată la 30°, coatele ușor îndoite și fixe, brațele se deschid în arc',start:'Bancă la 30°; 45° dacă banca ta nu are treapta asta. Gantere deasupra pieptului, coate ușor îndoite.',move:'Deschizi brațele în arc, revii strângând pieptul.',err:'Coatele se îndoaie prea mult (devine împins).',tip:'Ca și cum ai îmbrățișa un copac.'}},
  {id:'db_fluturari_plat',name:'Fluturări gantere bancă plată',muscle:'Piept',pattern:'izo_piept',equipment:['gantere','banca'],level:1,compound:false,starEligible:false,flatOnly:true,prio:1.5,
   yt:'flat bench dumbbell fly form',ghid:{banca:'plată',vezi:'culcat pe banca plată, coatele ușor îndoite și fixe, brațele se deschid în arc',start:'Culcat pe banca plată, ganterele deasupra pieptului, palmele față în față, coatele ușor îndoite.',move:'Deschizi brațele în arc până simți pieptul întins, revii strângând pieptul.',err:'Cobori prea jos și trage umărul. Coatele se îndoaie și devine împins.',tip:'Greutate mică: te oprești când coatele ajung la nivelul băncii.'}},
  {id:'gym_pec_deck',name:'Fluturări la aparat (pec deck)',muscle:'Piept',pattern:'izo_piept',equipment:['aparate'],level:1,compound:false,starEligible:false,prio:2,
   yt:'pec deck machine fly form',ghid:{vezi:'mânerele la nivelul pieptului, brațele se închid în față',start:'Scaun reglat: mânerele la nivelul pieptului.',move:'Aduci brațele în față, strângi pieptul 1 sec.',err:'Umerii se rotesc în față.',tip:'Pieptul sus, omoplații strânși.'}},

  // ── TRICEPS ──
  // Dovezi: extensiile DEASUPRA CAPULUI cresc capul lung cu ~45% mai mult
  // decât pushdown-ul și bat pushdown-ul pe TOATE capetele (Maeo 2023, EJSS)
  {id:'gym_overhead_cablu',sub:'oh',swapNote:'Cu brațul deasupra capului, tricepsul e întins cât lucrează, deci crește mai mult.',name:'Extensii triceps deasupra capului la cablu',muscle:'Triceps (cap lung)',pattern:'triceps',equipment:['cablu'],level:1,compound:false,starEligible:false,prio:1,
   yt:'overhead cable triceps extension form',ghid:{vezi:'cu spatele la cablu, frânghia deasupra capului, coatele lângă urechi',start:'Cu spatele la cablu (setat jos/mediu), frânghia deasupra capului, coatele lângă urechi.',move:'Extinzi brațele complet în față-sus, revii lent lăsând tricepsul să se întindă.',err:'Coatele se deschid în lateral. Trunchiul se apleacă prea mult.',tip:'Cu brațele deasupra capului, tricepsul crește mai mult decât cu ele pe lângă corp (Maeo 2023).'}},
  {id:'db_extensii_triceps',oneDb:true,sub:'oh',swapNote:'Cu brațul deasupra capului, tricepsul e întins cât lucrează, deci crește mai mult.',name:'Extensii triceps cu ganteră (deasupra capului)',muscle:'Triceps (cap lung)',pattern:'triceps',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:2,
   yt:'overhead dumbbell triceps extension two hands form',ghid:{vezi:'o singură ganteră ținută cu ambele mâini, coborâtă în spatele capului',start:'O ganteră ținută cu ambele mâini deasupra capului.',move:'Cobori lent în spatele capului (întindere completă), extinzi înapoi sus.',err:'Coatele se deschid lateral.',tip:'Cu brațele deasupra capului, tricepsul crește mai mult decât cu ele pe lângă corp (Maeo 2023). Cobori adânc.'}},
  {id:'db_skull_crusher',sub:'oh',swapNote:'Cu brațul deasupra capului, tricepsul e întins cât lucrează, deci crește mai mult.',name:'Skull crusher cu gantere',muscle:'Triceps (cap lung)',pattern:'triceps',equipment:['gantere','banca'],level:2,compound:false,starEligible:false,prio:3,
   yt:'dumbbell skull crusher form',ghid:{banca:'plată',vezi:'culcat pe bancă plată, gantere (nu bară), coborâte pe lângă tâmple',start:'Culcat pe bancă plată (0°), ganterele deasupra pieptului, brațele ușor înclinate spre cap.',move:'Îndoi coatele coborând ganterele pe lângă tâmple/în spatele capului, extinzi înapoi.',err:'Coatele se deschid în lateral. Brațele stau drept în sus și tricepsul se odihnește.',tip:'Ții brațele puțin înclinate spre cap: așa tricepsul lucrează tot timpul.'}},
  {id:'cable_pushdown',sub:'down',swapNote:'Cu brațul jos, capul lung al tricepsului lucrează mai puțin decât deasupra capului.',name:'Extensii triceps la cablu (pushdown)',muscle:'Triceps',pattern:'triceps',equipment:['cablu'],level:1,compound:false,starEligible:false,prio:4,
   yt:'cable triceps pushdown form',ghid:{vezi:'cablul sus, coatele lipite de corp și nemișcate',start:'Cablul sus, coatele lipite de corp.',move:'Extinzi complet în jos, revii controlat.',err:'Coatele se mișcă în față.',tip:'Bun, dar variantele cu brațele deasupra capului cresc tricepsul mai mult (Maeo 2023).'}},
  {id:'bw_flotari_inguste',sub:'down',swapNote:'Cu brațul jos, capul lung al tricepsului lucrează mai puțin decât deasupra capului.',name:'Flotări înguste (diamond)',muscle:'Triceps',pattern:'triceps',equipment:[],level:2,compound:true,starEligible:false,prio:5,
   yt:'diamond push up form',ghid:{vezi:'mâinile apropiate sub piept, coatele lipite de corp',start:'Flotare cu mâinile apropiate sub piept.',move:'Cobori cu coatele lipite de corp, împingi sus.',err:'Coatele se deschid în lateral.',tip:'Prea greu? Pe genunchi.'}},
  {id:'bw_dips_banca',sub:'down',swapNote:'Cu brațul jos, capul lung al tricepsului lucrează mai puțin decât deasupra capului.',name:'Dips cu sprijin pe bancă/scaun',muscle:'Triceps',pattern:'triceps',equipment:[],level:1,compound:true,starEligible:false,prio:6,
   yt:'bench dips form',ghid:{vezi:'mâinile pe marginea băncii, în spate; picioarele întinse în față',start:'Mâinile pe marginea unei bănci plate (0°) sau a unui scaun stabil, în spate; picioarele întinse în față.',move:'Cobori îndoind coatele la 90°, împingi sus.',err:'Umerii se ridică spre urechi la coborâre.',tip:'Cu cât duci picioarele mai departe, cu atât e mai greu.'}},

  // ── SQUAT (cvadriceps dominant) ──
  {id:'db_goblet',oneDb:true,sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Goblet squat',muscle:'Cvadriceps',pattern:'squat',equipment:['gantere'],level:1,compound:true,starEligible:true,prio:2,
   yt:'goblet squat form',ghid:{vezi:'o ganteră ținută vertical la piept, coborâre până la coapse paralele',start:'Gantera vertical la piept. Picioare la lățimea umerilor.',move:'Cobori ca pe scaun până coapsele paralele. Revii.',err:'Genunchii se duc unul spre altul. Spatele rotunjit.',tip:'Când cobori, împingi genunchii în afară cu coatele.'}},
  {id:'gym_squat_bara',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Squat cu bara (back squat)',muscle:'Cvadriceps',pattern:'squat',equipment:['bara'],level:2,compound:true,starEligible:true,prio:1,gymOnly:true,
   yt:'barbell back squat form',ghid:{vezi:'bara pe spate (pe trapez, nu pe gât), în rack cu siguranțe',start:'Bara pe trapez (nu pe gât), în rack cu siguranțe.',move:'Cobori controlat sub paralel dacă mobilitatea permite. Revii.',err:'Genunchii se duc unul spre altul. Călcâiele se ridică.',tip:'Începi doar cu bara goală, până îți iese mișcarea corect.'}},
  {id:'gym_leg_press',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Presă picioare (leg press)',muscle:'Cvadriceps',pattern:'squat',equipment:['aparate'],level:1,compound:true,starEligible:true,prio:3,
   yt:'leg press form',ghid:{vezi:'tălpile la lățimea umerilor, genunchii nu se blochează sus',start:'Tălpile la lățimea umerilor pe platformă.',move:'Cobori până genunchii la ~90°, împingi fără să blochezi genunchii.',err:'Întinzi genunchii de tot sus. Spatele de jos se dezlipește de spătar.',tip:'Contează mai mult mișcarea completă decât greutatea mare.'}},
  {id:'db_sumo',oneDb:true,sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Sumo squat cu ganteră',muscle:'Cvadriceps + interior',pattern:'squat',equipment:['gantere'],level:1,compound:true,starEligible:false,prio:4,
   yt:'dumbbell sumo squat form',ghid:{vezi:'picioarele larg, vârfurile spre exterior, gantera ține între picioare',start:'Picioare late, vârfuri la 45°. Gantera cu ambele mâini.',move:'Cobori drept în jos, revii strângând fesierii.',err:'Trunchiul se apleacă prea mult.',tip:'Simți partea din interior a coapselor.'}},
  {id:'bw_squat',reps:'12–25',repsWhy:'long',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Genuflexiuni bodyweight',muscle:'Cvadriceps',pattern:'squat',equipment:[],level:1,compound:true,starEligible:true,prio:5,
   yt:'bodyweight squat proper form',ghid:{vezi:'fără greutăți, brațele în față, călcâiele rămân pe podea',start:'Picioare la lățimea umerilor, brațele în față pentru echilibru.',move:'Cobori până coapsele paralele, revii.',err:'Călcâiele se ridică.',tip:'Când devine ușor, mergi mai încet și faci mai multe repetări.'}},
  // v222: genuflexiunea pornită de pe scaun, de la 60 de ani (FROM_60) sau când genuflexiunile sunt încă grele
  {id:'bw_squat_scaun',regressionOf:'bw_squat',reps:'10–20',repsWhy:'long',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Ridicări de pe scaun',muscle:'Cvadriceps',pattern:'squat',equipment:[],level:1,compound:true,starEligible:true,from60:true,prio:5.5,
   yt:'sit to stand exercise from chair form',ghid:{vezi:'un scaun stabil lipit de perete; se ridică fără mâini, se așază încet',start:'Pe marginea unui scaun stabil, lipit de perete. Tălpile la lățimea umerilor, puțin în spatele genunchilor.',move:'Te apleci puțin în față și te ridici fără mâini. Te așezi încet, în 3 secunde.',err:'Te lași să cazi pe scaun. Genunchii se duc unul spre altul.',tip:'Dacă e greu fără mâini, te sprijini ușor de coapse. Când faci ușor 20, treci la genuflexiuni fără scaun.'}},
  {id:'bw_bulgarian',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',unilateral:true,name:'Bulgarian split squat',muscle:'Cvadriceps',pattern:'squat',equipment:[],level:2,compound:true,starEligible:true,prio:6,
   yt:'bulgarian split squat form',ghid:{vezi:'piciorul din spate pe bancă sau scaun, cobori pe piciorul din față',start:'Un picior în spate pe bancă/scaun, celălalt în față.',move:'Cobori pe piciorul din față până coapsa paralelă. Revii.',err:'Genunchiul din față trece mult de vârful piciorului.',tip:'Cel mai greu exercițiu de picioare fără greutăți. Cu gantere devine și mai greu.'}},
  {id:'gym_leg_extension',sub:'iso',swapNote:'Doar coapsa din față: fesierii și interiorul coapsei nu lucrează aici.',name:'Extensii cvadriceps la aparat',muscle:'Cvadriceps',pattern:'squat',equipment:['aparate'],level:1,compound:false,starEligible:false,prio:7,
   yt:'leg extension machine form',ghid:{vezi:'glezna sub rolă, piciorul se întinde complet, fără avânt',start:'Scaun reglat, glezna sub rolă. Dacă spătarul se lasă pe spate, înclină-l.',move:'Extinzi complet, cobori controlat.',err:'Îți iei avânt.',tip:'Cu spătarul lăsat pe spate lucrezi și mușchiul din fața coapsei la care genuflexiunile ajung puțin (Larsen 2025).'}},

  // ── HINGE (fesieri + ischio) ──
  {id:'db_rdl',sub:'hip',swapNote:'Spatele coapsei și fesierii, din șold.',name:'Îndreptări românești cu gantere',muscle:'Ischio + fesieri',pattern:'hinge',equipment:['gantere'],level:1,compound:true,starEligible:true,prio:1,
   yt:'dumbbell romanian deadlift form',ghid:{vezi:'genunchii aproape drepți, șoldurile merg înapoi, gantere pe lângă picioare',start:'Gantere pe coapse, genunchi ușor îndoiți, spate drept.',move:'Împingi șoldurile înapoi, cobori pe lângă picioare. Revii strângând fesierii.',err:'Spatele rotunjit. Genunchii se îndoaie prea mult.',tip:'Mișcarea vine din șolduri, nu din genunchi.'}},
  {id:'bara_deadlift',sub:'hip',swapNote:'Tot corpul din spate, din șold; mai greu de învățat.',name:'Deadlift cu bara',muscle:'Lanț posterior',pattern:'hinge',equipment:['bara'],level:2,compound:true,starEligible:true,prio:2,risky:true,
   yt:'conventional barbell deadlift form',ghid:{vezi:'bara pornește de pe podea, lipită de picioare, spatele drept',start:'Bara deasupra mijlocului piciorului. Spatele drept, pieptul sus.',move:'Împingi podeaua, bara lipită de corp, șoldurile și umerii urcă simultan.',err:'Spatele rotunjit: așa te poți accidenta. Bara departe de corp.',tip:'Începi cu foarte puțin. Nu e obligatoriu până îți iese corect.'}},
  {id:'gym_leg_curl',sub:'knee',swapNote:'Lucrează spatele coapsei îndoind genunchiul; fesierii aproape deloc.',name:'Leg curl ȘEZÂND la aparat',muscle:'Ischio',pattern:'hinge',equipment:['aparate'],level:1,compound:false,starEligible:false,prio:3,
   yt:'seated leg curl machine form',ghid:{vezi:'aparatul ȘEZÂND, nu culcat pe burtă',start:'La aparatul de leg curl ȘEZÂND (nu culcat), glezna sub rolă.',move:'Flexezi complet, revii lent cu întindere.',err:'Șoldurile se ridică de pe scaun.',tip:'Așezat e mai bine decât culcat: spatele coapsei pornește mai întins și crește mai mult (Maeo 2021).'}},
  {id:'bw_glute_bridge',reps:'12–25',repsWhy:'long',sub:'hip',swapNote:'Mai mult fesierii decât spatele coapsei.',name:'Glute bridge',muscle:'Fesieri',pattern:'hinge',equipment:[],level:1,compound:true,starEligible:true,prio:4,
   yt:'glute bridge form',ghid:{vezi:'pe spate, tălpile pe podea, fără bancă',start:'Pe spate, genunchi îndoiți, tălpile pe podea.',move:'Împingi șoldurile sus strângând fesierii, ții 1 sec.',err:'Împingi burta în sus și arcuiești mijlocul.',tip:'Când devine ușor, îl faci pe un singur picior.'}},
  {id:'bw_single_bridge',sub:'hip',swapNote:'Mai mult fesierii decât spatele coapsei.',unilateral:true,name:'Glute bridge cu un picior',muscle:'Fesieri',pattern:'hinge',equipment:[],level:2,compound:true,starEligible:true,prio:5,
   yt:'single leg glute bridge form',ghid:{vezi:'pe spate, un singur picior pe podea, celălalt întins în aer',start:'Pe spate, genunchii îndoiți, o talpă pe podea. Celălalt picior întins în aer.',move:'Împingi șoldurile sus pe un singur picior.',err:'Șoldul cade pe partea piciorului ridicat.',tip:'Ții ambele șolduri la aceeași înălțime.'}},
  {id:'bw_sliding_leg_curl',sub:'knee',swapNote:'Lucrează spatele coapsei îndoind genunchiul; fesierii aproape deloc.',name:'Leg curl cu prosop pe podea',muscle:'Ischio',pattern:'hinge',equipment:[],level:2,compound:true,starEligible:false,prio:6,
   yt:'sliding leg curl towel form',ghid:{vezi:'călcâiele alunecă pe un prosop sau pe podea, șoldurile rămân sus',start:'Pe spate, genunchii îndoiți, călcâiele pe un prosop (pe o podea alunecoasă) sau în șosete pe parchet.',move:'Ridici șoldurile și aluneci călcâiele spre fesieri, apoi întinzi lent picioarele menținând șoldurile sus.',err:'Șoldurile cad cât aluneci.',tip:'Lucrează spatele coapsei fără niciun aparat. Contează mai ales să întinzi picioarele încet.'}},

  // ── GLUTE (hip thrust) ──
  {id:'bara_hip_thrust',name:'Hip thrust cu bara pe bancă plată',muscle:'Fesieri',pattern:'glute',equipment:['bara','banca'],level:1,compound:true,starEligible:true,prio:1,
   yt:'barbell hip thrust form',ghid:{banca:'plată, lipită de perete',vezi:'omoplații pe marginea băncii, bara pe șolduri, corpul drept sus',start:'Bancă plată (0°), lipită de perete să nu alunece. Marginea ei sub omoplați, bara pe șolduri (cu prosop).',move:'Împingi șoldurile sus până corpul e drept. Strângi fesierii 1 sec.',err:'Arcuiești mijlocul. Șoldurile nu ajung sus.',tip:'Bărbia în piept: simți fesele, nu spatele.'}},
  {id:'db_hip_thrust',oneDb:true,name:'Hip thrust cu ganteră',muscle:'Fesieri',pattern:'glute',equipment:['gantere','banca'],level:1,compound:true,starEligible:true,prio:2,
   yt:'dumbbell hip thrust form',ghid:{banca:'plată, lipită de perete',vezi:'omoplații pe marginea băncii, o ganteră pe șolduri',start:'Bancă plată (0°), lipită de perete. Marginea ei sub omoplați, gantera pe șolduri.',move:'Împingi șoldurile sus, strângi fesierii 1 sec.',err:'Șoldurile nu urcă complet.',tip:'Varianta mai la îndemână a celei cu bara.'}},
  // v175: varianta grea, fără greutate, a hip thrustului: cine nu e începător nu mai primește varianta pe două picioare, prea ușoară
  {id:'bw_hip_thrust_un_picior',reps:'8–15',unilateral:true,name:'Hip thrust pe un picior',muscle:'Fesieri',pattern:'glute',equipment:[],level:2,compound:true,starEligible:true,prio:2.5,
   yt:'single leg hip thrust bench bodyweight form',ghid:{vezi:'omoplații pe marginea băncii, un singur picior pe podea, celălalt ridicat',start:'Bancă plată (0°) sau canapea, lipită de perete, marginea sub omoplați. Un picior cu talpa pe podea, celălalt ridicat, cu genunchiul îndoit.',move:'Împingi șoldurile sus doar din piciorul de pe podea, până corpul e drept; ții 1 sec, cobori lent. Faci toate repetările pe un picior, apoi pe celălalt.',err:'Șoldul din partea piciorului ridicat cade. Te împingi din spate, nu din fese.',tip:'Bărbia în piept și coastele jos: simți fesele, nu spatele. Prea greu? Cobori pe un picior și urci pe amândouă.'}},
  {id:'bw_hip_thrust',regressionOf:'bw_hip_thrust_un_picior',reps:'12–25',repsWhy:'long',name:'Hip thrust bodyweight pe bancă',muscle:'Fesieri',pattern:'glute',equipment:[],level:1,compound:true,starEligible:true,prio:3,
   yt:'bodyweight hip thrust bench form',ghid:{vezi:'omoplații pe marginea băncii sau a canapelei, fără greutăți',start:'Bancă plată (0°) sau canapea, marginea sub omoplați, tălpile pe podea.',move:'Împingi șoldurile sus, ții 2 sec contracția.',err:'Prea repede, fără să strângi fesele sus.',tip:'Când devine ușor, mergi mai încet, apoi pe un singur picior.'}},

  // ── LUNGE / UNILATERAL ──
  {id:'db_step_back',unilateral:true,name:'Step-back lunges',muscle:'Cvadriceps + fesieri',pattern:'lunge',equipment:['gantere'],level:1,compound:true,starEligible:false,prio:1,
   yt:'dumbbell reverse lunge form',ghid:{vezi:'pasul se face ÎNAPOI, nu înainte; gantere în mâini',start:'Gantere în mâini, stând drept.',move:'Pas mare în spate, cobori genunchiul, revii împingând în călcâiul din față.',err:'Genunchiul din față trece mult de vârful piciorului. Trunchiul se apleacă.',tip:'Pasul înapoi e mai blând pentru genunchi decât înainte.'}},
  {id:'bw_fandari',unilateral:true,name:'Fandări în loc',muscle:'Cvadriceps + fesieri',pattern:'lunge',equipment:[],level:1,compound:true,starEligible:false,prio:2,
   yt:'reverse lunge bodyweight form',ghid:{vezi:'pasul se face înapoi, fără greutăți',start:'Stând drept, mâinile pe șolduri.',move:'Pas în spate, cobori, revii. Alternezi picioarele.',err:'Genunchiul din față se clatină.',tip:'Încet și sigur, fără grabă.'}},

  // ── GAMBE ──
  {id:'db_calf',name:'Ridicări pe vârfuri cu gantere',muscle:'Gambe',pattern:'gambe',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:1,
   yt:'standing dumbbell calf raise form',ghid:{vezi:'în picioare, gantere în mâini, urci cât de sus pe vârfuri',start:'Gantere în mâini, picioare la lățimea șoldurilor.',move:'Ridici pe vârfuri cât de sus poți, cobori lent.',err:'Mișcare scurtă, cu avânt.',tip:'Pe o treaptă, cobori cât poți de jos: partea de jos a mișcării crește gamba cel mai mult (Kassiano 2023).'}},
  {id:'gym_calf',name:'Ridicări gambe la aparat',muscle:'Gambe',pattern:'gambe',equipment:['aparate'],level:1,compound:false,starEligible:false,prio:2,
   yt:'calf raise machine form',ghid:{vezi:'amplitudine completă: întindere jos, vârfuri sus',start:'Poziționat la aparat, vârfurile pe platformă.',move:'Extensie completă sus, întindere completă jos.',err:'Repetări scurte, rapide.',tip:'Cobori cât poți de jos: partea de jos a mișcării crește gamba cel mai mult (Kassiano 2023). În picioare e mai bine decât așezat (Kinoshita 2023).'}},
  {id:'bw_calf',name:'Ridicări pe vârfuri',muscle:'Gambe',pattern:'gambe',equipment:[],level:1,compound:false,starEligible:false,prio:3,
   yt:'bodyweight calf raise on step form',ghid:{vezi:'pe o treaptă, călcâiele coboară sub nivelul ei',start:'Pe o treaptă cu călcâiele în aer (sau pe podea).',move:'Ridici pe vârfuri, cobori lent sub nivel.',err:'Nu te oprești sus.',tip:'Cobori cât poți de jos și te oprești o secundă. Când devine ușor, faci pe câte un picior.'}},

  // ── PULL (spate) ──
  {id:'db_ramat_sprijinit',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat gantere sprijinit pe bancă înclinată',muscle:'Spate',pattern:'pull',equipment:['gantere','banca'],level:1,compound:true,starEligible:true,prio:3,
   yt:'chest supported dumbbell row incline bench form',ghid:{banca:'înclinată la 30–45°',vezi:'pieptul lipit de banca înclinată, gantere atârnând sub umeri',start:'Bancă la 30–45°. Pieptul și burta lipite de spătar, bărbia trece de capătul băncii, gantere atârnând sub umeri.',move:'Tragi ganterele spre șolduri, strângi omoplații sus.',err:'Îți iei avânt și trunchiul se ridică de pe bancă.',tip:'La 30° lucrezi mai mult spatele de sus; la 45° e mai comod și lucrezi mai mult spatele lat. Blând cu mijlocul: pieptul e sprijinit.'}},
  {id:'bara_bent_over_row',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Bent-over row cu bara',muscle:'Spate',pattern:'pull',equipment:['bara'],level:2,compound:true,starEligible:true,prio:5,risky:true,
   yt:'barbell bent over row form',ghid:{vezi:'aplecat la circa 45°, spatele drept, bara trasă spre abdomen',start:'Aplecat la ~45°, spatele drept, bara la lățimea umerilor.',move:'Tragi bara spre abdomen, coatele pe lângă corp.',err:'Spatele rotunjit. Îți iei avânt.',tip:'Bara atinge buricul la fiecare repetare.'}},
  {id:'gym_lat_pulldown',sub:'v',swapNote:'Tragi de sus în jos: mai mult spatele lat, mai puțin mijlocul spatelui.',name:'Tracțiuni la helcometru (lat pulldown)',muscle:'Spate',pattern:'pull',equipment:['cablu'],level:1,compound:true,starEligible:true,prio:1,
   yt:'lat pulldown form',ghid:{vezi:'bara trasă la piept, nu la ceafă',start:'Priza puțin mai lată decât umerii, pieptul sus.',move:'Tragi bara la piept, coatele în jos și înapoi.',err:'Te legeni pe spate. Tragi bara la ceafă: umerii pot păți ceva.',tip:'Imaginează-ți că tragi cu coatele, nu cu mâinile.'}},
  {id:'gym_seated_row',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat la cablu șezând (seated row)',muscle:'Spate',pattern:'pull',equipment:['cablu'],level:1,compound:true,starEligible:true,prio:4,
   yt:'seated cable row form',ghid:{vezi:'șezând, trunchiul nemișcat, mânerele trase spre abdomen',start:'Șezând, spatele drept, mânerele în mâini.',move:'Tragi spre abdomen strângând omoplații.',err:'Te legeni înainte și înapoi.',tip:'Trunchiul stă drept. Se mișcă doar brațele.'}},
  {id:'bw_row_masa',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat inversat sub masă',muscle:'Spate',pattern:'pull',equipment:[],level:2,compound:true,starEligible:true,prio:6,
   yt:'inverted row under table form',ghid:{vezi:'culcat sub o masă solidă, corpul drept, pieptul urcă spre margine',start:'Sub o masă solidă, prins de margine, corpul drept.',move:'Tragi pieptul spre masă, cobori controlat.',err:'Șoldurile cad.',tip:'Cu genunchii îndoiți e mai ușor.'}},
  {id:'bw_prosop_row',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat cu prosop la ușă',muscle:'Spate',pattern:'pull',equipment:[],level:1,compound:true,starEligible:true,prio:9,
   yt:'towel row door form',ghid:{vezi:'un prosop trecut peste clanțele ușii închise, corpul lăsat pe spate',start:'Prosop solid trecut peste clanțele ușii (ușa închisă). Prins de capete, corpul lăsat pe spate.',move:'Tragi pieptul spre ușă strângând omoplații, revii controlat.',err:'Tragi doar din brațe, nu din spate. Corpul îndoit din șold.',tip:'Cu cât te lași mai pe spate (picioarele mai aproape de ușă), cu atât mai greu. Verifică ușa/prosopul înainte!'}},
  // v174: începătorul fără echipament avea un singur exercițiu mare de tras (ramatul cu prosopul); varianta ușoară a ramatului sub masă e al doilea
  {id:'bw_row_masa_genunchi',regressionOf:'bw_row_masa',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat sub masă cu genunchii îndoiți',muscle:'Spate',pattern:'pull',equipment:[],level:1,compound:true,starEligible:true,prio:9.5,
   yt:'inverted row under table bent knees beginner',ghid:{vezi:'culcat sub o masă solidă, genunchii îndoiți și tălpile pe podea, pieptul urcă spre margine',start:'Sub o masă solidă, prins de margine, genunchii îndoiți la 90° și tălpile pe podea, șoldurile ridicate.',move:'Tragi pieptul spre masă strângând omoplații, cobori controlat până brațele sunt întinse.',err:'Șoldurile cad. Te împingi din picioare în loc să tragi cu spatele.',tip:'Cu cât duci tălpile mai departe, cu atât e mai greu; cu picioarele întinse devine Ramat inversat sub masă. Verifică masa înainte!'}},
  {id:'bw_tractiuni',reps:'5–10',repsWhy:'short',sub:'v',swapNote:'Tragi de sus în jos: mai mult spatele lat, mai puțin mijlocul spatelui.',name:'Tracțiuni la bară',muscle:'Spate',pattern:'pull',equipment:['tractiuni'],level:2,compound:true,starEligible:true,prio:2,
   yt:'pull up proper form',ghid:{vezi:'palmele spre înainte, bărbia peste bară, fără balans',start:'Atârnat de bară, priza puțin mai lată decât umerii.',move:'Tragi bărbia peste bară, cobori complet controlat.',err:'Jumătăți de repetări. Te legeni ca să urci.',tip:'Nu poți încă? Sari până sus și cobori încet.'}},
  {id:'db_ramat_un_brat',flatStar:true,oneDb:true,sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',unilateral:true,name:'Ramat un braț sprijinit pe bancă',muscle:'Spate',pattern:'pull',equipment:['gantere','banca'],level:1,compound:true,starEligible:false,prio:5.5,
   yt:'one arm dumbbell row on bench form',ghid:{banca:'plată',vezi:'un genunchi și o mână pe bancă, gantera trasă spre șold',start:'Bancă plată (0°). Genunchiul și mâna de aceeași parte pe bancă, gantera în cealaltă mână.',move:'Tragi gantera spre șold, strângi omoplatul.',err:'Răsucești trunchiul.',tip:'Spatele paralel cu podeaua.'}},
  // v175: `half` = exercițiul lucrează pe jumătate altă grupă (pulloverul: pieptul la fel de mult ca spatele, Marchetti & Uchida 2011,
  // Campos 2014): în volum se împarte ½ + ½, iar la tras / împins numără o jumătate de set de tras
  {id:'db_pullover',oneDb:true,half:'piept',sub:'v',swapNote:'Lucrează și pieptul, nu doar spatele.',name:'Pullover cu ganteră pe bancă plată',muscle:'Spate + piept',pattern:'pull',equipment:['gantere','banca'],level:1,compound:false,starEligible:false,prio:8,
   yt:'dumbbell pullover flat bench form',ghid:{banca:'plată',vezi:'culcat pe lungimea băncii plate, gantera coboară în arc peste cap',start:'Culcat pe bancă plată (0°), gantera cu ambele mâini deasupra pieptului.',move:'Cobori în arc peste cap, revii.',err:'Coatele prea îndoite.',tip:'Coatele ușor îndoite pe tot parcursul.'}},

  // ── SPATE POSTERIOR (umăr posterior) ──
  // Dovezi: reverse fly are RCT longitudinal solid (+15-26% deltoid posterior,
  // Jones 2025) — printre puținele izolări cu dovezi directe de hipertrofie
  {id:'gym_reverse_pec_deck',name:'Reverse fly la aparat (pec deck invers)',muscle:'Umăr posterior',pattern:'spate_post',equipment:['aparate'],level:1,compound:false,starEligible:false,prio:1,
   yt:'reverse pec deck rear delt form',ghid:{vezi:'cu fața la spătarul aparatului, brațele se deschid spre spate',start:'Cu fața la spătarul aparatului, mânerele în față.',move:'Deschizi brațele în arc spre spate, strângi 1 sec.',err:'Coatele se îndoaie prea mult (devine ramat).',tip:'Partea din spate a umărului crește bine aici (Jones 2025). Ajută să ții degetele mari în sus.'}},
  {id:'db_reverse_fly',name:'Reverse fly cu gantere',muscle:'Umăr posterior',pattern:'spate_post',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:2,
   yt:'bent over dumbbell reverse fly torso parallel to floor rear delt',ghid:{vezi:'trunchiul aproape PARALEL cu podeaua, coatele ușor îndoite și fixe',start:'Aplecat cu trunchiul cât mai aproape de PARALEL cu podeaua (spatele drept) sau cu pieptul sprijinit pe banca înclinată — gantere atârnând, coate ușor îndoite și fixe.',move:'Deschizi brațele lateral până la linia umerilor, strângi omoplații 1 sec, cobori lent.',err:'Trunchiul prea drept: lucrează ceafa, nu umărul. Îți iei avânt sau îndoi coatele și devine ramat.',tip:'Cu cât ești mai aplecat, cu atât lucrează mai mult partea din spate a umărului. Greutate mică: mușchiul e mic. Ajută să ții degetele mari în sus (Schoenfeld 2013).'}},
  {id:'db_reverse_fly_banca',name:'Reverse fly cu pieptul pe bancă',muscle:'Umăr posterior',pattern:'spate_post',equipment:['gantere','banca'],level:1,compound:false,starEligible:false,prio:2.5,
   yt:'chest supported incline bench dumbbell reverse fly rear delt',ghid:{banca:'înclinată la 30–45°',vezi:'pieptul sprijinit pe banca înclinată, brațele se deschid lateral',start:'Banca înclinată la 30–45°, culcat cu pieptul pe ea, bărbia peste margine; gantere atârnând, coate ușor îndoite și fixe.',move:'Deschizi brațele lateral până la linia umerilor, strângi omoplații 1 sec, cobori lent.',err:'Ridici pieptul de pe bancă ca să smucești greutatea. Coatele se îndoaie (devine ramat).',tip:'Sprijinit nu te poți ajuta din corp: iei mai puțin decât la varianta aplecată.'}},
  {id:'cable_face_pull',name:'Face pull la cablu',muscle:'Umăr posterior',pattern:'spate_post',equipment:['cablu'],level:1,compound:false,starEligible:false,prio:3,
   yt:'cable face pull form',ghid:{vezi:'cablul la nivelul feței, frânghia trasă spre față cu coatele sus',start:'Cablul la nivelul feței, frânghie în mâini.',move:'Tragi spre față cu coatele sus și în afară.',err:'Tragi cu tot corpul.',tip:'Bun pentru umerii care cad în față.'}},
  {id:'bw_yt_raises',name:'Y-T raises la sol',muscle:'Umăr posterior',pattern:'spate_post',equipment:[],level:1,compound:false,starEligible:false,prio:4,
   yt:'prone Y T raises on floor form',ghid:{vezi:'culcat pe burtă pe podea, brațele în Y apoi în T',start:'Culcat pe burtă, brațele întinse în formă de Y, degetele mari în sus.',move:'Ridici brațele de la sol strângând omoplații, ții 1 sec, treci în formă de T, cobori.',err:'Ridici pieptul de pe podea. Miști gâtul.',tip:'Mișcarea e mică, și așa trebuie: mușchiul e mic.'}},
  // Îngerii pe burtă: umăr posterior + spate sus, fără nimic (a doua variantă fără echipament după Y-T, v172)
  {id:'bw_snow_angel',name:'Îngeri pe burtă',muscle:'Umăr posterior + spate sus',pattern:'spate_post',equipment:[],level:1,compound:false,starEligible:false,prio:5,
   yt:'prone reverse snow angels exercise form',ghid:{vezi:'culcat pe burtă, brațele fac un arc larg de la șolduri până deasupra capului',start:'Culcat pe burtă, fruntea pe un prosop, brațele pe lângă corp, palmele în jos.',move:'Ridici brațele puțin de la sol și le duci în arc larg până deasupra capului, apoi înapoi la șolduri, cu omoplații strânși.',err:'Ridici pieptul sau capul. Brațele ating podeaua pe drum.',tip:'Rar: 3 secunde într-un sens, 3 în celălalt.'}},

  // ── SPATE JOS (lombar) ──
  // v172: Superman lucrează extensorii spatelui, nu umărul posterior: nu mai stă lângă reverse fly. Nu e cerut de niciun
  // șablon; `wasPattern` îl lasă totuși să fie schimbat cu variantele de umăr posterior la programele vechi care îl au acolo.
  {id:'bw_superman',name:'Superman',muscle:'Spate jos + fesieri',pattern:'lombar',wasPattern:'spate_post',equipment:[],level:1,compound:false,starEligible:false,prio:5,
   yt:'superman exercise form',ghid:{vezi:'culcat pe burtă, brațele și picioarele urcă în același timp',start:'Culcat pe burtă, brațele întinse înainte.',move:'Ridici simultan brațele și picioarele de la sol, ții 2 sec, cobori lent.',err:'Smucești gâtul în sus.',tip:'Privești podeaua, cu gâtul drept.'}},

  // ── BICEPS ──
  // Dovezi (Kassiano 2025, IJSM): incline curl crește partea PROXIMALĂ,
  // preacher partea DISTALĂ — complementare; flexia la cot la lungime
  // mare superioară (Sato 2021: +8.9% vs +3.4%)
  // Bodyweight nu avea NICIUN exercițiu de biceps → ziua „Spate / Biceps" ieșea fără biceps
  {id:'bw_prosop_curl',name:'Flexii biceps cu prosopul (autorezistență)',muscle:'Biceps',pattern:'biceps',equipment:[],level:1,compound:false,starEligible:false,prio:6,
   yt:'towel bicep curl self resistance',ghid:{vezi:'așezat, prosopul pe sub talpă; piciorul împinge în jos cât tragi',start:'Așezat pe scaun, prosopul trecut pe sub talpa unui picior, capetele în mâini, palmele în sus, coatele lipite de corp.',move:'Tragi prosopul în sus flexând coatele, în timp ce piciorul împinge în jos cât să simți rezistență mare. Cobori la fel de controlat, tot rezistând.',err:'Piciorul nu trage împotrivă și mișcarea e goală. Coatele pleacă în față.',tip:'Tu hotărăști din picior cât de greu e: ultimele 2-3 repetări trebuie să fie grele. Cobori încet.'}},
  {id:'bw_row_supinat',name:'Ramat sub masă, priză supinată',muscle:'Biceps + spate',pattern:'biceps',equipment:[],level:2,compound:true,starEligible:false,prio:7,
   yt:'inverted row underhand grip form',ghid:{vezi:'sub masă, palmele spre tine, coatele aproape de corp',start:'Sub o masă solidă, prins de margine cu palmele spre tine, corpul drept.',move:'Tragi pieptul spre masă ținând coatele aproape de corp, cobori controlat.',err:'Șoldurile cad. Tragi din umeri, nu din coate.',tip:'Cu palmele spre tine lucrează mai mult bicepsul. Cu genunchii îndoiți e mai ușor.'}},
  {id:'db_incline_curl',name:'Flexii biceps pe bancă înclinată',muscle:'Biceps (proximal)',pattern:'biceps',equipment:['gantere','banca'],level:1,compound:false,starEligible:false,prio:1,
   yt:'incline dumbbell curl form',ghid:{banca:'înclinată la 45–60°',vezi:'spatele lipit de banca înclinată, brațele atârnă în spatele corpului',start:'Bancă la ~45-60°, spatele lipit, brațele atârnă în spatele corpului (umăr extins).',move:'Flexezi coatele fără să miști umerii, cobori COMPLET până brațul e întins.',err:'Umerii se duc în față. Nu cobori până jos.',tip:'Cu brațele lăsate în spate, bicepsul se întinde mai mult și crește mai bine (Kassiano 2025).'}},
  {id:'db_flexii_alternante',name:'Flexii biceps alternante',muscle:'Biceps',pattern:'biceps',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:2,
   yt:'alternating dumbbell curl supination form',ghid:{vezi:'câte un braț pe rând, palma se rotește în sus la urcare',start:'Gantere pe lângă corp, palme față în față.',move:'Ridici rotind palma în sus. Cobori COMPLET (braț întins). Alternezi.',err:'Cotul se duce în față. Îți iei avânt.',tip:'Coatele stau pe loc. Contează mai mult să întinzi brațul jos de tot decât să strângi sus.'}},
  {id:'gym_preacher_curl',name:'Flexii la banca preacher',muscle:'Biceps (distal)',pattern:'biceps',equipment:['aparate'],level:1,compound:false,starEligible:false,prio:3,
   yt:'preacher curl form',ghid:{vezi:'brațele pe perna înclinată a băncii preacher',start:'Brațele pe perna înclinată, pieptul lipit.',move:'Flexezi complet, cobori lent până brațul e aproape întins.',err:'Ridici umerii. Cobori brusc.',tip:'Crește mai ales partea de jos a bicepsului. Merge bine împreună cu flexiile pe bancă înclinată (Kassiano 2025).'}},
  {id:'db_hammer',name:'Hammer curl',muscle:'Biceps + antebraț',pattern:'biceps',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:4,
   yt:'hammer curl form',ghid:{vezi:'palmele față în față tot timpul, fără rotire',start:'Gantere pe lângă corp, palme față în față.',move:'Ridici fără rotire (priza neutră).',err:'Îți iei avânt.',tip:'Lucrează și antebrațul.'}},
  {id:'cable_biceps',name:'Flexii biceps la cablu',muscle:'Biceps',pattern:'biceps',equipment:['cablu'],level:1,compound:false,starEligible:false,prio:5,
   yt:'cable bicep curl form',ghid:{vezi:'cablul jos, coatele lipite de corp',start:'Cablul jos, bara/mânerul în mâini.',move:'Flexezi complet, cobori controlat.',err:'Coatele se duc în față.',tip:'Cablul trage la fel de tare pe toată mișcarea.'}},

  // ── CORE ──
  // Dovezi: flexia spinală cu greutate = cel mai bun stimul pt drept abdominal
  // (Roberts 2023) și e SIGURĂ pentru antrenați sănătoși (Saraceni 2020, meta)
  {id:'gym_cable_crunch',sub:'flex',swapNote:'Îndoi trunchiul: abdomenul lucrează prin mișcare.',name:'Crunch la cablu (în genunchi)',muscle:'Core',pattern:'core',equipment:['cablu'],level:1,compound:false,starEligible:false,prio:1,
   yt:'kneeling cable crunch form',ghid:{vezi:'în genunchi, frânghia la tâmple, spatele se rulează în jos',start:'În genunchi cu spatele la cablu, frânghia ținută la tâmple.',move:'Flexezi trunchiul rotunjind coloana (coatele spre genunchi), revii lent cu întindere.',err:'Tragi cu brațele. Miști doar șoldurile.',tip:'Dintre exercițiile de abdomen, aici adaugi greutate cel mai ușor (Roberts 2023).'}},
  {id:'db_abdomene',oneDb:true,sub:'flex',swapNote:'Îndoi trunchiul: abdomenul lucrează prin mișcare.',name:'Abdomene cu greutate',muscle:'Core',pattern:'core',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:2,
   yt:'weighted sit up form',ghid:{vezi:'culcat, genunchii îndoiți, gantera la piept',start:'Culcat, genunchii îndoiți, gantera la piept.',move:'Ridici trunchiul controlat, cobori lent cu întindere completă.',err:'Tragi de gât.',tip:'E sigur și cu greutate (Saraceni 2020): adaugi kilograme ca la orice alt exercițiu.'}},
  {id:'bw_hanging_leg_raise',sub:'flex',swapNote:'Ridici picioarele: abdomenul lucrează prin mișcare.',name:'Ridicări de picioare atârnat',muscle:'Core inferior',pattern:'core',equipment:['tractiuni'],level:2,compound:false,starEligible:false,prio:3,
   yt:'hanging leg raise posterior pelvic tilt form',ghid:{vezi:'atârnat de bară, bazinul se rulează în sus, nu doar genunchii',start:'Atârnat de bară, corpul stabil.',move:'Ridici genunchii/picioarele rotind bazinul în sus (pelvisul se rulează), cobori controlat.',err:'Ridici doar picioarele, fără să rulezi bazinul. Te legeni.',tip:'Rulezi bazinul în sus: așa lucrează abdomenul.'}},
  {id:'bw_plank',sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',name:'Plank',muscle:'Core',pattern:'core',equipment:[],level:1,compound:false,starEligible:false,prio:4,timeBased:true,
   yt:'plank proper form',ghid:{vezi:'pe coate, corpul drept de la cap la călcâie',start:'Pe coate, corp drept de la cap la călcâie.',move:'Menții poziția, respiri normal.',err:'Șoldurile cad sau urcă.',tip:'Strângi fesele și abdomenul.'}},
  {id:'bw_dead_bug',sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',name:'Dead bug',muscle:'Core',pattern:'core',equipment:[],level:1,compound:false,starEligible:false,prio:5,
   yt:'dead bug exercise form',ghid:{vezi:'pe spate, braț și picior opus coboară împreună, lomba lipită de podea',start:'Pe spate, brațele spre plafon, genunchii la 90°.',move:'Cobori braț + picior opus simultan, revii.',err:'Mijlocul se dezlipește de podea.',tip:'Mijlocul stă lipit de podea tot timpul.'}},
  {id:'bw_ridicari_picioare',sub:'flex',swapNote:'Ridici picioarele: abdomenul lucrează prin mișcare.',name:'Ridicări de picioare',muscle:'Core inferior',pattern:'core',equipment:[],level:1,compound:false,starEligible:false,prio:6,
   yt:'lying leg raise form',ghid:{vezi:'culcat, picioarele întinse urcă la 90° și nu ating podeaua la coborâre',start:'Culcat, mâinile sub fesieri.',move:'Ridici picioarele întinse la 90°, cobori lent fără să atingi podeaua.',err:'Mijlocul se arcuiește la coborâre.',tip:'Dacă e prea greu, îndoi genunchii.'}},
  {id:'db_suitcase_carry',oneDb:true,sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',name:'Suitcase carry (mers cu o ganteră)',muscle:'Oblici',pattern:'core',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:7,
   yt:'suitcase carry form',ghid:{vezi:'o singură ganteră într-o mână, corpul drept, fără înclinare',start:'O ganteră grea într-o singură mână, stând perfect drept.',move:'Mergi lent 20-30 pași, corpul NU se înclină spre greutate.',err:'Umărul cade spre ganteră. Pași grăbiți.',tip:'Bun pentru părțile laterale ale abdomenului; îți întărește și mâna.'}},
  // ── CE AI ÎN CASĂ (ownerul, 25 dec 2026: „lucrezi cu ce ai în casă”) ──
  // `noBench`: mișcări cu gantere pentru cine n-are bancă; nu se dau și nu se propun decât atunci (la fel ca `flatOnly`).
  // `twin`: aceeași mișcare cu altă greutate în mână; una singură din pereche intră într-o săptămână.
  {id:'db_impins_podea',noBench:true,name:'Împins gantere de pe podea',muscle:'Piept',pattern:'push_h',equipment:['gantere'],level:1,compound:true,starEligible:true,prio:1,
   yt:'dumbbell floor press form',ghid:{vezi:'culcat pe podea, genunchii îndoiți; brațele ating ușor podeaua la fiecare repetare',start:'Culcat pe spate pe covor, genunchii îndoiți, tălpile pe podea. Ganterele deasupra pieptului, brațele întinse.',move:'Cobori încet până când brațele ating ușor podeaua, te oprești o clipă, împingi sus.',err:'Coatele deschise lateral, la 90°. Lovești podeaua cu coatele.',tip:'Ca să iei ganterele: le ții pe coapse stând jos, apoi te lași pe spate cu ele la piept.'}},
  {id:'db_ramat_scaun',noBench:true,oneDb:true,sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',unilateral:true,name:'Ramat cu o ganteră, cu mâna pe scaun',muscle:'Spate',pattern:'pull',equipment:['gantere'],level:1,compound:true,starEligible:true,prio:3,
   yt:'single arm dumbbell row hand on chair form',ghid:{vezi:'o mână sprijinită pe scaun, spatele drept, cotul merge spre șold',start:'O mână pe un scaun lipit de perete, trunchiul aplecat, spatele drept. Gantera în cealaltă mână, brațul întins în jos.',move:'Tragi cotul spre șold, te oprești o clipă sus, cobori încet până se întinde brațul.',err:'Răsucești trunchiul ca să ridici. Tragi spre umăr, nu spre șold.',tip:'Merge și cu mâna pe masă sau pe canapea, dacă scaunul se mișcă.'}},
  {id:'db_ramat_aplecat',noBench:true,sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat cu gantere, aplecat',muscle:'Spate',pattern:'pull',equipment:['gantere'],level:1,compound:true,starEligible:true,prio:5.5,
   yt:'bent over dumbbell row form',ghid:{vezi:'trunchiul aplecat și nemișcat, spatele drept, ganterele urcă spre șold',start:'În picioare, genunchii puțin îndoiți. Împingi șoldurile în spate până trunchiul e aproape de 45°, spatele drept.',move:'Tragi ganterele spre șold, strângi omoplații, cobori încet.',err:'Spatele se rotunjește. Te ridici la fiecare repetare.',tip:'Dacă simți spatele de jos, iei o singură ganteră și te sprijini cu cealaltă mână.'}},
  {id:'db_pullover_podea',noBench:true,oneDb:true,half:'piept',sub:'v',swapNote:'Lucrează și pieptul, nu doar spatele.',name:'Pullover cu ganteră, pe podea',muscle:'Spate + piept',pattern:'pull',equipment:['gantere'],level:1,compound:false,starEligible:false,prio:9.8,
   yt:'dumbbell pullover on floor form',ghid:{vezi:'culcat pe podea, brațele aproape întinse duc gantera peste cap',start:'Culcat pe spate, genunchii îndoiți. Ții o ganteră cu ambele mâini deasupra pieptului, coatele puțin îndoite.',move:'Duci gantera încet peste cap până aproape de podea, apoi o aduci înapoi deasupra pieptului.',err:'Spatele de jos se ridică de pe podea. Îndoi coatele ca la triceps.',tip:'Strângi abdomenul: mijlocul stă lipit de podea.'}},
  {id:'db_glute_bridge',noBench:true,oneDb:true,name:'Glute bridge cu ganteră',muscle:'Fesieri',pattern:'glute',equipment:['gantere'],level:1,compound:true,starEligible:true,prio:2,
   yt:'dumbbell glute bridge form',ghid:{vezi:'culcat pe podea, gantera pe șolduri, bazinul urcă până corpul e drept',start:'Culcat pe spate, tălpile pe podea aproape de fesieri. Gantera pe șolduri, ținută cu mâinile, cu un prosop dedesubt.',move:'Împingi în călcâie și ridici bazinul până corpul e drept de la umeri la genunchi. O secundă sus, cobori încet.',err:'Arcuiești spatele ca să urci mai mult. Împingi în vârfuri.',tip:'Bărbia ușor spre piept și coastele jos: lucrează fesierii, nu spatele.'}},

  // Doar bara cu discuri în casă (`onlyBar`: fără gantere și fără kettlebell): și un începător să lucreze cu ea, nu doar cu corpul
  {id:'bara_rdl',onlyBar:true,twin:'bara_deadlift',sub:'hip',swapNote:'Spatele coapsei și fesierii, din șold.',name:'Îndreptări românești cu bara',muscle:'Ischio + fesieri',pattern:'hinge',equipment:['bara'],level:1,compound:true,starEligible:true,prio:1.6,
   yt:'barbell romanian deadlift form',ghid:{vezi:'șoldurile merg în spate, bara coboară lipită de picioare, spatele drept',start:'În picioare, bara în fața coapselor, mâinile la lățimea umerilor. Genunchii puțin îndoiți.',move:'Împingi șoldurile în spate și cobori bara pe lângă picioare până sub genunchi. Revii strângând fesierii.',err:'Rotunjești spatele. Bara se depărtează de picioare.',tip:'Începi cu bara goală. Te oprești când simți întinderea în spatele coapsei.'}},
  {id:'bara_glute_bridge',onlyBar:true,name:'Glute bridge cu bara',muscle:'Fesieri',pattern:'glute',equipment:['bara'],level:1,compound:true,starEligible:true,prio:1.6,
   yt:'barbell glute bridge floor form',ghid:{vezi:'culcat pe podea, bara pe șolduri cu ceva moale sub ea, bazinul urcă până corpul e drept',start:'Așezat pe podea, rulezi bara peste picioare până la șolduri, cu un prosop gros sub ea. Te culci pe spate, tălpile aproape de fesieri.',move:'Împingi în călcâie și ridici bazinul până corpul e drept de la umeri la genunchi. O secundă sus, cobori încet.',err:'Arcuiești spatele ca să urci mai mult. Bara alunecă spre burtă.',tip:'Discurile mici nu lasă loc picioarelor pe sub bară: atunci te așezi întâi și o tragi peste tine.'}},
  {id:'bara_biceps',onlyBar:true,name:'Flexii biceps cu bara',muscle:'Biceps',pattern:'biceps',equipment:['bara'],level:1,compound:false,starEligible:false,prio:3.6,
   yt:'barbell biceps curl form',ghid:{vezi:'în picioare, coatele lipite de corp, fără balans',start:'În picioare, bara în mâini, palmele în față, la lățimea umerilor.',move:'Îndoi coatele și ridici bara spre piept, cobori încet până se întind brațele.',err:'Te legeni ca s-o ridici. Coatele pleacă în față.',tip:'Bara mare goală are 20 kg: dacă e prea grea, rămâi la varianta fără greutate.'}},

  // ── KETTLEBELL ── (socotit unul singur: ajunge pentru tot programul)
  {id:'kb_impins_podea',twin:'db_impins_podea',unilateral:true,name:'Împins cu kettlebell de pe podea',muscle:'Piept',pattern:'push_h',equipment:['kettlebell'],level:1,compound:true,starEligible:true,prio:3.4,
   yt:'single arm kettlebell floor press form',ghid:{vezi:'culcat pe podea, bila sprijinită pe antebraț, încheietura dreaptă',start:'Culcat pe spate, genunchii îndoiți. Iei kettlebellul cu două mâini, îl aduci la piept, apoi îl ții cu o mână, bila pe antebraț.',move:'Împingi sus până se întinde brațul. Cobori încet până când brațul atinge ușor podeaua.',err:'Încheietura îndoită pe spate. Cotul deschis lateral.',tip:'Mâna liberă stă pe podea, în lateral, ca să nu te răsucești.'}},
  {id:'kb_impins_sus',twin:'db_impins_picioare',unilateral:true,name:'Împins cu kettlebell deasupra capului',muscle:'Umeri',pattern:'push_v',equipment:['kettlebell'],level:1,compound:true,starEligible:true,prio:3.4,
   yt:'single arm kettlebell overhead press form',ghid:{vezi:'în picioare, bila pe antebraț la umăr, brațul urcă drept lângă ureche',start:'În picioare. Aduci kettlebellul la umăr cu două mâini: bila stă pe antebraț, cotul lângă coaste, încheietura dreaptă.',move:'Strângi fesele și abdomenul, împingi sus până se întinde brațul. Cobori încet la umăr.',err:'Te apleci într-o parte. Îți iei avânt din genunchi.',tip:'E prea greu cu o mână? Îl ții de mâner cu amândouă și împingi așa.'}},
  {id:'kb_goblet',twin:'db_goblet',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Goblet squat cu kettlebell',muscle:'Cvadriceps',pattern:'squat',equipment:['kettlebell'],level:1,compound:true,starEligible:true,prio:1.9,
   yt:'kettlebell goblet squat form',ghid:{vezi:'kettlebellul ținut la piept cu două mâini, coatele printre genunchi jos',start:'Ții kettlebellul la piept, de părțile laterale ale mânerului. Tălpile puțin mai late decât umerii.',move:'Cobori cu pieptul sus până coapsele sunt cel puțin paralele cu podeaua. Urci împingând în toată talpa.',err:'Călcâiele se ridică. Genunchii cad spre interior.',tip:'Dacă ți se ridică și așa călcâiele, pune sub ele două cărți subțiri.'}},
  {id:'kb_rdl',twin:'db_rdl',sub:'hip',swapNote:'Spatele coapsei și fesierii, din șold.',name:'Îndreptări românești cu kettlebell',muscle:'Ischio + fesieri',pattern:'hinge',equipment:['kettlebell'],level:1,compound:true,starEligible:true,prio:1.4,
   yt:'kettlebell romanian deadlift form',ghid:{vezi:'șoldurile merg în spate, spatele drept, kettlebellul coboară pe lângă picioare',start:'În picioare, ții kettlebellul cu două mâini în fața coapselor. Genunchii puțin îndoiți.',move:'Împingi șoldurile în spate și cobori kettlebellul până sub genunchi, cu spatele drept. Revii strângând fesierii.',err:'Rotunjești spatele. Îndoi prea mult genunchii și cobori drept în jos.',tip:'Te oprești când simți întinderea în spatele coapsei, nu când ajungi la podea.'}},
  {id:'kb_swing',sub:'hip',swapNote:'Aceiași mușchi, dar în viteză: ridică și pulsul.',reps:'12–20',repsWhy:'fast',name:'Swing cu kettlebell',muscle:'Fesieri + ischio',pattern:'hinge',equipment:['kettlebell'],level:2,compound:true,starEligible:false,prio:3.5,
   yt:'kettlebell swing russian style form',ghid:{vezi:'mișcarea vine din șolduri, brațele doar țin; kettlebellul urcă până la piept, nu peste cap',start:'Kettlebellul pe podea, la un pas în fața ta. Tălpile puțin mai late decât umerii, șoldurile în spate, spatele drept.',move:'Îl tragi printre picioare, apoi îndrepți șoldurile repede și îl lași să urce până la nivelul pieptului. Cade singur înapoi.',err:'Îl ridici din brațe. Cobori în genuflexiune în loc să împingi șoldurile în spate.',tip:'Ai loc liber în față și mâinile uscate. Dacă simți spatele de jos, te oprești.'}},
  {id:'kb_glute_bridge',twin:'db_glute_bridge',name:'Glute bridge cu kettlebell',muscle:'Fesieri',pattern:'glute',equipment:['kettlebell'],level:1,compound:true,starEligible:true,prio:2.3,
   yt:'kettlebell glute bridge form',ghid:{vezi:'culcat pe podea, kettlebellul pe șolduri, bazinul urcă până corpul e drept',start:'Culcat pe spate, tălpile pe podea aproape de fesieri. Kettlebellul pe șolduri, ținut de mâner, cu un prosop dedesubt.',move:'Împingi în călcâie și ridici bazinul până corpul e drept de la umeri la genunchi. O secundă sus, cobori încet.',err:'Arcuiești spatele ca să urci mai mult. Împingi în vârfuri.',tip:'E ușor? Ții 3 secunde sus la fiecare repetare.'}},
  {id:'kb_fandari',twin:'db_step_back',unilateral:true,name:'Fandări în spate cu kettlebell',muscle:'Cvadriceps + fesieri',pattern:'lunge',equipment:['kettlebell'],level:1,compound:true,starEligible:false,prio:1.4,
   yt:'kettlebell goblet reverse lunge form',ghid:{vezi:'kettlebellul la piept, pas în spate, genunchiul coboară spre podea',start:'În picioare, ții kettlebellul la piept cu două mâini.',move:'Faci un pas în spate și cobori până genunchiul aproape atinge podeaua. Revii împingând în piciorul din față.',err:'Pasul prea scurt. Trunchiul cade în față.',tip:'Dacă te dezechilibrezi, faci întâi toate repetările pe un picior, lângă un perete.'}},
  {id:'kb_ramat',twin:'db_ramat_scaun',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',unilateral:true,name:'Ramat cu kettlebell, cu mâna pe scaun',muscle:'Spate',pattern:'pull',equipment:['kettlebell'],level:1,compound:true,starEligible:true,prio:5.8,
   yt:'single arm kettlebell row hand on chair form',ghid:{vezi:'o mână sprijinită pe scaun, spatele drept, cotul merge spre șold',start:'O mână pe un scaun lipit de perete, trunchiul aplecat, spatele drept. Kettlebellul în cealaltă mână, brațul întins în jos.',move:'Tragi cotul spre șold, te oprești o clipă sus, cobori încet până se întinde brațul.',err:'Răsucești trunchiul ca să ridici. Tragi spre umăr, nu spre șold.',tip:'Merge și cu mâna pe masă sau pe canapea, dacă scaunul se mișcă.'}},
  {id:'kb_ramat_doua',twin:'db_ramat_aplecat',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat cu kettlebell cu două mâini, aplecat',muscle:'Spate',pattern:'pull',equipment:['kettlebell'],level:1,compound:true,starEligible:true,prio:6.1,
   yt:'two hand kettlebell bent over row form',ghid:{vezi:'trunchiul aplecat și nemișcat, spatele drept, kettlebellul urcă spre buric',start:'Ții kettlebellul de mâner cu două mâini. Genunchii puțin îndoiți, șoldurile în spate, trunchiul aproape de 45°, spatele drept.',move:'Tragi kettlebellul spre buric cu coatele pe lângă corp, strângi omoplații, cobori încet.',err:'Spatele se rotunjește. Te ridici la fiecare repetare.',tip:'Dacă simți spatele de jos, te sprijini cu o mână pe scaun și tragi cu cealaltă.'}},
  {id:'kb_pullover',twin:'db_pullover_podea',half:'piept',sub:'v',swapNote:'Lucrează și pieptul, nu doar spatele.',name:'Pullover cu kettlebell, pe podea',muscle:'Spate + piept',pattern:'pull',equipment:['kettlebell'],level:1,compound:false,starEligible:false,prio:9.9,
   yt:'kettlebell pullover on floor form',ghid:{vezi:'culcat pe podea, brațele aproape întinse duc kettlebellul peste cap',start:'Culcat pe spate, genunchii îndoiți. Ții kettlebellul de mâner cu două mâini, deasupra pieptului.',move:'Îl duci încet peste cap până aproape de podea, apoi îl aduci înapoi deasupra pieptului.',err:'Spatele de jos se ridică de pe podea. Îndoi mult coatele.',tip:'Strângi abdomenul: mijlocul stă lipit de podea.'}},
  {id:'kb_biceps',name:'Flexii biceps cu kettlebell',muscle:'Biceps',pattern:'biceps',equipment:['kettlebell'],level:1,compound:false,starEligible:false,prio:4.4,
   yt:'two hand kettlebell curl form',ghid:{vezi:'două mâini pe mâner, coatele lipite de corp, fără balans',start:'În picioare, ții kettlebellul cu două mâini de părțile laterale ale mânerului, brațele întinse.',move:'Îndoi coatele și îl aduci spre piept, cobori încet până se întind brațele.',err:'Te legeni ca să-l ridici. Coatele pleacă în față.',tip:'E greu? Ridici mai puține repetări și cobori în 3 secunde.'}},
  {id:'kb_triceps',twin:'db_extensii_triceps',sub:'oh',swapNote:'Cu brațul deasupra capului, tricepsul e întins cât lucrează, deci crește mai mult.',name:'Extensii triceps cu kettlebell',muscle:'Triceps (cap lung)',pattern:'triceps',equipment:['kettlebell'],level:1,compound:false,starEligible:false,prio:2.4,
   yt:'kettlebell overhead triceps extension form',ghid:{vezi:'două mâini pe mâner, coatele sus lângă urechi, coboară doar antebrațele',start:'În picioare sau așezat, ții kettlebellul cu două mâini deasupra capului, brațele întinse.',move:'Îl cobori încet în spatele capului îndoind coatele, apoi întinzi brațele.',err:'Coatele se deschid mult. Spatele se arcuiește.',tip:'Kettlebellul e prea greu pentru triceps? Rămâi la mai puține repetări, fără grabă.'}},
  {id:'kb_calf',twin:'db_calf',name:'Ridicări pe vârfuri cu kettlebell',muscle:'Gambe',pattern:'gambe',equipment:['kettlebell'],level:1,compound:false,starEligible:false,prio:1.4,
   yt:'kettlebell standing calf raise form',ghid:{vezi:'vârfurile pe o treaptă, călcâiele coboară sub nivelul ei',start:'Vârfurile pe o treaptă sau pe o carte groasă, călcâiele în aer. Kettlebellul într-o mână, cu cealaltă te sprijini de perete.',move:'Cobori călcâiele cât poți, apoi urci pe vârfuri. O secundă sus.',err:'Cobori prea puțin. Sari de jos.',tip:'Schimbi mâna cu kettlebellul la fiecare set.'}},
  {id:'kb_carry',twin:'db_suitcase_carry',sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',name:'Mers cu kettlebell într-o mână',muscle:'Oblici',pattern:'core',equipment:['kettlebell'],level:1,compound:false,starEligible:false,timeBased:true,prio:3.4,
   yt:'kettlebell suitcase carry form',ghid:{vezi:'kettlebellul într-o singură mână, corpul drept, fără înclinare',start:'Kettlebellul într-o mână, pe lângă corp. Stai drept, umerii la același nivel.',move:'Mergi încet prin cameră, cu pași mici, fără să te apleci spre el. Schimbi mâna la jumătatea timpului.',err:'Te înclini într-o parte. Umărul cu greutatea cade.',tip:'N-ai loc? Mergi pe loc, ridicând genunchii încet.'}},
  // ── O GAMĂ LARGĂ (ownerul, 25 dec 2026: „am văzut că mulți au și mingi… dacă vrem să ajungem global”). Fără kilograme: notezi
  // repetările, iar la benzi și care bandă a fost (`b` pe rândul din jurnal, 1 = cea mai ușoară a omului) ──
  // Benzi elastice
  {id:'el_impins',name:'Împins înainte cu banda elastică',muscle:'Piept',pattern:'push_h',equipment:['elastic'],level:1,compound:true,starEligible:true,prio:4.5,reps:'12–20',
   yt:'standing resistance band chest press band around back',ghid:{vezi:'banda trecută pe după spate, sub brațe, mâinile împing drept înainte',start:'Treci banda pe după spate, sub brațe, și ții câte un capăt în fiecare mână, lângă piept.',move:'Împingi mâinile înainte până brațele sunt aproape întinse, apoi le aduci încet înapoi.',err:'Banda alunecă spre gât. Lași elasticul să-ți tragă mâinile înapoi repede.',tip:'E prea ușor? Prinzi banda mai scurt sau treci la una mai tare.'}},
  {id:'el_impins_sus',name:'Împins în sus cu banda elastică',muscle:'Umeri',pattern:'push_v',equipment:['elastic'],level:1,compound:true,starEligible:true,prio:3.6,reps:'10–15',
   yt:'resistance band overhead press standing on band',ghid:{vezi:'stă cu tălpile pe bandă, mâinile urcă de la umeri deasupra capului',start:'Calci cu tălpile pe mijlocul benzii și ții capetele la umeri, cu palmele înainte.',move:'Împingi mâinile în sus până brațele sunt întinse, apoi cobori încet la umeri.',err:'Te lași pe spate. Banda scapă de sub talpă.',tip:'E prea greu? Calci banda cu un singur picior.'}},
  {id:'el_tras_sus',twin:'gym_lat_pulldown',sub:'v',swapNote:'Tragi de sus în jos: mai mult spatele lat, mai puțin mijlocul spatelui.',name:'Tras de sus cu banda elastică',muscle:'Spate',pattern:'pull',equipment:['elastic'],level:1,compound:true,starEligible:true,prio:2.5,reps:'12–20',
   yt:'kneeling resistance band lat pulldown door anchor',ghid:{vezi:'banda prinsă sus, în ușă, coatele coboară pe lângă corp',start:'Prinzi banda sus, în ușa închisă, și îngenunchezi cu fața la ea, brațele întinse în sus.',move:'Tragi mâinile spre umeri, cu coatele în jos, apoi le lași să urce încet.',err:'Te lași pe spate. Tragi doar din mâini.',tip:'Verifici întâi prinderea: ușa se deschide spre partea cealaltă și e încuiată.'}},
  {id:'el_ramat',twin:'gym_seated_row',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat cu banda elastică, șezând',muscle:'Spate',pattern:'pull',equipment:['elastic'],level:1,compound:true,starEligible:true,prio:5.7,reps:'12–20',
   yt:'seated resistance band row feet',ghid:{vezi:'șezând pe podea, banda trecută pe după tălpi, coatele merg înapoi',start:'Șezând pe podea, cu picioarele aproape întinse, banda pe după tălpi și câte un capăt în fiecare mână.',move:'Tragi mâinile spre burtă și apropii omoplații, apoi întinzi brațele încet.',err:'Te legeni pe spate. Spatele se rotunjește.',tip:'Dacă nu poți sta drept, îndoi puțin genunchii.'}},
  {id:'el_squat',twin:'db_goblet',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Genuflexiuni cu banda elastică',muscle:'Cvadriceps',pattern:'squat',equipment:['elastic'],level:1,compound:true,starEligible:true,prio:4.5,reps:'12–20',
   yt:'resistance band squat standing on band',ghid:{vezi:'tălpile pe bandă, mâinile la umeri, coapsele coboară până aproape de orizontală',start:'Calci cu tălpile pe bandă, cât umerii de depărtate, și ții capetele la umeri.',move:'Cobori ca pe un scaun, apoi împingi în călcâie și te ridici.',err:'Genunchii cad spre interior. Călcâiele se ridică.',tip:'Banda te ajută jos și te îngreunează sus, exact unde ești mai puternic.'}},
  {id:'el_rdl',twin:'db_rdl',sub:'hip',swapNote:'Spatele coapsei și fesierii, din șold.',name:'Îndreptări cu banda elastică',muscle:'Ischio + fesieri',pattern:'hinge',equipment:['elastic'],level:1,compound:true,starEligible:true,prio:2.5,reps:'12–20',
   yt:'resistance band romanian deadlift',ghid:{vezi:'tălpile pe bandă, șoldurile merg înapoi, spatele drept',start:'Calci cu tălpile pe bandă și ții capetele cu brațele întinse, genunchii puțin îndoiți.',move:'Împingi șoldurile înapoi și te apleci cu spatele drept, apoi te ridici strângând fesele.',err:'Spatele se rotunjește. Îndoi genunchii prea mult.',tip:'Prinzi banda mai jos: să te tragă și când ești aplecat.'}},
  {id:'el_laterale',twin:'db_ridicari_laterale',name:'Ridicări laterale cu banda elastică',muscle:'Umeri lateral',pattern:'izo_umeri',equipment:['elastic'],level:1,compound:false,starEligible:false,prio:3,reps:'12–20',
   yt:'resistance band lateral raise standing on band',ghid:{vezi:'o talpă pe bandă, brațele urcă în lateral până la umeri',start:'Calci banda cu o talpă și ții capetele pe lângă corp.',move:'Ridici brațele în lateral până la înălțimea umerilor, cobori încet.',err:'Ridici umerii spre urechi. Te legeni.',tip:'Coatele stau puțin îndoite tot timpul.'}},
  {id:'el_fata',name:'Banda trasă în lateral, la piept',muscle:'Umăr posterior',pattern:'spate_post',equipment:['elastic'],level:1,compound:false,starEligible:false,prio:3.5,reps:'12–20',
   yt:'band pull apart form',ghid:{vezi:'brațele întinse în față, banda se deschide până atinge pieptul',start:'Ții banda în față, la înălțimea pieptului, cu brațele întinse și mâinile cât umerii.',move:'Depărtezi mâinile până banda atinge pieptul, apoi revii încet.',err:'Îndoi coatele. Ridici umerii spre urechi.',tip:'Te gândești că apropii omoplații, nu că tragi cu mâinile.'}},
  {id:'el_biceps',twin:'db_flexii_alternante',name:'Flexii biceps cu banda elastică',muscle:'Biceps',pattern:'biceps',equipment:['elastic'],level:1,compound:false,starEligible:false,prio:4.6,reps:'12–20',
   yt:'resistance band biceps curl standing on band',ghid:{vezi:'tălpile pe bandă, coatele lipite de corp, mâinile urcă spre umeri',start:'Calci pe bandă și ții capetele cu palmele înainte, brațele întinse.',move:'Îndoi coatele și ridici mâinile spre umeri, cobori în două secunde.',err:'Coatele merg în față. Te lași pe spate.',tip:'Coborârea lentă face jumătate din treabă.'}},
  {id:'el_triceps',sub:'oh',swapNote:'Cu brațul deasupra capului, tricepsul e întins cât lucrează, deci crește mai mult.',name:'Extensii triceps cu banda, deasupra capului',muscle:'Triceps (cap lung)',pattern:'triceps',equipment:['elastic'],level:1,compound:false,starEligible:false,prio:2.6,reps:'12–20',
   yt:'resistance band overhead tricep extension standing on band',ghid:{vezi:'banda sub talpă, pe la spate, mâinile urcă deasupra capului',start:'Calci pe un capăt al benzii și ții celălalt cu amândouă mâinile, în spatele capului.',move:'Întinzi brațele în sus, apoi îndoi încet coatele.',err:'Coatele se deschid în lateral. Mijlocul se arcuiește.',tip:'Coatele stau lângă urechi.'}},
  {id:'el_antirot',sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',unilateral:true,name:'Împins cu banda din lateral',muscle:'Core',pattern:'core',equipment:['elastic'],level:1,compound:false,starEligible:false,prio:4.5,reps:'10–15',
   yt:'pallof press resistance band form',ghid:{vezi:'banda trage din lateral, mâinile merg drept în față, trunchiul nu se rotește',start:'Prinzi banda în ușă, la înălțimea pieptului. Stai cu umărul spre ușă și mâinile la piept.',move:'Întinzi brațele drept în față, stai o secundă, revii la piept.',err:'Banda îți rotește trunchiul. Ții respirația.',tip:'Faci un pas mai departe de ușă ca să fie mai greu.'}},
  // Benzi scurte
  {id:'mini_pod',twin:'db_glute_bridge',name:'Podul cu banda scurtă',muscle:'Fesieri',pattern:'glute',equipment:['mini'],level:1,compound:true,starEligible:true,prio:2.4,reps:'15–25',
   yt:'mini band glute bridge',ghid:{vezi:'banda deasupra genunchilor, bazinul urcă, genunchii împing în lateral',start:'Pe spate, genunchii îndoiți, banda scurtă deasupra genunchilor.',move:'Ridici bazinul și împingi genunchii în lateral, stai o secundă, cobori.',err:'Genunchii se apropie. Mijlocul se arcuiește.',tip:'Banda stă întinsă tot timpul, și jos.'}},
  {id:'mini_lateral',unilateral:true,name:'Pași laterali cu banda scurtă',muscle:'Fesieri',pattern:'glute',equipment:['mini'],level:1,compound:false,starEligible:false,prio:4,reps:'10–15',
   yt:'lateral band walk mini band form',ghid:{vezi:'banda deasupra genunchilor, pași mici în lateral, bazinul nu se leagănă',start:'Banda scurtă deasupra genunchilor, genunchii puțin îndoiți, tălpile cât șoldurile.',move:'Faci pași mici în lateral, fără să apropii tălpile de tot, apoi te întorci.',err:'Te legeni dintr-o parte în alta. Genunchii cad spre interior.',tip:'Cu cât stai mai jos, cu atât e mai greu.'}},
  // Mingea mare
  {id:'mg_leg_curl',sub:'knee',swapNote:'Lucrează spatele coapsei îndoind genunchiul; fesierii aproape deloc.',name:'Flexii de picioare pe mingea mare',muscle:'Ischio',pattern:'hinge',equipment:['minge'],level:1,compound:true,starEligible:false,prio:3.6,reps:'8–15',
   yt:'stability ball hamstring curl form',ghid:{vezi:'călcâiele pe minge, bazinul rămâne sus cât mingea vine spre corp',start:'Pe spate, călcâiele pe minge, picioarele întinse și bazinul ridicat.',move:'Tragi mingea spre tine cu călcâiele, apoi o împingi încet înapoi.',err:'Bazinul cade. Mingea fuge în lateral.',tip:'Ții palmele pe podea, ca să nu te clatini.'}},
  {id:'mg_abdomene',sub:'flex',swapNote:'Îndoi trunchiul: abdomenul lucrează prin mișcare.',name:'Abdomene pe mingea mare',muscle:'Core',pattern:'core',equipment:['minge'],level:1,compound:false,starEligible:false,prio:3.2,reps:'10–20',
   yt:'stability ball crunch form',ghid:{vezi:'mijlocul spatelui pe minge, umerii urcă puțin, gâtul nu e tras',start:'Mijlocul spatelui pe minge, tălpile pe podea, mâinile pe piept.',move:'Ridici umerii strângând abdomenul, apoi cobori încet peste minge.',err:'Tragi de gât. Te ajuți cu picioarele.',tip:'Tălpile mai depărtate = mai stabil.'}},
  {id:'mg_perete',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Genuflexiuni la perete cu mingea mare',muscle:'Cvadriceps',pattern:'squat',equipment:['minge'],level:1,compound:true,starEligible:true,prio:5.1,reps:'12–20',
   yt:'stability ball wall squat',ghid:{vezi:'mingea între spate și perete, spatele drept, coapsele coboară',start:'Mingea între mijlocul spatelui și perete, tălpile puțin în față.',move:'Cobori cu mingea rulând pe perete, apoi te ridici.',err:'Tălpile sunt prea aproape de perete. Genunchii cad spre interior.',tip:'Bună când genunchii sau spatele au nevoie de sprijin.'}},
  {id:'mg_extensii',name:'Extensii de spate pe mingea mare',muscle:'Spate jos + fesieri',pattern:'lombar',equipment:['minge'],level:1,compound:false,starEligible:false,prio:4,reps:'10–20',
   yt:'stability ball back extension form',ghid:{vezi:'burta pe minge, trunchiul urcă până la linia picioarelor, nu mai sus',start:'Burta pe minge, vârfurile picioarelor pe podea, mâinile lângă cap.',move:'Ridici trunchiul până corpul e drept, cobori încet peste minge.',err:'Urci prea sus și arcuiești mijlocul. Mergi repede.',tip:'Sprijini tălpile de perete dacă aluneci.'}},
  {id:'mg_rostogolire',sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',name:'Rostogolirea mingii mari înainte',muscle:'Core',pattern:'core',equipment:['minge'],level:1,compound:false,starEligible:false,prio:3.8,reps:'8–15',
   yt:'stability ball rollout kneeling form',ghid:{vezi:'pe genunchi, antebrațele pe minge, corpul drept cât mingea merge înainte',start:'În genunchi, cu antebrațele pe minge și abdomenul strâns.',move:'Rostogolești mingea înainte cât ții spatele drept, apoi o tragi înapoi.',err:'Mijlocul cade. Mergi prea departe din prima.',tip:'Pui ceva moale sub genunchi.'}},
  // Mingea medicinală sau sacul de nisip
  {id:'md_squat',twin:'db_goblet',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Genuflexiuni cu mingea medicinală',muscle:'Cvadriceps',pattern:'squat',equipment:['medicinala'],level:1,compound:true,starEligible:true,prio:4.4,reps:'12–25',
   yt:'medicine ball goblet squat',ghid:{vezi:'mingea ținută la piept, spatele drept, coapsele coboară',start:'Ții mingea la piept cu amândouă mâinile, tălpile cât umerii.',move:'Cobori ca pe un scaun, apoi te ridici împingând în călcâie.',err:'Te apleci peste minge. Călcâiele se ridică.',tip:'Coatele coboară printre genunchi.'}},
  {id:'md_impins_sus',twin:'db_impins_picioare',name:'Împins în sus cu mingea medicinală',muscle:'Umeri',pattern:'push_v',equipment:['medicinala'],level:1,compound:true,starEligible:true,prio:3.8,reps:'12–20',
   yt:'medicine ball overhead press standing',ghid:{vezi:'mingea urcă de la piept deasupra capului, mijlocul nemișcat',start:'În picioare, mingea la piept, cu amândouă mâinile.',move:'Împingi mingea deasupra capului, apoi o cobori încet la piept.',err:'Te lași pe spate. Mingea merge în față, nu în sus.',tip:'Strângi fesele: mijlocul rămâne drept.'}},
  {id:'md_fandari',twin:'db_step_back',unilateral:true,name:'Fandări cu mingea medicinală',muscle:'Cvadriceps + fesieri',pattern:'lunge',equipment:['medicinala'],level:1,compound:true,starEligible:false,prio:1.6,
   yt:'medicine ball reverse lunge',ghid:{vezi:'mingea la piept, pas în spate, genunchiul din spate aproape de podea',start:'În picioare, mingea la piept.',move:'Faci un pas în spate și cobori, apoi împingi în piciorul din față și revii.',err:'Genunchiul din față cade spre interior. Te apleci înainte.',tip:'Te uiți la un punct fix, ca să-ți ții echilibrul.'}},
  {id:'md_rotiri',sub:'flex',swapNote:'Îndoi trunchiul: abdomenul lucrează prin mișcare.',name:'Rotiri de trunchi cu mingea medicinală',muscle:'Oblici',pattern:'core',equipment:['medicinala'],level:1,compound:false,starEligible:false,prio:5.5,reps:'10–20',
   yt:'russian twist medicine ball form',ghid:{vezi:'șezând, trunchiul puțin pe spate, umerii se rotesc odată cu mingea',start:'Șezând, genunchii îndoiți, trunchiul puțin pe spate, mingea la piept.',move:'Rotești umerii și mingea într-o parte, apoi în cealaltă.',err:'Miști doar brațele. Spatele se rotunjește.',tip:'Călcâiele rămân pe podea; așa e mai blând cu spatele.'}},
  // Chingi (TRX) sau inele
  {id:'ch_ramat',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat la chingi',muscle:'Spate',pattern:'pull',equipment:['chingi'],level:1,compound:true,starEligible:true,prio:5.65,reps:'10–15',
   yt:'trx row form',ghid:{vezi:'corpul drept, lăsat pe spate, pieptul urcă spre mâini',start:'Ții mânerele cu brațele întinse și te lași pe spate, corpul drept.',move:'Tragi pieptul spre mâini, apropii omoplații, revii încet.',err:'Bazinul cade. Ridici umerii spre urechi.',tip:'Cu cât tălpile sunt mai în față, cu atât e mai greu.'}},
  {id:'ch_flotari',name:'Flotări la chingi',muscle:'Piept',pattern:'push_h',equipment:['chingi'],level:1,compound:true,starEligible:true,prio:4.6,reps:'8–15',
   yt:'trx chest press form',ghid:{vezi:'corpul drept, aplecat înainte, pieptul coboară între mâini',start:'Cu spatele la prindere, ții mânerele în fața pieptului și te apleci înainte.',move:'Îndoi coatele și cobori pieptul între mâini, apoi împingi înapoi.',err:'Bazinul cade. Chingile îți freacă brațele.',tip:'Mai drept în picioare = mai ușor.'}},
  {id:'ch_squat',sub:'sq',swapNote:'Coapsa din față, fesierii și interiorul coapsei, toate odată.',name:'Genuflexiuni cu sprijin la chingi',muscle:'Cvadriceps',pattern:'squat',equipment:['chingi'],level:1,compound:true,starEligible:true,prio:5.2,reps:'12–20',
   yt:'trx assisted squat',ghid:{vezi:'mâinile pe chingi doar pentru echilibru, coapsele coboară, spatele drept',start:'Ții mânerele în față, cu brațele întinse, tălpile cât umerii.',move:'Cobori ca pe un scaun, apoi te ridici din picioare, nu din mâini.',err:'Te tragi în mâini. Călcâiele se ridică.',tip:'Bune când ți-e teamă să cobori sau îți pierzi echilibrul.'}},
  {id:'ch_leg_curl',twin:'mg_leg_curl',sub:'knee',swapNote:'Lucrează spatele coapsei îndoind genunchiul; fesierii aproape deloc.',name:'Flexii de picioare la chingi',muscle:'Ischio',pattern:'hinge',equipment:['chingi'],level:2,compound:true,starEligible:false,prio:3.8,reps:'8–15',
   yt:'trx hamstring curl form',ghid:{vezi:'călcâiele în chingi, bazinul sus cât genunchii se îndoaie',start:'Pe spate, călcâiele în chingi, bazinul ridicat.',move:'Tragi călcâiele spre fese, apoi întinzi picioarele încet.',err:'Bazinul cade. Picioarele se leagănă.',tip:'Chingile stau cam la o palmă de podea.'}},
  {id:'ch_biceps',name:'Flexii biceps la chingi',muscle:'Biceps',pattern:'biceps',equipment:['chingi'],level:1,compound:false,starEligible:false,prio:5.5,reps:'8–15',
   yt:'trx bicep curl form',ghid:{vezi:'corpul drept, lăsat pe spate, coatele sus și nemișcate',start:'Ții mânerele cu palmele spre tine, brațele întinse, corpul lăsat pe spate.',move:'Îndoi coatele și aduci mâinile spre frunte, revii încet.',err:'Coatele cad. Bazinul se îndoaie.',tip:'Mai drept în picioare = mai ușor.'}},
  {id:'ch_fata',name:'Brațele în Y la chingi',muscle:'Umăr posterior',pattern:'spate_post',equipment:['chingi'],level:2,compound:false,starEligible:false,prio:3.8,reps:'8–15',
   yt:'trx y fly form',ghid:{vezi:'brațele întinse urcă în forma literei Y, corpul drept',start:'Ții mânerele cu brațele întinse în față, corpul lăsat puțin pe spate.',move:'Deschizi brațele în sus, ca un Y, apoi revii încet.',err:'Îndoi coatele. Te tragi din mijloc.',tip:'Stai aproape drept: mișcarea e grea și așa.'}},
  // Bare paralele
  {id:'pr_dips',sub:'down',swapNote:'Cu brațul jos, capul lung al tricepsului lucrează mai puțin decât deasupra capului.',name:'Flotări la paralele',muscle:'Triceps',pattern:'triceps',equipment:['paralele'],level:2,compound:true,starEligible:false,prio:4.5,reps:'5–12',
   yt:'parallel bar dips form',ghid:{vezi:'brațele întinse pe bare, umerii coboară până la nivelul coatelor, nu mai jos',start:'Te sprijini pe bare cu brațele întinse, picioarele îndoite.',move:'Cobori până brațele sunt orizontale, apoi împingi înapoi sus.',err:'Cobori prea jos. Umerii urcă spre urechi.',tip:'Prea greu? Ții vârfurile picioarelor pe podea și te ajuți puțin.'}},
  {id:'pr_genunchi',sub:'flex',swapNote:'Îndoi trunchiul: abdomenul lucrează prin mișcare.',name:'Ridicări de genunchi la paralele',muscle:'Core inferior',pattern:'core',equipment:['paralele'],level:2,compound:false,starEligible:false,prio:3.1,reps:'8–15',
   yt:'parallel bar knee raise form',ghid:{vezi:'sprijinit pe bare, genunchii urcă spre piept, fără balans',start:'Te sprijini pe bare cu brațele întinse, picioarele atârnă.',move:'Ridici genunchii spre piept, cobori încet.',err:'Te legeni. Umerii urcă spre urechi.',tip:'Împingi în bare: gâtul rămâne lung.'}},
  {id:'pr_ramat',twin:'bw_row_masa',sub:'h',swapNote:'Tragi spre tine: mai mult mijlocul spatelui, puțin și spatele lat.',name:'Ramat sub paralele',muscle:'Spate',pattern:'pull',equipment:['paralele'],level:1,compound:true,starEligible:true,prio:5.75,reps:'8–15',
   yt:'inverted row under dip bars',ghid:{vezi:'culcat sub bare, corpul drept, pieptul urcă spre ele',start:'Culcat sub bare, prins de ele, corpul drept, călcâiele pe podea.',move:'Tragi pieptul spre bare și apropii omoplații, cobori încet.',err:'Bazinul cade. Tragi doar din brațe.',tip:'Cu genunchii îndoiți e mai ușor.'}},
  // Roata pentru abdomen
  {id:'ro_genunchi',sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',name:'Roata pentru abdomen, din genunchi',muscle:'Core',pattern:'core',equipment:['roata'],level:2,compound:false,starEligible:false,prio:3.6,reps:'6–12',
   yt:'ab wheel rollout kneeling form',ghid:{vezi:'pe genunchi, roata merge înainte, mijlocul nu cade',start:'În genunchi, pe ceva moale, cu mâinile pe roată sub umeri.',move:'Rostogolești roata înainte cât ții spatele drept, apoi o tragi înapoi din abdomen.',err:'Mijlocul cade. Te întorci trăgând din șolduri.',tip:'Mergi puțin mai departe de la o săptămână la alta.'}},
  {id:'ro_perete',regressionOf:'ro_genunchi',sub:'stab',swapNote:'Ții corpul drept, nu îl îndoi: alt fel de lucru pentru abdomen.',name:'Roata pentru abdomen, până la perete',muscle:'Core',pattern:'core',equipment:['roata'],level:1,compound:false,starEligible:false,prio:3.7,reps:'6–12',
   yt:'ab wheel rollout wall beginner',ghid:{vezi:'roata se oprește în perete, mijlocul rămâne drept',start:'În genunchi, cu fața la perete, la un pas de el, mâinile pe roată.',move:'Rostogolești roata până atinge peretele, apoi o tragi înapoi.',err:'Mijlocul cade. Stai prea departe de perete.',tip:'Când iese ușor, te muți cu o palmă mai în spate.'}}
];
/* ───────────────────────────────────────────────────────────────
   v203 DE CE ACESTA, FAȚĂ DE AL TĂU (ownerul, 10 dec 2026: „de ce exercițiul acela,
   variantele de ce sunt mai bune, mai proaste”). La fiecare exercițiu:
   plus  = ce câștigi cu el (o propoziție scurtă, fără punct)
   minus = ce dai / pentru cine nu e
   best  = doar unde studiile arată clar o variantă mai bună pentru un mușchi:
           biceps (Kassiano 2025, Pedrosa 2023: bicepsul lucrat întins), triceps (Maeo 2023:
           brațul deasupra capului), spatele coapsei (Maeo 2021: leg curl șezând).
   Pentru cine = din `level` (1 = de la început, 2 = după ce ai prins tehnica).
   Exercițiu nou → pune-i și rândul de aici (test-generator.js îl cere).
   ─────────────────────────────────────────────────────────────── */
var EX_WHY={
  db_impins_inclinat:['Lucrează mai mult pieptul de sus','Puțin mai greu decât pe banca plată'],
  db_impins_orizontal:['Tot pieptul, cu greutăți ceva mai mari','Pieptul de sus lucrează ceva mai puțin'],
  gym_bench_bara:['Cele mai mari greutăți la piept','Doar la sală, cu siguranțele de la rack'],
  gym_chest_press:['Mișcarea e ghidată: ușor și sigur','Doar la sală, la aparatul lui'],
  bw_flotari:['Oriunde, fără nimic; lucrează și abdomenul','Ridici greutatea corpului: adaugi repetări'],
  bw_flotari_banca:['Flotările ușoare, bune pentru început','Devin ușoare repede; apoi treci pe podea'],
  bw_flotari_genunchi:['Flotări pe podea, dar cu greutate mai mică','Ai nevoie de ceva moale sub genunchi'],
  bw_flotari_declinate:['Mai grele decât flotările clasice','Cer forță: după ce faci ușor flotări clasice'],
  db_impins_deasupra:['Umerii, cu spatele sprijinit','Îți trebuie banca pusă aproape vertical'],
  db_impins_picioare:['Umerii, fără bancă; lucrează și trunchiul','Greutăți ceva mai mici decât așezat'],
  bara_ohp:['Greutăți mari; lucrează și trunchiul','Mai greu de învățat; spatele se poate arcui'],
  gym_shoulder_press:['Mișcarea e ghidată: ușor și sigur','Doar la sală, la aparatul lui'],
  bw_pike_pushup:['Umerii fără nimic, oriunde','Cere forță și e greu de reglat'],
  bw_pike_genunchi:['Varianta ușoară, bună pentru început','Devine ușoară repede'],
  db_ridicari_laterale:['Partea laterală a umărului, doar cu gantere','Jos, mușchiul aproape nu lucrează'],
  cable_lateral:['Mușchiul lucrează pe toată mișcarea','Îți trebuie un aparat cu cablu'],
  db_fluturari:['Pieptul e întins cât lucrează, cu greutate mică','Dacă mergi prea jos, te poate durea umărul'],
  db_fluturari_plat:['Pieptul e întins cât lucrează, pe orice bancă','Dacă mergi prea jos, te poate durea umărul'],
  gym_pec_deck:['Sigur și ușor de învățat','Doar la sală, la aparatul lui'],
  gym_overhead_cablu:['Tricepsul e întins cât lucrează, deci crește mai mult','Îți trebuie un aparat cu cablu','triceps'],
  db_extensii_triceps:['Tricepsul e întins cât lucrează, deci crește mai mult','La greutăți mari, te poate durea cotul','triceps'],
  db_skull_crusher:['Tricepsul e întins cât lucrează, culcat pe bancă','Te pot durea coatele; cere tehnică'],
  cable_pushdown:['Simplu și blând cu coatele','Cu brațul jos, tricepsul crește mai puțin'],
  bw_flotari_inguste:['Fără nimic; lucrează și pieptul','Cer forță; te pot durea încheieturile'],
  bw_dips_banca:['Fără nimic, doar cu un scaun','Umărul din față se întinde mult'],
  db_goblet:['Ușor de învățat; spatele stă drept','Greutatea e cât poți ține în brațe'],
  gym_squat_bara:['Cele mai mari greutăți la picioare','Cere tehnică și rack, la sală'],
  gym_leg_press:['Greutăți mari, cu spatele sprijinit','Doar la sală; trunchiul nu lucrează'],
  db_sumo:['Lucrează mai mult interiorul coapsei','Coapsa din față lucrează ceva mai puțin'],
  bw_squat:['Oriunde, fără nimic','Devine ușor: faci mai multe repetări, mai încet'],
  bw_squat_scaun:['Ușor și sigur; aceeași mișcare ca zi de zi','Devine ușor: apoi faci genuflexiuni'],
  bw_bulgarian:['Cel mai greu fără greutăți, un picior pe rând','Cere echilibru și durează dublu'],
  gym_leg_extension:['Doar coapsa din față, foarte țintit','Doar la sală; fesierii nu lucrează'],
  db_rdl:['Spatele coapsei și fesierii, din șold','Cere tehnică: spatele rămâne drept'],
  bara_deadlift:['Tot spatele corpului, cu greutăți mari','Cel mai greu de învățat; riscant fără tehnică'],
  gym_leg_curl:['Spatele coapsei e întins cât lucrează, deci crește mai mult','Doar la sală; fesierii nu lucrează','spatele coapsei'],
  bw_glute_bridge:['Oriunde, ușor de învățat','Mai mult fesierii; devine ușor repede'],
  bw_single_bridge:['Mai greu: un picior pe rând','Mai mult fesierii decât spatele coapsei'],
  bw_sliding_leg_curl:['Spatele coapsei, fără aparat','Greu: cere forță și o podea alunecoasă'],
  bara_hip_thrust:['Fesierii, cu cele mai mari greutăți','Pregătirea durează; bara apasă pe șold'],
  db_hip_thrust:['Fesierii, cu pregătire simplă','Greutatea e cât o ganteră'],
  bw_hip_thrust_un_picior:['Mai greu fără greutăți: un picior pe rând','Cere echilibru și forță'],
  bw_hip_thrust:['Fesierii, fără greutăți','Devine ușor repede'],
  db_step_back:['Blând cu genunchii; lucrează și echilibrul','Un picior pe rând: durează mai mult'],
  bw_fandari:['Oriunde, fără nimic','Devine ușor: adaugi repetări'],
  db_calf:['Gamba e întinsă cât lucrează, pe o treaptă','Îți trebuie o treaptă și de ce să te ții'],
  gym_calf:['Greutăți mari, stabil','Doar la sală, la aparatul lui'],
  bw_calf:['Oriunde, fără nimic','Devine ușor: treci pe un picior'],
  db_ramat_sprijinit:['Pieptul sprijinit: spatele de jos e ferit','Îți trebuie banca înclinată'],
  bara_bent_over_row:['Greutăți mari pentru tot spatele','Spatele de jos ține tot; cere tehnică'],
  gym_lat_pulldown:['Spatele lat, cu greutatea pe care o alegi','Îți trebuie un aparat cu cablu'],
  gym_seated_row:['Mijlocul spatelui, stabil și sigur','Îți trebuie un aparat cu cablu'],
  bw_row_masa:['Tot spatele, fără greutăți','Cere forță și o masă solidă'],
  bw_prosop_row:['Oriunde există o ușă','Greu de reglat; verifici întâi ușa'],
  bw_row_masa_genunchi:['Varianta ușoară, bună pentru început','Devine ușor: întinzi picioarele'],
  bw_tractiuni:['Spatele lat și brațele, cu greutatea corpului','Grele la început: puțini fac 5'],
  db_ramat_un_brat:['Un braț pe rând, cu sprijin','Durează dublu'],
  db_pullover:['Spatele și pieptul, întinse','Spatele lucrează mai puțin decât la un ramat'],
  gym_reverse_pec_deck:['Umărul din spate, sigur și ușor de reglat','Doar la sală, la aparatul lui'],
  db_reverse_fly:['Doar cu gantere, oriunde','Aplecat, spatele de jos ține poziția'],
  db_reverse_fly_banca:['Pieptul sprijinit: nu te ajuți din corp','Îți trebuie banca; greutăți mai mici'],
  cable_face_pull:['Umărul din spate, bun pentru postură','Îți trebuie un aparat cu cablu'],
  bw_yt_raises:['Fără nimic, pe podea','Mișcare mică; adaugi doar repetări'],
  bw_snow_angel:['Fără nimic; lucrează și spatele de sus','Adaugi doar repetări și mergi mai încet'],
  bw_superman:['Spatele de jos, fără nimic','Adaugi doar repetări'],
  bw_prosop_curl:['Oriunde, fără greutăți','Tu alegi cât de greu e, deci progresul se vede mai greu'],
  bw_row_supinat:['Bicepsul și spatele, fără greutăți','Cere forță; bicepsul lucrează mai puțin decât la flexii'],
  db_incline_curl:['Bicepsul e întins cât lucrează, deci crește mai mult','Ridici mai puțin; nu e bun dacă te doare umărul în față','biceps'],
  db_flexii_alternante:['Doar cu gantere, oriunde, ușor de învățat','Bicepsul lucrează mai puțin întins decât pe bancă înclinată'],
  gym_preacher_curl:['Bicepsul e întins cât lucrează, mai ales partea de jos','Doar la sală, la banca ei','biceps'],
  db_hammer:['Lucrează și antebrațul','Bicepsul lucrează mai puțin'],
  cable_biceps:['Mușchiul lucrează pe toată mișcarea','Îți trebuie un aparat cu cablu'],
  gym_cable_crunch:['Abdomenul cu greutate, ușor de reglat','Îți trebuie un aparat cu cablu'],
  db_abdomene:['Abdomenul cu greutate, doar cu o ganteră','Gâtul poate obosi'],
  bw_hanging_leg_raise:['Abdomenul de jos, foarte greu','Cere priză și forță la bară'],
  bw_plank:['Oriunde; abdomenul ține corpul drept','Adaugi doar secunde'],
  bw_dead_bug:['Blând cu spatele; înveți controlul','Ușor: adaugi doar repetări'],
  bw_ridicari_picioare:['Abdomenul de jos, fără nimic','Spatele de jos se poate ridica de pe podea'],
  db_suitcase_carry:['Lateralele abdomenului și priza','Îți trebuie loc să mergi'],
  db_impins_podea:['Pieptul, fără bancă; blând cu umerii','Podeaua oprește mișcarea mai devreme decât banca'],
  db_ramat_scaun:['Spatele, cu un simplu scaun în loc de bancă','Lucrezi pe rând fiecare parte: durează mai mult'],
  db_ramat_aplecat:['Amândouă brațele odată: termini mai repede','Spatele de jos ține tot timpul poziția'],
  db_pullover_podea:['Spatele și pieptul, fără bancă','Podeaua oprește întinderea brațelor'],
  db_glute_bridge:['Fesierii, direct pe podea','Bazinul urcă mai puțin decât cu spatele pe bancă'],
  bara_rdl:['Spatele coapsei și fesierii, cu greutate mare','Cere spatele drept: începi cu bara goală'],
  bara_glute_bridge:['Fesierii, cu greutate mare, fără bancă','Îți trebuie ceva gros și moale sub bară'],
  bara_biceps:['Amândouă brațele odată','Bara goală poate fi deja grea la început'],
  kb_impins_podea:['Pieptul, cu un singur kettlebell','Lucrezi pe rând fiecare braț'],
  kb_impins_sus:['Umerii; trunchiul te ține drept','Cu un kettlebell greu, faci puține repetări'],
  kb_goblet:['Mânerul se ține ușor la piept','Brațele obosesc uneori înaintea picioarelor'],
  kb_rdl:['Spatele coapsei; mânerul e ușor de ținut','Cu un singur kettlebell devine ușor repede'],
  kb_swing:['Fesierii, plus pulsul ridicat, în puțin timp','Cere tehnică: întâi îndreptările românești'],
  kb_glute_bridge:['Fesierii, direct pe podea','Cu un kettlebell ușor, ții sus câteva secunde'],
  kb_fandari:['Picioarele și echilibrul, cu o singură greutate','Greu pentru genunchii care dor'],
  kb_ramat:['Spatele, cu un kettlebell și un scaun','Lucrezi pe rând fiecare parte'],
  kb_ramat_doua:['Amândouă brațele odată, cu un kettlebell','Spatele de jos ține tot timpul poziția'],
  kb_pullover:['Spatele și pieptul, fără bancă','Podeaua oprește întinderea brațelor'],
  kb_biceps:['Amândouă brațele odată','Greutatea kettlebellului nu se poate potrivi fin'],
  kb_triceps:['Tricepsul e întins cât lucrează; mânerul e ușor de ținut','Prea greu cu un kettlebell mare'],
  kb_calf:['Gambele, cu o singură greutate','Îți trebuie o treaptă sau o carte groasă'],
  kb_carry:['Lateralele abdomenului și priza','Îți trebuie loc să mergi'],
  el_impins:['Pieptul, oriunde; alegi cât de tare e banda','La început, când banda e lejeră, mușchiul lucrează mai puțin'],
  el_impins_sus:['Umerii, oriunde, fără greutăți','Sus e mult mai greu decât jos'],
  el_tras_sus:['Spatele lat, fără bară de tracțiuni','Îți trebuie o ușă solidă, care să țină banda'],
  el_ramat:['Mijlocul spatelui, stând jos, blând cu mijlocul','Banda se poate roade: o verifici din când în când'],
  el_squat:['Picioarele, cu ceva mai greu decât corpul','Jos, unde e greu, banda ajută puțin'],
  el_rdl:['Spatele coapsei și fesierii, blând cu spatele','Aplecat, banda trage mai puțin decât o greutate'],
  el_laterale:['Partea laterală a umărului, oriunde','O bandă prea tare te face să te legeni'],
  el_fata:['Spatele umărului; bun după ore la birou','Mișcare mică: crești încet'],
  el_biceps:['Bicepsul, oriunde, ușor de învățat','Jos, când banda e lejeră, lucrează puțin'],
  el_triceps:['Tricepsul, lucrat cu brațul ridicat','Banda trece pe la spate: poate deranja la început'],
  el_antirot:['Abdomenul învață să țină corpul drept','Îți trebuie o ușă solidă'],
  mini_pod:['Fesierii, și din spate, și din lateral','Devine ușor: apoi pui o bandă mai tare'],
  mini_lateral:['Partea laterală a fesierilor, care ține genunchii drepți','Nu ține locul genuflexiunilor'],
  mg_leg_curl:['Spatele coapsei, fără aparat','Cere puțin echilibru la început'],
  mg_abdomene:['Abdomenul e întins cât lucrează; blând cu spatele','Mingea se poate mișca la început'],
  mg_perete:['Ușoare și sigure: spatele are sprijin','Devin ușoare repede'],
  mg_extensii:['Spatele de jos, cu mișcare mai mare decât pe podea','Mingea alunecă dacă tălpile n-au sprijin'],
  mg_rostogolire:['Abdomenul ține corpul drept; mai ușor decât cu roata','Mijlocul cade dacă mergi prea departe'],
  md_squat:['Picioarele; mingea te ajută să stai drept','Mingea e ușoară pentru picioare: adaugi repetări'],
  md_impins_sus:['Umerii, cu amândouă mâinile pe o greutate','Mingea are o singură greutate: adaugi repetări'],
  md_fandari:['Picioarele și echilibrul, un picior pe rând','Greu pentru genunchii care dor'],
  md_rotiri:['Lateralele abdomenului, prin rotație','Nu e bun când te doare spatele de jos'],
  ch_ramat:['Tot spatele; faci un pas și e mai ușor sau mai greu','Prinderea trebuie să țină greutatea ta'],
  ch_flotari:['Pieptul și abdomenul; alegi cât de greu e','Chingile tremură: cere control'],
  ch_squat:['Cobori în siguranță, cu sprijin la mâini','Devin ușoare repede'],
  ch_leg_curl:['Spatele coapsei, foarte bine, fără aparat','Greu la început: bazinul vrea să cadă'],
  ch_biceps:['Bicepsul, cu greutatea corpului','Mai greu de reglat decât cu gantere'],
  ch_fata:['Spatele umărului și mijlocul spatelui','Cere control: începi aproape drept'],
  pr_dips:['Triceps, piept și umeri dintr-o singură mișcare','Greu; te poate durea umărul dacă mergi prea jos'],
  pr_genunchi:['Abdomenul de jos, fără să atârni de o bară','Brațele trebuie să țină tot corpul'],
  pr_ramat:['Tot spatele, cu greutatea corpului','Barele trebuie să fie stabile când tragi'],
  ro_genunchi:['Foarte bun pentru abdomen, într-un timp scurt','Greu; te poate durea spatele de jos dacă mijlocul cade'],
  ro_perete:['Roata, în siguranță: peretele te oprește','Mișcare scurtă; te îndepărtezi pe rând de perete']
};
// v230: NUMELE PE ROMÂNEȘTE, doar la afișare (numele din bibliotecă rămâne cheia din jurnal, NU se schimbă). [ce vede omul, numele
// englezesc, mic, dedesubt: prima dată și mereu în fișă]. Aici stau și numele din rutine, care n-au intrare în bibliotecă.
var EX_NUME={
  gym_bench_bara:['Împins cu bara la bancă','bench press'],gym_chest_press:['Împins în față la aparat','chest press'],
  bara_ohp:['Împins cu bara deasupra capului','overhead press'],gym_shoulder_press:['Împins deasupra capului la aparat','shoulder press'],
  bw_pike_pushup:['Flotări cu șoldurile sus','pike push-up'],bw_pike_genunchi:['Flotări cu șoldurile sus, pe genunchi','pike push-up'],
  gym_pec_deck:['Fluturări la aparat','pec deck'],db_skull_crusher:['Extensii triceps din culcat','skull crusher'],
  cable_pushdown:['Extensii triceps la cablu','pushdown'],bw_flotari_inguste:['Flotări cu palmele apropiate','diamond push-up'],
  bw_dips_banca:['Flotări inverse pe scaun','bench dips'],db_goblet:['Genuflexiuni cu ganteră','goblet squat'],
  gym_squat_bara:['Genuflexiuni cu bara','back squat'],gym_leg_press:['Presă pentru picioare','leg press'],
  db_sumo:['Genuflexiuni sumo','sumo squat'],bw_squat:['Genuflexiuni','bodyweight squat'],
  bw_bulgarian:['Genuflexiuni bulgărești','bulgarian split squat'],bara_deadlift:['Îndreptări cu bara','deadlift'],
  gym_leg_curl:['Flexii de picioare la aparat','seated leg curl'],bw_glute_bridge:['Podul','glute bridge'],
  bw_single_bridge:['Podul pe un picior','single-leg glute bridge'],bw_sliding_leg_curl:['Flexii de picioare cu prosop','sliding leg curl'],
  bara_hip_thrust:['Ridicări de bazin cu bara','hip thrust'],db_hip_thrust:['Ridicări de bazin cu ganteră','hip thrust'],
  bw_hip_thrust_un_picior:['Ridicări de bazin pe un picior','single-leg hip thrust'],bw_hip_thrust:['Ridicări de bazin pe bancă','hip thrust'],
  db_step_back:['Fandări în spate','step-back lunges'],bara_bent_over_row:['Ramat aplecat cu bara','bent-over row'],
  gym_lat_pulldown:['Tracțiuni la helcometru','lat pulldown'],gym_seated_row:['Ramat la cablu, așezat','seated row'],
  db_pullover:['Gantera peste cap, din culcat','pullover'],gym_reverse_pec_deck:['Fluturări inverse la aparat','reverse pec deck'],
  db_reverse_fly:['Fluturări inverse cu gantere','reverse fly'],db_reverse_fly_banca:['Fluturări inverse pe bancă','reverse fly'],
  cable_face_pull:['Tras spre față la cablu','face pull'],bw_yt_raises:['Brațele în Y și T, pe burtă','Y-T raises'],
  bw_row_supinat:['Ramat sub masă, palmele spre tine','underhand row'],gym_preacher_curl:['Flexii biceps pe pernă','preacher curl'],
  db_hammer:['Flexii ciocan','hammer curl'],gym_cable_crunch:['Abdomene la cablu','cable crunch'],
  bw_dead_bug:['Braț și picior opus','dead bug'],db_suitcase_carry:['Mers cu o ganteră în mână','suitcase carry'],
  db_ramat_scaun:['Ramat cu ganteră, la scaun','one-arm row'],db_ramat_aplecat:['Ramat aplecat cu gantere','bent-over row'],db_pullover_podea:['Gantera peste cap, pe podea','pullover'],
  db_glute_bridge:['Podul cu ganteră','glute bridge'],bara_glute_bridge:['Podul cu bara','glute bridge'],
  kb_impins_podea:['Împins kettlebell pe podea','floor press'],kb_impins_sus:['Împins în sus cu kettlebell','overhead press'],
  kb_goblet:['Genuflexiuni cu kettlebell','goblet squat'],kb_rdl:['Îndreptări cu kettlebell','romanian deadlift'],
  kb_swing:['Balans cu kettlebell','kettlebell swing'],kb_glute_bridge:['Podul cu kettlebell','glute bridge'],
  kb_fandari:['Fandări cu kettlebell','reverse lunge'],kb_ramat:['Ramat kettlebell, la scaun','one-arm row'],
  kb_ramat_doua:['Ramat aplecat cu kettlebell','bent-over row'],kb_pullover:['Kettlebell peste cap','pullover'],
  kb_triceps:['Extensii triceps kettlebell','overhead extension'],kb_calf:['Pe vârfuri cu kettlebell','calf raise'],
  kb_carry:['Mers cu kettlebell','suitcase carry'],
  el_impins:['Împins cu banda','band chest press'],
  el_impins_sus:['Împins în sus cu banda','band overhead press'],
  el_tras_sus:['Tras de sus cu banda','band lat pulldown'],
  el_ramat:['Ramat cu banda','seated band row'],
  el_squat:['Genuflexiuni cu banda','band squat'],
  el_rdl:['Îndreptări cu banda','band romanian deadlift'],
  el_laterale:['Ridicări laterale cu banda','band lateral raise'],
  el_fata:['Banda trasă în lateral','band pull-apart'],
  el_biceps:['Flexii biceps cu banda','band biceps curl'],
  el_triceps:['Extensii triceps cu banda','band overhead extension'],
  el_antirot:['Împins cu banda din lateral','pallof press'],
  mini_pod:['Podul cu banda scurtă','banded glute bridge'],
  mini_lateral:['Pași laterali cu banda','lateral band walk'],
  mg_leg_curl:['Flexii de picioare pe minge','stability ball leg curl'],
  mg_abdomene:['Abdomene pe minge','stability ball crunch'],
  mg_perete:['Genuflexiuni cu mingea','wall ball squat'],
  mg_extensii:['Extensii de spate pe minge','stability ball back extension'],
  mg_rostogolire:['Rostogolirea mingii','stability ball rollout'],
  md_squat:['Genuflexiuni, minge la piept','medicine ball squat'],
  md_impins_sus:['Împins în sus cu mingea','medicine ball overhead press'],
  md_fandari:['Fandări, minge la piept','medicine ball lunge'],
  md_rotiri:['Rotiri cu mingea, șezând','russian twist'],
  ch_ramat:['Ramat la chingi','suspension row'],
  ch_flotari:['Flotări la chingi','suspension push-up'],
  ch_squat:['Genuflexiuni la chingi','suspension squat'],
  ch_leg_curl:['Flexii de picioare la chingi','suspension leg curl'],
  ch_biceps:['Flexii biceps la chingi','suspension biceps curl'],
  ch_fata:['Brațele în Y la chingi','suspension Y raise'],
  pr_dips:['Flotări la paralele','dips'],
  pr_genunchi:['Ridicări de genunchi, paralele','knee raise'],
  pr_ramat:['Ramat sub paralele','inverted row'],
  ro_genunchi:['Roata pentru abdomen','ab wheel rollout'],
  ro_perete:['Roata până la perete','ab wheel to wall']
};
var NUME_ALT={
  'Pike push-up':['Flotări cu șoldurile sus','pike push-up'],
  'Plank + Dead bug':['Plank + braț și picior opus','plank + dead bug'],
  'Scapular push-ups':['Flotări doar din omoplați','scapular push-ups'],'Dead hang':['Atârnat la bară','dead hang'],'Dead hang (ușă/bară)':['Atârnat la bară','dead hang'],
  'Hip hinge (fără greutate)':['Aplecări din șold','hip hinge'],'Hip hinge cu gantere':['Aplecări din șold cu gantere','hip hinge'],
  'Dead bug':['Braț și picior opus','dead bug'],'Foam rolling':['Masaj cu rola de spumă','foam rolling'],
  'Reverse fly':['Fluturări inverse','reverse fly'],'Reverse fly ușor':['Fluturări inverse, ușor','reverse fly'],
  'Stretching full body':['Întinderi pentru tot corpul','stretching'],'Mobilitate full body':['Mobilitate pentru tot corpul',''],
  'Kegel rapid (quick flicks)':['Kegel rapid','quick flicks'],
  // titlurile din ghidul vechi
  'Goblet Squat':['Genuflexiuni cu ganteră','goblet squat'],'Sumo Squat cu ganteră':['Genuflexiuni sumo','sumo squat'],
  'Bent-over Row cu bara':['Ramat aplecat cu bara','bent-over row'],'Pullover cu ganteră':['Gantera peste cap, din culcat','pullover'],
  'Hip Thrust cu bara':['Ridicări de bazin cu bara','hip thrust'],'Deadlift cu bara':['Îndreptări cu bara','deadlift']
};
// Ce înseamnă numele care au rămas așa cum le știe lumea
var EX_RO={bw_plank:'stai sprijinit pe antebrațe, drept',bw_superman:'ridici brațele și picioarele, pe burtă'};
// Greutatea cu care pornește un începător (kg pe o ganteră, bărbat adult; Analytics.firstWeight o potrivește după om și după ce
// gantere are). Mică intenționat: cu ea ies ușor repetările, iar „Cum a fost setul?” o urcă de la un set la altul.
var START_KG={
  db_impins_inclinat:7,db_impins_orizontal:8,db_impins_deasupra:5,db_impins_picioare:5,db_ridicari_laterale:3,
  db_fluturari:4,db_fluturari_plat:4,db_extensii_triceps:6,db_skull_crusher:4,db_goblet:10,db_sumo:12,db_rdl:10,
  db_hip_thrust:14,db_step_back:5,db_calf:10,db_ramat_sprijinit:8,db_ramat_un_brat:10,db_pullover:8,
  db_reverse_fly:3,db_reverse_fly_banca:3,db_incline_curl:5,db_flexii_alternante:6,db_hammer:6,db_abdomene:4,
  db_suitcase_carry:12,
  db_impins_podea:8,db_ramat_scaun:10,db_ramat_aplecat:8,db_pullover_podea:7,db_glute_bridge:14,
  // la kettlebell: greutatea întreagă (ținută cu o mână la împins și ramat, cu două la rest)
  kb_impins_podea:8,kb_impins_sus:7,kb_goblet:12,kb_rdl:16,kb_swing:12,kb_glute_bridge:16,kb_fandari:8,kb_ramat:12,kb_ramat_doua:16,kb_pullover:8,
  kb_biceps:10,kb_triceps:8,kb_calf:16,kb_carry:14
};
// v228: ce mai cere din casă un exercițiu „fără echipament” (scaun = canapea sau scaun solid; textele: CASA_TXT din index.html)
var HOME_PROP={
  bw_flotari_banca:['scaun'],bw_flotari_declinate:['scaun'],bw_dips_banca:['scaun'],bw_squat_scaun:['scaun'],bw_bulgarian:['scaun'],
  bw_hip_thrust:['scaun'],bw_hip_thrust_un_picior:['scaun'],bw_row_masa:['masa'],bw_row_masa_genunchi:['masa'],bw_row_supinat:['masa'],
  el_tras_sus:['usa'],el_antirot:['usa'],ch_ramat:['usa'],ch_flotari:['usa'],ch_squat:['usa'],ch_leg_curl:['usa'],
  ch_biceps:['usa'],ch_fata:['usa'],
  bw_prosop_row:['usa','prosop'],db_ramat_scaun:['scaun'],kb_ramat:['scaun'],bw_prosop_curl:['prosop'],bw_sliding_leg_curl:['prosop']
};
EXERCISE_DB.forEach(function(x){if(HOME_PROP[x.id])x.casa=HOME_PROP[x.id];});
EXERCISE_DB.forEach(function(x){if(EX_RO[x.id])x.ro=EX_RO[x.id];if(EX_NUME[x.id]){x.nume=EX_NUME[x.id][0];x.en=EX_NUME[x.id][1];}if(START_KG[x.id])x.startKg=START_KG[x.id];var w=EX_WHY[x.id];if(w){x.plus=w[0];x.minus=w[1];if(w[2])x.best=w[2];}});

/* ───────────────────────────────────────────────────────────────
   PROFILE ECHIPAMENT
   ─────────────────────────────────────────────────────────────── */
var EQUIPMENT_PROFILES={
  bodyweight:{label:'Doar corpul (acasă, fără echipament)',available:[]},
  // `profile.home` (v228) = ce are omul acasă, bifat bucată cu bucată; atunci lista asta nu mai contează (availOf)
  home_min:{label:'Acasă: gantere + bancă',available:['gantere','banca']},
  gym:{label:'Sală completă',available:['gantere','banca','bara','tractiuni','cablu','aparate']}
};

/* ───────────────────────────────────────────────────────────────
   TEMPLATE-URI SPLIT — sloturi per zi
   Slot: {pattern, star (vrea compound ⭐), sets, target}
   'auto' la sets/target = decis de nivel/vârstă
   ─────────────────────────────────────────────────────────────── */
var SPLIT_4DAY={
  days:[
    {key:'luni',label:'Piept / Umeri / Triceps',icon:'🏋️',type:'push',slots:[
      {pattern:'push_h',star:true,sets:4,target:'6–10'},
      {pattern:'push_v',star:true,sets:3,target:'8–12'},
      {pattern:'izo_umeri',star:false,sets:3,target:'12–15'},
      {pattern:'izo_piept',star:false,sets:3,target:'10–15',optional:true},
      {pattern:'triceps',star:false,sets:3,target:'10–15'}]},
    {key:'marti',label:'Picioare',icon:'🦵',type:'lower',slots:[
      {pattern:'squat',star:true,sets:4,target:'8–12'},
      // v175: al doilea loc de coapsă nu mai repetă genuflexiunea: cere spatele coapsei cu genunchiul îndoit (leg curl);
      // cine nu are un asemenea exercițiu (sau e începător, cu 4 exerciții pe zi) rămâne fără locul ăsta, nu cu altă genuflexiune
      {pattern:'hinge',sub:'knee',only:true,leg2:true,star:false,sets:3,target:'10–15',optional:true},
      {pattern:'hinge',star:true,sets:4,target:'8–12'},
      {pattern:'lunge',star:false,sets:3,target:'8/picior'},
      {pattern:'gambe',star:false,sets:3,target:'15–20'}]},
    {key:'miercuri',label:'Recovery — Pași + Core',icon:'🚶',type:'recovery',slots:[]},
    {key:'joi',label:'Spate / Biceps',icon:'💪',type:'pull',slots:[
      {pattern:'pull',sub:'v',star:true,sets:4,target:'8–12'},
      {pattern:'pull',sub:'h',star:false,sets:3,target:'10–15'},
      {pattern:'spate_post',star:false,sets:3,target:'12–15'},
      {pattern:'biceps',star:false,sets:3,target:'10–15'}]},
    {key:'vineri',label:'Full Body',icon:'⚡',type:'full',slots:[
      {pattern:'glute',star:true,sets:4,target:'8–12'},
      {pattern:'push_h',star:true,sets:3,target:'8–12'},
      {pattern:'pull',sub:'h',star:false,sets:3,target:'10–15'},
      {pattern:'core',star:false,sets:3,target:'12–20'}]},
    {key:'sambata',label:'Recovery + Mobilitate',icon:'🧘',type:'recovery',slots:[]}
  ],
  // maparea celor 7 zile calendaristice pe zilele template-ului
  schedule:['luni','marti','miercuri','joi','vineri','sambata','sambata']
};

var SPLIT_3DAY={
  days:[
    {key:'luni',label:'Full Body A',icon:'🏋️',type:'full',slots:[
      {pattern:'squat',star:true,sets:4,target:'8–12'},
      {pattern:'push_h',star:true,sets:3,target:'6–10'},
      {pattern:'pull',sub:'v',star:false,sets:3,target:'10–15'},
      {pattern:'core',star:false,sets:3,target:'12–20'}]},
    {key:'marti',label:'Recovery — Pași + Core',icon:'🚶',type:'recovery',slots:[]},
    {key:'miercuri',label:'Full Body B',icon:'⚡',type:'full',slots:[
      {pattern:'hinge',star:true,sets:4,target:'8–12'},
      {pattern:'push_v',star:true,sets:3,target:'8–12'},
      {pattern:'pull',sub:'h',star:false,sets:3,target:'10–15'},
      {pattern:'gambe',star:false,sets:3,target:'15–20'},
      {pattern:'triceps',star:false,sets:3,target:'10–15',optional:true}]},
    {key:'joi',label:'Recovery — Pași + Core',icon:'🚶',type:'recovery',slots:[]},
    {key:'vineri',label:'Full Body C',icon:'💪',type:'full',slots:[
      {pattern:'glute',star:true,sets:4,target:'8–12'},
      {pattern:'lunge',star:false,sets:3,target:'8/picior'},
      {pattern:'spate_post',star:false,sets:3,target:'12–15'},
      {pattern:'biceps',star:false,sets:3,target:'10–15'}]},
    {key:'sambata',label:'Recovery + Mobilitate',icon:'🧘',type:'recovery',slots:[]}
  ],
  schedule:['luni','marti','miercuri','joi','vineri','sambata','sambata']
};


/* 2 ZILE — două full body complete. Volum sub banda 10-20 (Pelland 2025):
   e menținere + progres lent, dar net mai bine decât zero. Onest în UI. */
var SPLIT_2DAY={
  days:[
    {key:'luni',label:'Full Body A',icon:'🏋️',type:'full',slots:[
      {pattern:'squat',star:true,sets:4,target:'8–12'},
      {pattern:'push_h',star:true,sets:4,target:'6–10'},
      {pattern:'pull',sub:'v',star:false,sets:4,target:'8–12'},
      {pattern:'core',star:false,sets:3,target:'12–20'},
      {pattern:'triceps',star:false,sets:3,target:'10–15',optional:true}]},
    {key:'marti',label:'Recovery — Pași + Core',icon:'🚶',type:'recovery',slots:[]},
    {key:'joi',label:'Full Body B',icon:'⚡',type:'full',slots:[
      {pattern:'hinge',star:true,sets:4,target:'8–12'},
      {pattern:'push_v',star:true,sets:3,target:'8–12'},
      {pattern:'pull',sub:'h',star:false,sets:3,target:'10–15'},
      {pattern:'gambe',star:false,sets:3,target:'15–20'},
      {pattern:'biceps',star:false,sets:3,target:'10–15',optional:true}]},
    {key:'sambata',label:'Recovery + Mobilitate',icon:'🧘',type:'recovery',slots:[]}
  ],
  schedule:['luni','marti','marti','joi','sambata','sambata','sambata']
};

/* 5 ZILE — Push / Pull / Picioare / Upper / Lower.
   v175: ordinea zilelor e împins, tras, picioare, sus, jos (înainte: împins, picioare, tras, sus, jos), ca spatele
   să nu fie lucrat miercuri și joi la rând: între două zile pe aceiași mușchi rămân cel puțin 48 de ore. */
var SPLIT_5DAY={
  days:[
    {key:'luni',label:'Piept / Umeri / Triceps',icon:'🏋️',type:'push',slots:[
      {pattern:'push_h',star:true,sets:4,target:'6–10'},
      {pattern:'push_v',star:true,sets:3,target:'8–12'},
      {pattern:'izo_umeri',star:false,sets:3,target:'12–15'},
      {pattern:'izo_piept',star:false,sets:3,target:'10–15',optional:true},
      {pattern:'triceps',star:false,sets:3,target:'10–15'}]},
    {key:'marti',label:'Spate / Biceps',icon:'💪',type:'pull',slots:[
      {pattern:'pull',sub:'v',star:true,sets:4,target:'8–12'},
      {pattern:'pull',sub:'h',star:false,sets:3,target:'10–15'},
      {pattern:'spate_post',star:false,sets:3,target:'12–15'},
      {pattern:'biceps',star:false,sets:3,target:'10–15'}]},
    {key:'miercuri',label:'Picioare',icon:'🦵',type:'lower',slots:[
      {pattern:'squat',star:true,sets:4,target:'8–12'},
      {pattern:'hinge',star:true,sets:4,target:'8–12'},
      {pattern:'lunge',star:false,sets:3,target:'8/picior'},
      {pattern:'gambe',star:false,sets:3,target:'15–20'}]},
    {key:'joi',label:'Upper — Piept & Spate',icon:'⚡',type:'push',slots:[
      {pattern:'push_h',star:true,sets:3,target:'8–12'},
      {pattern:'pull',sub:'h',star:true,sets:3,target:'8–12'},
      {pattern:'izo_umeri',star:false,sets:3,target:'12–15'},
      {pattern:'triceps',star:false,sets:3,target:'10–15',optional:true},
      {pattern:'biceps',star:false,sets:3,target:'10–15',optional:true}]},
    {key:'vineri',label:'Picioare & Fesieri',icon:'🦵',type:'lower',slots:[
      {pattern:'glute',star:true,sets:4,target:'8–12'},
      {pattern:'squat',star:false,sets:3,target:'10–12'},
      {pattern:'gambe',star:false,sets:3,target:'15–20'},
      {pattern:'core',star:false,sets:3,target:'12–20'}]},
    {key:'sambata',label:'Recovery + Mobilitate',icon:'🧘',type:'recovery',slots:[]}
  ],
  schedule:['luni','marti','miercuri','joi','vineri','sambata','sambata']
};

/* 6 ZILE — Push/Pull/Picioare ×2. Pentru cine chiar are timp și recuperare;
   volumul rămâne în banda 10-20, nu peste. */
var SPLIT_6DAY={
  days:[
    {key:'luni',label:'Push A — Piept / Umeri',icon:'🏋️',type:'push',slots:[
      {pattern:'push_h',star:true,sets:4,target:'6–10'},
      {pattern:'push_v',star:true,sets:3,target:'8–12'},
      {pattern:'izo_umeri',star:false,sets:3,target:'12–15'},
      {pattern:'triceps',star:false,sets:3,target:'10–15'}]},
    {key:'marti',label:'Pull A — Spate / Biceps',icon:'💪',type:'pull',slots:[
      {pattern:'pull',sub:'v',star:true,sets:4,target:'8–12'},
      {pattern:'pull',sub:'h',star:false,sets:3,target:'10–15'},
      {pattern:'spate_post',star:false,sets:3,target:'12–15'},
      {pattern:'biceps',star:false,sets:3,target:'10–15'}]},
    {key:'miercuri',label:'Picioare A',icon:'🦵',type:'lower',slots:[
      {pattern:'squat',star:true,sets:4,target:'8–12'},
      {pattern:'hinge',star:true,sets:3,target:'8–12'},
      {pattern:'lunge',star:false,sets:3,target:'8/picior'},
      {pattern:'gambe',star:false,sets:3,target:'15–20'}]},
    {key:'joi',label:'Push B — Piept / Triceps',icon:'⚡',type:'push',slots:[
      {pattern:'push_h',star:true,sets:3,target:'8–12'},
      {pattern:'izo_piept',star:false,sets:3,target:'10–15'},
      {pattern:'izo_umeri',star:false,sets:3,target:'12–15'},
      {pattern:'triceps',star:false,sets:3,target:'10–15'}]},
    {key:'vineri',label:'Pull B — Spate / Posterior',icon:'💪',type:'pull',slots:[
      {pattern:'pull',sub:'h',star:true,sets:3,target:'8–12'},
      {pattern:'spate_post',star:false,sets:3,target:'12–15'},
      {pattern:'biceps',star:false,sets:3,target:'10–15'},
      {pattern:'core',star:false,sets:3,target:'12–20'}]},
    {key:'sambata',label:'Picioare B — Fesieri',icon:'🦵',type:'lower',slots:[
      {pattern:'glute',star:true,sets:4,target:'8–12'},
      {pattern:'squat',star:false,sets:3,target:'10–12'},
      {pattern:'gambe',star:false,sets:3,target:'15–20'},
      {pattern:'core',star:false,sets:3,target:'12–20'}]},
    {key:'duminica',label:'Recovery + Mobilitate',icon:'🧘',type:'recovery',slots:[]}
  ],
  schedule:['luni','marti','miercuri','joi','vineri','sambata','duminica']
};

/* ───────────────────────────────────────────────────────────────
   ACCENT (preferință, nu sex): 'echilibrat' = template-urile ca atare;
   'glute' = mai mult volum picioare-fesieri, în limitele 10-20 seturi/mușchi
   (Pelland 2025). Hip thrust ≈ squat pentru fesieri (Plotkin 2023).
   Template-urile NU se mută — clonăm înainte de modificare.
   ─────────────────────────────────────────────────────────────── */
function buildSplit(profile){
  var SPLITS={2:SPLIT_2DAY,3:SPLIT_3DAY,4:SPLIT_4DAY,5:SPLIT_5DAY,6:SPLIT_6DAY};
  var base=SPLITS[profile.days]||SPLIT_3DAY;
  var split={days:base.days.map(function(day){
    return {key:day.key,label:day.label,icon:day.icon,type:day.type,
      slots:day.slots.map(function(s){
        return {pattern:s.pattern,star:s.star,sets:s.sets,target:s.target,optional:!!s.optional,sub:s.sub||null,only:!!s.only,leg2:!!s.leg2,was:null};
      })};
  }),schedule:base.schedule.slice()};
  if(profile.emphasis==='glute'){
    split.days.forEach(function(day){
      if(day.key==='marti'&&profile.days===4){
        // Ziua de picioare: al 2-lea loc de coapsă → hip thrust; la începători se taie lunge-ul, nu glute-ul
        day.label='Picioare & Fesieri';
        day.slots.forEach(function(s){
          if(s.leg2){s.pattern='glute';s.sub=null;s.only=false;s.target='10–15';s.optional=false;}
          else if(s.pattern==='lunge')s.optional=true;
        });
      }
      if(day.key==='luni'&&profile.days===3){
        // Full Body A: core → glute (core rămâne în recovery + rutina de dimineață)
        day.slots.forEach(function(s){
          if(s.pattern==='core'){s.pattern='glute';s.target='10–15';s.was='core';}
        });
      }
      if(day.key==='luni'&&profile.days===2){
        // Full Body A: core → glute (2 zile: fiecare slot contează)
        day.slots.forEach(function(s){
          if(s.pattern==='core'){s.pattern='glute';s.target='10–15';s.was='core';}
        });
      }
      if((profile.days===5&&day.key==='vineri')||(profile.days===6&&day.key==='sambata')){
        // Ziua de picioare secundară: squat-ul non-⭐ → fandare (fesieri), nu încă un hip thrust după ⭐
        day.label='Picioare & Fesieri';
        day.slots.forEach(function(s){
          if(s.pattern==='squat'&&!s.star){s.pattern='lunge';s.target='10/picior';}
        });
      }
    });
  }
  return split;
}

/* ───────────────────────────────────────────────────────────────
   RUTINE DIMINEAȚĂ — pe tipul zilei (pattern learning, universal)
   ─────────────────────────────────────────────────────────────── */
var MORNING_TEMPLATES={
  push:{label:'Pattern Push',sub:'umeri + piept (pattern, nu la eșec)',duration:'~10 min',list:[
    {id:'morn_flotari_lente',name:'Flotări lente',target:'3×6–8 rep'},
    {id:'morn_pike_pushup',name:'Pike push-up',target:'2×6 rep'},
    {id:'morn_mob_umeri',name:'Mobilitate umeri',target:'5 min'},
    {id:'morn_kegel',name:'Kegel (contracții)',target:'3×10–15'}]},
  lower:{label:'Pattern Lower',sub:'șolduri + core',duration:'~10 min',list:[
    {id:'morn_fandari',name:'Fandări în loc',target:'3×8/picior'},
    {id:'morn_glute_bridge',name:'Glute bridge',target:'3×10 rep'},
    {id:'morn_plank',name:'Plank',target:'2×45 sec'},
    {id:'morn_kegel',name:'Kegel (contracții)',target:'3×10–15'}]},
  pull:{label:'Pattern Pull',sub:'spate + omoplați',duration:'~10 min',list:[
    {id:'morn_superman',name:'Superman',target:'3×10 rep'},
    {id:'morn_scapular',name:'Scapular push-ups',target:'2×10 rep'},
    {id:'morn_mob_toracic',name:'Mobilitate toracică',target:'3 min'},
    {id:'morn_kegel',name:'Kegel (contracții)',target:'3×10–15'}]},
  full:{label:'Pattern Full Body',sub:'hip hinge + core',duration:'~10 min',list:[
    {id:'morn_hip_hinge',name:'Hip hinge (fără greutate)',target:'3×10 rep'},
    {id:'morn_flotari_inguste',name:'Flotări înguste',target:'2×8 rep'},
    {id:'morn_plank_lateral',name:'Plank lateral',target:'2×30/parte'},
    {id:'morn_kegel',name:'Kegel (contracții)',target:'3×10–15'}]},
  recovery:{label:'Recovery + Mobilitate',sub:'decompresie',duration:'~15 min',list:[
    {id:'morn_stretch_full',name:'Stretching full body',target:'10 min'},
    {id:'morn_mob_articulatii',name:'Mobilitate umeri/șolduri',target:'5 min'},
    {id:'morn_kegel',name:'Kegel (contracții)',target:'3×10–15'}]}
};

/* ───────────────────────────────────────────────────────────────
   DIMINEAȚĂ PE NIVEL — începătorii primesc direct varianta regresată
   (pattern-ul e identic; nu-i punem să descopere singuri că trebuie
   să coboare o treaptă). Id-urile rămân aceleași → ghidurile merg.
   ─────────────────────────────────────────────────────────────── */
var MORNING_EASY_SWAP={
  morn_flotari_lente:{name:'Flotări pe genunchi (lente)',target:'3×8–10'},
  morn_pike_pushup:{name:'Pike push-up pe genunchi',target:'2×6–8'},
  morn_flotari_inguste:{name:'Flotări înguste pe genunchi',target:'2×8 rep'},
  morn_plank:{name:'Plank (pe genunchi la nevoie)',target:'2×30 sec'},
  morn_plank_lateral:{name:'Plank lateral pe genunchi',target:'2×20 sec/parte'}
};
// v176: de la 60 de ani, un minut de echilibru în fiecare dimineață. Exercițiile de echilibru scad căderile cu ~24 %
// (cu forța împreună ~34 %), iar forța singură nu are dovezi destule (Sherrington 2019, Cochrane). Stă în rutina de
// dimineață, nu în antrenament: nu lungește nimic din ce se face cu greutăți.
var BALANCE_AGE=60;
var MORNING_BALANCE={id:'morn_echilibru',name:'Stat într-un picior',target:'30 sec/picior'};
function morningFor(type,profile){
  var t=MORNING_TEMPLATES[type]||MORNING_TEMPLATES.full,list=t.list;
  if(profile.experience==='incepator')list=list.map(function(it){
    var sw=MORNING_EASY_SWAP[it.id];
    return sw?{id:it.id,name:sw.name,target:sw.target}:it;
  });
  if(+profile.age>=BALANCE_AGE)list=list.concat([{id:MORNING_BALANCE.id,name:MORNING_BALANCE.name,target:MORNING_BALANCE.target}]);
  if(list===t.list)return t;
  return {label:t.label,sub:t.sub,duration:t.duration,list:list};
}

/* ───────────────────────────────────────────────────────────────
   SELECȚIE EXERCIȚII
   ─────────────────────────────────────────────────────────────── */
// CE AI ÎN CASĂ: greutățile și sprijinul pe care le poate bifa omul (`profile.home`). Fără `home` (programele făcute înainte)
// rămâne regula veche: „Gantere și bancă”, plus bara. La sală lista nu contează.
var HOME_KIT=['gantere','banca','kettlebell','bara','tractiuni','elastic','mini','chingi','paralele','cablu','minge','medicinala','roata','vesta'];
// La astea se notează doar repetările: corpul, o bandă sau o minge n-au kilograme de ales
var NO_KG=['tractiuni','elastic','mini','chingi','paralele','minge','medicinala','roata'];
function noKg(ex){return ex.equipment.every(function(k){return NO_KG.indexOf(k)>=0;});}
// Exercițiile cu bandă: pe rândul din jurnal se scrie și care bandă a fost
function isBand(ex){return !!ex&&(ex.equipment.indexOf('elastic')>=0||ex.equipment.indexOf('mini')>=0);}
function homeOf(profile){
  if(!profile||profile.equipment==='gym'||!Array.isArray(profile.home))return null;
  return HOME_KIT.filter(function(k){return profile.home.indexOf(k)>=0;});
}
// Tot ce are omul la îndemână, din profil; un singur loc, folosit și de aplicație (variantele din Plan, fișa exercițiului)
function availOf(profile){
  var h=homeOf(profile);if(h)return h;
  var p=EQUIPMENT_PROFILES[profile&&profile.equipment];if(!p)return ['gantere','banca','bara']; // programul standard
  var a=p.available.slice();
  if(profile.equipment==='home_min'&&profile.hasBara)a.push('bara');
  return a;
}
// `equipment` și `hasBara` potrivite cu lista bifată, pentru restul aplicației: ceva cu kilograme = „acasă cu greutăți”, altfel (și cu
// benzi, mingi sau chingi) se notează doar repetările, ca la „doar corpul”
function homeProfile(list){
  var h=HOME_KIT.filter(function(k){return (list||[]).indexOf(k)>=0;});
  return {home:h,equipment:h.some(function(k){return k==='gantere'||k==='kettlebell'||k==='bara'||k==='cablu';})?'home_min':'bodyweight',hasBara:h.indexOf('bara')>=0};
}
// Are gantere, dar n-are bancă? (atunci intră mișcările `noBench`)
function noBench(avail){return avail.indexOf('banca')<0&&avail.indexOf('gantere')>=0;}
// Doar bara, fără gantere și fără kettlebell (mișcările `onlyBar`)
function onlyBar(avail){return avail.indexOf('bara')>=0&&avail.indexOf('gantere')<0&&avail.indexOf('kettlebell')<0;}
// Cel mai ușor kettlebell al omului (`profile.kbMin`, kg) e mult peste cât ar cere exercițiul? Atunci nu se dă: un kettlebell
// de 24 kg e bun la îndreptări, nu la triceps. Pragul, față de greutatea de pornire a unui începător: de două ori la brațe, piept
// și spate, de trei ori la picioare; cu o unitate mai mult la cine a mai făcut.
function kbTooHeavy(ex,profile){
  if(!(profile.kbMin>0)||!ex.startKg||ex.equipment.indexOf('kettlebell')<0)return false;
  var w=ex.startKg*(profile.sex==='M'?1:(profile.sex==='F'?0.6:0.75))*(+profile.age>=60?0.75:1);
  var legs=/^(squat|hinge|glute|lunge|gambe)$/.test(ex.pattern);
  return profile.kbMin>w*((legs?3:2)+(profile.experience==='incepator'?0:1));
}
function poolFor(profile){
  var avail=availOf(profile),nb=noBench(avail);
  return EXERCISE_DB.filter(function(ex){
    // echipamentul exercițiului ⊆ echipamentul disponibil
    for(var i=0;i<ex.equipment.length;i++){
      if(avail.indexOf(ex.equipment[i])<0)return false;
    }
    if(ex.gymOnly&&profile.equipment!=='gym')return false;
    if(profile.experience==='incepator'&&ex.level>1)return false;
    if(profile.experience==='incepator'&&ex.risky)return false;
    // v222: de la 60 de ani, și cu experiență: fără cele două cu bara însemnate `risky`, fără squat cu bara și pike push-up
    // întreg (rămân goblet squat, presa, împinsul cu gantere, pike pe genunchi); din Plan le poate alege oricine
    if(+profile.age>=SENIOR_AGE&&(ex.risky||SENIOR_SKIP.indexOf(ex.id)>=0))return false;
    // v223: o bancă dreaptă, care nu se ridică: fără exercițiile pe banca înclinată sau aproape verticală
    // la fel când n-are bancă deloc: împinsul deasupra capului din picioare
    if(profile.flatBench||nb?needsIncline(ex):ex.flatOnly)return false;
    if(ex.noBench&&!nb)return false;
    if(ex.onlyBar&&!onlyBar(avail))return false;
    if(kbTooHeavy(ex,profile))return false;
    if((ex.easyOnly||ex.from60)&&!easyFirst(profile))return false;
    if(ex.from60&&!(+profile.age>=SENIOR_AGE))return false;
    return true;
  });
}
// Poate fi exercițiu de bază? Fără banca înclinată, ramatul cu un braț ține locul celui sprijinit (`flatStar`)
function starOk(ex,flat){return !!(ex.starEligible||(flat&&ex.flatStar));}
// Exercițiul cere o bancă care se ridică? (cum stă banca e scris în ghid)
function needsIncline(ex){var b=ex&&ex.ghid&&ex.ghid.banca;return !!b&&!/^plată/.test(b);}
// v222: EXERCIȚIUL PE MĂSURA TA. Fără greutăți nu poți pune mai puțin pe bară, deci o flotare clasică e prea grea pentru
// mulți începători chiar din prima zi. Cine începe primește varianta ușoară (`regressionOf`) oriunde ar fi primit-o pe cea
// întreagă; mai greu se trece dintr-o atingere, când îi iese (STEP_UP + Coach.variantStep).
var SENIOR_AGE=60,SENIOR_SKIP=['gym_squat_bara','bw_pike_pushup'];
function easyFirst(profile){return profile.experience==='incepator';}
function easierInstead(ex,candidates){
  if(!ex||ex.equipment.length)return ex;
  for(var i=0;i<candidates.length;i++)if(candidates[i].regressionOf===ex.id&&!candidates[i].equipment.length)return candidates[i];
  return ex;
}
// Trepte între exercițiile fără greutate: varianta mai grea a fiecăruia. Cea mai ușoară se citește invers (stepDown).
var STEP_UP={bw_flotari_banca:'bw_flotari',bw_flotari_genunchi:'bw_flotari',bw_flotari:'bw_flotari_declinate',bw_pike_genunchi:'bw_pike_pushup',
  bw_row_masa_genunchi:'bw_row_masa',bw_squat_scaun:'bw_squat',bw_glute_bridge:'bw_single_bridge',bw_hip_thrust:'bw_hip_thrust_un_picior',ro_perete:'ro_genunchi'};
function stepDown(id){return Object.keys(STEP_UP).filter(function(k){return STEP_UP[k]===id;});}

/* Pattern-uri înrudite — dacă pool-ul nu acoperă pattern-ul cerut
   (ex: biceps la bodyweight), umplem slotul cu un pattern vecin
   care lucrează aceleași grupe. Menține volumul zilei echilibrat. */
var FALLBACK_PATTERNS={
  biceps:['pull'],
  spate_post:['pull'],
  izo_umeri:['spate_post','push_v'],
  izo_piept:['push_h'],
  triceps:['push_h'],
  glute:['hinge'],
  hinge:['glute'],
  lunge:['squat'],
  pull:['spate_post'],
  gambe:['lunge'],
  squat:['lunge'],
  push_h:['push_v'],
  push_v:['push_h'],
  core:[]
};

// Regresie + progresie a aceleiași mișcări (ex. pike push-up și pike pe genunchi) = redundant în aceeași zi
function isRegressionConflict(ex,usedIds){
  if(ex.regressionOf&&usedIds.indexOf(ex.regressionOf)>=0)return true;
  for(var i=0;i<EXERCISE_DB.length;i++){
    var o=EXERCISE_DB[i];
    if(o.regressionOf===ex.id&&usedIds.indexOf(o.id)>=0)return true;
    // două variante ușoare ale aceluiași exercițiu (flotări cu mâinile pe bancă și pe genunchi) sunt tot aceeași mișcare
    if(ex.regressionOf&&o.regressionOf===ex.regressionOf&&o.id!==ex.id&&usedIds.indexOf(o.id)>=0)return true;
  }
  return false;
}

// Aceeași mișcare cu altă greutate în mână (goblet squat cu ganteră / cu kettlebell) e deja în săptămână?
function twinUsed(ex,usedIds){
  return usedIds.some(function(id){if(ex.twin===id)return true;for(var i=0;i<EXERCISE_DB.length;i++)if(EXERCISE_DB[i].id===id)return EXERCISE_DB[i].twin===ex.id||(!!ex.twin&&EXERCISE_DB[i].twin===ex.twin);return false;});
}
// usedIds = ce nu se mai poate alege (exercițiile din toată săptămâna); dayIds = exercițiile zilei (pentru perechile ușor / greu).
// sub = felul mișcării cerut de loc (v175: la tras „v” de sus / „h” spre tine; „knee” la spatele coapsei): se preferă exercițiile
// mari de felul acela; dacă omul n-are niciunul, rămâne ordinea obișnuită. only = locul cere DOAR felul acela (altfel rămâne gol).
function pickFromPattern(pool,pattern,starWanted,usedIds,dayIds,sub,only){
  dayIds=dayIds||usedIds;
  var candidates=pool.filter(function(ex){
    if(ex.pattern!==pattern)return false;
    if(usedIds.indexOf(ex.id)>=0)return false;
    if(isRegressionConflict(ex,dayIds)||twinUsed(ex,usedIds))return false;
    if(starWanted&&!starOk(ex,pool.flat))return false;
    return true;
  });
  if(!candidates.length&&starWanted){
    candidates=pool.filter(function(ex){
      return ex.pattern===pattern&&usedIds.indexOf(ex.id)<0&&!isRegressionConflict(ex,dayIds)&&!twinUsed(ex,usedIds);
    });
  }
  if(sub){
    // cine are greutăți nu primește, de dragul felului mișcării, un exercițiu fără greutate în locul unuia cu greutate
    var loaded=candidates.some(function(ex){return ex.equipment.length>0;});
    var pref=candidates.filter(function(ex){return ex.sub===sub&&(only||(ex.compound&&(ex.equipment.length>0||!loaded)));});
    if(pref.length)candidates=pref;else if(only)return null;
  }
  if(!candidates.length)return null;
  candidates.sort(function(a,b){return a.prio-b.prio;});
  return pool.easy?easierInstead(candidates[0],candidates):candidates[0];
}

// v175: NICIUN EXERCIȚIU DE DOUĂ ORI PE SĂPTĂMÂNĂ. Istoricul și ținta antrenorului sunt pe numele exercițiului: același
// exercițiu în două zile, cu ținte diferite, le amesteca. weekIds = tot ce e deja ales în săptămână (și în ziua asta).
// Un loc care s-ar putea umple doar repetând un exercițiu rămâne gol (ziua iese mai scurtă, nu dublată); locul schimbat
// de accentul pe fesieri revine atunci la ce era (`was`).
function pickExercise(pool,slot,usedIds,weekIds){
  var block=usedIds.concat(weekIds||[]);
  var ex=pickFromPattern(pool,slot.pattern,slot.star,block,usedIds,slot.sub,slot.only);
  if(ex||slot.only)return ex;
  var fallbacks=FALLBACK_PATTERNS[slot.pattern]||[];
  for(var i=0;i<fallbacks.length;i++){
    ex=pickFromPattern(pool,fallbacks[i],slot.star,block,usedIds);
    if(ex)return ex;
  }
  if(slot.was)return pickFromPattern(pool,slot.was,false,block,usedIds);
  return null;
}

// Ținta afișată: secunde la exercițiile pe timp; „/parte" doar la cele unilaterale
// v175: exercițiile cu interval propriu (`reps`: cele fără greutate prea ușoare pentru 8–12 și tracțiunile, prea grele
// pentru 10–15) îl păstrează oriunde ar fi puse; la celelalte hotărăște locul din program.
function targetFor(ex,slot){
  if(ex.timeBased)return '30–45 sec';
  var t=ex.reps||slot.target;
  var perSide=/\/(parte|picior)/.test(t);
  if(perSide&&!ex.unilateral)return '10–15';
  if(!perSide&&ex.unilateral)return t+'/parte';
  return t;
}

/* ───────────────────────────────────────────────────────────────
   VOLUM — modificatori după vârstă/experiență
   ─────────────────────────────────────────────────────────────── */
function adjustVolume(sets,isStar,profile){
  var s=sets;
  if(profile.age>=45&&!isStar)s=Math.max(2,s-1);
  if(profile.age>=55&&isStar)s=Math.min(s,3);
  return s;
}

// Bodyweight nu susține 5-6 zile: pool-ul e mic, ai repeta aceleași mișcări
// fără câștig real. Limita e o decizie de programare, nu una arbitrară.
// La fel cu un singur fel de greutate în casă (doar kettlebell, doar bară): fără gantere, cel mult 4 zile.
function allowedDays(equipment,home){
  if(equipment!=='gym'&&Array.isArray(home))return home.indexOf('gantere')>=0?[2,3,4,5,6]:[2,3,4];
  return equipment==='bodyweight'?[2,3,4]:[2,3,4,5,6];
}
function maxExercisesPerDay(profile){
  return profile.experience==='incepator'?4:5;
}

/* ───────────────────────────────────────────────────────────────
   NUTRIȚIE — Mifflin-St Jeor + obiectiv
   ─────────────────────────────────────────────────────────────── */
var GOALS=['fit','slabit','recomp','masa'];
// Versiunea regulilor după care se face un program (în `meta.gen`; lipsă = 1). Crește când se schimbă ce exerciții ies:
// aplicația propune atunci, la sfârșit de ciclu, „programul actualizat” celor care au unul mai vechi.
// 2 (v175, auditul după studii): felul tragerilor, niciun exercițiu de două ori pe săptămână, spatele coapsei la 4 zile,
// ordinea zilelor la 5 zile, intervale proprii la exercițiile fără greutate și la tracțiuni.
var GEN=2;
// v232: proteina pe kilogram, după obiectiv (hotărârea ownerului, 25 dec 2026). Peste ~1,6 g studiile nu mai văd câștig
// de mușchi (Morton 2018, Nunes 2022), iar la slăbit, cu kilograme în plus, peste 1,3 g ajunge ca mușchii să se păstreze
// (meta-analiza din 2024, Clinical Nutrition ESPEN). „Masă musculară" păstrează o mică rezervă.
var PROT_KG={fit:1.6,slabit:1.6,recomp:1.6,masa:1.8};
var PROT_KG_OLD={fit:1.6,slabit:2.2,recomp:2.0,masa:1.8}; // până la v231
function protPerKg(goal){return PROT_KG.hasOwnProperty(goal)?PROT_KG[goal]:1.6;}
function protOldPerKg(goal){return PROT_KG_OLD.hasOwnProperty(goal)?PROT_KG_OLD[goal]:2;}
// Un program făcut înainte de v232 are în el cifra veche: proteina coboară, caloriile rămân, diferența trece la carbohidrați
// (amândouă au 4 kcal pe gram). Întoarce o copie; programul păstrat nu se rescrie.
// v238: textele principiilor și ale notei de obiectiv, scrise pe înțeles („Cuvintele clare” în CLAUDE.md). Programele făcute înainte au în ele
// textul vechi; textNow îl schimbă la afișare, după începutul lui. Programul păstrat nu se rescrie.
var NUT_TXT={
  slabit:'Mănânci cu cam 20% mai puțin decât consumi, ca să scazi 0,5–0,8 kg pe săptămână. Mai repede, pierzi și din mușchi.',
  masa:'Mănânci cu cam 10% mai mult decât consumi, ca mușchii să crească încet. Dacă mănânci și mai mult, se adună grăsime.',
  recomp:'Mănânci cu cam 12% mai puțin decât consumi: scade grăsimea, iar mușchii rămân sau cresc.',
  fit:'Mănânci cam cât consumi. Greutatea rămâne cam aceeași, iar forța și condiția cresc din antrenament.',
  post:'Postul intermitent (de exemplu 16 ore de pauză între mese) e doar un mod de a mânca mai puțin. Îl folosești dacă ți se potrivește.',
  cantar:'Cântărește mâncarea: din ochi greșim cu 30–50%.',
  lichide:'Renunță la sucuri și alcool: e cel mai simplu fel de a mânca mai puține calorii.'
};
function nutFloorTxt(k){return 'Caloriile sunt la cel mai mic nivel sigur ('+k+' pe zi). Mai jos nu coborâm: de aici te ajută pașii și antrenamentul.';}
function nutProtTxt(rate,g,ref){return 'Proteine la fiecare masă: '+g+' g pe zi ('+String(rate).replace('.',',')+' g pe kilogram'+(ref?', socotite la '+ref+' kg).':' de corp).');}
var GOAL_NOTE={
  fit:'Te antrenezi regulat, ridici treptat mai mult, iar greutatea corpului rămâne cam aceeași. E exact ce trebuie.',
  slabit:'Cât scazi în greutate, e o reușită să ridici la fel de mult la exercițiile de bază: înseamnă că îți păstrezi mușchii.',
  masa:'La exercițiile de bază ar trebui să ridici treptat mai mult. Dacă stai pe loc mai mult de două săptămâni, uită-te la somn și la mâncare.',
  recomp:'La exercițiile de bază crești încet, iar talia scade. E exact ce trebuie; ai răbdare.'
};
var TXT_OLD=[
  [/^Deficit ~20%/,NUT_TXT.slabit],[/^Surplus ~10%/,NUT_TXT.masa],[/^Deficit moderat ~12%/,NUT_TXT.recomp],[/^Menținere — mănânci/,NUT_TXT.fit],
  [/^Post intermitent \(ex/,NUT_TXT.post],[/^Cântărește mâncarea — /,NUT_TXT.cantar],[/^Zero calorii lichide/,NUT_TXT.lichide],
  [/^În deficit mare: MENȚINEREA/,GOAL_NOTE.slabit],[/^În surplus: progresul/,GOAL_NOTE.masa],[/^Recomp: progres lent/,GOAL_NOTE.recomp],[/^Formă și sănătate: vii regulat/,GOAL_NOTE.fit]
];
function textNow(t){
  t=String(t==null?'':t);var i,m;
  for(i=0;i<TXT_OLD.length;i++)if(TXT_OLD[i][0].test(t))return TXT_OLD[i][1];
  if((m=/^Caloriile sunt la pragul minim sigur \((\d+) kcal\)/.exec(t)))return nutFloorTxt(m[1]);
  if((m=/^Proteine la fiecare masă — ([\d.,]+) g\/kg(?: \(pe greutatea de referință (\d+) kg\)| corp)? = (\d+) g\/zi\.$/.exec(t)))return nutProtTxt(m[1].replace('.',','),m[3],m[2]);
  return t;
}
function nutritionProtNow(n,goal){
  if(!n||n.protKg||!(n.protein>0))return n;
  var o={},k,rate=protPerKg(goal),p=Math.round(n.protein*rate/protOldPerKg(goal));
  for(k in n)if(n.hasOwnProperty(k))o[k]=n[k];
  o.protKg=rate;o.protein=p;o.carbs=(n.carbs||0)+n.protein-p;
  if(Array.isArray(n.principles))o.principles=n.principles.map(function(t){
    return String(t).replace(/^(Proteine la fiecare masă — )[\d.,]+( g\/kg.* = )\d+( g\/zi\.)$/,'$1'+String(rate).replace('.',',')+'$2'+p+'$3');
  });
  return o;
}
// Țintele puse de „Așa fac" (doar caloriile schimbate) țin și proteina socotită atunci de aplicație. Dacă cifra e chiar cea
// veche pentru una dintre greutățile omului, coboară și ea; o cifră pusă de mână rămâne. `pk` = deja trecut prin regulă.
function targetsProtNow(t,goal,height,weights){
  if(!t||t.pk||t.protMin!==t.protMax)return t;
  var h=(parseFloat(height)||0)/100,cap=h>0?Math.round(30*h*h):1e9,rate=protPerKg(goal),old=protOldPerKg(goal),hit=null;
  if(rate===old)return t;
  (weights||[]).forEach(function(w){w=Math.min(parseFloat(w)||0,cap);if(w>0&&Math.round(w*old)===t.protMin)hit=Math.round(w*rate);});
  if(hit==null)return t;
  var o={},k;for(k in t)if(t.hasOwnProperty(k))o[k]=t[k];
  o.protMin=o.protMax=hit;o.pk=1;return o;
}
var GOAL_KCAL={fit:0,slabit:-0.20,recomp:-0.12,masa:0.10};
// v232 (auditul pe toate felurile de oameni): cine e deja sub greutatea sănătoasă (IMC sub 18,5, pragul OMS) sau are sub
// 18 ani nu primește mâncare mai puțină, orice obiectiv ar fi ales. why: 'sub' | 'minor' = obiectivul cerea deficit;
// noLess = nici antrenorul nu propune „scoate o gustare" (contează și la menținere sau la masă).
function foodGoal(goal,age,height,weight){
  var h=(parseFloat(height)||0)/100,w=parseFloat(weight)||0,a=parseInt(age,10)||0;
  var low=h>0&&w>0&&w/(h*h)<18.5,young=a>0&&a<18,cut=goal!=='fit'&&goal!=='masa';
  return {goal:cut&&(low||young)?'fit':goal,why:cut?(low?'sub':(young?'minor':'')):'',noLess:low||young};
}
function calcNutrition(profile){
  var bmr,fg=foodGoal(profile.goal,profile.age,profile.height,profile.weight);
  if(fg.why){var pc={};Object.keys(profile).forEach(function(k){pc[k]=profile[k];});pc.goal=fg.goal;profile=pc;}
  if(profile.sex==='F'){
    bmr=10*profile.weight+6.25*profile.height-5*profile.age-161;
  }else if(profile.sex==='N'){
    // „Nu spun": la mijloc între cele două formule (+5 și −161)
    bmr=10*profile.weight+6.25*profile.height-5*profile.age-78;
  }else{
    bmr=10*profile.weight+6.25*profile.height-5*profile.age+5;
  }
  // factor activitate: sedentar + antrenament (3→1.4 și 4→1.5 rămân neschimbate)
  var activity={2:1.35,3:1.4,4:1.5,5:1.55,6:1.6}[profile.days]||(profile.days>=4?1.5:1.4);
  var tdee=bmr*activity;
  // v174: 'fit' = „Formă și sănătate": menținere (0 %), nu deficit. hasOwnProperty, fiindcă 0 e o valoare bună.
  var goalAdj=GOAL_KCAL.hasOwnProperty(profile.goal)?GOAL_KCAL[profile.goal]:-0.12;
  var kcal=Math.round(tdee*(1+goalAdj)/10)*10;
  // podea de siguranță
  var minKcal=profile.sex==='F'?1200:(profile.sex==='N'?1350:1500);
  if(kcal<minKcal)kcal=minKcal;
  var kcalAtFloor=kcal===minKcal;
  var proteinPerKg=protPerKg(profile.goal);
  // Peste IMC 30, proteinele/grăsimile pe kg de corp total ar ieși absurde (ex. 286 g la 130 kg):
  // folosim greutatea corespunzătoare IMC 30 ca referință (masa slabă nu crește cu grăsimea)
  var hM=profile.height/100;
  var refW=Math.min(profile.weight,Math.round(30*hM*hM));
  var protein=Math.round(refW*proteinPerKg);
  var fat=Math.round(refW*0.9);
  var carbs=Math.max(50,Math.round((kcal-protein*4-fat*9)/4));
  var macroKcal=protein*4+carbs*4+fat*9;
  if(macroKcal>kcal+10)kcal=Math.round(macroKcal/10)*10; // podeaua de carbo a urcat totalul — rămânem consecvenți
  // pașii la „Formă și sănătate": acolo unde riscul nu mai scade (Paluch 2022: 8–10 mii sub 60 de ani, 6–8 mii de la 60)
  var steps={fit:profile.age>=60?'6.000–8.000':'8.000–10.000',slabit:'8.000–10.000',recomp:'6.000–8.000',masa:'6.000'}[profile.goal];
  var isFit=profile.goal==='fit';
  return {
    bmr:Math.round(bmr),tdee:Math.round(tdee),kcal:kcal,
    protein:protein,fat:fat,carbs:carbs,protKg:proteinPerKg,foodWhy:fg.why,
    waterL:Math.min(4.5,Math.round(profile.weight*0.035*10)/10),
    stepsTarget:steps,
    principles:[
      kcalAtFloor?nutFloorTxt(kcal):NUT_TXT[profile.goal]||NUT_TXT.recomp,
      nutProtTxt(proteinPerKg,protein,refW<profile.weight?refW:0)
    ].concat(isFit?[
      'Fără cântărit mâncarea: farfuria împărțită (jumătate legume, un sfert proteină, un sfert garnitură) ține echilibrul.',
      'Mersul pe jos ține inima în formă: pașii de mai sus sunt ținta ta zilnică.'
    ]:[
      NUT_TXT.post,NUT_TXT.cantar,NUT_TXT.lichide
    ])
  };
}

/* ───────────────────────────────────────────────────────────────
   CHECKLIST — scalat pe profil
   ─────────────────────────────────────────────────────────────── */
function buildChecklist(profile,nutrition){
  return [
    {id:'proteine',lbl:'🥩 '+nutrition.protein+'g proteine'},
    {id:'apa',lbl:'💧 Apă '+nutrition.waterL+'L'},
    {id:'pasi',lbl:'🚶 '+nutrition.stepsTarget+' pași'},
    {id:'antrenament',lbl:'🏋️ Antrenament (în zilele active)'},
    {id:'progres',lbl:'⭐ Progres la 1 exercițiu ⭐'},
    {id:'somn',lbl:'😴 Somn 7+ ore'}
  ];
}

/* ───────────────────────────────────────────────────────────────
   GENERATORUL PRINCIPAL
   profile: {sex:'M'|'F'|'N' (nespus), age, height(cm), weight(kg),
             experience:'incepator'|'intermediar',
             equipment:'bodyweight'|'home_min'|'gym', hasBara:bool,
             days:2..6, goal:'fit'|'slabit'|'recomp'|'masa',
             morningRoutine:bool}
   ─────────────────────────────────────────────────────────────── */
function generateProgram(profile){
  var errors=[];
  if(!profile||typeof profile!=='object')return {errors:['profil lipsă']};
  if(['M','F','N'].indexOf(profile.sex)<0)errors.push('sex invalid');
  if(!(profile.age>=16&&profile.age<=80))errors.push('vârstă în afara intervalului 16-80');
  if(!(profile.height>=120&&profile.height<=230))errors.push('înălțime invalidă');
  if(!(profile.weight>=35&&profile.weight<=250))errors.push('greutate invalidă');
  if(!EQUIPMENT_PROFILES[profile.equipment])errors.push('profil echipament invalid');
  var okDays=EQUIPMENT_PROFILES[profile.equipment]?allowedDays(profile.equipment,profile.home):[2,3,4,5,6];
  if(okDays.indexOf(profile.days)<0)errors.push('zile: '+okDays.join('/')+' pentru acest echipament');
  if(GOALS.indexOf(profile.goal)<0)errors.push('obiectiv invalid');
  if(['incepator','intermediar'].indexOf(profile.experience)<0)errors.push('experiență invalidă');
  if(profile.emphasis!==undefined&&['echilibrat','glute'].indexOf(profile.emphasis)<0)errors.push('accent invalid');
  if(errors.length)return {errors:errors};

  var split=buildSplit(profile);
  var pool=poolFor(profile);pool.easy=easyFirst(profile);pool.flat=!!profile.flatBench||noBench(availOf(profile));
  var exercises={};
  var morningRoutines={};
  var maxEx=maxExercisesPerDay(profile);
  var warnings=[];
  var programUsed=[]; // variație între zile (Push A ≠ Push B)

  // Pas 1: alegem întâi exercițiile ⭐ din TOATE zilele, apoi accesoriile — altfel un accesoriu
  // dintr-o zi anterioară „consumă" varianta cea mai bună, iar ⭐-ul primește una slabă.
  var dayPicks={};
  split.days.forEach(function(day){
    if(day.type==='recovery')return;
    var slots=day.slots;
    var excess=slots.length-maxEx;
    if(excess>0){
      var kept=[];
      slots.forEach(function(s){
        if(excess>0&&s.optional&&!s.star){excess--;return;}
        kept.push(s);
      });
      slots=kept;
    }
    // cut = locurile opționale tăiate ca ziua să încapă în limită: revin dacă alt loc al zilei rămâne gol (vezi mai jos)
    dayPicks[day.key]={slots:slots,all:day.slots,picked:[],usedIds:[]};
  });
  [true,false].forEach(function(starPass){
    split.days.forEach(function(day){
      var dp=dayPicks[day.key];if(!dp)return;
      dp.slots.forEach(function(slot,si){
        if(!!slot.star!==starPass)return;
        var count=dp.picked.filter(Boolean).length;
        if(!slot.star&&count>=maxEx)return;
        var ex=pickExercise(pool,slot,dp.usedIds,programUsed);
        if(!ex){
          if(slot.star)warnings.push(day.key+': niciun exercițiu pentru pattern "'+slot.pattern+'" (⭐)');
          return;
        }
        dp.usedIds.push(ex.id);
        programUsed.push(ex.id);
        dp.picked[si]={slot:slot,ex:ex};
      });
    });
  });
  // v175: un loc rămas gol (nimic nou de pus fără să repeți un exercițiu din săptămână) lasă loc unuia dintre cele opționale
  // tăiate la început, dacă acela se poate umple; lista zilei rămâne în ordinea din șablon.
  split.days.forEach(function(day){
    var dp=dayPicks[day.key];if(!dp||dp.all.length===dp.slots.length)return;
    var rows=dp.all.map(function(sl){var i=dp.slots.indexOf(sl);return i>=0?(dp.picked[i]||null):null;});
    dp.all.forEach(function(sl,ai){
      if(rows[ai]||dp.slots.indexOf(sl)>=0||rows.filter(Boolean).length>=maxEx)return;
      var ex=pickExercise(pool,sl,dp.usedIds,programUsed);if(!ex)return;
      dp.usedIds.push(ex.id);programUsed.push(ex.id);rows[ai]={slot:sl,ex:ex};
    });
    dp.picked=rows;
  });

  split.days.forEach(function(day){
    if(day.type==='recovery'){
      // v176: ziua fără antrenament e „zi de mers" (30 de minute în pas alert, notate pe Azi ca minute de mișcare),
      // deci „Pași parcurși" nu mai e o activitate din listă; programele mai vechi îl au încă, iar aplicația îl scoate la pornire
      exercises[day.key]={label:day.label,icon:day.icon,duration:'Ușor',list:[
        {star:false,name:'Plank + Dead bug',sets:2,target:'30 sec + 10/parte'}
      ]};
      morningRoutines[day.key]=morningFor('recovery',profile);
      return;
    }
    // Pas 2: lista zilei în ordinea sloturilor din template (tăierea la limita/zi s-a făcut mai sus:
    // se sacrifică întâi sloturile 'optional', nu cele care dau eticheta zilei)
    var list=[];
    dayPicks[day.key].picked.forEach(function(pk){
      if(!pk)return;
      var slot=pk.slot,ex=pk.ex;
      var item={
        star:slot.star&&starOk(ex,pool.flat),
        name:ex.name,
        sets:adjustVolume(slot.sets,slot.star,profile),
        target:targetFor(ex,slot),
        exId:ex.id,
        risky:!!ex.risky
      };
      // intervalul locului, când exercițiul îl are pe al lui: dacă omul pune altceva în loc, acela pleacă de la intervalul locului
      if(ex.reps)item.slotTarget=slot.target;
      // de ce e în plan, când locul are un rost anume (fișa exercițiului îl spune): a doua zi de picioare, spatele coapsei
      if(slot.leg2&&ex.pattern==='hinge'&&ex.sub==='knee')item.why='ham';
      list.push(item);
    });
    var durationMin=list.length*9+8;
    exercises[day.key]={label:day.label,icon:day.icon,duration:'~'+durationMin+' min',list:list};
    morningRoutines[day.key]=morningFor(day.type,profile);
  });

  var nutrition=calcNutrition(profile);
  var checklist=buildChecklist(profile,nutrition);

  // Ghid — doar exercițiile folosite în program
  var usedExIds={};
  Object.keys(exercises).forEach(function(k){
    exercises[k].list.forEach(function(e){if(e.exId)usedExIds[e.exId]=true;});
  });
  var ghid=EXERCISE_DB.filter(function(ex){return usedExIds[ex.id];}).map(function(ex){
    var eqLabel=ex.equipment.length===0?'bodyweight':(ex.equipment.indexOf('bara')>=0||ex.equipment.indexOf('tractiuni')>=0?'bară':(ex.equipment.indexOf('cablu')>=0||ex.equipment.indexOf('aparate')>=0?'aparat':(ex.equipment.indexOf('kettlebell')>=0?'kettlebell':(isBand(ex)?'bandă':(noKg(ex)?'bodyweight':'gantere')))));
    return {name:ex.name,tag:eqLabel,start:ex.ghid.start,move:ex.ghid.move,err:ex.ghid.err,tip:ex.ghid.tip};
  });

  return {
    errors:null,
    warnings:warnings,
    profile:profile,
    exercises:exercises,
    schedule:split.schedule,
    morningRoutines:profile.morningRoutine!==false?morningRoutines:null,
    nutrition:nutrition,
    checklist:checklist,
    ghid:ghid,
    meta:{
      gen:GEN,
      generatedAt:null, // se completează la integrare (Date interzis în workflow-uri de test)
      goal:profile.goal,
      goalNotes:GOAL_NOTE[profile.goal]||GOAL_NOTE.recomp,
      weeksStructure:'Săpt 1-2 baseline · 3-4 +rep · 5-6 +kg · 7 +set · 8 deload — identic pentru toate obiectivele'
    }
  };
}

// ═══ v172: ÎNLOCUIRILE ═══
// LOAD_REL = cât ridici la un exercițiu față de celelalte din aceeași mișcare, în felul în care se notează kg în aplicație
// (o ganteră = greutatea UNEI gantere; bara = totalul; aparatul/cablul = cifra de pe plăcuțe). Rapoarte aproximative
// (tipice pentru un om antrenat), folosite doar ca punct de pornire când schimbi un exercițiu cu altul: greutatea se
// potrivește apoi după „Cum a fost setul?”. Exercițiile fără valoare (fără greutate, tracțiuni) nu se echivalează.
var LOAD_REL={
  // împins orizontal (bara = 1)
  gym_bench_bara:1,db_impins_inclinat:0.36,db_impins_orizontal:0.4,gym_chest_press:0.9,
  // împins vertical
  bara_ohp:1,db_impins_deasupra:0.4,db_impins_picioare:0.36,gym_shoulder_press:0.9,
  // umeri lateral
  db_ridicari_laterale:1,cable_lateral:0.6,
  // fluturări
  db_fluturari:1,db_fluturari_plat:1.05,gym_pec_deck:3,
  // triceps
  gym_overhead_cablu:1,db_extensii_triceps:0.8,db_skull_crusher:0.4,cable_pushdown:1.2,
  // genuflexiuni
  gym_squat_bara:1,db_goblet:0.35,db_sumo:0.35,gym_leg_press:1.8,gym_leg_extension:0.5,
  // îndreptări / ischio
  bara_deadlift:1,db_rdl:0.35,gym_leg_curl:0.35,
  // hip thrust
  bara_hip_thrust:1,db_hip_thrust:0.35,
  // gambe
  db_calf:1,gym_calf:3,
  // ramat
  bara_bent_over_row:1,db_ramat_sprijinit:0.4,gym_lat_pulldown:1,gym_seated_row:1,db_ramat_un_brat:0.5,db_pullover:0.35,
  // umăr posterior
  db_reverse_fly:1,db_reverse_fly_banca:0.85,gym_reverse_pec_deck:3,cable_face_pull:2.5,
  // biceps
  db_flexii_alternante:1,db_incline_curl:0.85,gym_preacher_curl:2,db_hammer:1.1,cable_biceps:2,
  // abdomene
  gym_cable_crunch:1,db_abdomene:0.4,
  // fără bancă și kettlebell (la două mâini pe un singur kettlebell, kg = tot ce ridici)
  db_impins_podea:0.38,kb_impins_podea:0.34,kb_impins_sus:0.34,kb_goblet:0.35,kb_rdl:0.5,kb_swing:0.35,
  bara_rdl:0.8,bara_glute_bridge:1.05,bara_biceps:1.9,
  db_glute_bridge:0.35,kb_glute_bridge:0.35,kb_calf:1.2,db_ramat_scaun:0.5,db_ramat_aplecat:0.38,kb_ramat:0.48,kb_ramat_doua:0.7,
  db_pullover_podea:0.32,kb_pullover:0.32,kb_triceps:0.75,kb_biceps:1.8
};
// Varianta mai grea a exercițiilor fără greutate care n-au o variantă proprie în bibliotecă (`regressionOf`)
var BW_HARDER={
  bw_yt_raises:'cu câte o sticlă de apă de jumătate de litru în fiecare mână',
  bw_snow_angel:'cu câte o sticlă de apă de jumătate de litru în fiecare mână',
  bw_superman:'ții 3 secunde sus la fiecare repetare',
  bw_calf:'pe un singur picior, pe o treaptă',
  bw_fandari:'cu un rucsac cu cărți în spate',
  bw_squat:'cu un rucsac cu cărți în spate',
  bw_dead_bug:'cu brațele și picioarele mai întinse, mai departe de corp',
  bw_ridicari_picioare:'mai încet, cu 3 secunde la coborâre',
  bw_prosop_curl:'tragi mai tare cu piciorul și cobori în 3 secunde',
  bw_prosop_row:'cu picioarele mai în față, corpul mai culcat',
  mg_leg_curl:'cu un singur picior pe minge',
  mg_abdomene:'cu brațele întinse peste cap',
  mg_perete:'ții 3 secunde jos la fiecare repetare',
  mg_extensii:'cu brațele întinse înainte',
  mg_rostogolire:'mai departe, cu brațele aproape întinse',
  md_squat:'cu 3 secunde la coborâre sau cu o minge mai grea',
  md_impins_sus:'cu 3 secunde la coborâre sau cu o minge mai grea',
  md_fandari:'cu 3 secunde la coborâre sau cu o minge mai grea',
  md_rotiri:'cu brațele mai întinse, mingea mai departe de corp',
  ch_ramat:'cu tălpile mai în față, corpul mai culcat',
  ch_flotari:'cu tălpile mai în spate, corpul mai culcat',
  ch_squat:'ții chingile cu o singură mână',
  ch_leg_curl:'cu un singur picior',
  ch_biceps:'cu tălpile mai în față, corpul mai culcat',
  ch_fata:'cu tălpile mai în față',
  pr_dips:'cu 3 secunde la coborâre',
  pr_genunchi:'cu picioarele întinse',
  pr_ramat:'cu picioarele întinse, călcâiele pe un scaun',
  ro_genunchi:'mai departe, cu brațele aproape întinse'
};

// v175: numele vechi din programul standard care nu mai sunt întocmai în bibliotecă → exercițiul lor. Numele din jurnal
// NU se schimbă (istoricul e pe nume); doar căutarea în bibliotecă le recunoaște, ca să aibă fișă, variante și echipament.
var NAME_ALIAS={
  'Extensii triceps cu ganteră':'db_extensii_triceps',
  'Deadlift cu bara (când ești pregătit)':'bara_deadlift'
};
var _byName=null;
function byName(name){
  if(!_byName){_byName={};EXERCISE_DB.forEach(function(e){_byName[e.name]=e;});
    Object.keys(NAME_ALIAS).forEach(function(n){var id=NAME_ALIAS[n];EXERCISE_DB.forEach(function(e){if(e.id===id&&!_byName[n])_byName[n]=e;});});}
  return (name!=null&&Object.prototype.hasOwnProperty.call(_byName,name))?_byName[name]:null;
}

// v230: numele românesc de afișat și cel englezesc de sub el ({ro:'',en:''} dacă numele e deja pe românește)
function numeOf(name){
  var a=Object.prototype.hasOwnProperty.call(NUME_ALT,name)?NUME_ALT[name]:null;if(a)return {ro:a[0],en:a[1]};
  var d=byName(name);return d&&d.nume?{ro:d.nume,en:d.en}:{ro:'',en:''};
}

var API={
  numeOf:numeOf,
  EXERCISE_DB:EXERCISE_DB,
  LOAD_REL:LOAD_REL,
  BW_HARDER:BW_HARDER,
  STEP_UP:STEP_UP,
  needsIncline:needsIncline,
  HOME_KIT:HOME_KIT,noKg:noKg,isBand:isBand,homeOf:homeOf,availOf:availOf,homeProfile:homeProfile,noBench:noBench,onlyBar:onlyBar,kbTooHeavy:kbTooHeavy,
  stepDown:stepDown,
  EQUIPMENT_PROFILES:EQUIPMENT_PROFILES,
  MORNING_TEMPLATES:MORNING_TEMPLATES,BALANCE_AGE:BALANCE_AGE,MORNING_BALANCE:MORNING_BALANCE,
  generateProgram:generateProgram,
  GEN:GEN,
  targetFor:targetFor,
  byName:byName,
  NAME_ALIAS:NAME_ALIAS,
  calcNutrition:calcNutrition,foodGoal:foodGoal,protPerKg:protPerKg,nutritionProtNow:nutritionProtNow,textNow:textNow,targetsProtNow:targetsProtNow,
  GOALS:GOALS,
  allowedDays:allowedDays
};

if(typeof module!=='undefined'&&module.exports){module.exports=API;}
else{root.ProgramGenerator=API;}

})(typeof window!=='undefined'?window:this);
