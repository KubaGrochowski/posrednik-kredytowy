# Strona pośrednika kredytowego

Statyczna strona: wgraj pliki na dowolny hosting (bez `.claude` i `README.md`).

## 1. Stałe w `script.js`

| Stała | Na co zmienić |
| --- | --- |
| `BANK_NAME` | nazwa banku w mianowniku; wstawia się wszędzie na stronie |
| `FORM_ENDPOINT` | adres formularza, np. `https://formspree.io/f/abcd1234` |

Dopóki `FORM_ENDPOINT` zawiera `TWOJE_ID`, formularz informuje, że zgłoszenie nie zostało wysłane.

## 2. „Znajdź i zamień” w całym folderze

| Placeholder | Na co zmienić |
| --- | --- |
| `[Imię Nazwisko]` | imię i nazwisko |
| `[Miasto]` | miasto w mianowniku, np. Kraków |
| `[Mieście]` | miasto w miejscowniku, np. Krakowie |
| `000&nbsp;000&nbsp;000` i `+48000000000` | telefon wyświetlany i w linkach |
| `kontakt@example.pl` | e-mail (zamień przed domeną) |
| `www.example.pl` | domena |
| `[X]`, `[Y]` | lata doświadczenia, liczba kredytów |
| `[Nazwa działalności]`, `[NIP]`, `[ulica i numer]`, `[kod pocztowy]` | dane firmy |
| `[nr KNF]` | numer w rejestrze KNF |
| `[okres przechowywania]` | polityka prywatności, np. 12 miesięcy |
| `Przykładowy Bank` | jak `BANK_NAME`; tekst widoczny bez JavaScriptu |
| `9:00–17:00` i `Mo-Fr 09:00-17:00` | godziny pracy (strona i dane strukturalne) |

Tytuł strony zmieści się w 60 znakach, jeśli miasto i nazwisko mają razem do 17 znaków.

## 3. Zdjęcia w folderze `img`

| Plik | Wymiary |
| --- | --- |
| `doradca.webp` | 800 × 880, portret |
| `o-mnie.webp` | 880 × 660, np. przy biurku |

`og.png` nie zawiera danych klienta i może zostać.

## 4. Przed publikacją

- Sprawdź tekst „O mnie” i obie polityki. To wzory, polityki powinien przejrzeć prawnik.
- Wyślij zgłoszenie testowe i sprawdź skrzynkę, także spam.
- Nie publikuj strony z placeholderami: jest otwarta dla Google.
- Po publikacji zgłoś `sitemap.xml` w Google Search Console.
