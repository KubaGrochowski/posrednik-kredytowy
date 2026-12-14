/* Animacje i przejścia. Strona działa też bez tego pliku: ukryte stany
   włącza dopiero klasa „anim”, którą dodajemy tutaj. */
{
  const root = document.documentElement;
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  /* ---------- Nagłówek, aktywna pozycja menu, pasek postępu ---------- */
  const header = document.querySelector('.top');
  const menu = $('menu');
  const marks = [...menu.querySelectorAll('a')].map((link) => [link, document.querySelector(link.hash)]);
  const panels = [...document.querySelectorAll('[data-panel]')];
  const hero = $('start');
  const route = $('trasa');
  const stops = [...route.querySelectorAll('li')];
  const photo = document.querySelector('.pic img');
  if (!CALM) route.style.setProperty('--p', 0);

  /* Tramwaj dogania przewijanie z opóźnieniem i zapala etap, gdy do niego dojedzie */
  const tram = { goal: 0, now: 0, last: 0, moving: false };
  const drive = () => {
    if (tram.moving || tram.goal === tram.now) return;
    tram.moving = true;
    tram.last = performance.now();
    const frame = (time) => {
      const dt = Math.min(0.05, Math.max(0, (time - tram.last) / 1000));
      tram.last = time;
      const gap = tram.goal - tram.now;
      // miękkie hamowanie i ograniczona prędkość, żeby etapy wchodziły po kolei
      const move = gap * (1 - Math.exp(-dt * 2.8));
      tram.now += Math.sign(move) * Math.min(Math.abs(move), dt * 0.55);
      if (Math.abs(tram.goal - tram.now) < 0.0005) tram.now = tram.goal;
      route.style.setProperty('--p', tram.now.toFixed(4));
      const place = tram.now * route.firstElementChild.offsetHeight;
      stops.forEach((stop) => stop.classList.toggle('on', stop.offsetTop + stop.offsetHeight / 2 <= place + 6));
      if (tram.now === tram.goal) tram.moving = false;
      else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  const onScroll = () => {
    const view = innerHeight;
    header.classList.toggle('on', scrollY > 40 || menu.classList.contains('open'));
    $('postep').style.transform = `scaleY(${scrollY / Math.max(1, root.scrollHeight - view)})`;
    let active = marks[0][0];
    marks.forEach(([link, section]) => { if (section.getBoundingClientRect().top < view * 0.4) active = link; });
    marks.forEach(([link]) => {
      link.classList.toggle('now', link === active);
      if (link === active) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    });
    if (CALM) return;
    // nagłówek hero odpływa, ciemne sekcje rozsuwają się do pełnej szerokości
    hero.style.setProperty('--p', Math.min(1, scrollY / hero.offsetHeight).toFixed(3));
    panels.forEach((panel) => {
      const box = panel.getBoundingClientRect();
      if (box.top > view || box.bottom < 0) return;
      panel.style.setProperty('--in', Math.min(1, Math.max(0, (view - box.top) / (view * 0.62))).toFixed(3));
      panel.style.setProperty('--out', Math.min(1, Math.max(0, (view * 0.45 - box.bottom) / (view * 0.45))).toFixed(3));
    });
    const rail = route.firstElementChild.getBoundingClientRect();
    tram.goal = Math.min(1, Math.max(0, (view * 0.62 - rail.top) / rail.height));
    drive();
    const box = photo.getBoundingClientRect();
    if (box.bottom > 0 && box.top < view) photo.style.setProperty('--y', `${((box.top + box.height / 2) / view - 0.5) * -34}px`);
  };
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; onScroll(); });
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  new MutationObserver(queue).observe(menu, { attributes: true, attributeFilter: ['class'] });

  /* ---------- Pasek usług: kopie dla płynnej pętli ---------- */
  const strip = document.querySelector('.mq div');
  strip.innerHTML += strip.innerHTML;
  strip.innerHTML += strip.innerHTML;

  onScroll();

  /* ---------- Zatrzymanie ruchu ---------- */
  const pause = $('pauza');
  pause.hidden = CALM;
  pause.addEventListener('click', () => {
    const stop = !root.classList.contains('stoi');
    root.classList.toggle('stoi', stop);
    pause.setAttribute('aria-label', stop ? 'Wznów animację tła' : 'Zatrzymaj animację tła');
    document.dispatchEvent(new CustomEvent('miasto:pauza', { detail: stop }));
  });

  if (!CALM) {
    root.classList.add('anim');

    /* ---------- Nagłówki: słowa wyjeżdżają po kolei ---------- */
    document.querySelectorAll('h2[data-slowa]').forEach((title) => {
      const words = title.textContent.trim().split(' ');
      title.textContent = '';
      words.forEach((word, i) => {
        const mask = document.createElement('span');
        const inner = document.createElement('span');
        mask.className = 'slowo';
        inner.textContent = word;
        inner.style.setProperty('--i', i);
        mask.append(inner);
        title.append(...(i ? [' ', mask] : [mask]));
      });
    });
    document.querySelectorAll('[data-kolejno]').forEach((group) => {
      [...group.children].forEach((child, i) => child.style.setProperty('--i', i));
    });

    /* ---------- Wejścia elementów ---------- */
    const watch = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, boundingClientRect, target }) => {
      if (!isIntersecting && boundingClientRect.top > 0) return;
      target.classList.add('in');
      watch.unobserve(target);
    }), { rootMargin: '0px 0px -12% 0px' });
    document.querySelectorAll('[data-slowa], [data-kolejno], [data-wejscie]').forEach((el) => watch.observe(el));

    /* ---------- Karty: przechył i światło pod kursorem ---------- */
    if (matchMedia('(hover: hover)').matches) {
      document.querySelectorAll('.cards a').forEach((card) => {
        card.addEventListener('pointermove', (event) => {
          const box = card.getBoundingClientRect();
          const x = (event.clientX - box.left) / box.width;
          const y = (event.clientY - box.top) / box.height;
          card.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
          card.style.setProperty('--ry', `${(x - 0.5) * 11}deg`);
          card.style.setProperty('--x', `${x * 100}%`);
          card.style.setProperty('--y', `${y * 100}%`);
        });
        card.addEventListener('pointerleave', () => ['--rx', '--ry'].forEach((name) => card.style.removeProperty(name)));
      });
    }

    /* ---------- Przejście między sekcjami: kurtyna z panoramą miasta ---------- */
    const curtain = $('kurtyna');
    const slide = (from, to, duration, easing) => curtain.animate(
      [{ transform: `translateY(${from})` }, { transform: `translateY(${to})` }],
      { duration, easing, fill: 'forwards' },
    ).finished;
    let busy = false;

    document.addEventListener('click', async (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || link.classList.contains('skip') || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = document.querySelector(link.hash);
      if (!target) return;
      const top = target.id === 'start' ? 0 : target.getBoundingClientRect().top + scrollY - 70;
      if (Math.abs(top - scrollY) < innerHeight * 0.5) return; // blisko: zwykłe płynne przewinięcie
      event.preventDefault();
      if (busy) return;
      busy = true;
      curtain.hidden = false;
      root.classList.add('skok');
      try {
        await slide('115%', '0%', 460, 'cubic-bezier(.7,0,.2,1)');
        scrollTo({ top, behavior: 'instant' });
        history.pushState(null, '', link.hash);
        onScroll();
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        await new Promise((resolve) => setTimeout(resolve, 260));
        await slide('0%', '-115%', 560, 'cubic-bezier(.7,0,.2,1)');
      } finally {
        curtain.hidden = true;
        root.classList.remove('skok');
        busy = false;
      }
    });
  }
}
