# Fitness Jurnal — PWA de antrenament (8 săptămâni)

App personal devenit multi-user, în drum spre Google Play. Limbi: **română** (implicit) + **engleză** (traducere la afișare, vezi „Engleza").

- **Live**: https://crstefan-lab.github.io/fitness-jurnal/ (GitHub Pages, repo `CRStefan-lab/fitness-jurnal`)
- **Push pe `main` = deploy instant** — PWA-ul tuturor userilor se auto-actualizează (butonul „Versiune nouă")

## Starea de acum (decembrie 2026): designul „Registru bleumarin", v141–v151

Toată aplicația arată și se poartă după designul „Registru bleumarin", aprobat de owner pe 3 dec 2026 și mutat în 11 loturi (v141–v151). Documentele lui sunt în `design/`:

- `design/PLAN-registru-bleumarin.md` — planul în 11 loturi + **jurnalul loturilor** (ce s-a făcut în fiecare, ce s-a hotărât pe drum, ce s-a verificat). Aici e detaliul.
- `design/DECIZII-design.md` — deciziile luate cu ownerul, în ordinea în care s-au luat (cele de la sfârșit le înlocuiesc pe cele dinainte).
- `design/prototip-registru-bleumarin.html` — prototipul = modelul pentru aspect, texte și comportament (fragment HTML fără `<html>`; ca să-l vezi local, învelește-l cu doctype + meta charset + viewport). Publicat și la https://claude.ai/artifact/UPbYT3zDnqay7iZth4SA1N (privat, al ownerului).

**Publicarea:** ownerul a cerut pe 2 dec 2026 „publicăm când terminăm tot". Loturile 1–11 sunt commit-uri pe ramura `registru-bleumarin` (peste `main` = v140, eticheta `inainte-de-registru`); pe `main` ajung doar cu „da"-ul ownerului. Dacă `sw.js` de pe `main` spune deja `fitness-v151-…`, s-a publicat.

Principiile designului (valabile pentru orice ecran nou): un singur buton plin pe ecran; cel mult o propoziție a antrenorului; fără emoji în interfață, fără roșu, flăcări, „ratat" sau alte semne de vinovăție; cifrele grele (1RM, procent de grăsime, macro, volum pe mușchi) doar cu modul avansat; orice schimbare din Plan se poate întoarce („M-am răzgândit"); texte pe înțelesul unui om care n-a mai făcut sală.

### Cum e construit, pe loturi

- **Lotul 1 (v141).** Haina (stratul CSS „REGISTRU BLEUMARIN, lotul 1", fontul Atkinson Hyperlegible Next, 9 culori × light/dark/auto, fără emoji în interfață).
- **Lotul 2 (v142).** Azi (clase `rb-*`, `aziCtx()` + `renderToday` / `renderLista` / `renderDimineata`, taburile `lista` și `dimineata`).
- **Lotul 3 (v143).** Antrenamentul (lista `rb-ex`, `rbPlanOf`, `renderSession` cu trei stări: setul / pauza / „cât de greu", tastatura proprie `kp*`, finalul `rbDoneHtml`; banda veche de pauză și docul nu mai apar în antrenament).
- **Lotul 4 (v144).** Plan, partea 1 (`initProgram` randează `planMainHtml` / `planExHtml` / `planDayHtml` după `planSt`; rândurile „Stabilești cu antrenorul”: `planGoalSheet`, `planOpenZile` (din lotul 5), `planGearSheet`, „Exercițiile mele” cu `planExSheet` / `planSwap` peste `swapOptions`; orice schimbare din Plan face `planRemember()` înainte și `planSay(mesaj, copie)` după, iar „M-am răzgândit” = `planUndo()`, cheia `plan_undo`, 48 de ore; funcțiile pure `Analytics.planSnapshot` / `planUndoValid` / `planRestoreOps` / `planMinutes` / `weekLog`; întoarcerea în Plan după reîncărcare prin `planReload` / `planReturnCheck`).
- **Lotul 5 (v145).** Plan, partea 2 (ecranul „Zilele mele” `planOpenZile` / `planZileHtml` cu trei stări pe zi; regulile în `analytics.js`: `arrangeWeek`, `shortWorkout`, `trimWorkout`, `bodyweightList`, `cyclePos` / `cycleMonday`; săptămâna schimbată = `week_plans`, aplicată de `applyDayPlan()` prin `weekScheduleFor`; antrenamentele făcute de antrenor (`~scurt`, `<zi>~bw`) sunt chei NEENUMERABILE în `exercises`, construite de `buildSynthWorkouts()` la pornire, parcurse doar prin `allExKeys()`; săptămâna fără niciun antrenament întreg are `hold` și nu se numără în ciclu: `getCycleInfo` trece prin `Analytics.cyclePos` cu `heldMondays()`; „Timp pe antrenament” = `workout_time`).
- **Lotul 6 (v146).** „Spune-i antrenorului” cu durată (ce ține minte antrenorul = `coach_care`; regulile în `analytics.js`: `careNew`, `careDue`, `careDefer`, `careWhen`, `careList`, `careGearDays`; foile `openCarePain` / `openCareSimple('racit'|'echip')` / `openCare`; `careNow()` = lista de acum; durerea rămâne rândul `durere` 0–10, treptele 1–5 din foaie = 2/3/5/7/9, iar 4–5 scoate la fiecare antrenament exercițiile care încarcă zona (`careCutToday`); răceala = `dayModeAuto` propune pauză; fără echipament = zilele trec pe `~bw` în `week_plans` prin `careGearApply` și se pun la loc cu `careGearRevert`; `careDaily()` la pornire și la schimbarea zilei; pe Azi rândul devine „Ți-a trecut?” și cardul `careAskCardHtml` întreabă la termen).
- **Lotul 7 (v147).** Progres (`initProgres()` randează în `#progres-content` după `progSt.view`: `progMainHtml` = propoziția, trei cifre, exercițiile cu săgeată, calendarul lunii, Corpul, Repere, Jurnal; `progExHtml` = pagina exercițiului cu graficul `progChart` și caseta „pe loc → îl schimb” (`progSwap` → `planExSheet`); regulile în `analytics.js`: `exTrend`, `progressOverview`, `monthDays`; blocurile vechi din Progres (`.sgroup`) apar pe rând ca ecrane, prin `PROG_OLD` + `progGo`; cele avansate (1RM, procent de grăsime, harta pe 20 de săptămâni, toate realizările) doar cu `adv_mode` = '1' (`advOn()`); Jurnalul se deschide din Progres, cu „Înapoi la Progres”).
- **Lotul 8 (v148).** Rezumatele (ecranul `rezumat` din Progres, `rzHtml()`: pe pagini `rzPagedHtml` și pe o singură pagină `rzLongHtml`, cu `rez_mode`; `body.rz-on` = pe tot ecranul; regulile în `analytics.js`: `summaryList`, `summaryFresh`, `periodSummary`, `summaryVerdict`, `liftComparisons`; rezumatul lunii vine pe întâi, cele de 3 / 6 / 12 luni la termen de la primul antrenament; anunțul = cartonașul `rzCardHtml` din Progres și rândul de la „Țin minte”, 14 zile sau până e citit, `rez_read`; lista `rzSectionHtml`; comparațiile desenate `RZ_ICO` / `RZ_CMP`; „Păstrez ca imagine” = `rzImage`). **Din v154:** 36 de comparații (`Analytics.LIFT_COMPS`, de la un pui de elefant la fierul Turnului Eiffel, greutăți tipice verificate), cel mult 5 pe rezumat, alese de `liftComparisons(kg, cheiaRezumatului)` din două pachete care alternează de la un rezumat la altul (rezumatele la rând nu se repetă); se trec cu degetul, cu bulinele sau cu „Altă comparație” (`rzCmpsHtml`, `rzCmpGo`, `rzCmpSync` după randare). Comparație nouă = greutate în `LIFT_COMPS` (în ordinea greutății) + text în `RZ_CMP` + desen în `RZ_ICO` + cele șase forme în `i18n-en.js`.
- **Lotul 9 (v149).** Nutriție ușoară (`initNutritie` randează în `#nut-content` după `nutSt.view`: `nutMainHtml` = trei repere (proteină în porții cu buline `prot_dots`, farfuria, apa), „De ce așa?” `nutWhySheet`, „Cifrele mele” `nutNumsSheet` peste `nutNums()`, cântarul în zilele alese `scale_days` cu foaia `nutScaleOpen` și punctul galben de pe filă `nutDotUpdate`, drumul greutății cu vorba antrenorului `nutVerdict` și „Așa fac” / „Rămân cum sunt” `nutAdv` peste `kcalAdvice`; datele de corp `nutBodyHtml`, cerute doar dacă lipsesc (`nutBodyOk`, `user_profile.bodySet`); sexul biologic poate fi și 'N' = „Nu spun”, socotit în `generator.js` la mijloc; regulile în `analytics.js`: `protPortions`, `waterGlasses`, `scaleDays`, `scaleNext`, `weightPath`, `weightVerdict`; cu `adv_mode`: „Țintele mele” (formularul `#nutTargetsBox`, mutat din Setări în `#nutTinte`) și „Cifrele pe larg” (Nutriția veche, `#nutOld` + `nutOldRender`); cardul de calorii nu mai apare pe Azi).
- **Lotul 10 (v150).** Setări noi și prima pornire (`initSetari()` randează în `#set-content` după `setSt.view`: lista `setMainHtml` pe grupe (Aspect, Antrenamentul, Antrenorul, Pentru avansați, Tot ce am notat, Despre) cu comutatoare `setTog` → `setFlip` / `setRest`, și cinci ecrane de detaliu din `SET_SUB` (`setCulori`, `setPauza`, `setMemento`, `setCopie`, `setDespre` = blocurile vechi, cu id-urile păstrate, arătate pe rând prin `setGo`); `setBack()` duce în fila din care ai venit (`setSt.from`), `setOpen(v)` deschide direct un ecran de detaliu; „Iau totul de la capăt” = foaia în doi pași `setResetSheet` → `resetAllDo()`; `ask_rate` = '0' → Azi nu mai întreabă de somn și energie; asistentul vechi în 7 pași e SCOS: prima pornire = `obOpen('first')` (bun-venit + cinci întrebări, câte una pe ecran: obiectiv, echipament + bară, zile, nivel, timp, apoi „Planul tău”; `obRender` în `#wizardContent`, `obGen` → `Analytics.startProfile` → `ProgramGenerator.generateProgram`, `obDone` scrie programul și reîncarcă în Plan), iar Plan → „Răspund la întrebări” = `obOpen('plan')`, completat din profil, cu „M-am răzgândit”; datele de corp nu se mai cer la pornire (`bodySet: 0` → le cere Nutriția); regulile în `analytics.js`: `startProfile`, `startDaysCheck`; un om nou nu mai poate primi programul standard al ownerului).
- **Lotul 11 (v151).** Verificarea și curățenia: fereastra veche de zile, asistentul vechi, funcțiile fără niciun apelant și regulile CSS ale claselor care nu mai apar nicăieri au fost scoase (aproape toate `wiz-*`, `hud-*`, `dh-*`, o parte din `ag-*` și `ss-*`; ce a rămas din ele e încă folosit de Jurnal și de rezumatul săptămânii). Rezumatul săptămânii nu mai sare singur pe ecran: se deschide din Jurnal. Verificat pe toate ecranele: engleză, teme închise, telefon de 320 px, nume și roluri pentru cititorul de ecran, contrastul textului. Detaliile sunt în jurnalul loturilor.

**Graficele (v160).** Un singur grafic mare, `progChart(pts, aria, o)` (pagina exercițiului, Greutatea, Nutriție, rezumate, măsurătorile, ecranele avansate prin `renderLineChart`): pe axa orizontală e timpul real (`Analytics.chartTicks` = lunile, `chartGaps` = pauzele, punctate), atingi sau tragi cu degetul și vezi ziua (`rbChSel`, `_rbCh`; săgețile pe tastatură; derularea pe verticală merge, `touch-action: pan-y`), greutatea are media pe 7 zile (`rollingMean`, `progWeightChart`), exercițiile au linia „ai pornit de la…” și recordul galben. Perioadele „O lună / 3 luni / De la început” vin din `Analytics.chartRanges` (`progPeriod`, `PROG_RNG`); peste 40 de puncte, câte unul pe săptămână (`weeklyPoints`). Mini-graficele din liste: `rbSpark` (exercițiile din Progres, ascuns sub 360 px; Măsurătorile, unde un rând atins deschide `measChart`). Graficele vechi cu strălucire, culori și „Recomp OK” nu mai există. **Din v164** graficul „Ultimele N dăți” din antrenament e tot `progChart`, în varianta scundă (`compact`), deci se atinge la fel (ziua și setul cel mai bun); îl face `sessChartHtml(key, rows)`, folosit sub seturi (`sessFocusHtml`) și în pauză, sub „Urmează” (`.rb-restch`: graficul exercițiului care urmează, același sau următorul). Pe ecranele scunde (≤ 760 px) ceasul pauzei se strânge și nota despre sunet se ascunde, iar sub 620 px graficul din pauză nu apare, ca „Sunt gata” să rămână la vedere.

**Ecranul exercițiului și discurile (v162).** Seturile sunt chenare mari (`.rb-sets.big`: greutatea mare, „× repetări” dedesubt); „+ set” nu mai stă în grilă: după ultimul set din plan apare „Vreau încă un set · opțional, peste plan” (`sessAddSet`), iar setul adăugat și încă gol se scoate cu „Renunț la setul în plus” (`sessDropSet`). „Încălzire și detalii” nu mai există: încălzirea (sau, prima dată, „Cum găsești greutatea”) e o bandă doar înainte de setul 1 (`sessWarmHtml`), iar sfatul săptămânii, felul în care se notează greutatea și „cât de greu” ultimele dăți sunt la „De ce așa?” (`sessWhyExtra` → `openWhySheet(extra)`). Discurile: la setul 1 un rând întreg sub „Greutate” (`.rb-plrow`, `plateRowInner`), apoi subtitlul „pe parte: 10 + 1,25” (`.rb-plsub`, `plateSubTxt`); se schimbă la − / + (`sessPlateRefresh`), iar − / + sar doar între greutăți care se pot pune (`Analytics.loadStep`). Calculatorul = `sessPlateSheet` (greutatea setului cu − / +, cele două greutăți apropiate când nu iese exact, bara desenată, bara exercițiului), „Barele și discurile mele” = `gearSheet` (barele `gearBarEdit`, mânerul ganterelor `gearDbSheet` / `gearHandle`, discurile `gearPlate`), deschis și din Plan → „Ce ai la îndemână?”. Pe ce se pun discurile: `loadBaseOf(e)` (bara exercițiului prin `Analytics.barFor`, sau mânerul la ganterele cu discuri). **Antrenorul** pune ținta doar în greutăți care se pot încărca: ultimul strat din `getRecommendation` / `getAccessoryRec` = `loadAdjust` → `Coach.loadAdjustTarget` (săptămâna și ziua ușoară în jos, creșterea în sus, altfel cea mai apropiată), cu motivul în „De ce așa?”. Verificat în `test-analytics.js`, `test-coach.js`, `test-antrenor.js` și `test-seturi.js`.

**Locurile (v165).** Acasă = `gear_load` + `ex_bar` (ce se pune din Plan); „La sală” și locurile adăugate („+ Alt loc”, cel mult 8) stau în `gear_places`, fiecare cu barele, discurile și bara pe exercițiu ale lui. Locul ales ține până la o dată (`active.until`), apoi revii singur Acasă: `placeNowId()` → `Analytics.placeNow`. Butoanele de loc: deasupra exercițiilor de azi (`placeBlockHtml`, doar dacă azi e ceva pe bară sau pe gantere), în calculator și în `gearSheet(id)` (locul editat = `gearEditId()`, `gearCur()`; `gearGet()` = locul de azi, folosit de calculator, − / + și antrenor). Câte zile: `placeSheet` / `placeDays`; loc nou: `placeAddSheet` (pornește de la ce ai acasă sau de la sală). Regulile: `placesClean`, `placeChoose`, `placeDaysLeft`, `placeAdd`, `placeDel` în `analytics.js`.

**Culoarea din rezumate (v163, aleasă de owner: „auriul pe ce e al tău”).** Rezumatele sunt singurul loc cu mai multă culoare, și doar cu sens: zilele în care ai venit sunt buline aurii (`.rz-cal`, doar în rezumate; calendarul din Progres rămâne cerneală), pagina cu recorduri stă pe auriu (`.rz-p.gold` = `--sun` amestecat cu fondul), iar vorba antrenorului de la final stă sub cerul de noapte al temei (`.rz-night`: scena `skyHtml('noapte')` sus, fondul = `skyNight()` → `SKY.night`, același deal din față ca în scenă; literele deschise și aurul pe ce se apasă se pun ca variabile locale), în ambele variante de rezumat și în imaginea „Păstrez ca imagine”. În rezumatul săptămânii, plăcuța cu recorduri e aurie când sunt recorduri (`.dg-gold`). Tema Contrast rămâne alb-negru. Celelalte pagini rămân liniștite: nu adăuga culoare fără un sens („asta ai făcut tu”).

Navigarea: patru file jos (Azi / Plan / Progres / Nutriție); Setările se deschid din rotița din antet; Jurnalul și Ghidul se deschid din Progres și din Plan. Foile de jos: `openAziSheet(titlu, html, onClose)` / `closeAziSheet(noRefresh)`. Straturile CSS stau în ordine la sfârșitul `<style>` („REGISTRU BLEUMARIN, lotul 1" … „lotul 11"); modifică stratul cel mai nou, nu regulile vechi. Clasele noi au prefixele `rb-`, `rz-`, `set-`, `ob-`.

## Cum se lucrează cu ownerul

- **Răspunde mereu în română**, pe înțelesul unui om netehnic: fără nume de funcții sau fișiere în mesaje, cu ce s-a schimbat și ce poate încerca.
- **Designul îl hotărăște Claude**; ownerul reacționează la rezultat (prototip, capturi, versiunea live), nu la schițe tehnice.
- **Schimbările mari de funcționalitate: întâi plan + „da"-ul ownerului**, apoi test care arată problema → reparare → raport pe fiecare punct; commit-uri separate, un singur bump de versiune la final, push pe `main`.
- Mesajele de commit se termină cu `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- **Drepturi de autor:** niciun clip, imagine sau text al altora în aplicație (urmează monetizarea). Doar link către o căutare YouTube sau conținut propriu (desene făcute de noi).
- Temele de culoare pornesc din combinațiile lui Sanzo Wada, dar **numerele „Wada" nu apar nicăieri în aplicație**.
- Fără roșu, flăcări, „ratat" sau alte semne de vinovăție; cel mult o propoziție a antrenorului pe ecran; un singur buton plin pe ecran.
- Amânate de owner (nu le propune din nou fără motiv): monetizarea, omulețul și animațiile exercițiilor, numele internațional al aplicației.

## Fișiere

| Fișier | Rol |
|---|---|
| `index.html` | TOATĂ aplicația (HTML+CSS+JS, single-file, ES5-style) |
| `generator.js` | Generator de program personalizat + biblioteca de ~70 exerciții cu tag-uri și dovezi științifice. UMD: browser `window.ProgramGenerator` + Node (teste) |
| `test-generator.js` | Teste generator — `node test-generator.js` (957 aserțiuni, inclusiv invarianți pe toate combinațiile; trebuie 0 FAIL) |
| `analytics.js` | Regulile pure (aderență, volum, stagnare, durere, greutate, săptămâna schimbată, ce ține minte antrenorul, progres, rezumate, nutriție, prima pornire). UMD: `window.Analytics` + Node |
| `test-analytics.js` | Teste reguli — `node test-analytics.js` (707 aserțiuni pe date fixe; trebuie 0 FAIL) |
| `coach.js` | Antrenorul: regulile care hotărăsc ținta de azi (programul de 8 săptămâni la exercițiile de bază, progresia dublă la accesorii, fără greutate, pasul de greutate pe echipament, sub minimul de repetări, durere, felul zilei, stagnare). Funcții pure, UMD: `window.Coach` + Node. `index.html` doar adună starea (jurnal, săptămâna, ciclul, echipamentul din `EXERCISE_DB` prin `exEquip`) și cheamă `Coach.*` prin `getRecommendation` / `getAccessoryRec` & co. |
| `test-coach.js` | Teste antrenor — `node test-coach.js` (fiecare regulă pe rând + invarianți pe toate combinațiile: greutatea nu scade în afara săptămânii ușoare, nu crește sub minimul de repetări, crește doar cu pasul exercițiului; trebuie 0 FAIL) |
| `test-antrenor.js` | Verificările antrenorului — `node test-antrenor.js` (Playwright + Chromium; aplicația adevărată cu jurnale fixe, ziua fixată pe 3.12.2026: săptămânile 1–8, „cât de greu a fost”, săptămâna ușoară, ciclul 2, durere, energie, accesorii, fără greutate, sub minimul de repetări, aparate și cablu; trebuie 0 FAIL) |
| `test-seturi.js` | Verificările seturilor — `node test-seturi.js` (Playwright + Chromium; „+ set” / „− set”, ștergerea unui set salvat, „Pune-l la loc”, în română și engleză; `SHOTS=dosar` salvează și capturi; trebuie 0 FAIL) |
| `sw.js` | Service worker — HTML-ul și scripturile proprii rețea-întâi (limită 3 s), fonturile și imaginile cache-first |
| `i18n-en.js` | Dicționarul RO→EN (`window.I18N_EN`, ~4 500 de intrări), încărcat doar când limba e engleza |
| `fonts/` | Atkinson Hyperlegible Next (SIL OFL), pus în aplicație ca să meargă fără internet |
| `icons/` | Iconițele PNG (192/512/maskable/apple-touch/favicon) |
| `privacy.html` | Pagina de confidențialitate (RO + EN) |
| `design/` | Planul, deciziile și prototipul designului (nu se încarcă în aplicație) |

## Reguli CRITICE de dezvoltare

1. **La ORICE modificare user-visible: bump `CACHE` în sw.js** — format `fitness-vNN-slug`. Fără bump, userii nu primesc update-ul.
2. **Validare JS după editare** (fișierul are 2 script-uri; îl validăm pe cel principal):
   ```bash
   node -e "const fs=require('fs');const html=fs.readFileSync('index.html','utf8');const s=html.indexOf('<script>',html.indexOf('generator.js'));const e=html.lastIndexOf('</script>');new Function(html.substring(s+8,e));console.log('JS OK')"
   ```
3. **După modificări în generator.js**: `node test-generator.js`. **După modificări în analytics.js** (sau în ce îl folosește): `node test-analytics.js`. **După modificări în antrenor** (`coach.js` sau ce îi dă date: `getRecommendation`, `getAccessoryRec`, durere/energie, cicluri, deload): `node test-coach.js` și `node test-antrenor.js`. Regulile antrenorului se schimbă în `coach.js`, cu test în `test-coach.js`; în `index.html` rămân doar adaptoarele. Regulile noi se scriu întâi ca funcții pure în `analytics.js`, cu teste, și abia apoi se leagă de ecran.
4. **Test vizual**: viewport mobil 375 px (și 320 px), deschis + închis, română + engleză. Curăță SW + cache înainte (unregister + caches.delete + localStorage pregătit). În panoul de browser ascuns ResizeObserver, animațiile și derularea lină NU rulează. Testează și elementele condiționale (deload, cartonașe, prima pornire de la zero, programul standard și unul generat).
5. **Editările cu Python** (fișier mare): heredoc `python << 'EOF'` cu `io.open(...,encoding='utf-8')`; atenție la escaping backslash în onclick-uri generate.
6. **Programul owner-ului e „grandfathered"** — user cu date și `legacy_program` = '1', fără `custom_program` → programul standard scris în index.html. NU-l strica niciodată. Un om nou nu-l mai poate primi (prima pornire face mereu un program din răspunsuri).
7. **Formatul datelor nu se schimbă** fără plan și „da"-ul ownerului. Ce e nou se adaugă lângă (chei noi), nu în loc.
8. **Cronometrul de pauză (sunetul cu ecranul stins, v119–v124) nu se atinge ca logică** — vezi „Pauza dintre seturi".
9. **Text nou în interfață → traducere în `i18n-en.js`** în același commit (vezi „Engleza").

## Modelul de date (localStorage)

- `fitness_jurnal_v1` = `{version:1, rows:[]}` — rânduri cu `type`:
  - `antrenament` {date(dd.mm.yyyy), day(LUNI..), exercise, set, reps, kg, note('PR:tip' la record)}
  - `checklist` / `dimineata` / `rir`(easy|ok|hard) / `exnote` — {exercise, note}
  - `rating` {exercise:'energy'|'sleep', note:'1'-'10'}
  - `skip` {exercise, note:motiv} — exercițiu sărit azi (dedup dată+exercițiu; `skipData` per zi)
  - `ratenote` {exercise:'energy'|'sleep', note:text} — notă liberă la starea zilei (apare în export)
  - `durere` {exercise:zonă (`Analytics.PAIN_ZONES`), reps:intensitate 0–10, note:text, ex:exercițiul} — o notă pe zonă și zi (v131; în v130 era una pe zi)
  - `masuratoare` {weight, waist, neck, hip, chest, biceps, thigh, calf, note}
- `custom_program` = output-ul `generateProgram()` (exercises/schedule/morningRoutines/nutrition/checklist/ghid/meta) — aplicat la load peste definițiile statice
- `user_profile` = {sex, age, height, weight, experience, equipment, hasBara, days, goal, morningRoutine, name}
- `app_theme` = tema de culoare ('' = Bleumarin / mare / padure / maslin / pamant / visina / liliac / ardezie / contrast; lista `THEMES`) · `app_mode` = 'light' | 'dark' | 'auto' (ca telefonul) — aplicate de snippet-ul din `<head>` + `applyTheme()` / `applyMode()`; graficele și imaginile desenate folosesc `themeAcc()` / `themeAcc2()`
- `legacy_program`='1' = grandfathered · `program_cycle_start` = deload/cicluri · `manual_deload_until` = deload acceptat
- Poze de progres: IndexedDB `fitness-photos` · FSA handle (desktop): IndexedDB `fitness-fsa` · Snapshot-uri auto (7 zile): IndexedDB `fitness-snapshots` (tot localStorage-ul, cheie = data ISO)
- `show_morning` = '0' ascunde rutina de dimineață pe Azi (comutatorul „Dimineața” din Setări, `morningShown()`/`toggleMorningShown()`; per device, nu atinge programul, jurnalul sau seria)
- `nutrition_targets` = {kcalMin,kcalMax,meals,regime:'none'|'if16'|'if19'|'omad',protMin,protMax} țintele de nutriție (v130; din v149 se pun în Nutriție → „Țintele mele”, cu modul avansat) · `target_overrides` / `stag_dismiss` / `missed_dismiss` = intervalele temporare de repetări, stagnările amânate, zilele ratate refuzate (v131) · `kcal_advice_until` / `energy_ok` = propunerea de calorii amânată, „Mă simt bine azi" (v135)
- `bar_weight` = greutatea barei pt. calculatorul de discuri (20 implicit; din v162 doar copia primei bare din `gear_load`, pentru versiunile vechi)
- `gear_load` = {bars:[{id, name, kg}], handle: kg mânerul unei gantere cu discuri | 0 gantere fixe | null nu știm, plates:[discurile pe care le are omul, câte o pereche]} (v162; `Analytics.gearClean` la citire, fără cheie = o bară din `bar_weight` și discurile obișnuite 25…1,25; în backup) · `ex_bar` = {numele exercițiului: id-ul barei} bara aleasă pe exercițiu (v162; în backup)
- `gear_places` = {list:[{id ('sala' sau 'lN'), name, gear:{bars, handle, plates}, exBar}], active:{id, until:'aaaa-ll-zz'} | null} celelalte locuri decât Acasă și locul ales (v165; `Analytics.placesClean` la citire, „La sală” există mereu; în backup)
- `plan_undo` = {ts, msg, keys} ultima schimbare din Plan: mesajul antrenorului + copia cheilor `PLAN_KEYS` dinaintea ei („M-am răzgândit", v144; expiră după 48 de ore; nu intră în backup) · `user_profile.goalPicked` = obiectivul ales din Plan la programul standard
- `adv_mode` = '1' → modul avansat: cifrele ascunse din Progres apar (v147; în backup)
- `ask_rate` = '0' → Azi nu mai întreabă de somn și energie (v150; în backup; comutatorul „Întreabă de somn și energie” din Setări)
- `scale_days` = [0..6] zilele de cântar (0 = luni; v149; lipsă = luni și vineri; în backup) · `prot_dots` = {d: data, n} bulinele de proteină de azi (doar pe telefon) · `kcal_advice_last` = {a:'da'|'nu', dir} răspunsul la ultima propunere despre mâncare (în backup) · `user_profile.sex` poate fi 'N' („Nu spun") · `user_profile.bodySet` = 1 datele de corp confirmate / 0 de cerut la Nutriție
- `rez_read` = {cheie: data citirii} rezumatele citite (v148; cheia e `aaaa-ll` pentru o lună, `pN` pentru N luni de la primul antrenament; în backup) · `rez_mode` = 'lung' → rezumatul se deschide pe o singură pagină
- `coach_care` = [{id, kind:'pain'|'lovit'|'racit'|'echip', zone, lvl 1–5, since, dur:'azi'|'zile'|'sapt'|'nustiu', from, ask, asked, days, wk, cut, ts}] ce ține minte antrenorul mai multe zile (v146; în backup; `Analytics.careClean` la citire)
- `week_plans` = {luneaISO: {st:[7 × 0 pauză | 1 antrenament | 2 fără echipament], days:[7 × null | {k: cheia antrenamentului sau `~scurt`, bw}], from, hold, ts}} săptămânile schimbate din Plan → „Zilele mele” (v145; `hold` = săptămâna se reia) · `workout_time` = '30' → doar exercițiile de bază (v145)
- `training_days` = {days:[0..6], bw:[zilele obișnuite fără echipament, v145]} zilele de antrenament alese (0=Luni) · `training_days_temp` = {days, until:'yyyy-mm-dd'} excepție temporară care expiră singură
- Dedup: `addRow()` șterge rândul existent cu aceeași cheie (vezi `mergeRemote key()`)

## Arhitectura logică (în index.html, dacă nu scrie altfel)

### Antrenorul: țintele unui exercițiu

- `getRecommendation(ex, week, plannedSets)` (exerciții de bază) și `getAccessoryRec` (accesorii, progresie dublă cu ținte explicite) sunt AMBALAJE: baza (`_getRecBase` / `_getAccBase`) → durerea (`painAdjustRec` / `painAdjustAcc`) → felul zilei (`energyAdjustRec` / `energyAdjustAcc`). Fiecare strat pune motivul în `whyList` (cu `undo` {label, fn}), arătat de `openWhySheet()`.
- Progresia pe 8 săptămâni: 1–2 bază, 3–4 +repetări, 5–6 +kg, 7 = +1 set la TOATE exercițiile de bază ale zilei (`aziAddSetIdx` = obiect cu indexurile, `effectiveSets(e,ei)`), 8 = deload (~70 % din seturi, `aziDeloadDay`). Modulată de „cât de greu" (rândul `rir`: easy → urcă, hard → consolidează). Din ciclul 2 (`laterCycle(ref)`): săptămâna 1 = revenire (greutățile dinainte de deload), săptămâna 2 crește deja; etichetele prin `weekFocus(week, later)`.
- În cod steluța e `e.star`; în interfață se spune „de bază", restul „accesoriu". Fără greutate (kg = 0) progresia e pe repetări (`bwRecommendation`).
- `getLastPerformance(ex, excludeDate)` EXCLUDE ziua curentă (stabilitate în timpul antrenamentului) și ședințele de DUPĂ data aleasă; la fel `getLastRIR`, `detectStagnation`.
- **Deload-ul și zilele ușoare nu intră în calcule:** seturile salvate în deload poartă `dl:1`, cele dintr-o zi ușoară `lt:1`; `isDlRow` le scoate de la ținte, „cât de greu", stagnare și tendință (`normalRows`: contează doar dacă nu există altă ședință) și nu se mai întreabă „cât de greu". `migrateDeloadFlags()` la pornire și după `mergeRemote`.
- În antrenament primul set vine completat cu ȚINTA DE AZI (`sessTargetNums`; interval „8-10" → capătul de jos), seturile următoare copiază setul salvat înainte. Seturi în plus: `extraSets[data|exercițiu]` (`plannedSets` = seturile din plan, fără ele). **Din v161:** „− set” (`sessDropSet`, doar cât setul adăugat e gol, `canDropSet`) și „Șterg setul N” la corectarea unui set salvat (`sessDelSet`: seturile de după coboară cu un loc, ca să nu rămână găuri; dacă nu mai rămâne niciun set, pleacă și „cât de greu” de azi; „Pune-l la loc” = `sessDelSetUndo`, până la următorul set salvat sau alt exercițiu). Verificat de `test-seturi.js`. Exercițiile „doar azi": `customExercises['dd.mm.yyyy|zi']` (`customFor()`), păstrate două zile în `custom_extras`.
- Corectarea unui set (`saveSet(keyEnc,setNum,ei,isEdit)`): fără „cât de greu" și fără „complet"; pauza pornește doar dacă setul corectat era ultimul salvat azi (`isLatestSavedSet`, după `sts` = momentul primei salvări), în ultimele 10 minute. Următorul exercițiu = `nextOpenEx`.
- **Ciclurile:** `getCycleInfo()` — săptămânile încep LUNEA (luni–miercuri → lunea aceea, joi–duminică → lunea următoare); trece prin `Analytics.cyclePos` cu `heldMondays()` (săptămâna fără niciun antrenament întreg se reia, lotul 5). `getProgramWeek(refDate)`, `getCurrentCycleStart()`.
- **Durerea:** rândul `durere`, unul pe zonă și zi. `Analytics.activePains` (ultima notă pe zonă, ≤ 7 zile) + `Analytics.painAffects` (zonă → mișcări încărcate, `PAIN_LOAD`): 4–6/10 → aceeași greutate și repetări (`pain_hold`), 7–10 → la fel + recomandarea de înlocuire; „mergi la medic" după ≥ 14 zile. `activePainsNow()` e memorat pe `_storeVer` (crește în `saveStore`). În interfață durerea se spune în trepte 1–5 (= 2/3/5/7/9), prin „Spune-i antrenorului" (lotul 6).
- **Felul zilei (v140):** `Analytics.dayModeAuto` (somn sau energie ≤ 4 → `mentii`, amândouă → `usor`, altfel `normal`); alegerea omului = rândul `daymode` (`setDayMode`, `clearDayMode`), `dayMode()` = ales sau propus. Ușor = 90 % din greutate + un set mai puțin la cele de bază (`aziLightDay`); Pauză = ținte neschimbate, ziua contează ca activă la serie, iar la aderență rămâne planificată (decizie asumată). `Analytics.easyDays` ≥ 3 în 14 zile → `checkFatigueDeload()` propune săptămâna ușoară. `_recOtherDay` oprește regula când se socotesc alte zile decât azi.
- **Stagnarea:** `Analytics.longStagnation` (cel mai bun 1RM Epley din ultimele 6 săptămâni ≤ cel anterior + 2 %; `idle` = ≥ 14 zile fără ședință) → `Analytics.stagnationAdvice` (săptămână ușoară sau interval nou de repetări pe 3 săptămâni) + `stagnationCauses`. Intervalul temporar = `target_overrides` (`applyTargetOverrides`, `overrideStop`; în deload se prelungește: `pauseOverridesInDeload`, `Analytics.extendOverride`). `detectStagnation` (2 ședințe) rămâne doar pentru propunerea de deload. Deload acceptat: `acceptManualDeload` ține până la `Analytics.deloadEnd`; `deloadStop()`.
- **Ziua nefăcută:** `Analytics.missedDays` (zi activă din săptămâna curentă, fără seturi și fără „sar azi", al cărei antrenament nu s-a făcut în altă zi), cu `since` = `programSince(rows)`: zilele dinainte ca programul să existe nu sunt nefăcute. **Antrenamentul mutat (v155):** `Analytics.weekMoves` recunoaște antrenamentul unei zile făcut în altă zi a aceleiași săptămâni (după exerciții, prin `planDoneInfo`; `weekMovesFor(luni, program)` în index.html). Rândurile rămân pe data în care s-au făcut; doar afișarea le leagă: pe Azi ziua aleasă arată antrenamentul făcut în ea (`autoDayFor` în `setWorkoutDate`), ziua sărită spune unde s-a făcut (`aziMovedTo`, bulina estompată `i.moved` în banda săptămânii), iar în Plan rândurile și pagina zilei spun „făcut miercuri” / „antrenamentul de marți”. **Ce propune antrenorul (v157):** `Analytics.missedPlan` = cele trei reguli aprobate de owner: `full` = o zi liberă de azi încolo fără antrenament pe aceiași mușchi în ziua dinainte/de după (≈ 48 h; mușchii = grupele exercițiilor de bază, `exDayGroups`) → toată ziua; `spread` = altfel, exercițiile de bază ale zilei sărite, câte 2 seturi, la sfârșitul antrenamentelor rămase (cel mult 2 pe zi, întâi pe zilele cu alți mușchi; `missedSpread` le pune în `customExercises`); `skip` = săptămâna ușoară sau nimic rămas → „mergi mai departe”. Cartonașul: `missedCandidate` → `missedPlanFor` → `missedCardHtml`.
- **Tras / împins:** `pullPushClass`; sub 1:1 pe proiecție → `ppFixCandidate` / `ppAdd` propune 2–4 seturi pentru azi (nu în deload, nu pe o zonă dureroasă).
- **Caloriile:** `Analytics.kcalAdvice` (trend pe 21 de zile, ≥ 6 cântăriri pe ≥ 14 zile, zone `KCAL_ZONES`, ±150 kcal ≈ o gustare, cu limită de jos); răspunsul și pauza de 14 zile: `kcal_advice_until`, `kcal_advice_last`. Ecranul e în Nutriție (lotul 9).
- „Propunerile antrenorului" oprite (`coach_tips` = '0', `coachTipsOn()`) ascund propunerile, nu regulile din spatele țintelor.

### Analizele (analytics.js)

- Aderența: `Analytics.adherence` = efectuate / planificate pe ACEEAȘI perioadă, doar exercițiile de forță (`isRIRRelevant`), zilele active din programul de acum.
- Volumul pe mușchi: `buildWeeklyVolume` + `plannedRemainingEntries()` (proiecția săptămânii în curs; verdictul `volJudged` se dă pe proiecție), banda 10–20 seturi; exportul folosește același motor.
- Greutatea: `Analytics.weightTrend` (media pe 7 zile + regresie pe 28 de zile), `weightPath` / `weightVerdict` (lotul 9). Procentul de grăsime: `Analytics.navyBF` (nu se poate estima cu sexul „Nu spun").
- Notele vechi: `migrateDayNotesStore` (idempotentă; atinge doar notele dinainte de 05.11.2026).
- Rândurile venite din afară (import, sincronizare) trec prin `sanitizeRows` (dată strictă dd.mm.yyyy, numere ca numere).

### Pauza dintre seturi (NU se atinge ca logică)

- Cronometrul e pe termen (merge și în fundal); modul „alege antrenorul" = 90 s la izolări / 150 s la cele de bază.
- **De ce e complicat sunetul:** One UI 9 = Android 17 are „Background Audio Hardening": orice sunet cu ecranul stins e TĂCUT dacă aplicația nu are activitate vizibilă sau serviciu media în prim-plan. Web Audio singur e mut în fundal; o pistă `<audio>` lungă cu notificare media merge, dar oprește muzica altor aplicații.
- Ce face aplicația: melodia se programează în AudioContext la ora de final (`scheduleRestBeep` / `cancelRestBeep`); cu „Sună și cu ecranul stins" (`rest_timer_bg`, OPRIT implicit) pornește și pista media (`startBgTrack`), audibilă din prima secundă; cu ecranul stins și fără pistă, programarea Web Audio se anulează, ca finalul să cânte prin `playBeep` ca înainte. „Ecranul rămâne aprins" (`keep_screen`, OPRIT implicit) = Wake Lock cât ține antrenamentul (`wakeAcquire` / `wakeRelease`) — singura cale care nu atinge muzica. Proba de 10 s (`testRestAlarm`) și jurnalul alarmei (`rest_diag`, `restDiag`) sunt în Setări → Pauza dintre seturi.
- Soluția completă (sună cu ecranul stins fără să oprească muzica) = aplicația nativă cu alarmă exactă; vezi „Lansarea".

### Ghidul, video și înlocuirile

- Ghidul unui exercițiu: `openGuideByName(nameEnc, exDay)` / `openMorningGuide`; `guideDay` se resetează în `closeGuide`. Butonul video caută pe YouTube cu o interogare precisă în engleză per exercițiu (câmpul `yt` din `EXERCISE_DB` și din `MORNING_GUIDES`), prin `setGuideVideo(q)`. Deasupra butonului, rândul „În clip, verifică: …” (câmpul `ghid.vezi` din `EXERCISE_DB`, `vezi` în `MORNING_GUIDES`; din v153) spune ce trebuie să se vadă ca să fie aceeași variantă. **Nu alegem clipuri sau canale fixe** (hotărârea ownerului, 3 dec 2026: ar părea că promovăm pe cineva), iar desenele proprii au fost lăsate deoparte (risc de greșeli și de aspect neserios). **La exercițiu nou → adaugă `yt` și `ghid.vezi` (testul cere ambele); la exercițiu pe bancă → scrie unghiul în `ghid.start`.**
- Înlocuirea e PE ZI: `exercise_swaps` cu chei `exDay|NumeOriginal` (`swapExercise`, `swapForSlot`, `swapOriginalByDay`, `daysWithExercise`); alternativele exclud doar exercițiile din ziua aleasă. Cele de dimineață: `morning_swaps` + `MORNING_SWAP_POOL` (`applyMorningSwaps()` la pornire). Numele exercițiilor NU se redenumesc: istoricul e pe nume.
- Generatorul: split-uri pentru 2–6 zile (`buildSplit`, `SPLITS`), `allowedDays(equipment)` (fără echipament: 2–4), fără dubluri între zile (`pickExercise`), variante mai ușoare pentru începători (`regressionOf`, `morningFor`), sexul 'N' socotit la mijloc. Programele NU se reinventează în index.html: orice plan nou trece prin `generateProgram(profile)`.

### Datele, copia de siguranță, sincronizarea

- Un rând nou înlocuiește rândul cu aceeași cheie (`addRow`, `rowKey`); ștergerile lasă urme pentru sincronizare (`markDeleted`, `store.deleted`, curățate după 90 de zile).
- Copia (`buildBackup`): jurnalul + setările din `BACKUP_KEYS` (importul restaurează doar din această listă) + pozele de progres (`photos`, dacă `backup_photos` ≠ '0'; la import se ADAUGĂ, niciodată nu șterg). Android blochează partajarea de fișiere din PWA → se descarcă `fitness-data dd.mm.yyyy.json`.
- Plasa de siguranță: o copie pe zi, 7 zile, în IndexedDB `fitness-snapshots` (`maybeAutoSnapshot`); supraviețuiește „Iau totul de la capăt". `requestPersistentStorage()` cere păstrarea permanentă a datelor.
- Sincronizarea prin fișier (FSA) e doar pe desktop și nu duce pozele.
- Sesiunea începută înainte de miezul nopții rămâne pe ziua de ieri.

### Engleza

- Traducere la AFIȘARE, nu în date. `window.APP_LANG` vine din snippet-ul din `<head>` (cheia `app_lang`); `i18n-en.js` se încarcă doar în engleză. Motorul `I18N.T(s)`: potrivire exactă → numere normalizate `{#}` → fragmente la granițe de cuvânt (doar chei de minim 4 caractere, cu o singură excepție: „joi”; cheile nu încep cu punctuație). Un MutationObserver traduce textul și `placeholder` / `title` / `aria-label` la inserare; `confirm` / `alert`, textul desenat pe imagini și notificările sunt împachetate.
- Elementele cu `data-noi18n` nu se traduc: tot ce scrie omul (nume, note) stă în `<span data-noi18n>`.
- `Date.toLocaleDateString('ro-RO')` FĂRĂ opțiuni rămâne cheia de dată dd.mm.yyyy — nu o schimba.
- Propozițiile compuse din bucăți se scriu ca `<span>`-uri separate, ca fiecare bucată să aibă cheia ei.
- La test, golește cache-ul service worker-ului, altfel rămâne dicționarul vechi.

### Actualizarea și service worker-ul

- `sw.js` servește HTML-ul ȘI scripturile proprii rețea-întâi (`netFirst`, limită 3 s), ca toate să fie din aceeași versiune; șterge doar cache-urile `fitness-*`.
- Versiunea nouă se anunță prin butonul plutitor `#updateBanner`; dacă omul revine în aplicație după ≥ 1 minut, fără antrenament și fără fereastră deschisă, se aplică singură.

### Accesibilitate

- `a11yModalWatch`: cât e deschisă o fereastră sau o foaie, fundalul e `inert` și focusul e gestionat (`_modalCarry` pentru foi înlănțuite); Escape închide.
- `a11yEnhance`: orice element cu `onclick` care nu e buton primește `role=button` + `tabindex`. Butoanele doar cu desen au `aria-label`; comutatoarele au `aria-pressed`.
- Zoom-ul cu două degete e oprit (elementele fixe se decalau).

## Dovezi științifice (auditate 2020-2025)

Biblioteca și sfaturile citează studii reale: Maeo 2021/2023 (leg curl șezând, triceps overhead), Kassiano 2023/2025 (gambe stretch, biceps incline/preacher), Plotkin 2023 (hip thrust≈squat), Rodríguez-Ridao 2020 (înclinat 30°), Morton 2018 + Helms/Whittaker/Garthe/Schoenfeld/Hall (nutriție), Singer 2024 (pauze), Pelland 2025 (volum). NU exagera stretch-ul (tiebreaker, nu multiplicator).

## Istoricul pe scurt (pentru cine citește commit-uri vechi)

v54–v97 „Pro HUD" → v98 „Atelier" → v106–v112 „Caiet de sală" + „Nivelul următor" → v116–v118 auditul de bug-uri → v119–v124 sunetul pauzei → v126–v128 video precis și înlocuirea pe zi → v130–v138 analizele din `analytics.js` (aderență, volum cu proiecție, stagnare, durere, calorii, tras/împins) → v139 deload-ul nu intră în calcule → v140 felul zilei → v141–v151 „Registru bleumarin". Aspectul și numele de clase din versiunile dinainte de v141 nu mai există; logica descrisă mai sus a rămas.

## Lansarea (următoarea fază, nefăcută)

Amânate de owner sau în așteptarea deciziei lui: numele aplicației (blocant), numele entității și e-mailul de contact din `privacy.html`, monetizarea.

1. **Nume aplicație** — cu ownerul; apoi titlul din index.html și manifest, iconița.
2. **Aplicația hibridă (Capacitor), NU TWA** — decizia ownerului din 20 oct 2026 (un TWA rulează tot în Chrome, deci alarma ar rămâne mută pe Android 17). Planul pe loturi N0–N5: `../PLAN-aplicatie-nativa.md` (folderul părinte). Aceleași fișiere web împachetate în `native/`, alarma pauzei = notificare locală exactă, export prin Filesystem + Share. Tot ce e nativ stă după `NATIVE.on`; PWA-ul rămâne neschimbat.
3. **Play Console** — cont de developer, listing (capturi la 375 px, descriere), data safety = „no data collected", chestionarul de conținut.
4. **După lansare:** reclame doar în aplicația nativă, teste cu utilizatori noi.

Rămase deschise din evaluarea v140 (2 dec 2026): video-ul e o căutare, nu un clip ales; logica antrenorului din index.html n-are teste automate proprii (doar regulile din `analytics.js`).
