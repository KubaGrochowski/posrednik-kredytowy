/* Żyjące miasto w tle: <canvas data-miasto="start|ulica">.
   Budynki rysujemy raz do pamięci, a w każdej klatce tylko to, co się rusza. */
{
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GREEN = '#25d171';
  const LIGHTS = ['#dfe8e2', '#dfe8e2', '#f6edcf', '#f6edcf', '#cfe0d6', GREEN];
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 4;
  const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  {
    const c = glow.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(235,248,240,.9)');
    g.addColorStop(0.25, 'rgba(225,242,232,.32)');
    g.addColorStop(1, 'rgba(225,242,232,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }

  const M = 70; // zapas budynków poza ekranem na ruch warstw

  class Miasto {
    constructor(canvas) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d');
      this.full = canvas.dataset.miasto === 'start';
      this.t = 0;
      this.born = 0;
      this.mx = 0;
      this.tx = 0;
      this.scroll = 0;
      this.pointer = null;
      this.seen = false;
      this.paused = false;
      this.last = 0;
      this.resize();

      new ResizeObserver(() => this.resize()).observe(canvas);
      new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.wake(); }).observe(canvas);
      document.addEventListener('visibilitychange', () => this.wake());
      addEventListener('scroll', () => {
        this.scroll = clamp(-canvas.parentElement.getBoundingClientRect().top / this.H, 0, 1);
      }, { passive: true });
      canvas.parentElement.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        this.pointer = { x: e.clientX - r.left, y: e.clientY - r.top, until: this.t + (e.pointerType === 'mouse' ? 1e9 : 1.6) };
        if (e.pointerType === 'mouse') this.tx = (e.clientX / innerWidth - 0.5) * 2;
      });
      canvas.parentElement.addEventListener('pointerleave', () => { this.pointer = null; this.tx = 0; });
    }

    pause(value) { this.paused = value; this.wake(); }

    wake() {
      if (CALM || this.running || this.paused || !this.seen || document.hidden) return;
      this.running = true;
      this.last = performance.now();
      const loop = (now) => {
        if (this.paused || !this.seen || document.hidden) { this.running = false; return; }
        const dt = Math.min(0.05, (now - this.last) / 1000);
        this.last = now;
        this.t += dt;
        this.born += dt;
        this.step(dt);
        this.draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    /* ---------- budowa miasta ---------- */
    resize() {
      const W = this.canvas.clientWidth;
      const H = this.canvas.clientHeight;
      if (!W || !H || (W === this.W && H === this.H)) return;
      // Pasek adresu w telefonie zmienia wysokość o kilkadziesiąt px: nie budujemy wtedy miasta od nowa
      if (W === this.W && Math.abs(H - this.H) < 90) return;
      this.W = W;
      this.H = H;
      this.dpr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.5);
      this.canvas.width = Math.round(W * this.dpr);
      this.canvas.height = Math.round(H * this.dpr);
      this.k = this.full ? clamp(W / 1200, 0.78, 1.15) : clamp(W / 1200, 0.7, 1);
      this.road = 62 * this.k;
      this.ground = H - this.road;
      this.windows = [];
      this.beacons = [];
      const rnd = seeded(this.full ? 11 : 47);
      const s = this.full ? 1 : 0.62;
      this.layers = [
        this.layer(rnd, { depth: 0.25, tone: ['#4b5a51', '#333e38'], w: [54, 120], h: [0.28, 0.5], gap: 6, win: 6, lit: 0.3, far: true, s }),
        this.layer(rnd, { depth: 0.55, tone: ['#2c3731', '#1c2420'], w: [90, 170], h: [0.2, 0.46], gap: 12, win: 11, lit: 0.32, s }),
        this.layer(rnd, { depth: 1, tone: ['#19201c', '#0e1311'], w: [150, 260], h: [0.15, 0.4], gap: 22, win: 19, lit: 0.36, near: true, s }),
      ];
      this.backdrop();
      this.cast(rnd);
      if (CALM) {
        this.born = 9;
        this.windows.forEach((w) => { w.v = w.goal; });
      }
      this.draw();
    }

    sheet(w, h) {
      const el = document.createElement('canvas');
      el.width = Math.ceil(w * this.dpr);
      el.height = Math.ceil(h * this.dpr);
      const c = el.getContext('2d');
      c.scale(this.dpr, this.dpr);
      return [el, c];
    }

    layer(rnd, o) {
      const { W, H, ground } = this;
      const wide = W + M * 2;
      const [el, c] = this.sheet(wide, H);
      const out = { el, o, index: this.layers ? this.layers.length : 0 };
      const grad = c.createLinearGradient(0, ground - H * 0.5, 0, ground);
      grad.addColorStop(0, o.tone[0]);
      grad.addColorStop(1, o.tone[1]);
      const R = (a, b) => a + rnd() * (b - a);

      if (o.far) this.landmarks(c, grad, rnd);

      const scale = this.k * (o.s < 1 ? 0.75 : 1);
      for (let x = -R(0, 40); x < wide;) {
        const w = R(...o.w) * scale;
        const centre = Math.abs((x + w / 2) / wide - 0.5) * 2;
        // niżej na środku, wyżej po bokach: panorama robi miejsce na nagłówek
        const h = R(...o.h) * H * (0.58 + 0.62 * centre) * (this.full ? 1 : 1.5);
        const y = ground - h;
        c.fillStyle = grad;
        c.fillRect(x, y, w, h + 80);
        c.fillStyle = 'rgba(0,0,0,.22)';
        c.fillRect(x + w * 0.84, y, w * 0.16, h + 80);
        c.fillStyle = 'rgba(255,255,255,.05)';
        c.fillRect(x, y, w, 2);
        this.roof(c, rnd, o, x, y, w, scale);
        this.grid(c, rnd, o, x, y, w, scale);
        x += w + R(0, o.gap);
      }
      // mgiełka przy ziemi oddziela plany
      if (!o.near) {
        const mist = c.createLinearGradient(0, ground - H * 0.28, 0, ground);
        mist.addColorStop(0, 'rgba(96,124,108,0)');
        mist.addColorStop(1, o.far ? 'rgba(96,124,108,.34)' : 'rgba(70,96,82,.2)');
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = mist;
        c.fillRect(0, 0, wide, H);
        c.globalCompositeOperation = 'source-over';
      }
      return out;
    }

    roof(c, rnd, o, x, y, w, s) {
      const kind = rnd();
      c.fillStyle = o.tone[0];
      if (kind < 0.3) {
        c.fillRect(x + w * 0.2, y - 12 * s, w * 0.26, 13 * s);
      } else if (kind < 0.55) {
        const ax = x + w * 0.62;
        const ah = (o.near ? 34 : 26) * s;
        c.fillRect(ax, y - ah, 2, ah);
        c.fillRect(ax - 6 * s, y - ah * 0.7, 13 * s, 1.5);
        c.fillRect(ax - 4 * s, y - ah * 0.5, 9 * s, 1.5);
        this.beacons.push({ x: ax + 1, y: y - ah, depth: o.depth, r: 1.8, phase: rnd() * 3 });
      } else if (kind < 0.7 && o.near) {
        c.fillRect(x + w * 0.3, y - 20 * s, 30 * s, 14 * s);
        c.fillRect(x + w * 0.3 + 3, y - 8 * s, 3, 8 * s);
        c.fillRect(x + w * 0.3 + 24 * s, y - 8 * s, 3, 8 * s);
      }
    }

    grid(c, rnd, o, x, y, w, s) {
      const size = o.win * s;
      const tall = size * (o.near ? 1.25 : 1.2);
      const stepX = size * 1.75;
      const stepY = tall * 1.62;
      const cols = Math.floor((w * 0.8 - size * 0.8) / stepX);
      if (cols < 1) return;
      const left = x + (w * 0.84 - (cols * stepX - (stepX - size))) / 2;
      for (let wy = y + size * 1.1; wy < this.ground - tall * (o.near ? 2.4 : 1); wy += stepY) {
        for (let i = 0; i < cols; i += 1) {
          const wx = left + i * stepX;
          c.fillStyle = 'rgba(0,0,0,.34)';
          c.fillRect(wx, wy, size, tall);
          if (o.near && rnd() < 0.2) {
            c.fillStyle = 'rgba(255,255,255,.06)';
            c.fillRect(wx - 2, wy + tall, size + 4, 2);
          }
          if (o.far && rnd() < 0.45) continue;
          const on = rnd() < o.lit;
          this.windows.push({
            x: wx, y: wy, w: size, h: tall, o, v: 0, goal: on ? 1 : 0,
            color: LIGHTS[Math.floor(rnd() * LIGHTS.length)],
            delay: 1 + rnd() * 2.6,
            tv: o.near && rnd() < 0.07,
            who: o.near && rnd() < 0.2 ? rnd() * 10 : 0,
          });
        }
      }
    }

    /* Pałac Kultury, Varso i Złota 44 w uproszczeniu */
    landmarks(c, grad, rnd) {
      const { W, H, ground } = this;
      const slim = W < 700;
      const top = H * (this.full ? (slim ? 0.6 : 0.74) : 0.78);
      c.fillStyle = grad;
      const px = M + W * (slim ? 0.2 : 0.17);
      const h = top;
      [[0.2, 0, 0.2], [0.125, 0.2, 0.46], [0.09, 0.46, 0.58], [0.06, 0.58, 0.69], [0.036, 0.69, 0.76], [0.02, 0.76, 0.8]].forEach(([half, from, to]) => {
        c.fillRect(px - half * h, ground - to * h, half * 2 * h, (to - from) * h + 1);
        if (half > 0.05) [-1, 1].forEach((side) => c.fillRect(px + side * half * h - 0.009 * h, ground - (to + 0.035) * h, 0.018 * h, 0.04 * h));
      });
      c.beginPath();
      c.moveTo(px - 0.013 * h, ground - 0.8 * h);
      c.lineTo(px, ground - h);
      c.lineTo(px + 0.013 * h, ground - 0.8 * h);
      c.fill();
      this.clock = { x: px, y: ground - 0.635 * h, r: 0.036 * h };
      this.beacons.push({ x: px, y: ground - h, depth: 0.25, r: 2.6, phase: 0 });
      for (let wy = ground - 0.44 * h; wy < ground - 0.1 * h; wy += 0.022 * h) {
        for (let i = -4; i <= 4; i += 1) {
          if (rnd() < 0.5) continue;
          this.windows.push({ x: px + i * 0.024 * h - 2, y: wy, w: 0.009 * h, h: 0.012 * h, o: { depth: 0.25, far: true }, v: 0, goal: rnd() < 0.5 ? 1 : 0, color: '#dfe8e2', delay: 1 + rnd() * 2 });
        }
      }

      const vx = M + W * (slim ? 0.86 : 0.85);
      const vh = h * 1.04;
      c.beginPath();
      c.moveTo(vx - 0.06 * vh, ground);
      c.lineTo(vx - 0.06 * vh, ground - 0.7 * vh);
      c.lineTo(vx + 0.06 * vh, ground - 0.78 * vh);
      c.lineTo(vx + 0.06 * vh, ground);
      c.fill();
      c.fillRect(vx + 0.035 * vh, ground - vh, 0.008 * vh, 0.3 * vh);
      this.beacons.push({ x: vx + 0.039 * vh, y: ground - vh, depth: 0.25, r: 2.6, phase: 1.4 });
      if (!slim) {
        const zx = M + W * 0.735;
        c.beginPath();
        c.moveTo(zx - 0.065 * h, ground);
        c.quadraticCurveTo(zx - 0.085 * h, ground - 0.5 * h, zx + 0.03 * h, ground - 0.67 * h);
        c.lineTo(zx + 0.07 * h, ground - 0.55 * h);
        c.lineTo(zx + 0.07 * h, ground);
        c.fill();
      }
    }

    backdrop() {
      const { W, H, ground, road } = this;
      const [sky, c] = this.sheet(W, H);
      const g = c.createLinearGradient(0, 0, 0, ground);
      if (this.full) {
        g.addColorStop(0, '#141a17');
        g.addColorStop(0.55, '#36433c');
        g.addColorStop(1, '#6b8174');
      } else {
        g.addColorStop(0, '#0c0f0d');
        g.addColorStop(1, '#3c4b43');
      }
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      this.sky = sky;

      const [street, s] = this.sheet(W, road + 12);
      s.fillStyle = '#1d2521';
      s.fillRect(0, 12, W, road);
      s.fillStyle = '#3a463f';
      s.fillRect(0, 12, W, 2);
      s.fillStyle = '#0d110f';
      s.fillRect(0, 12 + road * 0.27, W, road);
      s.fillStyle = 'rgba(255,255,255,.2)';
      s.fillRect(0, 12 + road * 0.2, W, 1.5);
      for (let x = 10; x < W; x += 56) s.fillRect(x, 12 + road * 0.63, 26, 2);
      this.street = street;
    }

    /* ---------- obsada ---------- */
    cast(rnd) {
      const { W, H, k } = this;
      this.stars = this.full ? Array.from({ length: Math.round(W / 14) }, () => ({ x: rnd() * W, y: rnd() * H * 0.42, r: 0.4 + rnd() * 0.9, p: rnd() * TAU })) : [];
      this.clouds = this.full ? Array.from({ length: 5 }, (_, i) => ({ x: rnd() * W, y: H * (0.06 + i * 0.07), w: 260 + rnd() * 320, v: 5 + rnd() * 9 })) : [];
      this.cars = Array.from({ length: clamp(Math.round(W / 190), 3, 9) }, (_, i) => this.car({ x: rnd() * W, dir: i % 2 ? 1 : -1 }));
      this.people = Array.from({ length: clamp(Math.round(W / 210), 2, 7) }, (_, i) => ({ x: rnd() * W, dir: rnd() < 0.5 ? -1 : 1, v: 15 + rnd() * 13, p: rnd() * TAU, dog: i === 1, umbrella: i === 2, size: 0.9 + rnd() * 0.2 }));
      this.lamps = [];
      for (let x = 60 * k; x < W; x += 220 * k) this.lamps.push(x);
      this.trees = [];
      for (let x = 160 * k; x < W; x += (190 + rnd() * 90) * k) this.trees.push({ x, r: (12 + rnd() * 7) * k, p: rnd() * TAU });
      this.tram = { x: -600, dir: 1, wait: this.full ? 2.6 : 0.6 };
      this.plane = { x: -80, y: H * 0.13, dir: 1, wait: 3.5 };
      this.smoke = [];
      this.sparks = [];
      this.star = null;
      this.next = 6;
      this.flip = 0;
      const near = this.windows.filter((w) => w.o.near);
      const roof = near.reduce((best, w) => (w.x > M + W * 0.06 && w.x < M + W * 0.34 && (!best || w.y < best.y) ? w : best), null);
      this.cat = roof && this.full ? { x: roof.x, y: roof.y - roof.w * 1.1, from: roof.x - 6, to: roof.x + roof.w * 4, dir: 1, sit: 3 } : null;
      this.crane = this.full ? { x: M + W * (W < 700 ? 0.6 : 0.66), h: H * (W < 700 ? 0.4 : 0.5), p: rnd() * TAU } : null;
      const chimney = this.windows.find((w) => !w.near && !w.o.far && !w.o.near && w.x > M + W * 0.6);
      this.chimney = chimney ? { x: chimney.x + 10, y: chimney.y - chimney.w * 1.2 } : null;
    }

    car(car) {
      return Object.assign(car, { v: between(46, 92) * this.k, len: pick([44, 48, 56]) * this.k, tone: pick(['#46524b', '#2c3631', '#6b7a71', '#0a8040', '#8d9a92']) });
    }

    /* ---------- ruch ---------- */
    step(dt) {
      const { W, k } = this;
      this.mx += (this.tx - this.mx) * Math.min(1, dt * 3);

      // im niżej przewiniesz, tym więcej świateł w oknach
      const share = 0.3 + this.scroll * 0.45;
      this.flip -= dt;
      if (this.flip < 0 && this.born > 3) {
        this.flip = 0.05;
        const w = pick(this.windows);
        if (w) w.goal = Math.random() < share ? 1 : 0;
      }

      this.cars.forEach((car) => {
        car.x += car.v * car.dir * dt;
        if (car.dir > 0 ? car.x > W + 120 : car.x < -120) {
          this.car(car);
          car.x = car.dir > 0 ? -90 - Math.random() * 160 : W + 90 + Math.random() * 160;
        }
        // nie wjeżdżaj w auto przed sobą
        const ahead = this.cars.find((o) => o !== car && o.dir === car.dir && (o.x - car.x) * car.dir > 0 && (o.x - car.x) * car.dir < car.len * 2);
        if (ahead) car.v = Math.min(car.v, ahead.v);
      });

      this.people.forEach((p) => {
        p.x += p.v * p.dir * dt * k;
        p.p += dt * p.v * 0.42;
        if (p.x > W + 30 || p.x < -30) p.dir *= -1;
      });

      const tram = this.tram;
      if (tram.wait > 0) {
        tram.wait -= dt;
        if (tram.wait <= 0) {
          tram.dir *= -1;
          tram.x = tram.dir > 0 ? -330 * k : W + 330 * k;
        }
      } else {
        tram.x += tram.dir * 128 * k * dt;
        if (Math.random() < dt * 0.9) this.spark(tram.x, this.ground - 45 * k);
        if (tram.x > W + 340 * k || tram.x < -340 * k) tram.wait = between(3, 8);
      }
      this.sparks = this.sparks.filter((s) => {
        s.life -= dt * 2.4;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 190 * dt;
        return s.life > 0;
      });

      if (!this.full) return;
      this.clouds.forEach((cl) => { cl.x += cl.v * dt; if (cl.x > W + 40) cl.x = -cl.w - 40; });
      const plane = this.plane;
      if (plane.wait > 0) {
        plane.wait -= dt;
        if (plane.wait <= 0) Object.assign(plane, { dir: Math.random() < 0.5 ? 1 : -1, y: this.H * between(0.11, 0.2) }), plane.x = plane.dir > 0 ? -60 : W + 60;
      } else {
        plane.x += plane.dir * 62 * dt;
        plane.y -= 2.4 * dt;
        if (plane.x > W + 80 || plane.x < -80) plane.wait = between(5, 12);
      }
      this.next -= dt;
      if (this.next < 0) {
        this.next = between(7, 14);
        this.star = { x: between(W * 0.1, W * 0.8), y: between(20, this.H * 0.2), life: 1 };
      }
      if (this.star && (this.star.life -= dt * 1.5) < 0) this.star = null;

      if (this.chimney && Math.random() < dt * 5) this.smoke.push({ x: this.chimney.x, y: this.chimney.y, life: 1, r: 3 });
      this.smoke = this.smoke.filter((s) => {
        s.life -= dt * 0.26;
        s.y -= 17 * dt;
        s.x += (8 + Math.sin(this.t + s.y * 0.05) * 5) * dt;
        s.r += 6 * dt;
        return s.life > 0;
      });
      const cat = this.cat;
      if (cat) {
        if (cat.sit > 0) cat.sit -= dt;
        else {
          cat.x += cat.dir * 17 * dt;
          if (cat.x > cat.to || cat.x < cat.from) { cat.dir *= -1; cat.x = clamp(cat.x, cat.from, cat.to); cat.sit = between(3, 7); }
        }
      }
    }

    spark(x, y) {
      for (let i = 0; i < 7; i += 1) this.sparks.push({ x, y, vx: between(-60, 60), vy: between(-70, 10), life: 1 });
    }

    /* ---------- rysowanie ---------- */
    shift(layer) {
      const d = layer.depth;
      const rise = ease((this.born - 0.15 - d * 0.35) / 1.5);
      return {
        x: -M - this.mx * d * 26,
        y: (1 - rise) * this.H * 0.55 + (this.full ? this.scroll * this.H * 0.3 * (1 - d) : 0),
      };
    }

    draw() {
      const { c, W, H, t } = this;
      if (!this.layers) return;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.globalAlpha = 1;
      c.drawImage(this.sky, 0, 0, W, H);
      if (this.full) this.drawSky();
      this.layers.forEach((layer, i) => {
        const s = this.shift(layer.o);
        if (i === 1 && this.crane) this.drawCrane(s);
        c.drawImage(layer.el, s.x, s.y, W + M * 2, H);
        if (layer.o.far && this.clock) this.drawClock(s);
        this.drawWindows(layer.o, s);
        this.drawBeacons(layer.o.depth, s);
        if (i === 1) this.drawSmoke(s);
        if (i === 2 && this.cat) this.drawCat(s);
      });
      this.drawStreet(t);
    }

    drawSky() {
      const { c, W, H, t } = this;
      c.fillStyle = '#fff';
      this.stars.forEach((s) => {
        c.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 0.8 + s.p));
        c.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6);
      });
      const mx = W * (W < 700 ? 0.8 : 0.72);
      const my = H * 0.17 + this.scroll * 60;
      const r = W < 700 ? 20 : 30;
      c.globalAlpha = 0.5;
      c.drawImage(glow, mx - r * 4, my - r * 4, r * 8, r * 8);
      c.globalAlpha = 0.92;
      c.fillStyle = '#e4ede7';
      c.beginPath();
      c.arc(mx, my, r, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(120,140,128,.35)';
      [[-9, -6, 6], [8, 5, 8], [-4, 13, 4]].forEach(([x, y, q]) => { c.beginPath(); c.arc(mx + (x * r) / 30, my + (y * r) / 30, (q * r) / 30, 0, TAU); c.fill(); });
      this.clouds.forEach((cl) => {
        c.globalAlpha = 0.16;
        for (let i = 0; i < 4; i += 1) c.drawImage(glow, cl.x + i * cl.w * 0.17, cl.y - (i % 2) * 14, cl.w * 0.5, 74);
      });
      if (this.star) {
        const s = this.star;
        const p = 1 - s.life;
        c.globalAlpha = s.life;
        c.strokeStyle = '#fff';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(s.x + p * 230, s.y + p * 90);
        c.lineTo(s.x + p * 230 - 70, s.y + p * 90 - 27);
        c.stroke();
      }
      const pl = this.plane;
      if (pl.wait <= 0) {
        c.globalAlpha = 0.85;
        c.fillStyle = '#b9c7be';
        c.save();
        c.translate(pl.x, pl.y);
        c.scale(pl.dir, 1);
        c.rotate(-0.04);
        c.beginPath();
        c.roundRect(-17, -2, 34, 4.5, 3);
        c.moveTo(3, 0); c.lineTo(-8, 9); c.lineTo(-11, 9); c.lineTo(-5, 0);
        c.moveTo(-13, -1); c.lineTo(-19, -9); c.lineTo(-15, -9); c.lineTo(-8, -1);
        c.fill();
        c.restore();
        if (t % 1.1 < 0.14) { c.globalAlpha = 1; c.drawImage(glow, pl.x - 13, pl.y - 12, 26, 26); }
        c.globalAlpha = t % 1.6 < 0.8 ? 1 : 0.2;
        c.fillStyle = GREEN;
        c.fillRect(pl.x + pl.dir * 15, pl.y - 1, 2.5, 2.5);
      }
      c.globalAlpha = 1;
    }

    drawWindows(o, s) {
      const { c, t, born } = this;
      const ptr = this.pointer && this.pointer.until > t ? this.pointer : null;
      const reach = 150;
      for (const w of this.windows) {
        if (w.o !== o && !(o.far && w.o.far)) continue;
        const x = w.x + s.x;
        const y = w.y + s.y;
        if (x < -30 || x > this.W + 30) continue;
        let goal = born > w.delay ? w.goal : 0;
        // światła zapalają się wokół kursora
        if (ptr) {
          const d = Math.hypot(x + w.w / 2 - ptr.x, y + w.h / 2 - ptr.y);
          if (d < reach) goal = Math.max(goal, 1.25 * (1 - d / reach) + 0.2);
        }
        w.v += (goal - w.v) * (goal > w.v ? 0.16 : 0.05);
        if (w.v < 0.03) continue;
        let a = Math.min(1, w.v) * (o.far ? 0.6 : o.near ? 0.88 : 0.74);
        if (w.tv) a *= 0.6 + 0.4 * Math.abs(Math.sin(t * 7 + w.x) * Math.sin(t * 3.1 + w.y));
        c.globalAlpha = a;
        c.fillStyle = w.color;
        c.fillRect(x, y, w.w, w.h);
        if (o.near) {
          c.globalAlpha = a * 0.5;
          c.fillStyle = '#0d1210';
          c.fillRect(x + w.w / 2 - 0.6, y, 1.2, w.h);
          if (w.who) {
            const walk = Math.sin(t * 0.45 + w.who);
            const px = x + w.w * (0.5 + walk * 0.27);
            c.globalAlpha = a * 0.85;
            c.fillRect(px - w.w * 0.15, y + w.h * 0.52, w.w * 0.3, w.h * 0.48);
            c.beginPath();
            c.arc(px, y + w.h * 0.39, w.w * 0.12, 0, TAU);
            c.fill();
          }
        }
      }
      c.globalAlpha = 1;
    }

    drawBeacons(depth, s) {
      const { c, t } = this;
      this.beacons.forEach((b) => {
        if (b.depth !== depth) return;
        const on = 0.5 + 0.5 * Math.sin(t * 2.4 + b.phase);
        c.globalAlpha = 0.25 + on * 0.75;
        c.fillStyle = GREEN;
        c.beginPath();
        c.arc(b.x + s.x, b.y + s.y, b.r * (0.8 + on * 0.5), 0, TAU);
        c.fill();
      });
      c.globalAlpha = 1;
    }

    /* Zegar na Pałacu pokazuje prawdziwą godzinę */
    drawClock(s) {
      const { c } = this;
      const { r } = this.clock;
      const x = this.clock.x + s.x;
      const y = this.clock.y + s.y;
      const now = new Date();
      c.globalAlpha = 0.95;
      c.fillStyle = '#e4ede7';
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      c.strokeStyle = '#18201c';
      c.lineWidth = Math.max(1.2, r * 0.12);
      const hand = (turn, len) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(turn * TAU) * r * len, y - Math.cos(turn * TAU) * r * len); c.stroke(); };
      hand(((now.getHours() % 12) + now.getMinutes() / 60) / 12, 0.5);
      hand(now.getMinutes() / 60, 0.78);
      c.globalAlpha = 1;
    }

    drawCrane(s) {
      const { c, t } = this;
      const { x, h, p } = this.crane;
      const px = x + s.x;
      const py = this.ground - h + s.y;
      const turn = Math.cos(t * 0.16 + p);
      const jib = 120 * this.k * turn;
      c.strokeStyle = '#55645b';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(px, this.ground + s.y); c.lineTo(px, py - 16);
      c.moveTo(px - jib * 0.32, py); c.lineTo(px + jib, py);
      c.stroke();
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(px - jib * 0.3, py); c.lineTo(px, py - 16); c.lineTo(px + jib * 0.8, py);
      const hook = px + jib * (0.62 + 0.2 * Math.sin(t * 0.3));
      const drop = py + 46 + 22 * Math.sin(t * 0.42);
      c.moveTo(hook, py); c.lineTo(hook, drop);
      c.stroke();
      c.fillStyle = '#55645b';
      c.fillRect(px - jib * 0.32 - 5, py - 2, 10, 11);
      c.fillStyle = '#0a8040';
      c.fillRect(hook - 9, drop, 18, 8);
      c.globalAlpha = t % 1.8 < 0.9 ? 1 : 0.2;
      c.fillStyle = GREEN;
      c.beginPath();
      c.arc(px, py - 18, 2.2, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }

    drawSmoke(s) {
      const { c } = this;
      this.smoke.forEach((p) => {
        c.globalAlpha = p.life * 0.28;
        const r = p.r * 2.4;
        c.drawImage(glow, p.x + s.x - r, p.y + s.y - r, r * 2, r * 2);
      });
      c.globalAlpha = 1;
    }

    drawCat(s) {
      const { c, t, cat } = this;
      c.save();
      c.translate(cat.x + s.x, cat.y + s.y);
      c.scale(cat.dir * 1.25, 1.25);
      c.fillStyle = c.strokeStyle = '#060807';
      c.lineWidth = 2;
      c.lineCap = 'round';
      const tail = Math.sin(t * 2.2) * 5;
      c.beginPath();
      if (cat.sit > 0) {
        c.ellipse(0, -6, 4.6, 6.4, 0.15, 0, TAU);
        c.moveTo(7, -14); c.arc(3, -14, 3.8, 0, TAU);
        c.moveTo(0, -16); c.lineTo(0.4, -20.5); c.lineTo(3, -17.5); c.lineTo(6, -20.5); c.lineTo(6.4, -15);
        c.fill();
        c.beginPath();
        c.moveTo(-4, -2); c.quadraticCurveTo(-11, -2, -10 + tail * 0.3, -10 + tail * 0.5);
        c.stroke();
      } else {
        c.ellipse(0, -7, 8, 3.4, 0, 0, TAU);
        c.moveTo(13, -10); c.arc(9.4, -10, 3.5, 0, TAU);
        c.moveTo(7, -12); c.lineTo(7.4, -16); c.lineTo(9.6, -13.2); c.lineTo(12, -16); c.lineTo(12.4, -11);
        c.fill();
        const leg = Math.sin(t * 10) * 3;
        c.beginPath();
        c.moveTo(-5, -5); c.lineTo(-5 + leg, 0); c.moveTo(-4, -5); c.lineTo(-4 - leg, 0);
        c.moveTo(5, -5); c.lineTo(5 - leg, 0); c.moveTo(6, -5); c.lineTo(6 + leg, 0);
        c.moveTo(-7, -8); c.quadraticCurveTo(-13, -10, -13, -16 + tail * 0.4);
        c.stroke();
      }
      c.restore();
    }

    drawStreet(t) {
      const { c, W, k, road } = this;
      const g = this.ground;
      c.drawImage(this.street, 0, g - 12, W, road + 12);

      // trakcja i tramwaj jadą za chodnikiem
      c.strokeStyle = 'rgba(210,225,216,.25)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, g - 46 * k); c.lineTo(W, g - 46 * k);
      c.stroke();
      this.trees.forEach((tr) => {
        const sway = Math.sin(t * 1.1 + tr.p) * 2.2;
        c.fillStyle = '#0b100d';
        c.fillRect(tr.x - 1.5, g - tr.r * 2, 3, tr.r * 2 + 4);
        [[-0.6, -1.9, 0.8, '#12301f'], [0.6, -2, 0.8, '#12301f'], [0, -2.7, 0.95, '#174029']].forEach(([x, y, r, color]) => {
          c.fillStyle = color;
          c.beginPath();
          c.arc(tr.x + x * tr.r + sway * -y * 0.4, g + y * tr.r, r * tr.r, 0, TAU);
          c.fill();
        });
      });
      if (this.tram.wait <= 0) this.drawTram();
      this.lamps.forEach((x) => {
        c.fillStyle = '#56635b';
        c.fillRect(x, g - 62 * k, 2, 64 * k);
        c.fillRect(x, g - 62 * k, 14 * k, 2);
        c.globalAlpha = 0.55;
        c.drawImage(glow, x + 12 * k - 34 * k, g - 61 * k - 34 * k, 68 * k, 68 * k);
        c.globalAlpha = 0.09;
        c.fillStyle = '#e9f5ee';
        c.beginPath();
        c.moveTo(x + 10 * k, g - 58 * k); c.lineTo(x + 16 * k, g - 58 * k); c.lineTo(x + 44 * k, g + 8 * k); c.lineTo(x - 18 * k, g + 8 * k);
        c.fill();
        c.globalAlpha = 1;
      });
      this.sparks.forEach((s) => {
        c.globalAlpha = s.life;
        c.fillStyle = '#eafff3';
        c.fillRect(s.x, s.y, 2, 2);
      });
      c.globalAlpha = 1;
      this.people.forEach((p) => this.drawPerson(p, g + 9 * k));
      this.cars.forEach((car) => { if (car.dir < 0) this.drawCar(car, g + road * 0.56); });
      this.cars.forEach((car) => { if (car.dir > 0) this.drawCar(car, g + road * 0.92); });
    }

    drawTram() {
      const { c, k, tram } = this;
      const y = this.ground - 1;
      const n = 4;
      const len = 62 * k;
      const h = 30 * k;
      const left = tram.x - (n * len) / 2;
      for (let i = 0; i < n; i += 1) {
        const x = left + i * len;
        c.fillStyle = '#0a8040';
        c.beginPath();
        c.roundRect(x + 1.5, y - h, len - 3, h - 4, i === 0 ? [10, 2, 2, 4] : i === n - 1 ? [2, 10, 4, 2] : 2);
        c.fill();
        c.fillStyle = '#e4ede7';
        c.fillRect(x + 1.5, y - h * 0.4, len - 3, 3);
        c.fillStyle = '#f2f3dc';
        for (let j = 0; j < 4; j += 1) c.fillRect(x + 6 * k + j * 13.5 * k, y - h * 0.84, 10.5 * k, h * 0.36);
        c.fillStyle = '#14201a';
        for (let j = 0; j < 4; j += 1) if ((i * 3 + j) % 5 < 2) { c.beginPath(); c.arc(x + 11 * k + j * 13.5 * k, y - h * 0.56, 2.8 * k, 0, TAU); c.fill(); }
        c.fillStyle = '#060807';
        c.fillRect(x + 12 * k, y - 4, 12 * k, 5);
        c.fillRect(x + 40 * k, y - 4, 12 * k, 5);
      }
      c.strokeStyle = '#8d9a92';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(tram.x - 8 * k, y - h); c.lineTo(tram.x + 5 * k, y - 38 * k); c.lineTo(tram.x, y - 45 * k);
      c.stroke();
      const front = tram.dir > 0 ? left + n * len : left;
      c.globalAlpha = 0.9;
      c.drawImage(glow, front - 24 * k, y - 32 * k, 48 * k, 48 * k);
      c.globalAlpha = 1;
    }

    drawCar(car, y) {
      const { c, k } = this;
      const { len } = car;
      const h = 9 * k;
      c.save();
      c.translate(car.x, y);
      c.scale(car.dir, 1);
      const beam = c.createLinearGradient(len / 2, 0, len / 2 + 95 * k, 0);
      beam.addColorStop(0, 'rgba(235,248,240,.34)');
      beam.addColorStop(1, 'rgba(235,248,240,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(len / 2, -h); c.lineTo(len / 2 + 95 * k, -h * 1.9); c.lineTo(len / 2 + 95 * k, 3); c.lineTo(len / 2, -h * 0.4);
      c.fill();
      c.fillStyle = car.tone;
      c.beginPath();
      c.roundRect(-len / 2, -h - 2, len, h, [3, 5, 3, 2]);
      c.moveTo(-len * 0.34, -h - 1); c.lineTo(-len * 0.22, -h * 1.9); c.lineTo(len * 0.12, -h * 1.9); c.lineTo(len * 0.27, -h - 1);
      c.fill();
      c.fillStyle = 'rgba(10,15,12,.75)';
      c.beginPath();
      c.moveTo(-len * 0.26, -h - 1); c.lineTo(-len * 0.18, -h * 1.75); c.lineTo(len * 0.1, -h * 1.75); c.lineTo(len * 0.2, -h - 1);
      c.fill();
      c.fillStyle = '#020302';
      c.beginPath();
      c.arc(-len * 0.28, -2, 3.6 * k, 0, TAU); c.arc(len * 0.28, -2, 3.6 * k, 0, TAU);
      c.fill();
      c.fillStyle = '#f4fbf6';
      c.fillRect(len / 2 - 3, -h, 3, 3);
      c.fillStyle = GREEN;
      c.fillRect(-len / 2, -h, 2.5, 3);
      c.restore();
    }

    drawPerson(p, y) {
      const { c, k } = this;
      const s = p.size * k;
      c.save();
      c.translate(p.x, y);
      c.scale(p.dir * s, s);
      c.strokeStyle = c.fillStyle = '#b4c3ba';
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      const leg = Math.sin(p.p) * 4;
      c.beginPath();
      c.moveTo(0, -8); c.lineTo(leg, 0);
      c.moveTo(0, -8); c.lineTo(-leg, 0);
      c.moveTo(0, -14); c.lineTo(p.umbrella ? 3 : -leg * 0.8, p.umbrella ? -17 : -9);
      c.stroke();
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, -15); c.lineTo(0, -9);
      c.stroke();
      c.beginPath();
      c.arc(0.6, -20, 2.9, 0, TAU);
      c.fill();
      if (p.umbrella) {
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(3, -15); c.lineTo(3, -29);
        c.stroke();
        c.fillStyle = GREEN;
        c.beginPath();
        c.arc(3, -27, 10, Math.PI, 0);
        c.fill();
      }
      if (p.dog) {
        const run = Math.sin(p.p * 1.8) * 2.4;
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(2, -10); c.lineTo(17, -6);
        c.stroke();
        c.fillRect(14, -7, 9, 3.6);
        c.fillRect(21.5, -10, 4.5, 4);
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(15.5, -4); c.lineTo(15.5 + run, 0); c.moveTo(21.5, -4); c.lineTo(21.5 - run, 0);
        c.moveTo(14, -6.500); c.lineTo(11.5, -10 + run * 0.6);
        c.stroke();
      }
      c.restore();
    }
  }

  const cities = [...document.querySelectorAll('canvas[data-miasto]')].map((el) => new Miasto(el));
  document.addEventListener('miasto:pauza', ({ detail }) => cities.forEach((city) => city.pause(detail)));
}
