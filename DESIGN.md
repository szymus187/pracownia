# Pracownia: zasady wyglądu („Arkusz”)

To jest przewodnik dla każdego, kto dodaje albo poprawia stronę w Pracowni. Cały wygląd jest w `pracownia.css`. Strona podpina ten plik i używa klas opisanych niżej. Własny `<style>` na stronie jest tylko na układ specyficzny dla narzędzia (np. siatka podglądu), nigdy na nowe kolory, kroje pisma ani nowe wersje przycisków.

Pierwowzór to **arkusz wykrojów**: biały papier z siatką kropek, wszystkie linie rysowane różowym tuszem, tekst i przyciski czarnym. Róż jest płaski i zdecydowany, obok niego stoi czysta biel i czerń. Zamiast ikon pokazujemy prawdziwy wynik narzędzia: sylwetkę, raport pepitki, formę spódnicy, próbki palety, liczby z tabeli. Narzędzie jest gęste i spokojne: spis, płótno, małe panele, bez belki reklamowej.

## Szablon strony

```html
<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Nazwa narzędzia</title>
<link rel="icon" href="ikony/favicon-32.png">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="ikony/ikona-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Pracownia">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#15161B" media="(prefers-color-scheme: dark)">
<link rel="stylesheet" href="pracownia.css">
<script src="kolor.js"></script>
</head>
<body>
<div class="wrap">
  <header class="pasek">
    <a class="wroc" href="./">Pracownia</a>
    <h1>Nazwa narzędzia</h1>
    <div class="pasek-akcje">…</div>   <!-- opcjonalnie: eksport, patrz „Pasek eksportu i menu” -->
  </header>
  <p class="wstep" data-wstep="nazwa-pliku">Jedno lub dwa zdania: co tu zrobisz i co dostaniesz.</p>
  …
</div>
<script src="arkusz.js"></script>
<script>if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));</script>
<script>if ("serviceWorker" in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", () => { if (document.getElementById("nowa-wersja")) return; const t = document.createElement("div"); t.id = "nowa-wersja"; t.className = "toast on"; t.setAttribute("role", "status"); t.style.pointerEvents = "auto"; t.textContent = "Jest nowa wersja Pracowni. "; const b = document.createElement("button"); b.type = "button"; b.className = "btn mala"; b.textContent = "Odśwież"; b.onclick = () => location.reload(); t.append(b); document.body.append(t); });</script>
</body>
</html>
```

Meta `Content-Security-Policy` zaraz po `charset` jest obowiązkowa: nie pozwala wysłać danych ani wczytać niczego spoza Pracowni (`connect-src 'self'`), także gdy ktoś przemyci skrypt w pliku kopii. Wyjątek `'unsafe-eval'` ma tylko `gry.html`.

`kolor.js` stoi w `<head>` zaraz po `pracownia.css`, zwykłym (blokującym) skryptem: ustawia kolor Pracowni na tym iPadzie, zanim strona się narysuje (patrz „Kolor aplikacji”). Nie przenoś go na koniec `<body>`.

Druga linia skryptu pokazuje „Jest nowa wersja Pracowni. Odśwież”, gdy nowy service worker przejmie otwartą stronę (wtedy strona ma stary HTML, a pamięć nowe pliki). Kopiuj obie.

Pasek ma 56 px i przykleja się do górnej krawędzi; praca zaczyna się zaraz pod nim. Notka `.wstep` widać tylko do pierwszego „Rozumiem” i ma najwyżej dwa wiersze przy 1180 px. Podgląd (płótno, rysunek, wynik) w żadnej orientacji nie zaczyna się niżej niż 200 px od góry strony. `arkusz.js` ładuje każda strona poza `index.html`, przed linią rejestracji service workera.

Każdą nową stronę i każdy nowy plik (także z `vendor/`) dopisz do listy `PLIKI` w `sw.js` i podbij `WERSJA`. Nową stronę dopisz też jako wiersz spisu na `index.html` (patrz „Ekran startowy”).

## Tokeny

Używaj zmiennych, nie wpisuj kolorów na sztywno. Tryb ciemny („kalka nocą”) działa sam przez `prefers-color-scheme` oraz `data-theme="dark"|"light"` na `<html>`.

### Kolor

| Token | Jasny | Ciemny | Do czego |
|---|---|---|---|
| `--papier` | `#FFFFFF` | `#15161B` | tło strony, z siatką kropek |
| `--biel` | `#FFFFFF` | `#1D1F26` | pola formularza |
| `--tiul` | `#FFE1EF` | `#3A1B2B` | zaznaczony wiersz, notka, hover |
| `--nitka` | `#FF2E93` | `#FF5CA8` | linie tabel i podziały: różowy tusz |
| `--nitka-mocna` | `#141414` | `#F4F4F4` | ramki pól i przycisków |
| `--atrament` | `#141414` | `#F4F4F4` | tekst, przycisk główny |
| `--atrament-2` | `#5B5B5B` | `#A9AAB3` | tekst drugorzędny, podpisy |
| `--roz-linia` | `#FF2E93` | `#FF5CA8` | linie, rysunki, znak, tekst **od 24 px wzwyż** |
| `--fuksja` | `#D6006E` | `#FF5CA8` | mały różowy tekst, fokus, wartości suwaków (ok. 5:1 na bieli) |
| `--fuksja-mocna` | `#A80055` | `#FF8CC2` | wciśnięcie |
| `--na-fuksji` | `#FFFFFF` | `#15161B` | tekst na fuksji |
| `--kreda-zolta` | `#FFE14A` | `#FFE14A` | „dziś”, aktywna zakładka. **Raz na ekran** |
| `--na-kredzie` | `#141414` | `#141414` | tekst na żółtej kredzie |
| `--zielen`, `--zielen-tlo` | `#2F6B4C`, `#DDEFE4` | `#8FD1A9`, `#1C3327` | tylko stan „zrobione / opanowane” |
| `--blad` | `#C4001A` | `#FF8FA3` | błędy |
| `--satyna` | płaski róż | płaski róż | tylko 5-pikselowy pasek u góry strony (robi go `body`) |
| `--kreda` | `#FFFFFF` | `#FFFFFF` | biały tekst na kolorze |
| `--cien-1`, `--cien-2` | `none` | `none` | cieni nie ma; tokeny zostają dla zgodności |

Tusz na płótnie: `--plotno-linia` (`#FF2E93`), `--plotno-fuksja` (`#D6006E`), `--plotno-tiul` (`#FFE1EF`), `--plotno-jasny` (`#FFB0D3`, jasny akcent: wątek w splotach, lewa strona tkaniny w szwach) oraz `--plotno-noc-linia` (`#FF5CA8`) i `--plotno-noc-tiul` (`#3A1B2B`) dla eksportu na ciemnym tle. Są takie same w trybie jasnym i ciemnym, bo płótna i podglądy zostają białe. Rysunek na płótnie bierze je przez `Kolor.plotno()` w chwili rysowania (`ARCHITEKTURA.md` 4.1b); CSS rysunku na białym podglądzie pisze `var(--plotno-…)`.

### Kolor aplikacji: róż albo tiffany

Każdy iPad ma swój kolor Pracowni: róż (domyślny) albo tiffany. Wybór jest ustawieniem urządzenia (`pracownia-kolor`, poza kopią), przełącznik „Kolor Pracowni” stoi w stopce spisu na ekranie startowym, a `…/pracownia/?kolor=tiffany` (albo `?kolor=roz`) ustawia go z adresu. `kolor.js` wpisuje `data-kolor="tiffany"` na `<html>` (róż = brak atrybutu), a `pracownia.css` podmienia wtedy tylko akcent:

| Token | Tiffany jasny | Tiffany ciemny |
|---|---|---|
| `--nitka`, `--roz-linia` | `#0E9A94` (3,46:1 na bieli, jak `#FF2E93`) | `#81D8D0` |
| `--fuksja` | `#007A75` (5,2:1, jak `#D6006E`) | `#81D8D0` |
| `--fuksja-mocna` | `#005F5B` | `#B4E9E3` |
| `--na-fuksji` | `#FFFFFF` | `#15161B` |
| `--tiul`, `--satyna-jasna` | `#D5F3EF` | `#123B39` |
| `--plotno-linia`, `--plotno-fuksja`, `--plotno-tiul`, `--plotno-jasny` | `#0E9A94`, `#007A75`, `#D5F3EF`, `#9FE0D9` | jak jasny |
| `--plotno-noc-linia`, `--plotno-noc-tiul` | `#81D8D0`, `#123B39` | jak jasny |

Żółć (`--kreda-zolta`), zieleń, czerwień błędu, papier i atrament są wspólne. Zasada „mały tekst w akcencie tylko `--fuksja`” obowiązuje tak samo: tekst tiffany poniżej 24 px to `--fuksja`, nigdy `#0E9A94`. Prawdziwy Tiffany `#81D8D0` jest tłem ikony (`ikony/*-tiffany.png`: czarne P, białe linie spódnicy) i akcentem w trybie ciemnym; na bieli ma 1,7:1, więc nie stoi tam jako linia ani tekst.

Akcent nigdy nie jest wpisany na sztywno: CSS bierze tokeny, płótno `Kolor.plotno()`. Róż zostaje różem tylko tam, gdzie jest treścią, a nie barwą aplikacji: nazwane kolory i palety (słownik kolorów, „Pastele”, wzory i motywy we Wzorach, kolory tekstu, szpilek i tkanin na moodboardzie, „pudrowy róż” jako pierwszy kolor w polach wyboru, domyślne kolory metki w Metkach), kolory gry „Kolory”, motyw planszy „Różowy papier”, kolor linii „Róż” w Skanie, kolory wyzwań, próby i testowa paleta w Diagnostyce, czerwona poświata błędu w Układzie. Pliki w `pakiet/` i zrzuty w `instalacja/` są gotowymi plikami w różu.

Stare nazwy (`--bg`, `--ink`, `--rose`, `--line`, `--card`, `--muted`, `--accent`, `--panel`, `--accent-ink`, `--cien-*`, `--r-*` …) zniknęły w Zamknięciu przejścia „układ”: pisz tylko nazwy z tej tabeli.

### Krój pisma

Jedna rodzina, **Sofia Sans** (Lettersoup, SIL OFL 1.1, `fonty/OFL-SofiaSans.txt`), w trzech szerokościach. Pliki są przycięte do łaciny z polskimi znakami (`pyftsubset`, woff2) i leżą w `fonty/`. Żadnych zewnętrznych fontów ani CDN w czasie działania.

| Token | Krój | Do czego |
|---|---|---|
| `--szeryf` | Sofia Sans Extra Condensed 800 | znak „Pracownia”, `h1`, nazwy dwóch głównych narzędzi, duże liczby (`.wynik`). Nazwa tokenu jest historyczna |
| `--waski` | Sofia Sans Condensed 700 | `h2`, zakładki, nazwy narzędzi w spisie i na kaflach, puste stany |
| `--bezszeryf` | Sofia Sans 400–700 | tekst, pola, przyciski, etykiety |

Jedna skala dla całej Pracowni:

| Token | px | Do czego |
|---|---|---|
| `--t-xs` | 14 | podpowiedzi pod polami, podpisy, stopka, liczby miarki. **Najmniejszy tekst w interfejsie** |
| `--t-s` | 15 | przyciski `.mala`, tabele, `.male`, `.seg` |
| `--t-m` | 17 | tekst, przyciski, `h3` (sekcja panelu), notka `.wstep` |
| `--t-l` | 19 | zakładki |
| `--t-xl` | 24 | nazwa na kaflu, tytuł pustego stanu |
| `--t-2xl` | 30 | `h2` (sekcja treści) |
| `--t-pasek` | 36 | `h1` w pasku narzędzia (30 poniżej 700 px) |
| `--t-3xl` | 52–84 | tylko `index.html`: znak i nazwy główne |
| `.wynik` | 40–60 | duża liczba wyniku |

- `h1` jest jeden na stronę i stoi w pasku: różowy, Extra Condensed 800, cały tytuł jednym krojem i kolorem. Tytuł w pasku jest równy nazwie wiersza w spisie.
- Sekcja treści to `h2` 30/700 Condensed z czarną linią 2 px nad nim. Sekcja w panelu ustawień to `h3` 17/700 Sofia Sans. Nie ma `h2` 24 px ani `h3` 15 i 19 px.
- Grubości: 400, 600, 700, 800. Extra Condensed tylko 800, Condensed tylko 700.
- Żadnego `font-size` poniżej 14 px w stylach stron. Wyjątki: treść wewnątrz płócien i podglądów (to praca użytkowniczki) i makiety cudzych aplikacji w `instalacja.html`.
- Wąskie kroje nie mają kursywy i nie piszemy `italic`. Liczba albo cena to `.wynik` lub `font:800 … var(--szeryf)`, etykieta („Look 1”, numer dnia) to `font:700 … var(--waski)`. (Alias `@font-face` z `font-style:italic` zostaje tylko do czasu, aż żadna strona nie ma już `italic`.)
- Eksport PNG rysowany na płótnie (karty w `kolory.html` i `wyzwanie.html`, lineup w `kolekcja.html`, opisy na moodboardzie) też jest w Sofia Sans: przed rysowaniem załaduj pliki z `fonty/` przez `FontFace`, inaczej Safari narysuje krój zastępczy. Bodoni Moda i Jost zostają w `fonty/` wyłącznie jako kroje do wyboru dla napisów użytkownika na moodboardzie. W interfejsie ich nie używaj.
- `drawImage` z wycinkiem źródła (9 argumentów): przytnij wycinek do `[0, szerokość] × [0, wysokość]` obrazu i tak samo przytnij cel. WebKit nie rysuje nic, gdy wycinek choć o ułamek piksela wychodzi poza obraz (Chromium przycina sam). Wzór: `rysujWycinek` w `portfolio.html`.

### Odstępy, kształty, ruch

- Odstępy co 4 px: `--o-1` 4 · `--o-2` 8 · `--o-3` 12 · `--o-4` 16 · `--o-5` 24 · `--o-6` 32 · `--o-7` 48 · `--o-8` 64 · `--o-9` 96.
- Promienie `--r-s`, `--r-m`, `--r-l`, `--r-pill` mają wartość 0. Wszystko jest prostokątne.
- Linie: 1,5 px (`--linia`) dla ramek i podziałów, 2 px czarna nad `h2` i kartą, 1 px różowa między wierszami tabel.
- Ruch: brak ruchu samoczynnego. Hover zmienia tło od razu (`--ruch-szybki` 60 ms), przyciski odwracają kolory. Przy `prefers-reduced-motion` wszystko się wyłącza samo.
- **Hover tylko pod `@media (hover:hover)`.** Na iPadzie palcem `:hover` zostaje na dotkniętym przycisku do następnego dotknięcia (różowy przycisk w spoczynku). Dotyk widzi `:active`, osobną regułę poza zapytaniem. Dotyczy `pracownia.css` i każdego `<style>` strony.
- Cel dotyku: `--dotyk` 44 px minimum. Wysokości przycisków są dwie: 48 (`.btn`) i 44 (`.btn.mala`, `.seg`, przyciski w pasku). Pole wyboru i radio w `<label>` mają całą etykietę jako cel 44 px (robi to CSS).

## Komponenty

### Pasek narzędzia
```html
<header class="pasek">
  <a class="wroc" href="./">Pracownia</a>
  <h1>Formy</h1>
  <p class="pasek-stan">Spódnica ołówkowa, EU 38</p>   <!-- opcjonalnie: Arkusz.stan('…') -->
  <div class="pasek-akcje">…</div>                     <!-- opcjonalnie: eksport -->
</header>
```
Jeden niski pasek na każdej stronie poza ekranem startowym: 56 px, przyklejony do górnej krawędzi (pod zegarem w trybie aplikacji też jest papier), tło i różowa linia na całą szerokość okna. Powrót to pogrubiony tekst z różowym podkreśleniem i strzałką rysowaną w CSS; tytuł oddziela od niego pionowa różowa kreska. Pasek nigdy się nie zawija: gdy brakuje miejsca, najpierw znika stan (poniżej 1000 px), potem „Więcej formatów” skraca się do „Więcej” (poniżej 900 px), na końcu tytuł dostaje wielokropek. Poniżej 700 px (Split View, telefon) `.pasek-akcje` schodzi do paska przy dolnej krawędzi; to ten sam DOM. Strony z własną nawigacją w środku (gra, lekcja) używają tego samego paska, a `a.wroc` prowadzi wtedy do listy. Gdy strona chowa pasek (`hidden`), notka znika razem z nim.

### Notka pierwszego uruchomienia
```html
<p class="wstep" data-wstep="formy">Wybierz model, wpisz wymiary i wyślij formę na A4.</p>
```
Stoi zaraz pod paskiem i wisi pod jego linią (blade różowe tło bez obramowania, tekst 17 px). `arkusz.js` dopisuje „Rozumiem”; dotknięcie zapisuje `{id: czas}` w `pracownia-wstepy` i chowa notkę na stałe. „O tym narzędziu” pokazuje ją znowu: ostatnia pozycja menu w pasku albo cichy przycisk w stopce. Jedno lub dwa zdania, najwyżej dwa wiersze przy 1180 px. Bez JS to zwykły akapit.

### Pasek eksportu i menu
```html
<div class="pasek-akcje">
  <button class="btn mala" type="button" data-wyslij>Wyślij PDF na A4</button>
  <details class="menu">
    <summary class="btn alt mala">Więcej<span class="dl"> formatów</span></summary>
    <div class="menu-lista">
      <button type="button" data-wyslij>Wyślij PDF w jednym arkuszu</button>
      <button type="button" data-wyslij>Wyślij SVG</button>
      <button type="button">Drukuj</button>
      <p>W oknie wybierz aplikację albo Zachowaj w Plikach.</p>
    </div>
  </details>
</div>
```
Eksport mieszka w pasku, nie na dnie kolumny. W pasku jest dokładnie jeden przycisk z najczęstszym plikiem i najwyżej jedno menu. Pozostałe formaty, druk i „Otwórz Procreate” są w menu. Pozycje menu mają 48 px, tekst do lewej, różową linię 1 px między sobą, bez cienia. `arkusz.js` zamyka menu po wyborze, po dotknięciu poza nim i po Escape; „O tym narzędziu” dopisuje sam na końcu menu w pasku. To samo `details.menu` „Więcej” służy przy wierszach (look, strona portfolio) zamiast rzędu cichych linków. Menu dorysowane skryptem: `Arkusz.menu(el)`.

Przycisk leżący **na** białym podglądzie (np. „Pełny podgląd”) ma klasę `.na-podgladzie`: biel, czarny tekst i ramka w obu trybach.

### Lista tablic w menu („Dodaj do tablicy”)
```html
<details class="menu bez-wyboru"><summary class="btn alt">Dodaj do tablicy</summary>
  <div class="menu-lista tablice-lista" role="group" aria-label="Tablice w Moodboardzie"></div></details>
<p class="male" hidden></p>   <!-- „Jest na tablicy „…”.” z linkiem „Otwórz tablicę” -->
```
To samo `details.menu`, a pozycja ma 64 px: miniatura tablicy 64 × 48 (bez miniatury biały prostokąt w proporcji formatu, „Nowa tablica” w przerywanej różowej ramce), nazwa i szary opis („A3 poziomo, 3 elementy”). Tablica, na której element już jest, jest wyłączona („Ten obraz już tu jest”). Przy jednej tablicy albo żadnej przycisk dodaje od razu, więc menu ma klasę `.bez-wyboru` (bez strzałki). Listę rysuje i przełącza `TablicaDodaj` (`ARCHITEKTURA.md` 4.20), wygląd jest w `pracownia.css` (8h); strona ustawia tylko miejsce listy (pod przyciskiem albo nad podglądem).

### Plik z Pakietu
Wiersz `article.poz`: miniatura prawdziwego pliku 48 px (próbki palety, obraz, w narzędziach też pierwsza strona PDF i mozaika ZIP; do tego czasu format pliku: „PSD”, „PDF” albo „Pędzel”, bez wersalików z CSS), nazwa ze znaczkiem „nowe”, pod nią format, rozmiar i „wysłano 9.12”, po prawej `.btn.alt.mala` „Wyślij do Procreate” / „Wyślij do Plików” (po wysyłce `.btn.cichy` „Wyślij jeszcze raz”). W wąskim panelu kafle `.kafle-pakietu`: miniatura z nazwą i stanem to jeden przycisk `.plik-kafel`. Niegotowy plik: „Przygotowuję N%”, potem „Gotowe. Dotknij jeszcze raz…”. Wstawia `Pakiet.wstaw` (`ARCHITEKTURA.md` 4.8), wygląd jest w `pracownia.css` (8g); strona daje tylko linię nad listą i koniec listy. Klasy `.poz`, `.plik-kafel` i `.kafle-pakietu` są zajęte przez ten komponent.

### Potwierdzenie i pytanie w miejscu
```js
if (!await Arkusz.potwierdz(btn, {pytanie: 'Usunąć kolekcję „Kreda i jedwab”?', tak: 'Usuń kolekcję'})) return;
const nazwa = await Arkusz.zapytaj(btn, {pytanie: 'Nazwa tablicy', wartosc: t.nazwa});   // null = Anuluj
Arkusz.pokazTekst(btn, {opis: 'Link do tego wzoru', tekst: url});                          // pole z „Kopiuj”
```
Zamiast `confirm()`, `prompt()` i `alert()`. Zaraz za kotwicą (przycisk albo wiersz; w rzędzie przycisków: pod rzędem) pojawia się `div.uwaga.potwierdz[role=alertdialog]`: pytanie, czarny przycisk z nazwą czynności („Usuń kolekcję”, nigdy „OK” ani „Tak”) i `.alt` „Zostaw”. Czarny jest tylko przycisk czynności. Fokus na „Zostaw”, Escape = „Zostaw”, otwarte jest jedno, kotwica jest na ten czas wyłączona, po zamknięciu fokus wraca na nią. Tekst pytania idzie przez `textContent` (nazwy pochodzą od użytkowniczki i z kopii).

### Podgląd i scena
```html
<div class="uklad">                <!-- .uklad.prawy: praca | 300 px; .uklad.trzy: 200 | praca | 280 -->
  <div class="panel">ustawienia</div>
  <div class="scena"><div class="podglad"><canvas …></canvas></div></div>
</div>
```
`.scena` to komórka podglądu, bezpośrednie dziecko `.uklad`. Od 900 px przykleja się pod paskiem i nie jest wyższa niż ekran. Poniżej 900 px staje się pierwsza, przyklejona pod paskiem, najwyżej 46% wysokości ekranu, z różową linią pod spodem. **W pionie zawsze najpierw podgląd, potem ustawienia**; podgląd nie zaczyna się niżej niż 200 px od góry (pasek narzędzi płótna wlicza się w te 200 px). `.scena > .podglad` to ramka płótna: biała w obu trybach, różowa linia, bez promienia. Treść wyższa niż scena przewija się w scenie (`overflow:auto`), nie nachodzi na panel. `.scena.pelna` ma prawdziwą wysokość (poziomo do dołu okna, pionowo 46%), a `.podglad` w niej wypełnia resztę miejsca (Formy).

### Próbka koloru
`<button class="kolor" type="button" style="background:#722F37" aria-label="Wino" aria-pressed="false"></button>`: kwadrat 44 × 44, ramka `--nitka-mocna`, bez promienia. Zaznaczona (`aria-pressed="true"`, `.on`): czarny obrys 2 px z odstępem. Działa na `button`, `a`, `label` i `i` (próbka do oglądania).

### Suwak z krokami
```html
<div class="suwak-krok">
  <button class="btn alt kwadrat" type="button" data-krok="-1" aria-label="Mniej"></button>
  <input type="range" min="0" max="360" step="1">
  <button class="btn alt kwadrat" type="button" data-krok="1" aria-label="Więcej"></button>
</div>
```
Tam, gdzie liczy się dokładność (obrót, rozmiar, siła, odstęp liter, kadr). Krok o `step` w dół i w górę, z `input` i `change`; obsługuje `arkusz.js` (dorysowane później: `Arkusz.kroki(el)`).

### Kwadrat (usuń wiersz)
`<button class="btn alt kwadrat" type="button" aria-label="Usuń tkaninę"></button>`: 44 × 44, pusty przycisk rysuje × w CSS. Zastępuje okrągłe „×” i `.x`.

### Znaczek stanu
`<span class="znaczek">nowe</span>`: ramka 1,5 px, 14/700, wysokość 24 px. `.znaczek.ok` (zieleń, „opanowane”), `.znaczek.nowe` (tło `--tiul`).

### Cele dotyku: drobne
- `.lista-linkow a`: każdy link na liście (źródła) jest wierszem 44 px.
- `.cel`: narzędzie pomocnicze, co najmniej 44 × 44, zawartość na środku; `td.cel > label` dla samotnego pola wyboru w tabeli.

### Przyciski
```html
<button class="btn" data-wyslij>Wyślij PNG</button>   <!-- główny: czarny, jeden w kadrze -->
<button class="btn alt">Zapisz paletę</button>        <!-- drugorzędny: czarna ramka -->
<button class="btn cichy">Wyczyść</button>            <!-- tekstowy z różowym podkreśleniem -->
<button class="btn mala">…</button>                   <!-- mniejszy, 44 px -->
<div class="przyciski">…</div>                        <!-- rząd przycisków -->
```
Hover (tylko mysz, `@media (hover:hover)`) i `:active` (dotyk): główny dostaje tło `--roz-linia` i czarny tekst, `.alt` i `.cichy` tło `--tiul`. Wyłączony: atrybut `disabled` (krycie 40%). Przycisk nigdy nie jest różowy w spoczynku.

**Jeden czarny przycisk w kadrze.** Gdy strona kończy się plikiem (Sylwetka, Wzory, Rysunek techniczny, Formy, Moodboard, Metki, Portfolio, Skan, Druk wykroju, Układ), czarny jest eksport w pasku, a wszystko niżej to `.alt` albo `.cichy`. Gdy główną czynnością jest dopisywanie (Kalendarz „Dodaj termin”, Plan kolekcji „Dodaj look”, Wymiary, Wycena, Pakiet), czarny zostaje ten przycisk, a eksport w pasku jest `.btn.alt.mala`. W otwartym potwierdzeniu czarny jest tylko przycisk czynności.

### Pola
`input[type=text|number|search|email|url|date]`, `select`, `textarea` są ostylowane globalnie: czarna ramka 1,5 px, białe tło, liczby tabelaryczne. Fokus: ramka i obwódka w `--fuksja`.
```html
<div class="pola">
  <label class="pole"><span>Obwód talii</span><input type="number" value="70" inputmode="decimal">podpowiedź pod polem</label>
</div>
```

### Suwak (palec i Apple Pencil)
`input[type=range]` jest ostylowany globalnie: czarny tor 2 px jak linia miarki, różowe wypełnienie do wartości, główka jako pionowa kreska (widać 4 px, pole chwytu 24 × 30 px, cała kontrolka 44 px wysokości).
```html
<label class="suwak"><span>Szerokość ramion <output>1,00</output></span>
  <input type="range" min="0.8" max="1.25" step="0.01"></label>
```
Wypełnienie toru do wartości:
```js
function wypelnij(r){ r.style.setProperty('--wypelnienie', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
document.querySelectorAll('input[type=range]').forEach(r => { wypelnij(r); r.addEventListener('input', () => wypelnij(r)); });
```

### Przełącznik segmentowy
Komórki w czarnej ramce, zaznaczona ma czarne tło. Ramki nachodzą na siebie, więc zawijanie do drugiego wiersza nie psuje siatki.
```html
<div class="seg" role="group" aria-label="Widok">
  <button aria-pressed="true">Przód</button><button aria-pressed="false">Tył</button><button aria-pressed="false">Bok</button>
</div>
```
Zaznaczenie: `aria-pressed="true"`, `aria-selected="true"`, `aria-checked="true"` albo klasa `.on`.

### Strefa pliku
Przerywana różowa ramka jak linia cięcia na wykroju.
```html
<label class="drop">Dotknij, aby wybrać zdjęcie<small>PNG lub JPG, zostaje na iPadzie</small>
  <input type="file" accept="image/*"></label>
```
Podczas przeciągania dodaj klasę `.nad`, tło zmienia się na `--tiul`.

### Zakładki
Zwykły tekst Condensed 19 px, pod całością różowa linia. Aktywna zakładka stoi na żółtej kredzie. To jedyne użycie żółci na stronie narzędzia.
```html
<div class="tabs" role="tablist">
  <button role="tab" aria-selected="true">Lista</button>
  <button role="tab" aria-selected="false">Fiszki</button>
</div>
```

### Karta, kafel, notatka, układ
```html
<div class="card">…</div>                  <!-- panel: czarna linia u góry, bez tła i ramki -->
<div class="uwaga"><b>Uwaga.</b> …</div>   <!-- notka: blade różowe tło, bez paska z boku -->
<div class="uklad">panel | podgląd</div>   <!-- od 900 px: ustawienia 320 px | praca, między nimi różowa linia -->
<div class="kafle">
  <a class="kafel" href="…"><svg …/><span><b>Tytuł</b><small>Co robi, jednym zdaniem.</small></span></a>
</div>
```
Kafle poza ekranem startowym to komórki tabeli z różowych linii, bez cieni i zaokrągleń. Zaznaczony kafel (`aria-pressed="true"`, `.on`): tło `--tiul`. Ikony w kafelkach: kontur w `--roz-linia`, akcent `.r` w `--atrament`. Lepiej niż ikona: miniatura prawdziwego wyniku.

Podglądy i płótna (`canvas`, rysunki SVG) zostają na białym tle `#fff`, także w trybie ciemnym, żeby kolory projektów były prawdziwe.

### Miarka (postęp)
Pasek postępu to miarka: czarna linia u góry, kreska co działkę, dłuższa co piątą, przebyta część jako różowy pasek, znacznik jako czarna pionowa kreska.
```html
<div class="tasma" style="--wartosc:.4" role="progressbar" aria-valuemin="0" aria-valuemax="30" aria-valuenow="12" aria-label="Postęp">
  <span class="tasma-liczby" aria-hidden="true"><i>0</i><i>5</i><i>10</i><i>15</i><i>20</i><i>25</i><i>30</i></span>
  <span class="tasma-szpilka" aria-hidden="true"></span>
</div>
```
`--wartosc` od 0 do 1. `--dzialki` (domyślnie 30) to liczba krótkich kresek; długa jest co piątą.

### Pusty stan
```html
<div class="pusto"><strong>Tu pojawi się paleta</strong>Najpierw wybierz zdjęcie.</div>
```
Przerywana różowa ramka. Pusty stan mówi, co zrobić, a nie że czegoś brakuje.

**Pusty wynik szukania** (filtr, szukanie): zawsze ten sam blok, nigdy po swojemu ani wcale:
```html
<div class="pusto"><strong>Nic nie pasuje</strong>Zmień słowo albo pokaż całą listę.
  <button class="btn alt mala" type="button">Pokaż wszystko</button></div>
```

### Komunikat (toast)
```html
<div class="toast" id="toast" role="status" aria-live="polite"></div>
```
Czarny prostokąt. Pokaż klasą `.on`, schowaj po ok. 2 s. Po wysyłce tekst daje `Aplikacje.komunikat(wynik, 'PNG')`: „Wysłano PNG”, „Pobieram PNG. Plik trafi do folderu Pobrane w Plikach.” (Safari jeszcze pyta o pobranie, więc toast nie twierdzi, że plik już jest), a po anulowaniu arkusza nic.

### Tabele, drobne
`table` ostylowane globalnie: nagłówek 700 z czarną linią 2 px, wiersze rozdzielone różową linią 1 px, liczby tabelaryczne (`td.liczba` wyrównuje do prawej). Tabela nie stoi w karcie. `.male`: drobny tekst drugorzędny. `.wynik`: duża liczba Extra Condensed. `.ukryj`: ukrycie. `.sr`: tylko dla czytnika ekranu.

### Zwijane: grupa opcji i „Szczegóły”
```html
<details class="grupa" open><summary>Krój i długość <span class="ile">trapezowy, mini</span></summary>…</details>
<details class="szczegoly"><summary>Szczegóły</summary><p class="male">OKLCH 62% 0,21 354</p></details>
```
`details.grupa`: zwijana grupa opcji w panelu (Wzory, Formy, Rysunek techniczny). Nagłówek to cały wiersz 44 px, różowa linia nad grupą, strzałka po prawej jak w menu, bieżący wybór szarym w `.ile` (do prawej) albo `small`; `h3` w `summary` też działa. `details.szczegoly`: zamknięte dane techniczne (OKLCH, progi kontrastu, kod dla innych programów), nagłówek 44 px. Tylko te dwie klasy; własne zwijane sekcje na stronach przenieś na nie.

### Znacznik trudności
`<span class="trud" aria-label="Trudność 2 z 3"><i class="on"></i><i class="on"></i><i></i></span>`: trzy kwadraty 10 px, pełne `.on` (Tkaniny, Szwy).

### Schowane i zajęte
- Atrybut `hidden` zawsze chowa element (`[hidden]{display:none!important}` w systemie), także `.btn`, pozycje menu i `.pasek-akcje`. Nie dopisuj na stronach własnych reguł `[hidden]`.
- Przy otwartym `Arkusz.potwierdz/zapytaj/pokazTekst` `<html>` ma `data-pyta`: inne czarne przyciski na stronie (eksport w pasku, „Dodaj look”) same wyglądają jak `.alt`, więc w kadrze czarny jest tylko przycisk pytania. Nie gaś ich skryptem.
- Pozycja menu w dwóch krokach (`Aplikacje.przyciskWysylki` w `details.menu`): menu zostaje otwarte, póki plik się robi (`aria-busy`) i póki czeka na drugie dotknięcie (`data-gotowy`, napis „Wyślij gotowy …”); zamyka się po wysyłce albo błędzie. Bez `stopPropagation` na stronach.

### Stare nazwy (usunięte w Zamknięciu przejścia „układ”)

Aliasy (`.naglowek`, `.top`, `.lead`, `.eyebrow`, `.btn.ghost/.secondary/.quiet/.primary`, `.empty`, `.toast.show/.pokaz`, `.drop.over`, stare tokeny, kursywa Sofii) i zgodność przyklejonych kolumn zniknęły z `pracownia.css`; żadna strona ich nie używa. Gdy przenosisz stary kod, zamień:

| Stare | Nowe |
|---|---|
| `header.naglowek > .top > a.wroc`, `h1`, `p.lead` | `header.pasek > a.wroc + h1 (+ p.pasek-stan + .pasek-akcje)`, pod nim `p.wstep[data-wstep]` |
| `header.ph` (Sylwetka), `#panel > h1` (Wzory), `.gra-pasek` (Gry) | `header.pasek` |
| eksport w karcie na końcu kolumny, `.eksport` | `.pasek-akcje` z jednym przyciskiem i `details.menu` |
| „Pobierz/Zapisz/Udostępnij/Eksportuj X” | „Wyślij X” + `data-wyslij` |
| własny toast po wysyłce | `toast(Aplikacje.komunikat(wynik, 'PNG'))` |
| własne `<a download>`, własne `navigator.share` | `Aplikacje.wyslijPlik` / `przyciskWysylki` |
| `confirm()`, własne bloki `.potwierdz`; `prompt()` | `Arkusz.potwierdz`; `Arkusz.zapytaj`, `Arkusz.pokazTekst` |
| rząd 3–5 cichych linków przy elemencie | jeden `details.menu` „Więcej” |
| `.x`, okrągłe „×” | `.btn.kwadrat` |
| okrągłe i 40-pikselowe próbki | `.kolor` |
| chipy filtrów | `.seg` |
| własna ramka i własne przyklejanie podglądu | `.scena > .podglad` w `.uklad` |

## Ekran startowy

`index.html` nie ma paska narzędzia ani belki reklamowej. Poziomo dwie kolumny: wąska (372 px, na iPadzie 1024 px 320 px) z dniem, szeroka ze spisem. Pionowo dzień leży w pasie u góry (do ok. 300 px), spis pod nim, a inspiracja dnia i zdanie o instalacji schodzą pod spis.

**Pierwszy ekran.** W obu orientacjach 1180 × 820 i 820 × 1180 (także 1024 × 768) bez przewijania widać: wyzwanie dnia, pole szukania, całe „Wróć do pracy” (trzy wiersze albo zaproszenie), cztery przypięte narzędzia i co najmniej cztery wiersze spisu. Tego pilnuj przy każdej zmianie (test: `../pracownia-plany/uklad-dowody/B8/test_b8.py`, uruchamiany `../pracownia-plany/.venv/bin/python`).

**Spis, od góry:**

1. **Szukanie**: zwykłe `input[type=search]` 48 px (pismo 17 px, Safari nie powiększa strony), przyklejone u góry spisu. Filtruje przy pisaniu po nazwie, opisie i `data-szukaj` (synonimy wiersza), bez polskich znaków i wielkości liter, wszystkie słowa muszą pasować. W trakcie szukania znikają „Wróć do pracy”, nazwy sekcji i stopka: zostaje płaska lista trafień. Pusty wynik: `.pusto` „Nic nie pasuje” z „Pokaż wszystko”. Osiem stron bez własnego wiersza (Podgląd wzoru, Paleta ze zdjęcia, Kalkulator płótna, Tabela rozmiarów, Zestawienie kolekcji, Wyzwanie dnia, Nowości, Diagnostyka) stoi w DOM jako `a.kafel[hidden][data-tylko-szukanie]` i pokazuje się tylko w wynikach, z adresem gospodarza.
2. **Wróć do pracy**: trzy ostatnio zmienione obiekty (nie narzędzia) z `Ostatnie.lista(3)`: nazwa, narzędzie i stan („Plan kolekcji, 3 looki”), kiedy, miniatura (a bez niej rysunek narzędzia). Dotknięcie otwiera narzędzie na tym obiekcie (`#otworz=<id>`, `#o=…`, `wznow` z Teczki). Bez niczego zapisanego: jedno zaproszenie 72 px „Zacznij od sylwetki.” z linkiem „Jak zainstalować pędzle i aplikację”.
3. **Przypięte**: najwyżej cztery wiersze 72 px z dużą różową nazwą (nazwa dłuższa niż 13 znaków jest mniejsza, `data-dluga`). Domyślnie Sylwetka, Wzory, Rysunek techniczny, Formy. Przypięty wiersz znika ze swojej grupy. „Ułóż spis” (na marginesie sekcji) włącza tryb, w którym cały wiersz jest przełącznikiem z napisem „Przypnij” albo „Odepnij”, a pole szukania zamienia się w zdanie i czarne „Gotowe”. Piąte przypięcie jest zablokowane ze zdaniem „Odepnij jedno, żeby przypiąć kolejne.” Stan: `pracownia-start`.
4. **Pięć grup, 27 wierszy**, nazwa grupy na marginesie (przyklejona pod szukaniem do końca swojej grupy):

| Grupa | Wiersze (w tej kolejności) |
|---|---|
| Rysunek i kolor | Sylwetka, Rysunek techniczny, Skan szkicu, Wzory, Kolory |
| Krój i szyj | Formy, Układ na tkaninie, Druk wykroju na A4, Wymiary, Tkaniny, Szwy i wykończenia, Przeliczniki |
| Kolekcja | Inspiracje, Moodboard, Plan kolekcji, Portfolio, Wycena modelu, Metki, Kalendarz |
| Nauka | Ilustracja modowa, Plan na 30 dni, Słownik mody, Gry |
| Pliki i iPad | Teczka, Pakiet na iPada, Kopia zapasowa, Jak zainstalować |

5. **Stopka spisu**: ciche linki „Nowości” i „Coś nie działa” (Diagnostyka), 44 px, a przy prawej krawędzi „Kolor Pracowni” z `.seg` „Róż” / „Tiffany” (próbka koloru w przycisku). W trakcie szukania stopka znika.

**Wiersz** ma co najmniej 48 px: nazwa, opis w jednym zdaniu (do ok. 60 znaków), formaty (tylko PNG, PDF, PSD, SVG; w pionie i na iPadzie 1024 px tylko w przypiętych), próbka. **Próbka to prawdziwa wartość z prawdziwego źródła albo rysunek**, nigdy przykład ani zero udające wynik: Plan kolekcji „3 looki” i paleta bieżącej kolekcji, miniatura bieżącej tablicy, „9 stron”, „2 wyceny”, „biust 90, talia 70, biodra 98” (tylko gdy są wszystkie trzy), próbki ostatniej palety, „0,8 m”, nazwa marki na metce, „12 z 179”, liczba plików w Teczce, stan Pakietu („50 plików”, „pobrane 12 z 50”, „2 do zaktualizowania” tylko dla pobranych), data kopii, najbliższy termin. Liczniki postępu („0 z 30”, „0 z 10 lekcji”) i stałe wyniki narzędzia („5/8" = 1,59 cm”, „179 haseł”) są prawdziwe także przy zerze. Wartości liczy `ostatnie.js` (`Ostatnie.liczniki()`) i moduły z ich własnych kluczy; wiersze rysują się od razu, wartości dopisują się po odczycie. Po powrocie gestem cofania (`pageshow` z `persisted`) wszystko liczy się od nowa.
```html
<a class="kafel" href="nowe.html" data-id="nowe" data-szukaj="synonimy po spacji">
  <span><b>Nazwa</b><small>Co robi, jednym zdaniem do ok. 60 znaków.</small></span>
  <span class="pliki"><i>PNG</i></span>
  <span class="probka" data-probka="nowe">rysunek w kresce .m (róż) / .k (czerń) albo krótka liczba</span>
  <span class="przypnij" aria-hidden="true"></span>
</a>
```
Wiersze składa skrypt spoza repo (`../pracownia-plany/uklad-dowody/B8/buduj_index.py`); przy ręcznej zmianie `index.html` zachowaj ten kształt, bo na `data-id` i `data-probka` wiszą przypinanie, szukanie i wartości.

**Lewa kolumna**, od góry: znak „Pracownia”, wyzwanie dnia (jedyna żółć na ekranie, kolor dnia jako pasek przy prawej krawędzi), plan na 30 dni z miarką, postępy (`Postepy.wstaw`), zdania tylko wtedy, gdy trzeba (kopia starsza niż 7 dni: `Kopia.przypomnienie`; nowości od ostatniej wizyty: `Nowosci.wstaw`, nigdy przy pierwszym uruchomieniu), najbliższe terminy (`Kalendarz.najblizsze`, 3 poziomo, 2 pionowo; poziomo skrypt zdejmuje terminy, dopóki rysunek wykroju ma mniej niż 72 px), inspiracja dnia, skróty „Otwórz w”, zdanie z linkiem „Jak zainstalować”, na dole rysunek wykroju.

**Powrót**: przy `pagehide` start zapisuje `scrollY` w `sessionStorage['pracownia-start-przewin']` i po powrocie z innej strony Pracowni wraca na tę pozycję.

Nowy plik na ekranie startowym dopisuj do `PLIKI` w `sw.js` w tym samym commicie: brakujący plik na liście przerywa instalację całej pamięci offline.

## Jedyny głośny element

**Rysunek wykroju**: przód i tył spódnicy nachodzące na siebie, w trzech rodzajach kreski (ciągła, przerywana, kreska-kropka dla rozmiarów 36, 38, 40), z nitką prostą i numerami części. Stoi na dole lewej kolumny ekranu startowego (poziomo) i znika pod jej krawędzią; w pionie go nie ma. Bez niego układ zamienia się w suchą tabelkę, więc go nie usuwaj. Na stronach narzędzi może się pojawić w pustym stanie, w kresce `--roz-linia`.

Drugi, cichy motyw to **miarka** jako pasek postępu (`.tasma`) i główka suwaka.

## Tak / nie

Tak:
- Róż jako tusz: linie, znak, rysunki, podkreślenia linków, duże nazwy. Nigdy jako tło strony ani wypełnienie przycisku w spoczynku.
- `#FF2E93` (`--roz-linia`) tylko na liniach i tekście od 24 px. Mniejszy różowy tekst zawsze w `--fuksja` (`#D6006E`). To samo w kolorze tiffany: `#0E9A94` od 24 px, mniejszy tekst `#007A75`.
- Przycisk główny jest czarny. Jeden na grupę, reszta `.alt` albo `.cichy`.
- Żółta kreda raz na ekran: wyzwanie dnia na starcie, aktywna zakładka na stronie narzędzia.
- Prawdziwy wynik narzędzia zamiast ikony.
- Wszystko, co się dotyka, ma co najmniej 44 px. Fokus z klawiatury jest widoczny (robi to CSS, nie wyłączaj go).

Nie:
- Żadnych gradientów (także „satyny”), cieni i zaokrągleń.
- Żadnego paska z jednej strony pola (gruby `border-left` przy notce, karcie, wybranej pozycji menu): wyróżnia tło `--tiul`, pełna linia albo słowo. Kreska oddzielająca nazwę w pasku to linia podziału, nie pasek.
- Żadnej żółci w więcej niż jednym miejscu na ekranie.
- Żadnych etykiet WIELKIMI LITERAMI z rozstrzelonymi literami nad nagłówkami. Skróty formatów (PNG, PDF) to nie etykiety.
- Żadnych ciągów „A · B · C” w interfejsie. Pisz zdaniem albo przecinkami.
- Żadnej strzałki „→” doklejanej do przycisków i linków.
- Żadnego wyróżniania jednego słowa w nagłówku kursywą lub kolorem.
- Żadnych numerów 01 / 02 / 03, chyba że treść naprawdę jest kolejnością (np. dni planu).
- Żadnych nowych kolorów poza tokenami. Żadnych emoji w interfejsie.
- Żadnego ruchu samoczynnego i animacji wejścia.
- Żadnych zewnętrznych zasobów w czasie działania (fonty, skrypty, obrazy). Wszystko lokalnie i w `sw.js`.
- Żadnych imion ani danych osobowych w plikach (repozytorium jest publiczne).
- Żadnych okien systemowych `confirm()`, `prompt()`, `alert()`: zawsze `Arkusz.potwierdz`, `Arkusz.zapytaj`, `Arkusz.pokazTekst`.
- Żadnego „Pobierz …” wpisanego na stałe w przycisku: przycisk mówi „Wyślij …” z `data-wyslij`, a `Aplikacje.etykiety()` sam zmienia go na „Pobierz …” tam, gdzie nie ma arkusza udostępniania.
- Żadnego `:hover` poza `@media (hover:hover)`, żadnego tekstu poniżej 14 px.

## Teksty

- Po polsku, zdania od wielkiej litery, bez wielkich liter w środku („Tabela rozmiarów”, nie „Tabela Rozmiarów”).
- Zwykłe czasowniki w trybie rozkazującym na przyciskach: „Wyślij PNG”, „Dodaj rysunek”, „Wyczyść postęp”. Nie „Zatwierdź”, nie „OK”.
- Ta sama czynność ma tę samą nazwę wszędzie: przycisk, komunikat, podpowiedź.

### Czasowniki dla plików

| Czynność | Czasownik | Mechanizm | Komunikat |
|---|---|---|---|
| plik wychodzi z Pracowni (arkusz udostępniania; w nim także „Zachowaj w Plikach”) | **Wyślij** | `Aplikacje.wyslijPlik` (albo `przyciskWysylki`, gdy plik powstaje po `await`) | „Wysłano PNG”; po anulowaniu cisza |
| to samo na komputerze bez arkusza | **Pobierz** (podmienia `Aplikacje.etykiety()`, nigdy na stałe) | ten sam przycisk | „Pobieram PNG. Plik trafi do folderu Pobrane w Plikach.” (Safari jeszcze pyta o pobranie, więc toast nie twierdzi, że plik już jest) |
| zapis wewnątrz Pracowni (paleta, rysunek, profil, tablica) | **Zapisz** | localStorage, IndexedDB | „Zapisano paletę” |
| schowek | **Kopiuj** | `navigator.clipboard` | „Skopiowano kod” |
| druk | **Drukuj** | `window.print()` | bez komunikatu |
| ponowna wysyłka z Teczki | **Wyślij jeszcze raz** | `wyslijPlik` | „Wysłano …” |

Zakazane na przyciskach: „Eksportuj”, „Udostępnij”, „Zapisz PNG/PDF/CSV/ZIP” (plik to nie zapis), „Pobierz …” wpisane na stałe, „Do Procreate” bez czasownika, „Zapisz w Plikach” jako osobny przycisk (to pozycja w arkuszu).

Napis według celu: „Wyślij” + co + format albo „Wyślij do” + aplikacja, gdy plik otwiera tylko ona.

| Cel | Napis | Plik |
|---|---|---|
| obraz | „Wyślij PNG”, „Wyślij SVG” | `.png`, `.svg` |
| Procreate, warstwy | „Wyślij PSD do Procreate” | `.psd` |
| Procreate, paleta | „Wyślij paletę Procreate do Plików”, jak pędzel: Procreate nie ma `.swatches` w arkuszu, plik idzie do Plików, a dotknięcie go tam dodaje paletę; toast z `Aplikacje.komunikat(w, co, plik)` | `.swatches` |
| pędzle (Pakiet) | „Wyślij do Plików”: Procreate nie ma pędzli w arkuszu, więc plik idzie do Plików, a dotknięcie go tam wgrywa pędzel do aktywnej biblioteki | `.brushset`, `.brush` |
| Procreate, pędzel ze wzoru | „Wyślij pędzel do Plików” (w oknie Zachowaj w Plikach, potem dotknięcie pliku w Plikach) | `.brush` |
| Affinity, Photoshop, paleta | „Wyślij paletę Affinity do Plików” (Affinity nie ma .ase w arkuszu; import w Affinity: Swatches, Import Palette…) | `.ase` |
| druk w domu | „Wyślij PDF na A4” | `.pdf` |
| drukarnia, ploter | „Wyślij PDF w jednym arkuszu” | `.pdf` |
| Goodnotes (Pakiet, tylko planer) | „Wyślij do Goodnotes” | `.pdf` |
| PDF do czytania (Pakiet: ściągi, katalogi) | „Wyślij do Plików”: w oknie „Zachowaj w Plikach” albo „Książki” | `.pdf` |
| Kalendarz iPada | „Wyślij do Kalendarza” | `.ics` |
| arkusz kalkulacyjny | „Wyślij CSV” | `.csv` |
| wiele plików | „Wyślij ZIP” | `.zip` |
| kopia zapasowa | „Zrób kopię” (jedyny wyjątek, tylko `kopia.html`) | `.zip` |
| plik robiony po `await` | krok 1 ten sam napis, w trakcie „Przygotowuję…”, krok 2 „Wyślij gotowy PNG” | jak wyżej |

Objaśnienie „W oknie wybierz aplikację albo Zachowaj w Plikach.” raz na stronę: w menu „Więcej formatów” albo w notce `.wstep`, nie pod każdym przyciskiem.

### Słownik nazw

- Narzędzia nazywamy jak w spisie: „Sylwetka”, „Wzory”, „Rysunek techniczny”, „Formy”, „Wymiary” (nie „Pomiary”), „Kolory”, „Metki”, „Pakiet na iPada”, „Druk wykroju na A4”.
- „Lineup” to plansza looków kolekcji; „tablica” to jeden moodboard.
- „Forma” to konstrukcja z wymiarów (Formy), „wzór” to deseń tkaniny (Wzory), „wykrój” to gotowy plik do druku i krojenia (Druk wykroju). „Tkanina” obejmuje też dzianiny.
- „Zapisane” to lista rzeczy zapisanych w Pracowni (palety, rysunki).
- Na dotyk mówimy „Dotknij”, nigdy „Stuknij” ani „Kliknij”.
- Opis narzędzia w spisie: jedno zdanie, rzeczowo, co dostaniesz. Bez sloganów.
- Notka `.wstep` pod paskiem: co zrobisz i co dostaniesz, jedno lub dwa zdania, najwyżej dwa wiersze przy 1180 px.
- Błąd mówi, co się stało i jak to naprawić: „Ten plik to nie obraz. Wybierz PNG albo JPG.” Bez przepraszania.
- Pusty stan zaprasza do działania: „Najpierw wybierz zdjęcie.”
- Zwracamy się na „ty”, rzeczowo, bez wykrzykników.
