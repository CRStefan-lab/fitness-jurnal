# Plan: mutarea designului „Registru bleumarin" în aplicația reală

Scris pe 3 decembrie 2026. Stare: **APROBAT de owner pe 3 decembrie 2026.** Ritm hotărât: un lot pe rând; după fiecare lot, ownerul încearcă versiunea pe telefon înainte de lotul următor.

## De unde pornim

- Aplicația reală este la **v140** (`fitness-v140-felul-zilei`), pe GitHub și live. Nimic din designul nou nu e în ea.
- Designul nou există ca prototip funcțional: https://claude.ai/artifact/UPbYT3zDnqay7iZth4SA1N
  (sursa: `design/prototip-registru-bleumarin.html` în repo; copie și în Drive, la `design-registru-bleumarin/prototip/`).
- Toate deciziile luate cu ownerul sunt în `design/DECIZII-design.md` (în repo; copie în Drive).
- Ownerul a spus pe 3 decembrie: „facem mutarea, îmi plac toate".

## Reguli pentru toată mutarea

1. **Un lot = o versiune live.** Fiecare lot se construiește, se testează (testele automate + parcurgere în browser, pe scenarii pregătite), se urcă pe `main`, iar ownerul îl încearcă pe telefon înainte de lotul următor.
2. **Datele rămân neatinse.** Niciun lot nu schimbă felul în care sunt păstrate antrenamentele. Ce e nou se adaugă lângă, nu în loc.
3. **Întâi haina, apoi ferestrele.** După lotul 1 toată aplicația arată în stilul nou, ca să nu existe ecrane vechi lângă ecrane noi.
4. **Nu reinventăm ce există.** Împărțirile pe zile, calculul caloriilor, înlocuirea exercițiilor, sfatul de calorii, „felul zilei" și cronometrul de pauză rămân cele din aplicație; primesc doar fața nouă.
5. **Engleza merge cu fiecare lot** (dicționarul `i18n-en.js`), nu la sfârșit.
6. **Funcțiile noi** (marcate mai jos) primesc teste în `test-analytics.js` înainte de a fi legate de ecran.
7. Înainte de lotul 1: etichetă în git („inainte-de-registru") și o copie de siguranță făcută de owner din aplicație.

## Loturile

| Lot | Versiune | Ce se mută | Funcții noi |
|---|---|---|---|
| 1 | v141 | **Haina nouă:** culorile, fontul Atkinson Hyperlegible Next (pus în aplicație, ca să meargă fără internet), butoanele, rândurile, fără emoji. Cele 9 teme × deschis / închis / ca telefonul, în Setări → Culori. | — |
| 2 | v142 | **Azi:** data și banda săptămânii, cerul zilei, „Antrenorul propune", „De ce așa?" / „Aleg eu", „Spune-i antrenorului", blocurile Dimineața și Antrenamentul, „Țin minte". Dimineața pe ecranul ei. | cerul zilei (desen) |
| 3 | v143 | **Antrenamentul:** lista, ecranul unui set (plus/minus, tastatură), pauza, „a fost greu?", graficul „ultimele dăți", ecranul de final cu recorduri. Seturi în plus, exerciții adăugate, corectarea unui set. | — |
| 4 | v144 | **Plan, partea 1:** „Antrenorul tău", propoziția-rezumat, „Stabilești cu antrenorul" (obiectiv, zile, echipament, exerciții cu înlocuire de tot), cele 8 săptămâni și săptămâna pe zile. | „M-am răzgândit" |
| 5 | v145 | **Plan, partea 2:** săptămâna schimbată (antrenament / fără echipament / pauză pe fiecare zi), timp pe antrenament, antrenamentul scurt de tot corpul, săptămâna scurtă se reia. | toate |
| 6 | v146 | **„Spune-i antrenorului" cu durată** și „Ți-a trecut?" pe Azi și în Plan; problema rămâne valabilă zilele următoare. | toate |
| 7 | v147 | **Progres:** propoziția, cele trei cifre, exercițiile cu săgeată, pagina exercițiului, calendarul pe luni, „Corpul", „Repere". Cele avansate se ascund. | „pe loc → îl schimb" |
| 8 | v148 | **Rezumatul lunii,** în ambele forme (pe pagini și pe o pagină), cu comparațiile desenate; anunț la „Țin minte"; lista rezumatelor care urmează. | toate |
| 9 | v149 | **Nutriție ușoară:** datele de corp la prima deschidere („sex biologic"), cele trei repere, „De ce așa?", „Cifrele mele", cântarul în zilele alese de om, drumul greutății cu vorba antrenorului. | reperele, zilele de cântar |
| 10 | v150 | **Setări noi** (lista scurtă), **modul avansat** (strânge ce am ascuns) și **prima pornire** din aceleași întrebări ca rândurile din Plan. | modul avansat |
| 11 | v151 | **Verificare de la cap la coadă:** engleza, temele închise, telefon mic, cititor de ecran; `CLAUDE.md` adus la zi. | — |

## Ce e cel mai delicat

- **Lotul 3, cronometrul de pauză.** Sunetul cu ecranul stins a fost greu de obținut (v119–v120). Ecranul se schimbă, logica sunetului nu se atinge.
- **Lotul 5, săptămâna schimbată.** Atinge felul în care aplicația socotește ce antrenament urmează. Se scrie întâi ca funcții testate separat.
- **Lotul 1, fontul.** Trebuie adus în aplicație ca fișiere (licență liberă, SIL OFL), altfel nu apare fără internet.

## Ce rămâne de hotărât pe drum (nu blochează începutul)

- Întrebarea despre experiență la prima pornire (aplicația de azi o pune deja).
- „Nu spun" la sexul biologic: rămâne sau se scoate.
- Numele internațional al aplicației, pagina de confidențialitate, varianta pentru Play Store (planul separat `PLAN-aplicatie-nativa.md`).
- Monetizarea, omulețul și animațiile exercițiilor: amânate de owner.

## Jurnalul loturilor

**Schimbare de ritm (2 dec 2026): ownerul a hotărât „publicăm când terminăm tot".** Loturile se construiesc și se verifică pe rând, fiecare cu commit-ul lui pe ramura de lucru, fără push; publicarea (push pe `main`) se cere o singură dată, la sfârșit.

**Lotul 1, v141 (`fitness-v141-registru-haina`), 2 dec 2026 — construit și verificat.**

- Etichetă git `inainte-de-registru` pe v140 (commit 7291525).
- Stratul CSS „REGISTRU BLEUMARIN, lotul 1" e ULTIMUL în `<style>`; de aici încolo se modifică acolo. Tokenii vechi (`--bg/--s1/--s2/--s3/--bd/--text/--muted/--acc…`) sunt redefiniți pe fiecare culoare × luminozitate, cu formula din prototip (`tokens()`), plus cei noi: `--band`, `--line`, `--ink`, `--warm`, `--sun`, `--seg`, `--outer`.
- O singură culoare de accent: `--green/--purple/--blue/--orange` = accentul, `--red` = cerneala, `--amber` = singura notă caldă. Fără umbre și gradienți; butonul plin are raza 8, restul sunt pastile cu contur.
- Fontul: Atkinson Hyperlegible Next (variabil, 2 fișiere în `fonts/`, licența OFL alături); Barlow scos. `--fd` = `--fb`.
- Culori: `app_theme` = '' (Bleumarin) / mare / padure / maslin / pamant / visina / liliac / ardezie / contrast; temele vechi se mută singure pe cea mai apropiată (snippet-ul din `<head>`). Luminozitate: `app_mode` = light (implicit, și pentru cine era pe întunecat) / dark / auto; pe `<html>` stă mereu `data-mode="light|dark"` (rezolvat).
- Emoji: scoase din interfață (butoane, notificări, obiective, realizări = iconițe desenate `ACH_I`, „cât de greu" = Ușor / Potrivit / La limită). Au rămas DOAR în textul exportului pentru AI. Etichetele din programele salvate se curăță la afișare (`EMO_ALL_RE`).
- Engleza: +72 de intrări (variantele fără emoji ale cheilor + textele noi).
- Verificat: 950 + 188 teste, parcurgere în browser la 375 și 320 px (Azi, antrenament, Plan, Progres, Nutriție, Setări), deschis / închis, Vișină, Contrast închis, engleză; fără derulare pe orizontală, fără erori.
- Nefăcut în lotul 1 (vine în loturile lor): cerul zilei, textele noi de pe Azi (inclusiv cardul „Ai ratat…"), ecranul nou de Setări.

**Lotul 2, v142 (`fitness-v142-registru-azi`), 2 dec 2026 — construit și verificat.**

- Azi are locuri fixe (`renderToday`): data + rotița (antetul vechi e ascuns pe Azi prin `body.on-azi`), banda săptămânii (`aziWeekHtml`, litere + punct; săgețile apar doar când ai răsfoit altă săptămână), cerul zilei (`SKY.scene`, după oră și felul zilei; deload = lac liniștit), „Antrenorul propune" / „Ai ales tu" cu o singură frază (`aziSentence`), somn și energie ca 5 buline (`aziRate`: bulina i = nota 2i din 10, formatul datelor e același), „De ce așa?" / „Aleg eu" (panouri pe loc, `aziToggle`), „Spune-i antrenorului" (`openTellCoach`: durere → foaia de durere, febră musculară → mențin, răceală → pauză, oboseală → ușor, puțin timp → accesoriile se sar cu motivul „Fără timp", altceva → nota zilei), un singur card de antrenor (`aziCardHtml`), blocurile Dimineața (cald) și Antrenamentul (rece), opțional „Obiectivele mele" (`show_goals`, oprit implicit, comutator în Setări), „Țin minte" (`aziMemItems`: dureri active, felul ales, nota, săptămâna ușoară, intervale temporare, recorduri și „la limită" din ultimele 7 zile, măsurători, copie de siguranță, sincronizare, instalare; trei la vedere + „Tot (N)") și „Altă zi" jos.
- Partea de calcul a vechiului `renderToday` e `aziCtx()` (neschimbată). Exercițiile nu mai stau pe Azi: ecranul „Antrenamentul" = `#tab-lista` (`renderLista`, rândurile vechi `ag-row` până la lotul 3), rutina = `#tab-dimineata` (`renderDimineata`, `mornToggle`). Ecranele în care intri ascund antetul (`body.sub-screen`); din ședință te întorci la listă (`closeSession` → `lista`).
- Bannerele de sus nu mai apar pe Azi: conținutul lor e în „Țin minte" (Azi se redesenează când apar).
- Fără „ratat": cardul spune „A rămas nefăcut antrenamentul de …"; butoanele din cardul antrenorului sunt pastile cu contur (singurul buton plin de pe Azi e „Încep" de la Antrenamentul).
- Clase CSS noi cu prefixul `rb-`, în stratul „REGISTRU BLEUMARIN, lotul 2" (ultimul în `<style>`); `--gut` = marginea laterală (20 px, 16 px sub 370 px), `.rb-bleed` = bandă cât ecranul.
- Engleza: +365 de intrări (frazele antrenorului pe fiecare combinație, cerul × ora, etichetele zilelor).
- Verificat: 950 + 188 teste; parcurgere în browser (zi de antrenament, zi de recuperare, pauză, ușor, deload, zi terminată, altă zi, altă săptămână, program generat de la zero, 320 px, închis, Vișină, Pădure, engleză), fără derulare pe orizontală, fără erori, fără text românesc rămas pe ecranele noi în engleză.
- Rămas pentru loturile lor: rândurile listei și ecranul unui set (lotul 3); cântarul nu mai e pe Azi (rămâne în Progres și Nutriție până la lotul 9); „zilele ratate" din Progres → Energie și somn (lotul 7).

**Lotul 3, v143 (`fitness-v143-registru-antrenament`), 2 dec 2026 — construit și verificat.**

- Lista (`renderLista`): rânduri `rb-ex` (`rbListRowsHtml`: iconița echipamentului `rbEqIcon`, nota „4 seturi · +1 repetare", ținta de azi în dreapta; după primul set, ultimul set salvat), „Adaugă un exercițiu" = o foaie cu trei câmpuri (`openAddExercise`, în locul celor trei întrebări pe rând), „Ai nevoie de: …" (`rbNeedTxt`, doar când toate exercițiile rămase sunt din bibliotecă), butonul plin „Începe / Continuă" cu durata.
- Ținta unui exercițiu într-o singură formă: `rbPlanOf(e,ei)` → `{nums, why, note, lead, first}` (peste `getRecommendation` / `getAccessoryRec` / `sessTargetNums`, neschimbate).
- Ecranul unui exercițiu (`renderSession`, tot în `#tab-sesiune`) are trei stări: **setul** (titlu, o propoziție cu ținta, „De ce așa?" / „Cum se face", plăcuțele seturilor + „+ set", o vorbă a antrenorului sau „De ținut minte", graficul „Ultimele N dăți", „Încălzire și detalii", jos banda cu − / + și cifre mari), **pauza** (`sessResting()`: ceasul mare `#ssClk` + bara, −15 s / +15 s, „Urmează", „Sunt gata") și **„cât de greu a fost"** (`rirPromptEx`: trei butoane mari + „Sar întrebarea"). Bara de jos a aplicației e ascunsă în antrenament; jos stau „Spune-i antrenorului" și „Sar exercițiul".
- Cifrele se scriu cu tastatura proprie (`#kpSheet`, `kpOpen/kpKey/kpQuick/kpOk`), nu cu tastatura telefonului.
- Pauza: motorul și sunetul NU sunt atinse. `updateRestTimerDisplay` actualizează în plus ceasul mare și, la final, cheamă `sessRestEnded()` (înapoi la set sau la exercițiul următor). Banda veche `#restTimer` și `#rirPrompt` sunt ascunse în antrenament (CSS); docul `#ssDock` nu mai e folosit. Pauza nu mai pornește după pași, stretching sau mobilitate (`restWorthy`).
- „Anulează": în antrenament nu mai e banda de sus; e „Anulează setul" pe ecranul pauzei (același `undoLastSet`). Recordul apare ca o propoziție cu medalie, nu ca notificare.
- Finalul (`rbDoneHtml`, afișat de `renderLista` cât ziua e gata): cerul, „Gata. …" (o propoziție), trei cifre (seturi, minute, kg), recordurile, „Ce ai făcut" cu săgeată față de data trecută (atingi ca să corectezi), „Țin minte". Cardul vechi „Zi completă" a dispărut.
- „Spune-i antrenorului" deschis din antrenament are întâi rândurile exercițiului (mă doare aici, alt exercițiu în loc, notă). Meniul „⋯" a dispărut: tot ce avea e la vedere.
- CSS: stratul „REGISTRU BLEUMARIN, lotul 3" (ultimul în `<style>`). Regulile vechi `ss-*` și `ag-row` au rămas în fișier, nefolosite de ecranele noi (de curățat la lotul 11).
- Engleza: +153 de intrări. „Pauză" (între seturi) se traduce separat de „Pauză" (zi de pauză).
- Verificat: 950 + 188 teste; parcurgere în browser cu ceasul fixat (salvare → pauză → sfârșitul pauzei → set; ultimul set → întrebare → pauză → exercițiul următor; final; corectare; set în plus; sărit; adăugat; fără cronometru; zi de recuperare; descărcare; zi ușoară; program generat de la zero, cu și fără echipament; altă zi; 320 px; închis; Pădure, Vișină; engleză fără text românesc rămas), fără derulare pe orizontală, fără erori.

**Reparațiile verificate (2 dec 2026), puse peste lotul 3.** Cele două commit-uri din firul de reparații (ziua nefăcută nu apare înainte ca programul să existe; pozele de progres intră în copia de siguranță; cererea de păstrare permanentă a datelor) sunt aplicate pe ramura de design. Traducerile lor sunt în dicționarul mare (nu pe o linie separată). Verificat: 195 + 950 teste și cele 39 de verificări în browser ale firului (textul cardului e cel nou: „A rămas nefăcut antrenamentul de …"). Rândul de ajutor de sub „Importă" primește fața nouă la lotul 10 (Setări).

**Lotul 4, v144 (`fitness-v144-registru-plan`), 2 dec 2026 — construit și verificat.**

- Fila Plan e rescrisă (`initProgram` → `planMainHtml` / `planExHtml` / `planDayHtml`, starea în `planSt`): antet mic „Plan" + rotiță (`body.on-plan`), „Antrenorul tău · ciclul N", propoziția-rezumat (obiectiv, zile, „cam N de minute" din duratele programului), apoi „Stabilești cu antrenorul": Spune-i antrenorului (foaia de pe Azi), Obiectiv, Zilele mele (fereastra existentă; cele trei stări pe zi vin la lotul 5), Echipament, Exercițiile mele. Dedesubt: cele 8 săptămâni (făcute / acum / aleasă, cu ce înseamnă fiecare) și săptămâna pe zile (făcut / azi / urmează / pauză; fără „ratat"). Sub-ecranele ascund antetul (`body.plan-sub`); sub-navigarea „Săptămâna / Exerciții" nu mai apare (fila Ghid a rămas în cod, se curăță la lotul 11).
- **O zi din plan:** ce te așteaptă (ținta de acum pentru săptămâna în curs, prin regulile antrenorului fără energia de azi; „ținta se stabilește atunci" pentru săptămânile viitoare), ce ai lucrat (din jurnal, antrenamentul recunoscut după exerciții), „Îl fac azi", „Schimb zilele", „Corectez ceva" / „Notez ce am făcut atunci" (duc pe Azi, la data aceea).
- **Exercițiile mele:** toate exercițiile, pe antrenamente; atingi unul → „Cum se face" + „Îl înlocuiesc cu" (aceleași alternative ca până acum: aceeași mișcare, echipamentul tău; `swapOptions` e scos din `swapAlternativesHtml`, care îl folosește). Înlocuirea rămâne pe zi (cheile `exDay|Nume`); când același exercițiu e în mai multe antrenamente apar „În tot planul" / „Doar aici".
- **Obiectivul** = cele trei ale generatorului (slăbit / tonifiere / masă musculară). La programele generate se refac doar reperele de mâncare și lista zilnică; exercițiile și data programului rămân. La programul standard se ține în profil (`goalPicked`) și îl folosește doar sfatul de calorii (`nutGoal`).
- **Echipamentul** = cele trei profile ale generatorului + bara la „gantere și bancă"; planul se reface prin generator (zilele se potrivesc cu ce permite echipamentul; înlocuirile vechi se șterg). Programul standard sau profilul incomplet → întrebările de la prima pornire (`planWizard`).
- **Funcția nouă „M-am răzgândit":** înaintea oricărei schimbări din Plan (obiectiv, echipament, înlocuire, zile permanente / temporare / revenire, plan refăcut din întrebări, ciclu nou) se păstrează copia cheilor de plan (`PLAN_KEYS`) în `plan_undo`, împreună cu mesajul antrenorului; butonul din caseta mesajului pune totul înapoi (48 de ore, doar ultima schimbare; numele din profil nu se întoarce). Funcțiile pure sunt în `analytics.js` (`planSnapshot`, `planUndoValid`, `planRestoreOps`, plus `planMinutes`, `weekLog`), cu teste scrise înainte de ecran.
- După o schimbare care cere reîncărcare, aplicația se întoarce în Plan (`rb_tab` în sessionStorage, `planReturnCheck`).
- Engleza: +141 de intrări; propozițiile compuse sunt sparte în bucăți (`<span>`) ca fiecare să se traducă exact.
- Verificat: 950 + 228 teste; cele 39 de verificări ale firului de reparații; parcurgere în browser cu ceasul fixat: program standard și generat (sală 5 zile, acasă, doar corpul 3 zile), toate cele 8 săptămâni, zile făcute / nefăcute / de azi / viitoare / pauză, înlocuire + „M-am răzgândit", obiectiv, echipament (inclusiv 5 → 4 zile la „doar corpul" și întoarcerea), zile permanente / temporare / revenire, plan din întrebări și întoarcerea la programul standard, săptămâna 8 și ciclu nou + întoarcere, ciclul 2 săptămâna 1; 320 px, închis, Pădure, Vișină; engleza fără text românesc rămas; fără depășiri pe lățime, fără erori în consolă. Parcurgerile loturilor 2–3 trec în continuare.
- De știut pentru lotul 5: `planScheduleFor(w)` e locul unde intră săptămâna schimbată; „Zilele mele" deschide încă fereastra veche (`openDayPlan`), care are deja copia + mesajul.

**Lotul 5, v145 (`fitness-v145-registru-saptamana`), 2 dec 2026 — construit și verificat, nepublicat.**

- Regulile sunt funcții pure în `analytics.js`, cu teste în `test-analytics.js` (333 PASS): `arrangeWeek` (așază ce a rămas din săptămână), `shortWorkout` (antrenamentul scurt), `trimWorkout` (30 de minute), `bodyweightList` / `bwRankOf` (varianta doar cu corpul), `cyclePos` / `cycleMonday` (săptămâna din ciclu când unele se reiau), `weekPlanValid`, `weekDayKey` / `weekBaseKey`.
- **„Zilele mele"** e ecran în Plan (`planSt.view = 'zile'`, `planOpenZile` → `planZileHtml`): trei butoane rotunde pe zi (antrenament / fără echipament / pauză), vorba antrenorului (`planWeekSay`), „Pentru cât timp" (săptămâna aleasă / de acum încolo), „Păstrez", „Ca de obicei". În săptămâna în curs zilele trecute și ziua de azi sunt fixe („azi, se schimbă din Azi"); duminica se deschide direct săptămâna următoare. La „doar corpul" ca echipament, butonul „fără echipament" nu apare.
- **Ce se așază:** doar antrenamentele pe care săptămâna obișnuită le mai are de mâine încolo (`planWeekCtx`: ce a trecut nu se recuperează aici; pentru asta rămâne cardul de pe Azi). Zile destule → aceleași antrenamente, în ordine, pe zilele alese (cele în plus rămân pauză). Zile mai puține → ultimul devine „Tot corpul, scurt". Cel mult două antrenamente în toată săptămâna → doar scurte. Fără niciun antrenament întreg (făcut sau pus) → `hold`: săptămâna nu se numără și se reia. Zilele fără echipament primesc întâi antrenamentul care merge cel mai bine doar cu corpul.
- **Păstrare:** `week_plans` = {luneaISO: {st, days, from, hold, ts}}; așezarea se socotește o dată, la „Păstrez". `applyDayPlan()` = `weekScheduleFor(lunea de azi)` (zilele obișnuite + săptămâna schimbată de la `from` încolo); se reaplică la schimbarea zilei. Dacă așezarea iese chiar săptămâna obișnuită, nu se păstrează nimic. Planurile mai vechi de 12 săptămâni se șterg, dar cele cu `hold` rămân ca {hold:true} (altfel ar sări săptămâna din ciclu). La orice refacere a programului (prima pornire reluată, echipament, alt număr de zile) săptămânile schimbate de aici înainte se șterg.
- **Antrenamentele făcute de antrenor** stau în `exercises` cu chei care conțin „~" și sunt NEENUMERABILE (`synthDef`): `~scurt`, `~scurt~bw`, `<zi>~bw`. `Object.keys(exercises)` vede în continuare doar programul; cine le vrea și pe ele cere `allExKeys()` (recunoașterea antrenamentului făcut, ziua ratată). Se construiesc la pornire (`buildSynthWorkouts`, în handlerul `load`, înainte de `applyDayPlan`). Scurtul = câte un exercițiu de bază pentru picioare, împins, tras + a doua mișcare de picioare, cel mult 3 seturi, „cam 25 min" (cu 30 de minute: trei exerciții, „cam 20 min"); exercițiile sunt cele din program (aceleași nume, deci același istoric și aceleași ținte). Varianta fără echipament ia din biblioteca generatorului exercițiul cu aceeași mișcare care nu cere nimic; ce nu are variantă se scoate. În ele exercițiile nu se înlocuiesc (se schimbă în antrenamentul din program).
- **Săptămâna se reia:** `getCycleInfo` trece prin `Analytics.cyclePos(ancoră, heldMondays(), zi)`; săptămâna ținută pe loc poartă numărul celei care urmează (`held:true`). `getCurrentCycleStart`, `nextCycleStart`, `planMonday` și `migrateDeloadFlags` țin cont de asta. În Plan, sub cele opt butoane scrie „Săptămână ținută pe loc: nu se numără în cele opt".
- **„De acum încolo":** același număr de zile → `training_days` = {days, bw} (`bw` = zilele obișnuite fără echipament; `buildScheduleFor(days, bw)`); alt număr → programul se reface prin generator (`planRegenDays`), cu „M-am răzgândit" în loc de fereastra de confirmare; profil incomplet → „Răspund la întrebări" (prima pornire, din Plan); număr pe care generatorul nu îl face (0, 1, 7; peste 4 doar cu corpul) → „Păstrez" e stins și antrenorul spune de ce.
- **Timp pe antrenament** (`workout_time` = '30' sau nimic): „Cam 30 de minute" = exercițiile de bază, completate până la trei (`trimWorkout`, aplicat la pornire peste liste) / „Cam N de minute" = programul întreg. Varianta „60 de minute" din prototip nu are corespondent real (programul întreg e deja durata lui) și nu s-a pus.
- `PLAN_KEYS` și `BACKUP_KEYS` au primit `week_plans` și `workout_time` („M-am răzgândit" le acoperă; intră în copia de siguranță).
- Engleza: +72 de intrări. Verificat în browser: program standard și program generat (sală, 5 zile; doar corpul), săptămâna în curs, săptămâni viitoare (pauză, două zile, trei din patru, zile fără echipament), trecerea de duminică pe luni într-o săptămână ținută pe loc, antrenamentul scurt fără echipament făcut cap-coadă din Azi, „de acum încolo" (aceleași zile mutate, refacere pe 3 zile + întoarcere), timp 30 + întoarcere, 320 px întunecat, engleză fără resturi; parcurgerile loturilor 2–4 și cele 39 de verificări ale reparațiilor trec.
- De știut pentru loturile următoare: „Fără echipament" spus antrenorului pe mai multe zile (lotul 6) poate scrie direct în `week_plans` (starea 2 pe zilele respective, apoi `planArrange` + păstrare ca în `planZileSave`). Fereastra veche de zile (`openDayPlan`, cu „Temporar") a rămas doar în Setări și dispare la lotul 10.

