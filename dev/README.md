# Pracownia: sprawdzenia przed publikacją (dev/)

Jedno polecenie mówi, czy drzewo można wypchnąć na GitHub Pages:

```
python3 dev/sprawdz.py
```

Na końcu jest podsumowanie i `WYNIK: można publikować` albo `WYNIK: NIE publikować`. Kod wyjścia 0 albo 1.
Skrypty tylko czytają: nie zmieniają plików, git ani ustawień. Wyjątek to `zbuduj_sw.py --pisz` i `--wydanie` oraz `powiazania.py --pisz`, które trzeba wywołać świadomie.

Biorą pod uwagę tylko pliki śledzone przez git (`git ls-files`). Plik, który leży na dysku, ale nie jest dodany do git, na serwerze nie istnieje.

## Co robi każdy skrypt

| Skrypt | Co sprawdza |
| --- | --- |
| `zbuduj_sw.py` | Wylicza, co powinno być w `PLIKI` w `sw.js`, i porównuje z tym, co jest: brakujące, nadmiarowe, powtórzone wpisy i wpisy bez pliku w git (jeden taki plik psuje całą instalację offline). Ostrzega, gdy pliki z listy zmieniły się bez podbicia `WERSJA`. `--pisz` przepisuje listę i podbija `WERSJA`. |
| `sprawdz_linki.py` | Każdy lokalny `href`, `src`, `url()`, `fetch()`, `import`, `new Worker()` i `new URL()` w śledzonym HTML i JS prowadzi do pliku w git, z tą samą wielkością liter. Kafle na stronie startowej, kotwice między stronami (`instalacja.html#…`, `narzedzia.html#…`, `formy.html#…`), pliki z `pakiet/pakiet.json` (rozmiar i sha256), ścieżki w JSON i w manifeście. |
| `prywatnosc.py` | Zakazane słowa, ścieżki domowe i adresy e-mail w plikach z git: tekst, surowe bajty (UTF-8, UTF-16), PDF, ZIP (`.brush`, `.brushset`, `.swatches`), plisty, PSD, PNG, JPEG, nazwy plików. Tryby: `--drzewo` (domyślny), `--indeks` (to, co idzie do commita), `--historia` (wszystkie commity, tylko raport), `--pliki A B` (pliki przed `git add`). |
| `powiazania.py` | Powiązania Tkaniny ↔ Szwy ↔ Słownik mody: każde `tkaniny_id` w `szwy.json` jest w `tkaniny.json`, każde pole `slownik` jest hasłem w `slownik.json` (błąd), a pola zgadzają się z dopasowaniem po nazwach (uwaga). `--pisz` wylicza pola z nazw, `--luki` wypisuje, czego nie da się dopasować pewnie. |
| `test_dym.py` | Playwright: każda strona w chromium i webkit, 1180×820 i 820×1180, jasny i ciemny. Bez `pageerror`, `console.error`, nieudanych żądań i poziomego przewijania. Potem service worker: instalacja, cały `PLIKI` w pamięci, każda strona otwiera się i przeładowuje offline. Własny serwer na wolnym porcie, zawsze zatrzymywany. `--szybko`: tylko chromium 1180×820. |
| `sprawdz.py` | Uruchamia wszystko po kolei i drukuje podsumowanie. `--szybko`, `--bez-dymu`, `--historia`, `--slowa PLIK`, `--raport PLIK.md`. |
| `_wspolne.py`, `_serwer.py` | Pomocnicze: odczyt git i `sw.js`; serwer testowy (tylko pliki z git, pod `/pracownia/`). |

## Przygotowanie

- Python 3.10 lub nowszy. Skany `sprawdz_linki.py`, `zbuduj_sw.py` i `prywatnosc.py` (bez PDF) działają na systemowym `python3`. Playwright (`test_dym.py`) i PyMuPDF (skan PDF w `prywatnosc.py`) mają środowisko w `../pracownia-plany/.venv`: `../pracownia-plany/.venv/bin/python3 dev/sprawdz.py`. Własne środowisko: `python3 -m venv .venv && .venv/bin/pip install playwright pymupdf && .venv/bin/python -m playwright install chromium webkit`.
- Lista zakazanych słów jest prywatna i leży poza repo. Wskaż ją raz:
  `export PRACOWNIA_ZAKAZANE=../pracownia-plany/zakazane.txt` (w `~/.zshrc` daj ścieżkę bezwzględną, np. `$HOME/Projects/pracownia-plany/zakazane.txt`), `git config pracownia.zakazane <ścieżka>` (czyta to hook pre-commit) albo podawaj `--slowa PLIK`.
  Bez listy `prywatnosc.py` kończy się błędem (kod 2), chyba że świadomie dasz `--tylko-ogolne`.
- Fałszywe alarmy wpisuj do `dev/prywatnosc-wyjatki.txt`: `sha256 [ścieżka]  # powód`. Skan sam wypisuje sha256 linii z trafieniem. W komentarzu nie powtarzaj zakazanego słowa.

## Jak dodać stronę

1. Utwórz `nazwa.html` w korzeniu. Nagłówek skopiuj z istniejącej podstrony (szablon w `DESIGN.md`): ikona, manifest, `apple-touch-icon`, oba `theme-color`, `pracownia.css`, `header.pasek` z `a.wroc` i `h1`, notka `p.wstep[data-wstep]`, `<script src="arkusz.js">`, rejestracja `sw.js`.
2. Skrypty strony to `nazwa.js` w korzeniu albo biblioteka w `vendor/`. Dodaj do git każdy plik, który strona ładuje: `git add nazwa.html nazwa.js`.
3. Strona pokazowa albo testowa ma w nazwie `-demo` lub `-test`: wtedy nie idzie do `PLIKI` i nic do niej nie linkuje.
4. `python3 dev/zbuduj_sw.py` pokaże, czego brakuje w `PLIKI`. Popraw ręcznie albo uruchom `python3 dev/zbuduj_sw.py --pisz` (przepisze tylko listę, jeden plik w wierszu). Nowy plik z `vendor/` dopisz ręcznie: lista vendor jest ręczna.
5. Każda zmiana pliku z `PLIKI` wymaga podbicia `WERSJA`, inaczej iPad zostanie przy starej wersji. Podbija integrator, raz, przed wypchnięciem na main: `python3 dev/zbuduj_sw.py --wydanie`. Gałęzie robocze `WERSJA` nie ruszają, więc nie kłócą się o `sw.js`. Hak `dev/hooks/pre-push` (`git config core.hooksPath dev/hooks`) blokuje wypchnięcie na main bez podbicia.
6. Kafel na stronie startowej (`<a class="kafel" href="nazwa.html">`) dodaje integrator według notatki integracyjnej.
7. Linkujesz `strona.html#cos`? Strona docelowa musi mieć `id="cos"` (albo zakładkę `data-tab="cos"`).
8. Pliki wygenerowane (PDF, PSD, ZIP, PNG) sprawdź przed dodaniem: `python3 dev/prywatnosc.py --pliki pakiet/nowy.zip`.
9. Na koniec `python3 dev/sprawdz.py` (albo `--szybko`). Publikuj tylko przy `WYNIK: można publikować`.
