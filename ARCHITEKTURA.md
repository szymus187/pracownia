# Pracownia: architektura

Mapa aplikacji dla każdego, kto zmienia kod: co jest na której stronie, co gdzie się zapisuje, które moduły są wspólne i jak dane płyną między narzędziami. Wszystko jest wyprowadzone z kodu (stan: `sw.js` `pracownia-v48`, 3.12.2026). Gdy kod i ten plik się rozjadą, rację ma kod, a ten plik trzeba poprawić w tym samym commicie.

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
  - **klasyczne skrypty** (IIFE), które wystawiają obiekt na `window`: `Kolor`, `Reka`, `Aplikacje`, `Arkusz`, `Dotyk`, `Przenies`, `PelnyPodglad`, `Postepy`, `PomiaryStore`, `Swatches`, `PSD`, `Wklej`, `Kopia`, `Pakiet`, `KoloryNazwy`, `WyzwanieDnia`, `Kalendarz`, `Przeliczniki`, `RysunekCzesci`, `IlustracjaRysunki`, `Skan`, `NZ`, `WZORY`, `WzoryRysuj` (4.19) i `TablicaDodaj` (4.20);
  - **moduły ES** (`import`): `formy-fs.js`, `uklad.js`, `inspiracje-dnia.js`, `szukaj-zasoby.js`, `projektor-silnik.js`, `vendor/freesewing/*.mjs`, `vendor/pdfjs-6.5.438/*.mjs`.
- Biblioteki w `vendor/` (lokalnie, bez CDN): pdf-lib 2.11.1, pdf.js 6.5.438, FreeSewing 4.10.2 (zbudowany esbuildem do ESM), Color Thief 3.5.0. Fonty w `fonty/` (Sofia Sans, Bodoni Moda, Jost; woff2).
- Duże zasoby poza pamięcią instalacji: `inspiracje/` (201 obrazów + 201 miniatur, ok. 47 MB) i `pakiet/` (98 plików, ok. 240 MB). Mają własne pamięci w `sw.js` i pobierają się dopiero przy użyciu.

### Pliki w korzeniu

| Rodzaj | Pliki |
|---|---|
| Strona startowa | `index.html` |
| Strony (32) | `generator-sylwetki`, `generator-wzorow`, `rysunek-techniczny`, `formy`, `pakiet`, `teczka`, `moodboard`, `kolekcja`, `kalendarz`, `portfolio`, `narzedzia` (od Zamknięcia tylko przekierowanie), `kolory`, `pomiary`, `wykroje-a4`, `uklad`, `przeliczniki`, `tkaniny`, `szwy`, `wycena`, `ilustracja`, `skan`, `plan-30-dni`, `wyzwanie`, `inspiracje`, `slownik`, `gry`, `marka`, `kopia`, `instalacja`, `nowosci`, `diagnostyka`, `projektor` (`.html`) |
| Moduły wspólne | `kolor.js` (w `<head>` każdej strony, 4.1b), `wzory-rysuj.js` (Wzory, Rysunek techniczny, Moodboard, 4.19), `tablica-dodaj.js` (Inspiracje, Wzory, 4.20), `aplikacje.js`, `arkusz.js`, `dotyk.js` (4.1c), `przenies.js` (4.1d), `pelny-podglad.js` (4.1e), `postepy.js`, `pomiary-store.js`, `swatches.js`, `pedzel.js` (+ dane `pedzel-szablon.js`), `procreate.js` (4.18), `psd.js`, `wklej.js`, `kopia.js`, `pakiet.js`, `kolory-nazwy.js`, `wyzwanie-dnia.js`, `inspiracje-dnia.js`, `kalendarz.js` |
| Moduły jednej strony | `ostatnie.js` (tylko start, 4.16a), `szukaj-zasoby.js` (tylko start, ładowany przy pierwszym szukaniu, 4.16b), `nowosci.js`, `diagnostyka.js`, `formy-fs.js` (Formy, Układ), `uklad.js`, `przeliczniki-dane.js`, `narzedzia-*.js` (6, goście u gospodarzy), `skan.js` (też Web Worker), `rysunek-techniczny-czesci.js`, `ilustracja-rysunki.js` (plik generowany, patrz 4.17), `metki-kroje.js` (plik generowany), `metki-dane.js`, `metki-silnik.js` (Metki), `projektor-silnik.js` (Projektor, 4.17), `stemple.js` + `stemple-szablon.js` (Rysunek techniczny, 4.17) |
| Dane | `inspiracje.json`, `tkaniny.json`, `szwy.json`, `pakiet/pakiet.json` |
| Styl i PWA | `pracownia.css`, `manifest.webmanifest`, `sw.js`, `ikony/`, `fonty/`, `tekstury/` (10 próbek tkanin), `instalacja/` (7 zrzutów do instrukcji) |
| Poza aplikacją | `formy-fs-demo.html` (nieśledzona strona testowa FreeSewing, `noindex`, nic do niej nie linkuje), `docs/` (obrazy do README), `dev/` (skrypty kontrolne) |

---

## 2. Rejestr pamięci

**To jest jedyne źródło prawdy o tym, co Pracownia zapisuje.** Nowy klucz albo nowa baza: dopisz wiersz tutaj w tym samym commicie.

Zasada nazw: klucze localStorage i bazy IndexedDB zaczynają się od `pracownia-`. Wtedy Kopia zapasowa obejmie je sama (rozdział 4.7). Starsze narzędzia mają inne przedrostki i są dopisane do `PRZEDROSTKI` w `kopia.js`: `nzp.`, `przeliczniki-`, `generator-sylwetki-`, `rysunek-techniczny-`, `wzory-` oraz dokładny klucz `wzory`. sessionStorage używa tylko ekran startowy (`pracownia-start-przewin`, poza kopią).

### 2.1 localStorage

Kolumna „Kopia” podaje nazwę, pod którą klucz pokazuje się na stronie Kopii (`NAZWY_KLUCZY` w `kopia.js`). „Pracownia” oznacza brak wpisu.

| Klucz | Pisze | Czyta też | Kształt wartości | Kopia |
|---|---|---|---|---|
| `pracownia-pomiary` | `pomiary-store.js` (strona `pomiary.html`) | `formy.html`, `formy-fs.js`, `uklad.js`, `generator-sylwetki.html` (wszyscy przez `PomiaryStore`) | `{v:1, aktywny:id\|null, profile:[{id:'p…', nazwa≤80, uwagi≤2000, data:'RRRR-MM-DD', zmieniono:ms, wartosci:{<klucz FreeSewing>: cm}}]}`. `shoulderSlope` w stopniach. 36 pól (`PomiaryStore.FIELDS`) | Wymiary |
| `pracownia-formy` | `formy.html` (Spódnica prosta) | brak | `{ot, ob, dl, wb, lt, lb}` w cm (talia, biodra, długość, wysokość bioder, luzy) | Formy |
| `pracownia-formy-fs` | `formy.html` (moduł, lista form) | `uklad.js` (`stanForm`, nasłuch `storage`) | `{id:<id z WZORY>, zrodlo:'profil'\|'przyklad', zapas:0\|1\|1.5, opcje:{[id]:{[opcja]:liczba(procent jako 10)\|bool\|string}}, reczne:{profil:{k:cm}, przyklad:{k:cm}}}` | Formy |
| `pracownia-zuzycie` | `formy.html` („Przenieś do wyceny” po „Policz materiał”; przy Spódnicy prostej ze `zrodlo:'formy-prostokaty'`) **i** `uklad.js` („Przenieś do wyceny”); wszyscy przez ten sam kształt, tylko po dotknięciu, nigdy samym otwarciem | `wycena.html` (przycisk „Wstaw zużycie z … (m, wiek)”, odświeżany po `storage` i `pageshow`) | `{m: metry (w górę do 0,1), opis, belka: cm, kiedy: ms, zrodlo: 'formy'\|'uklad'\|'formy-prostokaty', kompletne: true}`. Wynik z elementem poza tkaniną albo nachodzącymi nie jest zapisywany. Stare zapisy bez `zrodlo` Wycena opisuje jako „z Form” | Układ na tkaninie |
| `pracownia-uklad` | `uklad.js` | brak | `{v:1, wzor, szer:140\|150, szerInna, inna, warstwa:'zlozona'\|'pojedyncza', kierunek, obrot90, raport, brzeg, zapas, prost:[{n,w,l,q,f}], wyl:[id], widok, przyciagaj, uklad:{podpis, poz:[{k, rot, flip, x, y, poza?}]}\|null}` (cm, pozycje w mm) | Układ na tkaninie |
| `pracownia-wycena` | `wycena.html` | brak | `{v:1, aktywny, modele:[{id, nazwa, uwagi, materialy:[{n,cena,zuz}], dodatki:[{n,il,j,cena}], robocizna:[{n,h}], stawka, ks, metoda:'marza'\|'narzut'\|'mnoznik', zysk, vat:'23'\|'zw', mnDet, zmieniono}]}`. Liczby bywają **tekstem z pola** (`'1,6'`): czytaj przez `num()` | Wycena modelu |
| `generator-sylwetki-v1` | `generator-sylwetki.html` | brak | `{view, grid, gridExport, heads:8–10, shoulders, waist, hips, legs, stroke, zestaw:'1'\|'3'\|'5'\|'3w', flip, trace, white, mode:'suwaki'\|'wymiary'}` | Sylwetka |
| `generator-sylwetki-ulubione-v1` | jw. | brak | `[{name≤24, heads, shoulders, waist, hips, legs, stroke}]`, ≤12 | Sylwetka |
| `generator-sylwetki-wymiary-v1` | jw. | brak | `{height?, shoulderToShoulder?, chest?, waist?, seat?, waistToFloor?}` w **mm** (kopia z profilu, przeliczona ×10) | Sylwetka |
| `wzory-v2` | `generator-wzorow.html` | `rysunek-techniczny.html`, `moodboard.html` (przez `WzoryRysuj.zrodla()`: bieżący wzór i `ulub`, tylko odczyt) | `{k, kol:{[k]:[hex]}, par:{[k]:{…}}, skala, rozmiar:1024\|2048\|4096, widok, plachta, mini, ulub:[{k,kol,par}]≤24, palety:[[hex]]≤12}` | Wzory |
| `wzory` | (stary format) | `generator-wzorow.html` czyta raz i usuwa | migracja do `wzory-v2` | Wzory |
| `rysunek-techniczny-v1` | `rysunek-techniczny.html` | brak | `{opcje:{baza, kroj, dol, nogawka, dlugosc, dekolt, rekawDl, rekawRodzaj, mankiet, kieszenie:[], zapiecie, miejsce, guziki, detale:[]}, widok, warstwy:{…:bool}, karta:{model, kolekcja, rozmiar, tkanina, autor}, wypelnienie, projekty:[{nazwa, data, opcje, karta, wypelnienie?}]≤40}`. `wypelnienie` (wzór tkaniny, przepływ 24): `null` \| `{wzor:{k, kol:[hex], par}, cm, obr}` \| `{kafel:{id, nazwa, mode, mirror, bg}, cm, obr}`; `cm` 2–60 (krok 0,5): raport na ubraniu w skali rysunku, `obr` −180…180°; `kafel.id` to rekord w `pracownia-rysunek/kafle`. Odczyt przez `poprawWypelnienie` (wzór przez `WzoryRysuj.poprawny`) | Rysunek techniczny |
| `nzp.tab` | (dawne `narzedzia.html`; od Zamknięcia nikt nie pisze) | brak | `'wzor'\|'paleta'\|'kalk'\|'rozm'\|'kol'` (JSON), ignorowany | Pracownia |
| `nzp.wz`, `nzp.wzKafel` | `narzedzia-wzor.js` (gość we Wzorach, „Własny kafelek”) | `generator-wzorow.html` („Dodaj do tablicy”), `rysunek-techniczny.html`, `moodboard.html` (przez `WzoryRysuj.zrodla()`, tylko odczyt; obraz kopiują do swoich baz) | `{mode, cm, angle, mirror, grid, bg}`; `{du: dataURL PNG ≤512 px, nazwa}\|null` | Wzory |
| `nzp.pal`, `nzp.palName` | `narzedzia-paleta.js` (gość w Kolorach, „Ze zdjęcia”) | brak | `{mode:'ct'\|'km', sort, motyw, wlasny, k}`; string | Kolory |
| `nzp.kalk`, `nzp.kalkWarstwy` | `narzedzia-kalk.js` (gość w Przelicznikach, „Płótno i dpi”) | brak | `{wMm, hMm, unit, dpi, orient, preset}`; string | Przeliczniki |
| `nzp.szRows`, `nzp.szList`, `nzp.szBase`, `nzp.szUnit`, `nzp.szName`, `nzp.szPrzyklad`, `nzp.szHalf`, `nzp.szOver` | `narzedzia-rozm.js` (gość w Wymiarach, „Tabela rozmiarów”) | brak | wiersze `[{n,v,dn,up}]` (tekst z przecinkiem), ustawienia, nadpisane komórki `{"w:k":tekst}` | Wymiary |
| `nzp.kol` | `narzedzia-kol.js` (gość w Planie kolekcji, lineup „Z samych rysunków”) | brak | `{title, author, season, motyw, wlasny, format:'a3'\|'a4'\|'169', podpisy:{"nazwa\|rozmiar":{name,mat,col}}}` | Plan kolekcji |
| `przeliczniki-tab`, `-ulamek`, `-tabela`, `-rz`, `-but`, `-butSys`, `-igla`, `-zamek` | `przeliczniki.html` | brak | **zwykły tekst**, nie JSON (`'dlugosc'`, `'16'`, `'eu:38'`…) | Przeliczniki |
| `pracownia-moodboard-biezaca` | `moodboard.html` | brak | id tablicy (string w JSON) | Moodboard |
| `pracownia-moodboard-ust` | `moodboard.html` | brak | `{jakosc:'druk'\|'ekran', oryginaly, format:'a3'\|'a4'\|'ig'\|'ipad'}` | Moodboard |
| `pracownia-kolekcja-biezaca` | `kolekcja.html` | `portfolio.html` (wstępny wybór) | id kolekcji (string w JSON) | Plan kolekcji |
| `pracownia-kolekcja-ust` | `kolekcja.html` | brak | `{paleta, tkaniny, zakladka, lineup:'looki'\|'rysunki'}` | Plan kolekcji |
| `pracownia-kolekcja-paleta-z-tablicy` | `moodboard.html` | `kolekcja.html` czyta i **usuwa** | `{kolory:[hex], z: nazwa tablicy, data:'RRRR-MM-DD'}` | Plan kolekcji |
| `pracownia-kolory-palety` | `kolory.html` (Harmonie i „Ze zdjęcia”: `harm:'zdjecie'`) | `kolekcja.html`, `ostatnie.js` | `[{nazwa, baza, harm, kolory:[hex], data}]` | Kolory |
| `pracownia-kolory-stan` | `kolory.html` | brak | `{baza, harm, paleta, dol, role, skora, tlo, tekst}` | Kolory |
| `pracownia-portfolio-biezace`, `pracownia-portfolio-ust` | `portfolio.html` | brak | id (JSON); `{zakladka, filtr}` | Portfolio |
| `pracownia-start` | `index.html` („Ułóż spis”) | brak | `{v:1, przypiete:[id strony bez .html]}`, najwyżej 4; brak klucza = Sylwetka, Wzory, Rysunek techniczny, Formy | Ekran startowy |
| `pracownia-kolor` | `kolor.js` (przełącznik „Kolor Pracowni” w stopce spisu na `index.html`, parametry `?kolor=` i `?kolor-domyslny=`, 2.4) | każda strona (`kolor.js` w `<head>`) | **zwykły tekst** `'tiffany'` \| `'roz'` (wybrany wprost); brak klucza = róż. Inna wartość = róż | Ekran startowy (stan urządzenia: przy przywracaniu zostaje z iPada, kopia z jednego iPada nie przemalowuje drugiego) |
| sessionStorage `pracownia-start-przewin` | `index.html` (`pagehide`) | `index.html` po powrocie z innej strony Pracowni | `scrollY` jako tekst | **poza kopią** (sessionStorage) |
| `pracownia-wstepy` | `arkusz.js` (każda strona narzędzia) | brak | `{<id notki = nazwa pliku strony bez .html>: ms}`: notki pierwszego uruchomienia schowane przyciskiem „Rozumiem”; brak id = notka widoczna | Pracownia |
| `pracownia-teczka-widok` | `teczka.html` | brak | **zwykły tekst** `'os'\|'siatka'` | Teczka |
| `pracownia-kalendarz` | `kalendarz.js` | `index.html` (przez `Kalendarz.najblizsze`) | `{wersja:1, wpisy:[{id, typ:'zajecia'\|'oddanie'\|'przeglad'\|'egzamin'\|'zakupy'\|'inne', tytul, data, calyDzien, od, do, miejsce, notatka, coTydzien, doDnia, przypomnienia:['dzien','godziny'], zrobione, seq, utw, zmiana}]}` | Kalendarz |
| `pracownia-kalendarz-widok` | `kalendarz.html` | brak | `{widok:'najblizsze'\|'tygodnie'\|'miesiac'}` | Kalendarz |
| `pracownia-plan30` | `plan-30-dni.html` | `index.html`, `postepy.js`, `kalendarz.js` | `{"<nr dnia 1–30>":1}`, odhaczenie cofane przez `delete` | Plan na 30 dni |
| `pracownia-ilustracja-v1` | `ilustracja.html` | `index.html`, `postepy.js` | `{zrobione:{<id lekcji>:1}, ostatnia:0–9, tlo:'biale'\|'przezroczyste'}` | Ilustracja modowa |
| `pracownia-wyzwania` | `wyzwanie-dnia.js` | `postepy.js`, `kalendarz.js`, `index.html` | `[{data:'RRRR-MM-DD', seed, tekst, kolor:{nazwa,hex}, dzienne, kiedy}]`, najnowsze pierwsze, ≤400 | Wyzwanie dnia |
| `pracownia-wyzwanie-losowe` | `wyzwanie.html` | brak | `{seed, data}` (do końca dnia) | Wyzwanie dnia |
| `pracownia-slownik-umiem` | `slownik.html` | `postepy.js` | `[indeks w tablicy S]` (**indeksy**, nie słowa) | Słownik mody |
| `pracownia-gry` | `gry.html` | brak | `{dzwiek, rekordy:{[gra]:{data, punkty}}, najlepsze:{[gra]:n}, opcje:{[gra]:{para?, tryb?, trudnosc?}}}` | Gry |
| `pracownia-postepy` | `postepy.js` | `index.html`, `gry.html` (przez `Postepy`) | `{v:1, punkty, dni:{'RRRR-MM-DD':pkt}, liczniki:{zrodlo:n}, wpisy:[{t,d,zrodlo,punkty,opis}]≤300, odznaki:{id:ms}, zew:{plan30,slownik,wyzwania,ilustracja}, najdluzsza}` | Postępy |
| `pracownia-marka` | `marka.html` | `ostatnie.js` (nazwa na starcie) | `{v:2, nazwa, haslo, kroj, k1, k2, od, wielkie, monogram, obwodka:'kolo'\|'kwadrat'\|'romb'\|'brak', znak:'logo'\|'monogram', logoTint, logoBezTla, typ, widok:'wszyta'\|'druk'\|'ubranie', skala11, skala (px CSS na mm), skalaV, ubranie, zmiana, t:{glowna, rozmiar, sklad, flaga, hangtag, naszywka, handmade, naklejka} (każdy z wymiarem ma `wymWlasny`: wybrany „Własny” wymiar; stary zapis z `wlasny: true/false` przechodzi na `wymWlasny`, a `handmade.wlasny` to tylko własny tekst), arkusz:{linie, <typ>:{on, ile}}, zmiana}`. Pierwsze sześć pól jak przed rozbudową; stare kroje systemowe (`didot`, `bask`, `futura`, `avenir`, `pisany`) przechodzą na kroje z `fonty/`, brakujące pola biorą się z domyślnych. `skala` bez `skalaV: 2` to kalibracja sprzed poprawki 1:1 (płótno było ściskane do szerokości okna), więc wraca domyślna: ppi / devicePixelRatio / 25,4, na iPadzie 264 ppi, na iPadzie mini (krótszy bok ≤ 744 px) 326 ppi; suwak 2-10 px na mm. Zapis i link `#m=` to dane z zewnątrz: `scal()` przyjmuje wyliczenia tylko z list `POLA` (`Object.hasOwn`), kolory tylko `#rrggbb`, liczby zaciska do zakresów pól i suwaków; gdy strona i tak się nie narysuje, wraca do ostatniego zapisu, a potem do `DOMYSLNE` | Metki |
| `pracownia-skan-v1` | `skan.html` | brak | `{format, orient, szer, wys, tryb, sila, grubosc, drobinki, kolor, narzedzie:'gumka'\|'pedzel', gumka, pedzel (mm, 0,5–15)}` | Skan szkicu |
| `pracownia-reka` | `kolor.js` (`Reka.ustaw`, parametr `?reka=lewa`/`?reka=prawa`) | każda strona (`kolor.js` w `<head>`) | **zwykły tekst** `'lewa'` \| `'prawa'`; brak = prawa. `'lewa'` daje `data-reka="lewa"` na `<html>`, a `pracownia.css` (8a) przenosi panel zwykłego `.uklad` na prawą stronę (`.prawy` i `.trzy` zostają) | Ekran startowy (stan urządzenia, przy przywracaniu zostaje z iPada; przełącznik „Ręka z rysikiem” w stopce spisu na `index.html`) |
| `pracownia-rysik` | `dotyk.js` (pierwsze dotknięcie rysikiem płótna chronionego przez `Dotyk.chron`) | `dotyk.js`, `projektor.html` (`Dotyk.rysikUzyty()`) | **zwykły tekst** `'1'` | Pracownia (stan urządzenia, przy przywracaniu zostaje z iPada) |
| `pracownia-projektor-ust` | `projektor.html` | brak | `{v:1, kolor:'bialy'\|'zolty'\|'akcent', grubosc:0\|1\|2, koloryPdf, siatka}` (linie na macie) | Projektor |
| `pracownia-projektor-kalibracja` | `projektor.html` („Zapisz kalibrację”, „1:1 na ekranie iPada” usuwa klucz) | brak | `{v:1, szer, wys (mm prostokąta na macie, 100–3000), rogi:[[x,y]×4] (px CSS: lewy górny, prawy górny, prawy dolny, lewy dolny, wypukły czworokąt), ekran:[innerWidth, innerHeight] przy kalibracji, kiedy}`. Używana tylko przy tym samym rozmiarze okna; inaczej wykrój ma rozmiar 1:1 na ekranie iPada (264 ppi, iPad mini 326 ppi) | Projektor (stan urządzenia i projektora: przy przywracaniu zostaje z iPada, na innym iPadzie trzeba skalibrować od nowa) |
| `pracownia-pakiet` | `pakiet.js` | `index.html` (przez `Pakiet.podsumowanie`) | `{pobrane:{id:wersja}, kiedy:{id:ms}, znane:[id], manifest:[…cała lista z pakiet.json…], manifestKiedy}` | Pakiet na iPada (stan urządzenia: przy przywracaniu zostaje z iPada) |
| `pracownia-diagnostyka` | `diagnostyka.js` (strona `diagnostyka.html`: test automatyczny, odpowiedzi w próbach ręcznych i pędzlach, uwagi) | brak (`Diagnostyka.krotko()` czyta go na stronie, która ładuje `diagnostyka.js`) | `{wersja:1, pamiecWersja, ostatni:{kiedy, ms, urz, testy:[{id, grupa, nazwa, stan, wartosc, ms}]}, odpowiedzi:{<id karty RECZNE>:{stan:'tak'\|'nie'\|'pomin'\|null, kiedy, szczegol, kiedySzczegol}}, pedzle:{A, B, C}, uwagi, raporty:[{id, kiedy, wersja, licz, tekst, wyslano}]}`; `'pomin'` = „nie dotyczy” (np. „Nie mam projektora”) | Diagnostyka (stan urządzenia: przy przywracaniu zostaje z iPada) |
| `<klucz>-uszkodzone` | `stan.js` (`Stan.czytaj`) | brak | surowy tekst zapisu, którego narzędzie nie umiało odczytać (jedna kopia na klucz) | jak narzędzie klucza |
| `pracownia-kopia-ostatnia` | `kopia.js` | `index.html` (przez `Kopia`) | `{kiedy, rozmiar, nazwa, bezOryginalow}` | **celowo poza kopią** |
| `pracownia-kopia-pierwsze` | `kopia.js` | brak | ms jako tekst (pierwsze wywołanie przypomnienia) | **celowo poza kopią** |
| `pracownia-kopia-zmiany` | `aplikacje.js` (`wyslijPlik`: +1 za plik z pracy, gdy wynik ≠ `anulowano`), `kopia.js` (`zapamietaj`: `'0'`) | `index.html` (przez `Kopia.przypomnienie`, od `Kopia.PROG_ZMIAN` = 15) | liczba całkowita jako tekst: pliki wysłane od ostatniej kopii. Nie liczą się pliki z `teczka: false` (sama kopia, „Wyślij ponownie” z Teczki, raporty Diagnostyki), z narzędzia `pakiet` albo `diagnostyka` (`meta.narzedzie` albo nazwa strony) i pliki `.pracownia` | **celowo poza kopią** (przedrostek `pracownia-kopia-`, więc bez wpisu w `STRATEGIE` i `NAZWY_KLUCZY`) |

### 2.2 IndexedDB

Wszystkie bazy mają wersję 1 i `keyPath: 'id'`. **Dane binarne zawsze jako `ArrayBuffer` + typ, nigdy jako Blob** (rozdział 7). Wszystkie są w `BAZY_ZNANE` i `NAZWY_BAZ` w `kopia.js`, poza `pracownia-rysunek` (gałąź `wzory-dalej`: wpis czeka na integratora; do tego czasu Kopia znajduje ją przez `indexedDB.databases()` i pokazuje jako „rysunek”).

| Baza / magazyn | Indeksy | Rekord | Pisze | Czyta też |
|---|---|---|---|---|
| `pracownia-teczka` / `wpisy` | `kiedy` | `{id:'<base36 czasu>-<6 znaków>', kiedy, narzedzie, narzedzieNazwa, strona, nazwa, typ, rozmiar, oryginal, zaDuzy, mBuf:ArrayBuffer\|null, mTyp, mW, mH, mRozmiar, tagi:[], notatka, opis, wznow, zdjetyOryginal?:ms, bezMiniatury?:true}` | `aplikacje.js` (każda strona przy wysyłce), `teczka.html` (zmiany, `bezMiniatury`), `kopia.js` (`zdjetyOryginal` przy przywracaniu bez oryginałów) | `index.html` (`liczba()`), `ostatnie.js` (`lista()`, „Wróć do pracy”) |
| `pracownia-teczka` / `pliki` | brak | `{id, buf:ArrayBuffer, typ}` (oryginał ≤25 MB) | jw. | jw. |
| `pracownia-moodboard` / `tablice` | brak | `{id, nazwa, szablon:'a3'\|'a4'\|'ig'\|'ipad', tlo, el:[…], zmiana, utw, miniatura: dataURL JPEG 280 px, trendy?: {v:1, sezon, podpisy}}`. Pole `trendy` ma tylko tablica trendów sezonu: wtedy `szablon` jest zawsze `'a3'`, a `nazwa` równa się nazwie sezonu (albo „Tablica trendów”). Strefy nie są zapisane: element należy do strefy, w której leży jego środek. Pole w złym kształcie strona usuwa przy starcie (tablica wraca jako zwykła); starsza wersja strony otwiera tablicę trendów jak zwykłą A3 i zachowuje pole przy zapisie. Element: `obraz {img, x, y, w, h, rot, ramka, zrodlo?, uloz?}`, `tekst {tekst, kroj, wyr, rozmiar, kolor}`, `kolor {hex, nazwa}`, `tkanina {tekstura, kolor, podpis}`, `szpilka {hex}`, `wzor {wzor:{k, kol, par} \| kafel:{img, nazwa, mode, mirror, bg, klucz}, nazwa, gest}` (raport z Wzorów powielony na prostokącie 220 × 260; `gest`: raportów na szerokość, 1–12; `kafel.img` to rekord w `obrazy`, `kafel.klucz` to `WzoryRysuj.kluczObrazu` kafelka; przepływ 24); współrzędne w szerokości logicznej 1200. Obraz z Inspiracji: `zrodlo: {typ:'inspiracje', id, tytul, data, tworca, muzeum, licencja, licencja_url, url}` (pola z `inspiracje.json`) i do ułożenia w Moodboardzie `uloz: true` (przepływ 22); wzór z Wzorów też z `uloz: true` (przepływ 24) | `moodboard.html`; `inspiracje.html` („Dodaj do tablicy”, przepływ 22) i `generator-wzorow.html` („Dodaj do tablicy”, przepływ 24), oba przez `tablica-dodaj.js` (4.20) | `ostatnie.js` (tylko odczyt), `inspiracje.html` i `generator-wzorow.html` (lista tablic przez `TablicaDodaj.lista`; otwarcie bez wersji, bez zakładania bazy) |
| `pracownia-moodboard` / `obrazy` | brak | `{id, buf (bok ≤2400 px), typ, w, h, org?:ArrayBuffer, orgTyp?}`; z Inspiracji z `kiedy` (oryginalny JPEG, większy niż 2400 px zmniejszony); własny kafelek elementu `wzor` z `kiedy` (PNG z `nzp.wzKafel`, ≤512 px) | jw. | brak |
| `pracownia-kolekcja` / `kolekcje` | brak | `{id, nazwa, temat, sezon, termin, paleta:[hex]≤16, looki:[{id, nazwa, szkic:idObrazu\|null, ubrania:[], tkaniny:[nazwa PL z tkaniny.json], etap:0–6, termin, notatka}], utw, zmiana}`. `etap === 6` = uszyte | `kolekcja.html` | `portfolio.html`, `kalendarz.js`, `marka.html` (paleta bieżącej kolekcji), `ostatnie.js` (otwarcie **bez wersji**, tylko odczyt, upgrade przerywany) |
| `pracownia-kolekcja` / `obrazy` | brak | `{id, buf (≤2400 px), typ, w, h}` | jw. | `portfolio.html` (kopiuje szkice do siebie) |
| `pracownia-portfolio` / `portfolia` | brak | `{id, nazwa, format:'a4'\|'a3', motyw:'arkusz'\|'galeria'\|'noc', pominPuste, autor:{imie, tytul, rok, podtytul, omnie, umiejetnosci, kontakt}, projekty:[{id, z:idKolekcji\|null, tytul, sezon, koncepcja, paleta}], strony:[{id, typ, projekt, tytul, opis, pomin, sloty:[{obraz, fit, fx, fy, zoom, podpis}]}], utw, zmiana}` | `portfolio.html` | `ostatnie.js` (tylko odczyt) |
| `pracownia-portfolio` / `obrazy` | brak | `{id, buf (≤3200 px), typ}` | jw. | brak |
| `pracownia-metki` / `pliki` | brak | `{id:'logo', buf:ArrayBuffer, typ, nazwa, zmiana}` (jedno logo marki, PNG, JPG albo SVG ≤8 MB). SVG czyszczone przy wczytaniu: biała lista elementów i atrybutów SVG, `<a>` rozpakowane, `href` (z każdym przedrostkiem) tylko `#id` albo osadzony PNG/JPEG w `<image>`, `url()` tylko do `#id` (też w `style`); w `style` i regułach `<style>` zostają tylko właściwości wyglądu SVG i `font-*` (bez `mask-image`, `cursor`, `background` i podobnych), a wartości z `image-set`, `cross-fade`, `image()`, `element()`, `paint()`, `env()`, `attr()`, `var()`, `src()`, `data:`, „//”, komentarzem albo `\` (ucieczki CSS) odpadają; bez komentarzy, `<metadata>`, `<title>`, `set`/`animate*`, `script`, `foreignObject` i przestrzeni nazw edytorów (Inkscape, Sodipodi, RDF: ścieżki do plików autora). Reguły `<style>` (klasy Illustratora) trafiają do atrybutu `style` elementów, z kolejnością i wagą selektorów; `@import` odpada. W SVG dla drukarni atrybuty wyglądu korzenia logo (`fill`, `style`…) siedzą na otaczającym `<g>`. Wersja bazy 1 (`WERSJE_BAZ` w `kopia.js`); `VersionError` przy otwieraniu daje komunikat | `marka.html` | brak |
| `pracownia-projektor` / `projekty` | brak | `{id, nazwa≤80, zrodlo:'pdf'\|'forma', utw, zmiana, pdf:{plik, strona (od 0), warstwy:{id:bool}\|null, nazwaPliku}\|null, forma:{id wzoru, wMm, hMm}\|null, czesci:[{id, nr, nazwa, ile, ileZ?, wyciete, wl, kontur:[[x,y]] (mm na stronie), szew?, linie?, zagiecie?, nitka?, opisKroju?, zrodloNr?, dx, dy, rot (°), odbita, rozlozona, zgiecie?:[[x,y],[x,y]]}], widok:'czesci'\|'arkusz', arkusz:{x, y, rot}\|null (środek strony na macie, mm), aktywna, tylkoTa}` | `projektor.html` | brak |
| `pracownia-rysunek` / `kafle` | brak | `{id: WzoryRysuj.kluczObrazu (FNV-1a i długość data URL, więc ten sam kafelek jest jednym rekordem), buf:ArrayBuffer, typ:'image/png'\|'image/jpeg', w, h, nazwa, kiedy}`: kopia własnego kafelka z `nzp.wzKafel` dla wypełnienia rysunku. Baza powstaje dopiero przy pierwszym kafelku. Sprzątanie (`sprzatnijKafle`): zostają kafelki rysunku, zapisanych rysunków i 12 najnowszych (linki z Teczki) | `rysunek-techniczny.html` | brak |
| `pracownia-projektor` / `pliki` | brak | `{id:'pdf-…', buf:ArrayBuffer, typ:'application/pdf', kiedy}` (wczytany PDF; usuwany razem z ostatnim wykrojem, który go używa) | `projektor.html` | brak |
| `pracownia-portfolio` / `miniatury` | brak | `{id, portfolio, projekt, nazwa, typ, w, h, buf (≤640 px), mtyp, dodano}` | jw. | brak |

### 2.3 Cache Storage, kanały i zdarzenia

| Nazwa | Rodzaj | Co | Kto |
|---|---|---|---|
| `pracownia-vNN` (`WERSJA` w `sw.js`) | Cache | pliki aplikacji z `PLIKI` + to, co dopisze się w działaniu | `sw.js` |
| `pracownia-inspiracje-obrazy` | Cache, bez wersji | obrazy `inspiracje/**/*.jpg`, limit 450 wpisów | `sw.js` |
| `pracownia-pakiet` | Cache, bez wersji | `pakiet/pakiet.json` (klucz bez `?t=`) i pliki `pakiet/**?v=N`, jedna wersja na ścieżkę, ≤25 MB | `sw.js`. Ta sama nazwa co klucz localStorage `pracownia-pakiet`, ale to inny magazyn |
| `BroadcastChannel('pracownia-teczka')` | kanał | `{nowy:id}`, `{zmiana:id}`, `{usunieto:id}`, `{przycieto:n}`, `{przywrocono:true}` | wysyła `aplikacje.js` i `kopia.js`, słucha `teczka.html` |
| zdarzenie `teczka` na `window` | CustomEvent | ten sam `detail` co kanał, w tej samej karcie | `aplikacje.js` → `teczka.html` |
| `BroadcastChannel('pracownia-moodboard')` | kanał | `{dodano:{tablica, element}}` po zapisie obrazu albo wzoru na tablicy | wysyła `tablica-dodaj.js` (`TablicaDodaj.powiadom`, w Inspiracjach i Wzorach), słucha `moodboard.html` (przepływy 22 i 24) |
| zdarzenie `storage` | przeglądarka | przeliczenie po zmianie w innej karcie | `postepy.js`, `pomiary-store.js`, `uklad.js`, `kalendarz.html`, `pomiary.html`; `rysunek-techniczny.html` i `moodboard.html` (miniatury wzorów po zmianie `wzory-v2`, `nzp.wz*`) |

Kopia zapasowa nie obejmuje Cache Storage (to pliki aplikacji, nie praca).

### 2.4 Parametry w adresie

| Adres | Kto tworzy | Kto czyta |
|---|---|---|
| `generator-wzorow.html#k=<wzór>&c=<hex,hex>&p=<JSON>` | sam generator (`wznow`, „Kopiuj link do wzoru”), Moodboard („Otwórz we Wzorach” przy elemencie Wzór), Rysunek techniczny („Otwórz we Wzorach” w grupie Wzór tkaniny); wszyscy przez `WzoryRysuj.adres` | generator, potem czyści hash |
| `rysunek-techniczny.html#o=<JSON opcji>&w=<widok>` (+ wzór tkaniny: `k`, `c`, `p` jak we Wzorach albo `kf=<JSON kafelka>`, oraz `cm`, `obr`) | rysunek (`wznow`) | rysunek: opcje i wypełnienie (bez pól wzoru: bez wzoru) |
| `rysunek-techniczny.html#k=<wzór>&c=<hex,hex>&p=<JSON>`, `rysunek-techniczny.html#wlasny` | Wzory („Użyj w Rysunku technicznym”: wzór biblioteki w adresie, własny kafelek przez `#wlasny`) | rysunek: ubranie zostaje, zmienia się wzór (skala i obrót z poprzedniego wypełnienia albo 10 cm i 0°; `#wlasny`: kafelek z `nzp.wzKafel` trafia do `pracownia-rysunek/kafle`, skala i obrót z `nzp.wz`); grupa „Wzór tkaniny” otwarta, potem czyści hash |
| `formy.html#wzory` / `#spodnica` | Formy, Układ (link „zmień wymiary”), Teczka (`wznow` Spódnicy prostej) | Formy; `#zuzycie` przekierowuje do `uklad.html#zuzycie` |
| `uklad.html#zuzycie` | przekierowanie z `formy.html#zuzycie` | Układ (notka „Zużycie tkaniny liczysz teraz tutaj”) |
| `narzedzia.html#wzor` / `#paleta` / `#kalk` / `#rozm` / `#kol` | stare zakładki i ikony, stare wpisy Teczki | strona przekierowująca: `location.replace` do gospodarza (`MAPA` w `<head>`, sprawdza ją `dev/sprawdz_linki.py`); bez hasha lista pięciu linków |
| `generator-wzorow.html#wlasny` | start (szukanie), `narzedzia.html#wzor`, Teczka (`wznow` gościa) | Wzory: źródło „Własny kafelek” (czytane przed parserem `#k=`) |
| `kolory.html#harmonie` / `#ze-zdjecia` (też `#paleta`) / `#zapisane` | start, `narzedzia.html#paleta`, Teczka | Kolory |
| `przeliczniki.html#plotno` | start, `narzedzia.html#kalk` | Przeliczniki, zakładka „Płótno i dpi” |
| `pomiary.html#tabela` / `#wymiary` | start, `narzedzia.html#rozm`, Teczka (CSV tabeli) | Wymiary |
| `kolekcja.html#otworz=<id>` / `#lineup-rysunki` / `#lineup` / `#looki` / `#postep` | start („Wróć do pracy”), Teczka (`wznow`), `narzedzia.html#kol` | Plan kolekcji (`#otworz=` przełącza kolekcję, też na `hashchange`; ręczne przełączenie zdejmuje kotwicę) |
| `marka.html#m=<JSON stanu>` | Metki (`wznow` każdego eksportu: cały `pracownia-marka` bez `skala`, z `zmiana`) | Metki: stan przez to samo sprawdzanie co zapis, skala ekranu zostaje z tego iPada, potem czyści hash. Link nie starszy od zapisu albo brak zapisu: stan od razu. Link starszy albo bez `zmiana`, a zapis jest: `Arkusz.potwierdz` po starcie („Otworzyć wersję z …? Twoja nowsza praca zostanie zastąpiona.”, „Otwórz tę wersję” / „Zostaw obecną”) |
| `moodboard.html#otworz=<id>` | start, Teczka (`wznow` PNG), Inspiracje („Otwórz tablicę” pod przyciskami podglądu) | Moodboard, potem czyści hash (nieznanej tablicy szuka najpierw w bazie) |
| `portfolio.html#otworz=<id>` | start, Teczka (`wznow`) | Portfolio (przy starcie i `hashchange`), potem czyści hash; nieznane id: bieżące portfolio |
| `wycena.html#otworz=<id modelu>` | start („Wróć do pracy”) | Wycena, potem czyści hash |
| `pakiet.html#procreate` / `#goodnotes` / `#pliki` / `#zdjecia` / `#canva` / `#affinity`, `#g-<grupa>` | Diagnostyka (`#g-pedzle-test`) | Pakiet: filtr po aplikacji, przewinięcie do grupy |
| `pakiet.html#p-<id>` (`encodeURIComponent` pola `id` z `pakiet.json`) | start (szukanie, 4.16b) | Pakiet (po wczytaniu listy i przy `hashchange`): filtr „Wszystko”, wiersz pliku w grupie dostaje `.poz.wskazana` (tło `--tiul`, `aria-current`) i staje na środku ekranu (`scrollIntoView`, bez animacji); widoczny plik pobiera się zawczasu jak każdy. Nieznane `id`: lista od góry |
| `plan-30-dni.html#t1`…`#t5` | sama strona (skoki do tygodni) | kotwice tworzone skryptem |
| `kolory.html?kolor=%23RRGGBB` | Moodboard, Plan kolekcji, Wyzwanie | Kolory (zawsze zakładka Harmonie). Wartość z `#` to kolor bazowy, nie kolor Pracowni: `kolor.js` reaguje tylko na `tiffany`, `roz` i `róż` |
| `<dowolna strona>?kolor=tiffany` / `?kolor=roz` | ręcznie (instalacja drugiego iPada: `…/pracownia/?kolor=tiffany`, potem Do ekranu początkowego) | `kolor.js`: zapisuje `pracownia-kolor`, potem usuwa parametr z paska (`history.replaceState`) |
| `./?kolor-domyslny=tiffany` | `start_url` w `manifest-tiffany.webmanifest` | `kolor.js`: ustawia tiffany tylko, gdy na urządzeniu nic jeszcze nie wybrano (aplikacja z ekranu początkowego może mieć pamięć osobną od Safari; wybór w aplikacji ma potem pierwszeństwo), potem usuwa parametr |
| `inspiracje.html#obraz=<id>` | `inspiracje-dnia.js` (karta dnia na starcie), start (szukanie, 4.16b), sama galeria (powiększenie dopisuje wpis historii, gest wstecz je zamyka), Moodboard („Otwórz w Inspiracjach” przy obrazie z Inspiracji, id z `zrodlo.id`) | Inspiracje |
| `plan-30-dni.html#d<N>` | `index.html`, `kalendarz.html` | zwykłe kotwice |
| `ilustracja.html#lekcja-<N>` | Ilustracja (wejście z listy dopisuje wpis historii, „Poprzednia/Następna lekcja” go podmieniają), Teczka (`wznow` arkusza), start (szukanie, 4.16b) | Ilustracja: widok lekcji z paskiem „‹ Lekcje”, tytułem lekcji w `h1` i „N z 10”; bez hasha lista lekcji |
| `teczka.html#plik=<id>` | Teczka | Teczka |
| `tkaniny.html#<id>`, `szwy.html#<id>` | strony same; start (szukanie, 4.16b); Szwy („W Tkaninach:” pod „Materiałami”) i Słownik mody („… w Tkaninach”) do Tkanin; Tkaniny („Szwy do tej tkaniny”) i Słownik („… w Szwach i wykończeniach”) do Szwów (przepływ 21) | strony same: karta jako osobny widok, `hashchange`, wstecz wraca do poprzedniej karty albo listy |
| `slownik.html#haslo=<polskie hasło>` (`encodeURIComponent` pierwszego elementu wiersza `S`) | Tkaniny i Szwy („… w Słowniku mody” z pola `slownik`), start (szukanie, 4.16b), sam Słownik: dotknięcie linku do karty najpierw podmienia adres (`replaceState`) na `#haslo=` swojego wiersza, więc wstecz z karty wraca na to hasło | Słownik (przy starcie i `hashchange`): zakładka Lista bez zmiany adresu, czyści szukanie i kategorię, wiersz dostaje `tr.wskazane` (tło `--tiul`, `aria-current`) i staje na środku ekranu (`scrollIntoView`, bez animacji) dopiero po dopisaniu linków do kart. Nieznane hasło: lista z tym słowem (bez nawiasu) w szukaniu. Zakładki dalej zapisują `#lista`/`#fiszki` |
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
3. **Kolory → Plan kolekcji.** `kolory.html` zapisuje palety w `pracownia-kolory-palety`, `kolekcja.html` je czyta.
4. **Moodboard → Plan kolekcji.** „Paleta do kolekcji” zapisuje `pracownia-kolekcja-paleta-z-tablicy`. Plan kolekcji wczytuje ją i usuwa klucz.
5. **Moodboard, Plan kolekcji, Wyzwanie dnia → Harmonie.** Link `kolory.html?kolor=%23HEX`.
6. **Plan kolekcji → Portfolio.** `portfolio.html` otwiera bazę `pracownia-kolekcja` bez wersji (tylko odczyt), kopiuje szkice do `pracownia-portfolio/obrazy` i bierze nazwę, sezon, temat i paletę. Wstępny wybór z `pracownia-kolekcja-biezaca`.
7. **Plan kolekcji → Kalendarz → start.** `kalendarz.js` (`kolekcjeZBazy`) czyta terminy kolekcji i looków z `pracownia-kolekcja` (tylko odczyt), łączy je z własnymi wpisami z `pracownia-kalendarz` i pokazuje na `index.html` (`Kalendarz.najblizsze(el, 3)`) i w `kalendarz.html`.
8. **Plan na 30 dni → start, Postępy, Kalendarz.** `pracownia-plan30` czytają `index.html` (miarka, „Dzień N”), `postepy.js` (20 pkt za dzień) i `kalendarz.js` (`stanPlanu`). Tytuły dni Kalendarz wycina z **kodu źródłowego** `plan-30-dni.html`: pierwszy element każdego wiersza `['Tytuł', 'opis', …]` tablicy `T` (regex z `^` w trybie `m`, 30 trafień, kod od `const T` do pierwszego `const $`). Zmiana układu tej tablicy psuje tytuły bez błędu na stronie Planu. Dlatego pliki dni z Pakietu (`PLIKI_DNI`, punkt 16) stoją osobno, za `const $`.
9. **Wyzwanie dnia → start, Postępy, Kalendarz.** Historia `pracownia-wyzwania` (pisze `wyzwanie-dnia.js`): `postepy.js` (15 pkt za wpis, daty do serii), `kalendarz.js` (`stanWyzwania`), `index.html` (`WyzwanieDnia.wstaw`, `seria()`).
10. **Liczniki nauki → Postępy.** `postepy.js` liczy punkty na żywo z czterech cudzych kluczy: `pracownia-plan30`, `pracownia-slownik-umiem`, `pracownia-wyzwania`, `pracownia-ilustracja-v1`. Te strony nie wołają `Postepy.dodaj()` (byłoby podwójnie).
11. **Każdy wysłany plik → Teczka → powrót do narzędzia.** `Aplikacje.wyslijPlik` zapisuje plik w `pracownia-teczka`. Gdy strona poda `meta.wznow`, „Otwórz ponownie” w Teczce wraca do narzędzia w tym samym stanie (Wzory `#k=`, Rysunek `#o=`, Formy, Układ, Kalendarz).
12. **Każdy wysłany plik → Postępy.** `Aplikacje.wyslijPlik` (gdy wynik ≠ `anulowano`) dolicza punkty z tabeli `PUNKTY` (rozdział 4.1) przez `Postepy.dodaj`. Gry dopisują punkty same (`Postepy.dodaj('gra-…')`).
13. **Tkaniny, Szwy, Słownik, Inspiracje → Gry.** `gry.html` pobiera `tkaniny.json`, `szwy.json`, `inspiracje.json` oraz **wycina kod źródłowy** z `tkaniny.html` (`const TRUD = [` … `function probka(`), `szwy.html` (`const T = 3.4` … `// Dopasuj viewBox`) i `slownik.html` (`const S = [` … `\n];`), a potem wykonuje go przez `new Function`. Zmiana tych znaczników psuje grę. Kod powiązań z przepływu 21 leży poza tymi fragmentami.
14. **Tkaniny → Moodboard i Plan kolekcji.** `tkaniny.json` (`pl`, `grupa`, `kolor`, `tekstura`) i obrazy `tekstury/*`.
15. **Inspiracje → start.** `inspiracje-dnia.js` wybiera obraz dnia z `inspiracje.json` i wstawia kartę z linkiem `inspiracje.html#obraz=<id>`.
16. **Pakiet → start.** `pakiet.js` porównuje `pakiet/pakiet.json` z `pracownia-pakiet` i podaje liczbę nowych wersji do wiersza Pakietu.
   - **Pakiet → narzędzia.** Plan na 30 dni (`PLIKI_DNI`: pliki do dnia), Sylwetka (`POZY_PAKIETU`: pozy i figury do widoku na kartce), Ilustracja (`PLIKI_LEKCJI`: lekcja „Rysowanie tkanin”) i Wyzwanie dnia (`plikiWyzwania`: szablon albo poza, ściąga tkaniny, wzory przy kracie) pokazują pliki z Pakietu przez `Pakiet.wstaw` (4.8). Wysyłka z narzędzia zapisuje `pracownia-pakiet` tak samo jak Pakiet, więc Pakiet i start widzą „wysłano” i nowe wersje, a Teczka dostaje wpis „Pakiet na iPada”; punktów i licznika kopii to nie daje. Wybór `id` i uzasadnienia są w nocie `../pracownia-plany/pakiet-przyciski-integracja.md`; `id` spoza `pakiet.json` znika bez błędu.
17. **Sylwetka ↔ Rysunek techniczny.** Oba rysują na kartce 2480 × 3508 px z osią x = 1240, więc pojedynczy widok rysunku leży 1:1 na sylwetce. `rysunek-techniczny-czesci.js` ma zamrożoną kopię ścieżki sylwetki 9 głów (`CROQUIS_Z`, `CROQUIS_D`): zmiana geometrii w generatorze jej nie aktualizuje. Góra ubrania (top, koszula, sukienka, żakiet) jest przesunięta o `GORA_DY` (−12 px), żeby ramię i główka rękawa leżały na barkach sylwetki; spódnica i spodnie stoją bez przesunięcia. Bark i ręka sylwetki nie wystają spod ubrania: spadek ramienia jest ograniczony tak, żeby linia ramienia szła po barku sylwetki (`barkCroquis`), a przy wąskim korpusie oś rękawa przesuwa się do środka, a wewnętrzna krawędź rękawa przy pasze wygina się łukiem (`rekawDoReki`, `rekaCroquis`). Sprawdza to `wystaje.py` w dowodach (108 wariantów, wszystkie ≤ 2 px). Dół sukienki od talii rysuje ta sama funkcja co spódnicę (`bokSpodnicy`), więc kształt bioder i boku jest taki sam.
18. **Plan kolekcji → Metki.** `marka.html` otwiera bazę `pracownia-kolekcja` bez wersji (tylko odczyt) i pokazuje paletę bieżącej kolekcji (`pracownia-kolekcja-biezaca`) jako próbki do tła albo napisu marki. W samych Metkach skład z metki składu trafia na tył hangtagu.
19. **Formy, Wymiary → Projektor.** `projektor.html` importuje `uklad.js` i `formy-fs.js` (dopiero po wybraniu „Z Form”), bierze stan Form (`stanForm`, `wymiaryForm`: ten sam wzór, opcje, zapas i źródło wymiarów co Formy i Układ), rysuje formę (`FS.draft`) i zapisuje kontury części (`FS.konturyCzesci`) we własnym wykroju w `pracownia-projektor`. Późniejsza zmiana w Formach nie zmienia zapisanego wykroju: krojenie i postęp zostają, nową formę wczytuje się jeszcze raz.
20. **Wszystko → Kopia zapasowa.** `kopia.js` zbiera każdy klucz z przedrostkami z 2.1 i każdą bazę `pracownia-*`, zapisuje jeden plik `.pracownia` i umie go przywrócić.
21. **Szwy ↔ Tkaniny ↔ Słownik mody.** Powiązania są danymi, nie tekstem do zgadywania:
   - `szwy.json` `szwy[].tkaniny_id`: id z `tkaniny.json` w kolejności z tekstu „tkaniny” (lista zawsze jest, bywa pusta). Szwy pokazują je pod „Materiałami” jako „W Tkaninach:” z linkami `tkaniny.html#<id>` (nazwa z `tkaniny.json` bez nawiasu; id, którego nie ma w `tkaniny.json`, się nie pokazuje).
   - Tkaniny liczą z tych samych list odwrotny indeks (`indeksSzwow`) i pokazują „Szwy do tej tkaniny” (linki `szwy.html#<id>`, kolejność jak w `szwy.json`); bez szwów sekcji nie ma.
   - `tkaniny.json` `tkaniny[].slownik` i `szwy.json` `szwy[].slownik`: polskie hasło Słownika (pierwszy element wiersza `S`, dokładnie). Karta pokazuje „… w Słowniku mody” (`slownik.html#haslo=…`), a Słownik po `fetch` obu plików dopisuje w wierszu hasła „… w Tkaninach” albo „… w Szwach i wykończeniach”.
   - Pola wylicza `dev/powiazania.py --pisz` z samych nazw (pl, en, fr; bez zgadywania, zasady w nagłówku skryptu); `python3 dev/powiazania.py` sprawdza, że każde id i każde hasło istnieje (błąd) i że pola zgadzają się z nazwami (uwaga, bo powiązanie mogło zostać dopisane ręcznie), `--luki` wypisuje terminy bez pewnego dopasowania. Zmiana polskiego hasła w `S` albo id tkaniny psuje link: skrypt to łapie.
   - Bez `szwy.json` (Tkaniny) albo `tkaniny.json` (Szwy, Słownik) strony działają jak dawniej, tylko bez linków. Wersje `?druk` linków nie mają.
22. **Inspiracje → Moodboard → Inspiracje.** „Dodaj do tablicy” w podglądzie Inspiracji (zapis, lista tablic i kanał: `tablica-dodaj.js`, 4.20, wspólny z Wzorami) zapisuje obraz i element z `zrodlo` i `uloz: true` w `pracownia-moodboard` jedną transakcją na `tablice` i `obrazy` (odczyt tablicy, dopisanie, zapis), wysyła `{dodano}` na kanale `pracownia-moodboard` i pokazuje pod przyciskami „Jest na tablicy „…”.” z linkiem „Otwórz tablicę” (`moodboard.html#otworz=<id>`). Żadnej tablicy: zakłada „Moodboard 1”; jedna: bez pytania; kilka: lista w `details.menu`; ten sam obraz drugi raz na tę samą tablicę nie trafia. Bez sieci (obrazu nie ma w `pracownia-inspiracje-obrazy`) i przy 404 nic nie jest zapisywane. Moodboard nie gubi elementu dopisanego z zewnątrz: zapis bieżącej tablicy czyta rekord w tej samej transakcji i zostawia elementy, których karta nie widziała (`znane`; usunięte i cofnięte tutaj nie wracają), a kanał, `pageshow` i powrót karty dokładają je na ekran (`przyjmijZBazy`). `sprzatnijObrazy` liczy użyte obrazy także z tablic w bazie. Element z `uloz` dostaje miejsce jak nowe zdjęcie (tablica trendów: strefa „Zdjęcia i zrzuty”). Panel elementu pokazuje źródło i licencję oraz „Otwórz w Inspiracjach” (`inspiracje.html#obraz=<zrodlo.id>`). Licencje w `inspiracje.json` to CC0 i Public Domain Mark, więc PNG tablicy nie rysuje podpisu; opis źródła jedzie z elementem w bazie i w kopii zapasowej.
23. **Pakiet, Tkaniny, Szwy, Słownik, Inspiracje, Ilustracja → szukanie na starcie.** Przy pierwszym użyciu pola (`focus`) start ładuje `szukaj-zasoby.js` (`import()`), a ten czyta tylko do odczytu: listę Pakietu zapamiętaną w `pracownia-pakiet` (start pobiera ją przy wczytaniu; bez niej `Pakiet.manifest()`), `tkaniny.json`, `szwy.json`, kod `slownik.html` (wiersze `S`), `inspiracje.json` (ta sama obietnica co karta dnia, `wczytajInspiracje`) i `ilustracja-rysunki.js` (`IlustracjaRysunki.LEKCJE`). Wynik to link do pozycji: `pakiet.html#p-<id>`, `tkaniny.html#<id>`, `szwy.html#<id>`, `slownik.html#haslo=`, `inspiracje.html#obraz=`, `ilustracja.html#lekcja-<N>` (2.4). Wszystkie te pliki są w `PLIKI`; `pakiet.json` żyje w pamięci `pracownia-pakiet` i w localStorage, miniatury Inspiracji i obrazy z `pakiet/` tylko w swoich pamięciach, więc bez sieci wynik bywa samym tekstem.
24. **Wzory → Moodboard i Rysunek techniczny → Wzory.** Jeden kod rysowania raportu: `wzory-rysuj.js` (4.19). Wzór idzie dalej jako parametry `{k, kol, par}` (jak ulubione w `wzory-v2`), własny kafelek jako obraz kopiowany z `nzp.wzKafel` do bazy narzędzia.
   - **Wzory → Moodboard.** Przy wzorze (w bibliotece pod nazwą, przy własnym kafelku pod wyborem pliku) „Dodaj do tablicy” to ten sam kod co w Inspiracjach (`tablica-dodaj.js`, przepływ 22): żadnej tablicy: zakłada „Moodboard 1”; jedna: bez pytania; kilka: lista w `details.menu`; ten sam wzór (te same `k`, kolory, parametry; kafelek: ten sam obraz, tryb, lustro, tło) drugi raz na tę samą tablicę nie trafia. Element `wzor` z `uloz: true` (i obraz kafelka w `obrazy`) jest zapisywany jedną transakcją, potem `{dodano}` na kanale `pracownia-moodboard`, toast „Dodano do tablicy „…”” i pod przyciskami „Jest na tablicy „…”.” z „Otwórz tablicę”. Moodboard układa go jak próbkę tkaniny (tablica trendów: strefa „Tkaniny i faktury”).
   - **Moodboard.** Przycisk „Wzór” w pasku dodawania otwiera pas z bieżącym wzorem, własnym kafelkiem i ulubionymi z Wzorów (miniatury z prawdziwych raportów, `WzoryRysuj.zrodla()`) i „Otwórz Wzory”; pasy Tkanina i Wzór otwierają się na zmianę. Element: biała karta, raport powielony w prostokącie (`gest` raportów na szerokość, rośnie z elementem), nazwa wzoru i próbki jego kolorów. Panel: nazwa, kolory z nazwami, „Raportów w szerokości”, „Otwórz we Wzorach” (`generator-wzorow.html#k=…`, ten sam wzór; przy własnym kafelku linku nie ma, bo Wzory pokazują zawsze ostatni kafelek). Raster raportu liczy się w gęstości płótna (ekran, miniatura, PNG tablicy), potęgi dwójki do 2048 px, najwyżej 24 w pamięci. `sprzatnijObrazy` liczy też obrazy kafelków. Starsza wersja Moodboardu nie pokazuje elementu `wzor`, ale przy zapisie go zostawia (`znane`, przepływ 22).
   - **Wzory → Rysunek techniczny.** „Użyj w Rysunku technicznym” to link `rysunek-techniczny.html#k=…&c=…&p=…` albo `#wlasny` (2.4). Rysunek ma grupę „Wzór tkaniny”: „Bez wzoru”, bieżący wzór, własny kafelek i ulubione z Wzorów, „Raport na ubraniu” (cm w skali rysunku, `CM_NA_PX`) i „Obrót wzoru”. Wypełnienie dostają części z tkaniny (`tk` w `RysunekCzesci`: kontur, kieszenie, patki, pasek, szlufki; bez zamka, klamry i guzików), wzór jest zaczepiony na osi (x = 1240, y = 0), więc przód i tył mają go w tym samym miejscu. Zapis w `rysunek-techniczny-v1.wypelnienie`, w zapisanych rysunkach i w `wznow`.
   - **Pliki Rysunku.** Podgląd i SVG: `<pattern id="wzor-tkaniny">` w `<defs>` z `patternTransform` (raport biblioteki wektorowo z id z przedrostkiem, kafelek jako `<image>`: na podglądzie `blob:`, w pliku PNG `data:` bez EXIF i tekstów), części z `fill="url(#wzor-tkaniny)"`. PNG 300 dpi i karta PNG: raster raportu w gęstości pliku, wypełnienie przez `createPattern` w obcięciu do części. Karta PDF: raport jako obraz PNG we wzorcu kafelkowym PDF (`PatternType 1`, jeden na widok, macierz w układzie strony), materiały: „Tkanina zasadnicza: wzór …, raport N cm”. PSD Rysunek nie ma.

---

## 4. Moduły wspólne

Sygnatury w zapisie `nazwa(arg, opcje?) → wynik`. „Kto używa” jest sprawdzone grepem po `<script src>` i `import`.

### 4.1 `aplikacje.js`: `window.Aplikacje` (wysyłka, Teczka, punkty, skróty)

Kto używa: prawie każda strona, która tworzy pliki (wyjątki w 5 i 8), oraz `index.html` i `teczka.html`.

**Wysyłka**

- `wyslijPlik(blob, nazwa, meta?) → Promise<'udostepniono'|'anulowano'|'pobrano'>`.
  - Synchronicznie, przed pierwszym `await`: robi `File`, sprawdza `navigator.canShare({files})` i woła `navigator.share`. Gdy udostępniać nie można, pobiera plik przez `<a download>`.
  - Pobieranie (`pobierz`, wewnętrzne): link dostaje kopię pliku z typem `application/octet-stream` i nazwą z rozszerzeniem. Safari na iPadzie otwiera PDF z prawdziwym typem w tej samej karcie i strona narzędzia znika, a octet-stream pyta o pobranie. Adres bloba żyje 60 s (po 4 s karta wracająca z innej aplikacji pokazywała „WebKitBlobResource”). `navigator.share` dostaje plik z oryginalnym typem. Zapasowe pobrania bez `aplikacje.js` (`FS.pobierz` w `formy-fs.js`, `pobierz` w `formy.html` i `wycena.html`, `saveBlob` w `narzedzia-wspolne.js`, pobieranie plik po pliku w `portfolio.html`) robią to samo.
  - Potem, nie czekając: `zapiszDoTeczki(blob, nazwa, meta)`.
  - `AbortError` z `share` daje `'anulowano'`. Każdy inny błąd (np. `NotAllowedError`, gdy minął gest) kończy się zwykłym pobraniem i wynikiem `'pobrano'`.
  - Przy wyniku innym niż `'anulowano'` dolicza punkty (`nalicz(meta)`, dociąga `postepy.js`, jeśli strona go nie ma) i podbija licznik plików od ostatniej kopii `pracownia-kopia-zmiany` (`policzDoKopii`; bez plików z `teczka: false`, z Pakietu, z Diagnostyki i `.pracownia`, rejestr 2.1).
  - Wynik zostaje też w `Aplikacje.ostatniWynik`.
- `przyciskWysylki(btn, przygotuj, {wyslij, przygotowuje, wynik(w, plik), blad(e), zawczasu(), klucz()}) → {uniewaznij}`: przycisk w dwóch krokach dla plików, które powstają po `await`. Gdy stan zmieni się w trakcie przygotowania, plik powstaje od nowa (najwyżej trzy podejścia), żeby nie wysłać pliku ze starego stanu z nazwą i wpisem Teczki z nowego: zmianę wykrywa `klucz()` strony, a bez niego każde `input`, `change` albo `click` poza przyciskiem. Opcja `zawczasu() → {blob, nazwa, meta} | null` pozwala pominąć pierwszy krok: gdy plik jest już pobrany (np. przy pokazaniu pozycji), jedno dotknięcie woła `wyslijPlik` synchronicznie; gdy zwraca `null`, działa zwykłe przygotowanie w dwóch krokach (Inspiracje). Pierwsze dotknięcie woła `przygotuj() → {blob, nazwa, meta}` („Przygotowuję…”), przycisk dostaje napis `wyslij` („Wyślij gotowy PNG”), drugie dotknięcie woła `wyslijPlik` synchronicznie. Bez `navigator.share` (komputer) jedno dotknięcie przygotowuje i pobiera. Każde `input`, `change` albo dotknięcie poza przyciskiem unieważnia przygotowany plik. W trakcie przygotowania przycisk ma `aria-busy="true"`, gotowy plik czeka z atrybutem `data-gotowy`: w `details.menu` `arkusz.js` trzyma wtedy menu otwarte do drugiego dotknięcia (bez `stopPropagation` na stronach). Używają: Ilustracja, Inspiracje, Gry (karta), Układ (PNG, PDF), Moodboard, Plan kolekcji (lineup, kopia JSON), Portfolio, Druk wykroju, Teczka (ZIP), Kopia, Rysunek techniczny (PNG, karta PDF i karta PNG, z `zawczasu`), Diagnostyka (próbny PSD z grupą i stemple). Wyzwanie robi kartę zawczasu i woła `wyslijPlik` wprost.
- `mozeWyslac() → boolean`: czy jest arkusz udostępniania (`navigator.share` i `canShare`; to samo sprawdzenie co w `przyciskWysylki`).
- `etykiety(korzen = document)`: w elementach `[data-wyslij]` zamienia początkowe „Wyślij” na „Pobierz”, gdy `mozeWyslac()` jest fałszem (i z powrotem). Zmienia tylko pierwszy niepusty węzeł tekstu, dzieci (np. `<span class="dl">`) zostają. Woła się samo po `DOMContentLoaded`; strona woła je znowu po dorysowaniu przycisków.
- `komunikat(wynik, co) → string`: tekst toastu po wysyłce. `'udostepniono'` → „Wysłano {co}”, `'pobrano'` → „Pobieram {co}. Plik trafi do folderu Pobrane w Plikach.”, `'anulowano'` → `''` (cisza).
- `wyslij(blob, nazwa, meta?) → Promise<boolean>`: zgodne wstecz. `true` = arkusz się otworzył (**także po anulowaniu**), `false` = pobrano. Strona, która ma milczeć po anulowaniu, sprawdza `Aplikacje.ostatniWynik === 'anulowano'`.
- `zapiszDoTeczki(blob, nazwa, meta?) → Promise<id|null>`: tylko Teczka, bez arkusza, bez pobrania i **bez punktów**. Nigdy nie rzuca. Zapisy idą w kolejce, jeden po drugim.
- `meta`:
  - `wznow`: adres, który otwiera narzędzie w tym samym stanie. Teczka przyjmuje tylko ten sam origin (`bezpiecznyAdres`).
  - `tagi`: tablica tekstów.
  - `opis`: krótki opis wyniku.
  - `narzedzie`: id narzędzia, domyślnie nazwa pliku strony bez `.html`.
  - `teczka: false`: nie zapisuj w Teczce.
  - `punkty: false`: nie doliczaj punktów; `punkty: <liczba>`: tyle punktów zamiast stawki strony (lineup z samych rysunków w Planie kolekcji: 10, jak dawne Zestawienie).
  - `tytul`, `tekst`: tytuł i tekst arkusza udostępniania (Wyzwanie: zadanie dnia, Inspiracje: tytuł obrazu).
- `otworz(id)`, `LISTA`: skróty do aplikacji (`procreate`, `affinity` (jedna darmowa Affinity od Canvy zamiast Designera 2 i Photo 2; schemat `affinityinbound://` odczytany z iPada, czy otwiera aplikację: niesprawdzone), `canva`, `goodnotes`, `pinterest`, `photoshop`, `pliki`) przez schematy URL. Element `<div data-aplikacje="procreate,goodnotes">` dostaje przyciski „Otwórz …” sam przy starcie.

**Teczka (`Aplikacje.teczka`, dla `teczka.html`)**

- `lista() → Promise<wpis[]>` od najnowszych, `miniatura` jako Blob; `liczba()`; `wpis(id)`; `plik(id) → Blob|null`.
- `zmien(id, zmiany) → wpis|null`: odczyt i zapis w jednej transakcji (równoległe zmiany jednego wpisu się nie gubią); `usun(id)`.
- `zajete() → {bajty, limit, wpisy, oryginaly}`; `limit()` = min(300 MB, połowa `storage.estimate().quota`).
- `przytnij(limitBajtow?, oszczedz?)`: zdejmuje najstarsze oryginały, ponad 2000 wpisów usuwa całe wpisy. `wyczyscStare(dni=30)`: zdejmuje oryginały starsze niż `dni`.
- `miniatura(blob, nazwa, {max=400, pdf, typ}) → {blob, w, h}|null`: obraz, SVG (dopisuje width/height z viewBox, inaczej Safari nie narysuje), PDF przez pdf.js (ładowany leniwie, tylko w Teczce).
- `rodzaj(typ, nazwa) → 'obraz'|'svg'|'pdf'|'inny'`, `rozszerzenie(nazwa)`, `pdfjs()`, `NARZEDZIA` (id → nazwa wyświetlana, te same nazwy co wiersze startu: „Sylwetka”, „Wzory”, „Kolory”, „Metki”, „Druk wykroju na A4”, „Pakiet na iPada”; `narzedzia` → „Narzędzia projektantki” dla starych wpisów), `LIMIT_PLIKU` (25 MB), `LIMIT_RAZEM` (300 MB).
- Zasady zapisu: oryginał ≤25 MB, większy zostaje samą miniaturą (`zaDuzy`). Ten sam plik (narzędzie, nazwa, rozmiar) w ciągu 10 minut odświeża istniejący wpis zamiast dodawać nowy (szukany przez indeks `kiedy`, bez czytania całej Teczki). Przycinanie czyta całą Teczkę tylko wtedy, gdy `storage.estimate().usage` z nowym plikiem przekracza limit albo wpisów jest 2000 (500 wpisów: zapis 27 ms zamiast 728 ms). Przy braku miejsca przycina do połowy limitu i próbuje jeszcze raz, w ostateczności zapisuje sam wpis. Przy pierwszym zapisie prosi o `navigator.storage.persist()`.

**Punkty (`PUNKTY`)**

| Strona | Źródło w Postępach | Punkty |
|---|---|---|
| `generator-sylwetki` | `sylwetka` | 20 |
| `generator-wzorow` | `wzor` | 10 |
| `rysunek-techniczny` | `rysunek-techniczny` | 20 |
| `formy` | `forma` | 25 |
| `wykroje-a4` | `wykroj` | 15 (opis „Druk wykroju na A4”) |
| `moodboard` | `moodboard` | 20 |
| `kolekcja` | `kolekcja` | 25 |
| `portfolio` | `portfolio` | 30 |
| `kolory` | `paleta` | 10 |
| `narzedzia` | `narzedzia` | 10 (historia; strona już nie wysyła plików) |
| `skan` | `skan` | 15 |
| `pomiary`, `wycena`, `marka` | `pomiary`, `wycena`, `marka` | 10 (kopia JSON, CSV, Metki: PDF, PNG, SVG) |

Plan kolekcji daje 25 punktów za lineup z looków i 10 za lineup z samych rysunków (`data-punkty="10"` na `#kolPng`); CSV i kopia JSON idą z `punkty: false` (kopia JSON także z `teczka: false`). Gości dawnych Narzędzi liczy strona-gospodarz (Wzory 10, Kolory 10, Wymiary 10). Plan, Słownik, Wyzwanie i Ilustracja liczą się z własnych kluczy (4.2). Gry dopisują same. Układ, Kalendarz, Teczka, Pakiet i Kopia nie mają wpisu, więc nie dają punktów.

### 4.1a `arkusz.js`: `window.Arkusz` (potwierdzenia, notki, menu, kroki suwaka)

Kto używa: każda strona, także `index.html` (menu i spójność), zwykłym `<script src="arkusz.js">` przed linią rejestracji service workera. Bez zależności. Wygląd: `DESIGN.md`, „Komponenty”.

- `potwierdz(kotwica, {pytanie, tak, nie = 'Zostaw'}) → Promise<boolean>`: zamiast `confirm()`. Wstawia za kotwicą (w rzędzie `.przyciski`: za rzędem; w tabeli: pod tabelą; w pasku: pod paskiem) `div.uwaga.potwierdz[role=alertdialog]` z pytaniem (`textContent`), czarnym przyciskiem czynności i `.alt` „Zostaw”. Fokus na „Zostaw”; Escape i „Zostaw” dają `false`. Otwarte jest jedno: nowe zamyka poprzednie jego odpowiedzią „nie”. Kotwica jest na ten czas `disabled`, potem fokus wraca na nią. Kotwica w `.menu-lista` poza paskiem: blok idzie za całe `details.menu` (albo za jego rząd `.przyciski`), nie do zamkniętego menu. Na czas pytania `<html>` ma `data-pyta`, a `pracownia.css` (8c) pokazuje inne czarne `.btn` jak `.alt` (jeden czarny w kadrze); strony nie gaszą ich same.
- `zapytaj(kotwica, {pytanie, wartosc = '', tak = 'Zapisz', nie = 'Anuluj', maks = 80}) → Promise<string|null>`: zamiast `prompt()`. Enter = „tak”, wynik przycięty (`trim`, `maks`); Escape i „Anuluj” dają `null`.
- `pokazTekst(kotwica, {opis, tekst}) → Promise<void>`: pole tylko do odczytu z „Kopiuj” i „Zamknij” (zamiast `prompt('Skopiuj link…')`).
- `stan(tekst)`: wpisuje stan narzędzia do `.pasek-stan` w pasku (`textContent`; tworzy element za `h1`, gdy go nie ma).
- Notka pierwszego uruchomienia: każde `[data-wstep="id"]` dostaje „Rozumiem” (`.wstep-ok`), tekst notki trafia do `span.wstep-tekst`. Klucz `pracownia-wstepy` (`{id: ms}`, 2.1). Schowane notki są ukrywane już przy wczytaniu skryptu (bez mignięcia). `pokazWstep(id?)` pokazuje je znowu; robi to też przycisk `[data-pokaz-wstep]` „O tym narzędziu”, który skrypt dopisuje na końcu `details.menu .menu-lista` w pasku, a bez menu do stopki (albo do `p.o-narzedziu` na końcu `.wrap`). Przycisk jest widoczny tylko wtedy, gdy notka jest schowana.
- `menu(el?)`: `details.menu` zamyka się po wyborze pozycji, po dotknięciu poza nim (`pointerdown`) i po Escape; otwarcie jednego zamyka inne. Wyjątek: pozycja w dwóch krokach (`aria-busy="true"` po dotknięciu, potem `data-gotowy`) trzyma menu otwarte do drugiego dotknięcia, a zamyka je wysyłka albo błąd (obserwator atrybutów na przycisku). Przy starcie robi się samo; menu dorysowane później podpina strona.
- `kroki(el?)`: przyciski `[data-krok="-1"|"1"]` w `.suwak-krok` zmieniają `input[type=range]` z tej samej ramki o `step` (z granicami `min`/`max`) i wysyłają `input` oraz `change`.
- `zamknij()`: zamyka otwarte pytanie (odpowiedź „nie”) i menu.

### 4.1b `kolor.js`: `window.Kolor` (kolor Pracowni na tym urządzeniu: róż albo tiffany)

Kto ładuje: każda strona, synchronicznie w `<head>` zaraz po `pracownia.css` (szablon w `DESIGN.md`), więc kolor jest ustawiony przed pierwszym malowaniem. Bez zależności. Wygląd: `DESIGN.md`, „Kolor aplikacji”.

- Przy wczytaniu: czyta `pracownia-kolor` (2.1) i parametry `?kolor=` / `?kolor-domyslny=` (2.4), dla tiffany ustawia `data-kolor="tiffany"` na `<html>` (róż = brak atrybutu) i podmienia `link[rel=icon]`, `link[rel=apple-touch-icon]` i `link[rel=manifest]` na pliki `-tiffany` (`ikony/*-tiffany.png`, `manifest-tiffany.webmanifest`). Po `storage` (inna karta) i `pageshow` z `persisted` przelicza kolor jeszcze raz.
- `nazwa() → 'roz'|'tiffany'`; `ustaw(nazwa)`: zapis, przemalowanie, podmiana linków i zdarzenie `pracownia-kolor` (`detail` = nazwa) na `window`.
- `plotno() → {linia, fuksja, tiul, jasny, nocLinia, nocTiul}`: tusz do rysowania na białym płótnie i w eksportach, z tokenów `--plotno-*` w `pracownia.css` (te same w trybie jasnym i ciemnym, bo płótna zostają białe; `noc*` dla eksportu na ciemnym tle). Czytaj w chwili rysowania, nigdy nie wpisuj `#FF2E93` na sztywno.
- `rgb(hex) → [r,g,b]`, `rgba(hex, a) → 'rgba(r,g,b,a)'` (kropki papieru, przezroczysty tusz).
- Kto rysuje kolorem Pracowni: plansza Kolorów (i pierwszy kolor bazowy Kolorów: fuksja `#D01F7A` albo akwamaryna `#81D8D0`, dopóki nie ma `pracownia-kolory-stan`), karta wyzwania, karta gry, lineup, plansze gości (`narzedzia-wspolne.js`, `motyw()`), Portfolio (style „Arkusz” i „Kalka nocą”), Układ, Skan (ramka kadru), Ilustracja (rysunki lekcji i arkusze), Tkaniny i Szwy (schematy), Wymiary (sylwetka), Sylwetka (prowadnice: przygaszony róż albo tiffany o tej samej jasności), Wzory i Inspiracje (przyciski na podglądzie). Wyjątki z różem jako treścią: `DESIGN.md`, „Kolor aplikacji”.

### 4.1c `dotyk.js`: `window.Dotyk` (rysik i palce na płótnach)

Kto używa: Moodboard (`#plotno`), Wzory (`#scena`), Skan (`#plotno`, `#porownanie`), Portfolio (`#podglad`), Układ (`svg` w `podepnij`), Projektor (`#mata`, `#podglad`). Zwykły `<script src="dotyk.js">` po `arkusz.js`. Słuchacze siedzą na `document` w fazie przechwytywania, więc działają przed słuchaczami strony także na samym płótnie (WebKit przy celu zdarzenia woła słuchaczy w kolejności dodania); strona nie zmienia swoich.

- `chron(el, {cofnij, ponow}?) → {odrzucony(id)}`: odrzucanie dłoni na płótnie. Gdy rysik dotyka płótna i do 400 ms po oderwaniu, dotyk palcem nie dociera do strony; dotyk, który zaczął się do 300 ms przed rysikiem, dostaje u strony `pointercancel` (strony już go obsługują); ślad ≥ 40 px (`width`/`height`) jest odrzucany, gdy na urządzeniu był już rysik. Dwa i więcej palców: `pointermove` dociera dopiero po przesunięciu któregoś o 10 px, więc stuknięcie nie zmienia płótna. Z `cofnij`/`ponow`: stuknięcie dwoma palcami (≤ 350 ms, bez ruchu) cofa, trzema ponawia, jak w Procreate. Strony bez własnej funkcji podają dotknięcie przycisku „Cofnij” / „Ponów”.
- `skroty({cofnij, ponow})`: ⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y poza polami do pisania (Moodboard ma własne). Każda strona z modułem ma też ⌘Enter / Ctrl+Enter: pierwszy widoczny, czynny przycisk wysyłki w pasku (nie przy otwartym pytaniu `data-pyta`).
- `rodzaj(ev) → 'rysik'|'palec'|'mysz'`, `rysikUzyty()` (klucz `pracownia-rysik`). Projektor: obrys palcem na podglądzie tylko wtedy, gdy na urządzeniu nie użyto jeszcze rysika.
- Cofanie w Układzie na tkaninie (`uklad.js`): historia ułożenia `{podpis, poz}` do 60 kroków przy każdym `zapiszUklad`, tylko dla tej samej tkaniny i listy elementów (zmiana ustawień czyści historię). W Projektorze: historia `{czesci, arkusz, widok}` do 80 kroków przy każdym zapisie wykroju.
- Niesprawdzone na iPadzie: czy iPadOS sam anuluje dotyk dłoni przy Pencilu, czy Safari podaje `width`/`height` śladu i czy stuknięcie trzema palcami nie otwiera systemowego paska edycji.

### 4.1d `przenies.js`: `window.Przenies` (obraz prosto do Procreate)

Kto używa: Sylwetka (miniatura; „Kopiuj PNG” miała już własne), Wzory, Rysunek techniczny, Skan (miniatura i „Kopiuj PNG”), Moodboard, Układ („Kopiuj PNG” w menu), Diagnostyka (karty „Kopiowanie obrazu do Procreate” i „Przeciąganie do Procreate” z PNG próby). Ładowany zwykłym `<script>` zaraz po `aplikacje.js`.

- `kopiuj(btn, zrob, {toast, co})`: `ClipboardItem` z obietnicą powstaje w tym samym dotknięciu, więc `zrob()` może liczyć plik po `await` (Moodboard: `zrobEksport()`, ta sama funkcja co „Wyślij PNG”; Skan: `przygotujPliki`, gdy plików jeszcze nie ma). Bez schowka obrazów przycisk zostaje `hidden`. Toast: „Skopiowano PNG. W Procreate: trzy palce w dół i Wklej albo Czynności, Dodaj, Wklej.”
- `uchwyt(miejsce, {podpis, nazwa})` → `{ustaw(blob|null)}`: miniatura 72 px prawdziwego pliku (`<img draggable>` z adresem `blob:` całego PNG) do przytrzymania i przeciągnięcia do Procreate w Split View albo do Plików; na komputerze `dragstart` dokłada plik. Strona ustawia ją z pliku liczonego zawczasu (Sylwetka `warm`/`getPng`, Wzory `przygotuj`, Rysunek `zrobIZachowaj('png')`, Skan po „Wyślij PNG”) i chowa po zmianie.
- Niesprawdzone na iPadzie: przeciąganie obrazu `blob:` z Safari do Procreate i wklejanie z `ClipboardItem` z obietnicą w Procreate.

### 4.1e `pelny-podglad.js`: `window.PelnyPodglad` (pełny podgląd z przybliżaniem)

Kto używa: Formy (`#pelnyPodglad` w `.scena-akcje`, źródło: SVG formy albo Spódnicy prostej), Rysunek techniczny (`.btn.na-podgladzie` w rogu sceny, źródło: SVG kartki).

- `podepnij(btn, zrodlo, {tytul})`, `otworz(element, tytul)`, `zamknij()`. Kopia elementu (oryginał zostaje) na cały ekran, białe tło, pasek z tytułem, „Całość” i „Zamknij”. Dwa palce przybliżają do 8×, jeden palec albo rysik przesuwa, podwójne dotknięcie przełącza 2,5× i całość, Ctrl/⌘ z kółkiem i szczypanie gładzika przybliżają. SVG dostaje nowy rozmiar zamiast skalowania obrazu, więc linie są ostre. Escape i gest wstecz (wpis historii) zamykają. Płótno jest pokazywane jako PNG w rozdzielczości płótna. `Dotyk.chron` na obszarze, gdy strona ma `dotyk.js`.
- `kolor.js` ma też `window.Reka` (`nazwa()`, `ustaw('lewa'|'prawa')`, zdarzenie `pracownia-reka`): ręka z rysikiem, klucz `pracownia-reka`.

### 4.2 `postepy.js`: `window.Postepy` (punkty, seria, poziomy, odznaki)

Kto używa: `index.html`, `gry.html`; inne strony dostają go przez `aplikacje.js` (`nalicz`).

- `dodaj(zrodlo, punkty, opis, liczniki?) → stan`: dopisuje punkty, wlicza dzisiejszy dzień do serii, podbija `liczniki[zrodlo]` i opcjonalne liczniki odznak, np. `{'trafienia-kolory': 8}`. Czyta zapis od nowa przed zmianą (inna karta mogła coś dopisać).
- `policz(nazwa, n=1) → stan`: sam licznik, bez punktów.
- `stan() → {punkty, punktyWlasne, punktyZewnetrzne, zewnetrzne, liczniki, dzis, aktywnyDzis, seria, najdluzszaSeria, dni, poziom:{nr, nazwa, od}, nastepny|null, postepPoziomu, odznaki:[{id, nazwa, opis, zdobyta}], ostatniaOdznaka, wpisy}`.
- `subscribe(fn) → wypisz`: `fn(stan)` po każdej zmianie (z polem `noweOdznaki`).
- `wstaw(el, {href='gry.html'}) → {odswiez, usun}`: widżet na start (seria, poziom, miarka, ostatnia odznaka).
- `synchronizuj()`: czyta cztery cudze liczniki (`ZEWNETRZNE`). Wzrost od ostatniego odczytu zalicza **dzisiejszy** dzień do serii; pierwszy odczyt to tylko import. Wołane przy każdym wczytaniu modułu i po zdarzeniu `storage`.
- `wyczysc()`, `klucz(data?) → 'RRRR-MM-DD'`, `POZIOMY` (7 etapów szycia: Szkic, Wykrój, Fastryga, Toile, Przymiarka, Kolekcja, Pokaz), `ODZNAKI` (14), `ZEWNETRZNE`, `KLUCZ`.
- Cudze liczniki (tylko odczyt): `pracownia-plan30` 20 pkt/dzień, `pracownia-slownik-umiem` 2 pkt/słowo, `pracownia-wyzwania` 15 pkt/wpis, `pracownia-ilustracja-v1` 20 pkt/lekcja.
- Pułapka: strony Planu, Słownika, Wyzwania i Ilustracji same nie ładują `postepy.js`, więc dzień pracy zalicza się do serii dopiero przy następnym otwarciu strony z modułem (zwykle startu), i to z datą tego otwarcia.

### 4.2a `stan.js`: `window.Stan` (bezpieczny zapis i odczyt ustawień)

Kto używa: Skan, Harmonie, Wycena, Wymiary (przez `PomiaryStore`), Plan na 30 dni.

- `czytaj(klucz, domyslne, popraw?, {tekst}?) → wartość`. `popraw(v, domyslne)` sprawdza pola i zwraca poprawioną wartość albo `undefined`. Zapis nie do odczytania trafia raz pod `<klucz>-uszkodzone` (jest w Kopii zapasowej, nic nie ginie), a strona dostaje kopię `domyslne`.
- `zapisz(klucz, wartosc, {tekst}?) → bool`. Przy `false` (brak miejsca, tryb prywatny) pod nagłówkiem strony pojawia się stały komunikat „Nie zapisano ostatnich zmian…” z linkiem do Kopii zapasowej; znika po pierwszym udanym zapisie.
- Pomocnicze: `jeden(v, lista, dom)`, `liczba(v, min, max, dom)`, `kolor(v, dom)`, `obiekt(v)`.
- Inne strony sprawdzają swój stan bez `Stan` (to samo zachowanie bez kopii zapasowej złego zapisu): `uklad.js` (`ustawieniaUkladu`), Formy (`pracownia-formy-fs`, `pracownia-formy`), Rysunek techniczny (`popraw` z nieznaną bazą), Moodboard (szablon i typy elementów tablicy), Portfolio (typy stron, projekty), Plan kolekcji (kolory, looki), Gry i `postepy.js`.

### 4.3 `pomiary-store.js`: `window.PomiaryStore`

Kto używa: `pomiary.html`, `formy.html` i `formy-fs.js` (przez `globalThis`), `uklad.html`/`uklad.js`, `generator-sylwetki.html`, `formy-fs-demo.html`.

- Każde wywołanie czyta localStorage od nowa i oddaje kopie. Jednostki: cm, `shoulderSlope` w stopniach.
- `KEY`; `FIELDS` (36 pól `{klucz FreeSewing, nazwa, en, grupa, min, max, typ:[od,do], jak, jedn}`); `field(k)`.
- `getProfiles()` (od ostatnio zmienionego), `getActiveProfile()`, `setActive(id) → bool`.
- `saveProfile(p) → profil` (normalizuje, `zmieniono = now`, ustawia aktywny, gdy go nie było); `createProfile(nazwa='Nowy profil')` (od razu aktywny); `deleteProfile(id)`.
- `get(profil, klucz)` albo `get(klucz)` (z aktywnego) → cm|null.
- `toFreeSewing(profil?) → {k: mm}` (bez `shoulderSlope`) albo null; `fromFreeSewing(obj w mm) → {k: cm}`.
- `validate(wartosci) → {k:{poziom:'blad'|'uwaga', tekst}}`: granice, wykrycie wartości w mm, 20 relacji między wymiarami.
- `parse(v) → liczba|null` (przecinek i spacje).
- `subscribe(fn) → wypisz`: `fn()` bez argumentów po zapisie w tej karcie i po `storage` z innej.
- Pułapki: błąd zapisu (brak miejsca) jest połykany. Pole `v` nie jest sprawdzane (brak migracji). Nieznane klucze są wycinane przy odczycie.

### 4.4 `swatches.js`: `window.Swatches` (palety do Procreate i Affinity)

Kto używa: `kolory.html`, `kolekcja.html`, `moodboard.html` (przyciski „Wyślij paletę Procreate do Plików” i „Wyślij paletę Affinity do Plików”), `narzedzia.html` (`narzedzia-paleta.js`), `teczka.html` (tylko `crc32`).

- `swatchesBlob(nazwa, hexy) → Blob` (`application/zip`): ZIP z jednym `Swatches.json`, **dokładnie 30 pól** (nadmiar ucięty, brak dopełniony `null`), HSB 0–1. Format sprawdzony importem w Procreate. Procreate nie czyta nazw kolorów.
- `zipSpis(blob) → Promise<Map(nazwa → wpis)>`, `zipWpis(blob, spis, nazwa) → Promise<Uint8Array>`: wspólny czytnik ZIP (STORE i deflate przez `DecompressionStream('deflate-raw')`, CRC sprawdzane, bez ZIP64). Czyta tylko potrzebne kawałki pliku (`Blob.slice`), więc duży `.procreate` nie trafia cały do pamięci. Błąd ma pole `kod`: `nie-zip` albo `uszkodzony`. Używa go `procreate.js`; `kopia.js` ma własny z komunikatami Kopii.
- `aseBlob([{hex, nazwa}]) → Blob`: ASE 1.0 (Affinity, Adobe), RGB, bez grup. Ani Procreate, ani Affinity 3 nie mają .ase w arkuszu udostępniania (iPadOS 27.2, 30.11). Dotknięty w Plikach .ase otwiera Procreate (5.4.15 zgłasza typ com.adobe.colorswatchesexchange) i ten dodaje paletę, choć „Nowa z pliku” w Procreate ma .ase wyszarzone. Affinity bierze .ase tylko z panelu Swatches (Import Palette…), więc przycisk to „Wyślij paletę Affinity do Plików”. ASE jest przeznaczone dla Affinity.
- `uwagaLimitu(hexy) → string`: `„Paleta ma N kolorów, Procreate przyjmie pierwsze 30. Wszystkie są w palecie do Affinity.”` albo `''`, gdy kolorów jest najwyżej 30. `swatchesBlob` nadal tnie do 30 po cichu, więc strona dopisuje ten tekst do toastu po wysyłce `.swatches` (kolory, kolekcja, moodboard, narzędzia).  `generator-wzorow.html` tnie do 30 sam, ale ostrzega tym samym tekstem.
- `zipStore([{nazwa, dane:Uint8Array}]) → Uint8Array`: ZIP STORE, stała data DOS (plik powtarzalny), flaga UTF-8 dla nazw spoza ASCII.
- `swatchesBajty`, `swatchesJson`, `aseBajty`, `crc32(Uint8Array)`, `hexNaRgb`, `hexNaHsb`, `SLOTY = 30`.

### 4.4a `pedzel.js`: `window.Pedzel` (pędzel `.brush` do Procreate, tekstura jak tkanina)

Zależy od `swatches.js` (CRC-32, ZIP STORE) i `pedzel-szablon.js` (dane: `Brush.archive` i `Shape.png` działającego pędzla wypełniającego z zestawu tkanin, sprawdzonego na iPadzie).
- `Pedzel.zbuduj({nazwa, zrodlo, sw?, sh?, bok?})` → `Promise<Blob>`; `zbudujBajty` → `Uint8Array`. `zrodlo`: obraz albo canvas z jednym raportem w kolorach podglądu. Procreate bierze nazwę pędzla z nazwy pliku, więc plik nazywa się tak samo jak pędzel („Pracownia Paski równe.brush”, bez dwukropka).
- `Pedzel.archiwum(nazwa, skala)`: szablon z podmienioną nazwą i `textureScale`, reszta bajt w bajt; `Pedzel.bplist.czytaj/pisz`: czytnik i zapis binarnego plistu (niezmieniony plik zapisuje się identycznie).
- Ziarno: kwadrat do 1024 px z `a × b` powtórzeń raportu (gdy `a·szer ≈ b·wys`, do 8), szary PNG 8 bit, tylko 0 i 255 (półtony sumowałyby się na zakładce pociągnięć). Reguła: ciemne miejsca podglądu = farba (255), jasne i przezroczyste = pusto; dwa tony: próg z metody Otsu. Trzy i więcej tonów (szczyty histogramu ≥ 1,5% pikseli): ton pośredni to ukośne paski `(x+y) mod okres` z bieli i czerni o gęstości równej ciemności tonu, okres dzieli rozmiar ziarna (szew) i daje ok. 12 px płótna (grube kreski, mało wygładzonych krawędzi); przy różnicy jasności skrajnych tonów poniżej 90 poziomów wzór zostaje binarny. `textureScale = p·√2`, `p` = px płótna na px ziarna (raport ok. 200 px, `p ≤ 0,6`). Miniatura: pas pociągnięcia wzorem 654 × 200.
- Plik: ZIP STORE `Grain.png`, `Brush.archive`, `Shape.png`, `QuickLook/Thumbnail.png`, bez komentarzy i ścieżek. Procreate nie ma pędzli w arkuszu udostępniania, więc przycisk to „Wyślij pędzel do Plików”. Dotknięcie pliku w Plikach otwiera Procreate i wgrywa pędzel bez pytania (okno „Importowanie”, sprawdzone 30.11 na iPadOS 27.2.1 i Procreate 5.4.15, także cudze pędzle). Pędzel trafia do zestawu „Zaimportowane” w AKTYWNEJ bibliotece pędzli (Procreate 5.4 ma dwie), a zestaw .brushset na górę jej listy. Wcześniejsze „nie importuje” wzięło się z zaglądania do drugiej biblioteki. Import z biblioteki pędzli (+, Importuj z Plików) też działa.
- Własny kafelek: `NZ.wzor.jednostka(maxBok)` (`narzedzia-wzor.js`) woła `WzoryRysuj.jednostka` (4.19): raport z trybem, lustrem i obrotem 90°; 45° tylko dla raportu kwadratowego prostego.

### 4.5 `psd.js`: `window.PSD` (PSD z warstwami do Procreate)

Kto używa: `generator-sylwetki.html`, `skan.html`, `diagnostyka.html` (dociąga go przy próbie „PSD z grupą i kłódkami”: 600 × 400, Papier i Siatka z kłódką, grupa Ubranie z Kolorem, Cieniami w trybie Pomnóż i Szkicem).

- `zapisz({width, height, warstwy, dpi}) → Blob` (`image/vnd.adobe.photoshop`), **synchronicznie**. `dpi` (domyślnie 300, `0` = bez zasobu) trafia do zasobu obrazu `8BIM` 0x03ED (ResolutionInfo, poziomo i pionowo, Fixed 16.16, jednostka: piksele na cal). Photoshop i `psd-tools` go czytają; czy robi to Procreate, sprawdza się na iPadzie.
- Warstwa może mieć `zablokowana: true` (blok `lspf`, „zablokuj wszystko”); instrukcja Procreate mówi, że import PSD zachowuje zablokowane warstwy, grupy i tryby mieszania (na iPadzie do potwierdzenia). Używa tego `ilustracja.html` („Linie pomocnicze”), Sylwetka (Papier, Siatka, Sylwetka) i Skan (Papier). Sylwetka podaje `dpi: 300`, Skan swoje `r.dpi`.
- `warstwy` od dołu: `{nazwa, canvas | imageData | obraz | kolor:'#hex' | nic (pusta), krycie:0–255, ukryta, x, y, tryb}`; `tryb`: `'normalny'` (domyślny), `'pomnoz'`, `'ekran'`, `'nakladka'`, `'jasniejszy'`, `'ciemniejszy'` (w obrazie scalonym ten sam tryb `globalCompositeOperation`).
- Grupa: `{grupa: nazwa, warstwy: […od dołu…], zamknieta?, ukryta?, krycie?, zablokowana?}`, może się zagnieżdżać. W pliku: znacznik końca (`lsct` 3, nazwa `</Layer group>`), warstwy, nagłówek (`lsct` 1 otwarta albo 2 zamknięta, tryb `pass`); rekordy grup mają zerowy prostokąt i 4 puste kanały bez kompresji. Ukryta grupa nie trafia do obrazu scalonego. Sylwetka: grupa Ubranie (Kolor, Cienie w trybie Pomnóż, Szkic); Skan: warstwa Cienie (Pomnóż) między Kolorem a Szkicem. Sprawdzone `psd-tools` (`psd-dowody/test_psd.py`).
- RGB 8 bit, RLE PackBits, **bez masek** (Procreate źle je czytał), nazwy w Latin-1 i w bloku `luni` (UTF-16). Obraz scalony: biel i widoczne warstwy.
- Rzuca `Error('PSD: zły rozmiar płótna.')`, gdy bok poza 1..30000. Limitu 16,7 MP **nie** sprawdza: pilnuje go wołający.
- Pamięć: tworzy płótno scalone W × H obok płócien warstw wołającego.

### 4.5a `png-dpi.js`: `window.PngDpi` (PNG z rozdzielczością)

Kto używa: `ilustracja-rysunki.js` (`arkuszPNG`), `generator-sylwetki.html`, `rysunek-techniczny.html` (PNG i karta PNG) i `skan.html` (300 dpi). `PngDpi.pngZDpi(blob, dpi) → Promise<Blob>` wstawia chunk `pHYs` zaraz po `IHDR` (usuwa istniejący) i wycina metadane `eXIf`, `tEXt`, `iTXt`, `zTXt`, `tIME`: WebKit dopisuje `eXIf` do PNG z płótna, a PNG z Pracowni ma być bez EXIF i tekstów. Reszta pliku bez zmian. Własnych kopii tej funkcji nie ma, nowe narzędzie ładuje `<script src="png-dpi.js">`.

### 4.6 `wklej.js`: `window.Wklej` (wklejanie obrazów, np. z Procreate)

Kto używa: `moodboard.html`, `kolekcja.html`, `portfolio.html`, `skan.html`, `narzedzia.html` (i `narzedzia-*.js` przez `zZdarzenia`).

- `podlacz({naObrazy(files), po?|obok?|w?|przycisk?, sluchaj=true, kiedy=()=>true, toast?, klasa='btn alt mala', etykieta='Wklej obraz'}) → {przycisk, odlacz()}`.
  - Przycisk woła `zSchowka()`. Bez dostępu pokazuje zapasowe pole (`contenteditable`, `inputmode="none"`), w które stuknięcie daje systemowe „Wklej”.
  - `sluchaj` podpina `paste` na `document`, ale ignoruje wklejenie do pól tekstowych.
- `zZdarzenia(ev) → File[]`: z `clipboardData` albo `dataTransfer` (najpierw `files`, potem `items`).
- `zSchowka() → Promise<File[]>`: `navigator.clipboard.read()`. Rzuca `Error` z `kod: 'brak-api'|'brak-dostepu'`.
- Pliki bez nazwy dostają `wklejony-RRRRMMDD-GGMMSS.<ext>`.
- Pułapka: w Safari `clipboard.read()` wymaga gestu i pokazuje dymek „Wklej”. WebKit w Playwright odmawia dostępu, więc testy sprawdzają tylko ścieżkę zapasową.

### 4.7 `kopia.js`: `window.Kopia` (kopia zapasowa całej pracy)

Kto używa: `kopia.html`, `index.html` (`przypomnienie`, `przypomnienieMiejsca`, `ostatnia`, `kiedyTekst`).

- `przeglad() → Promise<{bazy, localStorage, szacunek:{pelna, bezOryginalow}}>`: co jest i ile zajmie kopia.
- `zrob({bezOryginalow, postep}) → Promise<{blob, nazwa:'pracownia-kopia-RRRR-MM-DD.pracownia', manifest, kiedy}>`. ZIP STORE, limit 4 GB i 65535 plików (błąd `kod:'za-duza'`). Prosi o trwałą pamięć.
- `wyslij(kopia) → wynik`: `Aplikacje.wyslijPlik(blob, nazwa, {teczka:false, punkty:false})` bez `await` przed wywołaniem. Datę kopii zapamiętuje przy wyniku innym niż `anulowano`.
- `wczytaj(file) → Promise<{plik, spis, manifest, ls, podglad}>`: tylko czyta i sprawdza. Błędy z `.kod`: `nie-kopia`, `uszkodzona`, `nowsza`. Baza w wersji wyższej niż w `WERSJE_BAZ` (dziś wszystkie `1`) daje `nowsza` i nic nie jest zapisywane. `podglad.plan` to wynik `planScalania`.
- `planScalania(w, wezZKopii?) → Promise<{ls:[{klucz, narzedzie, wynik, opis}], bazy:[{baza, magazyn, zKopii, zastapi, zostaje, puste, tylkoIpad}]}>`: co zrobi „Scal”. Ten sam rachunek co `przywroc`, więc tabela na stronie Kopii mówi prawdę także o tym, co zostanie z iPada.
- `przywroc(w, {tryb:'scal'|'zastap', postep, wezZKopii}) → raport`. Jedna transakcja na bazę. Przy błędzie wszystko wraca do stanu sprzed zmian (błąd z `kod: 'miejsce'|'zapis'|'zablokowana'|'trwa'`). Na koniec `{przywrocono:true}` na kanale Teczki. Raport `localStorage`: `{dodano, zastapiono, scalono, pominieto, usunieto, zostaje:[klucze], konflikty:[klucze], uszkodzone:[klucze]}`.
  - Scal w bazach: rekord z kopii wygrywa, gdy go nie ma albo gdy jest nowszy według pierwszego pola czasu `zmiana`, `zmieniono`, `kiedy`, `dodano`, `utw`. Rekord bez pola czasu zostaje z iPada. Pusty dokument domyślny z iPada („Moja kolekcja”, „Moodboard 1”, „Portfolio” bez treści, `PUSTE_REKORDY`) znika, gdy kopia przynosi do tego magazynu własne rekordy.
  - Scal w localStorage: strategia na klucz (`STRATEGIE` w `kopia.js`). `lista` (Wymiary `profile`, Wycena `modele`, Kalendarz `wpisy`): łączenie po `id`, nowszy według `zmieniono`/`zmiana`, pusty profil albo model z iPada znika. `postepy`: większa liczba punktów i liczników, suma dni, wpisów i odznak. `zbior` / `tablica` (Plan 30, Słownik, Wyzwania, palety, ulubione sylwetki): suma. `gry`, `ilustracja`: lepsze rekordy, suma lekcji. `nowszy` (`pracownia-zuzycie`). `ustawienie` (stan narzędzi, wskaźniki „bieżąca”): z kopii, chyba że na iPadzie jest nowsze pole czasu; listy projektów w Rysunku i ulubione we Wzorach są sumowane. `urzadzenie` (`pracownia-pakiet`, `-diagnostyka`, `-nowosci`, `-kolor`, `-reka`, `-rysik`, `-projektor-kalibracja`): nigdy z kopii, także w „Zastąp”. Klucz nieznany: z kopii, gdy na iPadzie go nie ma albo jest pusty; inaczej zostaje z iPada i trafia na listę różnic z polem „weź z kopii” (`wezZKopii`).
  - Każda wartość z kopii jest sprawdzana (`poprawnyKsztalt`: JSON oczekiwanego typu, rekordy list z `id` tekstowym). Zła wartość jest pomijana w obu trybach i zgłaszana w `uszkodzone`.
  - Zastąp: stan identyczny z kopią (poza kluczami `urzadzenie` i wartościami w złym formacie).
  - Wersja bazy nigdy nie jest podbijana: istniejąca baza jest otwierana w swojej wersji, nowa w wersji z `WERSJE_BAZ`. `Aplikacje` otwiera Teczkę w wyższej wersji taką, jaka jest (naprawa urządzeń po starej, błędnej kopii).
- `ostatnia()`, `przypomnienie(el, {adres?}) → bool` (liczą się tylko klucze z pracą, nie stan urządzenia; `postepy.js` nie zapisuje pustego stanu przy starcie), `kiedyTekst(ms)`, `trwalosc(prosic)`, `miejsce()`, `zapamietaj`, `czyKluczAplikacji`, `narzedzieKlucza`, `nazwaBazy`, `opisMagazynu`, `FORMAT`, `WERSJA`, `PROG_ZMIAN` (15).
  - `przypomnienieMiejsca(el, {adres?}) → Promise<bool>`: przez `miejsce()`. Gdy `przydzial > 0` i zajęte jest co najmniej 80% przydziału albo wolne mniej niż 300 MB, wpisuje w `el` „Na iPadzie kończy się miejsce dla Pracowni. Zrób kopię Potem usuń stare pliki w Teczce.” (link „Zrób kopię”) i pokazuje go. Bez `estimate()`, przy wyjątku albo `quota: 0` nie rusza `el` i zwraca `false`. `index.html` woła ją zaraz po `przypomnienie` na tym samym `#kopiaPrzypomnienie`, więc przy obu powodach zostaje zdanie o miejscu.
  - `przypomnienie` ma dwie reguły. Kopia starsza niż 7 dni (albo brak kopii przy Pracowni używanej ponad 7 dni): „Ostatnia kopia: 9 dni temu.” / „Nie masz jeszcze kopii zapasowej.”. Młodsza kopia, a od niej wysłano co najmniej `PROG_ZMIAN` plików z pracy (`pracownia-kopia-zmiany`): „Od ostatniej kopii wysłano 15 plików.”. Po każdym zdaniu link „Zrób kopię”. `zapamietaj` (nowa kopia albo przywrócona nowsza) zeruje licznik.
- `NAZWY_KLUCZY` używa nazw ze spisu startu: „Sylwetka”, „Wzory”, „Kolory”, „Metki”, „Układ na tkaninie” (też `pracownia-zuzycie`), „Pakiet na iPada”, „Ekran startowy” (`pracownia-start`); klucze `nzp.*` pod gospodarzami: `nzp.wz*` Wzory, `nzp.pal*` Kolory, `nzp.kalk*` Przeliczniki, `nzp.sz*` Wymiary, `nzp.kol` Plan kolekcji, reszta (`nzp.tab`) Pracownia.
- Stałe, które trzeba uzupełniać przy nowym narzędziu: `PRZEDROSTKI`, `KLUCZE_DOKLADNE`, `BAZY_ZNANE` (zapas, gdy brak `indexedDB.databases()`), `NAZWY_KLUCZY`, `NAZWY_BAZ`, `WERSJE_BAZ`, `STRATEGIE` (klucz bez wpisu jest traktowany jak nieznany), `PUSTE_REKORDY`.
- Format pliku: ZIP z `manifest.json`, `localStorage.json` i folderem na bazę (`<baza>/<magazyn>.json`, dane binarne jako osobne pliki `.bin`). Typy spoza JSON mają znacznik `{"$typ": …}` (ArrayBuffer, widoki, Blob, File, Date, Map, Set, NaN…).
- Pułapka: `input[type=file]` na stronie nie ma `accept`, bo iOS wyszarza pliki o nieznanym rozszerzeniu `.pracownia`. Plik jest sprawdzany po treści.

### 4.8 `pakiet.js`: `window.Pakiet` (pliki do pobrania: pędzle, palety, szablony)

Kto używa: `pakiet.html`, `index.html`, `diagnostyka.html` (manifest); pliki z Pakietu w narzędziach (`Pakiet.wstaw`): `plan-30-dni.html`, `generator-sylwetki.html`, `ilustracja.html`, `wyzwanie.html`. Strona z plikami ładuje przed nim `aplikacje.js` (wysyłka, pdf.js do miniatur PDF), a po nim `swatches.js`, gdy pokazuje pędzle albo ZIP z obrazami.

- `manifest({siec}) → Promise<pozycje[]>`: `pakiet/pakiet.json?t=<co 5 min>` z `cache:'no-store'`, zapis w `pracownia-pakiet`. Bez sieci ostatnia zapamiętana kopia, bez niej błąd.
- `noweWersjeTeraz() → n` (synchronicznie, z zapamiętanego manifestu), `noweWersje() → Promise<n>`.
- `czyAktualizacja(poz, s?)`: wersja nowsza niż pobrana (gdy nic nie pobrano: wersja > 1). `czyNowa(poz, s?)`: pozycji nie było w `znane` (przy pierwszej wizycie nic nie jest nowe).
- `stan()`, `pobrana(id)`, `zapiszPobranie(id, wersja)`, `zapiszZnane(lista)`, `KLUCZ`, `ADRES`.
- Goodnotes dostaje z Pakietu tylko planer (i arkusz naklejek do wycinania); wszystkie pozostałe PDF-y (ściągi, katalogi, szablony A3/A4, plan 30 dni, słownik) mają `gdzie: "Pliki"` i `instrukcja: "pdf-czytanie"` („Zachowaj w Plikach” albo „Książki”), żeby nie zjadały limitu trzech notesów darmowego Goodnotes. Zdanie o limicie jest przy grupie Planer (`.uwaga`, jak przy Teście pędzli) i w `instalacja.html#pdf-goodnotes`.
- Planer (`planer-pracowni.pdf`, wersja 2): 130 stron, 3351 linków wewnętrznych (spis, zakładki działów na krawędzi, skróty miesięcy) i 141 zakładek PDF (Outline: okładka, spis, rok, 12 miesięcy, 52 tygodnie, plan zajęć, zajęcia, dzień, zadania, kolekcja, materiały, szkice, notatki w kropki, kratkę i linie). Zakładki i metadane (`Title`, `Creator`, `Producer`, pusty `Author`) dopisuje skrypt `zakladki_planer.py` na gotowym PDF-ie (poza repo, w źródłach Pakietu), bez zmiany wyglądu stron i linków. Przy ponownym generowaniu planera trzeba go uruchomić jeszcze raz.
- `pakiet.json`: tablica 98 pozycji `{id, grupa, nazwa, opis, plik, rozmiar, sha256, typ, wersja, gdzie, wskazowka, instrukcja, zmiany}`, opcjonalnie `podglad` (ścieżka do gotowej miniatury PNG 96 × 96 w `pakiet/`, dla plików, których przeglądarka nie narysuje, np. modeli 3D). Plik jest pobierany jako `pakiet/<plik>?v=<wersja>`.

**Pliki w karcie** (jeden kod dla `pakiet.html` i narzędzi; stan żyje tylko w tej karcie):

- `plik(poz) → {wersja, stan:'czeka'|'laduje'|'gotowe'|'blad', blob, postep, uzyte, poKliku, blad, kod}`; nowa `wersja` zaczyna od zera.
- `przygotuj(poz, pilne?)`: pobiera `pakiet/<plik>?v=<wersja>` zawczasu. Kolejka po `id` (dwa wiersze jednego pliku pobierają go raz), najwyżej 2 naraz, gotowe pliki do 160 MB w pamięci (najdawniej użyte wypadają), rozmiar i `sha256` (`crypto.subtle`, tylko HTTPS), przy niezgodności raz jeszcze z `cache:'reload'`. Błąd: `kod` `siec` (`navigator.onLine === false`), `niepelny` albo `inny` i zdanie, co zrobić. `wycofaj(poz)` zdejmuje z kolejki plik, który zniknął z ekranu (nie ten, który czeka na drugie dotknięcie).
- `wyslij(poz, {toast})`: gotowy plik idzie synchronicznie w dotknięciu przez `Aplikacje.wyslijPlik(blob, nazwa, {opis: '<nazwa>, wersja N', punkty:false, narzedzie:'pakiet', tagi:['pakiet'], teczka:false przy pliku > 20 MB (MALY)})`; po wyniku innym niż `anulowano` `zapiszPobranie` i toast z `komunikat(poz, wynik)` („Wysłano: …, wersja N”, „Pobieram: …”, przy paletach i pędzlach „Zachowano: … Dotknij pliku w Plikach…”). Niegotowy plik: `poKliku`, pobieranie od razu, wiersz pisze „Przygotowuję N%”, potem „Gotowe. Dotknij jeszcze raz i wybierz …”, drugie dotknięcie wysyła. Wpis Teczki ma narzędzie „Pakiet na iPada”, a `strona` to strona, z której wyszedł plik; licznik plików do kopii go nie liczy (4.1).
- `sluchaj(fn(poz, co)) → wypisz`: każda zmiana stanu pliku albo miniatury (`co = 'stan'`), po wysyłce `co = 'wyslano'`.
- Miniatury z prawdziwych plików (`rysujMiniature(min, poz)` w elemencie `.min`): próbki `.swatches`, obraz PNG/JPG ≤ 4 MB, postać z obrazu scalonego PSD (`podgladPsd`), kreski pędzli z `QuickLook/Thumbnail.png` (potrzebuje `swatches.js`), pole `podglad` (modele 3D). Tylko gdy strona woła `wstaw`: pierwsza strona PDF przez pdf.js (`Aplikacje.teczka.pdfjs()`, ładowany leniwie) i mozaika 2 × 2 z pierwszych czterech obrazów ZIP (tekstury, wzory). Bok miniatury 96 px, przy kaflach 192 px; `pakiet.html` rysuje jak dawniej (bez PDF i ZIP).
- `wiersz(poz, {gdzie, naglowek:'h3', poz(), toast, obserwator})` i `wypelnij(el, poz, {stan, nowe})`: wiersz `article.poz` (miniatura `.min`, `.tytul` z nazwą i znaczkiem „nowe”/„nowa wersja”, `.opis` z formatem, rozmiarem, „wysłano 9.12” albo „masz wersję N”, przycisk `.btn.alt.mala` z napisem z `etykieta(poz)`: „Wyślij do Procreate”, „Wyślij do Plików”…, po wysyłce `.btn.cichy` „Wyślij jeszcze raz”). `pointerdown` na wierszu zaczyna pobieranie pilnie.
- `wstaw(el, ids, {toast, uklad:'wiersze'|'kafle', naglowek}) → {ustaw(ids), odswiez(), gotowe}`: pliki o podanych `id` w narzędziu, w podanej kolejności (nieznane `id` pomija). Od razu z manifestu zapamiętanego w `pracownia-pakiet`, potem z jednego świeżego manifestu na stronę. Widoczny plik ≤ 20 MB pobiera się zawczasu (`IntersectionObserver`, margines 120 px; z kolejki schodzi dopiero, gdy nie widać żadnego wiersza z tym plikiem), więc dotknięcie od razu otwiera arkusz. Wiersze odświeżają się po każdej zmianie i po `storage`. Bez listy plików (pierwsze uruchomienie bez sieci) wpisuje `p.uwaga` z tym, co zrobić. `uklad:'kafle'`: `button.plik-kafel` (miniatura, nazwa, `.stan`: „PSD, 3,0 MB”, „Przygotowuję N%”, „Gotowe. Dotknij jeszcze raz.”, krótki błąd), dla wąskiego panelu. Wygląd wiersza i kafla: `pracownia.css`, 8g (`DESIGN.md`, „Plik z Pakietu”); strona dokłada tylko swoje (Pakiet: przewinięcie pod pasek, koniec grupy, `.wskazana`; Wyzwanie: koniec listy). Do czasu miniatury `.min` pokazuje format z rozszerzenia (PSD, PDF, ZIP) albo „Pędzel” (`.brush`, `.brushset`).
- Pomocnicze: `cel`, `etykieta`, `wOknie`, `klucz`, `format`, `rozmiar`, `nazwaPliku`, `rozszerzenie`, `czasownik`, `komunikat`, `CELE`, `MALY`.

### 4.9 `kolory-nazwy.js`: `window.KoloryNazwy`

Kto używa: `index.html`, `narzedzia.html`, `kolory.html`, `portfolio.html`, `kolekcja.html`, `moodboard.html`, `wyzwanie.html`, `gry.html`, `kalendarz.html` (przez `wyzwanie-dnia.js`). Działa też w Node.

- `lista`: 157 nazw `{nazwa, dop (dopełniacz), hex, rodzina, en, fr, lab}`.
- `najblizszy(hex, ile?)`: najbliższa nazwa (ΔE w OKLab) albo `ile` najbliższych; `null` przy złym HEX.
- `wKolorze(k) → 'w kolorze <dopełniacz>'`.
- `hexNaRgb` (0–1), `rgbNaHex`, `hexNaOklab`, `oklabNaHex`, `hexNaOklch → [L, C, H°]`, `oklchNaHex(L, C, H)` (poza sRGB zmniejsza C), `deltaE(p, q)`.

### 4.10 `wyzwanie-dnia.js`: `window.WyzwanieDnia`

Kto używa: `index.html`, `wyzwanie.html`, `kalendarz.html` (przez `kalendarz.js`). Przed nim musi stać `kolory-nazwy.js`, inaczej wychodzi inne zadanie (zapas 6 kolorów).

- `dzis(data?)`: deterministyczne z daty (`FNV-1a('pracownia-wyzwanie-' + RRRR-MM-DD)`, mulberry32). Ten sam dzień daje to samo zadanie na każdym urządzeniu, dopóki listy się nie zmienią. `{seed, zdania[4], tekst, czesci:{ubranie, tkanina, kolor, inspiracja, detal, ograniczenie, okazja}, dzienne:true, data}`.
- `generuj(seed)`, `losowe()` (`Math.random`), `klucz(data?)`.
- `historia() → []`, `oznaczZrobione(w)` (bez duplikatów po `seed+data`, ≤400 wpisów), `cofnijZrobione(w)`, `czyZrobione(w)`, `seria(data?)`.
- `wstaw(el, {href}) → wyzwanie|null`: karta na start (ma inline zaokrąglenie i cień, które `index.html` nadpisuje przez `!important`).
- `dane`: listy `UBRANIA`, `TKANINY`, `INSPIRACJE`, `DETALE`, `OGRANICZENIA`, `OKAZJE`. Zmiana list zmienia też zadania z przeszłych dni (historia trzyma tekst, więc jest bezpieczna).

### 4.11 `inspiracje-dnia.js`: moduł ES

Kto używa: `index.html` (`pokazInspiracjeDnia`), `inspiracje.html` (`wczytajInspiracje`, `wybierzNaDzien`).

- `wczytajInspiracje(adres?) → Promise<json>` (jedna obietnica na moduł, zerowana po błędzie), `ADRES_DANYCH`.
- `kluczDnia(data?)`, `wybierzNaDzien(obrazy, data?)`: sortowanie po `id`, `FNV-1a('inspiracje:' + data) % n`. Dodanie obrazów zmienia wybór.
- `inspiracjaDnia(data?, adres?)`, `pokazInspiracjeDnia(el, {adres, strona}) → Promise<obraz|null>`: karta z miniaturą z `inspiracje/min/`. Błędy tylko w `console.warn`.
- Pułapka: miniatury nie są w precache. Offline przed pierwszym obejrzeniem karta ma pusty obrazek.

### 4.12 `kalendarz.js`: `window.Kalendarz`

Kto używa: `kalendarz.html`, `index.html` (`najblizsze(el, 3)`, wołane ponownie przy zmianie rozmiaru). Musi stać po `wyzwanie-dnia.js`.

- `zbierz() → Promise<{wpisy, plan:{zrobione, nastepny, tytul}, wyzwanie:{seria, zrobioneDzis, tekst}}>`: własne wpisy (`uid: <id>@pracownia.kalendarz`) i terminy z Planu kolekcji.
- `kolekcjeZBazy()`: otwiera `pracownia-kolekcja` **bez wersji**, `onupgradeneeded` przerywa transakcję (żeby nie powstała pusta baza), limit 4 s. `zKolekcji(kolekcje)` zamienia je na wpisy tylko do odczytu.
- `stanPlanu()`, `stanWyzwania()`.
- `wystapienia(wpisy, od, do)` (rozwija serie cotygodniowe), `datyWpisu`, `poTerminie(wpisy)`, `jestZadaniem(w)`, `doEksportu(wpisy)`.
- `ics(wpisy, {teraz?, baza?}) → tekst` RFC 5545: CRLF, zawijanie do 75 oktetów, VTIMEZONE Europe/Warsaw, RRULE WEEKLY, VALARM, UID, SEQUENCE.
- `najblizsze(el, n=4, {href}) → Promise<lista>`: najpierw zaległe, potem 120 dni naprzód.
- `czytaj()`, `zapisz(wpisy) → bool`, `popraw(w)`, `nowyWpis(typ)`, `koniecSemestru(s)`, pomocnicze daty i odmiana (`klucz`, `dzis`, `dodajDni`, `roznica`, `dzienTyg`, `odmiana`, `opisDni`, `dataDluga`…), stałe `TYPY`, `WLASNE`, `ETAPY` (kopia z `kolekcja.html`), `KLUCZ`, `STREFA`.

### 4.13 `formy-fs.js`: moduł ES (FreeSewing)

Kto używa: `formy.html` (moduł), `uklad.js`, `formy-fs-demo.html`.

- `WERSJA_FREESEWING = '4.10.2'`, `WZORY` (10: `penelope`, `sandy`, `bella`, `waralee`, `breanna`, `sarah`, `titan`, `teagan`, `simone`, `sasha`; `domyslne` = własne wartości opcji, `zbedne` = pomiary, których FreeSewing żąda, choć nie zmieniają formy), `wzor(id)`, `POMIARY` (cm, zakresy), `STOPNIE`, `PRZYKLAD_EU38`, `PRZYKLADY` (`eu34`…`eu46`), `OPCJE`, `OPCJE_WZORU`.
- `opisPomiaru(k)`, `wymiaryZProfilu() → {k:cm}|null`, `brakujacePomiary(id, cm) → [klucz]`.
- `zaladuj(id) → Promise<{Design, i18n, about, theme}>`: `import()` z `vendor/freesewing/`, z pamięcią.
- `opcjeWzoru(id) → Promise<[{klucz, nazwa, opis, typ, min, max, domyslna, krok, jedn, wartosci?}]>`.
- `draft(id, wymiaryCm, opcje={}, zapasCm=1) → Promise<{id, nazwa, svg (1:1 w mm), pieces:[…], warnings, szerMm, wysMm, forma, pattern…}>`. Przelicza cm na mm, procenty z interfejsu dzieli przez 100, przycina wartości spoza zakresu z ostrzeżeniem. Rzuca `Error` z polem `.warnings`.
- `svgBlob(w)`, `svgPodgladu(w)`, `svgOryginalny(w)`.
- `pdfPelny(w) → Blob` (jedna strona wielkości formy), `pdfA4Wbudowany(w, o)` (synchronicznie, własny zapis PDF), `pdfA4(w, {margines, zakladka, pomijajPuste, silnik}) → Promise` (pdf-lib, a gdy się nie wczyta, silnik wbudowany), `pdfLib() → Promise<PDFLib>`. PDF ma `/PrintScaling /None` i `Producer` bez danych osobowych.
- `doKalkulatora(w) → [{n, w, l, q, f}]` (cm, tylko tkanina wierzchnia), `konturyCzesci(w, krok=4)` (dla Układu), `pobierz(blob, nazwa)` (zwykłe pobranie, bez Teczki), `PLIKI_OFFLINE`.
- `vendor/freesewing/`: `wspolne.mjs` to wspólny kawałek esbuild z jednoliterowymi eksportami (nie jest API), `core.mjs` i pięć plików wzorów eksportują `{<Klasa>, about, i18n}`. Siedem plików trzeba przebudowywać razem. Serwer musi podawać `.mjs` jako `text/javascript`.

### 4.14 `uklad.js`: moduł ES (Układ na tkaninie)

Kto używa: `uklad.html` i `formy.html` (dynamiczny `import('./uklad.js')` przy „Policz materiał”). `start()` rusza tylko na stronie z `#tkWzor`, więc moduł da się zaimportować z innej strony; czysta geometria działa w Node.

- Jednostki: mm, y w dół, nitka wzdłuż y. `RASTER = 5`.
- Geometria: `pole`, `bbox`, `bezPetli`, `uprosc(p, tol)`, `nachodza(A, B)`.
- `przygotujElement(…)`, `elementyZFormy(wynikDraft) → {elementy, pominiete}` (tylko `material === 'fabric'`), `prostokat({n, w, l, q, f}, i)` (cm).
- `sztuki(elementy, ust)`, `ksztalt`, `pas(ust)`, `ulozAuto(lista, ust) → {pozycje, dl, proby}` (12 kolejności × 2 kryteria), `swiat`, `sprawdz(lista, pozycje, ust) → {bledy, pary, dl, poleEl, wykorzystanie, cm, metry}`, `metry(dlMm, zapas)`.
- `ustawieniaUkladu()` (sprawdzony `pracownia-uklad`), `ustUkladu(st)`, `zuzycieFormy(wynikDraft) → {metry, cm, ust, poza, pominiete, prostokaty, wylaczone, kompletne}` (to samo co „Ułóż automatycznie”), `zapiszZuzycie({m, opis, belka, zrodlo})`.
- `kalkulatorForm(…)`, `stanForm()`, `wymiaryForm(s)`: **kopie** logiki z `formy.html` (zmiana kształtu `pracownia-formy-fs` w Formach musi pójść też tutaj).

### 4.15 `przeliczniki-dane.js`: `window.Przeliczniki` (w Node `module.exports`)

Kto używa: `przeliczniki.html`. Czyste funkcje, bez DOM.

- `liczba(tekst)` (rozumie `1 5/8`, `½`, przecinek, znaki cala), `pl(x, miejsca=2)`, `ulamek(cale, mianownik=16)`.
- Przeliczenia: `cmNaCale`, `caleNaCm`, `gsmNaOz`, `ozNaGsm`, `mNaJd`, `jdNaM`, `linieNaMm`, `mmNaLinie`, `usDlaNm`, `nmDlaUs`, `NICI.*`.
- Tabele: `rozmiar(system, wartosc)`, `rozmiarDlaWymiaru(miara, cm, tabela)`, `butDlaStopy(cm)`, `przeliczSzerokosc`, `kolumnaSzer`, `przeliczTabela`, `dziurka(sr, gr, wypukly)`, `dobierzZamek(cm, rodzaj)`.
- Dane: `ROZMIARY`, `BUTY`, `TABELA_SZER`, `IGLY`, `GUZIKI`, `ZAMKI_CALE`, `ZRODLA` i inne stałe.

### 4.16 `narzedzia-*.js`: `window.NZ` (goście u stron-gospodarzy)

Od Zamknięcia `narzedzia.html` nie ładuje modułów: to strona przekierowująca (2.4). Każdy moduł działa jako gość jednej zakładki gospodarza: `narzedzia-wzor.js` we Wzorach (`#wlasny`), `narzedzia-paleta.js` w Kolorach (`#ze-zdjecia`), `narzedzia-kalk.js` w Przelicznikach (`#plotno`), `narzedzia-rozm.js` w Wymiarach (`#tabela`), `narzedzia-kol.js` w Planie kolekcji (`#lineup-rysunki`). Klucze `nzp.*` zostały bez zmian i bez migracji.


- `narzedzia-wspolne.js` daje `NZ`. Każda zakładka to osobny plik, który wpina się w `NZ.PLIKI[id]`:

| Plik | Zakładka | Haczyk testowy |
|---|---|---|
| `narzedzia-wzor.js` | `wzor`, Podgląd wzoru | brak |
| `narzedzia-paleta.js` | `paleta`, Paleta ze zdjęcia | `NZ.paleta` |
| `narzedzia-kalk.js` | `kalk`, Kalkulator płótna | `NZ.kalk` |
| `narzedzia-rozm.js` | `rozm`, Tabela rozmiarów | `NZ.rozm` |
| `narzedzia-kol.js` | `kol`, Zestawienie kolekcji | `NZ.kol` |

- API `NZ`:
  - `store.get(k, dom)` / `store.set(k, v)`: JSON pod `'nzp.' + k`.
  - `saveFile(blob, nazwa, komunikat)`: `Aplikacje.wyslijPlik` (Teczka i punkty strony, na której działa moduł), toast z `Aplikacje.komunikat(wynik, co)`, gdzie `co` to `komunikat` bez początkowego „Pobrano”; po anulowaniu cisza. Blob musi być gotowy przed dotknięciem. Do Teczki idą `narzedzie` i `wznow` z `start({…})`, gdy strona je poda.
  - `start()` bez opcji (pięć zakładek, hash, `nzp.tab`) zostaje w kodzie, ale nikt go już nie woła. `start({tylko: 'wzor'|'paleta'|'kalk'|'rozm'|'kol', narzedzie?, wznow?})`: gość jednej zakładki u gospodarza (PLAN rozbioru Narzędzi): bez paska zakładek, bez zapisu `nzp.tab`, bez pisania do `location.hash`; strefa pliku, suwaki i wybór pliku tylko w sekcji `#<tylko>`; wklejony obraz trafia do gościa tylko wtedy, gdy jego sekcja jest widoczna (inaczej zdarzenie zostaje dla gospodarza). `aktywna()` zwraca wtedy `tylko`. `pokazany()`: gospodarz woła po pokazaniu zakładki z gościem (zdarzenie `nz-zakladka`, odświeża podgląd).
  - `MOTYWY` (tła plansz palety i kolekcji) mają kolory „Arkusza”: tekst `#141414`, drugi `#5B5B5B`, akcent `#D6006E`; „Aksamit” to ciemne tokeny (`#15161B`, `#F4F4F4`).
  - `saveBlob`, `copy(tekst, komunikat)`, `printWith(html, pageCss, gotowe)` (druk przez `window.print()`).
  - `toast`, `esc`, `loadImg`, `slug`, `liczba`, `seg`, `segUstaw`, `wypelnij`, `MOTYWY`, `motyw`, `motywySeg`, `fonty()` (Bodoni Moda i Jost), `fitLine`, `SZERYF`, `BEZSZERYF`, `pokaz(t)` (zakładka, zdarzenie `nz-zakladka`), `aktywna()`, `start()`, `napisStrefy`.
- Color Thief (`vendor/color-thief-3.5.0`): `ColorThief.getPaletteSync(imageData, {colorCount, quality, colorSpace:'oklch'})` i `getSwatchesSync`, zawsze za sprawdzeniem; bez biblioteki działa własny k-means.

### 4.16a `ostatnie.js`: `window.Ostatnie` (tylko ekran startowy, tylko odczyt)

- `lista(n = 3) → Promise<[{nazwa, narzedzie, stan, kiedy, href, miniatura: Blob|dataURL|null, klucz}]>`: „Wróć do pracy”. Źródła: kolekcje (`pracownia-kolekcja`, `href` `kolekcja.html#otworz=<id>`, miniatura pierwszego szkicu), tablice (`pracownia-moodboard`, `miniatura` z rekordu), portfolia (`pracownia-portfolio`), wyceny (`pracownia-wycena.modele`), zapisane rysunki (`rysunek-techniczny-v1.projekty`, `href` z `#o=`), Metki (`pracownia-marka` z `zmiana`: nazwa marki, „Metki, <rodzaj>”, `href` `marka.html`, bez linku `#m=` z Teczki), a dla narzędzi bez własnych obiektów pierwsze wpisy Teczki (`wznow` albo strona; dawne Narzędzia → `narzedzia.html`). Malejąco po czasie, jeden wiersz na narzędzie.
- `liczniki() → Promise<{kolekcja, moodboard, portfolio, wycena, wymiary, kolory, uklad, slownik, marka}>`: wartości w wierszach spisu; pole `null`, gdy nie ma danych (wiersz zostaje przy rysunku). Wymiary tylko, gdy profil ma biust, talię i biodra.
- `pierwszyRaz() → Promise<boolean>`: brak obiektów, pusta Teczka i zero punktów.
- Bazy otwierane „jeśli istnieją”: bez wersji, `upgradeneeded` przerywane (wzór z `kalendarz.js`), każdy odczyt w `try/catch`, błąd jednego źródła nie blokuje reszty. Nic nie zapisuje. Gdy powstaną `kolekcja-dane.js` / `palety.js` (odłożone scalenie), przejść na nie.

### 4.16b `szukaj-zasoby.js`: moduł ES (szukanie zasobów na starcie, tylko odczyt)

Kto używa: `index.html`, przez `import('./szukaj-zasoby.js')` przy pierwszym `focus` pola szukania (przed tym nic z indeksu się nie ładuje). Importuje `wczytajInspiracje` z `inspiracje-dnia.js`. Nic nie zapisuje. Źródła i adresy: przepływ 23.

- `wczytaj(fn?) → Promise<void>`: raz na stronę, każde źródło osobno (limit 8 s; źródło, które nie przyszło, odpada z samym `console.warn`, reszta działa); `fn()` po każdym wczytanym albo straconym źródle. `gotowe() → bool`, `ile() → {pakiet, tkaniny, szwy, slownik, inspiracje, ilustracja}` (dziś 98, 65, 31, 179, 201, 10).
- `szukaj(tekst) → [{id, nazwa, ile, pozycje:[{nazwa, opis, href, mini}]}]`, tylko grupy z trafieniami, w kolejności `GRUPY` (Pakiet, Tkaniny, Szwy, Słownik mody, Inspiracje, Ilustracja modowa). `normalizuj` (małe litery, bez znaków diakrytycznych, ł → l) i podział na słowa; każde słowo zapytania musi być początkiem słowa pozycji, słowo od 5 liter traci końcową samogłoskę (`rdzen`: „tapeta” znajduje „tapety”). Najpierw trafienia w nazwie, potem reszta w kolejności danych. Pola jak w samych narzędziach: Tkaniny pl, en, fr, skład, splot, zastosowania; Szwy pl, en, fr, „kiedy”, tkaniny; Słownik pl, en, fr; Inspiracje te same co `_szukaj` w galerii; Pakiet nazwa, opis, grupa, rozszerzenie; Ilustracja tytuł, opis i tytuły kroków.
- `pokaz(el, tekst, {limit = LIMIT (3)}) → liczba trafień`: rysuje w `el` `section.zasoby-grupa[data-grupa]` (nazwa na marginesie) z wierszami `a.zasob` i `.btn.cichy.mala` „Pokaż wszystkie N” (grupa najwyżej o jedną dłuższa niż limit idzie w całości; po dotknięciu fokus na pierwszym odkrytym wierszu, rozwinięcie trzyma się do wyczyszczenia pola). Pusty tekst czyści `el`. Wiersze są pamiętane, więc miniatura nie wczytuje się przy każdej literze.
- Miniatura tylko z prawdziwego obrazu: obraz Inspiracji z `inspiracje/min/` (proporcje z `mw`/`mh`), próbka tkaniny z teksturą z `tekstury/` w kolorze tkaniny (ta sama mieszanka co w Tkaninach), render modelu 3D z pola `podglad` i sam plik obrazu do 4 MB z Pakietu (tapety), wszystkie z `?v=<wersja>` jak w `pakiet.js`. Bez sieci obraz, którego nie ma w pamięci, znika (`error`) i wynik zostaje tekstem. Reszta to sam tekst.
- `hasla(kod) → [[pl, en, fr, kategoria]]`: wiersze tablicy `S` z kodu `slownik.html` (CSP startu nie pozwala go wykonać); zapis tablicy jest kruchy (rozdział 8).
- Na starcie (`index-skrypt.html` generatora): „Nic nie pasuje” dopiero, gdy nic nie znalazły ani narzędzia, ani zasoby, a wszystkie źródła odpowiedziały. Enter albo strzałka w dół w polu: fokus na pierwszym wyniku, strzałki chodzą po wynikach (narzędzia, potem zasoby), Escape na wyniku wraca do pola, Escape w polu czyści szukanie. Po `pageshow` z tekstem w polu szukanie liczy się od nowa.

### 4.17 Moduły jednej strony

- **`rysunek-techniczny-czesci.js`: `window.RysunekCzesci`** (tylko `rysunek-techniczny.html`): `OPCJE`, `WARSTWY`, `domyslne(baza)`, `popraw(o)` (odrzuca wartości spoza list i kieszenie lub detale, których `dostepne` nie pokazuje dla tej bazy), `dostepne(o)`, `scena(opcje, {widok, warstwy}) → {widoki, pomiary, W:2480, H:3508…}` (element widoku `{g, s, d, tk?}`: `tk` = część z tkaniny zasadniczej, którą wypełnia wzór; każdy widok ma też `ob`: objaśnienia detali `{t, kotwy, waga}` i `pom`: odcinki punktów pomiaru `{lit, n, a, b}`; objaśnienia powstają tam, gdzie część jest rysowana, więc karta opisuje tylko to, co rysunek ma; liczby tylko z ustawień użytkowniczki: liczba guzików lub nap z pola Liczba i długość zamka na całą długość przodu, nigdy ze stałych rysunku; zapięcie ma kotwicę na każdym guziku albo pięć wzdłuż zamka lub rozporka, bez tych pod paskiem w talii), `svg(scena, {tytul, wzor:{id, defs}})` (warstwy Inkscape; `wzor`: `<pattern>` w `<defs>`, części `tk` z `fill="url(#id)"`), `rysujNaPlotnie(ctx, scena, {mnoznik} | {kreska, przerwa}, {wzor:{plotno, u, obr}})` (`kreska`: stała grubość linii niezależna od skali, dla karty; `wzor`: raster raportu, `u` jednostek widoku na piksel, obcięcie do części `tk`), `opis(o)`, `materialy(o)`, `pomiary(o)` (nazwy punktów pomiaru w kolejności liter A, B, C…), `STYL` (pod częściami leży gruby `obrys` wszystkich konturów, więc najgrubsza jest tylko zewnętrzna linia ubrania), `grubosc`, `OS`, `CM_NA_PX`.
- **`ilustracja-rysunki.js`: `window.IlustracjaRysunki`** (tylko `ilustracja.html`): `LEKCJE` (10 lekcji z krokami), `ATLAS` (7 typów fałd), `svg(L, i, tryb?)`, `svgAtlas(a)`, `arkusz(ctx, n, {skala, przezroczyste})`, `arkuszPNG(n, przezroczyste) → Promise<Blob>` (A4 2480 × 3508, ładuje Sofia Sans przed rysowaniem), `nazwaArkusza(n, przezr)`, `A4`. **Plik jest generowany** przez skrypt spoza repozytorium (nagłówek w linii 2): ręczna poprawka zniknie przy przebudowie, a `pakiet/ilustracja/arkusze-ilustracji.zip` nie aktualizuje się sam.
- **`metki-kroje.js`: `window.MetkiKroje`** (tylko `marka.html`, plik generowany przez `dev/zbuduj_kroje_metek.py` z `fonty/`; bez `--pisz` skrypt sprawdza, czy plik jest aktualny): 8 krojów (Bodoni Moda w trzech odmianach, Jost w dwóch, Sofia Sans, gruba i bardzo wąska) jako `{upm:1000, asc, desc, cap, xh, g:{znak:[szerokość, ścieżka względna]}, k:{para:kerning}, a:{znak łączący:[ścieżka, xMin, xMax, góra, dół]}, nazwa}`. Litery spoza zestawu (é, ñ, č…) silnik składa z litery bazowej i akcentu `a`; znaki nie do złożenia zgłasza `brakujace()`.
- **`metki-dane.js`: `window.MetkiDane`** (tylko Metki): `TYPY` (8), `WYMIARY` (presety drukarni w mm), `ZLOZENIA` i `ZAKLADKA` (7 mm), `MATERIALY`, `KOLORY_SKORY`, `SZEREGI` rozmiarów, `WLOKNA` (nazwy z zał. I rozp. UE 1007/2011 po polsku, angielsku i niemiecku), `CZESCI`, `ZWIERZECE` (zdanie z art. 12), `KRAJE`, `SYMBOLE` (grupy konserwacji ISO 3758 w kolejności GINETEX, opis każdego symbolu PL/EN/DE), `GOTOWCE`, `HANDMADE`.
- **`metki-silnik.js`: `window.Metki`** (tylko Metki): jeden model sceny w mm `{x0, y0, x1, y1, el:[{t:'p', d, fill, stroke, sw, dash}|{t:'img'}|{t:'fakt'}], pomoc, uwagi, wymiar, opis, ciecie, spad}` dla płótna, SVG i PDF; tekst zawsze jako kontury liter z `metki-kroje.js`, więc PDF nie potrzebuje kodowania Helvetiki (rozdział 7), a SVG otwiera się w Affinity bez fontów.
  - `scena(M, typ, widok:'wszyta'|'druk', {strona, rozmiar, numer})`, `obok(sceny, odstęp)`, `makieta(M, typ, kolorUbrania)` (kołnierz, szew boczny, pasek dżinsów), `arkusz(M, A, {strona}|{rysuj:false}) → [strony A4]` (upakowanie „skyline” od najwyższych elementów, znaczniki cięcia, nagłówek z kreską 50 mm; `.uwagi`, `.puste`, `elementy` na stronie; jednakowe sztuki dzielą jedną scenę, szukanie miejsca zaczyna się od strony, na której stanął poprzedni element tego wymiaru; z `strona` rysowana jest tylko ta strona, z `rysuj:false` żadna, układ zawsze ten sam), `stronaDrukarni(M, scena, opis)`.
  - `naPlotnie(ctx, scena, {px, faktura, pomoc, obrys, logo, dx, dy, jakPdf})`, `svg(scena, {logo, tytul})` (grupy `Metka` i `Linie_pomocnicze`, wymiary w mm; do atrybutów idą tylko kolory `#rrggbb`, `none`, `currentColor` i liczby, reszta jest escapowana), `pdfRysuj(PDFLib, strona, scena, {obraz(kolor)})` (`drawSvgPath`; prostokątne obrysy zastępują znaczniki w rogach poza spadem, kształty i otwory mają jedną cienką linię w kolorze odcinającym się od tła, zgięcie hangtagu składanego to kreski nad i pod spadem), `plotnoNaPng(canvas, dpi)` (synchronicznie, chunk `pHYs`, bez chunków tekstowych).
  - Tekst i znaki: `szer`, `sciezka`, `napis`, `zawin`, `capDoEm`, `kroje()`, `brakujace(tekst, krój)`, `symbol`/`symbolSvg(kod)` (własne rysunki symboli konserwacji), `ean(tekst) → {kod}|{blad}`, `kodKreskowy(kod, x, y, moduł, wysokość, kolor)` (EAN-13 wg GS1: cicha strefa 11 i 7 modułów, pierwsza cyfra przed kodem, każda następna pod swoim znakiem, strażniki tylko w przerwach), `skladTekst`, `sumaSkladu`, `opisPrania(t, język)`.
- **`stemple.js`: `window.Stemple`** (Rysunek techniczny, menu „Wyślij stemple do Plików”; Diagnostyka, próba „Stemple do Procreate”; `swatches.js`, `pedzel.js`, `stemple-szablon.js` i `stemple.js` dociągane przy pierwszym dotknięciu): `.brushset` „Stemple Pracowni” z 10 pędzlami-stemplami (guzik 4 i 2 dziurki, napa, nit, oczko, suwak zamka, kieszeń nakładana, patka z guzikiem, kieszeń wpuszczana, szlufka). Kształt 512 × 512 szary (biel na czerni) rysowany w grubościach `STYL` Rysunku technicznego (krawędź 4, detal 3, stębnówka 8/6 → ×4). `archiwum(nazwa)`: Brush.archive pędzla „Guziki” z zestawu Ściegi Pracowni (`stemple-szablon.js`, sprawdzony na iPadzie) ze zmienionymi tylko `name`, `plotSpacing` 1, `stamp` true, `shapeRotation` 0 i `paintSize` 0,6 (nowe obiekty, bo plist zlewa równe wartości). ZIP STORE jak Ściegi: `UUID/Brush.archive`, `UUID/Shape.png`, `UUID/QuickLook/Thumbnail.png` (654 × 200, szary z alfą), `brushset.plist` (XML). `pedzel.js` wystawia do tego `Pedzel.png`. Na iPadzie do sprawdzenia: czy `stamp` i odstęp 1 dają jeden stempel na dotknięcie.
- **4.18 `procreate.js`: `window.Procreate`** (czytanie `.procreate`, bez zapisu). Strony: `moodboard.html` (`importuj`), `portfolio.html` (`dodajPliki`), `kolekcja.html` (`ustawSzkic` i strefa rysunków przez `narzedzia-kol.js`; `narzedzia-wspolne.js` przepuszcza `.procreate` w `obrazy()`), `diagnostyka.html` (próba „Plik Procreate w Pracowni”: dociąga `procreate.js`, woła `obraz(plik, {maks: 1200})` i `czytaj`, zapisuje do raportu źródło, rozmiar z `Document.archive`, ułożenie i różnicę z miniaturą). Pola wyboru mają `accept="image/*,.procreate"`. `zamien(pliki, {uwaga})` zamienia każdy `.procreate` na PNG (nazwa ta sama, rozszerzenie `.png`), resztę zostawia; bez pliku `.procreate` nic nie wczytuje, z nim dociąga `swatches.js` i `pedzel.js`. Format wg otwartych czytników Silica/Silicate i Prospect (MIT): `Document.archive` (NSKeyedArchiver: `size` „{w, h}”, `tileSize`, `composite.UUID`, `unwrappedLayers`, `orientation`), kafle `UUID/kol~wiersz.chunk` (LZO1X, własny dekoder `Procreate.lzo`) albo `.lz4` (ramka Apple bv41/bv4-/bv4$, `Procreate.lz4Apple`), RGBA z alfą przemnożoną, kafle krawędziowe przycięte. Kierunku wierszy i obrotu nie da się potwierdzić bez pliku z iPada, więc złożona warstwa spłaszczona jest porównywana z `QuickLook/Thumbnail.png` w 8 ułożeniach (próg: średnia różnica jasności 16 na 255) i wygrywa najlepsze; gdy nic nie pasuje, kafli brak albo dekoder zawiedzie, wynikiem jest sama miniatura, a `uwaga` mówi, że to podgląd i jak wysłać pełny PNG z Procreate. Wynik do 4096 px na boku i 8 Mpx. Na iPadzie do sprawdzenia: prawdziwy plik z Procreate (wybór ułożenia, kolory P3), czy Pliki pozwalają wybrać `.procreate` przy tym `accept`.
- **`projektor-silnik.js`: moduł ES** (tylko `projektor.html`; bez DOM, działa w Node). Jednostki: mm maty i strony, y w dół; ekran w px CSS.
  - Homografia: `homografia(zr[4], do[4]) → H` (3 × 3 wierszami), `zastosuj`, `waga` (w < 0: za horyzontem), `odwroc`, `mnoz`, `macierz3d(H)` (CSS `matrix3d` przy `transform-origin: 0 0`), `skalaW(H, p)` (px na mm), `wypukly(rogi)`.
  - Wielokąty: `bbox`, `pole`, `wSrodku`, `uprosc` (Douglas–Peucker), `odbij(p, a, b)`, `strona`, `rozciagnij(a, b, poly, zapas)`, `bezKrawedzi(poly, a, b)` (obrys bez krawędzi złożenia).
  - Analiza strony PDF: `maskaLinii(rgba, w, h, f, prog=200)` (najciemniejszy kanał < 200: czerń i nasycone kolory, bez jasnych szarości), `bezRamki`, `pogrub` (sumy prefiksowe), `zewnatrz` (tło osiągalne od krawędzi), `obszary`, `obrys` (sąsiedzi Moore’a), `analizuj(lin, W, H, ra) → {lin, etykiety, W, H, ra, czesci:[{nr, kontur mm, pole, bbox}]}` (domknięcie przerw do 1,2 mm, części od 15 cm², od góry do dołu i od lewej), `czescPod(an, p)`, `przyciagnijZgiecie(a, b, maska)` (±6 mm, ±3°, potem dokładniej co 0,05° z premią za kąt 0°/90° i środek grubości linii; trafienie < 0,55 zostawia linię palca), `atrament(rgba, kolor, zPdf)` (ciemność → krycie, nasycone kolory rozmiarów zostają).
- **`skan.js`: `window.Skan` i Web Worker** (tylko `skan.html`, także jako `new Worker('skan.js')`):
  - `wykryj({w, h, data}) → {rogi:[4 × [x,y]], pewnosc:0–1, metoda}`. Strona prosi o ręczne rogi przy `pewnosc < 0.35`.
  - `homografia(zr, do)`, `prostuj(zrodlo, rogi, W, H) → RGBA`.
  - `czysc(rgba, W, H, {tryb:'olowek'|'kreska', sila, grubosc, drobinki, kolor, skala}) → RGBA` (papier przezroczysty).
  - `rozmiar(mmW, mmH, dpi=300) → {W, H, dpi, ograniczone}`: przycina do `LIMIT_PX = 16 700 000`.
  - `obsluz(typ, dane)`: polecenia `'zrodlo'`, `'wykryj'`, `'podglad'`, `'pelny'`. Protokół workera: `{id, typ, dane}` → `{id, ok, wynik|blad}`, bufory jako transfer. Gdy worker nie wstanie, to samo liczy się w głównym wątku.

### 4.19 `wzory-rysuj.js`: `window.WZORY` i `window.WzoryRysuj` (raport wzoru dla Wzorów, Rysunku technicznego i Moodboardu)

Kto używa: `generator-wzorow.html`, `rysunek-techniczny.html`, `moodboard.html` (zwykły `<script src>`, bez zależności); `narzedzia-wzor.js` przez `WzoryRysuj.jednostka`. Kod biblioteki przeniesiony 1:1 z `generator-wzorow.html`: Wzory rysują identycznie (dowód: `../pracownia-plany/wzory-dalej-dowody/test_piksele.py`, 16 wzorów, 209 wariantów, SVG i piksele main kontra gałąź).

- `WZORY`: `T` (240), `P` (16 wzorów: `nazwa`, `kolory`, `liczba`, `param`, `okres`, `rysuj`, opcjonalnie `obrot`, `wymiar`, `ostre`), `svg(k, kolory, size, par) → string`, `parametry(k)`, `pelne(k, p)`, `poprawna(pd, v)`, `wymiar(k, p) → [w, h]` (T × T albo 2T × T przy raporcie z przesunięciem), `okres`, `sett`, `SETTY`, `TAB`.
- `WzoryRysuj.poprawny(w) → {k, kol, par} | null`: wzór z zewnątrz (adres, inne narzędzie, kopia): nieznany wzór = `null`, zły kolor albo parametr = domyślny. `nazwa(w)`, `klucz(w)` (JSON do porównań), `wymiar(w)`, `svg(w, size)`, `svgUrl(w, size)`, `tlo(w, size) → {img, size}` (miniatura 2 × 2 raporty jak we Wzorach).
- `adres(w, strona = 'generator-wzorow.html')`, `parametryAdresu(w)`, `zHasha(hash) → wzór | null`: adres `#k=…&c=…&p=…` (ten sam co „Kopiuj link do wzoru”).
- `kafel(w, px) → Promise<canvas | null>`: raster jednego raportu, `px` na bok T (4–2048). `ladujObraz(src)`.
- `wzorzecSvg(w, id, transform) → '<pattern …>'`: wektorowy raport do `<defs>` innego SVG; id wewnątrz raportu dostają przedrostek `id-`.
- `jednostka(img, {mode, mirror, angle}, maxBok) → canvas` z polem `tw` (szerokość jednego kafelka w px; do niej odnosi się „Kafelek na tkaninie … cm”): ten sam kod co pędzel własnego kafelka.
- `zrodla() → {biezacy, ulubione, wlasny}`: co jest we Wzorach (tylko odczyt `wzory-v2`, `nzp.wzKafel`, `nzp.wz`); bez zapisu bieżącym jest pierwszy wzór biblioteki, jak we Wzorach. `wlasny`: `{du, klucz, nazwa, mode, mirror, bg, cm, angle}` albo `null` (kafelek nie zapamiętany, np. większy niż 1 MB po zmniejszeniu).
- `poprawnyKafel(k)`, `bajty(du) → {buf, typ} | null` (data URL przez `atob`, bo `fetch` na `data:` blokuje CSP), `kluczObrazu(du)` (FNV-1a i długość), `CM` (10).

### 4.20 `tablica-dodaj.js`: `window.TablicaDodaj` („Dodaj do tablicy” z innego narzędzia do Moodboardu)

Kto używa: `inspiracje.html` (obraz, przepływ 22), `generator-wzorow.html` (wzór i własny kafelek, przepływ 24); zwykły `<script src>` przed kodem strony, bez zależności. Wygląd listy: `pracownia.css`, 8h.

- `przycisk(o) → {odswiez(opoznienie?)}`: całe „Dodaj do tablicy” na `details.menu`. `o`: `menu`, `summary`, `lista` (`.menu-lista.tablice-lista`), `linia` (`p` na „Jest na tablicy …” z „Otwórz tablicę”), `co` (`'obraz'` albo `'wzór'`, do „Ten … już jest na tablicy …” i „Ten … już tu jest”), `toast`, `bledy` (kody strony plus `miejsce`, `zapis`; `baza`, `wersja`, `zniknela` są wspólne), `biezacy()` (element na ekranie albo `null`), `brak()` (dotknięcie bez elementu), `jest(t, z)`, `dane(z) → Promise<{obraz, element(idObrazu, szablon)}>`, opcjonalnie `przygotuj(z)` (rusza razem z odczytem tablic, np. pobranie obrazu), `aktualny(z)` (wynik czekania dla elementu, którego już nie ma na ekranie, przepada), `otwarto()` (miejsce listy, przewinięcie), `fokus` (opcje `focus()` pierwszej wolnej tablicy). Żadnej tablicy: zakłada „Moodboard 1” w formacie z `pracownia-moodboard-ust`; jedna: zapis bez pytania; kilka: lista (tablica z tym elementem wyłączona, „Nowa tablica” na końcu). Na czas pracy `aria-busy` na `summary` i drugie dotknięcie nic nie robi. Po zapisie toast „Dodano do tablicy „…””, `powiadom`, `navigator.storage.persist()` i nowa linia. `odswiez()` od razu, `odswiez(ms)` z opóźnieniem (ostatnie wywołanie wygrywa); przełącza też `.bez-wyboru` (menu bez strzałki przy jednej tablicy albo żadnej).
- Niżej to samo w kawałkach: `lista() → Promise<tablice[]>` (od ostatnio zmienionej; otwarcie bez wersji, brak bazy = `[]`, nic nie zakłada), `zapisz(cel, {jest(t), element(idObrazu, szablon), obraz}) → Promise<{tablica, juz, element}>` (jedna transakcja na `tablice` i `obrazy`, wersja 1; `cel` null = nowa tablica; `obraz` `{buf, typ, w, h}` dostaje `id` i `kiedy`; błędy z `.kod`: `baza`, `wersja`, `miejsce`, `zniknela`, `zapis`), `powiadom(w)` (kanał `pracownia-moodboard`), `rysujListe(box, tablice, jest(t), juzTu)`, `linia(p, tablice)`.
- Pomocnicze: `BAZA`, `SZABLONY` i `szablon(s) → [nazwa, proporcja]` (jak w Moodboardzie), `formatNowej()`, `noweId()`, `nazwa(t) → '„…”'`, `odm(n, 'element', 'elementy', 'elementów')`, `blad(kod)` (błąd z `.kod` dla `bledy`).

---

## 5. Strony

Szablon nagłówka (manifest, apple-touch-icon, dwa `theme-color`, `pracownia.css`, rejestracja `sw.js`, `a.wroc`) mają wszystkie strony narzędzi (sprawdzone). Kolumna „Teczka / Postępy” mówi, co dzieje się z plikami:

- **T+P**: przez `Aplikacje.wyslijPlik`, czyli Teczka i punkty;
- **T**: Teczka bez punktów;
- **brak**: nic;
- **licznik**: punkty z własnego klucza (4.2).

Wszystkie strony narzędzi mają pasek `header.pasek` z `h1` równym nazwie wiersza startu, notkę `p.wstep[data-wstep]`, eksport w `.pasek-akcje` (jeden przycisk i `details.menu` „Więcej formatów”) i `arkusz.js` (4.1a). Podrozdziały niżej trzymają dawny podział; grupy na starcie są w 5.1 i w `DESIGN.md`.

### 5.1 Ekran startowy

**`index.html`: Pracownia** (Start v3; zasady wyglądu i pierwszego ekranu: `DESIGN.md`, „Ekran startowy”; wiersze składa `../pracownia-plany/uklad-dowody/B8/buduj_index.py`).

- Lewa kolumna (pionowo pas u góry): znak, wyzwanie dnia (`WyzwanieDnia.wstaw`), plan na 30 dni (`pracownia-plan30`), postępy (`Postepy.wstaw`), zdanie o kopii (`Kopia.przypomnienie`, potem `Kopia.przypomnienieMiejsca` nadpisuje je, gdy kończy się miejsce) i o nowościach (`Nowosci.wstaw`, przy pierwszym uruchomieniu milczy), najbliższe terminy (`Kalendarz.najblizsze(el, 3)`, pionowo 2), inspiracja dnia (`inspiracje-dnia.js`), „Otwórz w” (`data-aplikacje`), link do instalacji, rysunek wykroju. Pionowo inspiracja i zdanie o instalacji są przenoszone pod spis (`#pod-spisem`).
- Spis: szukanie (`input#szukaj`, `data-szukaj` na wierszach, osiem wierszy `[data-tylko-szukanie]` z adresami gospodarzy; pod nimi zasoby w `#zasoby` z `szukaj-zasoby.js`, przepływ 23), „Wróć do pracy” (`Ostatnie.lista(3)`, bez danych zaproszenie „Zacznij od sylwetki.”), „Przypięte” (do 4, `pracownia-start`, tryb „Ułóż spis”), 28 wierszy w pięciu grupach (`.grupa-spisu`; Projektor w „Krój i szyj” po Druku wykroju na A4, rysunek bez wartości), stopka „Nowości”, „Coś nie działa”, „Ręka z rysikiem” (`.seg` „Prawa” / „Lewa”, `Reka.ustaw`) i „Kolor Pracowni” (`.seg` „Róż” / „Tiffany”, `Kolor.ustaw`, 4.1b). Wiersze składa `../pracownia-plany/uklad-dowody/B8/buduj_index.py`.
- Wartości w wierszach (`[data-probka]`): `Ostatnie.liczniki()` (Plan kolekcji, Moodboard, Portfolio, Wycena, Wymiary, Kolory, Układ, Słownik, Metki), `Aplikacje.teczka.liczba()`, `Pakiet.podsumowanie()` (z manifestu przez `Pakiet.manifest()`), `Kopia.ostatnia()`, `Kalendarz.najblizsze`, `pracownia-plan30`, `pracownia-ilustracja-v1`, `Postepy.stan().punkty` (Gry). Bez danych zostaje rysunek z HTML.
- Skrypty: w `<head>` `kolor.js`; na końcu `aplikacje.js`, `postepy.js`, `pakiet.js`, `kopia.js`, `kolory-nazwy.js`, `wyzwanie-dnia.js`, `kalendarz.js` (po wyzwaniu), `nowosci.js`, `ostatnie.js`, `arkusz.js`, moduł `inspiracje-dnia.js`, potem jeden skrypt strony i rejestracja SW. `szukaj-zasoby.js` dociąga dopiero pierwsze użycie pola szukania (`import()`, 4.16b).
- Powrót: `pagehide` zapisuje `scrollY` w `sessionStorage['pracownia-start-przewin']`, start przywraca ją po wejściu z innej strony Pracowni; `pageshow` z `persisted` liczy wszystko od nowa.
- Dotykać może tylko integrator (`CLAUDE.md`).

### 5.2 Rysuj i krój

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `generator-sylwetki.html`: Sylwetka | croquis 8–10 głów (przód, tył, bok; 1, 3, 5 sylwetek albo 3 widoki) na A4 300 dpi; w panelu „Widok i linia” zamknięta grupa „Gotowe pozy z Pakietu”: kafle z miniaturą prawdziwego PSD (`Pakiet.wstaw`, `uklad:'kafle'`), dobrane do widoku (przód 9, tył 7, bok 6, trzy widoki 4; na końcu model 3D), pobierają się dopiero po otwarciu grupy | inline `window.Croquis`, `pomiary-store.js`, `aplikacje.js`, `pakiet.js`, `psd.js`, `arkusz.js` | `generator-sylwetki-v1`, `-ulubione-v1`, `-wymiary-v1`; czyta `pracownia-pomiary` | „Wyślij PNG” w pasku, w menu SVG i „Wyślij PSD do Procreate”: wszystko T+P; pliki z Pakietu: T bez punktów | `sylwetka-…png/svg/psd`; PSD: Papier, Siatka, Sylwetka, Ubranie (pusta) |
| `generator-wzorow.html`: Wzory | 16 bezszwowych raportów albo własny kafelek (gość `narzedzia-wzor.js`, `#wlasny`), płachta 4096, pędzel `.brush` (`pedzel.js`, także z własnego kafelka przez `NZ.wzor`); przy wzorze „Dodaj do tablicy” (Moodboard) i „Użyj w Rysunku technicznym” (przepływ 24) | `wzory-rysuj.js` (`window.WZORY`), `tablica-dodaj.js`, aplikacja inline, `aplikacje.js`, `swatches.js`, `kolory-nazwy.js`, `wklej.js`, `narzedzia-wspolne.js`, `narzedzia-wzor.js`, `arkusz.js` | `wzory-v2` (migracja z `wzory`), `nzp.wz`, `nzp.wzKafel`; adres `#k=`, `#wlasny`; pisze do bazy `pracownia-moodboard` („Dodaj do tablicy”) | „Wyślij PNG 2048” w pasku, w menu SVG, płachta, paleta do Procreate, ziarno, „Kopiuj link do wzoru”: wszystko T+P z `wznow` (dawna własna kopia JSON zniknęła, kopię robi Kopia zapasowa) | `wzor-…png/svg`, `plachta-…-4096.png`, `ziarno-…-2048.png`, `paleta-<k>.swatches`, `raport-<slug>-<cm>cm.png` |
| `rysunek-techniczny.html`: Rysunek techniczny | flat przód i tył z części, karta techniczna A4 (PDF i PNG z jednego `ukladKarty` i jednego planu rysunku: `geometriaKarty` mierzy tekst szerszym z pism Helvetica i Jost, a `planRysunku` liczy plan raz na stan ubrania i ramkę, kawałkami po ok. 16 ms z oddawaniem sterowania; przód i tył w jednej skali, objaśnienia detali z liniami odniesienia rozkładane bez kolizji na masce zajętego miejsca (szukanie co 9 pt, potem co 3 pt tylko w oknie, z którego linia może wyjść tańsza: dolna granica to długość linii i jej pewna część po rysunku, więc wynik jest ten sam co przy pełnym przeszukaniu co 3 pt; mniejsza skala liczy się tylko, póki może wygrać), przy czym rysunek maleje najwyżej do 88% (nie mniej niż na dawnej karcie), a gdy objaśnienie się nie mieści, odpada najmniej ważne; zapięcie ma najwyższą wagę i kotwicę na każdym guziku albo kilka wzdłuż zamka, a kółka pomiaru omijają kotwice objaśnień i nie wychodzą poza ramkę; punkty pomiaru literami w kolorze akcentu, tabela Punkt, Opis, Tol. ±, XS–XL z pustymi komórkami; wymiarów ciała z `pomiary-store.js` nie wpisuje, bo to nie są wymiary ubrania); opcje w zwijanych `details.grupa` | `aplikacje.js`, `rysunek-techniczny-czesci.js`, `wzory-rysuj.js`, `arkusz.js`; pdf-lib wstrzykiwany po ok. 450 ms | `rysunek-techniczny-v1` (z `wypelnienie`), baza `pracownia-rysunek` (kafelki); czyta `wzory-v2`, `nzp.wz*`; adres `#o=`, `#k=`, `#wlasny` | „Wyślij PNG” w pasku, w menu SVG, karta PDF i karta PNG (`przyciskWysylki` z `zawczasu`): T+P z `wznow`; PNG robi się zawczasu po 450 ms bez zmian, karta PDF po 1 s bez zmian (nie w trakcie pisania) albo od razu po otwarciu menu „Więcej formatów”, a przycisk karty mówi wtedy „Przygotowuję kartę…” i jest zablokowany do gotowości. Wystawia `window.KreatorRysunku` | `rysunek-techniczny-<slug>.png/svg`, `karta-techniczna-<slug>.pdf/png`; SVG z warstwami Inkscape; PDF bez autora w metadanych; wzór tkaniny (grupa „Wzór tkaniny”) we wszystkich czterech: PNG i karta PNG rastrem, SVG jako `<pattern>`, karta PDF jako wzorzec kafelkowy (przepływ 24) |
| `formy.html`: Formy | 11 form w jednej liście (10 FreeSewing i Spódnica prosta) z wymiarów, PDF 1:1 na A4, SVG; „Policz materiał” i „Ułóż na tkaninie” pod podglądem (`.scena.pelna`) | `pomiary-store.js`, `aplikacje.js`, `arkusz.js`, skrypt klasyczny (spódnica, własny PDF), moduł z `formy-fs.js` | `pracownia-formy`, `pracownia-formy-fs`, pisze `pracownia-zuzycie`; adres `#wzory`/`#spodnica` (`#zuzycie` → `uklad.html#zuzycie`) | „Wyślij PDF na A4” w pasku, w menu PDF w jednym arkuszu, SVG, druk: przez `Aplikacje.wyslijPlik` (T+P), `wznow` `formy.html#spodnica` albo `formy.html` | `spodnica-prosta-1do1-A4.pdf`, `…-1do1.svg`, `<id>-A4.pdf`, `<id>-1do1.svg/pdf` |

Ze skryptu klasycznego w `formy.html` wyciekają globalne `$`, `fmt`, `odm`, `toast`, `wyslijPlik(blob, nazwa, co)`, `pobierz`, `zaznacz`, `schowajZuzycie`, `window.Formy`, `window.zapiszZuzycieDlaWyceny` i `window.__formyFS`; moduł na nich polega. `window.wstawElementy` usunięte. Uwaga: globalne `wyslijPlik` z `formy.html` ma inną sygnaturę niż `Aplikacje.wyslijPlik`.

### 5.3 Twoja praca

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `pakiet.html`: Pakiet na iPada | 98 plików (pędzle, palety, szablony, modele 3D, ściągi) do Procreate i Goodnotes, z wersjami; filtr po aplikacji, zestaw startowy jednym przyciskiem; miniatury z prawdziwych plików: próbki palet, obraz tapety, kreski pędzli z ich `QuickLook/Thumbnail.png` (do trzech, w kolejności `brushset.plist`, najbardziej płaski odcinek fali), postać z obrazu scalonego PSD (`podgladPsd`: kanał R z RLE, ramka ciemnych pikseli w pasie 20–85% szerokości i do 90% wysokości, najciemniejszy piksel z bloku). Grupy Pozy i Typy figury to szablony „Manekin 3D” (48 PSD i te same 48 jako SVG w `pakiet/pozy/manekin-3d-svg.zip` dla Affinity; warstwy Papier, Siatka, Kształt ciała (ukryta), Sylwetka, Linie krawieckie, grupa Ubranie: Kolor, Cienie, Szkic; część póz z paczki MakeHuman CC0, chód z nagrania CMU Motion Capture Database). Grupa Modele 3D: 8 plików USDZ (4 figury × A-poza i kontrapost, tekstura 4096 px z liniami krawieckimi) do malowania w Procreate 3D i AR oraz OBJ w ZIP; miniatura z pola `podglad`. **Pliki są generowane** poza repozytorium (`../pracownia-plany/manekin-3d/`: Blender jako moduł Pythona, model MakeHuman CC0, PSD przez `psd.js`, SVG z kresek Freestyle przez `../manekin-svg/svg_szablon.py`; `../manekin-usdz/`: `usdz.py` i `oczysc.py`); ręczna poprawka zniknie przy przebudowie | `aplikacje.js`, `pakiet.js` (pobieranie, miniatury, wysyłka i wiersz pliku, wspólne z narzędziami: 4.8), `swatches.js` (czytanie ZIP), `arkusz.js` | `pracownia-pakiet`; cache `pracownia-pakiet`; adres `#procreate`…, `#g-<grupa>`, `#p-<id>` | `wyslijPlik(…, {punkty:false, narzedzie:'pakiet', tagi:['pakiet'], teczka:false gdy >20 MB})` | pliki z `pakiet/` |

Pakiet pobiera zawczasu pliki ≤20 MB (widoczne na ekranie i aktualizacje; zestaw w pasku trzyma następny plik w kolejce, nawet gdy jego wiersz zniknie z ekranu). Większe ruszają przy `pointerdown`. Najwyżej 2 pobrania naraz i 160 MB w pamięci. Sprawdza rozmiar i `sha256` (`crypto.subtle`, tylko HTTPS), przy niezgodności pobiera raz jeszcze. Gdy plik nie jest gotowy, przycisk pokazuje „Przygotowuję N%”, potem prosi o drugie dotknięcie (arkusz w tym samym dotknięciu). Aktualizacje liczą się tylko dla plików, które naprawdę pobrano (`podsumowanie()`).

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `teczka.html`: Teczka | historia wszystkiego, co wyszło z narzędzi: filtry, oś czasu albo siatka, tagi, notatka, „Wyślij jeszcze raz”, „Otwórz narzędzie”, ZIP całości | `swatches.js` (tylko `crc32`), `aplikacje.js`, `arkusz.js`; pdf.js leniwie dla miniatur PDF | baza `pracownia-teczka`, `pracownia-teczka-widok`; adres `#plik=` | wysyłki z `teczka:false`, bez punktów; „Wyślij ZIP” w pasku (`przyciskWysylki`); stare wpisy Narzędzi bez `wznow` otwierają gospodarza dobranego po nazwie pliku (`raport-*.png` Wzory, `paleta-*` Kolory, `tabela-rozmiarow*.csv` Wymiary, `kolekcja-*.png` Plan kolekcji), inne `narzedzia.html` | `teczka-RRRR-MM-DD.zip` (oryginały w folderach dni, miniatury, `teczka.json`) |
| `moodboard.html`: Moodboard | tablica na palec i Pencil: zdjęcia, tekst, kolory, tkaniny, szpilki; PNG do druku, paleta; menu „Trendy” w pasku dodawania: cztery skróty do stron z trendami (`target="_blank"`, otwierają Safari; treści stron nie pobieramy, bez internetu linki są wyłączone z notką) i trzy kroki przenoszenia obrazu, a na dole „Nowa tablica trendów sezonu”. Tablica trendów (pole `trendy` w rekordzie tablicy) to żywa wersja `pakiet/trendy/tablica-trendow-A3.pdf`: A3 poziomo, nazwa sezonu Bodoni kursywą, miarka i siedem stref (`STREFY`: nastrój i hasła, kolory sezonu, źródła, zdjęcia i zrzuty, kluczowe sylwetki, tkaniny i faktury, detale). Nowe zdjęcie (wybór pliku, wklejenie, Wklej) trafia w wolne miejsce strefy wybranej w panelu albo dotknięciem pustego miejsca strefy; upuszczone ląduje w strefie pod palcem, jak najbliżej punktu; kolor, tkanina i tekst mają swoje strefy; wklejony lub upuszczony adres strony dopisuje się do tekstu w strefie „Źródła”. Elementy przesuwa się dowolnie, przyciąganie łapie też krawędzie stref. Ramki stref i podpowiedzi są tylko na ekranie; nazwa sezonu, miarka i podpisy stref idą do PNG, gdy jest włączone „Nazwa sezonu i podpisy stref na PNG”. Paleta na tablicy trendów: próbki ze strefy „Kolory sezonu” dokładnie, po nich kolory wyliczone ze zdjęć i tkanin w tej strefie (do 12); pusta strefa: z całej tablicy. PNG tablicy trendów ma w Teczce opis „Tablica trendów, <sezon>” i tag `trendy`. Obraz z Inspiracji: panel „Obraz z Inspiracji” ze źródłem, licencją i „Otwórz w Inspiracjach”; obrazy dopisane w innej karcie przyjmuje z bazy (przepływ 22). Wzór z Wzorów: przycisk „Wzór” w pasku dodawania i element `wzor` z panelem i „Otwórz we Wzorach” (przepływ 24) | `kolory-nazwy.js`, Color Thief, `aplikacje.js`, `wklej.js`, `wzory-rysuj.js`, `arkusz.js`; `fetch('tkaniny.json')`, `tekstury/*`, Sofia Sans przez `FontFace` | baza `pracownia-moodboard`, `-biezaca`, `-ust`; pisze `pracownia-kolekcja-paleta-z-tablicy`; czyta `wzory-v2`, `nzp.wz*`; adres `#otworz=<id>` | PNG w pasku (`przyciskWysylki`): T+P z `wznow` `moodboard.html#otworz=<id>` | `<slug>-<szablon>-<w>x<h>.png`, A3 przycięte do 16 777 216 px, do 3 prób mniejszych |
| `kolekcja.html`: Plan kolekcji | kolekcja i looki (szkic, ubrania, tkaniny, 6 etapów, termin); lineup z looków albo z samych rysunków (gość `narzedzia-kol.js`) | `kolory-nazwy.js`, `aplikacje.js`, `wklej.js`, `narzedzia-wspolne.js`, `narzedzia-kol.js`, `arkusz.js`; `fetch('tkaniny.json')` | baza `pracownia-kolekcja`, `-biezaca`, `-ust` (`lineup`), `nzp.kol`; czyta `pracownia-kolory-palety`, czyta i usuwa `-paleta-z-tablicy`; adres `#otworz=`, `#lineup-rysunki` | lineup z looków T+P (25), z rysunków T+P (10), CSV T (`punkty:false`), kopia JSON w menu bez Teczki i punktów; `wznow` `kolekcja.html#otworz=<id>` | `<slug>-lineup-a3.png` (4870 × 3444), `kolekcja-<slug>.png`, `<slug>-plan.csv`, `<slug>-kopia-RRRR-MM-DD.json` |
| `kalendarz.html`: Kalendarz | zajęcia, oddania, przeglądy i terminy z Planu kolekcji; cały wiersz terminu otwiera edycję; eksport `.ics` | `aplikacje.js`, `kolory-nazwy.js`, `wyzwanie-dnia.js`, `kalendarz.js`, `arkusz.js` | `pracownia-kalendarz`, `-widok`; czyta `pracownia-plan30`, `pracownia-wyzwania`, bazę `pracownia-kolekcja` | „Wyślij wszystko do Kalendarza” w pasku (`.alt`): T (z `wznow:'kalendarz.html'`), bez punktów | `pracownia-terminy.ics`, `pracownia-<slug>.ics` |
| `portfolio.html`: Portfolio | wersje portfolio ze stron (okładka, o mnie, projekty, zakończenie), PDF A4 albo A3 poziomo, PNG stron; podgląd strony w `.uklad.trzy > .scena`, ustawienia w arkuszu pod paskiem | `kolory-nazwy.js`, `aplikacje.js`, `wklej.js`, `arkusz.js`; pdf-lib przy eksporcie | baza `pracownia-portfolio`, `-biezace`, `-ust`; czyta bazę `pracownia-kolekcja` i `pracownia-kolekcja-biezaca`; adres `#otworz=<id>` | PDF i PNG w pasku w dwóch dotknięciach: T+P z `wznow` `portfolio.html#otworz=<id>` | `<slug>-a4.pdf`, `…-strona-NN.png`; PDF ≤24,5 MB (do 4 prób z niższym dpi) |

PDF Portfolio ma polskie litery w Helvetice przez `/Differences`, a tytuły w krojach wystawowych są osadzone jako PNG 300 dpi z niewidocznym tekstem. `Author` i imię w `Title` są puste, chyba że zaznaczy „Wpisz imię i nazwisko jako autora w danych pliku PDF” (`P.wpiszAutora`); na stronach portfolio imię jest zawsze. Projekt z kolekcji, która już jest w portfolio, dodaje się drugi raz dopiero po potwierdzeniu. Wzorcowe przycinanie wycinka `drawImage`: `rysujWycinek`.

### 5.4 Kolor i wzór

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `narzedzia.html`: Narzędzia projektantki | strona przekierowująca: stare kotwice → gospodarze (2.4), bez kotwicy lista pięciu linków | `arkusz.js` (bez modułów `narzedzia-*.js`) | brak | brak | brak |
| `kolory.html`: Kolory | zakładki Harmonie (OKLCH, 60/30/10 na stroju, kontrast WCAG w „Szczegółach”), Ze zdjęcia (gość `narzedzia-paleta.js`, „Zapisz paletę”), Zapisane; od 1000 px zakładki w pasku | `kolory-nazwy.js`, `swatches.js`, `aplikacje.js`, Color Thief, `wklej.js`, `narzedzia-wspolne.js`, `narzedzia-paleta.js`, `arkusz.js` | `pracownia-kolory-stan`, `pracownia-kolory-palety`, `nzp.pal`, `nzp.palName`; adres `?kolor=`, `#harmonie`/`#ze-zdjecia`/`#paleta`/`#zapisane` | eksport w pasku według zakładki: `.swatches`, `.ase`, karta PNG: wszystko T+P | `<slug>.swatches`, `<slug>.ase`, `<slug>.png`, `paleta-<slug>.swatches/.ase/.png` |

Podgląd wzoru, Paleta ze zdjęcia, Kalkulator płótna, Tabela rozmiarów i Zestawienie kolekcji nie mają już wierszy na starcie: znajduje je szukanie, prowadząc do zakładek gospodarzy.

### 5.5 Krój i szyj

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `pomiary.html`: Wymiary | zakładki „Moje wymiary” (profile, 36 pól z rysunkiem w `.scena`) i „Tabela rozmiarów” (gość `narzedzia-rozm.js`); karta do druku | `pomiary-store.js`, `stan.js`, `aplikacje.js`, `narzedzia-wspolne.js`, `narzedzia-rozm.js`, `arkusz.js` | `pracownia-pomiary`, `nzp.sz*`; adres `#wymiary`/`#tabela` | CSV tabeli: T+P z `wznow:'pomiary.html#tabela'`; import JSON/FreeSewing w menu „Więcej”; dawna kopia JSON zniknęła (robi ją Kopia zapasowa) | `tabela-rozmiarow….csv`; import przyjmuje `wymiary-*.json` i eksport FreeSewing w mm |
| `wykroje-a4.html`: Druk wykroju na A4 | duży PDF z wykrojem (A0) na kartki A4 albo Letter 1:1, kwadrat kontrolny, mapa w `.scena`, pomijanie pustych kartek | inline, `aplikacje.js`, `arkusz.js`; pdf-lib (wstrzykiwany), pdf.js (`import()`) | brak (wszystko w pamięci) | „Wyślij PDF na A4\|Letter” w pasku (`przyciskWysylki`): T+P | `<nazwa>-A4.pdf` / `-Letter.pdf` |
| `uklad.html` + `uklad.js`: Układ na tkaninie | elementy formy i własne prostokąty na belce, metry do kupienia, wykorzystanie, przeniesienie do Wyceny; płótno w `.scena` | `pomiary-store.js`, `aplikacje.js`, `arkusz.js`, moduł `uklad.js` (importuje `formy-fs.js`); Sofia Sans przez `FontFace` | `pracownia-uklad`; czyta `pracownia-formy-fs`, profil; pisze `pracownia-zuzycie`; adres `#zuzycie` | „Wyślij PDF” w pasku, PNG w menu (oba `przyciskWysylki`): T z `wznow`, bez punktów | `uklad-<forma>-<szer>-<warstwa>.png/pdf` (PNG ≤2400 px) |
| `projektor.html` + `projektor-silnik.js`: Projektor | wykrój z PDF albo z Form na macie do krojenia przez projektor, 1:1 po kalibracji na 4 rogi (homografia, CSS `matrix3d`); „Znajdź części”, dotknięcie, obrys palcem; przesuwanie, obrót, odbicie, rozkładanie na złożeniu (linia przyciągana do wykroju), „Wycięta”, „Zgaś”, siatka 10 cm; warstwy rozmiarów z PDF | `pomiary-store.js`, `arkusz.js`, moduł `projektor-silnik.js`; pdf.js (`import()`), `uklad.js` i `formy-fs.js` (`import()` przy „Z Form”); Sofia Sans przez `FontFace`; Wake Lock w projekcji | `pracownia-projektor-ust`, `pracownia-projektor-kalibracja`, baza `pracownia-projektor`; czyta `pracownia-formy-fs`, profil; adres `#mata` (wpis historii projekcji, gest wstecz ją zamyka) | brak plików (Teczka i punkty bez wpisu) | brak |
| `przeliczniki.html`: Przeliczniki | 8 zakładek: długość, rozmiary, buty, tkaniny, igły i nici, guziki, zamki, „Płótno i dpi” (gość `narzedzia-kalk.js`); źródła jako `.lista-linkow` | `przeliczniki-dane.js`, `aplikacje.js`, `narzedzia-wspolne.js`, `narzedzia-kalk.js`, `arkusz.js` | `przeliczniki-*` (tekst), `nzp.kalk*`; adres `#<zakładka>`, `#plotno` | brak plików (kopiowanie do schowka) | brak |
| `tkaniny.html`: Tkaniny | atlas 65 tkanin i dzianin z filtrami i kartą; na karcie „… w Słowniku mody” i „Szwy do tej tkaniny” (przepływ 21) | inline, `fetch('tkaniny.json')`, `fetch('szwy.json')` (tylko odwrotny indeks szwów), `tekstury/*` | brak; adres `#<id>`, `?druk` | brak plików | brak |
| `szwy.html`: Szwy i wykończenia | 31 technik w 5 grupach z przekrojem i widokiem z góry; na karcie „W Tkaninach:” pod „Materiałami” i „… w Słowniku mody” (przepływ 21) | inline, `fetch('szwy.json')`, `fetch('tkaniny.json')` (nazwy tkanin do linków) | brak; adres `#<id>`, `?druk` | brak plików | brak |
| `wycena.html`: Wycena modelu | koszt uszycia, marża albo narzut, VAT, cena hurtowa i detaliczna; poniżej 900 px skrót wyniku `.skrot` pod paskiem | `stan.js`, `aplikacje.js`, `arkusz.js`; `window.Wycena` dla testów | `pracownia-wycena`; czyta `pracownia-zuzycie`; adres `#otworz=<id>` | CSV przez `wyslijPlik` (T+P), druk | `wycena-<nazwa>.csv`, `wyceny-RRRR-MM-DD.csv` (BOM, średnik), wydruk A4 |

Struktura danych: `tkaniny.json` = `{wersja, tkaniny:[65 × {id, pl, en, fr, grupa, wlokno, sklad, rodzaj, splot, gramatura:[min,max], drape:1–5, polysk:1–5, rozciagliwosc:0–3, zastosowania, zast_tagi, trudnosc:1–3, igla, scieg, pielegnacja, szerokosc, tekstura, kolor, rozpoznasz…}]}`. `szwy.json` = `{wersja, grupy:{id:nazwa}, szwy:[31 × {id, grupa, pl, en, fr, slownik?, trudnosc, kiedy, tkaniny (tekst), tkaniny_id:[id z tkaniny.json], kroki, wskazowka, przekroj:[prymitywy], gora:[prymitywy]}]}`. `tkaniny.json` ma też `slownik?` zaraz po `fr` (przepływ 21).

### 5.6 Ucz się i buduj markę

| Strona | Cel | Skrypty i moduły | Pamięć | Teczka / Postępy | Pliki |
|---|---|---|---|---|---|
| `ilustracja.html`: Ilustracja modowa | lista 10 lekcji i lekcja jako osobny widok (`#lekcja-N`, pasek „‹ Lekcje”, „N z 10”; fokus na tytule lekcji dla czytnika ekranu, ramka fokusu tylko po otwarciu klawiaturą), ćwiczenie i arkusz A4 do Procreate; pod lekcją „Pliki z Pakietu” (`PLIKI_LEKCJI`, `Pakiet.wstaw`): w lekcji 8 ściąga rysowania tkanin (PDF, miniatura pierwszej strony) i tekstury (ZIP, mozaika z tekstur) | `aplikacje.js`, `pakiet.js`, `swatches.js`, `ilustracja-rysunki.js`, `arkusz.js` | `pracownia-ilustracja-v1`; adres `#lekcja-N` | „Wyślij arkusz PNG” w pasku (`przyciskWysylki`): T z `wznow` `ilustracja.html#lekcja-N` i `opis`; pliki z Pakietu: T bez punktów; postęp: licznik | `ilustracja-NN-<id>[-przezroczysty].png` (2480 × 3508) |
| `skan.html` + `skan.js`: Skan szkicu | zdjęcie kartki na wyprostowaną czystą linię, PNG 300 dpi i PSD z 3 warstwami; zakładka „Poprawki”: gumka i pędzel rysikiem (nacisk zmienia grubość), przybliżanie dwoma palcami, cofanie; ślady w mm kartki trafiają do podglądu i do plików 300 dpi, znikają po zmianie rogów, formatu i zdjęcia (nie są zapisywane, jak zdjęcia) | `aplikacje.js`, `wklej.js`, `psd.js`, `skan.js` (+ worker), `arkusz.js` | `pracownia-skan-v1` (same ustawienia, zdjęcia nie są zapisywane) | „Wyślij PNG” w pasku (dwa kroki), PSD i „Otwórz Procreate” w menu: T+P | `skan-szkicu-RRRRMMDD-GGMM.png/.psd` |
| `plan-30-dni.html`: Plan na 30 dni | 30 krótkich zadań z odhaczaniem; przy dniu pliki z Pakietu jednym dotknięciem (`PLIKI_DNI`, `Pakiet.wstaw`, 1–3 wiersze, nagłówki `h4`) i pod nimi „Więcej w Pakiecie: <grupa>” (`PAKIET`, `pakiet.html#g-…`) | `stan.js`, `aplikacje.js`, `pakiet.js`, `swatches.js`, `arkusz.js`, inline | `pracownia-plan30` | licznik; pliki z Pakietu: T bez punktów | brak |
| `wyzwanie.html`: Wyzwanie dnia | codzienne zadanie, losowanie, seria, historia, karta PNG (robiona zawczasu); „Pliki z Pakietu” pod zadaniem (`plikiWyzwania`, `Pakiet.wstaw`): szablon przodu albo poza w chodzie przy „sylwetce w ruchu”, szablon tyłu przy „widoku z tyłu”, ściąga rysowania tkanin przy tkaninie, którą opisuje, wzory PNG przy kracie; zmienia się z losowaniem | `kolory-nazwy.js`, `wyzwanie-dnia.js`, `aplikacje.js`, `pakiet.js`, `swatches.js`, `arkusz.js`; Sofia Sans przez `FontFace` | `pracownia-wyzwania`, `pracownia-wyzwanie-losowe` | „Wyślij kartę wyzwania” w menu: `wyslijPlik` wprost (plik gotowy), T; pliki z Pakietu: T bez punktów, historii `pracownia-wyzwania` nie ruszają; postęp: licznik | `wyzwanie-RRRR-MM-DD.png` (1080 × 1350) |
| `inspiracje.html`: Inspiracje | 201 obrazów muzealnych w domenie publicznej: filtry `.seg` w lewej kolumnie, szukanie, inspiracja dnia jako pierwszy kafel, podgląd z przybliżaniem (wstecz go zamyka), źródła i licencje; w podglądzie „Dodaj do tablicy” (Moodboard, przepływ 22) i linia „Jest na tablicy …” z „Otwórz tablicę” | moduł `inspiracje-dnia.js`, `aplikacje.js`, `tablica-dodaj.js`, `arkusz.js` | pisze bazę `pracownia-moodboard`, czyta `pracownia-moodboard-ust` (format nowej tablicy); adres `#obraz=<id>`; cache obrazów | „Wyślij obraz” (`przyciskWysylki`, `Aplikacje.komunikat(w, 'obraz')`) | oryginalny JPEG |
| `slownik.html`: Słownik mody | 179 haseł PL, EN, FR w 5 kategoriach, lista i fiszki; w wierszu hasła link do karty w Tkaninach albo Szwach, wiersz z `#haslo=` zaznaczony (przepływ 21) | inline; `fetch('tkaniny.json')` i `fetch('szwy.json')` (linki do kart) | `pracownia-slownik-umiem` (indeksy); adres `#lista`/`#fiszki`/`#haslo=` | licznik | brak |
| `gry.html`: Gry | 5 gier (tkaniny, epoki, słówka, kolory, szwy), seria, poziomy, odznaki | `kolory-nazwy.js`, `aplikacje.js`, `postepy.js`; `fetch` JSON i kodu stron (przepływ 13) | `pracownia-gry`, `pracownia-postepy`; adres `#<gra>` | karta: `Aplikacje.wyslij` T; punkty: `Postepy.dodaj('gra-<id>', …, {gry:1, 'gry-bez-bledu', 'trafienia-…'})` | `gra-<id>-RRRR-MM-DD.png` (1080 × 1350) |
| `marka.html`: Metki | komplet oznaczeń marki: metka główna, rozmiarowa (cały szereg), skład i pranie (włókna wg UE, suma 100%, symbole, PL/EN/DE, kraj), flagowa, hangtag (przód i tył, EAN-13), naszywka skórzana, handmade (numeracja sztuk), naklejka; wspólny zestaw marki (nazwa, krój, kolory, logo albo monogram), wymiary w mm, złożenia z linią zgięcia i strefą szwu, materiały z fakturą, widoki „Jak wszyta”, „Do druku”, „Na ubraniu”, skala 1:1 kalibrowana kartą płatniczą; paleta bieżącej kolekcji | `metki-kroje.js`, `metki-dane.js`, `metki-silnik.js`, `aplikacje.js` (`przyciskWysylki` dla PDF, PNG i SVG robione w dotknięciu), `wklej.js` (logo), `arkusz.js`; pdf-lib z `vendor/` dopiero przy PDF | `pracownia-marka`, baza `pracownia-metki` (logo); czyta bazę `pracownia-kolekcja` i `pracownia-kolekcja-biezaca` | T+P, 10 pkt | `metki-<marka>-a4.pdf` (komplet 1:1 na A4 ze znacznikami cięcia), `<typ>-<marka>-drukarnia-<wymiar>.pdf` (jedna metka 1:1 ze spadem i opisem), `<typ>-<marka>-<wymiar>.svg` (litery jako krzywe), `<typ>-<marka>-<wymiar>.png` (300 dpi) |

Inspiracje mają źródło i licencję przy każdym obrazie w `inspiracje.json`: `{id, motyw, epoka, tytul, tytul_oryg, data, rok, tworca, muzeum, muzeum_krotko, url, licencja, licencja_url, plik, miniatura, w, h, mw, mh}`. Obrazy leżą w `inspiracje/<motyw>/` (do 1600 px), miniatury w `inspiracje/min/` (480 px).

### 5.7 Twoje dane i pomoc

| Strona | Cel | Skrypty | Pamięć | Teczka / Postępy |
|---|---|---|---|---|
| `kopia.html`: Kopia zapasowa | cała praca w jednym pliku `.pracownia`, przywracanie (scal albo zastąp), miejsce na iPadzie i trwała pamięć; link „Coś nie działa” | `aplikacje.js`, `kopia.js`, `arkusz.js` | wszystko z rozdziału 2 (odczyt i przywracanie), `pracownia-kopia-*` | `teczka:false, punkty:false` (dwa kroki: „Zrób kopię”, „Wyślij gotową kopię”) |
| `instalacja.html`: Jak zainstalować | instrukcje: pędzle, palety, PSD, planer w Goodnotes, ściągi i katalogi PDF w Plikach i Książkach, Canva, Affinity, tapety, kalendarz, kopia, aktualizacja, Wi-Fi; linki do Pakietu i „Coś nie działa” | `arkusz.js` | brak | brak |
| `nowosci.html`: Nowości | lista z `nowosci.json` od najnowszego, znaczek „nowe” od ostatniej wizyty | `nowosci.js`, `arkusz.js` | `pracownia-nowosci` | brak |
| `diagnostyka.html`: Diagnostyka | test automatyczny iPada, próby ręczne w dwóch grupach, raport tekstowy. `RECZNE` w `diagnostyka.js` to jedna lista kart `{id, skrot, tytul, opis, pytanie, grupa, przycisk?, link?, typ?, pomin?}`. `grupa: 'podstawy'` rysuje kartę w „Sprawdź ręcznie” (`#reczne`: paleta, Procreate, PNG, wklejanie, aparat, plik z Pakietu), `grupa: 'v50'` w „Rysik i Procreate” (`#reczne-v50`: 11 prób z wersji 48–50, których nie da się sprawdzić poza iPadem: dłoń przy Pencilu, cofanie dwoma i ponawianie trzema palcami, nacisk w Skanie, panel dla leworęcznych, Kopiuj PNG, przeciąganie miniatury, PSD z grupą i kłódkami, stemple, plik `.procreate`, projektor). `link: {href, tekst}` daje `a.btn.alt` do narzędzia zamiast przycisku. `typ`: `'kopiuj'` (`Przenies.kopiuj` z PNG próby; bez schowka obrazów przycisk znika, a karta mówi, co odpowiedzieć), `'uchwyt'` (`Przenies.uchwyt` z tym samym PNG), `'plik'` (pole `accept="image/*,.procreate"` w strefie `.drop`, która przyjmuje też plik upuszczony z Plików; podgląd do 280 px w `.proba-podglad`, szczegół „kompozyt, W×H, ułożenie: …, obrót …°, różnica …”, „miniatura (powód)” albo treść błędu). `pomin` to napis trzeciej odpowiedzi (stan `'pomin'`, w raporcie „nie dotyczy”); drugie dotknięcie tej samej odpowiedzi ją kasuje. Raport: „Sprawdzone ręcznie” (grupa podstawy, `tytul: zadziałało\|nie zadziałało\|nie dotyczy\|brak odpowiedzi`) i „Rysik i Procreate (wersje 48–50)” (`skrot: tak\|nie\|nie dotyczy\|bez odpowiedzi (szczegół)`); `krotko()`, wiersz 5: `skrot tak\|nie\|nie dotyczy` | `aplikacje.js`, `przenies.js`, `swatches.js`, `wklej.js`, `pakiet.js`, `diagnostyka.js`, `arkusz.js`; `wczytajSkrypt(src)` dociąga przy pierwszym użyciu `psd.js`, `pedzel.js`, `stemple-szablon.js`, `stemple.js` i `procreate.js` (wszystkie w `PLIKI`) | `pracownia-diagnostyka` | raport: „Wyślij raport” (TXT), bez punktów; próbne `test-pracowni-grupy.psd` i `Stemple-Pracowni.brushset` przez `przyciskWysylki` z `teczka:false, punkty:false`, wynik wysyłki trafia do szczegółu karty |

---

## 6. Service worker

`sw.js`, zarejestrowany z każdej strony (`navigator.serviceWorker.register("sw.js")`). Zakres: katalog aplikacji.

- **Wersja.** `WERSJA = 'pracownia-vNN'` to nazwa pamięci z plikami aplikacji. Każda zmiana pliku z `PLIKI` wymaga podbicia, inaczej iPad dalej podaje stare pliki z pamięci. Lista i wersja powstają z `dev/zbuduj_sw.py`, nie ręcznie: gałęzie i agenci uruchamiają `--pisz` (tylko `PLIKI`, jeden plik w wierszu, `WERSJA` bez zmian), a integrator raz, tuż przed wypchnięciem na main, `--wydanie` (podbija `WERSJA`). Dzięki temu równoległe gałęzie nie mają konfliktu w `sw.js`. Hak `dev/hooks/pre-push` (włączany `git config core.hooksPath dev/hooks`) nie wypuści na main zmienionych plików bez podbitej wersji.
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
- `PLIKI` (119 pozycji przy v33): `./`, wszystkie strony z korzenia, `pracownia.css`, oba manifesty (`manifest.webmanifest`, `manifest-tiffany.webmanifest`), ikony w różu i tiffany, 9 fontów woff2, wszystkie moduły `.js`, `inspiracje.json`, `tkaniny.json`, `szwy.json`, 10 tekstur, 9 obrazów `instalacja/`, 7 plików `vendor/freesewing/*.mjs`, Color Thief, pdf-lib, pdf.js z workerem. Nigdy `pakiet/**` ani obrazy `inspiracje/**`. `formy-fs-demo.html` nie jest na liście.

---

### 6.1 Bezpieczeństwo danych z zewnątrz

- Każda strona ma w `<head>` meta `Content-Security-Policy` (szablon w `DESIGN.md`): `default-src 'self'`, `connect-src 'self'`, skrypty i style tylko z Pracowni (plus wbudowane), obrazy też `data:` i `blob:`, workery `blob:`, bez `object`, `base`, formularzy i ramek. `gry.html` ma dodatkowo `'unsafe-eval'` (wycinki kodu z `tkaniny.html`, `szwy.html`, `slownik.html` przez `new Function`, rozdział 3, punkt 13). Nowa strona bez tej meta albo z zasobem spoza originu to błąd.
- Dane z plików (kopia `.pracownia`, kopia Planu kolekcji, plik wymiarów) i z pamięci traktujemy jak obce: wszystko, co nie jest stałą z kodu, idzie do HTML przez pełne `esc` (`& < > " '`), liczby przez `Number`. Identyfikatory z importu: Plan kolekcji zawsze nadaje nowe `id`, Wymiary przyjmują tylko `[\w-]{1,40}` (inaczej nowe), Kalendarz czyści id kolekcji przed `.ics`. `postepy.js` i Gry sprowadzają zapis do typów przy odczycie.

## 7. Pułapki Safari na iPadzie

Testy na komputerze (Chromium, WebKit z Playwright) nie odtwarzają tych zachowań. Każda z nich ma w kodzie wzorzec, który trzeba powtarzać.

1. **Arkusz udostępniania tylko w tym samym dotknięciu.** `navigator.share` musi zostać wywołane synchronicznie w obsłudze dotknięcia, zanim padnie pierwszy `await`. `Aplikacje.wyslijPlik` robi to sam, ale tylko wtedy, gdy dostanie **gotowy blob**. Wzorce:
   - przygotowanie z wyprzedzeniem po zmianie ustawień: `scheduleBlob` w Sylwetce, `przygotujPozniej` we Wzorach, `rozgrzej` w Rysunku, `przygotujPdf` w Formach, `przygotuj` w Narzędziach;
   - jeden przycisk w dwóch krokach (`przyciskWysylki`: „Przygotowuję…”, potem „Wyślij gotowy …”): Skan, Druk wykroju, Portfolio, Teczka ZIP, Kopia, Układ, Moodboard, Plan kolekcji, Ilustracja, Rysunek techniczny (PNG i obie karty, z `zawczasu` dla plików zrobionych wcześniej). Inspiracje pobierają obraz już przy pokazaniu pozycji (`wczytajObraz`, kilka ostatnich w pamięci) i podają go przez `zawczasu`: dotknięcie od razu otwiera arkusz, a dwa kroki zostają tylko, gdy obraz jeszcze się pobiera. W `details.menu` menu zostaje otwarte do drugiego dotknięcia (`arkusz.js`); plik gotowy zawczasu (Wyzwanie, Wzory PNG) idzie od razu;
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
14. **PDF z polskimi literami bez osadzania fontu:** Helvetica Type1 z własnym `/Differences`. Dziś są trzy niezgodne wersje (rozdział 8). Metki tego nie potrzebują: każdy napis idzie do PDF jako kontury liter z `metki-kroje.js`.
15. **Bez danych osobowych w metadanych** PDF, ZIP i PSD: ustaw `Title`, `Creator` i `Producer` jawnie, bez `Author` (wyjątek: Portfolio, gdzie autorem jest to, co wpisze użytkowniczka).
16. **`autocomplete="off"` czyści pole po Wstecz.** WebKit traktuje pole tekstowe z `autocomplete="off"` i pustym atrybutem `value` (oraz każde pole liczbowe z `off`) jak wrażliwe: po powrocie z pamięci stron zeruje je zadaniem kolejkowanym już po `pageshow`, choć stan w JS zostaje. Metki nie używają `off`, a `pageshow` (także `persisted`) przepisuje pola ze stanu dwa razy (od razu i po `setTimeout`). Dlatego żadna strona nie ustawia `autocomplete="off"` na polach (poza chwilowym polem tekstowym `Arkusz.zapytaj`, które znika razem z oknem); nowe pole też go nie dostaje.
17. **Klawiatura ekranowa nie zmienia układu.** `dvh` i `innerHeight` o niej nie wiedzą, widać ją tylko w `visualViewport.height`, a `scrollIntoView` uważa pole pod klawiaturą za widoczne. Safari po pokazaniu klawiatury sam przewija do pola, które nie stoi co najmniej 50 px nad nią (`_zoomToFocusRect` w WebKit: pole na środek widocznej części), a gdy strona jest za krótka, wysuwa widok poza jej koniec (`visualViewport.offsetTop` > 0): przyklejony pasek i podgląd wyjeżdżają wtedy w górę. Dlatego Metki już przy `focusin` (zanim wysunie się klawiatura) dają panelowi od dołu zapas (klawiatura + pół okna) i przewijają tylko tyle, żeby pole stało 56 px nad przewidywaną klawiaturą (wysokość mierzona przy pierwszym pokazaniu, osobno poziomo i pionowo, wcześniej szacowana): Safari nie ma czego poprawiać. Po `visualViewport.resize` i 150 ms po ostatnim znaku strona przewija się tylko, gdy pole wyszło poza widoczną część (pod klawiaturę albo pod pasek; pionowo pod podgląd), i tylko o tyle, ile trzeba; gdy po znaku zmieni się coś nad polem (pionowo podgląd rośnie o uwagę), strona przewija się o tę zmianę w tej samej klatce (Safari nie ma `overflow-anchor`). Poziomo Metki chowają nad podglądem pasek rodzajów i widoków i skracają płótno do widocznej części. Nic z tego nie reaguje na samo przewijanie. Test z modelem Safari: `metki-dowody/test_runda5.py`.
18. **Płótno w skali 1:1** musi mieć `max-width:none`: ogólne `canvas{max-width:100%}` ściska je do szerokości okna (i to tylko w poziomie, bo wysokość jest ustawiona).

---

## 8. Znane niespójności

Pełna lista z dowodami (plik:linia) jest w notatkach audytu poza repozytorium. Najważniejsze dla każdego, kto zmienia kod:

- **Pobrania bez punktów** zniknęły w przejściu „układ”: Sylwetka, Wzory, Rysunek techniczny, Druk wykroju, karta w Kolorach i PNG stron Portfolio idą przez `wyslijPlik` (T+P).
- **Bez punktów, choć z Teczką:** Układ na tkaninie, Kalendarz, Ilustracja (arkusz), Wyzwanie (karta), Gry (karta).
- **Kruche powiązania przez tekst źródła:** Gry (`tkaniny.html`, `szwy.html`, `slownik.html`), Kalendarz (`plan-30-dni.html`) i szukanie na starcie (`szukaj-zasoby.js` czyta wiersze tablicy `S` ze `slownik.html` wzorcem `['…','…','…','…'],` i trzyma kopię listy tekstur PNG z `TEKST` w `tkaniny.html`).
- **Trzy kodowania polskich liter w PDF** (`formy.html`, `formy-fs.js`, `wykroje-a4.html`; kopie w `rysunek-techniczny.html`, `portfolio.html`, `uklad.js`) i **cztery pisarki ZIP** (`swatches.js`, `teczka.html`, `kopia.js`, `generator-wzorow.html`).
- **`wznow` raz bezwzględny** (z `location.origin`: Wzory, Rysunek, Formy, Układ), **raz względny** (Kalendarz). Po przywróceniu kopii pod innym adresem bezwzględne linki znikają.
- **Zasady fontów w trzech miejscach mówią co innego** (`DESIGN.md`, komentarz w `pracownia.css`, komentarz w `sw.js`). W kodzie Bodoni Moda i Jost używają Moodboard, Portfolio, Rysunek techniczny, Narzędzia i Wykrój na A4.
- **Stare wartości kolorów** spoza tokenów w `narzedzia-wspolne.js` (`MOTYWY`), `szwy.html` (legenda), `tkaniny.html`, `formy.html` (szkic ułożenia).
