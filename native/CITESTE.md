# Aplicația de Android

Aceleași pagini ca în browser, împachetate cu [Capacitor](https://capacitorjs.com) și legate de telefon. Versiunea din browser nu se schimbă cu nimic: **`index.html` nu știe de aplicația de Android**, legătura se face la construcție.

## Cum e făcută

| Unde | Ce face |
|---|---|
| `build-web.js` | copiază fișierele aplicației (lista `PRECACHE` din `sw.js`) în `www/`, adaugă în copie cele trei scripturi din `web/`, face melodiile pauzei din notele aplicației și cheamă `iconita.js` |
| `iconita.js` | iconița, ecranul de pornire și semnul din notificări, ca desene vectoriale, din același `design/iconita.js` ca în browser |
| `web/1-telefon.js` | înaintea oricărui rând din aplicație: `localStorage`, notificările, fereastra de fișiere, trimiterea, descărcările și ecranul aprins primesc în spate telefonul |
| `web/2-engleza.js` | engleza textelor care există doar aici |
| `web/3-aplicatia.js` | după scriptul aplicației: îmbracă funcțiile pauzei, ale mementourilor, ale copiei automate, versiunea și textele care diferă |
| `android/…/RestService.java` | pauza: serviciu în prim-plan (felul `health`), ceasul pe ecranul blocat, melodia peste muzica omului |
| `android/…/Reminders.java` | mementourile, și cu aplicația închisă; se pun la loc după repornire și după o actualizare |
| `android/…/Store.java` | jurnalul și setările: un fișier pe cheie, în dosarul privat al aplicației |
| `android/…/FjPlugin.java` | puntea: fișierul ales, Descărcări, trimiterea, culorile barelor |

Cheile `nativ_*` sunt ale telefonului: aplicația nu le vede și nu intră în copii.

## Când schimbi aplicația din browser

Rulează `node native/test-legaturi.js` (cere `npm ci` în `native/`). Dacă redenumești sau scoți o funcție pe care o îmbracă `web/3-aplicatia.js`, pică aici, nu pe telefonul omului. Un fișier nou al aplicației pus în `PRECACHE` ajunge singur și în aplicația de Android.

## Construcția

GitHub Actions (`.github/workflows/android.yml`), la fiecare push pe `claude/android*` sau de mână: verificările, varianta de probă (`.apk`), fișierul pentru Google Play (`.aab`, nesemnat) și `test-telefon.js` pe telefoane simulate. Rezultatele și capturile ajung la o versiune nepublicată a depozitului, „android-proba”.

Local (cere Node 24, JDK 21 și Android SDK): `npm ci && npm run sync && cd android && ./gradlew assembleProba`.

- **Versiunea** vine din `sw.js` (`fitness-vN-…`): `versionName` = N, `versionCode` = N × 100 + `-PfjRev`. Google Play cere un `versionCode` mai mare la fiecare fișier urcat.
- **Cheia** cu care se semnează fișierul pentru Google Play nu intră niciodată în depozit (e public).
- **Numele pachetului**, `io.github.crstefanlab.fitness`, nu se mai poate schimba după primul fișier urcat.
- **Iconița** se schimbă singură odată cu `design/iconita.js`; o formă nouă în desen (în afară de `rect`, `circle`, `path`) oprește construcția cu un mesaj.

## Hotărâri

- **Pauza cu serviciu în prim-plan, nu cu alarmă exactă.** Voia pentru alarme exacte e refuzată din start pe Android 14+, iar cea care nu întreabă e permisă pe Google Play doar ceasurilor deșteptătoare. Android 17 oprește sunetul pornit din fundal fără un serviciu pornit de om cu aplicația pe ecran.
- **Mesajele antrenorului** (26 dec 2026, punctul 3 din „greu de lăsat”): când lipsești, cel mult trei pe absență: a doua zi după primul antrenament nefăcut; după cel puțin șase zile, din ziua în care și Azi spune „Nu ai nimic de recuperat” (`Analytics.absence`); după două săptămâni. Apoi liniște, și de la mementouri, până te întorci (dacă deschizi aplicația fără să te antrenezi, mementourile mai vin două săptămâni). Vin cu lista mementourilor (`msgPlan` în `web/3-aplicatia.js`), deci partea de Java nu știe de ele. Reguli: cel mult o notificare pe zi; nu în ziua în care ai deschis aplicația; nu între 20 și 9; răcit = doar al treilea; într-o perioadă cu program schimbat nu vine al doilea; doar cu instructorul = niciunul. Fiecare fel vine o singură dată pe absență (`nativ_mesaje_stare`), și dacă schimbi planul. Se întreabă o singură dată, după primul antrenament terminat (`nativ_mesaje`: '1' / '0'); nu după o zi sărită sau de recuperare; se pornesc și se opresc din Setări → Memento-uri. Textul nu ceartă și spune doar ce se întâmplă cu adevărat în aplicație.
- **Pașii din Health Connect** (26 dec 2026, punctul 5 din „greu de lăsat”; `Steps.java`, blocul „PAȘII” din `web/3-aplicatia.js`): doar de la Android 14 (Health Connect face parte din telefon) și doar cu „da”-ul omului, întrebat o dată, într-o zi de mers, după primul antrenament. Se citesc cu aplicația deschisă, ultimele opt zile, și stau doar în memorie: nici în jurnal, nici în copii. **Nu intră singuri la cele 150 de minute**: contează cât de alert mergi, nu câți pași faci. Pe un telefon fără Health Connect nu apare nimic. Oprit: `nativ_pasi` = '0', se pornește la loc din „Mișcarea săptămânii”. **Înainte de Google Play:** în Play Console → Conținutul aplicației → Health apps se declară citirea pașilor (la ce folosesc și de ce), iar politica de confidențialitate îi pomenește deja (`privacy.html`). Pagina aplicației din Health Connect se poate deschide direct doar pe Android 14 și 15; pe 16 se deschide Health Connect (`stepsSettings`). La încercări, voia dată cu `pm grant` nu ajunge: Android 16 socotește în suma pe zile doar aplicațiile cărora omul le-a dat voie din fereastra telefonului, de aceea varianta „proba” apasă „Allow” (`ProbaVoie`).
- **Mementourile cu alarmă aproximativă** (`setAndAllowWhileIdle`): pot întârzia câteva minute, dar nu cer nicio voie în plus.
- **Fără plugin-uri gata făcute**: cel de notificări cere voia pentru alarme exacte, iar cele de fișiere nu țin minte fișierul ales.
