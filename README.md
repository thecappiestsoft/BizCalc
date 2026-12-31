# BizCalc PL – kalkulatory finansowe i podatkowe

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [BizCalc na CappySoft.pl](https://cappysoft.pl/2026/11/17/bizcalc-pl/)

Offline'owa aplikacja (HTML + CSS + czysty JavaScript, bez bibliotek i bez kompilacji) dla lekcji
Biznesu i Zarządzania: wynagrodzenia (UoP / zlecenie / dzieło), próg rentowności, kredyty
(raty równe i malejące), porównanie form opodatkowania JDG oraz panel stawek dla nauczyciela.

- Język interfejsu: **PL | EN** (przełącznik w nagłówku, wybór zapamiętywany)
- Wygląd (skórka): **Zeszyt w kratkę** (domyślny) lub **Kalkulator kasowy**, przełączane ikonami w nagłówku
- Motyw: **jasny / ciemny** (przycisk z ikoną). W skórce Zeszyt tryb ciemny to „szkolna tablica” (dobra na rzutnik)
- Każdy kalkulator pokazuje **rozwiązanie krok po kroku** (wzory z podstawionymi liczbami). **Tryb ćwiczenia**
  zakrywa wyniki kroków: uczeń liczy sam i odsłania je kliknięciem
- Stopka: © 2026 CappySoft.pl

## Uruchomienie

Kliknij dwukrotnie `index.html`. Serwer nie jest potrzebny, bo skrypty są klasyczne (nie moduły ES),
więc działają też z `file://`. Opcjonalnie: `npm start` (http-server na porcie 8080).

## Publikacja na GitHub Pages

Aplikacja to statyczna strona (bez kompilacji), więc publikuje się ją bez żadnych dodatkowych kroków:

1. Utwórz repozytorium na GitHubie i wgraj do niego **zawartość** tego folderu, tak aby `index.html`
   był w głównym katalogu repozytorium:
   ```bash
   git init
   git add .
   git commit -m "BizCalc PL"
   git branch -M main
   git remote add origin https://github.com/<użytkownik>/<repozytorium>.git
   git push -u origin main
   ```
   (Można też przeciągnąć pliki w przeglądarce: *Add file → Upload files*. Pamiętaj o ukrytych plikach
   `.nojekyll` i `.github/`.)
2. W repozytorium wejdź w **Settings → Pages**, w sekcji *Build and deployment* wybierz
   **Source: Deploy from a branch**, gałąź **main** i folder **/ (root)**, a potem **Save**.
3. Po 1–2 minutach strona będzie dostępna pod adresem `https://<użytkownik>.github.io/<repozytorium>/`.

Plik `.nojekyll` wyłącza przetwarzanie Jekyll, dzięki czemu GitHub serwuje pliki dokładnie tak, jak są.
Wszystkie ścieżki są względne, więc aplikacja działa też w podkatalogu repozytorium. Przy każdym pushu
GitHub Actions (`.github/workflows/test.yml`) uruchamia testy obliczeń.

## Wersja w jednym pliku

```bash
npm run build:single   # albo: node tools/build-single.js
```
Tworzy `dist/bizcalc-pl.html`, czyli całą aplikację (style, skrypty i ikonę) w jednym pliku, który
łatwo wysłać mailem albo skopiować na pendrive. Do edycji kodu używaj plików źródłowych, a ten plik
generuj ponownie po każdej zmianie.

## Testy

```bash
npm test        # albo: node --test tests/tax.test.js tests/i18n.test.js
```
Wymagany Node.js ≥ 18, nic nie trzeba instalować. Testy sprawdzają obliczenia co do grosza
(np. płaca minimalna 2026 daje 3605,85 zł netto i 5790,28 zł kosztu pracodawcy) oraz zgodność
kluczy w słownikach PL/EN.

## Struktura katalogów

```
bizcalc-pl/
├── .github/workflows/test.yml # automatyczne testy na GitHubie
├── .nojekyll                  # GitHub Pages: serwuj pliki bez Jekylla
├── .editorconfig / .gitignore # wspólne ustawienia edytora, pliki pomijane w git
├── tools/build-single.js      # składa aplikację w jeden plik (dist/bizcalc-pl.html)
├── index.html                 # szkielet: nagłówek, zakładki, panele, stopka, kolejność skryptów
├── assets/favicon.svg
├── css/
│   ├── fonts.css              # opcjonalne czcionki lokalne (offline) – szablon @font-face
│   ├── variables.css          # TOKENY: kolory/czcionki dla 2 skórek × 2 motywy
│   ├── base.css               # reset, tło, nagłówek, zakładki, stopka
│   ├── components.css         # przyciski, pola, stepper, suwaki ze znacznikami, karty wyboru, tabele…
│   ├── calculator.css         # układ, KPI, kroki rozwiązania, wykresy, porównania, ustawienia
│   └── skins/
│       ├── zeszyt.css         # kształty skórki „Zeszyt”: przekładki zakładek, margines
│       └── kasa.css           # kształty skórki „Kasa”: klawisze, LCD, przełączniki, paragon
├── js/
│   ├── core/
│   │   ├── money.js           # operacje na groszach (toGr, mul, roundPLN…)
│   │   ├── defaultConfig.js   # DEFAULT_TAX_CONFIG – stawki domyślne 2026
│   │   ├── configManager.js   # localStorage + import/eksport JSON + walidacja
│   │   ├── i18n.js            # tłumaczenia, odmiana liczebników, formatowanie kwot
│   │   ├── theme.js           # przełącznik motywu jasny/ciemny
│   │   ├── skin.js            # przełącznik skórki zeszyt/kasa
│   │   └── utils.js           # debounce, CSV (BOM, „;”), schowek, pobieranie plików
│   ├── i18n/
│   │   ├── pl.js              # słownik polski
│   │   └── en.js              # słownik angielski
│   ├── calc/                  # CZYSTE silniki obliczeń (bez DOM, testowane)
│   │   ├── calcSalaries.js
│   │   ├── calcBep.js
│   │   ├── calcLoans.js
│   │   └── calcJdg.js
│   ├── ui/                    # komponenty wielokrotnego użytku
│   │   ├── inputs.js / tooltips.js / pinCompare.js
│   │   ├── steps.js           # rozwiązanie krok po kroku + tryb ćwiczenia
│   │   └── charts.js          # wykres kaskadowy, słupki skumulowane, interaktywny wykres liniowy SVG
│   ├── views/                 # jedna zakładka = jeden plik (odczyt formularza → silnik → render)
│   │   ├── salariesView.js
│   │   ├── bepView.js
│   │   ├── loansView.js
│   │   ├── jdgView.js
│   │   └── settingsView.js    # formularz generowany ze schematu SCHEMA
│   └── app.js                 # start, zakładki, rozgłaszanie zmian języka/stawek
└── tests/
    ├── tax.test.js            # testy silników (co do 1 grosza)
    └── i18n.test.js           # spójność słowników PL/EN
```

### Zasady architektury

1. **Warstwy:** `calc/` liczy (wejście w PLN, wynik w groszach), `views/` czyta formularz i renderuje,
   `ui/` zawiera komponenty wspólne. Silniki nie dotykają DOM, więc można je testować w Node.
2. **Przestrzeń nazw:** każdy plik rejestruje się w `window.BizCalc` (`BizCalc.calc.salaries`,
   `BizCalc.views.bep`, …). Kolejność `<script>` w `index.html` ma znaczenie.
3. **Grosze:** wszystkie kwoty w silnikach to liczby całkowite (`…Gr`). Zaliczkę PIT i podstawę
   opodatkowania zaokrągla się do pełnych złotych (`money.roundPLN`).
4. **Teksty:** żadnych napisów „na sztywno”. W HTML używaj `data-i18n="klucz"`
   (`data-i18n-attr="aria-label:klucz"` dla atrybutów), a w JS `BizCalc.i18n.t('klucz')`.
   Nowy klucz dodaj do **obu** plików w `js/i18n/`, a `npm test` sprawdzi, czy żadnego nie brakuje.

### Wygląd: skórki i tokeny

Atrybuty `data-skin` (`zeszyt` | `kasa`) i `data-theme` (`light` | `dark`) na `<html>` wybierają zestaw
tokenów w `css/variables.css`. Komponenty używają wyłącznie tokenów (`--ink`, `--surface`, `--accent`,
`--primary`, `--hl-*`, `--c-*`…), a charakterystyczne kształty każdej skórki są w `css/skins/<skórka>.css`.
Elementy tylko dla jednej skórki oznacz klasą `only-zeszyt` lub `only-kasa`.

**Czcionki:** Lexend, Caveat i JetBrains Mono (Zeszyt) oraz Archivo, Space Mono i VT323 (Kasa) ładują się
z Google Fonts. Bez internetu działają zamienniki systemowe. Aby mieć pełny wygląd offline, pobierz pliki
`.woff2` do `assets/fonts/` i odkomentuj bloki w `css/fonts.css`.

### Jak dodać…

- **nową skórkę:** wartość w `SKINS` (`js/core/skin.js`), tokeny w `variables.css`, plik `css/skins/<nazwa>.css`, przycisk `data-skin` w nagłówku i etykieta `skin.<nazwa>` w PL/EN.

- **nowy parametr stawek:** `defaultConfig.js` → pole w `SCHEMA` w `settingsView.js` → etykieta `cfg.<ścieżka>` w PL/EN.
- **nowy język:** skopiuj `js/i18n/en.js` → `xx.js`, dołącz go w `index.html`, dodaj przycisk `data-lang="xx"` i locale w `LOCALES` (`i18n.js`).
- **nową zakładkę:** sekcja `tab-panel` + przycisk `role="tab"` w `index.html`, plik w `js/views/` z `init()` i `refresh()`, nazwa w `TABS` w `app.js`.

## Uwagi merytoryczne

- Składki ZUS pracownika i pracodawcy są zaokrąglane **każda osobno** (tak jak w deklaracjach ZUS
  i listach płac). Specyfikacja zaokrąglała ich sumę, co przy płacy minimalnej daje wynik różny o 1 gr
  od rzeczywistych list płac (3605,86 zamiast 3605,85 zł).
- Kalkulator płac liczy miesiąc w I progu podatkowym. Nie uwzględnia przekroczenia progu 120 000 zł
  w ciągu roku ani limitu 30-krotności podstawy składek emerytalno-rentowych.
- Porównywarka JDG to uproszczenie dydaktyczne: rozliczenie roczne, stały ZUS, bez ulg.
- Stawki domyślne odpowiadają 2026 r. (płaca minimalna 4806 zł, minimalna zdrowotna 432,54 zł,
  ryczałt 498,35 / 830,58 / 1495,04 zł, limit odliczenia zdrowotnej na liniowym 14 100 zł,
  duży ZUS 1926,76 zł, preferencyjny 456,19 zł). Na nowy rok zmień je w zakładce **Ustawienia**.
- Aplikacja nie zastępuje porady podatkowej.

---

## English (short)

Offline vanilla-JS calculators for Polish payroll, break-even, loans and sole-trader taxation,
with a PL/EN UI, light/dark theme and a teacher settings panel (localStorage + JSON import/export).
Open `index.html` directly; run `npm test` for the unit tests. Business logic lives in `js/calc/`
(pure functions, amounts in grosze), UI in `js/views/` and `js/ui/`, translations in `js/i18n/`.

## Program na Windows, macOS i Linux

Gotowe wersje, które działają bez internetu i przeglądarki, są w [wydaniach](https://github.com/thecappiestsoft/BizCalc/releases/latest). Nie mają płatnego podpisu, więc przy pierwszym uruchomieniu system pokaże ostrzeżenie.

Buduje je GitHub Actions z folderu [`desktop/`](desktop): podnieś wersję w `desktop/package.json`, scal zmianę i dodaj tag z tym samym numerem, np. `v1.0.1`. Paczki trafią do szkicu wydania.
