# Dostępność – BizCalc PL

Cel: WCAG 2.2, poziom AA. Wzorzec: cappy-a11y v1.
Ostatni przegląd: 2026-12-26 (axe-core w Chrome, klawiatura sprawdzona skryptem, szerokość 320 px czyli powiększenie 400%, zwiększone odstępy tekstu, ograniczony ruch, czytanie kodu).
Czytnik ekranu (NVDA) i test ręczny: jeszcze nie wykonane.

Błędy WCAG w axe przed i po poprawkach: 149 → 0. Liczone łącznie na wszystkich ekranach, po polsku i angielsku, przy 1280 i 320 px. Test automatyczny wykrywa tylko część problemów.

## Spełnione

- [x] Język strony zmienia się razem z przełącznikiem PL/EN (3.1.1)
- [x] Link do treści, `<main>` i nagłówki (1.3.1, 2.4.1)
- [x] Widoczny fokus na każdym przystanku Tab (2.4.7)
- [x] Kontrast tekstu co najmniej 4,5 : 1 na sprawdzonych ekranach (1.4.3)
- [x] Powiększenie 400% (320 px) bez przewijania strony w bok (1.4.10)
- [x] Zwiększone odstępy tekstu nie psują układu (1.4.12)
- [x] Tabele, wykresy i pomoc [?] działają z klawiatury (2.1.1)
- [x] Wykresy mają opis i wartości w tekście (1.1.1)
- [x] Błędne pole ma opis błędu pod spodem i jest z nim połączone (3.3.1)
- [x] Najważniejszy wynik jest ogłaszany po zmianie danych (4.1.3)

## Do zrobienia

- [ ] Test z NVDA i ręczny test klawiaturą.

## Znane ograniczenia

- Kroje pisma są pobierane z Google Fonts, tak jak wcześniej. Bez sieci działają kroje systemowe. Przeniesienie ich do repozytorium to osobna decyzja.
- Szerokie tabele przewijają się we własnej ramce, także klawiaturą.

## Zgłaszanie problemów

Problemy z dostępnością: zakładka Issues w tym repozytorium albo kontakt przez cappysoft.pl.
