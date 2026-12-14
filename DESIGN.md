# Pracownia: zasady wyglądu („Arkusz nocą”)

To jest przewodnik dla każdego, kto dodaje albo poprawia stronę w Pracowni. Cały wygląd jest w `pracownia.css`. Strona podpina ten plik i używa klas opisanych niżej. Własny `<style>` na stronie jest tylko na układ specyficzny dla narzędzia (np. siatka podglądu), nigdy na nowe kolory, kroje pisma ani nowe wersje przycisków.

**Arkusz nocą** (redesign 2026, wersja 2 „Arkusza”): pracownia wieczorem. Tło nocne z kropkową siatką jak papier konstrukcyjny, zaokrąglone tafle, róż nitki na liniach, piktogramach i nagłówkach, fuksja na kapsułach, żółta kreda raz na ekran. Wzorce iPadOS: pływający pasek kart, listy grupowane, kapsuły, kontrolki segmentowe, arkusz z „Anuluj” i „Utwórz”, panel inspektora. Wyróżnik: **sześć etapów** pracy nad lookiem, każdy z własnym rodzajem linii. Zamiast ikon nadal pokazujemy prawdziwy wynik narzędzia, gdy się da: sylwetkę, raport pepitki, formę, próbki palety.

Stan przejścia: faza 1 (fundament) jest w `pracownia.css`: tokeny, przemalowane stare klasy i nowe komponenty (sekcja 15). Strony mają jeszcze stary układ (`header.pasek`, `.uklad`), przebudowa idzie w fazach 2 i 3; stare klasy działają i wyglądają już po nowemu. Nowy kod używa nowych tokenów i komponentów.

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
<meta name="theme-color" content="#F2F2F5" media="(prefers-color-scheme: light)">   <!-- strony sprzed przebudowy mają jeszcze #FFFFFF -->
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

Każdy nowy plik (także z `vendor/`) dodaj do git i dopisz do `PLIKI` w `sw.js` (`python3 dev/zbuduj_sw.py --pisz`). `WERSJA` podbija tylko integrator przed wydaniem. Nową stronę dopisz też jako wiersz spisu na `index.html` (patrz „Ekran startowy”).


## Tokeny

Używaj zmiennych, nie wpisuj kolorów na sztywno. Tryb ciemny (wzór z makiet) i jasny (ten sam zestaw ról) działają według ustawienia systemu (`prefers-color-scheme`) oraz `data-theme="dark"|"light"` na `<html>`. Oba muszą działać.

### Kolor

| Token | Jasny | Ciemny | Do czego |
|---|---|---|---|
| `--tlo` | `#F2F2F5` | `#15161B` | tło strony z kropkową siatką (robi `body`) |
| `--tlo-kropka` | `#D4D4DA` | `#2C2D36` | kropki siatki |
| `--karta` | `#FFFFFF` | `#1E1F26` | tafla, lista grupowana, inspektor, arkusz, pola |
| `--karta-2` | `#F4F4F6` | `#2A2B33` | wciśnięty wiersz, wnętrze tafli |
| `--rama` | `#E3E3E8` | `#2E2F38` | linie między wierszami, obrys tafli, podziały |
| `--rama-mocna` | `#C9C9D0` | `#3A3B45` | obrys pól, przerywana ramka pustego stanu |
| `--pole-tlo` | szary 12% | szary 24% | szukanie, tło segmentu, kapsuła drugorzędna |
| `--segment-wybrany` | `#FFFFFF` | `#5B5C66` | zaznaczona opcja segmentu |
| `--szklo` | biel 90% | `#282932` 92% | pływający pasek kart (z rozmyciem tła) |
| `--tekst` | `#141414` | `#FFFFFF` | tekst |
| `--tekst-2` | `#5B5B66` | `#A1A1AA` | opis, podpis |
| `--tekst-3` | `#8A8B95` | `#6B6C76` | tylko strzałki wierszy i znaki pomocnicze, nigdy treść |
| `--akcent` | `#FF2E93` | `#FF5CA8` | róż nitki: linie, linie etapów, piktogramy, nagłówki **od 24 px** |
| `--akcent-tekst` | `#D6006E` | `#FF5CA8` | akcent w tekście poniżej 24 px, fokus, link powrotu |
| `--akcent-tlo` | `#FFE1EF` | `#3A1B2B` | zaznaczony wiersz, włączony zeton, notka |
| `--przycisk` | `#D6006E` | `#D6006E` | fuksja: kapsuła główna, bieżąca karta |
| `--przycisk-wcisniety` | `#A80055` | `#A80055` | `:active` i hover kapsuły |
| `--na-przycisku` | `#FFFFFF` | `#FFFFFF` | tekst na kapsule (5:1) |
| `--kreda-zolta`, `--na-kredzie` | `#FFE14A`, `#141414` | jw. | **jeden akcent na ekran**: wyzwanie |
| `--zielen`, `--zielen-tlo` | `#2F6B4C`, `#DDEFE4` | `#8FD1A9`, `#1C3327` | tylko stan „zrobione / opanowane” |
| `--blad` | `#C4001A` | `#FF8FA3` | błędy |
| `--zaslona` | czerń 28% | czerń 45% | tło pod arkuszem |
| `--cien-arkusz` | miękki | miękki | **jedyny cień**: arkusz (modal) |
| `--fokus` | obwódka `--akcent-tekst` | jw. | `box-shadow` fokusu z klawiatury |

Tusz na płótnie bez zmian: `--plotno-linia` (`#FF2E93`), `--plotno-fuksja` (`#D6006E`), `--plotno-tiul` (`#FFE1EF`), `--plotno-jasny` (`#FFB0D3`), `--plotno-noc-linia` (`#FF5CA8`), `--plotno-noc-tiul` (`#3A1B2B`). Są takie same w obu trybach, bo **płótna i podglądy zostają białe** (`#fff`). Rysunek na płótnie bierze je przez `Kolor.plotno()` w chwili rysowania (`ARCHITEKTURA.md` 4.1b); CSS rysunku na białym podglądzie pisze `var(--plotno-…)`.

**Stare nazwy** (strony sprzed redesignu) wskazują na nowe i przemalowują się same: `--papier`→`--tlo`, `--biel`→`--karta`, `--tiul`/`--satyna-jasna`→`--akcent-tlo`, `--nitka`→`--rama` (podziały są teraz szare, róż zostaje dla linii etapów i rysunków), `--nitka-mocna`→`--rama-mocna`, `--atrament`→`--tekst`, `--atrament-2`→`--tekst-2`, `--roz-linia`→`--akcent`, `--fuksja`→`--akcent-tekst`, `--szeryf`→`--naglowek`, `--bezszeryf`→`--tekstowy`, `--ruch`→`--t-szybki`, `--krzywa`→`--k-wyjscie`. W nowym kodzie pisz tylko nowe nazwy.

### Kolor aplikacji: róż albo tiffany

Każdy iPad ma swój kolor Pracowni: róż (domyślny) albo tiffany. Wybór jest ustawieniem urządzenia (`pracownia-kolor`, poza kopią), przełącznik „Kolor Pracowni” stoi w stopce spisu na ekranie startowym (w fazie 2: Szuflada), a `…/pracownia/?kolor=tiffany` (albo `?kolor=roz`) ustawia go z adresu. `kolor.js` wpisuje `data-kolor="tiffany"` na `<html>` (róż = brak atrybutu), a `pracownia.css` podmienia wtedy tylko akcent i wypełnienie kapsuły:

| Token | Tiffany jasny | Tiffany ciemny |
|---|---|---|
| `--akcent` | `#0E9A94` (3,46:1 na bieli, jak `#FF2E93`) | `#81D8D0` |
| `--akcent-tekst` | `#007A75` (5,2:1, jak `#D6006E`) | `#81D8D0` |
| `--akcent-tlo` | `#D5F3EF` | `#123B39` |
| `--przycisk`, `--przycisk-wcisniety` | `#007A75`, `#005F5B` | jak jasny |
| `--plotno-linia`, `--plotno-fuksja`, `--plotno-tiul`, `--plotno-jasny` | `#0E9A94`, `#007A75`, `#D5F3EF`, `#9FE0D9` | jak jasny |
| `--plotno-noc-linia`, `--plotno-noc-tiul` | `#81D8D0`, `#123B39` | jak jasny |

Żółć, zieleń, czerwień błędu, tła i tekst są wspólne. Tekst w akcencie poniżej 24 px to zawsze `--akcent-tekst`, nigdy `--akcent` w trybie jasnym. Prawdziwy Tiffany `#81D8D0` jest tłem ikony (`ikony/*-tiffany.png`) i akcentem w trybie ciemnym; na bieli ma 1,7:1, więc nie stoi tam jako linia ani tekst.

Akcent nigdy nie jest wpisany na sztywno: CSS bierze tokeny, płótno `Kolor.plotno()`. Róż zostaje różem tylko tam, gdzie jest treścią, a nie barwą aplikacji: nazwane kolory i palety (słownik kolorów, „Pastele”, wzory i motywy we Wzorach, kolory tekstu, szpilek i tkanin na moodboardzie, „pudrowy róż” jako pierwszy kolor w polach wyboru, domyślne kolory metki w Metkach), kolory gry „Kolory”, motyw planszy „Różowy papier”, kolor linii „Róż” w Skanie, kolory wyzwań, próby i testowa paleta w Diagnostyce, czerwona poświata błędu w Układzie. Pliki w `pakiet/` i zrzuty w `instalacja/` są gotowymi plikami w różu.

### Krój pisma

| Token | Krój | Do czego |
|---|---|---|
| `--naglowek` | Sofia Sans Extra Condensed 800 (Lettersoup, SIL OFL 1.1, `fonty/OFL-SofiaSans.txt`, lokalnie w `fonty/`, plik zmienny z polskimi znakami) | tytuł ekranu i narzędzia, tytuł tafli, nazwy na kaflach, duże liczby (`.wynik`) |
| `--tekstowy` | systemowy: SF na iPadzie (`-apple-system`), drugi wybór Sofia Sans (lokalnie) | cały tekst, pola, kapsuły, etykiety |
| `--waski` | Sofia Sans Condensed 700 | tylko stare `h2` i stare kafle do czasu przebudowy |

Żadnych zewnętrznych fontów ani CDN w czasie działania.

| Token | px | Do czego |
|---|---|---|
| `--t-xs` | 14 | podpis, podpowiedź, nagłówek sekcji inspektora, stopka. **Najmniejszy tekst w interfejsie** (makiety mają 13 px: w kodzie zawsze 14) |
| `--t-s` | 15 | wiersz listy, segment, zeton, kapsuła `.mala`, tabele |
| `--t-m` | 17 | tekst, pola, kapsuły, pasek arkusza |
| `--t-l`, `--t-xl` | 19, 24 | stare zakładki; tytuł pustego stanu i nazwa na kaflu |
| `--t-tytul` | 34 | tytuł tafli i sekcji (`.tafla-tytul`, `.lg-tytul`), Extra Condensed 800 w `--akcent` |
| `--t-ekran` | 56–68 | tytuł ekranu i narzędzia (`.tytul-ekranu`, `.nn-tytul h1`), Extra Condensed 800 w `--akcent` |
| `--t-2xl`, `--t-pasek`, `--t-3xl`, `--t-hero` | 30, 36, 52–84, 96–150 | tylko stare strony (`h2`, `header.pasek h1`, dzisiejszy `index.html`) |

- Jeden tytuł na ekran, cały jednym krojem i kolorem, bez wyróżniania jednego słowa.
- Grubości: tekst 400, 500, 600; nagłówki 800. Bez kursywy w wąskich krojach.
- Żadnego `font-size` poniżej 14 px w stylach stron. Wyjątki: treść wewnątrz płócien i podglądów (to praca użytkowniczki) i makiety cudzych aplikacji w `instalacja.html`.
- Eksport PNG rysowany na płótnie (karty w `kolory.html` i `wyzwanie.html`, lineup w `kolekcja.html`, opisy na moodboardzie) jest w Sofia Sans: przed rysowaniem załaduj pliki z `fonty/` przez `FontFace`, inaczej Safari narysuje krój zastępczy. Systemowego SF nie rysujemy na płótnie (wynik ma wyglądać tak samo na każdym urządzeniu). Bodoni Moda i Jost zostają w `fonty/` wyłącznie jako kroje do wyboru dla napisów użytkownika na moodboardzie.
- `drawImage` z wycinkiem źródła (9 argumentów): przytnij wycinek do `[0, szerokość] × [0, wysokość]` obrazu i tak samo przytnij cel. Wzór: `rysujWycinek` w `portfolio.html`.

### Odstępy, promienie, cień

- Odstępy co 4 px: `--o-1` 4 · `--o-2` 8 · `--o-3` 12 · `--o-4` 16 · `--o-5` 24 · `--o-6` 32 · `--o-7` 48 · `--o-8` 64 · `--o-9` 96. Między taflami 18 px (jak w makietach) albo `--o-4`.
- Promienie: `--r-male` 6 (miniatura w wierszu, próbka koloru), `--r-pole` 10 (pole, segment, notka), `--r-karta` 12 (tafla, lista grupowana, inspektor, ramka płótna, menu), `--r-arkusz` 16 (arkusz), `--r-kapsula` pełny (kapsuła, zeton, pasek kart, znaczek).
- Linie: 1 px `--rama` między wierszami i wokół tafli, 1,5 px przerywana dla strefy pliku i pustego stanu, linie etapów według tabeli niżej.
- Cień: tylko `--cien-arkusz` pod arkuszem (modal). Tafle, menu, kapsuły, toast: bez cienia.
- Cel dotyku: `--dotyk` 44 px minimum, kapsuła `--przycisk-h` 48 px (`.mala` 44). Gdzie element jest niższy (pigułka segmentu 38 px, zeton 34 px, karta w pasku 40 px), cel dotyku dopełnia niewidoczne `::after` do 44 px; nie zdejmuj go.
- **Hover tylko pod `@media (hover:hover)`.** Na iPadzie palcem `:hover` zostaje na dotkniętym przycisku. Dotyk widzi `:active`.

### Sześć etapów

Etap mówi, gdzie w drodze od pomysłu do pokazu jest look albo narzędzie. Każdy etap ma własny rodzaj linii, zawsze w jednym kolorze `--akcent`. Rodzaj linii jest jedyną różnicą, więc rozróżnia je też osoba, która nie widzi różnicy kolorów.

| Etap | Klasa | Linia | Narzędzia (mapa w planie redesignu) |
|---|---|---|---|
| 1 Pomysł | `.etap-1` | ciągła 3 px | Inspiracje, Moodboard, Kolory, Wzory |
| 2 Rysunek | `.etap-2` | kreskowana 3 px | Sylwetka, Skan szkicu, Rysunek techniczny |
| 3 Materiał | `.etap-3` | kropkowana 4 px | Tkaniny, Szwy |
| 4 Forma | `.etap-4` | podwójna 6 px | Wymiary, Formy, Układ, Druk A4, Projektor |
| 5 Przymiarka | `.etap-5` | kreskowana 2 px | Przymierzalnia 3D (widok looku) |
| 6 Pokaz | `.etap-6` | ciągła 6 px | Plan kolekcji, Wycena, Metki, Portfolio |

- Klasa `.etap-N` ustawia `--etap-styl` i `--etap-gr` (dziedziczone). Czytają je `.linia-etapu` i `.scieg`; własny element pisze `border-top: var(--etap-gr) var(--etap-styl) var(--akcent)`.
- Etap jeszcze niezaczęty: ta sama linia w `--rama-mocna` (`.linia-etapu.przyszly`). Etap zrobiony nie zmienia koloru: postęp pokazuje długość przeszytej linii (ścieg).
- Linie etapów nie są ozdobą: stoją w nagłówku narzędzia, na pasku postępu looku i w zakładkach etapów. Nie rysuj ich jako ramek tafli.
- `kolekcja.html` ma własną klasę `.etap` (przycisk etapu w looku, bez cyfry): to inna rzecz.

### Ruch

Wzór: `../pracownia-plany/redesign/motion-plan.md`. Tokeny: `--t-dotyk` 100 ms, `--t-szybki` 160, `--t-sredni` 240, `--t-panel` 360, `--t-scieg` 320; krzywe `--k-wyjscie` (wejścia), `--k-ruch` (z A do B), `--k-zejscie` (zamykanie), `--k-scieg` (liniowo), `--k-sprezyna` (karb, arkusz, upuszczenie), `--k-sprezyna-zywa` (tylko „Etap zaliczony”).

- Nic w zwykłej pracy nie trwa dłużej niż 400 ms. Animujemy tylko `transform` i `opacity`.
- Wciśnięcie kapsuły, karty i wiersza: skala 0,97 w `--t-dotyk`, powrót `--t-szybki` (robi CSS).
- Bez ruchu na płótnie, pod rysikiem, przy przeciąganiu (1:1), w długich listach i w liczbach z pieniędzmi i wymiarami. Bez animacji wejścia całych ekranów poza tym, co opisuje plan ruchu (ścieg przy pierwszym wejściu dnia, arkusz, karb).
- **Ograniczony ruch** (`prefers-reduced-motion: reduce`): wszystkie `--t-*` mają 0 ms, sprężyny są liniowe, a globalna reguła skraca każde przejście i animację CSS. Skala przy wciśnięciu zamienia się na krycie. W JS sprawdzaj `Arkusz.malo()`.
- Animacje w JS robi `ruch.js` (`window.Ruch`). `arkusz.js` woła go cienko (`Arkusz.szyj`, `Arkusz.karb`, `Arkusz.animuj`, otwarcie i zamknięcie arkusza), a bez niego ustawia od razu stan końcowy. API: `ARCHITEKTURA.md` 4.1a.

## Komponenty

Najpierw komponenty redesignu (sekcja 15 w `pracownia.css`), potem stare klasy, które dalej działają i wyglądają po nowemu. Nazwy klas komponentów są zamrożone: wolno dopisywać nowe, nie wolno zmieniać istniejących. Każdy ma fokus z klawiatury, cel dotyku co najmniej 44 px i działa w obu trybach i obu akcentach. Katalog do przeglądu leży poza repo (`../pracownia-plany/redesign-dowody/komponenty.html`).

### Tafla i tytuł ekranu
```html
<h1 class="tytul-ekranu">Moja kolekcja</h1>
<section class="tafla"><h2 class="tafla-tytul">Teczka</h2>…</section>
```
Tafla: `--karta`, obrys 1 px `--rama`, promień 12, odstęp 16. `.tafla.bez-odstepu`: lista w środku dochodzi do krawędzi. Tytuł tafli 34 px Extra Condensed w `--akcent`.

### Pasek kart
```html
<nav class="pasek-kart plywajacy" aria-label="Karty">
  <a href="./" aria-current="page">Praca</a><a href="…">Nauka</a><a href="…">Szuflada</a>
  <span class="karb" aria-hidden="true"><span class="karb-lot"><span class="karb-ksztalt"></span></span><i class="karb-puls"></i></span>
</nav>
```
Trzy karty w kapsule ze szkła (`--szklo` z rozmyciem). Bieżąca: `aria-current="page"` (albo `role=tab` i `aria-selected="true"`), wypełniona `--przycisk`. `.plywajacy` przykleja pasek u góry. Zmiana karty: treść tylko krycie, bez wjazdu z boku. Karb pod bieżącą kartą ustawia `Arkusz.karb(nav)`.

### Nagłówek narzędzia z linią etapu
```html
<header class="naglowek-narzedzia">
  <div class="nn-gora">
    <a class="nn-wroc" href="./">Praca</a>
    <div class="nn-etap etap-3"><i class="linia-etapu" aria-hidden="true"></i><span>Etap 3: Materiał</span></div>
    <div class="nn-akcje"><button class="kapsula mala druga" type="button" data-wyslij>Wyślij PNG</button></div>
  </div>
  <div class="nn-tytul"><h1>Tkaniny</h1><p class="nn-opis">65 tkanin i dzianin: splot, gramatura, igła, pranie</p></div>
</header>
```
Górny rząd 52 px: powrót w `--akcent-tekst` ze strzałką w CSS (nazwa karty, z której się przyszło), na środku linia etapu 160 px z podpisem, po prawej eksport. Pod spodem tytuł 56–68 px i opis jednym zdaniem. Poniżej 700 px linia etapu znika. Zastąpi `header.pasek` przy przebudowie stron (faza 3); notka `p.wstep[data-wstep]` stoi pod nim tak jak dziś.

### Linia etapu, ścieg, karb
```html
<i class="linia-etapu etap-4" aria-hidden="true"></i>
<div class="scieg etap-2" data-postep="0.6"><div class="scieg-okno"><div class="scieg-nitka"></div></div><i class="scieg-igla"></i></div>
<span class="karb" aria-hidden="true"><span class="karb-lot"><span class="karb-ksztalt"></span></span><i class="karb-puls"></i></span>
```
Ścieg to linia etapu odsłaniana od lewej (postęp looku, eksport, kopia). Bez JS `arkusz.js` stawia go od razu na `data-postep`; `Arkusz.szyj(el, {od, doK})` przeszywa go z igłą. Karb to trójkątny znacznik 8 × 6 px pod bieżącą opcją (pasek kart, segment, zakładki etapów); kontener ma `position:relative`. Karb nie świeci i nie pulsuje poza „Etapem zaliczonym”.

### Lista grupowana
```html
<section class="lista-grupowana" aria-labelledby="g-pakiet">
  <h2 class="lg-tytul" id="g-pakiet">Pakiet na iPada</h2>
  <a class="lg-wiersz" href="pakiet.html">
    <span class="lg-min"><img src="…" alt=""></span>
    <span class="lg-tekst"><b>Pędzle</b><small>do Procreate</small></span>
    <span class="lg-wartosc">12</span>
  </a>
</section>
```
Wiersz min. 48 px, linie 1 px `--rama`, strzałka w `--tekst-3` (tylko `a`; `.bez-strzalki` ją zdejmuje, `button.lg-wiersz` jej nie ma). Miniatura 40 px z promieniem 6: prawdziwy wynik, a dopiero bez niego piktogram. Zaznaczony: `aria-current` albo `aria-selected="true"`, tło `--akcent-tlo`.

### Kapsuła
```html
<button class="kapsula" type="button">Utwórz look</button>
<button class="kapsula druga" type="button" data-wyslij>Wyślij PNG</button>
<button class="kapsula cicha" type="button">Wyczyść</button>
<button class="kapsula mala druga" type="button">…</button>
<button class="kapsula kwadrat druga" type="button" aria-label="Dodaj"><svg class="piktogram">…</svg></button>
```
Główna: fuksja `--przycisk`, biały tekst, 48 px, **jedna w kadrze**. Druga: `--pole-tlo`. Cicha: tekst w `--akcent-tekst`. `.mala` 44 px, `.kwadrat` okrągła 44 × 44 (zawsze z `aria-label`). Wciśnięcie: `--przycisk-wcisniety` i skala 0,97. Wyłączona: `disabled`, krycie 40%.

### Kontrolka segmentowa
```html
<div class="segment" role="radiogroup" aria-label="Rodzaj">
  <button type="button" role="radio" aria-checked="true" value="wszystkie">Wszystkie</button>
  <button type="button" role="radio" aria-checked="false" value="tkaniny">Tkaniny</button>
</div>
```
2–4 opcje w jednym rzędzie, tło `--pole-tlo`, zaznaczona pigułka `--segment-wybrany`. `arkusz.js` podpina sam: dotyk, strzałki, Home i End, jeden przystanek tabulatora. Strona słucha zdarzenia `zmiana` (`detail: {wartosc, przycisk}`). Więcej opcji albo opcje do włączania kilku naraz: zetony.

### Zeton
```html
<div class="zetony"><button class="zeton" type="button" aria-pressed="true">Wełna</button><button class="zeton" type="button" aria-pressed="false">Len</button></div>
<span class="zeton">PDF</span>
```
Kapsuła 34 px z obrysem `--rama-mocna` (cel dotyku 44 px). Włączony: `aria-pressed="true"`, tło `--akcent-tlo`, obrys `--akcent`. Filtr i etykieta. (Klasa `.chip` jest zajęta w `kolekcja.html`.)

### Suwak
Globalny `input[type=range]`: tor 4 px `--rama-mocna`, wypełnienie w `--akcent` do `--wypelnienie` (ustaw z JS, wzór niżej w „Suwak (palec i Apple Pencil)”), okrągła biała główka 28 px, która przy dotyku rośnie do 1,15. Cała kontrolka ma 44 px. Etykieta `label.suwak` z wartością w `output` (`--akcent-tekst`). Gdzie liczy się dokładność: `.suwak-krok` z [−] [+].

### Arkusz (modal)
```html
<dialog class="arkusz-modal" id="nowy-look" aria-labelledby="nl-t">
  <div class="am-pasek">
    <button type="button" class="am-anuluj" data-wynik="anuluj">Anuluj</button>
    <h2 id="nl-t">Nowy look</h2>
    <button type="button" class="am-utworz" data-wynik="utworz">Utwórz</button>
  </div>
  <div class="am-tresc">…</div>
</dialog>
```
```js
const wynik = await Arkusz.modal(dlg, {sprawdz: () => nazwa.value.trim() !== ''});   // 'utworz' | null
```
Arkusz na środku (do 640 px), promień 16, jedyny cień, zasłona `--zaslona`. Pasek 56 px: „Anuluj” po lewej, tytuł, czynność po prawej (czasownik: „Utwórz”, „Zapisz”, „Dodaj”). Escape i dotknięcie zasłony = Anuluj. Fokus na pierwszym polu, po zamknięciu wraca na przycisk, który arkusz otworzył. Bez `<form method="dialog">` (CSP `form-action 'none'`). Do pytań w miejscu (usuń, zmień nazwę) dalej `Arkusz.potwierdz` i `Arkusz.zapytaj`.

### Panel inspektora
```html
<aside class="inspektor" aria-label="Ustawienia">
  <section class="in-sekcja"><h3>Rozmiar</h3>…</section>
  <section class="in-sekcja"><h3>Kolor</h3>…</section>
</aside>
```
Tafla z sekcjami rozdzielonymi linią, nagłówek sekcji 14 px w `--tekst-2` (zdaniem, nie WIELKIMI LITERAMI). Szerokość (zwykle 300 px) i stronę (ręka z rysikiem) daje strona.

### Piktogram
```html
<svg class="piktogram" aria-hidden="true"><use href="ikony/piktogramy.svg#sylwetka"></use></svg>
```
Sprite `ikony/piktogramy.svg` (piktogramy 48 × 48 z Affinity, `id` = nazwa pliku) dopina integrator. 24 px, `.sredni` 32, `.duzy` 48; kreska `currentColor`, domyślnie `--akcent`. Piktogram tylko tam, gdzie nie ma prawdziwego wyniku do pokazania. Bez emoji.

## Stare klasy (działają, przemalowane)

### Pasek narzędzia
```html
<header class="pasek">
  <a class="wroc" href="./">Pracownia</a>
  <h1>Formy</h1>
  <p class="pasek-stan">Spódnica ołówkowa, EU 38</p>   <!-- opcjonalnie: Arkusz.stan('…') -->
  <div class="pasek-akcje">…</div>                     <!-- opcjonalnie: eksport -->
</header>
```
Jeden niski pasek na każdej stronie sprzed przebudowy (do fazy 3, potem `naglowek-narzedzia`): 56 px, przyklejony do górnej krawędzi (pod zegarem w trybie aplikacji też jest tło), tło i linia `--rama` na całą szerokość okna. Powrót to tekst w `--akcent-tekst` ze strzałką rysowaną w CSS, obok tytuł w `--akcent`. Pasek nigdy się nie zawija: gdy brakuje miejsca, najpierw znika stan (poniżej 1000 px), potem „Więcej formatów” skraca się do „Więcej” (poniżej 900 px), na końcu tytuł dostaje wielokropek. Poniżej 700 px (Split View, telefon) `.pasek-akcje` schodzi do paska przy dolnej krawędzi; to ten sam DOM. Strony z własną nawigacją w środku (gra, lekcja) używają tego samego paska, a `a.wroc` prowadzi wtedy do listy. Gdy strona chowa pasek (`hidden`), notka znika razem z nim.

### Notka pierwszego uruchomienia
```html
<p class="wstep" data-wstep="formy">Wybierz model, wpisz wymiary i wyślij formę na A4.</p>
```
Stoi zaraz pod paskiem (tło `--akcent-tlo`, promień 10, tekst 17 px). `arkusz.js` dopisuje „Rozumiem”; dotknięcie zapisuje `{id: czas}` w `pracownia-wstepy` i chowa notkę na stałe. „O tym narzędziu” pokazuje ją znowu: ostatnia pozycja menu w pasku albo cichy przycisk w stopce. Jedno lub dwa zdania, najwyżej dwa wiersze przy 1180 px. Bez JS to zwykły akapit.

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
Eksport mieszka w pasku, nie na dnie kolumny. W pasku jest dokładnie jeden przycisk z najczęstszym plikiem i najwyżej jedno menu. Pozostałe formaty, druk i „Otwórz Procreate” są w menu. Menu to tafla z promieniem 12 i obrysem `--rama-mocna`, bez cienia; pozycje mają 48 px, tekst do lewej, linię 1 px `--rama` między sobą. `arkusz.js` zamyka menu po wyborze, po dotknięciu poza nim i po Escape; „O tym narzędziu” dopisuje sam na końcu menu w pasku. To samo `details.menu` „Więcej” służy przy wierszach (look, strona portfolio) zamiast rzędu cichych linków. Menu dorysowane skryptem: `Arkusz.menu(el)`.

Przycisk leżący **na** białym podglądzie (np. „Pełny podgląd”) ma klasę `.na-podgladzie`: biała kapsuła z czarnym tekstem w obu trybach.

### Lista tablic w menu („Dodaj do tablicy”)
```html
<details class="menu bez-wyboru"><summary class="btn alt">Dodaj do tablicy</summary>
  <div class="menu-lista tablice-lista" role="group" aria-label="Tablice w Moodboardzie"></div></details>
<p class="male" hidden></p>   <!-- „Jest na tablicy „…”.” z linkiem „Otwórz tablicę” -->
```
To samo `details.menu`, a pozycja ma 64 px: miniatura tablicy 64 × 48 (bez miniatury biały prostokąt w proporcji formatu, „Nowa tablica” w przerywanej ramce `--akcent`), nazwa i szary opis („A3 poziomo, 3 elementy”). Tablica, na której element już jest, jest wyłączona („Ten obraz już tu jest”). Przy jednej tablicy albo żadnej przycisk dodaje od razu, więc menu ma klasę `.bez-wyboru` (bez strzałki). Listę rysuje i przełącza `TablicaDodaj` (`ARCHITEKTURA.md` 4.20), wygląd jest w `pracownia.css` (8h); strona ustawia tylko miejsce listy (pod przyciskiem albo nad podglądem).

### Plik z Pakietu
Wiersz `article.poz`: miniatura prawdziwego pliku 48 px (próbki palety, obraz, w narzędziach też pierwsza strona PDF i mozaika ZIP; do tego czasu format pliku: „PSD”, „PDF” albo „Pędzel”, bez wersalików z CSS), nazwa ze znaczkiem „nowe”, pod nią format, rozmiar i „wysłano 9.12”, po prawej `.btn.alt.mala` „Wyślij do Procreate” / „Wyślij do Plików” (po wysyłce `.btn.cichy` „Wyślij jeszcze raz”). W wąskim panelu kafle `.kafle-pakietu`: miniatura z nazwą i stanem to jeden przycisk `.plik-kafel`. Niegotowy plik: „Przygotowuję N%”, potem „Gotowe. Dotknij jeszcze raz…”. Wstawia `Pakiet.wstaw` (`ARCHITEKTURA.md` 4.8), wygląd jest w `pracownia.css` (8g); strona daje tylko linię nad listą i koniec listy. Klasy `.poz`, `.plik-kafel` i `.kafle-pakietu` są zajęte przez ten komponent.

### Potwierdzenie i pytanie w miejscu
```js
if (!await Arkusz.potwierdz(btn, {pytanie: 'Usunąć kolekcję „Kreda i jedwab”?', tak: 'Usuń kolekcję'})) return;
const nazwa = await Arkusz.zapytaj(btn, {pytanie: 'Nazwa tablicy', wartosc: t.nazwa});   // null = Anuluj
Arkusz.pokazTekst(btn, {opis: 'Link do tego wzoru', tekst: url});                          // pole z „Kopiuj”
```
Zamiast `confirm()`, `prompt()` i `alert()`. Zaraz za kotwicą (przycisk albo wiersz; w rzędzie przycisków: pod rzędem) pojawia się `div.uwaga.potwierdz[role=alertdialog]`: pytanie, kapsuła główna z nazwą czynności („Usuń kolekcję”, nigdy „OK” ani „Tak”) i `.alt` „Zostaw”. Główna (fuksja) jest tylko kapsuła czynności. Fokus na „Zostaw”, Escape = „Zostaw”, otwarte jest jedno, kotwica jest na ten czas wyłączona, po zamknięciu fokus wraca na nią. Tekst pytania idzie przez `textContent` (nazwy pochodzą od użytkowniczki i z kopii).

### Podgląd i scena
```html
<div class="uklad">                <!-- .uklad.prawy: praca | 300 px; .uklad.trzy: 200 | praca | 280 -->
  <div class="panel">ustawienia</div>
  <div class="scena"><div class="podglad"><canvas …></canvas></div></div>
</div>
```
`.scena` to komórka podglądu, bezpośrednie dziecko `.uklad`. Od 900 px przykleja się pod paskiem i nie jest wyższa niż ekran. Poniżej 900 px staje się pierwsza, przyklejona pod paskiem, najwyżej 46% wysokości ekranu, z linią `--rama` pod spodem. **W pionie zawsze najpierw podgląd, potem ustawienia**; podgląd nie zaczyna się niżej niż 200 px od góry (pasek narzędzi płótna wlicza się w te 200 px). `.scena > .podglad` to ramka płótna: biała w obu trybach, obrys `--rama`, promień 12. Treść wyższa niż scena przewija się w scenie (`overflow:auto`), nie nachodzi na panel. `.scena.pelna` ma prawdziwą wysokość (poziomo do dołu okna, pionowo 46%), a `.podglad` w niej wypełnia resztę miejsca (Formy).

### Próbka koloru
`<button class="kolor" type="button" style="background:#722F37" aria-label="Wino" aria-pressed="false"></button>`: kwadrat 44 × 44, obrys `--rama-mocna`, promień 6. Zaznaczona (`aria-pressed="true"`, `.on`): obrys 2 px w `--tekst` z odstępem. Działa na `button`, `a`, `label` i `i` (próbka do oglądania).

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
`<button class="btn alt kwadrat" type="button" aria-label="Usuń tkaninę"></button>`: okrągły 44 × 44, pusty przycisk rysuje × w CSS.

### Znaczek stanu
`<span class="znaczek">nowe</span>`: kapsuła 24 px z obrysem `--rama-mocna`, 14/600. `.znaczek.ok` (zieleń, „opanowane”), `.znaczek.nowe` (tło `--akcent-tlo`).

### Cele dotyku: drobne
- `.lista-linkow a`: każdy link na liście (źródła) jest wierszem 44 px.
- `.cel`: narzędzie pomocnicze, co najmniej 44 × 44, zawartość na środku; `td.cel > label` dla samotnego pola wyboru w tabeli.

### Przyciski
```html
<button class="btn" data-wyslij>Wyślij PNG</button>   <!-- = .kapsula: fuksja, jedna w kadrze -->
<button class="btn alt">Zapisz paletę</button>        <!-- = .kapsula.druga -->
<button class="btn cichy">Wyczyść</button>            <!-- = .kapsula.cicha -->
<button class="btn mala">…</button>                   <!-- 44 px -->
<div class="przyciski">…</div>                        <!-- rząd przycisków -->
```
Stary `.btn` wygląda jak kapsuła; w nowym kodzie pisz `.kapsula`. Wciśnięcie i hover (tylko mysz): `--przycisk-wcisniety`, `.alt` tło `--rama-mocna`, `.cichy` tło `--pole-tlo`.

**Jedna kapsuła główna w kadrze.** Gdy strona kończy się plikiem (Sylwetka, Wzory, Rysunek techniczny, Formy, Moodboard, Metki, Portfolio, Skan, Druk wykroju, Układ), główny jest eksport w pasku, a wszystko niżej to `.alt` albo `.cichy`. Gdy główną czynnością jest dopisywanie (Kalendarz „Dodaj termin”, Plan kolekcji „Dodaj look”, Wymiary, Wycena, Pakiet), główny zostaje ten przycisk, a eksport w pasku jest `.btn.alt.mala`. W otwartym potwierdzeniu główny jest tylko przycisk czynności (`html[data-pyta]` gasi inne).

### Pola
`input[type=text|number|search|email|url|date]`, `select`, `textarea` są ostylowane globalnie: 48 px, tło `--karta` (w arkuszu `--tlo`), obrys 1 px `--rama-mocna`, promień 10, liczby tabelaryczne. Fokus: obrys w `--akcent-tekst`.
```html
<div class="pola">
  <label class="pole"><span>Obwód talii</span><input type="number" value="70" inputmode="decimal">podpowiedź pod polem</label>
</div>
```

### Suwak (palec i Apple Pencil)
`input[type=range]` jest ostylowany globalnie (patrz „Suwak” wyżej): tor 4 px, wypełnienie w `--akcent` do wartości, okrągła biała główka 28 px, cała kontrolka 44 px.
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
Stary `.seg` wygląda jak `.segment` (tło `--pole-tlo`, zaznaczona pigułka), ale zawija się do drugiego wiersza i nie ma obsługi klawiatury z `arkusz.js`. W nowym kodzie: `.segment` albo zetony.
```html
<div class="seg" role="group" aria-label="Widok">
  <button aria-pressed="true">Przód</button><button aria-pressed="false">Tył</button><button aria-pressed="false">Bok</button>
</div>
```
Zaznaczenie: `aria-pressed="true"`, `aria-selected="true"`, `aria-checked="true"` albo klasa `.on`.

### Strefa pliku
Przerywana ramka w `--akcent` jak linia cięcia na wykroju, promień 12.
```html
<label class="drop">Dotknij, aby wybrać zdjęcie<small>PNG lub JPG, zostaje na iPadzie</small>
  <input type="file" accept="image/*"></label>
```
Podczas przeciągania dodaj klasę `.nad`, tło zmienia się na `--akcent-tlo`.

### Zakładki
Zwykły tekst Condensed 19 px w `--tekst-2`, pod całością linia `--rama`. Aktywna zakładka ma `--tekst` i linię 3 px w `--akcent` pod spodem. Żółć jest tylko dla wyzwania; zakładki etapów w widoku looku (faza 2) dostaną linie etapów i karb.
```html
<div class="tabs" role="tablist">
  <button role="tab" aria-selected="true">Lista</button>
  <button role="tab" aria-selected="false">Fiszki</button>
</div>
```

### Karta, kafel, notatka, układ
```html
<div class="card">…</div>                  <!-- stary panel: linia --rama u góry; nowy kod: .tafla -->
<div class="uwaga"><b>Uwaga.</b> …</div>   <!-- notka: tło --akcent-tlo, promień 10 -->
<div class="uklad">panel | podgląd</div>   <!-- od 900 px: ustawienia 320 px | praca, między nimi linia --rama -->
<div class="kafle">
  <a class="kafel" href="…"><svg …/><span><b>Tytuł</b><small>Co robi, jednym zdaniem.</small></span></a>
</div>
```
Kafle poza ekranem startowym to komórki tabeli z linii `--rama`. Zaznaczony kafel (`aria-pressed="true"`, `.on`): tło `--akcent-tlo` i obrys `--akcent`. Ikony w kafelkach: kontur w `--akcent`, akcent `.r` w `--tekst`. Lepiej niż ikona: miniatura prawdziwego wyniku.

Podglądy i płótna (`canvas`, rysunki SVG) zostają na białym tle `#fff`, także w trybie ciemnym, żeby kolory projektów były prawdziwe.

### Miarka (postęp)
Pasek postępu to miarka: linia `--tekst` u góry, kreska co działkę, dłuższa co piątą, przebyta część w `--akcent`, znacznik jako pionowa kreska. (Postęp looku w fazie 2: ścieg w linii etapu.)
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
Przerywana ramka `--rama-mocna`, promień 12, rysunek albo piktogram w `--akcent`, tytuł 24 px Extra Condensed. `.pusto.w-tafli`: poziomy wariant w tafli. Pusty stan mówi, co zrobić, a nie że czegoś brakuje.

**Pusty wynik szukania** (filtr, szukanie): zawsze ten sam blok, nigdy po swojemu ani wcale:
```html
<div class="pusto"><strong>Nic nie pasuje</strong>Zmień słowo albo pokaż całą listę.
  <button class="btn alt mala" type="button">Pokaż wszystko</button></div>
```

### Komunikat (toast)
```html
<div class="toast" id="toast" role="status" aria-live="polite"></div>
```
Prostokąt `--tekst` z tekstem `--tlo`, promień 12. Pokaż klasą `.on`, schowaj po ok. 2 s. Po wysyłce tekst daje `Aplikacje.komunikat(wynik, 'PNG')`: „Wysłano PNG”, „Pobieram PNG. Plik trafi do folderu Pobrane w Plikach.” (Safari jeszcze pyta o pobranie, więc toast nie twierdzi, że plik już jest), a po anulowaniu arkusza nic.

### Tabele, drobne
`table` ostylowane globalnie: nagłówek 600 w `--tekst-2` z linią `--rama-mocna`, wiersze rozdzielone linią `--rama`, liczby tabelaryczne (`td.liczba` wyrównuje do prawej). Tabela nie stoi w karcie. `.male`: drobny tekst drugorzędny. `.wynik`: duża liczba Extra Condensed. `.ukryj`: ukrycie. `.sr`: tylko dla czytnika ekranu.

### Zwijane: grupa opcji i „Szczegóły”
```html
<details class="grupa" open><summary>Krój i długość <span class="ile">trapezowy, mini</span></summary>…</details>
<details class="szczegoly"><summary>Szczegóły</summary><p class="male">OKLCH 62% 0,21 354</p></details>
```
`details.grupa`: zwijana grupa opcji w panelu (Wzory, Formy, Rysunek techniczny). Nagłówek to cały wiersz 44 px, linia `--rama` nad grupą, strzałka po prawej jak w menu, bieżący wybór szarym w `.ile` (do prawej) albo `small`; `h3` w `summary` też działa. `details.szczegoly`: zamknięte dane techniczne (OKLCH, progi kontrastu, kod dla innych programów), nagłówek 44 px. Tylko te dwie klasy; własne zwijane sekcje na stronach przenieś na nie.

### Znacznik trudności
`<span class="trud" aria-label="Trudność 2 z 3"><i class="on"></i><i class="on"></i><i></i></span>`: trzy kwadraty 10 px, pełne `.on` (Tkaniny, Szwy).

### Schowane i zajęte
- Atrybut `hidden` zawsze chowa element (`[hidden]{display:none!important}` w systemie), także `.btn`, pozycje menu i `.pasek-akcje`. Nie dopisuj na stronach własnych reguł `[hidden]`.
- Przy otwartym `Arkusz.potwierdz/zapytaj/pokazTekst` `<html>` ma `data-pyta`: inne główne przyciski na stronie (eksport w pasku, „Dodaj look”) same wyglądają jak `.alt`, więc w kadrze główny jest tylko przycisk pytania. Nie gaś ich skryptem.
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

> **Do zmiany w fazie 2.** Obecny start (spis z przypiętymi wierszami, generator B8) zastąpi start „Moja kolekcja” z kartami Praca, Nauka, Szuflada (makiety `Main`, `StartPion`, `Nauka`, `Szuflada`). Do tego czasu poniższe reguły i test B8 obowiązują dla dzisiejszego `index.html`; jego lokalne style (żółte wyzwanie, róż w liniach spisu) zostają do przebudowy.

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

## Wyróżniki

- **Sześć linii etapów** (tabela w „Tokeny”): jedyny ozdobny element nowego wyglądu. Stoją w nagłówku narzędzia, w pasku postępu looku i w zakładkach etapów.
- **Ścieg i karb** (plan ruchu): linia jest przeszywana, a nie wjeżdża; trójkątny karb jak na formie krawieckiej wskazuje bieżącą opcję.
- **Rysunek wykroju** na dzisiejszym ekranie startowym zostaje do fazy 2; potem może wrócić w pustych stanach, w kresce `--akcent`.
- Cichy motyw **miarki** (`.tasma`) zostaje w starych stronach.

## Tak / nie

Tak:
- Róż nitki (`--akcent`) jako tusz: linie etapów, piktogramy, rysunki, nagłówki od 24 px. Mniejszy tekst w akcencie zawsze `--akcent-tekst`.
- Fuksja (`--przycisk`) na kapsule głównej i bieżącej karcie. Jedna kapsuła główna w kadrze, reszta `.druga` albo `.cicha`.
- Tafle zaokrąglone 12 px, kapsuły pełne, arkusz 16 px z jedynym cieniem.
- Żółta kreda raz na ekran: wyzwanie dnia.
- Prawdziwy wynik narzędzia zamiast piktogramu, gdy się da.
- Wszystko, co się dotyka, ma co najmniej 44 px (kapsuła 48). Fokus z klawiatury jest widoczny (robi to CSS, nie wyłączaj go).
- Oba tryby (jasny i ciemny) i oba akcenty (róż, tiffany) sprawdzone na zrzutach. Płótna i podglądy białe.

Nie:
- Żadnych gradientów barwnych (także „satyny”), poświaty, świecących obwódek, rozmytych kul. Rozmycie tylko pod szkłem paska kart.
- Żadnych cieni poza arkuszem (modalem). Tafle, menu, kapsuły i toasty są płaskie.
- Żadnej żółci w więcej niż jednym miejscu na ekranie.
- Żadnych etykiet WIELKIMI LITERAMI (z rozstrzelonymi literami czy bez) nad nagłówkami, w sekcjach inspektora, na zetonach. Skróty formatów (PNG, PDF) to nie etykiety.
- Żadnych emoji w interfejsie: piktogramy z `ikony/piktogramy.svg` albo rysunek.
- Żadnego paska z jednej strony pola (gruby `border-left` przy notce, karcie, wybranej pozycji): wyróżnia tło `--akcent-tlo`.
- Żadnych ciągów „A · B · C” w interfejsie. Pisz zdaniem albo przecinkami.
- Żadnej strzałki „→” doklejanej do przycisków i linków (strzałka wiersza listy jest rysowana w CSS).
- Żadnego wyróżniania jednego słowa w nagłówku kursywą lub kolorem.
- Żadnych numerów 01 / 02 / 03, chyba że treść naprawdę jest kolejnością (dni planu, etapy 1–6).
- Żadnych nowych kolorów poza tokenami. Akcentu nie wpisuj na sztywno.
- Żadnego ruchu ponad plan ruchu: bez animacji wejścia całych ekranów, kaskad w listach, ruchu na płótnie i pod rysikiem, odliczania liczb. Przy ograniczonym ruchu nic się nie przesuwa.
- Żadnych zewnętrznych zasobów w czasie działania (fonty, skrypty, obrazy). Wszystko lokalnie i w `sw.js`.
- Żadnych imion ani danych osobowych w plikach (repozytorium jest publiczne). Makiety pokazują profil z imieniem: w kodzie tylko nazwa wpisana przez użytkowniczkę.
- Żadnych okien systemowych `confirm()`, `prompt()`, `alert()`: `Arkusz.potwierdz`, `Arkusz.zapytaj`, `Arkusz.pokazTekst`, a do formularza `Arkusz.modal`.
- Żadnego „Pobierz …” wpisanego na stałe w przycisku: przycisk mówi „Wyślij …” z `data-wyslij`.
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
