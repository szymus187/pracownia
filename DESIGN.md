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
</head>
<body>
<div class="wrap">
  <header class="naglowek">
    <div class="top"><a class="wroc" href="./">Pracownia</a></div>
    <h1>Nazwa narzędzia</h1>
    <p class="lead">Jedno lub dwa zdania: co tu zrobisz i co dostaniesz.</p>
  </header>
  …
</div>
<script>if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));</script>
<script>if ("serviceWorker" in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", () => { if (document.getElementById("nowa-wersja")) return; const t = document.createElement("div"); t.id = "nowa-wersja"; t.className = "toast on"; t.setAttribute("role", "status"); t.style.pointerEvents = "auto"; t.textContent = "Jest nowa wersja Pracowni. "; const b = document.createElement("button"); b.type = "button"; b.className = "btn mala"; b.textContent = "Odśwież"; b.onclick = () => location.reload(); t.append(b); document.body.append(t); });</script>
</body>
</html>
```

Meta `Content-Security-Policy` zaraz po `charset` jest obowiązkowa: nie pozwala wysłać danych ani wczytać niczego spoza Pracowni (`connect-src 'self'`), także gdy ktoś przemyci skrypt w pliku kopii. Wyjątek `'unsafe-eval'` ma tylko `gry.html`.

Druga linia skryptu pokazuje „Jest nowa wersja Pracowni. Odśwież”, gdy nowy service worker przejmie otwartą stronę (wtedy strona ma stary HTML, a pamięć nowe pliki). Kopiuj obie.

Od 900 px powrót i tytuł stoją w jednym wierszu, wstęp pod nimi, a pod całym nagłówkiem biegnie różowa linia. Praca zaczyna się ok. 150 px od góry. Lead ma najwyżej dwa wiersze.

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

Stare nazwy (`--bg`, `--ink`, `--rose`, `--line`, `--card`, `--muted`, `--accent`, `--panel`, `--accent-ink` …) są aliasami nowych, więc istniejący kod dalej działa. W nowym kodzie pisz nowe nazwy.

### Krój pisma

Jedna rodzina, **Sofia Sans** (Lettersoup, SIL OFL 1.1, `fonty/OFL-SofiaSans.txt`), w trzech szerokościach. Pliki są przycięte do łaciny z polskimi znakami (`pyftsubset`, woff2) i leżą w `fonty/`. Żadnych zewnętrznych fontów ani CDN w czasie działania.

| Token | Krój | Do czego |
|---|---|---|
| `--szeryf` | Sofia Sans Extra Condensed 800 | znak „Pracownia”, `h1`, nazwy dwóch głównych narzędzi, duże liczby (`.wynik`). Nazwa tokenu jest historyczna |
| `--waski` | Sofia Sans Condensed 700 | `h2`, zakładki, nazwy narzędzi w spisie i na kaflach, puste stany |
| `--bezszeryf` | Sofia Sans 400–700 | tekst, pola, przyciski, etykiety |

Skala (px): `--t-xs` 13 · `--t-s` 15 · `--t-m` 17 (tekst) · `--t-l` 19 (lead, zakładki) · `--t-xl` 24 · `--t-2xl` 30 (`h2`) · `--t-3xl` 52–84 (`h1`) · `--t-hero` 96–150.

- `h1`: różowy, Extra Condensed 800, interlinia 0,85. Cały tytuł jednym krojem i kolorem.
- `h2`: Condensed 700, czarny, nad nim czarna linia 2 px.
- `h3` i etykiety pól: Sofia Sans 700.
- Wąskie kroje nie mają kursywy. Stara reguła `italic … var(--szeryf)` daje prosty krój (tak jest zadeklarowane w `@font-face`), nie sztuczne pochylenie.
- Eksport PNG rysowany na płótnie (karty w `kolory.html` i `wyzwanie.html`, lineup w `kolekcja.html`, opisy na moodboardzie) też jest w Sofia Sans: przed rysowaniem załaduj pliki z `fonty/` przez `FontFace`, inaczej Safari narysuje krój zastępczy. Bodoni Moda i Jost zostają w `fonty/` wyłącznie jako kroje do wyboru dla napisów użytkownika na moodboardzie. W interfejsie ich nie używaj.
- `drawImage` z wycinkiem źródła (9 argumentów): przytnij wycinek do `[0, szerokość] × [0, wysokość]` obrazu i tak samo przytnij cel. WebKit nie rysuje nic, gdy wycinek choć o ułamek piksela wychodzi poza obraz (Chromium przycina sam). Wzór: `rysujWycinek` w `portfolio.html`.

### Odstępy, kształty, ruch

- Odstępy co 4 px: `--o-1` 4 · `--o-2` 8 · `--o-3` 12 · `--o-4` 16 · `--o-5` 24 · `--o-6` 32 · `--o-7` 48 · `--o-8` 64 · `--o-9` 96.
- Promienie `--r-s`, `--r-m`, `--r-l`, `--r-pill` mają wartość 0. Wszystko jest prostokątne.
- Linie: 1,5 px (`--linia`) dla ramek i podziałów, 2 px czarna nad `h2` i kartą, 1 px różowa między wierszami tabel.
- Ruch: brak ruchu samoczynnego. Hover zmienia tło od razu (`--ruch-szybki` 60 ms), przyciski odwracają kolory. Przy `prefers-reduced-motion` wszystko się wyłącza samo.
- Cel dotyku: `--dotyk` 44 px minimum. Przyciski mają 48 px.

## Komponenty

### Nagłówek strony i powrót
`<header class="naglowek">` z `.top > a.wroc`, potem `h1` i `p.lead`. Powrót to pogrubiony tekst z różowym podkreśleniem i strzałką rysowaną w CSS, bez tła i pigułki.

### Przyciski
```html
<button class="btn">Pobierz PNG</button>             <!-- główny: czarny, jeden na grupę -->
<button class="btn alt">Pobierz SVG</button>         <!-- drugorzędny: czarna ramka (też .ghost, .secondary) -->
<button class="btn cichy">Wyczyść</button>           <!-- tekstowy z różowym podkreśleniem (też .quiet) -->
<button class="btn mala">…</button>                  <!-- mniejszy, 44 px -->
<div class="przyciski">…</div>                       <!-- rząd przycisków -->
```
Hover przycisku głównego: tło w `--roz-linia`, tekst czarny. Hover `.alt`: tło `--tiul`. Wyłączony: atrybut `disabled` (krycie 40%). Przycisk nigdy nie jest różowy w spoczynku.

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
Podczas przeciągania dodaj klasę `.nad` (albo `.over`), tło zmienia się na `--tiul`.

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
<div class="uwaga"><b>Uwaga.</b> …</div>   <!-- notka: blady róż, różowa krawędź z lewej -->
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
(`.empty` działa tak samo.) Przerywana różowa ramka. Pusty stan mówi, co zrobić, a nie że czegoś brakuje.

### Komunikat (toast)
```html
<div class="toast" id="toast" role="status" aria-live="polite"></div>
```
Czarny prostokąt. Pokaż klasą `.on` (albo `.show`), schowaj po ok. 2 s. Tekst nazywa wynik tym samym słowem co przycisk: „Pobierz PNG” → „Pobrano PNG”.

### Tabele, drobne
`table` ostylowane globalnie: nagłówek 700 z czarną linią 2 px, wiersze rozdzielone różową linią 1 px, liczby tabelaryczne (`td.liczba` wyrównuje do prawej). Tabela nie stoi w karcie. `.male`: drobny tekst drugorzędny. `.wynik`: duża liczba Extra Condensed. `.ukryj`: ukrycie. `.sr`: tylko dla czytnika ekranu.

## Ekran startowy

`index.html` nie ma belki reklamowej. Poziomo dwie kolumny: wąska (372 px, na iPadzie 1024 px 320 px) z dniem, szeroka ze spisem wszystkich narzędzi. Pionowo ta sama treść leży w pasie u góry, spis pod nim.

**Pierwszy ekran zamiast „wszystko na jednym ekranie”.** Przy ok. 27 narzędziach i wierszach co najmniej 44 px spis nie mieści się w 820 px wysokości (27 × 48 px to ok. 1300 px). Ściskanie wierszy psuje dotyk, dwie kolumny spisu obcinają opisy do kilku słów i i tak przestają się mieścić na iPadzie 1024 × 768. Dlatego reguła brzmi teraz tak:

- Na pierwszym ekranie, w obu orientacjach 1180 × 820 i 820 × 1180, widać dzień (lewa kolumna albo pas u góry), cztery główne narzędzia i grupę „Twoja praca”. Tego układu pilnuj przy każdej zmianie.
- Reszta spisu przewija się razem ze stroną. Poziomo lewa kolumna stoi w miejscu (`position:sticky`, wysokość ekranu). Nazwa grupy na marginesie jedzie przyklejona przy górnej krawędzi do końca swojej grupy, więc zawsze wiadomo, gdzie jesteś. Wiersz ucięty dolną krawędzią ekranu sam mówi, że spis idzie dalej.
- Wiersz ma co najmniej 48 px (`min-height`), wiersz główny 72 px. Bez poziomego przewijania przy żadnej szerokości.

Grupy, w tej kolejności:

| Grupa | Narzędzia |
|---|---|
| Rysuj i krój (`.sekcja.glowna`, duże różowe nazwy) | Sylwetka, Wzory, Rysunek techniczny, Formy |
| Twoja praca | Pakiet, Teczka, Moodboard, Plan kolekcji, Kalendarz, Portfolio |
| Kolor i wzór | Podgląd wzoru, Paleta ze zdjęcia, Harmonie kolorów, Kalkulator płótna |
| Krój i szyj | Wymiary, Wykrój na A4, Układ na tkaninie, Tabela rozmiarów, Przeliczniki, Tkaniny, Szwy i wykończenia, Wycena modelu |
| Ucz się i buduj markę | Ilustracja modowa, Skan szkicu, Plan na 30 dni, Wyzwanie dnia, Inspiracje, Słownik mody, Gry, Zestawienie kolekcji, Metki i hangtagi |
| Twoje dane | Kopia zapasowa (cichy wiersz na końcu spisu) |

„Twoja praca” ma sześć wierszy i to jest jej limit: siódmy zepchnie Portfolio pod krawędź w pionie (820 × 1180). Nowe narzędzie do pracy, które nie jest codzienne, idzie do innej grupy (tak Skan szkicu trafił do „Ucz się…” obok Ilustracji, a Zestawienie kolekcji ustąpiło miejsca Pakietowi i stoi przed Metkami). Pakiet jest pierwszy, bo to nim instaluje się pędzle i aktualizacje; miniatura to liczba nowych wersji (`Pakiet.noweWersjeTeraz()`, potem `noweWersje()`).

Do grupy głównej trafia narzędzie, którego używa się prawie przy każdej pracy. Więcej niż cztery wiersze główne zepchną „Twoją pracę” pod krawędź ekranu w pionie, więc piąte duże narzędzie oznacza zmianę tego układu, nie kolejny wiersz.

- Lewa kolumna, od góry: znak „Pracownia”, wyzwanie dnia (jedyna żółć na ekranie, kolor dnia jako pasek przy prawej krawędzi), plan na 30 dni z miarką, postępy (`#postepy`, puste nie zajmuje miejsca), przypomnienie o kopii (`#kopiaPrzypomnienie`, `Kopia.przypomnienie`: jedno zdanie w `--fuksja`, tylko gdy kopia ma ponad 7 dni), najbliższe terminy (`#kalendarz-start`, `Kalendarz.najblizsze(el, 3)`), inspiracja dnia, skróty „Otwórz w” (44 px, etykieta w tym samym rzędzie) i jedno zdanie z linkiem „Jak zainstalować” (`instalacja.html`). Na dole rysunek wykroju.
- Najbliższe terminy: najwyżej 3, jeden wiersz 44 px na termin (dzień i godzina, tytuł; po terminie tytuł w `--fuksja`), bez drugiej linii opisu. Pusty kalendarz nic tu nie pokazuje (zaprasza wiersz Kalendarza w spisie). Gdy terminy są, inspiracja dnia jest mniejsza (miniatura 36 × 45 px, bez źródła), a poziomo ze zdania o instalacji zostaje sam link w jednej linii. Poziomo skrypt zdejmuje ostatni termin, dopóki rysunek wykroju ma mniej niż 72 px, więc wykrój nigdy nie znika (1180 × 820: zwykle 2–3 terminy, 1024 × 768: 1–2). Pionowo terminy stoją w lewej kolumnie pasa pod wyzwaniem, zdanie o instalacji w prawej pod „Otwórz w”.
- Spis: `.sekcja > h2` to nazwa grupy na marginesie, `.kafel` to wiersz: nazwa, opis w jednym zdaniu, formaty plików (`.pliki > i`), miniatura wyniku (`.probka`). W pionie zwykłe wiersze nie pokazują formatów, główne tak.
- Miniatura to prawdziwy wynik albo licznik postępu tego narzędzia (`0 z 30`, `0 z 10 lekcji`), wpisywany skryptem z tego samego klucza `localStorage` co strona narzędzia.
- Nowe narzędzie to nowy wiersz w odpowiedniej grupie (licznika `--n` już nie ma). Opis do ok. 60 znaków, w wierszu głównym do ok. 55, bo kolumna opisu jest węższa:
```html
<a class="kafel" href="nowe.html">
  <span><b>Nazwa</b><small>Co robi, jednym zdaniem do ok. 60 znaków.</small></span>
  <span class="pliki"><i>PNG</i></span>
  <span class="probka">miniatura wyniku: SVG w kresce .m (róż) / .k (czerń) albo krótka liczba</span>
</a>
```
- Nowy plik na ekranie startowym dopisuj do `PLIKI` w `sw.js` w tym samym commicie: brakujący plik na liście przerywa instalację całej pamięci offline.

## Jedyny głośny element

**Rysunek wykroju**: przód i tył spódnicy nachodzące na siebie, w trzech rodzajach kreski (ciągła, przerywana, kreska-kropka dla rozmiarów 36, 38, 40), z nitką prostą i numerami części. Stoi na dole lewej kolumny ekranu startowego i znika pod jej krawędzią. Bez niego układ zamienia się w suchą tabelkę, więc go nie usuwaj. Na stronach narzędzi może się pojawić w pustym stanie, w kresce `--roz-linia`.

Drugi, cichy motyw to **miarka** jako pasek postępu (`.tasma`) i główka suwaka.

## Tak / nie

Tak:
- Róż jako tusz: linie, znak, rysunki, podkreślenia linków, duże nazwy. Nigdy jako tło strony ani wypełnienie przycisku w spoczynku.
- `#FF2E93` (`--roz-linia`) tylko na liniach i tekście od 24 px. Mniejszy różowy tekst zawsze w `--fuksja` (`#D6006E`).
- Przycisk główny jest czarny. Jeden na grupę, reszta `.alt` albo `.cichy`.
- Żółta kreda raz na ekran: wyzwanie dnia na starcie, aktywna zakładka na stronie narzędzia.
- Prawdziwy wynik narzędzia zamiast ikony.
- Wszystko, co się dotyka, ma co najmniej 44 px. Fokus z klawiatury jest widoczny (robi to CSS, nie wyłączaj go).

Nie:
- Żadnych gradientów (także „satyny”), cieni i zaokrągleń.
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

## Teksty

- Po polsku, zdania od wielkiej litery, bez wielkich liter w środku („Tabela rozmiarów”, nie „Tabela Rozmiarów”).
- Zwykłe czasowniki w trybie rozkazującym na przyciskach: „Pobierz PNG”, „Dodaj rysunek”, „Wyczyść postęp”. Nie „Zatwierdź”, nie „OK”.
- Ta sama czynność ma tę samą nazwę wszędzie: przycisk, komunikat, podpowiedź.
- Opis narzędzia w spisie: jedno zdanie, rzeczowo, co dostaniesz. Bez sloganów.
- Lead pod tytułem: co zrobisz i co dostaniesz, jedno lub dwa zdania.
- Błąd mówi, co się stało i jak to naprawić: „Ten plik to nie obraz. Wybierz PNG albo JPG.” Bez przepraszania.
- Pusty stan zaprasza do działania: „Najpierw wybierz zdjęcie.”
- Zwracamy się na „ty”, rzeczowo, bez wykrzykników.
