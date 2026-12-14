// Wygląd i ruch: menu, przejścia między sekcjami, toast, tik przy dotyku
const root = document.documentElement;
const page = document.getElementById('page');
const menu = document.getElementById('menu');
const burger = document.querySelector('.burger');
const scrim = document.querySelector('.scrim');
const fab = document.querySelector('.fab');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const links = [...menu.querySelectorAll('a')];
const sections = links.map((a) => document.querySelector(a.hash));
let current = 0;

/* Tik */
const hasSwitch = 'switch' in HTMLInputElement.prototype;
function addTick(el) {
  if (!hasSwitch) return;
  const label = document.createElement('label');
  label.className = 'tick';
  label.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  // Kliknięcie z samego inputa nie może uruchomić przycisku drugi raz
  input.addEventListener('click', (e) => e.stopPropagation());
  label.append(input);
  el.append(label);
}
document.querySelectorAll('.btn, .burger, .fab, .menu a, .more-btn').forEach(addTick);
document.addEventListener('click', (e) => {
  if (navigator.vibrate && e.target.closest('a, button, .opt')) navigator.vibrate(6);
  // Nakładka przejmuje dotknięcie, więc wysyłkę trzeba wywołać samemu
  const submit = e.target.closest('.tick') && e.target.closest('button[type=submit]');
  if (submit) setTimeout(() => submit.form.requestSubmit());
});

function setLabel(el, text) {
  el.firstChild.nodeValue = text;
}

/* Toast */
const toastEl = document.getElementById('toast');
let toastTimer;
function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

/* Menu */
let menuOpen = false;
let settle;
links.forEach((a, i) => a.style.setProperty('--n', i));
menu.inert = true;

// Skalowanie i przycięcie liczone względem widocznego fragmentu strony
function anchorPage() {
  page.style.transformOrigin = `50% ${scrollY + innerHeight / 2}px`;
  page.style.setProperty('--ct', `${scrollY}px`);
  page.style.setProperty('--cb', `${Math.max(0, page.offsetHeight - scrollY - innerHeight)}px`);
}
function beginMenu() {
  clearTimeout(settle);
  if (!root.classList.contains('menu-on')) {
    anchorPage();
    root.classList.add('menu-on');
    menu.getBoundingClientRect(); // stan początkowy przed animacją
  }
}
function setMenu(next, focus = true) {
  beginMenu();
  root.classList.remove('drag');
  menuOpen = next;
  root.classList.toggle('menu-open', menuOpen);
  root.style.setProperty('--p', menuOpen ? 1 : 0);
  burger.setAttribute('aria-expanded', menuOpen);
  burger.setAttribute('aria-label', menuOpen ? 'Zamknij menu' : 'Menu');
  menu.inert = !menuOpen;
  page.inert = menuOpen;
  fab.inert = menuOpen;
  if (focus) (menuOpen ? links[current] : burger).focus({ preventScroll: true });
  if (!menuOpen) settle = setTimeout(() => root.classList.remove('menu-on'), calm.matches ? 0 : 620);
}
burger.addEventListener('click', () => setMenu(!menuOpen));
scrim.addEventListener('click', () => setMenu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) setMenu(false); });
addEventListener('resize', () => { if (root.classList.contains('menu-on')) anchorPage(); });

// Przeciąganie: od prawej krawędzi otwiera (70px), w prawo zamyka (60px)
function drag(el, opening) {
  let startX = null;
  let dx = 0;
  let moving = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    startX = e.clientX; dx = 0; moving = false;
  });
  el.addEventListener('pointermove', (e) => {
    if (startX === null) return;
    dx = opening ? startX - e.clientX : e.clientX - startX;
    if (!moving && dx > 8) {
      moving = true;
      el.setPointerCapture(e.pointerId);
      beginMenu();
      root.classList.add('drag');
    }
    if (moving) {
      const part = Math.min(1, Math.max(0, dx / menu.offsetWidth));
      root.style.setProperty('--p', opening ? part : 1 - part);
    }
  });
  const end = (cancelled) => {
    if (startX === null) return;
    startX = null;
    if (moving) setMenu(opening ? !cancelled && dx >= 70 : cancelled || dx < 60, false);
  };
  el.addEventListener('pointerup', () => end(false));
  el.addEventListener('pointercancel', () => end(true));
}
drag(document.querySelector('.edge'), true);
drag(menu, false);
drag(scrim, false);

/* Przejście do sekcji */
let going = false;
async function go(index) {
  if (going) return;
  going = true;
  const target = sections[index];
  const dir = index < current ? -1 : 1;
  if (menuOpen) setMenu(false, false);
  else anchorPage();
  if (calm.matches) {
    jump(target, index);
  } else {
    const out = page.animate(
      [{}, { transform: `translateX(${-7 * dir}%) scale(.95)`, filter: 'blur(6px)', opacity: 0 }],
      { duration: 360, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' },
    );
    await out.finished;
    clearTimeout(settle);
    root.classList.remove('menu-on');
    jump(target, index);
    const enter = page.animate(
      [
        { transform: `translateX(${9 * dir}%) scale(.98)`, filter: 'blur(8px)', opacity: 0 },
        { transform: 'none', filter: 'blur(0)', opacity: 1 },
      ],
      { duration: 620, delay: 140, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' },
    );
    out.cancel();
    await enter.finished;
  }
  going = false;
  onScroll();
}
function jump(target, index) {
  let top = 0;
  for (let el = target; el; el = el.offsetParent) top += el.offsetTop;
  scrollTo(0, index ? top : 0);
  anchorPage();
  if (location.hash !== `#${target.id}`) history.pushState(null, '', `#${target.id}`);
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  const index = link ? sections.findIndex((s) => `#${s.id}` === link.hash) : -1;
  if (index < 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
  // preventDefault na nakładce wyłączyłby tik
  if (!e.target.closest('.tick')) e.preventDefault();
  go(index);
});

/* Bieżąca sekcja i przycisk „+” */
const cta = document.querySelector('.cta');
function onScroll() {
  if (going) return;
  const tops = sections.map((s) => s.getBoundingClientRect().top);
  current = 0;
  tops.forEach((top, i) => { if (top < innerHeight * 0.4) current = i; });
  links.forEach((a, i) => (i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  fab.classList.toggle('show', cta.getBoundingClientRect().bottom < 0 && tops[tops.length - 1] > innerHeight * 0.8);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* Wejście kafli */
const seen = new IntersectionObserver((entries) => {
  entries.filter((e) => e.isIntersecting).forEach((e, i) => {
    e.target.style.setProperty('--n', i);
    e.target.classList.add('in');
    seen.unobserve(e.target);
  });
}, { threshold: 0.05 });
document.querySelectorAll('.reveal').forEach((el) => seen.observe(el));

/* Rozwijana treść */
const more = document.querySelector('.more-btn');
more.addEventListener('click', () => {
  more.setAttribute('aria-expanded', more.getAttribute('aria-expanded') !== 'true');
});
