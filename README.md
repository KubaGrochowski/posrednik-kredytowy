# Strona pośrednika kredytowego

Statyczna strona: wgraj pliki na dowolny hosting (bez `.claude` i `README.md`).

## Do podmiany przed publikacją

Użyj „znajdź i zamień” w całym folderze:

| Teraz | Na co |
| --- | --- |
| `Jan Kowalski` | imię i nazwisko klienta |
| `Przykładowy Bank` (także `Przykładowym Bankiem`, `Przykładowym Banku`, `Przykładowego Banku`) | nazwa banku |
| `000 000 000` i `+48000000000` | telefon |
| `kontakt@example.pl` | e-mail (zamień przed domeną) |
| `www.example.pl` | domena (HTML, `robots.txt`, `sitemap.xml`) |
| `do uzupełnienia` | numer w rejestrze KNF, NIP, adres |

`og.png` (obrazek przy udostępnianiu linku) zawiera nazwisko, więc też wymaga podmiany.

## Podłączenie formularza (Formspree)

1. Załóż konto na https://formspree.io, najlepiej na e-mail klienta, i potwierdź adres.
2. Utwórz nowy formularz i skopiuj jego adres: `https://formspree.io/f/TWOJE_ID`.
3. W `index.html` wpisz go w `<form id="form" action="">`.
4. Wyślij zgłoszenie testowe i sprawdź skrzynkę, także spam.

Dopóki `action` jest puste, strona informuje, że zapytanie nie zostało wysłane.

## SEO lokalne

Dopisz miasto w `<title>`, opisie, nagłówku H1 i `areaServed` w danych strukturalnych.
Po publikacji zgłoś `sitemap.xml` w Google Search Console.

## Wersja testowa

Strona ma teraz `noindex`, żeby Google nie pokazywał danych zastępczych.
Przed startem zmień w `index.html` znacznik `robots` na `index, follow, max-image-preview:large`.
Bez tego strona nie pojawi się w wynikach wyszukiwania.
