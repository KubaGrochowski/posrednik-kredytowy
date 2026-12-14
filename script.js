const form = document.getElementById('form');
const status = document.getElementById('status');
const button = form.querySelector('button[type=submit]');

// "Wybierz ofertę X" zaznacza tę ofertę w formularzu
document.querySelectorAll('[data-offer]').forEach((link) => {
  link.addEventListener('click', () => {
    form.querySelector(`[data-offer-input="${link.dataset.offer}"]`).checked = true;
    setError('oferta', '');
  });
});

const rules = {
  oferta: () => (form.elements.oferta.value ? '' : 'Wybierz jedną z trzech ofert.'),
  imie: (v) => (v.trim() ? '' : 'Wpisz imię i nazwisko.'),
  telefon: (v) => (/^\+?\d{9,15}$/.test(v.replace(/[\s()-]/g, '')) ? '' : 'Wpisz numer telefonu, co najmniej 9 cyfr.'),
  email: () => (form.elements.email.validity.valid ? '' : 'Sprawdź adres e-mail, np. anna@poczta.pl.'),
  zgoda: () => (form.elements.zgoda.checked ? '' : 'Zaznacz zgodę, żebym mógł się z Tobą skontaktować.'),
};

function setError(name, message) {
  document.getElementById(`e-${name}`).textContent = message;
  const el = form.elements[name];
  if (el instanceof Element) el.setAttribute('aria-invalid', String(Boolean(message)));
}

function check(name) {
  const message = rules[name](form.elements[name].value);
  setError(name, message);
  return !message;
}

function show(message, bad) {
  status.textContent = message;
  status.classList.toggle('bad', bad);
}

form.noValidate = true;

// Po poprawieniu pola błąd znika od razu
form.addEventListener('input', ({ target }) => {
  const error = document.getElementById(`e-${target.name}`);
  if (error && error.textContent) check(target.name);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled) return;
  show('', false);

  const invalid = Object.keys(rules).filter((name) => !check(name));
  if (invalid.length) {
    const el = form.elements[invalid[0]];
    (el instanceof Element ? el : el[0]).focus();
    return;
  }

  const endpoint = form.getAttribute('action');
  if (!endpoint) {
    show('Formularz nie jest jeszcze podłączony, więc zapytanie nie zostało wysłane. Zadzwoń: 000 000 000.', true);
    return;
  }

  button.disabled = true;
  setLabel(button, 'Wysyłam…');
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      body: new FormData(form),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(response.status);
    form.reset();
    show('Zapytanie wysłane. Oddzwonię na podany numer.', false);
    toast('Zapytanie wysłane.');
  } catch {
    show('Nie udało się wysłać zapytania. Spróbuj ponownie albo zadzwoń: 000 000 000.', true);
  } finally {
    button.disabled = false;
    setLabel(button, 'Wyślij zapytanie');
  }
});
