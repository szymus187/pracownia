# Pracownia

Szkicownik, krojownia i ściągi do projektowania ubrań na iPadzie. Działa w Safari, także bez internetu.

**Strona:** https://szymus187.github.io/pracownia/

![Ekran startowy Pracowni na iPadzie poziomo: wyzwanie dnia, plan na 30 dni i spis narzędzi](docs/start.png)

## Co potrafi

**Rysuj i krój**
- **Sylwetka.** Croquis 8–10 głów: przód, tył i bok, z suwakami proporcji. PNG, SVG i PSD z warstwami do Procreate.
- **Wzory.** Pepitka, kratki, paski, jodełka, grochy jako raport bez widocznych łączeń. Do tego płachta i paleta do Procreate.
- **Rysunek techniczny.** Rysunek płaski ubrania, przód i tył, złożony z części, oraz karta techniczna A4 w PDF.
- **Formy.** Spódnice, góra i spodnie z twoich wymiarów (konstrukcje FreeSewing), wydruk 1:1 na kartkach A4.

**Twoja praca**
- **Pakiet.** Pędzle, palety, szablony i ściągi do zainstalowania na iPadzie bez kabla.
- **Teczka.** Wszystko, co wyszło z narzędzi, od najnowszego, z miniaturą i powrotem do narzędzia.
- **Moodboard.** Zdjęcia, kolory i tkaniny na jednej tablicy, PNG do druku.
- **Plan kolekcji.** Looki, tkaniny, etapy i terminy, lineup A3.
- **Kalendarz.** Zajęcia, oddania i terminy kolekcji, eksport do Kalendarza.
- **Portfolio.** Kolekcje, moodboardy i rysunki w jednym PDF na A4 albo A3.

**Kolor i wzór**
- **Podgląd wzoru.** Raport prosto i z przesunięciem, od razu na ubraniu.
- **Paleta ze zdjęcia.** 4–12 kolorów z kodami HEX, do Procreate i Affinity.
- **Harmonie kolorów.** Dobór kolorów i proporcje na stroju.
- **Kalkulator płótna.** Centymetry i dpi na piksele i z powrotem.

**Krój i szyj**
- **Wymiary.** Profile wymiarów z rysunkiem, gdzie mierzyć.
- **Wykrój na A4.** Duży PDF z wykrojem podzielony na kartki A4 w skali 1:1.
- **Układ na tkaninie.** Elementy formy na belce i metry do kupienia.
- **Tabela rozmiarów.** Rozmiar bazowy i własne skoki.
- **Przeliczniki.** Cale, rozmiary, buty, gramatura, igły, guziki i zamki.
- **Tkaniny.** 65 tkanin i dzianin: splot, gramatura, igła, pranie.
- **Szwy i wykończenia.** 31 technik z przekrojem warstw i kolejnością szycia.
- **Wycena modelu.** Koszt uszycia, marża i VAT, cena hurtowa i detaliczna.

**Ucz się i buduj markę**
- **Ilustracja modowa.** 10 lekcji krok po kroku, od proporcji do warstw w Procreate.
- **Skan szkicu.** Zdjęcie kartki zamienione na czystą linię: PNG 300 dpi i PSD.
- **Plan na 30 dni.** Codziennie 20–30 minut rysowania, od sylwetki do kolekcji.
- **Wyzwanie dnia.** Codziennie nowe zadanie do szkicownika.
- **Inspiracje.** 201 sukni, detali i rycin z otwartych zbiorów muzeów.
- **Słownik mody.** 179 haseł po polsku, angielsku i francusku, z fiszkami.
- **Gry.** Materiały, epoki, słówka, kolory i szwy w 1–3 minuty.
- **Zestawienie kolekcji.** Rysunki z podpisami na jednej planszy.
- **Metki i hangtagi.** Nazwa marki, kolory i krój pisma, PNG do druku.

**Twoje dane**
- **Kopia zapasowa.** Cała praca w jednym pliku w Plikach albo na iCloud Drive.

## Jak to działa

- **Bez instalowania ze sklepu.** Otwierasz stronę w Safari i dodajesz ją do ekranu głównego. Pracownia otwiera się jak aplikacja.
- **Bez internetu.** Przy pierwszym otwarciu iPad zapisuje Pracownię w pamięci, potem działa offline. Obrazy inspiracji i pliki z Pakietu pobierają się dopiero wtedy, gdy ich użyjesz.
- **Bez konta i bez serwera.** Wymiary, tablice, kolekcje i cała reszta zostają na iPadzie. Zdjęcia wrzucone do narzędzi nie są nigdzie wysyłane.
- **Prosto do aplikacji.** Gotowy plik idzie przez systemowe okno udostępniania do Procreate, Goodnotes, Affinity albo do Plików.
- **Kopia w twoich rękach.** Kopia zapasowa to jeden plik, który zapisujesz sama i z którego przywrócisz pracę.

Strona jest napisana w zwykłym HTML, CSS i JavaScript, bez budowania i bez zewnętrznych usług. Opis budowy jest w [ARCHITEKTURA.md](ARCHITEKTURA.md), zasady wyglądu w [DESIGN.md](DESIGN.md), zasady pracy w repozytorium w [CLAUDE.md](CLAUDE.md).

## Źródła i licencje

Kod i pliki zrobione dla Pracowni (także `tekstury/` i `pakiet/`): licencja MIT, plik [LICENSE](LICENSE). Materiały innych autorów mają własne licencje:

Biblioteki w `vendor/` (pełne licencje leżą obok plików):
- [pdf-lib](https://github.com/Hopding/pdf-lib) 2.11.1: składanie PDF. Licencja MIT, © 2019 Andrew Dillon.
- [pdf.js](https://github.com/mozilla/pdf.js) 6.5.438: podgląd PDF i miniatury. Licencja Apache 2.0, © Mozilla Foundation.
- [FreeSewing](https://freesewing.org) 4.10.2: konstrukcje form (wzory Penelope, Sandy, Bella, Waralee, Breanna). Licencja MIT, © 2017 Joost De Cock and contributors.
  - W tej samej paczce: bezier-js (MIT, Pomax), hooks (MIT, Brian Noguchi), lodash (MIT, jQuery Foundation and other contributors).
- [Color Thief](https://github.com/lokesh/color-thief) 3.5.0: paleta ze zdjęcia. Licencja MIT, © 2015 Lokesh Dhakar.

Fonty w `fonty/`, wszystkie na licencji SIL Open Font License 1.1 (tekst w plikach `OFL-*.txt`):
- [Sofia Sans](https://github.com/lettersoup/Sofia-Sans): krój interfejsu. © 2019 The Sofia Sans Project Authors.
- [Bodoni Moda](https://github.com/indestructible-type/Bodoni): do napisów na moodboardzie i w eksportach. © 2020 The Bodoni Moda Project Authors.
- [Jost](https://github.com/indestructible-type/Jost): do napisów na moodboardzie i w eksportach. © 2020 The Jost Project Authors.

Obrazy w `inspiracje/` pochodzą z otwartych zbiorów muzealnych (domena publiczna i CC0). Przy każdym obrazie są tytuł, data, muzeum, link do strony obiektu i licencja (w aplikacji i w `inspiracje.json`).

| Muzeum | Obrazów | Licencja |
|---|---|---|
| Rijksmuseum, Amsterdam | 81 | Public Domain Mark 1.0 |
| National Museum of African American History and Culture (Smithsonian) | 72 | CC0 1.0 (Smithsonian Open Access) |
| The Metropolitan Museum of Art | 45 | CC0 1.0 (Met Open Access) |
| Cooper Hewitt, Smithsonian Design Museum | 3 | CC0 1.0 (Smithsonian Open Access) |
