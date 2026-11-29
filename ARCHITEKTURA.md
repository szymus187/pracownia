# Pracownia: architektura

Mapa aplikacji dla każdego, kto zmienia kod: co jest na której stronie, co gdzie się zapisuje, które moduły są wspólne i jak dane płyną między narzędziami. Wszystko jest wyprowadzone z kodu (stan: `sw.js` `pracownia-v20`, 29.11.2026). Gdy kod i ten plik się rozjadą, rację ma kod, a ten plik trzeba poprawić w tym samym commicie.

Wygląd opisuje `DESIGN.md`, zasady pracy w repozytorium `CLAUDE.md`.

## Spis

1. [Jak to jest zbudowane](#1-jak-to-jest-zbudowane)
2. [Rejestr pamięci](#2-rejestr-pamięci) (jedyne źródło prawdy o kluczach i bazach)
3. [Przepływy danych między narzędziami](#3-przepływy-danych-między-narzędziami)
4. [Moduły wspólne](#4-moduły-wspólne)
5. [Strony](#5-strony)
6. [Service worker](#6-service-worker)
7. [Pułapki Safari na iPadzie](#7-pułapki-safari-na-ipadzie)
8. [Znane niespójności](#8-znane-niespójności)

---

## 1. Jak to jest zbudowane

- Zwykłe HTML, CSS i JS. Bez frameworka, bez npm, bez budowania. Każda strona to jeden plik `.html` z własnym skryptem inline. Wspólny kod leży w plikach `.js` w korzeniu.
- Hosting: GitHub Pages (repozytorium publiczne). Cel: Safari na iPadzie, aplikacja dodana do ekranu początkowego (`display: standalone`). Interfejs po polsku.
- Brak serwera i kont. Cała praca zostaje w przeglądarce na iPadzie (localStorage, IndexedDB). Pliki wychodzą przez arkusz udostępniania iOS (Procreate, Goodnotes, Pliki) albo zwykłe pobranie.
- Offline: `sw.js` trzyma wszystkie pliki aplikacji w Cache Storage (rozdział 6).
- Dwa rodzaje modułów:
  - **klasyczne skrypty** (IIFE), które wystawiają obiekt na `window`: `Aplikacje`, `Arkusz`, `Postepy`, `PomiaryStore`, `Swatches`, `PSD`, `Wklej`, `Kopia`, `Pakiet`, `KoloryNazwy`, `WyzwanieDnia`, `Kalendarz`, `Przeliczniki`, `RysunekCzesci`, `IlustracjaRysunki`, `Skan`, `NZ`;
  - **moduły ES** (`import`): `formy-fs.js`, `uklad.js`, `inspiracje-dnia.js`, `vendor/freesewing/*.mjs`, `vendor/pdfjs-6.5.438/*.mjs`.
- Biblioteki w `vendor/` (lokalnie, bez CDN): pdf-lib 2.11.1, pdf.js 6.5.438, FreeSewing 4.10.2 (zbudowany esbuildem do ESM), Color Thief 3.5.0. Fonty w `fonty/` (Sofia Sans, Bodoni Moda, Jost; woff2).
- Duże zasoby poza pamięcią instalacji: `inspiracje/` (201 obrazów + 201 miniatur, ok. 47 MB) i `pakiet/` (50 plików, ok. 95 MB). Mają własne pamięci w `sw.js` i pobierają się dopiero przy użyciu.

### Pliki w korzeniu

| Rodzaj | Pliki |
|---|---|
| Strona startowa | `index.html` |
| Strony narzędzi (29) | `generator-sylwetki`, `generator-wzorow`, `rysunek-techniczny`, `formy`, `pakiet`, `teczka`, `moodboard`, `kolekcja`, `kalendarz`, `portfolio`, `narzedzia`, `kolory`, `pomiary`, `wykroje-a4`, `uklad`, `przeliczniki`, `tkaniny`, `szwy`, `wycena`, `ilustracja`, `skan`, `plan-30-dni`, `wyzwanie`, `inspiracje`, `slownik`, `gry`, `marka`, `kopia`, `instalacja` (`.html`) |
| Moduły wspólne | `aplikacje.js`, `arkusz.js`, `postepy.js`, `pomiary-store.js`, `swatches.js`, `psd.js`, `wklej.js`, `kopia.js`, `pakiet.js`, `kolory-nazwy.js`, `wyzwanie-dnia.js`, `inspiracje-dnia.js`, `kalendarz.js` |
| Moduły jednej strony | `formy-fs.js` (Formy, Układ), `uklad.js`, `przeliczniki-dane.js`, `narzedzia-*.js` (6), `skan.js` (też Web Worker), `rysunek-techniczny-czesci.js`, `ilustracja-rysunki.js` (plik generowany, patrz 4.17) |
| Dane | `inspiracje.json`, `tkaniny.json`, `szwy.json`, `pakiet/pakiet.json` |
| Styl i PWA | `pracownia.css`, `manifest.webmanifest`, `sw.js`, `ikony/`, `fonty/`, `tekstury/` (10 próbek tkanin), `instalacja/` (9 zrzutów do instrukcji) |
| Poza aplikacją | `formy-fs-demo.html` (nieśledzona strona testowa FreeSewing, `noindex`, nic do niej nie linkuje), `docs/` (obrazy do README), `dev/` (skrypty kontrolne) |

---

## 2. Rejestr pamięci

**To jest jedyne źródło prawdy o tym, co Pracownia zapisuje.** Nowy klucz albo nowa baza: dopisz wiersz tutaj w tym samym commicie.

Zasada nazw: klucze localStorage i bazy IndexedDB zaczynają się od `pracownia-`. Wtedy Kopia zapasowa obejmie je sama (rozdział 4.7). Starsze narzędzia mają inne przedrostki i są dopisane do `PRZEDROSTKI` w `kopia.js`: `nzp.`, `przeliczniki-`, `generator-sylwetki-`, `rysunek-techniczny-`, `wzory-` oraz dokładny klucz `wzory`. sessionStorage nie jest używany nigdzie.

### 2.1 localStorage

Kolumna „Kopia” podaje nazwę, pod którą klucz pokazuje się na stronie Kopii (`NAZWY_KLUCZY` w `kopia.js`). „Pracownia” oznacza brak wpisu.

| Klucz | Pisze | Czyta też | Kształt wartości | Kopia |
|---|---|---|---|---|
| `pracownia-pomiary` | `pomiary-store.js` (strona `pomiary.html`) | `formy.html`, `formy-fs.js`, `uklad.js`, `generator-sylwetki.html` (wszyscy przez `PomiaryStore`) | `{v:1, aktywny:id\|null, profile:[{id:'p…', nazwa≤80, uwagi≤2000, data:'RRRR-MM-DD', zmieniono:ms, wartosci:{<klucz FreeSewing>: cm}}]}`. `shoulderSlope` w stopniach. 33 pola (`PomiaryStore.FIELDS`) | Wymiary |
| `pracownia-formy` | `formy.html` (zakładka Spódnica) | — | `{ot, ob, dl, wb, lt, lb}` w cm (talia, biodra, długość, wysokość bioder, luzy) | Formy |
| `pracownia-formy-fs` | `formy.html` (moduł, zakładka Wzory) | `uklad.js` (`stanForm`, nasłuch `storage`) | `{id:'penelope'\|'sandy'\|'bella'\|'waralee'\|'breanna', zrodlo:'profil'\|'przyklad', zapas:0\|1\|1.5, opcje:{[id]:{[opcja]:liczba(procent jako 10)\|bool\|string}}, reczne:{profil:{k:cm}, przyklad:{k:cm}}}` | Formy |
| `pracownia-zuzycie` | `formy.html` („Przenieś do wyceny” w zakładce Wzory po „Policz materiał” albo w kalkulatorze prostokątów) **i** `uklad.js` („Przenieś do wyceny”); wszyscy przez ten sam kształt, tylko po dotknięciu, nigdy samym otwarciem | `wycena.html` (przycisk „Wstaw zużycie z … (m, wiek)”, odświeżany po `storage` i `pageshow`) | `{m: metry (w górę do 0,1), opis, belka: cm, kiedy: ms, zrodlo: 'formy'\|'uklad'\|'formy-prostokaty', kompletne: true}`. Wynik z elementem poza tkaniną albo nachodzącymi nie jest zapisywany. Stare zapisy bez `zrodlo` Wycena opisuje jako „z Form” | Zużycie tkaniny |
| `pracownia-uklad` | `uklad.js` | — | `{v:1, wzor, szer:140\|150, szerInna, inna, warstwa:'zlozona'\|'pojedyncza', kierunek, obrot90, raport, brzeg, zapas, prost:[{n,w,l,q,f}], wyl:[id], widok, przyciagaj, uklad:{podpis, poz:[{k, rot, flip, x, y, poza?}]}\|null}` (cm, pozycje w mm) | Układ na tkaninie |
| `pracownia-wycena` | `wycena.html` | — | `{v:1, aktywny, modele:[{id, nazwa, uwagi, materialy:[{n,cena,zuz}], dodatki:[{n,il,j,cena}], robocizna:[{n,h}], stawka, ks, metoda:'marza'\|'narzut'\|'mnoznik', zysk, vat:'23'\|'zw', mnDet, zmieniono}]}`. Liczby bywają **tekstem z pola** (`'1,6'`): czytaj przez `num()` | Wycena modelu |
| `generator-sylwetki-v1` | `generator-sylwetki.html` | — | `{view, grid, gridExport, heads:8–10, shoulders, waist, hips, legs, stroke, zestaw:'1'\|'3'\|'5'\|'3w', flip, trace, white, mode:'suwaki'\|'wymiary'}` | Generator sylwetki |
| `generator-sylwetki-ulubione-v1` | jw. | — | `[{name≤24, heads, shoulders, waist, hips, legs, stroke}]`, ≤12 | Generator sylwetki |
| `generator-sylwetki-wymiary-v1` | jw. | — | `{height?, shoulderToShoulder?, chest?, waist?, seat?, waistToFloor?}` w **mm** (kopia z profilu, przeliczona ×10) | Generator sylwetki |
| `wzory-v2` | `generator-wzorow.html` | — | `{k, kol:{[k]:[hex]}, par:{[k]:{…}}, skala, rozmiar:1024\|2048\|4096, widok, plachta, mini, ulub:[{k,kol,par}]≤24, palety:[[hex]]≤12}` | Generator wzorów |
| `wzory` | (stary format) | `generator-wzorow.html` czyta raz i usuwa | migracja do `wzory-v2` | Generator wzorów |
| `rysunek-techniczny-v1` | `rysunek-techniczny.html` | — | `{opcje:{baza, kroj, dol, nogawka, dlugosc, dekolt, rekawDl, rekawRodzaj, mankiet, kieszenie:[], zapiecie, miejsce, guziki, detale:[]}, widok, warstwy:{…:bool}, karta:{model, kolekcja, rozmiar, tkanina, autor}, projekty:[{nazwa, data, opcje, karta}]≤40}` | Rysunek techniczny |
| `nzp.tab` | `narzedzia-wspolne.js` | — | `'wzor'\|'paleta'\|'kalk'\|'rozm'\|'kol'` (JSON) | Narzędzia projektantki |
| `nzp.wz`, `nzp.wzKafel` | `narzedzia-wzor.js` | — | `{mode, cm, angle, mirror, grid, bg}`; `{du: dataURL PNG ≤512 px, nazwa}\|null` | jw. |
| `nzp.pal`, `nzp.palName` | `narzedzia-paleta.js` | — | `{mode:'ct'\|'km', sort, motyw, wlasny, k}`; string | jw. |
| `nzp.kalk`, `nzp.kalkWarstwy` | `narzedzia-kalk.js` | — | `{wMm, hMm, unit, dpi, orient, preset}`; string | jw. |
| `nzp.szRows`, `nzp.szList`, `nzp.szBase`, `nzp.szUnit`, `nzp.szName`, `nzp.szPrzyklad`, `nzp.szHalf`, `nzp.szOver` | `narzedzia-rozm.js` | — | wiersze `[{n,v,dn,up}]` (tekst z przecinkiem), ustawienia, nadpisane komórki `{"w:k":tekst}` | jw. |
| `nzp.kol` | `narzedzia-kol.js` | — | `{title, author, season, motyw, wlasny, format:'a3'\|'a4'\|'169', podpisy:{"nazwa\|rozmiar":{name,mat,col}}}` | jw. |
| `przeliczniki-tab`, `-ulamek`, `-tabela`, `-rz`, `-but`, `-butSys`, `-igla`, `-zamek` | `przeliczniki.html` | — | **zwykły tekst**, nie JSON (`'dlugosc'`, `'16'`, `'eu:38'`…) | Przeliczniki |
| `pracownia-moodboard-biezaca` | `moodboard.html` | — | id tablicy (string w JSON) | Moodboard |
| `pracownia-moodboard-ust` | `moodboard.html` | — | `{jakosc:'druk'\|'ekran', oryginaly, format:'a3'\|'a4'\|'ig'\|'ipad'}` | Moodboard |
| `pracownia-kolekcja-biezaca` | `kolekcja.html` | `portfolio.html` (wstępny wybór) | id kolekcji (string w JSON) | Plan kolekcji |
| `pracownia-kolekcja-ust` | `kolekcja.html` | — | `{paleta, tkaniny, zakladka}` | Plan kolekcji |
| `pracownia-kolekcja-paleta-z-tablicy` | `moodboard.html` | `kolekcja.html` czyta i **usuwa** | `{kolory:[hex], z: nazwa tablicy, data:'RRRR-MM-DD'}` | Plan kolekcji |
| `pracownia-kolory-palety` | `kolory.html` | `kolekcja.html` | `[{nazwa, baza, harm, kolory:[hex], data}]` | Harmonie kolorów |
| `pracownia-kolory-stan` | `kolory.html` | — | `{baza, harm, paleta, dol, role, skora, tlo, tekst}` | Harmonie kolorów |
| `pracownia-portfolio-biezace`, `pracownia-portfolio-ust` | `portfolio.html` | — | id (JSON); `{zakladka, filtr}` | Portfolio |
| `pracownia-wstepy` | `arkusz.js` (każda strona narzędzia) | — | `{<id notki = nazwa pliku strony bez .html>: ms}`: notki pierwszego uruchomienia schowane przyciskiem „Rozumiem”; brak id = notka widoczna | Pracownia |
| `pracownia-teczka-widok` | `teczka.html` | — | **zwykły tekst** `'os'\|'siatka'` | Teczka |
| `pracownia-kalendarz` | `kalendarz.js` | `index.html` (przez `Kalendarz.najblizsze`) | `{wersja:1, wpisy:[{id, typ:'zajecia'\|'oddanie'\|'przeglad'\|'egzamin'\|'zakupy'\|'inne', tytul, data, calyDzien, od, do, miejsce, notatka, coTydzien, doDnia, przypomnienia:['dzien','godziny'], zrobione, seq, utw, zmiana}]}` | Kalendarz |
| `pracownia-kalendarz-widok` | `kalendarz.html` | — | `{widok:'najblizsze'\|'tygodnie'\|'miesiac'}` | Kalendarz |
| `pracownia-plan30` | `plan-30-dni.html` | `index.html`, `postepy.js`, `kalendarz.js` | `{"<nr dnia 1–30>":1}`, odhaczenie cofane przez `delete` | Plan na 30 dni |
| `pracownia-ilustracja-v1` | `ilustracja.html` | `index.html`, `postepy.js` | `{zrobione:{<id lekcji>:1}, ostatnia:0–9, tlo:'biale'\|'przezroczyste'}` | Ilustracja modowa |
| `pracownia-wyzwania` | `wyzwanie-dnia.js` | `postepy.js`, `kalendarz.js`, `index.html` | `[{data:'RRRR-MM-DD', seed, tekst, kolor:{nazwa,hex}, dzienne, kiedy}]`, najnowsze pierwsze, ≤400 | Wyzwanie dnia |
| `pracownia-wyzwanie-losowe` | `wyzwanie.html` | — | `{seed, data}` (do końca dnia) | Wyzwanie dnia |
| `pracownia-slownik-umiem` | `slownik.html` | `postepy.js` | `[indeks w tablicy S]` (**indeksy**, nie słowa) | Słownik mody |
| `pracownia-gry` | `gry.html` | — | `{dzwiek, rekordy:{[gra]:{data, punkty}}, najlepsze:{[gra]:n}, opcje:{[gra]:{para?, tryb?, trudnosc?}}}` | Gry |
| `pracownia-postepy` | `postepy.js` | `index.html`, `gry.html` (przez `Postepy`) | `{v:1, punkty, dni:{'RRRR-MM-DD':pkt}, liczniki:{zrodlo:n}, wpisy:[{t,d,zrodlo,punkty,opis}]≤300, odznaki:{id:ms}, zew:{plan30,slownik,wyzwania,ilustracja}, najdluzsza}` | Postępy |
| `pracownia-marka` | `marka.html` | — | `{nazwa, haslo, kroj, k1, k2, od}` | Metki i hangtagi |
| `pracownia-skan-v1` | `skan.html` | — | `{format, orient, szer, wys, tryb, sila, grubosc, drobinki, kolor}` | Skan szkicu |
| `pracownia-pakiet` | `pakiet.js` | `index.html` (przez `Pakiet`) | `{pobrane:{id:wersja}, kiedy:{id:ms}, znane:[id], manifest:[…cała lista z pakiet.json…], manifestKiedy}` | Pakiet (stan urządzenia: przy przywracaniu zostaje z iPada) |
| `<klucz>-uszkodzone` | `stan.js` (`Stan.czytaj`) | — | surowy tekst zapisu, którego narzędzie nie umiało odczytać (jedna kopia na klucz) | jak narzędzie klucza |
| `pracownia-kopia-ostatnia` | `kopia.js` | `index.html` (przez `Kopia`) | `{kiedy, rozmiar, nazwa, bezOryginalow}` | **celowo poza kopią** |
| `pracownia-kopia-pierwsze` | `kopia.js` | — | ms jako tekst (pierwsze wywołanie przypomnienia) | **celowo poza kopią** |

### 2.2 IndexedDB

Wszystkie bazy mają wersję 1 i `keyPath: 'id'`. **Dane binarne zawsze jako `ArrayBuffer` + typ, nigdy jako Blob** (rozdział 7). Wszystkie cztery są w `BAZY_ZNANE` i `NAZWY_BAZ` w `kopia.js`.

| Baza / magazyn | Indeksy | Rekord | Pisze | Czyta też |
|---|---|---|---|---|
| `pracownia-teczka` / `wpisy` | `kiedy` | `{id:'<base36 czasu>-<6 znaków>', kiedy, narzedzie, narzedzieNazwa, strona, nazwa, typ, rozmiar, oryginal, zaDuzy, mBuf:ArrayBuffer\|null, mTyp, mW, mH, mRozmiar, tagi:[], notatka, opis, wznow, zdjetyOryginal?:ms, bezMiniatury?:true}` | `aplikacje.js` (każda strona przy wysyłce), `teczka.html` (zmiany, `bezMiniatury`), `kopia.js` (`zdjetyOryginal` przy przywracaniu bez oryginałów) | `index.html` (`liczba()`) |
| `pracownia-teczka` / `pliki` | — | `{id, buf:ArrayBuffer, typ}` (oryginał ≤25 MB) | jw. | jw. |
| `pracownia-moodboard` / `tablice` | — | `{id, nazwa, szablon:'a3'\|'a4'\|'ig'\|'ipad', tlo, el:[…], zmiana, utw, miniatura: dataURL JPEG 280 px}`. Element: `obraz {img, x, y, w, h, rot, ramka}`, `tekst {tekst, kroj, wyr, rozmiar, kolor}`, `kolor {hex, nazwa}`, `tkanina {tekstura, kolor, podpis}`, `szpilka {hex}`; współrzędne w szerokości logicznej 1200 | `moodboard.html` | — |
| `pracownia-moodboard` / `obrazy` | — | `{id, buf (bok ≤2400 px), typ, w, h, org?:ArrayBuffer, orgTyp?}` | jw. | — |
| `pracownia-kolekcja` / `kolekcje` | — | `{id, nazwa, temat, sezon, termin, paleta:[hex]≤16, looki:[{id, nazwa, szkic:idObrazu\|null, ubrania:[], tkaniny:[nazwa PL z tkaniny.json], etap:0–6, termin, notatka}], utw, zmiana}`. `etap === 6` = uszyte | `kolekcja.html` | `portfolio.html`, `kalendarz.js` (otwarcie **bez wersji**, tylko odczyt, upgrade przerywany) |
| `pracownia-kolekcja` / `obrazy` | — | `{id, buf (≤2400 px), typ, w, h}` | jw. | `portfolio.html` (kopiuje szkice do siebie) |
| `pracownia-portfolio` / `portfolia` | — | `{id, nazwa, format:'a4'\|'a3', motyw:'arkusz'\|'galeria'\|'noc', pominPuste, autor:{imie, tytul, rok, podtytul, omnie, umiejetnosci, kontakt}, projekty:[{id, z:idKolekcji\|null, tytul, sezon, koncepcja, paleta}], strony:[{id, typ, projekt, tytul, opis, pomin, sloty:[{obraz, fit, fx, fy, zoom, podpis}]}], utw, zmiana}` | `portfolio.html` | — |
| `pracownia-portfolio` / `obrazy` | — | `{id, buf (≤3200 px), typ}` | jw. | — |
| `pracownia-portfolio` / `miniatury` | — | `{id, portfolio, projekt, nazwa, typ, w, h, buf (≤640 px), mtyp, dodano}` | jw. | — |

### 2.3 Cache Storage, kanały i zdarzenia

| Nazwa | Rodzaj | Co | Kto |
|---|---|---|---|
| `pracownia-v20` (`WERSJA`) | Cache | pliki aplikacji z `PLIKI` + to, co dopisze się w działaniu | `sw.js` |
| `pracownia-inspiracje-obrazy` | Cache, bez wersji | obrazy `inspiracje/**/*.jpg`, limit 450 wpisów | `sw.js` |
| `pracownia-pakiet` | Cache, bez wersji | `pakiet/pakiet.json` (klucz bez `?t=`) i pliki `pakiet/**?v=N`, jedna wersja na ścieżkę, ≤25 MB | `sw.js`. Ta sama nazwa co klucz localStorage `pracownia-pakiet`, ale to inny magazyn |
| `BroadcastChannel('pracownia-teczka')` | kanał | `{nowy:id}`, `{zmiana:id}`, `{usunieto:id}`, `{przycieto:n}`, `{przywrocono:true}` | wysyła `aplikacje.js` i `kopia.js`, słucha `teczka.html` |
| zdarzenie `teczka` na `window` | CustomEvent | ten sam `detail` co kanał, w tej samej karcie | `aplikacje.js` → `teczka.html` |
| zdarzenie `storage` | przeglądarka | przeliczenie po zmianie w innej karcie | `postepy.js`, `pomiary-store.js`, `uklad.js`, `kalendarz.html`, `pomiary.html` |

Kopia zapasowa nie obejmuje Cache Storage (to pliki aplikacji, nie praca).

### 2.4 Parametry w adresie

| Adres | Kto tworzy | Kto czyta |
|---|---|---|
| `generator-wzorow.html#k=<wzór>&c=<hex,hex>&p=<JSON>` | sam generator (`wznow`, „Kopiuj link do wzoru”) | generator, potem czyści hash |
| `rysunek-techniczny.html#o=<JSON opcji>&w=<widok>` | rysunek (`wznow`) | rysunek |
| `formy.html#wzory` / `#spodnica` / `#zuzycie` | Formy, Układ (link „zmień wymiary”) | Formy |
| `narzedzia.html#wzor` / `#paleta` / `#kalk` / `#rozm` / `#kol` | `index.html` | Narzędzia (gdy brak hasha: `nzp.tab`) |
| `kolory.html?kolor=%23RRGGBB` | Moodboard, Plan kolekcji, Wyzwanie | Harmonie kolorów |
| `inspiracje.html#obraz=<id>` | `inspiracje-dnia.js` (karta dnia na starcie), sama galeria | Inspiracje |
| `plan-30-dni.html#d<N>` | `index.html`, `kalendarz.html` | zwykłe kotwice |
| `ilustracja.html#lekcja-<N>` | Ilustracja (`replaceState`) | Ilustracja |
| `teczka.html#plik=<id>` | Teczka | Teczka |
| `tkaniny.html#<id>`, `szwy.html#<id>` | strony same | strony same |
| `tkaniny.html?druk`, `szwy.html?druk` | skrypty budujące ściągi PDF do Pakietu | wersja do druku A4, bez SW, `documentElement.dataset.gotowe='1'` gdy gotowa |
| `przeliczniki.html#<zakładka>`, `slownik.html#lista`/`#fiszki`, `gry.html#<gra>` | strony same | strony same |
| `wycena.html?zuzycie=1.6&tkanina=…` | **nikt** (martwa ścieżka) | Wycena |
| `instalacja.html#<instrukcja>` | `pakiet.html` (pole `instrukcja` w `pakiet.json`) | kotwice |

---

## 3. Przepływy danych między narzędziami

Dane wpisuje się raz i inne narzędzia je czytają. Każdy przepływ poniżej idzie przez klucz albo bazę z rozdziału 2.

1. **Wymiary → Formy → Układ na tkaninie → Wycena.**
   - `pomiary.html` zapisuje profil w `pracownia-pomiary` (przez `PomiaryStore`).
   - `formy.html` czyta aktywny profil (`FS.wymiaryZProfilu()`), zapisuje wybór wzoru, opcje i ręczne poprawki w `pracownia-formy-fs`, a „Policz materiał” liczy metry tym samym kodem co Układ (`zuzycieFormy` z `uklad.js`: kontury, nitka, złożenie z geometrii, tkanina i zapas z ustawień Układu), więc oba pokazują tę samą liczbę. Do `pracownia-zuzycie` zapisuje dopiero „Przenieś do wyceny”.
   - `uklad.js` czyta `pracownia-formy-fs` (`stanForm`, `wymiaryForm`) i profil, rysuje formę z FreeSewing, układa elementy, a przyciskiem „Przenieś do wyceny” zapisuje `pracownia-zuzycie`.
   - `wycena.html` czyta `pracownia-zuzycie` i proponuje „Wstaw zużycie z Układu na tkaninie (0,9 m, dziś)” (albo „z Form”, „z kalkulatora w Formach”).
   - Formy i Układ wybierają domyślnie profil tylko wtedy, gdy ma wszystkie pomiary potrzebne do formy; inaczej przykład EU 38. Samo otwarcie Wymiarów nie zakłada profilu.
2. **Wymiary → Generator sylwetki.** „Wczytaj z Pomiarów” czyta profil przez `PomiaryStore` i przepisuje kilka wymiarów (×10, mm) do `generator-sylwetki-wymiary-v1`.
3. **Harmonie kolorów → Plan kolekcji.** `kolory.html` zapisuje palety w `pracownia-kolory-palety`, `kolekcja.html` je czyta.
4. **Moodboard → Plan kolekcji.** „Paleta do kolekcji” zapisuje `pracownia-kolekcja-paleta-z-tablicy`. Plan kolekcji wczytuje ją i usuwa klucz.
5. **Moodboard, Plan kolekcji, Wyzwanie dnia → Harmonie.** Link `kolory.html?kolor=%23HEX`.
6. **Plan kolekcji → Portfolio.** `portfolio.html` otwiera bazę `pracownia-kolekcja` bez wersji (tylko odczyt), kopiuje szkice do `pracownia-portfolio/obrazy` i bierze nazwę, sezon, temat i paletę. Wstępny wybór z `pracownia-kolekcja-biezaca`.
7. **Plan kolekcji → Kalendarz → start.** `kalendarz.js` (`kolekcjeZBazy`) czyta terminy kolekcji i looków z `pracownia-kolekcja` (tylko odczyt), łączy je z własnymi wpisami z `pracownia-kalendarz` i pokazuje na `index.html` (`Kalendarz.najblizsze(el, 3)`) i w `kalendarz.html`.
8. **Plan na 30 dni → start, Postępy, Kalendarz.** `pracownia-plan30` czytają `index.html` (miarka, „Dzień N”), `postepy.js` (20 pkt za dzień) i `kalendarz.js` (`stanPlanu`). Tytuły dni Kalendarz wycina z **kodu źródłowego** `plan-30-dni.html`: pierwszy element każdego wiersza `['Tytuł', 'opis', …]` tablicy `T` (regex z `^` w trybie `m`, 30 trafień). Zmiana układu tej tablicy psuje tytuły bez błędu na stronie Planu.
9. **Wyzwanie dnia → start, Postępy, Kalendarz.** Historia `pracownia-wyzwania` (pisze `wyzwanie-dnia.js`): `postepy.js` (15 pkt za wpis, daty do serii), `kalendarz.js` (`stanWyzwania`), `index.html` (`WyzwanieDnia.wstaw`, `seria()`).
10. **Liczniki nauki → Postępy.** `postepy.js` liczy punkty na żywo z czterech cudzych kluczy: `pracownia-plan30`, `pracownia-slownik-umiem`, `pracownia-wyzwania`, `pracownia-ilustracja-v1`. Te strony nie wołają `Postepy.dodaj()` (byłoby podwójnie).
11. **Każdy wysłany plik → Teczka → powrót do narzędzia.** `Aplikacje.wyslijPlik` zapisuje plik w `pracownia-teczka`. Gdy strona poda `meta.wznow`, „Otwórz ponownie” w Teczce wraca do narzędzia w tym samym stanie (Wzory `#k=`, Rysunek `#o=`, Formy, Układ, Kalendarz).
12. **Każdy wysłany plik → Postępy.** `Aplikacje.wyslijPlik` (gdy wynik ≠ `anulowano`) dolicza punkty z tabeli `PUNKTY` (rozdział 4.1) przez `Postepy.dodaj`. Gry dopisują punkty same (`Postepy.dodaj('gra-…')`).
13. **Tkaniny, Szwy, Słownik, Inspiracje → Gry.** `gry.html` pobiera `tkaniny.json`, `szwy.json`, `inspiracje.json` oraz **wycina kod źródłowy** z `tkaniny.html` (`const TRUD = [` … `function probka(`), `szwy.html` (`const T = 3.4` … `// Dopasuj viewBox`) i `slownik.html` (`const S = [` … `\n];`), a potem wykonuje go przez `new Function`. Zmiana tych znaczników psuje grę.
14. **Tkaniny → Moodboard i Plan kolekcji.** `tkaniny.json` (`pl`, `grupa`, `kolor`, `tekstura`) i obrazy `tekstury/*`.
15. **Inspiracje → start.** `inspiracje-dnia.js` wybiera obraz dnia z `inspiracje.json` i wstawia kartę z linkiem `inspiracje.html#obraz=<id>`.
16. **Pakiet → start.** `pakiet.js` porównuje `pakiet/pakiet.json` z `pracownia-pakiet` i podaje liczbę nowych wersji do wiersza Pakietu.
17. **Sylwetka ↔ Rysunek techniczny.** Oba rysują na kartce 2480 × 3508 px z osią x = 1240, więc pojedynczy widok rysunku leży 1:1 na sylwetce. `rysunek-techniczny-czesci.js` ma zamrożoną kopię ścieżki sylwetki 9 głów (`CROQUIS_Z`, `CROQUIS_D`): zmiana geometrii w generatorze jej nie aktualizuje.
18. **Wszystko → Kopia zapasowa.** `kopia.js` zbiera każdy klucz z przedrostkami z 2.1 i każdą bazę `pracownia-*`, zapisuje jeden plik `.pracownia` i umie go przywrócić.

---

## 4. Moduły wspólne

Sygnatury w zapisie `nazwa(arg, opcje?) → wynik`. „Kto używa” jest sprawdzone grepem po `<script src>` i `import`.

### 4.1 `aplikacje.js` — `window.Aplikacje` (wysyłka, Teczka, punkty, skróty)

Kto używa: prawie każda strona, która tworzy pliki (wyjątki w 5 i 8), oraz `index.html` i `teczka.html`.

**Wysyłka**

- `wyslijPlik(blob, nazwa, meta?) → Promise<'udostepniono'|'anulowano'|'pobrano'>`.
  - Synchronicznie, przed pierwszym `await`: robi `File`, sprawdza `navigator.canShare({files})` i woła `navigator.share`. Gdy udostępniać nie można, pobiera plik przez `<a download>`.
  - Potem, nie czekając: `zapiszDoTeczki(blob, nazwa, meta)`.
  - `AbortError` z `share` daje `'anulowano'`. Każdy inny błąd (np. `NotAllowedError`, gdy minął gest) kończy się zwykłym pobraniem i wynikiem `'pobrano'`.
  - Przy wyniku innym niż `'anulowano'` dolicza punkty (`nalicz(meta)`, dociąga `postepy.js`, jeśli strona go nie ma).
  - Wynik zostaje też w `Aplikacje.ostatniWynik`.
- `przyciskWysylki(btn, przygotuj, {wyslij, przygotowuje, wynik(w, plik), blad(e)}) → {uniewaznij}`: przycisk w dwóch krokach dla plików, które powstają po `await`. Pierwsze dotknięcie woła `przygotuj() → {blob, nazwa, meta}` („Przygotowuję…”), przycisk dostaje napis `wyslij` („Wyślij gotowy PNG”), drugie dotknięcie woła `wyslijPlik` synchronicznie. Bez `navigator.share` (komputer) jedno dotknięcie przygotowuje i pobiera. Każde `input`, `change` albo dotknięcie poza przyciskiem unieważnia przygotowany plik. Używają: Ilustracja, Wyzwanie, Inspiracje, Gry (karta), Układ (PNG, PDF), Moodboard, Plan kolekcji (lineup, kopia JSON), Portfolio (PNG strony).
- `mozeWyslac() → boolean`: czy jest arkusz udostępniania (`navigator.share` i `canShare`; to samo sprawdzenie co w `przyciskWysylki`).
- `etykiety(korzen = document)`: w elementach `[data-wyslij]` zamienia początkowe „Wyślij” na „Pobierz”, gdy `mozeWyslac()` jest fałszem (i z powrotem). Zmienia tylko pierwszy niepusty węzeł tekstu, dzieci (np. `<span class="dl">`) zostają. Woła się samo po `DOMContentLoaded`; strona woła je znowu po dorysowaniu przycisków.
- `komunikat(wynik, co) → string`: tekst toastu po wysyłce. `'udostepniono'` → „Wysłano {co}”, `'pobrano'` → „Pobrano {co}. Jest w Plikach, w folderze Pobrane.”, `'anulowano'` → `''` (cisza).
- `wyslij(blob, nazwa, meta?) → Promise<boolean>`: zgodne wstecz. `true` = arkusz się otworzył (**także po anulowaniu**), `false` = pobrano. Strona, która ma milczeć po anulowaniu, sprawdza `Aplikacje.ostatniWynik === 'anulowano'`.
- `zapiszDoTeczki(blob, nazwa, meta?) → Promise<id|null>`: tylko Teczka, bez arkusza, bez pobrania i **bez punktów**. Nigdy nie rzuca. Zapisy idą w kolejce, jeden po drugim.
- `meta`:
  - `wznow`: adres, który otwiera narzędzie w tym samym stanie. Teczka przyjmuje tylko ten sam origin (`bezpiecznyAdres`).
  - `tagi`: tablica tekstów.
  - `opis`: krótki opis wyniku.
  - `narzedzie`: id narzędzia, domyślnie nazwa pliku strony bez `.html`.
  - `teczka: false`: nie zapisuj w Teczce.
  - `punkty: false`: nie doliczaj punktów.
  - `tytul`, `tekst`: tytuł i tekst arkusza udostępniania (Wyzwanie: zadanie dnia, Inspiracje: tytuł obrazu).
- `otworz(id)`, `LISTA`: skróty do aplikacji (`procreate`, `designer`, `photo`, `canva`, `goodnotes`, `pinterest`, `photoshop`, `pliki`) przez schematy URL. Element `<div data-aplikacje="procreate,goodnotes">` dostaje przyciski „Otwórz …” sam przy starcie.

**Teczka (`Aplikacje.teczka`, dla `teczka.html`)**

- `lista() → Promise<wpis[]>` od najnowszych, `miniatura` jako Blob; `liczba()`; `wpis(id)`; `plik(id) → Blob|null`.
- `zmien(id, zmiany) → wpis|null`: odczyt i zapis w jednej transakcji (równoległe zmiany jednego wpisu się nie gubią); `usun(id)`.
- `zajete() → {bajty, limit, wpisy, oryginaly}`; `limit()` = min(300 MB, połowa `storage.estimate().quota`).
- `przytnij(limitBajtow?, oszczedz?)`: zdejmuje najstarsze oryginały, ponad 2000 wpisów usuwa całe wpisy. `wyczyscStare(dni=30)`: zdejmuje oryginały starsze niż `dni`.
- `miniatura(blob, nazwa, {max=400, pdf, typ}) → {blob, w, h}|null`: obraz, SVG (dopisuje width/height z viewBox, inaczej Safari nie narysuje), PDF przez pdf.js (ładowany leniwie, tylko w Teczce).
- `rodzaj(typ, nazwa) → 'obraz'|'svg'|'pdf'|'inny'`, `rozszerzenie(nazwa)`, `pdfjs()`, `NARZEDZIA` (id → nazwa wyświetlana), `LIMIT_PLIKU` (25 MB), `LIMIT_RAZEM` (300 MB).
- Zasady zapisu: oryginał ≤25 MB, większy zostaje samą miniaturą (`zaDuzy`). Ten sam plik (narzędzie, nazwa, rozmiar) w ciągu 10 minut odświeża istniejący wpis zamiast dodawać nowy (szukany przez indeks `kiedy`, bez czytania całej Teczki). Przycinanie czyta całą Teczkę tylko wtedy, gdy `storage.estimate().usage` z nowym plikiem przekracza limit albo wpisów jest 2000 (500 wpisów: zapis 27 ms zamiast 728 ms). Przy braku miejsca przycina do połowy limitu i próbuje jeszcze raz, w ostateczności zapisuje sam wpis. Przy pierwszym zapisie prosi o `navigator.storage.persist()`.

**Punkty (`PUNKTY`)**

| Strona | Źródło w Postępach | Punkty |
|---|---|---|
| `generator-sylwetki` | `sylwetka` | 20 |
| `generator-wzorow` | `wzor` | 10 |
| `rysunek-techniczny` | `rysunek-techniczny` | 20 |
| `formy` | `forma` | 25 |
| `wykroje-a4` | `wykroj` | 15 |
| `moodboard` | `moodboard` | 20 |
| `kolekcja` | `kolekcja` | 25 |
| `portfolio` | `portfolio` | 30 |
| `kolory` | `paleta` | 10 |
| `narzedzia` | `narzedzia` | 10 |
| `skan` | `skan` | 15 |
| `pomiary`, `wycena`, `marka` | `pomiary`, `wycena`, `marka` | 10 (kopia JSON, CSV, metka PNG) |

Plan kolekcji daje punkty za lineup; CSV i kopia JSON idą z `punkty: false` (kopia JSON także z `teczka: false`). Plan, Słownik, Wyzwanie i Ilustracja liczą się z własnych kluczy (4.2). Gry dopisują same. Układ, Kalendarz, Teczka, Pakiet i Kopia nie mają wpisu, więc nie dają punktów.

### 4.1a `arkusz.js` — `window.Arkusz` (potwierdzenia, notki, menu, kroki suwaka)

Kto używa: każda strona narzędzia (poza `index.html`), zwykłym `<script src="arkusz.js">` przed linią rejestracji service workera. Bez zależności. Wygląd: `DESIGN.md`, „Komponenty”.

- `potwierdz(kotwica, {pytanie, tak, nie = 'Zostaw'}) → Promise<boolean>`: zamiast `confirm()`. Wstawia za kotwicą (w rzędzie `.przyciski`: za rzędem; w tabeli: pod tabelą; w pasku: pod paskiem) `div.uwaga.potwierdz[role=alertdialog]` z pytaniem (`textContent`), czarnym przyciskiem czynności i `.alt` „Zostaw”. Fokus na „Zostaw”; Escape i „Zostaw” dają `false`. Otwarte jest jedno: nowe zamyka poprzednie jego odpowiedzią „nie”. Kotwica jest na ten czas `disabled`, potem fokus wraca na nią.
- `zapytaj(kotwica, {pytanie, wartosc = '', tak = 'Zapisz', nie = 'Anuluj', maks = 80}) → Promise<string|null>`: zamiast `prompt()`. Enter = „tak”, wynik przycięty (`trim`, `maks`); Escape i „Anuluj” dają `null`.
- `pokazTekst(kotwica, {opis, tekst}) → Promise<void>`: pole tylko do odczytu z „Kopiuj” i „Zamknij” (zamiast `prompt('Skopiuj link…')`).
- `stan(tekst)`: wpisuje stan narzędzia do `.pasek-stan` w pasku (`textContent`; tworzy element za `h1`, gdy go nie ma).
- Notka pierwszego uruchomienia: każde `[data-wstep="id"]` dostaje „Rozumiem” (`.wstep-ok`), tekst notki trafia do `span.wstep-tekst`. Klucz `pracownia-wstepy` (`{id: ms}`, 2.1). Schowane notki są ukrywane już przy wczytaniu skryptu (bez mignięcia). `pokazWstep(id?)` pokazuje je znowu; robi to też przycisk `[data-pokaz-wstep]` „O tym narzędziu”, który skrypt dopisuje na końcu `details.menu .menu-lista` w pasku, a bez menu do stopki (albo do `p.o-narzedziu` na końcu `.wrap`). Przycisk jest widoczny tylko wtedy, gdy notka jest schowana.
- `menu(el?)`: `details.menu` zamyka się po wyborze pozycji, po dotknięciu poza nim (`pointerdown`) i po Escape; otwarcie jednego zamyka inne. Przy starcie robi się samo; menu dorysowane później podpina strona.
- `kroki(el?)`: przyciski `[data-krok="-1"|"1"]` w `.suwak-krok` zmieniają `input[type=range]` z tej samej ramki o `step` (z granicami `min`/`max`) i wysyłają `input` oraz `change`.
- `zamknij()`: zamyka otwarte pytanie (odpowiedź „nie”) i menu.

### 4.2 `postepy.js` — `window.Postepy` (punkty, seria, poziomy, odznaki)

Kto używa: `index.html`, `gry.html`; inne strony dostają go przez `aplikacje.js` (`nalicz`).

- `dodaj(zrodlo, punkty, opis, liczniki?) → stan`: dopisuje punkty, wlicza dzisiejszy dzień do serii, podbija `liczniki[zrodlo]` i opcjonalne liczniki odznak, np. `{'trafienia-kolory': 8}`. Czyta zapis od nowa przed zmianą (inna karta mogła coś dopisać).
- `policz(nazwa, n=1) → stan`: sam licznik, bez punktów.
- `stan() → {punkty, punktyWlasne, punktyZewnetrzne, zewnetrzne, liczniki, dzis, aktywnyDzis, seria, najdluzszaSeria, dni, poziom:{nr, nazwa, od}, nastepny|null, postepPoziomu, odznaki:[{id, nazwa, opis, zdobyta}], ostatniaOdznaka, wpisy}`.
- `subscribe(fn) → wypisz`: `fn(stan)` po każdej zmianie (z polem `noweOdznaki`).
- `wstaw(el, {href='gry.html'}) → {odswiez, usun}`: widżet na start (seria, poziom, miarka, ostatnia odznaka).
- `synchronizuj()`: czyta cztery cudze liczniki (`ZEWNETRZNE`). Wzrost od ostatniego odczytu zalicza **dzisiejszy** dzień do serii; pierwszy odczyt to tylko import. Wołane przy każdym wczytaniu modułu i po zdarzeniu `storage`.
- `wyczysc()`, `klucz(data?) → 'RRRR-MM-DD'`, `POZIOMY` (7, od Praktykantki do Dyrektorki kreatywnej), `ODZNAKI` (14), `ZEWNETRZNE`, `KLUCZ`.
- Cudze liczniki (tylko odczyt): `pracownia-plan30` 20 pkt/dzień, `pracownia-slownik-umiem` 2 pkt/słowo, `pracownia-wyzwania` 15 pkt/wpis, `pracownia-ilustracja-v1` 20 pkt/lekcja.
- Pułapka: strony Planu, Słownika, Wyzwania i Ilustracji same nie ładują `postepy.js`, więc dzień pracy zalicza się do serii dopiero przy następnym otwarciu strony z modułem (zwykle startu), i to z datą tego otwarcia.

### 4.2a `stan.js` — `window.Stan` (bezpieczny zapis i odczyt ustawień)

Kto używa: Skan, Harmonie, Wycena, Wymiary (przez `PomiaryStore`), Plan na 30 dni.

- `czytaj(klucz, domyslne, popraw?, {tekst}?) → wartość`. `popraw(v, domyslne)` sprawdza pola i zwraca poprawioną wartość albo `undefined`. Zapis nie do odczytania trafia raz pod `<klucz>-uszkodzone` (jest w Kopii zapasowej, nic nie ginie), a strona dostaje kopię `domyslne`.
- `zapisz(klucz, wartosc, {tekst}?) → bool`. Przy `false` (brak miejsca, tryb prywatny) pod nagłówkiem strony pojawia się stały komunikat „Nie zapisano ostatnich zmian…” z linkiem do Kopii zapasowej; znika po pierwszym udanym zapisie.
- Pomocnicze: `jeden(v, lista, dom)`, `liczba(v, min, max, dom)`, `kolor(v, dom)`, `obiekt(v)`.
- Inne strony sprawdzają swój stan bez `Stan` (to samo zachowanie bez kopii zapasowej złego zapisu): `uklad.js` (`ustawieniaUkladu`), Formy (`pracownia-formy-fs`, `pracownia-formy`), Rysunek techniczny (`popraw` z nieznaną bazą), Moodboard (szablon i typy elementów tablicy), Portfolio (typy stron, projekty), Plan kolekcji (kolory, looki), Gry i `postepy.js`.

### 4.3 `pomiary-store.js` — `window.PomiaryStore`

Kto używa: `pomiary.html`, `formy.html` i `formy-fs.js` (przez `globalThis`), `uklad.html`/`uklad.js`, `generator-sylwetki.html`, `formy-fs-demo.html`.

- Każde wywołanie czyta localStorage od nowa i oddaje kopie. Jednostki: cm, `shoulderSlope` w stopniach.
- `KEY`; `FIELDS` (33 pola `{klucz FreeSewing, nazwa, en, grupa, min, max, typ:[od,do], jak, jedn}`); `field(k)`.
- `getProfiles()` (od ostatnio zmienionego), `getActiveProfile()`, `setActive(id) → bool`.
- `saveProfile(p) → profil` (normalizuje, `zmieniono = now`, ustawia aktywny, gdy go nie było); `createProfile(nazwa='Nowy profil')` (od razu aktywny); `deleteProfile(id)`.
- `get(profil, klucz)` albo `get(klucz)` (z aktywnego) → cm|null.
- `toFreeSewing(profil?) → {k: mm}` (bez `shoulderSlope`) albo null; `fromFreeSewing(obj w mm) → {k: cm}`.
- `validate(wartosci) → {k:{poziom:'blad'|'uwaga', tekst}}`: granice, wykrycie wartości w mm, 20 relacji między wymiarami.
- `parse(v) → liczba|null` (przecinek i spacje).
- `subscribe(fn) → wypisz`: `fn()` bez argumentów po zapisie w tej karcie i po `storage` z innej.
- Pułapki: błąd zapisu (brak miejsca) jest połykany. Pole `v` nie jest sprawdzane (brak migracji). Nieznane klucze są wycinane przy odczycie.

### 4.4 `swatches.js` — `window.Swatches` (palety do Procreate i Affinity)

Kto używa: `kolory.html`, `narzedzia.html` (`narzedzia-paleta.js`), `teczka.html` (tylko `crc32`).

- `swatchesBlob(nazwa, hexy) → Blob` (`application/zip`): ZIP z jednym `Swatches.json`, **dokładnie 30 pól** (nadmiar ucięty, brak dopełniony `null`), HSB 0–1. Format sprawdzony importem w Procreate. Procreate nie czyta nazw kolorów.
- `aseBlob([{hex, nazwa}]) → Blob`: ASE 1.0 (Affinity, Adobe), RGB, bez grup.
- `zipStore([{nazwa, dane:Uint8Array}]) → Uint8Array`: ZIP STORE, stała data DOS (plik powtarzalny), flaga UTF-8 dla nazw spoza ASCII.
- `swatchesBajty`, `swatchesJson`, `aseBajty`, `crc32(Uint8Array)`, `hexNaRgb`, `hexNaHsb`, `SLOTY = 30`.

### 4.5 `psd.js` — `window.PSD` (PSD z warstwami do Procreate)

Kto używa: `generator-sylwetki.html`, `skan.html`.

- `zapisz({width, height, warstwy}) → Blob` (`image/vnd.adobe.photoshop`), **synchronicznie**.
- `warstwy` od dołu: `{nazwa, canvas | imageData | obraz | kolor:'#hex' | nic (pusta), krycie:0–255, ukryta, x, y}`.
- RGB 8 bit, RLE PackBits, **bez masek** (Procreate źle je czytał), nazwy w Latin-1 i w bloku `luni` (UTF-16). Obraz scalony: biel i widoczne warstwy.
- Rzuca `Error('PSD: zły rozmiar płótna.')`, gdy bok poza 1..30000. Limitu 16,7 MP **nie** sprawdza: pilnuje go wołający.
- Pamięć: tworzy płótno scalone W × H obok płócien warstw wołającego.

### 4.6 `wklej.js` — `window.Wklej` (wklejanie obrazów, np. z Procreate)

Kto używa: `moodboard.html`, `kolekcja.html`, `portfolio.html`, `skan.html`, `narzedzia.html` (i `narzedzia-*.js` przez `zZdarzenia`).

- `podlacz({naObrazy(files), po?|obok?|w?|przycisk?, sluchaj=true, kiedy=()=>true, toast?, klasa='btn alt mala', etykieta='Wklej obraz'}) → {przycisk, odlacz()}`.
  - Przycisk woła `zSchowka()`. Bez dostępu pokazuje zapasowe pole (`contenteditable`, `inputmode="none"`), w które stuknięcie daje systemowe „Wklej”.
  - `sluchaj` podpina `paste` na `document`, ale ignoruje wklejenie do pól tekstowych.
- `zZdarzenia(ev) → File[]`: z `clipboardData` albo `dataTransfer` (najpierw `files`, potem `items`).
- `zSchowka() → Promise<File[]>`: `navigator.clipboard.read()`. Rzuca `Error` z `kod: 'brak-api'|'brak-dostepu'`.
- Pliki bez nazwy dostają `wklejony-RRRRMMDD-GGMMSS.<ext>`.
- Pułapka: w Safari `clipboard.read()` wymaga gestu i pokazuje dymek „Wklej”. WebKit w Playwright odmawia dostępu, więc testy sprawdzają tylko ścieżkę zapasową.

### 4.7 `kopia.js` — `window.Kopia` (kopia zapasowa całej pracy)

Kto używa: `kopia.html`, `index.html` (`przypomnienie`, `ostatnia`, `kiedyTekst`).

- `przeglad() → Promise<{bazy, localStorage, szacunek:{pelna, bezOryginalow}}>`: co jest i ile zajmie kopia.
- `zrob({bezOryginalow, postep}) → Promise<{blob, nazwa:'pracownia-kopia-RRRR-MM-DD.pracownia', manifest, kiedy}>`. ZIP STORE, limit 4 GB i 65535 plików (błąd `kod:'za-duza'`). Prosi o trwałą pamięć.
- `wyslij(kopia) → wynik`: `Aplikacje.wyslijPlik(blob, nazwa, {teczka:false, punkty:false})` bez `await` przed wywołaniem. Datę kopii zapamiętuje przy wyniku innym niż `anulowano`.
- `wczytaj(file) → Promise<{plik, spis, manifest, ls, podglad}>`: tylko czyta i sprawdza. Błędy z `.kod`: `nie-kopia`, `uszkodzona`, `nowsza`. Baza w wersji wyższej niż w `WERSJE_BAZ` (dziś wszystkie `1`) daje `nowsza` i nic nie jest zapisywane. `podglad.plan` to wynik `planScalania`.
- `planScalania(w, wezZKopii?) → Promise<{ls:[{klucz, narzedzie, wynik, opis}], bazy:[{baza, magazyn, zKopii, zastapi, zostaje, puste, tylkoIpad}]}>`: co zrobi „Scal”. Ten sam rachunek co `przywroc`, więc tabela na stronie Kopii mówi prawdę także o tym, co zostanie z iPada.
- `przywroc(w, {tryb:'scal'|'zastap', postep, wezZKopii}) → raport`. Jedna transakcja na bazę. Przy błędzie wszystko wraca do stanu sprzed zmian (błąd z `kod: 'miejsce'|'zapis'|'zablokowana'|'trwa'`). Na koniec `{przywrocono:true}` na kanale Teczki. Raport `localStorage`: `{dodano, zastapiono, scalono, pominieto, usunieto, zostaje:[klucze], konflikty:[klucze], uszkodzone:[klucze]}`.
  - Scal w bazach: rekord z kopii wygrywa, gdy go nie ma albo gdy jest nowszy według pierwszego pola czasu `zmiana`, `zmieniono`, `kiedy`, `dodano`, `utw`. Rekord bez pola czasu zostaje z iPada. Pusty dokument domyślny z iPada („Moja kolekcja”, „Moodboard 1”, „Portfolio” bez treści, `PUSTE_REKORDY`) znika, gdy kopia przynosi do tego magazynu własne rekordy.
  - Scal w localStorage: strategia na klucz (`STRATEGIE` w `kopia.js`). `lista` (Wymiary `profile`, Wycena `modele`, Kalendarz `wpisy`): łączenie po `id`, nowszy według `zmieniono`/`zmiana`, pusty profil albo model z iPada znika. `postepy`: większa liczba punktów i liczników, suma dni, wpisów i odznak. `zbior` / `tablica` (Plan 30, Słownik, Wyzwania, palety, ulubione sylwetki): suma. `gry`, `ilustracja`: lepsze rekordy, suma lekcji. `nowszy` (`pracownia-zuzycie`). `ustawienie` (stan narzędzi, wskaźniki „bieżąca”): z kopii, chyba że na iPadzie jest nowsze pole czasu; listy projektów w Rysunku i ulubione we Wzorach są sumowane. `urzadzenie` (`pracownia-pakiet`, `-diagnostyka`, `-nowosci`): nigdy z kopii, także w „Zastąp”. Klucz nieznany: z kopii, gdy na iPadzie go nie ma albo jest pusty; inaczej zostaje z iPada i trafia na listę różnic z polem „weź z kopii” (`wezZKopii`).
  - Każda wartość z kopii jest sprawdzana (`poprawnyKsztalt`: JSON oczekiwanego typu, rekordy list z `id` tekstowym). Zła wartość jest pomijana w obu trybach i zgłaszana w `uszkodzone`.
  - Zastąp: stan identyczny z kopią (poza kluczami `urzadzenie` i wartościami w złym formacie).
  - Wersja bazy nigdy nie jest podbijana: istniejąca baza jest otwierana w swojej wersji, nowa w wersji z `WERSJE_BAZ`. `Aplikacje` otwiera Teczkę w wyższej wersji taką, jaka jest (naprawa urządzeń po starej, błędnej kopii).
- `ostatnia()`, `przypomnienie(el, {adres?}) → bool` (liczą się tylko klucze z pracą, nie stan urządzenia; `postepy.js` nie zapisuje pustego stanu przy starcie), `kiedyTekst(ms)`, `trwalosc(prosic)`, `miejsce()`, `zapamietaj`, `czyKluczAplikacji`, `narzedzieKlucza`, `nazwaBazy`, `opisMagazynu`, `FORMAT`, `WERSJA`.
- Stałe, które trzeba uzupełniać przy nowym narzędziu: `PRZEDROSTKI`, `KLUCZE_DOKLADNE`, `BAZY_ZNANE` (zapas, gdy brak `indexedDB.databases()`), `NAZWY_KLUCZY`, `NAZWY_BAZ`, `WERSJE_BAZ`, `STRATEGIE` (klucz bez wpisu jest traktowany jak nieznany), `PUSTE_REKORDY`.
- Format pliku: ZIP z `manifest.json`, `localStorage.json` i folderem na bazę (`<baza>/<magazyn>.json`, dane binarne jako osobne pliki `.bin`). Typy spoza JSON mają znacznik `{"$typ": …}` (ArrayBuffer, widoki, Blob, File, Date, Map, Set, NaN…).
- Pułapka: `input[type=file]` na stronie nie ma `accept`, bo iOS wyszarza pliki o nieznanym rozszerzeniu `.pracownia`. Plik jest sprawdzany po treści.

### 4.8 `pakiet.js` — `window.Pakiet` (pliki do pobrania: pędzle, palety, szablony)

Kto używa: `pakiet.html`, `index.html`.

- `manifest({siec}) → Promise<pozycje[]>`: `pakiet/pakiet.json?t=<co 5 min>` z `cache:'no-store'`, zapis w `pracownia-pakiet`. Bez sieci ostatnia zapamiętana kopia, bez niej błąd.
- `noweWersjeTeraz() → n` (synchronicznie, z zapamiętanego manifestu), `noweWersje() → Promise<n>`.
- `czyAktualizacja(poz, s?)`: wersja nowsza niż pobrana (gdy nic nie pobrano: wersja > 1). `czyNowa(poz, s?)`: pozycji nie było w `znane` (przy pierwszej wizycie nic nie jest nowe).
- `stan()`, `pobrana(id)`, `zapiszPobranie(id, wersja)`, `zapiszZnane(lista)`, `KLUCZ`, `ADRES`.
- `pakiet.json`: tablica 50 pozycji `{id, grupa, nazwa, opis, plik, rozmiar, sha256, typ, wersja, gdzie, wskazowka, instrukcja, zmiany}`. Plik jest pobierany jako `pakiet/<plik>?v=<wersja>`.

### 4.9 `kolory-nazwy.js` — `window.KoloryNazwy`

Kto używa: `index.html`, `narzedzia.html`, `kolory.html`, `portfolio.html`, `kolekcja.html`, `moodboard.html`, `wyzwanie.html`, `gry.html`, `kalendarz.html` (przez `wyzwanie-dnia.js`). Działa też w Node.

- `lista`: 157 nazw `{nazwa, dop (dopełniacz), hex, rodzina, en, fr, lab}`.
- `najblizszy(hex, ile?)`: najbliższa nazwa (ΔE w OKLab) albo `ile` najbliższych; `null` przy złym HEX.
- `wKolorze(k) → 'w kolorze <dopełniacz>'`.
- `hexNaRgb` (0–1), `rgbNaHex`, `hexNaOklab`, `oklabNaHex`, `hexNaOklch → [L, C, H°]`, `oklchNaHex(L, C, H)` (poza sRGB zmniejsza C), `deltaE(p, q)`.

### 4.10 `wyzwanie-dnia.js` — `window.WyzwanieDnia`

Kto używa: `index.html`, `wyzwanie.html`, `kalendarz.html` (przez `kalendarz.js`). Przed nim musi stać `kolory-nazwy.js`, inaczej wychodzi inne zadanie (zapas 6 kolorów).

- `dzis(data?)`: deterministyczne z daty (`FNV-1a('pracownia-wyzwanie-' + RRRR-MM-DD)`, mulberry32). Ten sam dzień daje to samo zadanie na każdym urządzeniu, dopóki listy się nie zmienią. `{seed, zdania[4], tekst, czesci:{ubranie, tkanina, kolor, inspiracja, detal, ograniczenie, okazja}, dzienne:true, data}`.
- `generuj(seed)`, `losowe()` (`Math.random`), `klucz(data?)`.
- `historia() → []`, `oznaczZrobione(w)` (bez duplikatów po `seed+data`, ≤400 wpisów), `cofnijZrobione(w)`, `czyZrobione(w)`, `seria(data?)`.
- `wstaw(el, {href}) → wyzwanie|null`: karta na start (ma inline zaokrąglenie i cień, które `index.html` nadpisuje przez `!important`).
- `dane`: listy `UBRANIA`, `TKANINY`, `INSPIRACJE`, `DETALE`, `OGRANICZENIA`, `OKAZJE`. Zmiana list zmienia też zadania z przeszłych dni (historia trzyma tekst, więc jest bezpieczna).

### 4.11 `inspiracje-dnia.js` — moduł ES

Kto używa: `index.html` (`pokazInspiracjeDnia`), `inspiracje.html` (`wczytajInspiracje`, `wybierzNaDzien`).

- `wczytajInspiracje(adres?) → Promise<json>` (jedna obietnica na moduł, zerowana po błędzie), `ADRES_DANYCH`.
- `kluczDnia(data?)`, `wybierzNaDzien(obrazy, data?)`: sortowanie po `id`, `FNV-1a('inspiracje:' + data) % n`. Dodanie obrazów zmienia wybór.
- `inspiracjaDnia(data?, adres?)`, `pokazInspiracjeDnia(el, {adres, strona}) → Promise<obraz|null>`: karta z miniaturą z `inspiracje/min/`. Błędy tylko w `console.warn`.
- Pułapka: miniatury nie są w precache. Offline przed pierwszym obejrzeniem karta ma pusty obrazek.

### 4.12 `kalendarz.js` — `window.Kalendarz`

Kto używa: `kalendarz.html`, `index.html` (`najblizsze(el, 3)`, wołane ponownie przy zmianie rozmiaru). Musi stać po `wyzwanie-dnia.js`.

- `zbierz() → Promise<{wpisy, plan:{zrobione, nastepny, tytul}, wyzwanie:{seria, zrobioneDzis, tekst}}>`: własne wpisy (`uid: <id>@pracownia.kalendarz`) i terminy z Planu kolekcji.
- `kolekcjeZBazy()`: otwiera `pracownia-kolekcja` **bez wersji**, `onupgradeneeded` przerywa transakcję (żeby nie powstała pusta baza), limit 4 s. `zKolekcji(kolekcje)` zamienia je na wpisy tylko do odczytu.
- `stanPlanu()`, `stanWyzwania()`.
- `wystapienia(wpisy, od, do)` (rozwija serie cotygodniowe), `datyWpisu`, `poTerminie(wpisy)`, `jestZadaniem(w)`, `doEksportu(wpisy)`.
- `ics(wpisy, {teraz?, baza?}) → tekst` RFC 5545: CRLF, zawijanie do 75 oktetów, VTIMEZONE Europe/Warsaw, RRULE WEEKLY, VALARM, UID, SEQUENCE.
- `najblizsze(el, n=4, {href}) → Promise<lista>`: najpierw zaległe, potem 120 dni naprzód.
- `czytaj()`, `zapisz(wpisy) → bool`, `popraw(w)`, `nowyWpis(typ)`, `koniecSemestru(s)`, pomocnicze daty i odmiana (`klucz`, `dzis`, `dodajDni`, `roznica`, `dzienTyg`, `odmiana`, `opisDni`, `dataDluga`…), stałe `TYPY`, `WLASNE`, `ETAPY` (kopia z `kolekcja.html`), `KLUCZ`, `STREFA`.

### 4.13 `formy-fs.js` — moduł ES (FreeSewing)

Kto używa: `formy.html` (moduł), `uklad.js`, `formy-fs-demo.html`.

- `WERSJA_FREESEWING = '4.10.2'`, `WZORY` (5: `penelope`, `sandy`, `bella`, `waralee`, `breanna`), `wzor(id)`, `POMIARY` (cm, zakresy), `STOPNIE`, `PRZYKLAD_EU38`, `PRZYKLADY` (`eu34`…`eu46`), `OPCJE`, `OPCJE_WZORU`.
- `opisPomiaru(k)`, `wymiaryZProfilu() → {k:cm}|null`, `brakujacePomiary(id, cm) → [klucz]`.
- `zaladuj(id) → Promise<{Design, i18n, about, theme}>`: `import()` z `vendor/freesewing/`, z pamięcią.
- `opcjeWzoru(id) → Promise<[{klucz, nazwa, opis, typ, min, max, domyslna, krok, jedn, wartosci?}]>`.
- `draft(id, wymiaryCm, opcje={}, zapasCm=1) → Promise<{id, nazwa, svg (1:1 w mm), pieces:[…], warnings, szerMm, wysMm, forma, pattern…}>`. Przelicza cm na mm, procenty z interfejsu dzieli przez 100, przycina wartości spoza zakresu z ostrzeżeniem. Rzuca `Error` z polem `.warnings`.
- `svgBlob(w)`, `svgPodgladu(w)`, `svgOryginalny(w)`.
- `pdfPelny(w) → Blob` (jedna strona wielkości formy), `pdfA4Wbudowany(w, o)` (synchronicznie, własny zapis PDF), `pdfA4(w, {margines, zakladka, pomijajPuste, silnik}) → Promise` (pdf-lib, a gdy się nie wczyta, silnik wbudowany), `pdfLib() → Promise<PDFLib>`. PDF ma `/PrintScaling /None` i `Producer` bez danych osobowych.
- `doKalkulatora(w) → [{n, w, l, q, f}]` (cm, tylko tkanina wierzchnia), `konturyCzesci(w, krok=4)` (dla Układu), `pobierz(blob, nazwa)` (zwykłe pobranie, bez Teczki), `PLIKI_OFFLINE`.
- `vendor/freesewing/`: `wspolne.mjs` to wspólny kawałek esbuild z jednoliterowymi eksportami (nie jest API), `core.mjs` i pięć plików wzorów eksportują `{<Klasa>, about, i18n}`. Siedem plików trzeba przebudowywać razem. Serwer musi podawać `.mjs` jako `text/javascript`.

### 4.14 `uklad.js` — moduł ES (Układ na tkaninie)

Kto używa: `uklad.html` i `formy.html` (dynamiczny `import('./uklad.js')` przy „Policz materiał”). `start()` rusza tylko na stronie z `#tkWzor`, więc moduł da się zaimportować z innej strony; czysta geometria działa w Node.

- Jednostki: mm, y w dół, nitka wzdłuż y. `RASTER = 5`.
- Geometria: `pole`, `bbox`, `bezPetli`, `uprosc(p, tol)`, `nachodza(A, B)`.
- `przygotujElement(…)`, `elementyZFormy(wynikDraft) → {elementy, pominiete}` (tylko `material === 'fabric'`), `prostokat({n, w, l, q, f}, i)` (cm).
- `sztuki(elementy, ust)`, `ksztalt`, `pas(ust)`, `ulozAuto(lista, ust) → {pozycje, dl, proby}` (12 kolejności × 2 kryteria), `swiat`, `sprawdz(lista, pozycje, ust) → {bledy, pary, dl, poleEl, wykorzystanie, cm, metry}`, `metry(dlMm, zapas)`.
- `ustawieniaUkladu()` (sprawdzony `pracownia-uklad`), `ustUkladu(st)`, `zuzycieFormy(wynikDraft) → {metry, cm, ust, poza, pominiete, prostokaty, wylaczone, kompletne}` (to samo co „Ułóż automatycznie”), `zapiszZuzycie({m, opis, belka, zrodlo})`.
- `kalkulatorForm(…)`, `stanForm()`, `wymiaryForm(s)`: **kopie** logiki z `formy.html` (zmiana kształtu `pracownia-formy-fs` w Formach musi pójść też tutaj).

### 4.15 `przeliczniki-dane.js` — `window.Przeliczniki` (w Node `module.exports`)

Kto używa: `przeliczniki.html`. Czyste funkcje, bez DOM.

- `liczba(tekst)` (rozumie `1 5/8`, `½`, przecinek, znaki cala), `pl(x, miejsca=2)`, `ulamek(cale, mianownik=16)`.
- Przeliczenia: `cmNaCale`, `caleNaCm`, `gsmNaOz`, `ozNaGsm`, `mNaJd`, `jdNaM`, `linieNaMm`, `mmNaLinie`, `usDlaNm`, `nmDlaUs`, `NICI.*`.
- Tabele: `rozmiar(system, wartosc)`, `rozmiarDlaWymiaru(miara, cm, tabela)`, `butDlaStopy(cm)`, `przeliczSzerokosc`, `kolumnaSzer`, `przeliczTabela`, `dziurka(sr, gr, wypukly)`, `dobierzZamek(cm, rodzaj)`.
- Dane: `ROZMIARY`, `BUTY`, `TABELA_SZER`, `IGLY`, `GUZIKI`, `ZAMKI_CALE`, `ZRODLA` i inne stałe.

### 4.16 `narzedzia-*.js` — `window.NZ` (`narzedzia.html`, w fali 3 także strony-gospodarze)

- `narzedzia-wspolne.js` daje `NZ`. Każda zakładka to osobny plik, który wpina się w `NZ.PLIKI[id]`:

| Plik | Zakładka | Haczyk testowy |
|---|---|---|
| `narzedzia-wzor.js` | `wzor`, Podgląd wzoru | — |
| `narzedzia-paleta.js` | `paleta`, Paleta ze zdjęcia | `NZ.paleta` |
| `narzedzia-kalk.js` | `kalk`, Kalkulator płótna | `NZ.kalk` |
| `narzedzia-rozm.js` | `rozm`, Tabela rozmiarów | `NZ.rozm` |
| `narzedzia-kol.js` | `kol`, Zestawienie kolekcji | `NZ.kol` |

- API `NZ`:
  - `store.get(k, dom)` / `store.set(k, v)`: JSON pod `'nzp.' + k`.
  - `saveFile(blob, nazwa, komunikat)`: `Aplikacje.wyslijPlik` (Teczka i punkty strony, na której działa moduł), toast z `Aplikacje.komunikat(wynik, co)`, gdzie `co` to `komunikat` bez początkowego „Pobrano”; po anulowaniu cisza. Blob musi być gotowy przed dotknięciem. Do Teczki idą `narzedzie` i `wznow` z `start({…})`, gdy strona je poda.
  - `start()`: `narzedzia.html`, pięć zakładek, hash, `nzp.tab`. `start({tylko: 'wzor'|'paleta'|'kalk'|'rozm'|'kol', narzedzie?, wznow?})`: gość jednej zakładki u gospodarza (PLAN rozbioru Narzędzi): bez paska zakładek, bez zapisu `nzp.tab`, bez pisania do `location.hash`; strefa pliku, suwaki i wybór pliku tylko w sekcji `#<tylko>`; wklejony obraz trafia do gościa tylko wtedy, gdy jego sekcja jest widoczna (inaczej zdarzenie zostaje dla gospodarza). `aktywna()` zwraca wtedy `tylko`. `pokazany()`: gospodarz woła po pokazaniu zakładki z gościem (zdarzenie `nz-zakladka`, odświeża podgląd).
  - `MOTYWY` (tła plansz palety i kolekcji) mają kolory „Arkusza”: tekst `#141414`, drugi `#5B5B5B`, akcent `#D6006E`; „Aksamit” to ciemne tokeny (`#15161B`, `#F4F4F4`).
  - `saveBlob`, `copy(tekst, komunikat)`, `printWith(html, pageCss, gotowe)` (druk przez `window.print()`).
  - `toast`, `esc`, `loadImg`, `slug`, `liczba`, `seg`, `segUstaw`, `wypelnij`, `MOTYWY`, `motyw`, `motywySeg`, `fonty()` (Bodoni Moda i Jost), `fitLine`, `SZERYF`, `BEZSZERYF`, `pokaz(t)` (zakładka, zdarzenie `nz-zakladka`), `aktywna()`, `start()`, `napisStrefy`.
- Color Thief (`vendor/color-thief-3.5.0`): `ColorThief.getPaletteSync(imageData, {colorCount, quality, colorSpace:'oklch'})` i `getSwatchesSync`, zawsze za sprawdzeniem; bez biblioteki działa własny k-means.

### 4.17 Moduły jednej strony

- **`rysunek-techniczny-czesci.js` — `window.RysunekCzesci`** (tylko `rysunek-techniczny.html`): `OPCJE`, `WARSTWY`, `domyslne(baza)`, `popraw(o)` (odrzuca wartości spoza list), `dostepne(o)`, `scena(opcje, {widok, warstwy}) → {widoki, W:2480, H:3508…}`, `svg(scena, {tytul})` (warstwy Inkscape), `rysujNaPlotnie(ctx, scena, {mnoznik})`, `opis(o)`, `materialy(o)`, `pomiary(o)`, `STYL`, `grubosc`, `OS`, `CM_NA_PX`.
- **`ilustracja-rysunki.js` — `window.IlustracjaRysunki`** (tylko `ilustracja.html`): `LEKCJE` (10 lekcji z krokami), `ATLAS` (7 typów fałd), `svg(L, i, tryb?)`, `svgAtlas(a)`, `arkusz(ctx, n, {skala, przezroczyste})`, `arkuszPNG(n, przezroczyste) → Promise<Blob>` (A4 2480 × 3508, ładuje Sofia Sans przed rysowaniem), `nazwaArkusza(n, przezr)`, `A4`. **Plik jest generowany** przez skrypt spoza repozytorium (nagłówek w linii 2): ręczna poprawka zniknie przy przebudowie, a `pakiet/ilustracja/arkusze-ilustracji.zip` nie aktualizuje się sam.
- **`skan.js` — `window.Skan` i Web Worker** (tylko `skan.html`, także jako `new Worker('skan.js')`):
  - `wykryj({w, h, data}) → {rogi:[4 × [x,y]], pewnosc:0–1, metoda}`. Strona prosi o ręczne rogi przy `pewnosc < 0.35`.
  - `homografia(zr, do)`, `prostuj(zrodlo, rogi, W, H) → RGBA`.
  - `czysc(rgba, W, H, {tryb:'olowek'|'kreska', sila, grubosc, drobinki, kolor, skala}) → RGBA` (papier przezroczysty).
  - `rozmiar(mmW, mmH, dpi=300) → {W, H, dpi, ograniczone}`: przycina do `LIMIT_PX = 16 700 000`.
  - `obsluz(typ, dane)`: polecenia `'zrodlo'`, `'wykryj'`, `'podglad'`, `'pelny'`. Protokół workera: `{id, typ, dane}` → `{id, ok, wynik|blad}`, bufory jako transfer. Gdy worker nie wstanie, to samo liczy się w głównym wątku.

---

## 5. Strony

Szablon nagłówka (manifest, apple-touch-icon, dwa `theme-color`, `pracownia.css`, rejestracja `sw.js`, `a.wroc`) mają wszystkie strony narzędzi (sprawdzone). Kolumna „Teczka / Postępy” mówi, co dzieje się z plikami:

- **T+P**: przez `Aplikacje.wyslijPlik`, czyli Teczka i punkty;
- **T**: Teczka bez punktów;
- **—**: nic;
- **licznik**: punkty z własnego klucza (4.2).

### 5.1 Ekran startowy

**`index.html` — Pracownia**

- Lewa kolumna:
  - wyzwanie dnia (`WyzwanieDnia.wstaw`);
  - plan na 30 dni (`pracownia-plan30`);
  - postępy (`Postepy.wstaw`);
  - przypomnienie o kopii (`Kopia.przypomnienie`);
  - najbliższe terminy (`Kalendarz.najblizsze(el, 3)`; poziomo skrypt zdejmuje terminy, dopóki rysunek wykroju ma mniej niż 72 px);
  - inspiracja dnia (moduł `inspiracje-dnia.js`);
  - skróty „Otwórz w” (`data-aplikacje`);
  - link do `instalacja.html`;
  - rysunek wykroju.
- Prawa kolumna: spis 32 wierszy w grupach z `DESIGN.md`.
- Skrypty w kolejności: inline (plan, ilustracja, SW), `aplikacje.js`, `postepy.js`, `pakiet.js`, `kopia.js`, `kolory-nazwy.js`, `wyzwanie-dnia.js`, `kalendarz.js` (po wyzwaniu), moduł `inspiracje-dnia.js`.
- Miniatury liczone skryptem:
  - Pakiet: `Pakiet.noweWersjeTeraz()`, potem `noweWersje()`;
  - Teczka: `Aplikacje.teczka.liczba()`;
  - Kalendarz: wynik `najblizsze()`;
  - Ilustracja: `pracownia-ilustracja-v1`;
  - Plan: `pracownia-plan30`;
  - Wyzwanie: `WyzwanieDnia.seria()`;
  - Gry: `Postepy.stan().punkty` (punkty całej Pracowni);
  - Kopia: `Kopia.ostatnia()`.

  Reszta to stały rysunek albo tekst.
- Dotykać może tylko integrator (`CLAUDE.md`).

### 5.2 Rysuj i krój

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `generator-sylwetki.html` — Sylwetka | croquis 8–10 głów (przód, tył, bok; 1, 3, 5 sylwetek albo 3 widoki) na A4 300 dpi | inline `window.Croquis`, `pomiary-store.js`, `aplikacje.js`, `psd.js` | `generator-sylwetki-v1`, `-ulubione-v1`, `-wymiary-v1`; czyta `pracownia-pomiary` | „Wyślij” PNG i PSD: T+P (bez `meta`, bez `wznow`). „Pobierz PNG/SVG”, „Kopiuj PNG”: — | `sylwetka-…png/svg/psd`; PSD: Papier, Siatka, Sylwetka, Ubranie (pusta) |
| `generator-wzorow.html` — Wzory | 17 bezszwowych raportów, płachta 4096, ziarno pędzla | inline `window.WZORY` i aplikacja, `aplikacje.js` (ładowany po aplikacji) | `wzory-v2` (migracja z `wzory`); adres `#k=` | „Wyślij”: T+P z `wznow` i `opis`; płachta i ziarno: T; „Pobierz PNG/SVG”, `.swatches`, JSON: — | `wzor-…png/svg`, `plachta-…-4096.png`, `ziarno-…-2048.png`, `paleta-<k>.swatches` (własny ZIP, nie `swatches.js`), `pracownia-wzory-kopia.json` |
| `rysunek-techniczny.html` — Rysunek techniczny | flat przód i tył z części, karta techniczna A4 | `aplikacje.js`, `rysunek-techniczny-czesci.js`; pdf-lib wstrzykiwany po ok. 450 ms | `rysunek-techniczny-v1`; adres `#o=` | „Wyślij” PNG i PDF: T+P z `wznow`; „Pobierz” PNG, SVG i karta PNG: T. Wystawia `window.KreatorRysunku` (nikt nie używa) | `rysunek-techniczny-<slug>.png/svg`, `karta-techniczna-<slug>.pdf/png`; SVG z warstwami Inkscape; PDF bez autora w metadanych |
| `formy.html` — Formy podstawowe | 5 form FreeSewing i szkolna spódnica prosta z wymiarów, PDF 1:1 na A4, SVG, kalkulator zużycia | `pomiary-store.js`, `aplikacje.js`, skrypt klasyczny (spódnica, własny PDF, kalkulator), moduł z `formy-fs.js` | `pracownia-formy`, `pracownia-formy-fs`, pisze `pracownia-zuzycie`; adres `#wzory`/`#spodnica`/`#zuzycie` | wszystko przez własne `wyslijPlik(blob, nazwa, tekstToastu)` → `Aplikacje.wyslij` z `wznow`: T+P | `spodnica-prosta-1do1-A4.pdf` (własny zapis PDF, kwadrat 10 cm), `…-1do1.svg` (cm), `<id>-A4.pdf`, `<id>-1do1.svg/pdf` |

Ze skryptu klasycznego w `formy.html` wyciekają globalne `$`, `pokaz`, `toast`, `wyslijPlik`, `pobierz`, `window.wstawElementy` i `window.__formyFS`. Moduł na nich polega. Uwaga: globalne `wyslijPlik` z `formy.html` ma inną sygnaturę niż `Aplikacje.wyslijPlik`.

### 5.3 Twoja praca

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `pakiet.html` — Pakiet | 50 plików (pędzle, palety, szablony, ściągi) do Procreate i Goodnotes, z wersjami | `aplikacje.js`, `pakiet.js` | `pracownia-pakiet`; cache `pracownia-pakiet` | `wyslijPlik(…, {punkty:false, narzedzie:'pakiet', tagi:['pakiet'], teczka:false gdy >20 MB})` | pliki z `pakiet/` |

Pakiet pobiera zawczasu pliki ≤20 MB (widoczne na ekranie i aktualizacje). Większe ruszają przy `pointerdown`. Najwyżej 2 pobrania naraz i 160 MB w pamięci. Sprawdza rozmiar i `sha256` (`crypto.subtle`, tylko HTTPS), przy niezgodności pobiera raz jeszcze. Gdy plik nie jest gotowy, przycisk pokazuje „Przygotowuję N%”, potem „Gotowe. Stuknij jeszcze raz.” (arkusz w tym samym dotknięciu).

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `teczka.html` — Teczka | historia wszystkiego, co wyszło z narzędzi: filtry, oś czasu albo siatka, tagi, notatka, „Wyślij ponownie”, „Otwórz ponownie”, ZIP całości | `swatches.js` (tylko `crc32`), `aplikacje.js`; pdf.js leniwie dla miniatur PDF | baza `pracownia-teczka`, `pracownia-teczka-widok`; adres `#plik=` | wysyłki z `teczka:false`, bez punktów | `teczka-RRRR-MM-DD.zip` (oryginały w folderach dni, miniatury, `teczka.json`) |
| `moodboard.html` — Moodboard | tablica na palec i Pencil: zdjęcia, tekst, kolory, tkaniny, szpilki; PNG do druku, paleta | `kolory-nazwy.js`, Color Thief, `aplikacje.js`, `wklej.js`; `fetch('tkaniny.json')`, `tekstury/*`, Sofia Sans przez `FontFace` | baza `pracownia-moodboard`, `-biezaca`, `-ust`; pisze `pracownia-kolekcja-paleta-z-tablicy` | PNG: T+P (bez `wznow`) | `<slug>-<szablon>-<w>x<h>.png`, A3 przycięte do 16 777 216 px, do 3 prób mniejszych |
| `kolekcja.html` — Plan kolekcji | kolekcja i looki (szkic, ubrania, tkaniny, 6 etapów, termin) | `kolory-nazwy.js`, `aplikacje.js`, `wklej.js`; `fetch('tkaniny.json')` | baza `pracownia-kolekcja`, `-biezaca`, `-ust`; czyta `pracownia-kolory-palety`, czyta i usuwa `-paleta-z-tablicy` | lineup, CSV i kopia JSON: T+P (każdy plik 25 pkt) | `<slug>-lineup-a3.png` (4870 × 3444), `<slug>-plan.csv`, `<slug>-kopia-RRRR-MM-DD.json` (`format:'pracownia-plan-kolekcji'`) |
| `kalendarz.html` — Kalendarz | zajęcia, oddania, przeglądy i terminy z Planu kolekcji; eksport `.ics` | `aplikacje.js`, `kolory-nazwy.js`, `wyzwanie-dnia.js`, `kalendarz.js` | `pracownia-kalendarz`, `-widok`; czyta `pracownia-plan30`, `pracownia-wyzwania`, bazę `pracownia-kolekcja` | `.ics`: T (z `wznow:'kalendarz.html'`, `tagi:['kalendarz']`), bez punktów | `pracownia-terminy.ics`, `pracownia-<slug>.ics` |
| `portfolio.html` — Portfolio | wersje portfolio ze stron (okładka, o mnie, projekty, zakończenie), PDF A4 albo A3 poziomo, PNG stron | `kolory-nazwy.js`, `aplikacje.js`, `wklej.js`; pdf-lib przy eksporcie | baza `pracownia-portfolio`, `-biezace`, `-ust`; czyta bazę `pracownia-kolekcja` i `pracownia-kolekcja-biezaca` | PDF: T+P (dwa kroki: „Przygotuj PDF”, „Zapisz PDF”); PNG stron: wiele plików przez własne `navigator.share` + `zapiszDoTeczki`, czyli T | `<slug>-a4.pdf`, `…-strona-NN.png`; PDF ≤24,5 MB (do 4 prób z niższym dpi) |

PDF Portfolio ma polskie litery w Helvetice przez `/Differences`, a tytuły w krojach wystawowych są osadzone jako PNG 300 dpi z niewidocznym tekstem. `Author` i imię w `Title` są puste, chyba że zaznaczy „Wpisz imię i nazwisko jako autora w danych pliku PDF” (`P.wpiszAutora`); na stronach portfolio imię jest zawsze. Projekt z kolekcji, która już jest w portfolio, dodaje się drugi raz dopiero po potwierdzeniu. Wzorcowe przycinanie wycinka `drawImage`: `rysujWycinek`.

### 5.4 Kolor i wzór

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `narzedzia.html` — Narzędzia projektantki | pięć zakładek (4.16): podgląd wzoru, paleta ze zdjęcia, kalkulator płótna, tabela rozmiarów, zestawienie kolekcji | `kolory-nazwy.js`, `aplikacje.js`, `swatches.js`, Color Thief, `wklej.js`, `narzedzia-wspolne.js` i 5 zakładek, `NZ.start()` | `nzp.*`; adres `#wzor`…`#kol` | pliki przez `NZ.saveFile`: T+P (jedno `narzedzie` na 5 zakładek, bez `wznow`); druk: — | `raport-<slug>-<cm>cm.png`, `paleta-<slug>.swatches/.ase/.png`, `tabela-rozmiarow….csv`, `kolekcja-<slug>.png` (A3 4961 × 3508, A4, 16:9) |
| `kolory.html` — Harmonie kolorów | kolor bazowy i 6 harmonii w OKLCH, podgląd 60/30/10 na stroju, kontrast WCAG, zapis palet | `kolory-nazwy.js`, `swatches.js`, `aplikacje.js` | `pracownia-kolory-stan`, `pracownia-kolory-palety`; adres `?kolor=` | `.swatches` i `.ase`: T+P; karta PNG: pobranie + `zapiszDoTeczki`, czyli T | `<slug>.swatches`, `<slug>.ase`, `<slug>.png` (karta w Sofia Sans przez `FontFace`, wzorzec) |

Podgląd wzoru, Paleta ze zdjęcia, Kalkulator płótna, Tabela rozmiarów i Zestawienie kolekcji to wiersze startu prowadzące do `narzedzia.html#…`.

### 5.5 Krój i szyj

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `pomiary.html` — Wymiary | profile wymiarów (33 pola FreeSewing) z rysunkiem, gdzie mierzyć; kopia JSON, karta do druku | `pomiary-store.js`, `stan.js`, `aplikacje.js` (kopia JSON przez `wyslijPlik`) | `pracownia-pomiary` | — (własne pobranie JSON, druk) | `wymiary-RRRR-MM-DD.json` (`format:'pracownia-pomiary'`); import przyjmuje też eksport FreeSewing w mm |
| `wykroje-a4.html` — Wykrój na A4 | duży PDF z wykrojem (A0) na kartki A4 albo Letter 1:1, kwadrat kontrolny, mapa, pomijanie pustych kartek | inline, `aplikacje.js`; pdf-lib (wstrzykiwany), pdf.js (`import()`) | brak (wszystko w pamięci) | „Udostępnij PDF”: T+P (dwa kroki); „Pobierz PDF”: — | `<nazwa>-A4.pdf` / `-Letter.pdf` |
| `uklad.html` + `uklad.js` — Układ na tkaninie | elementy formy i prostokąty na belce, metry do kupienia, wykorzystanie, przeniesienie do Wyceny | `pomiary-store.js`, `aplikacje.js`, moduł `uklad.js` (importuje `formy-fs.js`); Sofia Sans przez `FontFace` | `pracownia-uklad`; czyta `pracownia-formy-fs`, profil; pisze `pracownia-zuzycie` | PNG i PDF: T (z `wznow`), bez punktów | `uklad-<forma>-<szer>-<warstwa>.png/pdf` (PNG ≤2400 px) |
| `przeliczniki.html` — Przeliczniki | 7 zakładek: długość, rozmiary, buty, tkaniny, igły i nici, guziki, zamki | `przeliczniki-dane.js` | `przeliczniki-*` (tekst); adres `#<zakładka>` | brak plików (kopiowanie do schowka) | — |
| `tkaniny.html` — Tkaniny | atlas 65 tkanin i dzianin z filtrami i kartą | inline, `fetch('tkaniny.json')`, `tekstury/*` | brak; adres `#<id>`, `?druk` | brak plików | — |
| `szwy.html` — Szwy i wykończenia | 31 technik w 5 grupach z przekrojem i widokiem z góry | inline, `fetch('szwy.json')` | brak; adres `#<id>`, `?druk` | brak plików | — |
| `wycena.html` — Wycena modelu | koszt uszycia, marża albo narzut, VAT, cena hurtowa i detaliczna | `stan.js`, `aplikacje.js` (CSV przez `wyslijPlik`); `window.Wycena` dla testów | `pracownia-wycena`; czyta `pracownia-zuzycie` | — (własne pobranie CSV, druk) | `wycena-<nazwa>.csv`, `wyceny-RRRR-MM-DD.csv` (BOM, średnik), wydruk A4 |

Struktura danych: `tkaniny.json` = `{wersja, tkaniny:[65 × {id, pl, en, fr, grupa, wlokno, sklad, rodzaj, splot, gramatura:[min,max], drape:1–5, polysk:1–5, rozciagliwosc:0–3, zastosowania, zast_tagi, trudnosc:1–3, igla, scieg, pielegnacja, szerokosc, tekstura, kolor, rozpoznasz…}]}`. `szwy.json` = `{wersja, grupy:{id:nazwa}, szwy:[31 × {id, grupa, pl, en, fr, trudnosc, kiedy, tkaniny, kroki, wskazowka, przekroj:[prymitywy], gora:[prymitywy]}]}`.

### 5.6 Ucz się i buduj markę

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `ilustracja.html` — Ilustracja modowa | 10 lekcji krok po kroku z rysunkami, ćwiczenie i arkusz A4 do Procreate | `aplikacje.js`, `ilustracja-rysunki.js` | `pracownia-ilustracja-v1`; adres `#lekcja-N` | arkusz PNG: przez `Aplikacje.wyslij` T; postęp: licznik | `ilustracja-NN-<id>[-przezroczysty].png` (2480 × 3508) |
| `skan.html` + `skan.js` — Skan szkicu | zdjęcie kartki na wyprostowaną czystą linię, PNG 300 dpi i PSD z 3 warstwami | `aplikacje.js`, `wklej.js`, `psd.js`, `skan.js` (+ worker) | `pracownia-skan-v1` (same ustawienia, zdjęcia nie są zapisywane) | „Przygotuj pliki”, potem „Wyślij PNG” / „Wyślij PSD”: T+P | `skan-szkicu-RRRRMMDD-GGMM.png/.psd` |
| `plan-30-dni.html` — Plan na 30 dni | 30 krótkich zadań z odhaczaniem | tylko inline | `pracownia-plan30` | licznik | — |
| `wyzwanie.html` — Wyzwanie dnia | codzienne zadanie, losowanie, seria, historia, karta PNG | `kolory-nazwy.js`, `wyzwanie-dnia.js`, `aplikacje.js`; Sofia Sans przez `FontFace` | `pracownia-wyzwania`, `pracownia-wyzwanie-losowe` | karta: własne `navigator.share` (z tytułem i tekstem) + `zapiszDoTeczki`, czyli T; postęp: licznik | `wyzwanie-RRRR-MM-DD.png` (1080 × 1350) |
| `inspiracje.html` — Inspiracje | 201 obrazów muzealnych w domenie publicznej: filtry, szukanie, podgląd z przybliżaniem, linki do Pinteresta, źródła i licencje | moduł `inspiracje-dnia.js` | brak; adres `#obraz=<id>`; cache obrazów | zapis obrazu: własne `navigator.share` albo pobranie: — | oryginalny JPEG |
| `slownik.html` — Słownik mody | 179 haseł PL, EN, FR w 5 kategoriach, lista i fiszki | tylko inline | `pracownia-slownik-umiem` (indeksy); adres `#lista`/`#fiszki` | licznik | — |
| `gry.html` — Gry | 5 gier (tkaniny, epoki, słówka, kolory, szwy), seria, poziomy, odznaki | `kolory-nazwy.js`, `aplikacje.js`, `postepy.js`; `fetch` JSON i kodu stron (przepływ 13) | `pracownia-gry`, `pracownia-postepy`; adres `#<gra>` | karta: `Aplikacje.wyslij` T; punkty: `Postepy.dodaj('gra-<id>', …, {gry:1, 'gry-bez-bledu', 'trafienia-…'})` | `gra-<id>-RRRR-MM-DD.png` (1080 × 1350) |
| `marka.html` — Metki i hangtagi | metka 5 × 2 cm i hangtag 5 × 9 cm z nazwą marki, PNG 300 dpi | `aplikacje.js` (PNG z `toDataURL`, `wyslijPlik` w tym samym dotknięciu) | `pracownia-marka` | T, 10 pkt | `metka-5x2cm.png`, `hangtag-przod-5x9cm.png`, `hangtag-tyl-5x9cm.png` |

Inspiracje mają źródło i licencję przy każdym obrazie w `inspiracje.json`: `{id, motyw, epoka, tytul, tytul_oryg, data, rok, tworca, muzeum, muzeum_krotko, url, licencja, licencja_url, plik, miniatura, w, h, mw, mh}`. Obrazy leżą w `inspiracje/<motyw>/` (do 1600 px), miniatury w `inspiracje/min/` (480 px).

### 5.7 Twoje dane i pomoc

| Strona | Cel | Skrypty | Pamięć | Teczka / Postępy |
|---|---|---|---|---|
| `kopia.html` — Kopia zapasowa | cała praca w jednym pliku `.pracownia`, przywracanie (scal albo zastąp), miejsce na iPadzie i trwała pamięć | `aplikacje.js`, `kopia.js` | wszystko z rozdziału 2 (odczyt i przywracanie), `pracownia-kopia-*` | `teczka:false, punkty:false` (dwa kroki: „Zrób kopię”, „Zapisz kopię (X MB)”) |
| `instalacja.html` — Jak zainstalować | instrukcje: pędzle, palety, PSD, PDF w Goodnotes, Canva, Affinity, tapety, kalendarz, kopia, aktualizacja, Wi-Fi | tylko rejestracja SW | brak | — |

---

## 6. Service worker

`sw.js`, zarejestrowany z każdej strony (`navigator.serviceWorker.register("sw.js")`). Zakres: katalog aplikacji.

- **Wersja.** `WERSJA = 'pracownia-vNN'` to nazwa pamięci z plikami aplikacji. Każda zmiana pliku z `PLIKI` wymaga podbicia, inaczej iPad dalej podaje stare pliki z pamięci. Gdy jest `dev/zbuduj_sw.py`, lista i wersja powstają z niego (`--pisz`), nie ręcznie.
- **Instalacja.** `caches.open(WERSJA).addAll(PLIKI)` z `new Request(url, {cache:'reload'})` (omija pamięć HTTP przeglądarki, GitHub Pages ma `max-age=600`, więc nowa wersja nie dostaje starych plików), potem `skipWaiting()`. `addAll` obejmuje pliki konieczne i jest atomowe: przy błędzie pusta nowa pamięć jest usuwana, a stara wersja zostaje w całości. Duże pliki potrzebne tylko w eksportach (`vendor/pdf*`, kroje Bodoni i Jost, zrzuty `instalacja/`) idą osobno: ich błąd nie blokuje nowej wersji, dociągną się przy pierwszym użyciu. **Jeden brakujący plik z listy (404) przerywa instalację całej pamięci offline.** Dlatego w `PLIKI` mogą być tylko pliki śledzone w git i obecne na serwerze. Licencje z `vendor/` celowo nie są na liście.
- **Aktywacja.** Usuwa wszystkie pamięci poza `WERSJA`, `pracownia-inspiracje-obrazy` i `pracownia-pakiet`, potem `clients.claim()`. Otwarta strona, którą przejął nowy worker (`controllerchange`, gdy już miała kontroler), pokazuje „Jest nowa wersja Pracowni. Odśwież” (druga linia skryptu w szablonie strony, `DESIGN.md`), bo jej HTML jest stary, a leniwie ładowane moduły przyszłyby już z nowej pamięci.
- **Do pamięci trafia tylko dobra odpowiedź:** `ok`, `type === 'basic'`, bez `redirected` (`dobra()` w `sw.js`). Strona błędu (404, 500) ani przekierowanie hotspotu nigdy nie zastępują kopii.
- **Strategie w `fetch`** (tylko GET z tego samego originu):

| Żądanie | Strategia |
|---|---|
| `…/inspiracje/**/*.jpg` | najpierw pamięć `pracownia-inspiracje-obrazy`, potem sieć z dopisaniem. Limit 450 wpisów, ucinane od najstarszego |
| `…/pakiet/pakiet.json` | najpierw sieć, zapis pod kluczem bez `?t=`. Bez sieci ostatnia kopia |
| `…/pakiet/**` | najpierw dokładny adres (`?v=N`) z pamięci `pracownia-pakiet`, potem sieć. Zapis tylko pliku ≤25 MB (sprawdzane po prawdziwym rozmiarze), stare wersje tej ścieżki są kasowane. Bez sieci dowolna wersja (`ignoreSearch`) |
| `…/inspiracje.json` | sieć najwyżej 2,5 s (gdy jest kopia), potem pamięć; sieć odświeża kopię w tle |
| nawigacja albo `Accept: text/html` | sieć najwyżej 2,5 s, gdy strona jest w pamięci; po tym czasie, przy błędzie albo przekierowaniu: kopia z pamięci (`ignoreSearch`), a sieć dokończy odświeżanie w tle (przerywane po 15 s). Kopia zapisywana bez parametrów adresu. Strony bez kopii: sieć, bez sieci `./` |
| reszta | najpierw pamięć, potem sieć z dopisaniem do `WERSJA` (tylko dobra odpowiedź) |

- `fetch('plan-30-dni.html')`, `fetch('slownik.html')` i podobne z `kalendarz.js` i `gry.html` mają `Accept: */*`, więc idą gałęzią „najpierw pamięć”.
- `PLIKI` (104 pozycje przy v20): `./`, wszystkie strony z korzenia, `pracownia.css`, manifest, ikony, 9 fontów woff2, wszystkie moduły `.js`, `inspiracje.json`, `tkaniny.json`, `szwy.json`, 10 tekstur, 9 obrazów `instalacja/`, 7 plików `vendor/freesewing/*.mjs`, Color Thief, pdf-lib, pdf.js z workerem. Nigdy `pakiet/**` ani obrazy `inspiracje/**`. `formy-fs-demo.html` nie jest na liście.

---

### 6.1 Bezpieczeństwo danych z zewnątrz

- Każda strona ma w `<head>` meta `Content-Security-Policy` (szablon w `DESIGN.md`): `default-src 'self'`, `connect-src 'self'`, skrypty i style tylko z Pracowni (plus wbudowane), obrazy też `data:` i `blob:`, workery `blob:`, bez `object`, `base`, formularzy i ramek. `gry.html` ma dodatkowo `'unsafe-eval'` (wycinki kodu z `tkaniny.html`, `szwy.html`, `slownik.html` przez `new Function`, rozdział 3, punkt 13). Nowa strona bez tej meta albo z zasobem spoza originu to błąd.
- Dane z plików (kopia `.pracownia`, kopia Planu kolekcji, plik wymiarów) i z pamięci traktujemy jak obce: wszystko, co nie jest stałą z kodu, idzie do HTML przez pełne `esc` (`& < > " '`), liczby przez `Number`. Identyfikatory z importu: Plan kolekcji zawsze nadaje nowe `id`, Wymiary przyjmują tylko `[\w-]{1,40}` (inaczej nowe), Kalendarz czyści id kolekcji przed `.ics`. `postepy.js` i Gry sprowadzają zapis do typów przy odczycie.

## 7. Pułapki Safari na iPadzie

Testy na komputerze (Chromium, WebKit z Playwright) nie odtwarzają tych zachowań. Każda z nich ma w kodzie wzorzec, który trzeba powtarzać.

1. **Arkusz udostępniania tylko w tym samym dotknięciu.** `navigator.share` musi zostać wywołane synchronicznie w obsłudze dotknięcia, zanim padnie pierwszy `await`. `Aplikacje.wyslijPlik` robi to sam, ale tylko wtedy, gdy dostanie **gotowy blob**. Wzorce:
   - przygotowanie z wyprzedzeniem po zmianie ustawień: `scheduleBlob` w Sylwetce, `przygotujPozniej` we Wzorach, `rozgrzej` w Rysunku, `przygotujPdf` w Formach, `przygotuj` w Narzędziach;
   - dwa przyciski: „Przygotuj …”, potem „Zapisz/Wyślij …” (Skan, Wykrój na A4, Portfolio PDF, Teczka ZIP, Kopia);
   - prosty blob zbudowany synchronicznie w obsłudze (Kalendarz `.ics`, `.swatches` i `.ase` w Harmoniach, CSV w Planie kolekcji).

   - `Aplikacje.przyciskWysylki` robi wariant „dwa przyciski” jednym przyciskiem (pierwsze dotknięcie przygotowuje, drugie wysyła); używaj go dla każdego pliku, który powstaje po `await`.

   Po `await` Safari odrzuca `share` (`NotAllowedError`), a `wyslijPlik` po cichu pobiera plik.
2. **Anulowanie arkusza.** `Aplikacje.wyslij` zwraca `true` także po anulowaniu. Toast „Wysłano…” pokazuj tylko, gdy `Aplikacje.ostatniWynik !== 'anulowano'` (albo użyj wyniku `wyslijPlik`). Po anulowaniu nie ma punktów, a Teczka i tak ma plik (zapis rusza przed wynikiem; ponowna próba w ciągu 10 minut nie robi duplikatu).
3. **IndexedDB: ArrayBuffer zamiast Bloba.** Bloby w IndexedDB bywały zawodne w starszym Safari, a WebKit z Playwright na Windows ich nie zapisuje. Zapisuj `{buf: ArrayBuffer, typ}` i składaj Blob przy odczycie.
4. **Limit płótna 16 777 216 px (4096 × 4096) na jedno płótno**, plus limit łącznej pamięci płócien. Przekroczenie nie rzuca błędu: `getContext` albo `toBlob` daje `null`, a płótno jest puste. Licz rozmiar przed utworzeniem (`Skan.rozmiar`, `LIMIT_PX` w Moodboardzie i w Zestawieniu kolekcji, próby co 75% w Planie kolekcji). Po użyciu zwalniaj płótno (`canvas.width = canvas.height = 0`). A4 300 dpi to 8,7 MP i się mieści, A3 300 dpi (17,4 MP) już nie.
5. **`drawImage` z wycinkiem (9 argumentów).** Przytnij wycinek źródła do `[0, szerokość] × [0, wysokość]` obrazu i tak samo przytnij cel. WebKit nie rysuje nic, gdy wycinek choć o ułamek piksela wychodzi poza obraz (Chromium przycina sam). Wzory: `rysujWycinek` w `portfolio.html`, `rysujPokryj` w `gry.html`, `rysujLupe` w `skan.html`.
6. **Fonty na płótnie.** Przed rysowaniem tekstu załaduj krój przez `new FontFace(…).load()` + `document.fonts.add()` albo `document.fonts.load('600 40px "Sofia Sans"')`. Inaczej Safari narysuje krój zastępczy. Wzorzec: `zaladujFonty` w `kolory.html`. SVG wczytany jako `<img>` nie widzi fontów strony: używaj w nim krojów systemowych albo rysuj na płótnie.
7. **SVG jako obraz** potrzebuje `width` i `height` w pikselach, inaczej Safari go nie narysuje (`miniSvg` w `aplikacje.js`).
8. **`input[type=file]` z `accept` i nieznanym rozszerzeniem** wyszarza plik w Plikach (dlatego Kopia nie ma `accept`). `capture="environment"` otwiera aparat.
9. **Schowek.** `navigator.clipboard.read()` wymaga gestu i pokazuje systemowy dymek „Wklej”. `ClipboardItem` z Promise zachowuje gest przy zapisie obrazu (Sylwetka).
10. **Pamięć może zniknąć.** Safari usuwa dane aplikacji przy braku miejsca albo długim nieużywaniu. Ratunek: `navigator.storage.persist()` (Teczka, Portfolio, Moodboard, Kopia) i Kopia zapasowa.
11. **localStorage rzuca** przy braku miejsca i w trybie prywatnym. Każdy zapis w `try/catch`.
12. **Tryb standalone.** `target="_blank"` przenosi do Safari. Schematy URL (`si.savage.procreate://`) otwierają aplikację po pytaniu „Otworzyć w …?”. `<a download>` z callbacku asynchronicznego bywa zawodne.
13. **Gesty.** Płótna do rysowania mają `touch-action:none` i Pointer Events z `setPointerCapture`. Systemowy zoom blokuje się przez `gesturestart`/`gesturechange` z `preventDefault`. Podwójne dotknięcie liczy się ręcznie (`dblclick` z dotyku nie zawsze przychodzi).
14. **PDF z polskimi literami bez osadzania fontu:** Helvetica Type1 z własnym `/Differences`. Dziś są trzy niezgodne wersje (rozdział 8).
15. **Bez danych osobowych w metadanych** PDF, ZIP i PSD: ustaw `Title`, `Creator` i `Producer` jawnie, bez `Author` (wyjątek: Portfolio, gdzie autorem jest to, co wpisze użytkowniczka).

---

## 8. Znane niespójności

Pełna lista z dowodami (plik:linia) jest w notatkach audytu poza repozytorium. Najważniejsze dla każdego, kto zmienia kod:

- **Pobrania bez punktów:** „Pobierz …” w Sylwetce, Wzorach (PNG, SVG, `.swatches` ze `swatches.js`) i Wykroju na A4 trafia do Teczki przez `zapiszDoTeczki`, ale bez punktów (punkty daje wysłanie). Druk (`window.print()`) nigdzie nie trafia do Teczki.
- **Bez punktów, choć z Teczką:** Układ na tkaninie, Kalendarz, wszystkie `zapiszDoTeczki` (pobrania w Rysunku, płachta i ziarno we Wzorach, karta PNG w Harmoniach, PNG stron w Portfolio).
- **Kruche powiązania przez tekst źródła:** Gry (`tkaniny.html`, `szwy.html`, `slownik.html`) i Kalendarz (`plan-30-dni.html`).
- **Trzy kodowania polskich liter w PDF** (`formy.html`, `formy-fs.js`, `wykroje-a4.html`; kopie w `rysunek-techniczny.html`, `portfolio.html`, `uklad.js`) i **cztery pisarki ZIP** (`swatches.js`, `teczka.html`, `kopia.js`, `generator-wzorow.html`).
- **`wznow` raz bezwzględny** (z `location.origin`: Wzory, Rysunek, Formy, Układ), **raz względny** (Kalendarz). Po przywróceniu kopii pod innym adresem bezwzględne linki znikają.
- **`gry` nie ma w `NARZEDZIA`**, a pliki Gier trafiają do Teczki z nazwą z `<title>`.
- **Zasady fontów w trzech miejscach mówią co innego** (`DESIGN.md`, komentarz w `pracownia.css`, komentarz w `sw.js`). W kodzie Bodoni Moda i Jost używają Moodboard, Portfolio, Rysunek techniczny, Narzędzia i Wykrój na A4.
- **Stare wartości kolorów** spoza tokenów w `narzedzia-wspolne.js` (`MOTYWY`), `szwy.html` (legenda), `tkaniny.html`, `formy.html` (szkic ułożenia).
