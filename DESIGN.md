# Pracownia: zasady wyglądu

To jest przewodnik dla każdego, kto dodaje albo poprawia stronę w Pracowni. Cały wygląd jest w `pracownia.css`. Strona podpina ten plik i używa klas opisanych niżej. Własny `<style>` na stronie jest tylko na układ specyficzny dla narzędzia (np. siatka podglądu), nigdy na nowe kolory, kroje pisma ani nowe wersje przycisków.

Pierwowzór to dom mody, a nie pastelowy szablon. Róż traktujemy jak materiał (satyna, tiul, fuksja), a nie jak płaski kolor interfejsu. Słownictwo wizualne pochodzi z pracowni krawieckiej: papier konstrukcyjny, kreda krawiecka, centymetr krawiecki, szpilki, brzeg cięty nożycami zygzakowymi, ścieg.

## Szablon strony

```html
<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Nazwa narzędzia</title>
<link rel="icon" href="ikony/favicon-32.png">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="ikony/ikona-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Pracownia">
<meta name="theme-color" content="#FBEEF2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#1C0812" media="(prefers-color-scheme: dark)">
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
</body>
</html>
```

Każdą nową stronę i każdy nowy plik (także z `vendor/`) dopisz do listy `PLIKI` w `sw.js` i podbij `WERSJA`.

## Tokeny

Używaj zmiennych, nie wpisuj kolorów na sztywno. Tryb ciemny działa sam przez `prefers-color-scheme` (oraz `data-theme="dark"|"light"` na `<html>`).

### Kolor

| Token | Jasny | Ciemny | Do czego |
|---|---|---|---|
| `--papier` | `#FBEEF2` | `#1C0812` | tło strony (różowy papier konstrukcyjny / aksamit) |
| `--biel` | `#FFFAFC` | `#2A1020` | karty, kafle, pola |
| `--tiul` | `#F6D9E3` | `#3B1629` | miękkie tło: notatki, hover, segmenty |
| `--nitka` | `#ECC9D6` | `#4A2236` | linie i obramowania kart |
| `--nitka-mocna` | `#D9A3B8` | `#6E3651` | obramowania pól, przerywane krawędzie |
| `--atrament` | `#2B0D1E` | `#FBE6EE` | tekst (oberżyna, nie czerń) |
| `--atrament-2` | `#74495E` | `#D3A5B8` | tekst drugorzędny, podpisy |
| `--fuksja` | `#B0125B` | `#FF7EB3` | akcent: przycisk główny, link, zaznaczenie, fokus |
| `--fuksja-mocna` | `#8E0C49` | `#FFA3C8` | hover / wciśnięcie |
| `--na-fuksji` | `#FFFAFC` | `#2B0D1E` | tekst na fuksji |
| `--zielen`, `--zielen-tlo` | `#3F7458`, `#DCEBE1` | `#93CBA8`, `#1F3328` | tylko stan „zrobione / opanowane” |
| `--blad` | `#A3122F` | `#FF8FA3` | błędy |
| `--satyna` | gradient | gradient | **tylko** belka na stronie startowej i 5-pikselowy pasek u góry strony |
| `--kreda` | `#FFFFFF` | — | linie i tekst na satynie |

Stare nazwy (`--bg`, `--ink`, `--rose`, `--line`, `--card`, `--muted`, `--accent`, `--panel`, `--accent-ink` …) są aliasami nowych, więc istniejący kod dalej działa. W nowym kodzie pisz nowe nazwy.

### Krój pisma

- `--szeryf`: **Bodoni Moda** (zmienna, z osią rozmiaru optycznego). Tylko nagłówki `h1`, `h2`, duże liczby (`.wynik`) i znak „Pracownia”.
- `--bezszeryf`: **Jost** (geometryczny, w duchu Futury z metek domów mody). Cały interfejs: tekst, przyciski, pola, etykiety.
- Pliki są w `fonty/` (licencja SIL OFL 1.1, `fonty/OFL-*.txt`). Żadnych zewnętrznych fontów ani CDN w czasie działania.

Skala (px): `--t-xs` 13 · `--t-s` 15 · `--t-m` 17 (tekst) · `--t-l` 21 (lead) · `--t-xl` 26 · `--t-2xl` 34 (`h2`) · `--t-3xl` 40–64 (`h1`) · `--t-hero` 76–156.

- `h1`: Bodoni prosty, cały tytuł jednym krojem. Nie wyróżniaj jednego słowa kursywą ani kolorem.
- `h2`: Bodoni kursywa.
- `h3` i etykiety: Jost 500.
- Wagi Jost: 400 tekst, 500 etykiety i przyciski, 600 rzadko (pogrubienie w zdaniu).

### Odstępy, promienie, cienie, ruch

- Odstępy co 4 px: `--o-1` 4 · `--o-2` 8 · `--o-3` 12 · `--o-4` 16 · `--o-5` 24 · `--o-6` 32 · `--o-7` 48 · `--o-8` 64 · `--o-9` 96.
- Promienie: `--r-s` 8 (pola, małe elementy) · `--r-m` 14 (karty, kafle, strefa pliku) · `--r-pill` (przyciski, segmenty, komunikat).
- Cienie: `--cien-1` (karty, spoczynek), `--cien-2` (hover kafla, aktywny element, toast).
- Ruch: `--ruch-szybki` 140 ms (hover, wciśnięcie), `--ruch` 260 ms (pojawianie się), krzywa `--krzywa`. Przy `prefers-reduced-motion` wszystko się wyłącza samo.
- Cel dotyku: `--dotyk` 44 px minimum. Przyciski mają 48 px.

## Komponenty

### Nagłówek strony i powrót
`<header class="naglowek">` z `.top > a.wroc`, potem `h1` i `p.lead` (jak w szablonie wyżej). Strzałkę wstecz rysuje CSS, więc w treści linku jest samo słowo „Pracownia”.

### Przyciski
```html
<button class="btn">Pobierz PNG</button>             <!-- główny, jeden na grupę -->
<button class="btn alt">Pobierz SVG</button>         <!-- drugorzędny (też .ghost, .secondary) -->
<button class="btn cichy">Wyczyść</button>           <!-- cichy, tekstowy (też .quiet) -->
<button class="btn mala">…</button>                  <!-- mniejszy, 44 px -->
<div class="przyciski">…</div>                       <!-- rząd przycisków -->
```
Wyłączony przycisk: atrybut `disabled`.

### Pola
Zwykłe `input[type=text|number|search]`, `select`, `textarea` są ostylowane globalnie. Etykieta nad polem:
```html
<div class="pola">
  <label class="pole"><span>Obwód talii</span><input type="number" value="70" inputmode="decimal">podpowiedź pod polem</label>
</div>
```

### Suwak (palec i Apple Pencil)
`input[type=range]` jest ostylowany globalnie (tor 6 px, główka jak łebek szpilki, 44 px wysokości). Z wartością:
```html
<label class="suwak"><span>Szerokość ramion <output>1,00</output></span>
  <input type="range" min="0.8" max="1.25" step="0.01"></label>
```
Wypełnienie toru do wartości (opcjonalnie):
```js
function wypelnij(r){ r.style.setProperty('--wypelnienie', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
document.querySelectorAll('input[type=range]').forEach(r => { wypelnij(r); r.addEventListener('input', () => wypelnij(r)); });
```

### Przełącznik segmentowy
```html
<div class="seg" role="group" aria-label="Widok">
  <button aria-pressed="true">Przód</button><button aria-pressed="false">Tył</button><button aria-pressed="false">Bok</button>
</div>
```
Zaznaczenie: `aria-pressed="true"`, `aria-selected="true"`, `aria-checked="true"` albo klasa `.on`.

### Strefa pliku
```html
<label class="drop">Dotknij, aby wybrać zdjęcie<small>PNG lub JPG, zostaje na iPadzie</small>
  <input type="file" accept="image/*"></label>
```
Podczas przeciągania dodaj klasę `.nad` (albo `.over`).

### Zakładki
Aktywna zakładka jest podkreślona ściegiem (przerywana linia w fuksji).
```html
<div class="tabs" role="tablist">
  <button role="tab" aria-selected="true">Lista</button>
  <button role="tab" aria-selected="false">Fiszki</button>
</div>
```

### Karta, kafel, notatka
```html
<div class="card">…</div>                  <!-- panel z ustawieniami lub wynikiem -->
<div class="uwaga"><b>Uwaga.</b> …</div>   <!-- notatka na tiulu -->
<div class="uklad">panel | podgląd</div>   <!-- 2 kolumny od 900 px: ustawienia 320–370 px + podgląd -->
<div class="kafle">
  <a class="kafel" href="…"><svg …/><span><b>Tytuł</b><small>Co robi, jednym zdaniem.</small></span></a>
</div>
```
Ikony kafli: SVG liniowe, `viewBox="0 0 56 56"`, kontur w `--atrament`, jeden akcent z klasą `.r` w fuksji.

### Centymetr krawiecki (postęp)
Pasek postępu to centymetr krawiecki ze szpilką.
```html
<div class="tasma" style="--wartosc:.4" role="progressbar" aria-valuemin="0" aria-valuemax="30" aria-valuenow="12" aria-label="Postęp">
  <span class="tasma-liczby" aria-hidden="true"><i>0</i><i>5</i><i>10</i><i>15</i><i>20</i><i>25</i><i>30</i></span>
  <span class="tasma-szpilka" aria-hidden="true"></span>
</div>
```
`--wartosc` od 0 do 1. `--dzialki` (domyślnie 30) to liczba długich kresek.

### Pusty stan
```html
<div class="pusto"><strong>Tu pojawi się paleta</strong>Najpierw wybierz zdjęcie.</div>
```
(`.empty` działa tak samo.) Pusty stan mówi, co zrobić, a nie że czegoś brakuje.

### Komunikat (toast)
```html
<div class="toast" id="toast" role="status" aria-live="polite"></div>
```
Pokaż klasą `.on` (albo `.show`), schowaj po ~2 s. Tekst nazywa wynik tym samym słowem co przycisk: „Pobierz PNG” → „Pobrano PNG”.

### Tabele, drobne
`table` ostylowane globalnie. `.male`: drobny tekst drugorzędny. `.wynik`: duża liczba Bodoni. `.ukryj`: ukrycie. `.sr`: tylko dla czytnika ekranu.

## Jedyny głośny element

**Belka różowej satyny ze strony startowej** (`index.html`, `.hero`): satyna z połyskiem, który raz przesuwa się po tkaninie przy otwarciu, dolny brzeg cięty nożycami zygzakowymi, na niej znak „Pracownia” kursywą Bodoni i trzy sylwetki (przód, bok, tył) rysowane kredą, z liniami ramion, biustu, talii i bioder. Sylwetki pochodzą z tego samego kodu co generator sylwetki.

Na pozostałych stronach satyna pojawia się tylko jako cienki pasek u góry (robi to `body` w CSS). **Nie kopiuj belki satyny na inne strony.** Narzędzia mają być spokojne: papier, karty, fuksja tylko tam, gdzie jest działanie.

Drugi, cichy motyw systemu to **centymetr krawiecki** jako pasek postępu (`.tasma`) i **ścieg** pod aktywną zakładką.

## Tak / nie

Tak:
- Fuksja tylko na rzeczach, które się klika albo które są zaznaczone. Reszta to papier, biel, tiul i atrament.
- Jeden przycisk główny na grupę, reszta `.alt` albo `.cichy`.
- Wszystko, co się dotyka, ma co najmniej 44 px.
- Fokus z klawiatury jest widoczny (robi to CSS, nie wyłączaj go).
- Podglądy i płótna (`canvas`, rysunki SVG) na białym tle `#fff`, żeby kolory były prawdziwe, także w trybie ciemnym.

Nie:
- Żadnych etykiet WIELKIMI LITERAMI z rozstrzelonymi literami nad nagłówkami.
- Żadnych ciągów „A · B · C” w interfejsie. Pisz zdaniem albo przecinkami.
- Żadnej strzałki „→” doklejanej do przycisków i linków.
- Żadnego wyróżniania jednego słowa w nagłówku kursywą lub kolorem.
- Żadnych numerów 01 / 02 / 03, chyba że treść naprawdę jest kolejnością (np. dni planu).
- Żadnych nowych kolorów, gradientów i cieni poza tokenami. Żadnych emoji w interfejsie.
- Żadnych zewnętrznych zasobów w czasie działania (fonty, skrypty, obrazy). Wszystko lokalnie i w `sw.js`.
- Żadnych imion ani danych osobowych w plikach (repozytorium jest publiczne).

## Teksty

- Po polsku, zdania od wielkiej litery, bez wielkich liter w środku („Tabela rozmiarów”, nie „Tabela Rozmiarów”).
- Zwykłe czasowniki w trybie rozkazującym na przyciskach: „Pobierz PNG”, „Dodaj rysunek”, „Wyczyść postęp”. Nie „Zatwierdź”, nie „OK”.
- Ta sama czynność ma tę samą nazwę wszędzie: przycisk, komunikat, podpowiedź.
- Lead pod tytułem: co zrobisz i co dostaniesz, jedno lub dwa zdania.
- Błąd mówi, co się stało i jak to naprawić: „Ten plik to nie obraz. Wybierz PNG albo JPG.” Bez przepraszania.
- Pusty stan zaprasza do działania: „Najpierw wybierz zdjęcie.”
- Zwracamy się na „ty”, rzeczowo, bez wykrzykników.
