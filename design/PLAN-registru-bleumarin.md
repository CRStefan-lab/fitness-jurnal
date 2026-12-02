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

(se completează pe măsură ce se fac)
