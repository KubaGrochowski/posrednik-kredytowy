# Strona pośrednika kredytowego

Statyczna strona: wgraj pliki na dowolny hosting (bez `.claude`, `propozycje` i `README.md`).

## 1. Stałe w `script.js`

| Stała | Na co zmienić |
| --- | --- |
| `BANK_NAME` | nazwa banku w mianowniku; wstawia się wszędzie na stronie |
| `FORM_ENDPOINT` | adres formularza, np. `https://formspree.io/f/abcd1234` |

Dopóki `FORM_ENDPOINT` zawiera `TWOJE_ID`, formularz informuje, że zgłoszenie nie zostało wysłane.

## 2. „Znajdź i zamień” w całym folderze

| Placeholder | Na co zmienić |
| --- | --- |
| `kontakt@example.pl` | e-mail (zamień przed domeną) |
| `kubagrochowski.github.io/posrednik-kredytowy` | własna domena, gdy ją podłączysz |
| `[Nazwa działalności]`, `[NIP]`, `[ulica i numer]`, `[kod pocztowy]` | dane firmy |
| `[nr KNF]` | numer w rejestrze KNF |
| `[okres przechowywania]` | polityka prywatności, np. 12 miesięcy |
| `Przykładowy Bank` | jak `BANK_NAME`; tekst widoczny bez JavaScriptu |
| `9:00–17:00` i `Mo-Fr 09:00-17:00` | godziny pracy (strona i dane strukturalne) |

## 3. Zdjęcie w folderze `img`

| Plik | Wymiary |
| --- | --- |
| `doradca.webp` | 800 × 880, portret |

`og.png` nie zawiera danych klienta i może zostać.

## 4. Animacje

| Plik | Co robi |
| --- | --- |
| `miasto.js` | żyjące miasto na starcie i ulica nad stopką (canvas) |
| `ruch.js` | przejścia między sekcjami, wejścia elementów, lista etapów z tramwajem |

Przycisk pauzy zatrzymuje ruch tła. Gdy ktoś ma w systemie wyłączone animacje, strona jest nieruchoma i w pełni czytelna.

## 5. Przed publikacją

- Sprawdź tekst „O mnie” i obie polityki. To wzory, polityki powinien przejrzeć prawnik.
- Wyślij zgłoszenie testowe i sprawdź skrzynkę, także spam.
- Strona działa na GitHub Pages: https://kubagrochowski.github.io/posrednik-kredytowy/
- Na razie jest ukryta przed Google. Po uzupełnieniu danych zmień w `index.html` `noindex, follow` na `index, follow, max-image-preview:large`.
- Po publikacji zgłoś `sitemap.xml` w Google Search Console.
