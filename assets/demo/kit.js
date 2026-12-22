/* Общий движок демо-сайтов: анимации при прокрутке, прайс, запись и заказ в WhatsApp.
   Данные бизнеса лежат в window.DEMO на каждой странице. Без зависимостей. */
(() => {
  'use strict';

  const D = window.DEMO || {};
  const doc = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const docTop = el => el.getBoundingClientRect().top + window.scrollY;
  const money = n => n.toLocaleString('ru-RU') + ' ₸';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const photo = (id, w, q = 78) => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=' + w + '&q=' + q;
  const icon = id => '<svg class="ic" aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const lc = s => s.charAt(0).toLowerCase() + s.slice(1);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const hhmm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const waLink = text => 'https://wa.me/' + String(D.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(text);
  const ptext = it => (it[2] == null ? 'по итогам осмотра' : (it[3] ? 'от ' : '') + money(it[2]));
  const greet = D.greet || ('Здравствуйте! Пишу с сайта «' + D.name + '».');

  /* ---------- Уведомление ---------- */
  const toastEl = document.createElement('div');
  toastEl.className = 'toast'; toastEl.setAttribute('role', 'status');
  document.body.append(toastEl);
  let toastT = 0;
  const toast = msg => {
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2800);
  };

  /* ---------- Ссылки: WhatsApp, звонок, маршрут ---------- */
  const setWa = (a, text) => { a.href = waLink(text); a.target = '_blank'; a.rel = 'noopener'; };
  $$('[data-wa]').forEach(a => setWa(a, a.dataset.wa || greet));
  $$('[data-route]').forEach(a => { a.href = D.route || 'https://2gis.kz'; a.target = '_blank'; a.rel = 'noopener'; });
  $$('[data-call]').forEach(a => {
    if (D.phone) a.href = 'tel:' + D.phone;
    else { a.href = '#'; a.addEventListener('click', e => { e.preventDefault(); toast('Это демо: номер для звонка не задан'); }); }
  });

  /* ---------- Движок эффектов прокрутки: один rAF, плавное догоняние ---------- */
  const fx = [];
  let raf = 0;
  const addFx = o => { o.cur = o.cur ?? 0; o.last = NaN; fx.push(o); return o; };
  function loop() {
    raf = 0;
    const y = window.scrollY, h = window.innerHeight;
    let moving = false;
    for (const o of fx) {
      const t = o.target(y, h);
      if (Number.isNaN(t)) continue;
      if (o.instant || reduce || Number.isNaN(o.cur)) o.cur = t;
      else {
        o.cur += (t - o.cur) * (o.k || .12);
        if (Math.abs(t - o.cur) < .0005) o.cur = t; else moving = true;
      }
      if (o.cur !== o.last) { o.apply(o.cur); o.last = o.cur; }
    }
    if (moving) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const remeasure = () => { fx.forEach(o => o.measure && o.measure()); kick(); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', remeasure);
  addEventListener('load', remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);

  /* ---------- Навигация ---------- */
  const nav = $('.nav');
  if (nav) {
    addFx({ instant: true, target: y => (y > 8 ? 1 : 0), apply: v => nav.classList.toggle('is-scrolled', v === 1) });

    // над тёмной секцией меню тоже становится тёмным, без серой полосы
    const darks = $$('.sec--dark');
    if (darks.length && !doc.dataset.theme) addFx({
      instant: true,
      measure() { this.r = darks.map(s => [docTop(s), s.offsetHeight]); this.nh = nav.offsetHeight; },
      target(y) { const line = y + this.nh + 1; return this.r && this.r.some(([t, hh]) => line >= t && line < t + hh) ? 1 : 0; },
      apply(v) { nav.classList.toggle('on-dark', v === 1); }
    });

    const pairs = $$('.nav-links a[href^="#"]')
      .map(a => [a, document.getElementById(a.getAttribute('href').slice(1))])
      .filter(p => p[1]);
    if (pairs.length) addFx({
      instant: true,
      measure() { this.r = pairs.map(([, s]) => [docTop(s), s.offsetHeight]); },
      target(y, h) { const line = y + h * .35; return this.r ? this.r.findIndex(([t, hh]) => line >= t && line < t + hh) : -1; },
      apply(i) { pairs.forEach(([a], j) => a.classList.toggle('is-current', j === i)); }
    });

    const burger = $('.burger', nav), menu = $('.menu', nav);
    if (burger && menu) {
      const setMenu = open => {
        nav.classList.toggle('menu-open', open);
        burger.setAttribute('aria-expanded', String(open));
        burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
        menu.inert = !open;
        doc.classList.toggle('lock', open);
        if (open) setTimeout(() => { const a = $('a', menu); if (a) a.focus({ preventScroll: true }); }, 60);
      };
      burger.addEventListener('click', () => setMenu(!nav.classList.contains('menu-open')));
      $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
      addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
      matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) setMenu(false); });
    }
  }

  /* ---------- Появление при прокрутке ---------- */
  const done = el => { el.classList.add('in'); setTimeout(() => el.removeAttribute('data-reveal'), 1700); };
  const revealEls = $$('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) revealEls.forEach(el => el.classList.add('in'));
  else {
    // лесенка только внутри одной пачки: элемент, появившийся один, не ждёт
    const io = new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting)
        .map(e => [e.target, e.boundingClientRect])
        .sort((a, b) => (a[1].top - b[1].top) || (a[1].left - b[1].left))
        .forEach(([el], n) => { el.style.setProperty('--d', Math.min(n, 4) * 80 + 'ms'); done(el); io.unobserve(el); });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    revealEls.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * .94 && r.bottom > 0) el.classList.add('in');
      else io.observe(el);
    });
    doc.classList.add('rv');
  }

  /* ---------- Широкое фото раскрывается до краёв ---------- */
  if (!reduce) $$('.bleed-media').forEach(el => addFx({
    k: .14,
    measure() { this.top = docTop(el); },
    target(y, h) { return clamp((y + h - this.top) / (h * .85)); },
    apply(p) {
      const w = window.innerWidth, g = clamp(w * .05, 20, 40), r = clamp(w * .024, 22, 32);
      el.style.clipPath = 'inset(0 ' + (g * (1 - p)).toFixed(1) + 'px round ' + (r * (1 - p)).toFixed(1) + 'px)';
    }
  }));

  /* ---------- Параллакс фото внутри рамки ---------- */
  if (!reduce) $$('[data-par]').forEach(img => {
    const box = img.parentElement, k = +img.dataset.par || .1;
    addFx({
      k: .1,
      measure() { this.c = docTop(box) + box.offsetHeight / 2; },
      target(y, h) { return clamp((this.c - (y + h / 2)) / h, -1.2, 1.2); },
      apply(v) { img.style.transform = 'translate3d(0,' + (v * k * 50).toFixed(2) + '%,0) scale(' + (1 + k * 1.4).toFixed(3) + ')'; }
    });
  });

  /* ---------- Сцена: шаги слева, фото липнет и меняется ---------- */
  $$('.scene').forEach(sc => {
    const frames = $$('.frame', sc), steps = $$('.step', sc);
    const set = i => {
      frames.forEach((f, j) => f.classList.toggle('is-on', j === i));
      steps.forEach((s, j) => s.classList.toggle('is-on', j === i));
    };
    set(0);
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(steps.indexOf(e.target)); }),
      { rootMargin: '-50% 0px -50% 0px' });
    steps.forEach(s => io.observe(s));
  });

  /* ---------- Текст загорается по словам ---------- */
  $$('[data-words]').forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map(w => '<span>' + esc(w) + '</span>').join(' ');
    const spans = $$('span', el);
    if (reduce) { spans.forEach(s => s.classList.add('on')); return; }
    addFx({
      k: .2,
      measure() { this.top = docTop(el); this.hh = el.offsetHeight; },
      target(y, h) { return clamp((y + h * .78 - this.top) / (this.hh + h * .22)); },
      apply(v) { const lit = Math.round(v * spans.length); spans.forEach((s, i) => s.classList.toggle('on', i < lit)); }
    });
  });

  /* ---------- Счётчики ---------- */
  const fmtCount = (el, v) => {
    const dec = +(el.dataset.dec || 0);
    el.textContent = (dec ? v.toFixed(dec).replace('.', ',') : Math.round(v).toLocaleString('ru-RU')) + (el.dataset.suffix || '');
  };
  const counters = $$('[data-count]');
  if (!reduce && 'IntersectionObserver' in window) {
    const cio = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      const el = e.target, end = +el.dataset.count, t0 = performance.now(), dur = 1500;
      (function tick(now) {
        const k = clamp((now - t0) / dur);
        fmtCount(el, end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }), { threshold: .5 });
    counters.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) return; // уже на экране: оставляем итог
      fmtCount(el, 0); cio.observe(el);
    });
  }

  /* ---------- Ленты фото со стрелками ---------- */
  $$('[data-rail]').forEach(rail => {
    const block = rail.closest('[data-rail-block]') || rail.parentElement;
    const prev = $('[data-prev]', block), next = $('[data-next]', block), bar = $('.rail-bar i', block);
    const step = () => { const a = rail.children[0], b = rail.children[1]; return a && b ? b.offsetLeft - a.offsetLeft : rail.clientWidth * .8; };
    const upd = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const p = max > 0 ? rail.scrollLeft / max : 0;
      if (bar) bar.style.transform = 'scaleX(' + Math.max(.08, p).toFixed(3) + ')';
      if (prev) prev.disabled = rail.scrollLeft < 4;
      if (next) next.disabled = rail.scrollLeft > max - 4;
    };
    let t = 0;
    rail.addEventListener('scroll', () => { if (!t) t = requestAnimationFrame(() => { t = 0; upd(); }); }, { passive: true });
    addEventListener('resize', upd);
    if (prev) prev.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
    if (next) next.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
    upd();
  });

  /* ---------- Первый экран: фото во весь экран сжимается в карточку ---------- */
  $$('[data-shrink]').forEach(sec => {
    const pin = $('.hz-pin', sec), media = $('.hz-media', sec), img = $('img', media);
    const scrim = $('.hz-scrim', sec), tx = $('.hz-tx', sec), ref = $('.hz-ref', sec), late = $$('.hz-late', sec);
    if (!pin || !media || reduce) return;
    addFx({
      k: .14,
      measure() {
        const w = pin.clientWidth, h = pin.clientHeight;
        const r = ref.getBoundingClientRect(), pad = parseFloat(getComputedStyle(ref).paddingLeft) || 0;
        const S = Math.max(16, r.left - pin.getBoundingClientRect().left + pad);
        const cw = w - S * 2;
        const ch = Math.min(h - 48, w > h ? cw * .6 : cw * 1.22);
        const T = Math.max(24, (h - ch) / 2);
        this.S = S; this.T = T; this.w = w; this.h = h;
        this.kEnd = Math.max(cw / w, (h - T * 2) / h);
        this.R = clamp(w * .03, 22, 34);
        // фото «прилипает» под меню: отсчёт от момента, когда секция дошла до него
        this.top = docTop(sec) - (parseFloat(getComputedStyle(pin).top) || 0);
        this.len = sec.offsetHeight - pin.offsetHeight;
        pin.style.setProperty('--hz-s', S + 'px'); pin.style.setProperty('--hz-t', T + 'px');
      },
      target(y) { return this.len > 0 ? clamp((y - this.top) / this.len) : 0; },
      apply(p) {
        if (!this.w) this.measure();
        const e = 1 - Math.pow(1 - p, 2);
        media.style.clipPath = 'inset(' + (this.T * e).toFixed(1) + 'px ' + (this.S * e).toFixed(1) + 'px round ' + (this.R * e).toFixed(1) + 'px)';
        img.style.transform = 'scale(' + (1 - (1 - this.kEnd) * e).toFixed(4) + ')';
        const f = clamp(p * 2.2);
        if (scrim) scrim.style.opacity = (1 - f * .85).toFixed(3);
        tx.style.opacity = (1 - f).toFixed(3);
        tx.style.transform = 'translate3d(0,' + (-f * 48).toFixed(1) + 'px,0)';
        tx.style.visibility = f > .98 ? 'hidden' : '';
        late.forEach((el, i) => {
          const q = clamp((p - .62 - i * .06) / .3);
          el.style.opacity = q.toFixed(3);
          el.style.transform = 'translate3d(0,' + ((1 - q) * 18).toFixed(1) + 'px,0)';
        });
      }
    });
  });

  /* ---------- Карточки ложатся друг на друга ---------- */
  $$('[data-stack]').forEach(list => {
    const cards = $$(':scope > .stk', list);
    cards.forEach((c, i) => c.style.setProperty('--i', i));
    if (reduce) return;
    cards.slice(0, -1).forEach((c, i) => {
      const next = cards[i + 1];
      addFx({
        k: .18,
        measure() {
          // естественная позиция без учёта «прилипания»: сумма высот карточек выше
          const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
          let top = docTop(list);
          for (let j = 0; j <= i; j++) top += cards[j].offsetHeight + gap;
          this.nextTop = top; this.stick = parseFloat(getComputedStyle(next).top) || 0;
        },
        target(y, h) { return clamp((y + h - this.nextTop) / (h - this.stick)); },
        apply(p) {
          c.style.transform = 'scale(' + (1 - p * .06).toFixed(4) + ')';
          c.style.setProperty('--dim', (p * .55).toFixed(3));
        }
      });
    });
  });

  /* ---------- Колонки фото едут с разной скоростью ---------- */
  const wideQ = matchMedia('(min-width: 641px)');
  if (!reduce) $$('[data-speed]').forEach(col => {
    const k = +col.dataset.speed || 0, box = col.parentElement;
    addFx({
      k: .1,
      measure() { this.c = docTop(box) + box.offsetHeight / 2; },
      target(y, h) { return wideQ.matches ? clamp((this.c - (y + h / 2)) / h, -1.5, 1.5) : 0; },
      apply(v) { col.style.transform = v ? 'translate3d(0,' + (v * k).toFixed(1) + 'px,0)' : ''; }
    });
  });

  const inOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const pinTop = (sec, pin) => docTop(sec) - (parseFloat(getComputedStyle(pin).top) || 0);
  const shift = (el, x, y) => { el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; };
  const show = (el, o) => { el.style.opacity = o.toFixed(3); el.style.visibility = o < .02 ? 'hidden' : 'visible'; };

  /* Фото в «окне»: пока окно маленькое, кадр уменьшен и наведён на точку --f0 (лица), во весь экран - на --f1 */
  const lerp = (a, b, t) => a + (b - a) * t;
  const framer = (sec, img) => {
    const pt = n => { const v = getComputedStyle(sec).getPropertyValue(n).trim().split(/\s+/).map(parseFloat); return v.length === 2 && !v.some(Number.isNaN) ? [v[0] / 100, v[1] / 100] : [.5, .5]; };
    return {
      measure(w, h, win) {
        const ar = (+img.getAttribute('width') || 3) / (+img.getAttribute('height') || 2);
        this.w = w; this.h = h; this.win = win;
        this.cw = Math.ceil(Math.max(w, h * ar)); this.ch = Math.ceil(this.cw / ar);
        this.s0 = Math.min(1, Math.max(win.w / this.cw, win.h / this.ch) * (parseFloat(getComputedStyle(sec).getPropertyValue('--z0')) || 1));
        this.f0 = pt('--f0'); this.f1 = pt('--f1');
        img.style.cssText = 'position:absolute;left:0;top:0;max-width:none;object-fit:cover;transform-origin:0 0;width:' + this.cw + 'px;height:' + this.ch + 'px';
      },
      apply(e) {
        const b = this.win, x = b.x * (1 - e), y = b.y * (1 - e), w = lerp(b.w, this.w, e), h = lerp(b.h, this.h, e), s = lerp(this.s0, 1, e);
        const W = this.cw * s, H = this.ch * s;
        const tx = clamp(x + w / 2 - lerp(this.f0[0], this.f1[0], e) * W, x + w - W, x);
        const ty = clamp(y + h / 2 - lerp(this.f0[1], this.f1[1], e) * H, y + h - H, y);
        img.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')';
      }
    };
  };

  /* ---------- Первый экран: карточка под заголовком вырастает во весь экран ---------- */
  $$('[data-grow]').forEach(sec => {
    const pin = $('.gw-pin', sec), head = $('.gw-head', sec), media = $('.gw-media', sec), img = $('img', media);
    const ref = $('.gw-ref', sec), scrim = $('.gw-scrim', sec), late = $$('.gw-late', sec), away = $$('.gw-away', sec);
    if (!pin || !media || !head || !ref) return;
    const fr = framer(sec, img);
    addFx({
      k: .14,
      measure() {
        const w = pin.clientWidth, h = pin.clientHeight;
        const pad = parseFloat(getComputedStyle(ref).paddingLeft) || 0;
        this.S = Math.max(16, ref.getBoundingClientRect().left - pin.getBoundingClientRect().left + pad);
        this.T = Math.min(h - 100, head.offsetTop + head.offsetHeight + clamp(h * .04, 18, 40));
        this.E = Math.max(0, media.offsetHeight - h); // запас снизу: нижние углы карточки спрятаны за краем экрана
        this.R = clamp(w * .03, 22, 34);
        this.top = pinTop(sec, pin);
        this.len = sec.offsetHeight - pin.offsetHeight;
        fr.measure(w, h, { x: this.S, y: this.T, w: w - this.S * 2, h: h - this.T });
        this.last = NaN;
        pin.style.setProperty('--gw-t', this.T + 'px'); pin.style.setProperty('--gw-s', this.S + 'px');
      },
      target(y) { return reduce || !(this.len > 0) ? 0 : clamp((y - this.top) / this.len); },
      apply(p) {
        if (this.T == null) this.measure();
        const e = 1 - Math.pow(1 - clamp(p / .82), 3), k = 1 - e;
        media.style.clipPath = 'inset(' + (this.T * k).toFixed(1) + 'px ' + (this.S * k).toFixed(1) + 'px ' + (this.E * e).toFixed(1) + 'px round ' + (this.R * k).toFixed(1) + 'px)';
        fr.apply(e);
        const f = clamp(p * 2.4);
        show(head, 1 - f); shift(head, 0, -f * 40);
        away.forEach(el => show(el, 1 - clamp(p * 4)));
        if (scrim) scrim.style.opacity = clamp((p - .35) / .4).toFixed(3);
        late.forEach((el, i) => { const q = clamp((p - .6 - i * .06) / .28); show(el, q); shift(el, 0, (1 - q) * 24); });
      }
    });
  });

  /* ---------- Первый экран: фото раздвигает строки заголовка и раскрывается во весь экран ---------- */
  $$('[data-split]').forEach(sec => {
    const pin = $('.sp-pin', sec), media = $('.sp-media', sec), img = $('img', media), dark = $('.sp-dark', sec), h1 = $('.h1', sec);
    const a = $('.sp-a', sec), b = $('.sp-b', sec), side = $('.sp-side', sec), fade = $$('.sp-fade', sec), late = $$('.sp-late', sec);
    if (!pin || !media || !img || !h1 || !a || !b) return;
    const fr = framer(sec, img);
    addFx({
      k: .14,
      measure() {
        const w = pin.clientWidth, h = pin.clientHeight, P = pin.getBoundingClientRect(), H = h1.getBoundingClientRect();
        const wide = w > 760, g = wide ? clamp(h * .028, 14, 26) : 14;
        const y0 = H.top - P.top + a.offsetHeight + g, y1 = H.bottom - P.top - b.offsetHeight - g - (parseFloat(getComputedStyle(b).fontSize) || 0) * .1;
        const x0 = wide && side ? side.getBoundingClientRect().left - P.left + side.offsetWidth + clamp(w * .03, 28, 56) : 0;
        this.b = { x: x0, y: y0, w: w - x0, h: Math.max(160, y1 - y0) };
        this.w = w; this.h = h; this.top = pinTop(sec, pin); this.len = sec.offsetHeight - pin.offsetHeight;
        fr.measure(w, h, this.b);
        this.last = NaN;
      },
      target(y) { return reduce || !(this.len > 0) ? 0 : clamp((y - this.top) / this.len); },
      apply(p) {
        if (!this.b) this.measure();
        const e = 1 - Math.pow(1 - clamp(p / .8), 3), k = 1 - e, B = this.b, low = this.h - B.y - B.h;
        media.style.clipPath = 'inset(' + (B.y * k).toFixed(1) + 'px 0px ' + (low * k).toFixed(1) + 'px ' + (B.x * k).toFixed(1) + 'px)';
        fr.apply(e);
        // строки идут вместе с краями фото, поэтому текст никогда не ложится на снимок
        shift(a, -this.w * .16 * e, -B.y * e); shift(b, this.w * .16 * e, low * e);
        const f = clamp(p * 4);
        fade.forEach(el => show(el, 1 - f));
        if (dark) dark.style.opacity = (clamp((p - .4) / .35) * .76).toFixed(3);
        late.forEach((el, i) => { const q = clamp((p - .58 - i * .08) / .28); show(el, q); shift(el, 0, (1 - q) * 30); });
      }
    });
  });

  /* ---------- Лента едет вбок, пока страница едет вниз ---------- */
  const hsQ = matchMedia('(min-width: 761px)');
  $$('[data-hscroll]').forEach(sec => {
    const pin = $('.hs-pin', sec), track = $('.hs-track', sec), bar = $('.hs-bar i', sec);
    if (!pin || !track || reduce) return;
    const o = addFx({
      k: .16,
      measure() {
        const on = hsQ.matches;
        sec.classList.toggle('hs-on', on);
        track.style.transform = '';
        this.len = 0;
        if (!on) { sec.style.removeProperty('--hs-len'); return; }
        const last = track.lastElementChild, pr = parseFloat(getComputedStyle(track).paddingRight) || 0;
        this.dist = last ? Math.max(0, last.offsetLeft + last.offsetWidth + pr - track.clientWidth) : 0;
        sec.style.setProperty('--hs-len', this.dist + 'px');
        this.top = pinTop(sec, pin);
        this.len = sec.offsetHeight - pin.offsetHeight;
        this.last = NaN;
      },
      target(y) { return this.len > 0 ? clamp((y - this.top) / this.len) : 0; },
      apply(p) {
        if (!this.len) return;
        track.style.transform = 'translate3d(' + (-p * this.dist).toFixed(1) + 'px,0,0)';
        if (bar) bar.style.transform = 'scaleX(' + Math.max(.04, p).toFixed(3) + ')';
      }
    });
    hsQ.addEventListener('change', () => { o.measure(); remeasure(); });
  });

  /* ---------- Карточки веером расходятся при прокрутке ---------- */
  $$('[data-fan]').forEach(st => {
    const cards = $$('.fan-c', st);
    if (reduce || !cards.length) return;
    addFx({
      k: .12,
      measure() { this.end = docTop(st) + st.offsetHeight * .8; },
      target(y) { return this.end > 0 ? clamp(y / this.end) : 0; },
      apply(p) {
        cards.forEach(c => {
          const dx = +(c.dataset.dx || 0), dy = +(c.dataset.dy || 0), dr = +(c.dataset.dr || 0);
          c.style.transform = 'translate3d(' + (dx * p).toFixed(1) + 'px,' + (dy * p).toFixed(1) + 'px,0) rotate(' + (dr * p).toFixed(2) + 'deg)';
        });
      }
    });
  });

  /* ---------- Линия шагов заполняется по мере прокрутки ---------- */
  $$('[data-line]').forEach(tl => {
    const fill = $('.tl-fill', tl), dots = $$('.tl-dot', tl);
    addFx({
      k: .2,
      measure() { this.top = docTop(tl); this.hh = tl.offsetHeight; this.at = dots.map(d => docTop(d) - this.top + d.offsetHeight / 2); },
      target(y, h) { return reduce ? 1 : clamp((y + h * .55 - this.top) / this.hh); },
      apply(p) {
        if (!this.at) this.measure();
        if (fill) fill.style.transform = 'scaleY(' + p.toFixed(4) + ')';
        const at = p * this.hh;
        dots.forEach((d, i) => d.closest('.tl-step').classList.toggle('is-on', at >= this.at[i] - 2));
      }
    });
  });

  /* ---------- Первый экран из сцен: фото сменяют друг друга при прокрутке ---------- */
  $$('[data-scenes]').forEach(sec => {
    const pin = $('.sc-pin', sec), ph = $$('.sc-ph', sec), tx = $$('.sc-t', sec), dots = $$('.sc-dots b', sec), marks = $$('.sc-dots li', sec);
    if (!pin || reduce || ph.length < 2) return;
    const N = ph.length, ims = ph.map(f => $('img', f));
    addFx({
      k: .14,
      measure() { this.top = pinTop(sec, pin); this.len = sec.offsetHeight - pin.offsetHeight; },
      target(y) { return this.len > 0 ? clamp((y - this.top) / this.len) : 0; },
      apply(p) {
        const t = p * (N - 1);
        const r = ph.map((_, i) => (i === 0 ? 1 : inOut(clamp((t - (i - 1) - .12) / .72))));
        ph.forEach((f, i) => {
          if (i) f.style.clipPath = 'inset(' + ((1 - r[i]) * 100).toFixed(2) + '% 0 0 0)';
          const s = (i ? 1.14 - .14 * r[i] : 1) + .05 * (r[i + 1] || 0);
          if (ims[i]) ims[i].style.transform = 'scale(' + s.toFixed(4) + ')';
        });
        let cur = 0;
        tx.forEach((el, i) => {
          const inn = i === 0 ? 1 : clamp((r[i] - .5) / .4), out = i === N - 1 ? 0 : clamp((r[i + 1] - .05) / .35);
          show(el, inn * (1 - out)); shift(el, 0, (1 - inn) * 40 - out * 40);
          if (inn * (1 - out) > .5) cur = i;
        });
        dots.forEach((d, i) => { d.style.transform = 'scaleX(' + r[i].toFixed(3) + ')'; });
        marks.forEach((m, i) => m.classList.toggle('is-on', i === cur));
      }
    });
  });

  /* ---------- Переключатель-«таблетка» ---------- */
  function makeSeg(seg, names, onPick, label) {
    seg.setAttribute('role', 'tablist');
    if (label) seg.setAttribute('aria-label', label);
    seg.innerHTML = '<span class="seg-hl" aria-hidden="true"></span>' +
      names.map((n, i) => '<button type="button" role="tab" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' + esc(n) + '</button>').join('');
    const hl = $('.seg-hl', seg), btns = $$('button', seg);
    const place = () => {
      const b = btns.find(x => x.getAttribute('aria-selected') === 'true') || btns[0];
      const w = seg.scrollWidth - 8;
      hl.style.width = w + 'px'; hl.style.right = 'auto';
      const l = b.offsetLeft - 4, r = w - l - b.offsetWidth;
      hl.style.clipPath = 'inset(0 ' + r + 'px 0 ' + l + 'px round 999px)';
    };
    const pick = (i, focus) => {
      btns.forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
      place();
      if (focus) btns[i].focus();
      const b = btns[i];
      if (seg.scrollWidth > seg.clientWidth) seg.scrollTo({ left: b.offsetLeft - seg.clientWidth / 2 + b.offsetWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
      onPick(i);
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => { if (b.getAttribute('aria-selected') !== 'true') pick(i); });
      b.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        pick((i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length, true);
      });
    });
    const fade = () => {
      const max = seg.scrollWidth - seg.clientWidth;
      seg.classList.toggle('fade-l', max > 2 && seg.scrollLeft > 2);
      seg.classList.toggle('fade-r', max > 2 && seg.scrollLeft < max - 2);
    };
    seg.addEventListener('scroll', fade, { passive: true });
    const both = () => { place(); fade(); };
    addEventListener('resize', both);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(both);
    requestAnimationFrame(both);
    return { pick, place };
  }

  /* ---------- Плавная смена списка ---------- */
  function swapList(list, html, after) {
    const old = $$(':scope > *', list);
    const put = () => {
      list.innerHTML = html;
      const items = $$(':scope > *', list);
      if (!reduce) {
        items.forEach((el, i) => { el.classList.add('is-in'); el.style.transitionDelay = Math.min(i, 8) * 35 + 'ms'; });
        requestAnimationFrame(() => requestAnimationFrame(() => items.forEach(el => el.classList.remove('is-in'))));
        setTimeout(() => items.forEach(el => { el.style.transitionDelay = ''; }), 900);
      }
      if (after) after(items);
    };
    if (!old.length || reduce) return put();
    old.forEach(el => el.classList.add('is-out'));
    setTimeout(put, 220);
  }

  /* ---------- Даты и свободное время ---------- */
  const DAY_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const DAY_IN = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];
  const dayKey = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const today0 = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
  const diffDays = d => Math.round((d - today0()) / 864e5);
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mins = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  const slotFree = (d, t, who) => {
    if (diffDays(d) === 0) { const n = new Date(); if (mins(t) < n.getHours() * 60 + n.getMinutes() + 60) return false; }
    return hash(dayKey(d) + t + (who || '')) % 4 !== 0;
  };
  const dayList = B => {
    const out = [], base = today0();
    for (let i = 0; out.length < (B.dayCount || 7) && i < 21; i++) {
      const d = new Date(base); d.setDate(base.getDate() + i);
      if (!B.workdays || B.workdays.includes(d.getDay())) out.push(d);
    }
    return out;
  };
  const dayWord = d => {
    const k = diffDays(d);
    return k === 0 ? 'сегодня' : k === 1 ? 'завтра' : DAY_IN[d.getDay()] + ', ' + d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  };

  /* ---------- Чек с превью сообщения ---------- */
  const ticketHTML = (rows, totalLabel) =>
    '<aside class="book-side"><div class="ticket">' +
      '<div class="chat"><div class="chat-head"><span class="chat-av" aria-hidden="true">' + esc((D.name || '?').charAt(0)) + '</span>' +
        '<div><b>' + esc(D.name || '') + '</b><small>WhatsApp</small></div></div>' +
        '<div class="chat-body"><p class="chat-empty">' + esc(D.emptyChat || 'Здесь появится ваше сообщение. Печатать его не нужно.') + '</p>' +
        '<div class="bubble" hidden><span data-msg></span><span class="bt"><span data-clock></span><svg aria-hidden="true"><use href="#i-ticks"/></svg></span></div></div></div>' +
      '<dl class="sum">' + rows.map(([k, l]) => '<div><dt>' + esc(l) + '</dt><dd data-s="' + k + '">-</dd></div>').join('') +
        '<div class="total"><dt>' + esc(totalLabel) + '</dt><dd data-s="total">-</dd></div></dl>' +
      '<a class="btn btn-primary btn-wide" data-send href="#" aria-disabled="true">' + icon('wa') + 'Отправить в WhatsApp</a>' +
      '<p class="hint" data-hint aria-live="polite"></p></div>' +
      '<p class="side-note">Это демо: WhatsApp откроется с готовым текстом, номер ' + esc(D.kind || 'бизнеса') + ' в демо не задан.</p></aside>';

  function wireTicket(root) {
    const bubble = $('.bubble', root), msgEl = $('[data-msg]', bubble), empty = $('.chat-empty', root);
    const send = $('[data-send]', root), hint = $('[data-hint]', root);
    let last = '';
    return {
      set(text, ready, hintText) {
        if (text) {
          bubble.hidden = false; empty.hidden = true;
          if (text !== last) {
            msgEl.textContent = text;
            $('[data-clock]', bubble).textContent = hhmm(new Date());
            if (!reduce) { bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop'); }
          }
        } else { bubble.hidden = true; empty.hidden = false; }
        last = text;
        send.setAttribute('aria-disabled', String(!ready));
        if (ready) { send.href = waLink(text); send.target = '_blank'; send.rel = 'noopener'; }
        else { send.href = '#'; send.removeAttribute('target'); }
        hint.textContent = hintText;
      },
      row(k, v) { const el = $('[data-s="' + k + '"]', root); if (el) el.textContent = v || '-'; },
      send, hint
    };
  }

  function flagField(root, key) {
    const f = $('[data-f="' + key + '"]', root);
    if (!f) return;
    f.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    if (!reduce) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }
  }

  /* ---------- Запись: услуга, мастер или визит, день, время ---------- */
  let booking = null;
  function initBooking(root, B) {
    const groups = B.groups || Object.fromEntries(Object.entries(D.prices).map(([k, v]) => [k, v.items]));
    const gNames = Object.keys(groups);
    const X = B.extra || null;
    const st = { g: gNames[0], i: null, x: null, d: null, t: null, name: '' };
    let n = 0;
    const field = (k, label, extra) =>
      '<div class="field" data-f="' + k + '"><div class="field-label" id="bk-' + k + '"><i>' + (++n) + '</i>' + esc(label) + (extra || '') + '</div>' +
      '<div class="chips" role="group" aria-labelledby="bk-' + k + '"></div></div>';
    const rows = [['svc', 'Услуга']];
    if (X) rows.push(['x', X.label]);
    rows.push(['when', 'Когда']);
    root.innerHTML = '<form class="book-form" novalidate>' +
      (gNames.length > 1 ? field('g', B.groupLabel || 'Направление') : '') +
      field('i', B.svcLabel || 'Услуга') +
      (X ? field('x', X.label) : '') +
      field('d', 'День') +
      field('t', 'Время', '<small data-dur></small>') +
      '<div class="field" data-f="name"><label class="field-label" for="bkName"><i>' + (++n) + '</i>Как к вам обращаться</label>' +
      '<input class="input" id="bkName" autocomplete="given-name" maxlength="40" placeholder="Имя, можно без фамилии"></div>' +
      '</form>' + ticketHTML(rows, B.totalLabel || 'К оплате на месте');

    const T = wireTicket(root);
    const box = k => $('[data-f="' + k + '"] .chips', root);
    const fieldEl = k => $('[data-f="' + k + '"]', root);
    const item = () => (st.i == null ? null : groups[st.g][st.i]);
    const priceText = ptext;
    const days = dayList(B);
    const dObj = () => days.find(d => dayKey(d) === st.d) || null;
    const who = () => (X && X.masters ? (st.x || '') : '');
    const masters = () => X.masters.filter(m => m.cats.includes(st.g));
    const chip = (v, html, pressed, disabled, cls) =>
      '<button type="button" class="chip' + (cls ? ' ' + cls : '') + '" data-v="' + esc(v) + '" aria-pressed="' + pressed + '"' + (disabled ? ' disabled' : '') + '>' + html + '</button>';

    function render() {
      if (box('g')) box('g').innerHTML = gNames.map(g => chip(g, esc(g), st.g === g)).join('');
      box('i').innerHTML = groups[st.g].map((it, i) =>
        chip(i, '<span>' + esc(it[0]) + '</span><small>' + esc(priceText(it)) + (it[4] ? ' · ' + esc(it[4]) : '') + '</small>', st.i === i, false, 'chip-svc')).join('');
      if (X) {
        const opts = X.masters ? [[X.any, 'кто освободится раньше']].concat(masters().map(m => [m.n, m.r])) : X.options.map(o => [o, '']);
        box('x').innerHTML = opts.map(([v, s]) => chip(v, esc(v) + (s ? '<small>' + esc(s) + '</small>' : ''), st.x === v)).join('');
      }
      box('d').innerHTML = days.map(d => {
        const k = diffDays(d), free = B.times.some(t => slotFree(d, t, who()));
        return chip(dayKey(d), '<b>' + d.getDate() + '</b><small>' + (k === 0 ? 'сегодня' : k === 1 ? 'завтра' : DAY_SHORT[d.getDay()]) + '</small>', st.d === dayKey(d), !free, 'chip-day');
      }).join('');
      const d = dObj();
      box('t').innerHTML = B.times.map(t => chip(t, t, st.t === t, !d || !slotFree(d, t, who()), 'chip-t')).join('');
      const it = item();
      $('[data-dur]', root).textContent = d ? '' : 'сначала выберите день';
      fieldEl('t').classList.toggle('is-wait', !d);
      if (it && it[4] && d) $('[data-dur]', root).textContent = 'займёт ' + it[4];
      update();
    }

    function update() {
      const it = item(), d = dObj();
      const need = [];
      if (!it) need.push('услугу');
      if (X && !st.x) need.push(X.need);
      if (!d) need.push('день');
      if (!st.t) need.push('время');
      [['g', true], ['i', !!it], ['x', !!st.x], ['d', !!d], ['t', !!st.t], ['name', !!st.name.trim()]].forEach(([k, ok]) => {
        const f = fieldEl(k); if (f) f.classList.toggle('is-done', ok);
      });
      T.row('svc', it ? it[0] : '');
      if (X) T.row('x', st.x ? (X.short ? X.short(st.x) : st.x) : '');
      T.row('when', d && st.t ? cap(dayWord(d)) + ', ' + st.t : d ? cap(dayWord(d)) : '');
      T.row('total', it ? priceText(it) : '');
      let text = '';
      if (it) {
        const verb = typeof B.verb === 'function' ? B.verb(st.g) : (B.verb || 'Хочу записаться');
        let main = verb + ': ' + lc(it[0]) + ' (' + priceText(it) + ')';
        if (X && st.x) main += ', ' + X.msg(st.x);
        if (d && st.t) main += ', ' + dayWord(d) + ' в ' + st.t;
        else if (d) main += ', ' + dayWord(d);
        text = greet + ' ' + main + '.' + (st.name.trim() ? ' Меня зовут ' + st.name.trim() + '.' : '');
      }
      const ready = !need.length;
      T.set(text, ready, ready ? 'Готово. Откроется WhatsApp с этим текстом, останется нажать «Отправить».' : 'Осталось выбрать: ' + need.join(', ') + '.');
    }

    root.addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (!b || b.disabled) return;
      const k = b.closest('[data-f]').dataset.f, v = b.dataset.v;
      if (k === 'g') { if (st.g === v) return; st.g = v; st.i = null; if (X && X.masters && st.x && st.x !== X.any && !masters().some(m => m.n === st.x)) st.x = null; }
      if (k === 'i') st.i = +v;
      if (k === 'x') st.x = v;
      if (k === 'd') st.d = +v;
      if (k === 't') st.t = v;
      const d = dObj();
      if (st.t && (!d || !slotFree(d, st.t, who()))) st.t = null;
      render();
      const nb = $('[data-f="' + k + '"] .chip[data-v="' + CSS.escape(v) + '"]', root);
      if (nb) nb.focus({ preventScroll: true });
    });
    $('#bkName', root).addEventListener('input', e => { st.name = e.target.value; update(); });
    T.send.addEventListener('click', e => {
      if (T.send.getAttribute('aria-disabled') === 'true') {
        e.preventDefault();
        const it = item(), key = !it ? 'i' : X && !st.x ? 'x' : !st.d ? 'd' : 't';
        toast('Выберите ' + ({ i: 'услугу', x: X ? X.need : '', d: 'день', t: 'время' })[key]);
        flagField(root, key);
      } else toast('Открываем WhatsApp…');
    });
    render();

    booking = {
      pick(g, i) {
        if (groups[g]) { st.g = g; st.i = i; if (X && X.masters && st.x && st.x !== X.any && !masters().some(m => m.n === st.x)) st.x = null; }
        render();
        const sec = root.closest('section') || root;
        sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        toast('Услуга в записи. Осталось выбрать время');
      },
      master(name) {
        const m = X && X.masters && X.masters.find(x => x.n === name);
        if (!m) return;
        if (!m.cats.includes(st.g)) { st.g = m.cats[0]; st.i = null; }
        st.x = name;
        render();
        (root.closest('section') || root).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        toast('Мастер выбран. Осталось выбрать услугу и время');
      }
    };
  }

  /* ---------- Прайс по вкладкам ---------- */
  let pricesApi = null;
  function initPrices(root, P) {
    const cats = Object.keys(P);
    const capText = c => c + (P[c].who ? ' · ' + P[c].who : '');
    const hasMedia = cats.some(c => P[c].img);
    root.innerHTML =
      (hasMedia ? '<div class="prices-media" aria-hidden="true">' +
        cats.map((c, i) => '<img src="' + photo(P[c].img, 1000) + '" alt="" loading="' + (i ? 'lazy' : 'eager') + '"' + (i ? '' : ' class="is-on"') + '>').join('') +
        '<span class="cap">' + esc(capText(cats[0])) + '</span></div>' : '') +
      '<div class="prices-body"><div class="seg"></div><div class="plist" role="tabpanel"></div>' +
        (D.pricesNote ? '<p class="note">' + D.pricesNote + '</p>' : '') + '</div>';
    const imgs = $$('.prices-media img', root), capEl = $('.cap', root), list = $('.plist', root);
    const rowsHTML = c => P[c].items.map((it, i) =>
      '<button type="button" class="prow" data-i="' + i + '" aria-label="' + esc('Записаться: ' + it[0] + ', ' + ptext(it)) + '">' +
        '<span><span class="t">' + esc(it[0]) + '</span><span class="d">' + esc(it[1]) + (it[4] ? ' · ' + esc(it[4]) : '') + '</span></span>' +
        '<span class="pr">' + ptext(it) + '</span>' +
        '<span class="add" aria-hidden="true">' + icon('plus') + '</span></button>').join('');
    let cur = cats[0];
    const fit = () => {
      // высота списка по самой длинной вкладке: ниже ничего не прыгает
      list.style.minHeight = '';
      if (!matchMedia('(min-width: 900px)').matches) return; // на телефоне фото над списком, прыжков нет
      const keep = list.innerHTML; let max = 0;
      cats.forEach(c => { list.innerHTML = rowsHTML(c); max = Math.max(max, list.offsetHeight); });
      list.innerHTML = keep; list.style.minHeight = max + 'px';
    };
    list.innerHTML = rowsHTML(cur);
    const seg = makeSeg($('.seg', root), cats, i => {
      cur = cats[i];
      imgs.forEach((im, j) => im.classList.toggle('is-on', j === i));
      if (capEl) capEl.textContent = capText(cur);
      swapList(list, rowsHTML(cur));
    }, D.pricesLabel || 'Категории услуг');
    pricesApi = {
      show(c) {
        const i = cats.indexOf(c);
        if (i >= 0 && c !== cur) seg.pick(i);
        (root.closest('section') || root).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
    };
    fit();
    addEventListener('resize', () => { clearTimeout(fit.t); fit.t = setTimeout(fit, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    list.addEventListener('click', e => {
      const r = e.target.closest('.prow');
      if (r && booking) booking.pick(cur, +r.dataset.i);
    });
  }

  /* ---------- Прайс-доска: все категории сразу ---------- */
  function initBoard(root, P) {
    root.innerHTML = Object.keys(P).map(c =>
      '<div class="bd-g"><h3 class="bd-h">' + esc(c) + (P[c].who ? '<small>' + esc(P[c].who) + '</small>' : '') + '</h3>' +
      P[c].items.map((it, i) =>
        '<button type="button" class="bd-row" data-c="' + esc(c) + '" data-i="' + i + '" aria-label="' + esc('Записаться: ' + it[0] + ', ' + ptext(it)) + '">' +
          '<span class="bd-t">' + esc(it[0]) + '</span><span class="bd-dots" aria-hidden="true"></span><span class="bd-p">' + ptext(it) + '</span>' +
          '<span class="bd-add" aria-hidden="true">' + icon('plus') + '</span>' +
          '<span class="bd-d">' + esc(it[1]) + (it[4] ? ' · ' + esc(it[4]) : '') + '</span></button>').join('') + '</div>').join('');
    root.addEventListener('click', e => {
      const r = e.target.closest('.bd-row');
      if (r && booking) booking.pick(r.dataset.c, +r.dataset.i);
    });
  }

  /* ---------- Заказ с собой (кофейня) ---------- */
  function initOrder(O) {
    const cats = Object.keys(O.menu);
    const all = {};
    cats.forEach(c => O.menu[c].forEach((it, i) => { all[c + '|' + i] = it; }));
    const cart = new Map();
    const grid = $('#menuGrid'), segEl = $('#menuSeg'), root = $('#orderBox');
    const dishHTML = c => O.menu[c].map((it, i) => {
      const key = c + '|' + i;
      return '<article class="dish">' +
        '<div class="dish-ph"><img src="' + photo(it[3], 700, 72) + '" alt="" loading="lazy"></div>' +
        '<div class="dish-tx"><div class="dish-top"><h3>' + esc(it[0]) + '</h3><span class="pr">' + money(it[1]) + '</span></div>' +
        '<p>' + esc(it[2]) + '</p>' +
        '<div class="dish-foot">' + (it[4] ? '<span class="tag">' + esc(it[4]) + '</span>' : '<span></span>') +
        '<button type="button" class="dish-add" data-k="' + esc(key) + '" aria-label="' + esc('Добавить в заказ: ' + it[0]) + '">' + icon('plus') +
        '<span class="q" data-q="' + esc(key) + '">' + (cart.get(key) || '') + '</span></button></div></div></article>';
    }).join('');
    let cur = cats[0];
    grid.innerHTML = dishHTML(cur);
    makeSeg(segEl, cats, i => { cur = cats[i]; swapList(grid, dishHTML(cur), paintQty); }, 'Разделы меню');

    root.innerHTML = '<div class="book-form">' +
      '<div class="field" data-f="cart"><div class="field-label"><i>1</i>Ваш заказ</div>' +
        '<ul class="cart" aria-live="polite"></ul><p class="cart-empty">Пока пусто. Добавьте напитки и выпечку кнопкой «+» в меню выше.</p>' +
        '<a class="link" href="#menu">Открыть меню' + icon('arrow') + '</a></div>' +
      '<div class="field" data-f="pick"><div class="field-label" id="or-pick"><i>2</i>Когда заберёте</div><div class="chips" role="group" aria-labelledby="or-pick"></div></div>' +
      '<div class="field" data-f="name"><label class="field-label" for="orName"><i>3</i>Как к вам обращаться</label>' +
      '<input class="input" id="orName" autocomplete="given-name" maxlength="40" placeholder="Имя для стаканчика"></div>' +
      '</div>' + ticketHTML([['items', 'Позиций'], ['pick', 'Заберу']], 'Итого');
    const T = wireTicket(root);
    const st = { pick: null, name: '' };
    const cartEl = $('.cart', root), emptyEl = $('.cart-empty', root), pickBox = $('[data-f="pick"] .chips', root);
    const mbarBtn = $('[data-cart-btn]');

    function paintQty() {
      $$('[data-q]', grid).forEach(q => { const v = cart.get(q.dataset.q) || 0; q.textContent = v || ''; q.parentElement.classList.toggle('has', v > 0); });
    }
    function renderPick() {
      pickBox.innerHTML = O.pickup.map(p => '<button type="button" class="chip" data-v="' + esc(p) + '" aria-pressed="' + (st.pick === p) + '">' + esc(p) + '</button>').join('');
    }
    function update() {
      const lines = [...cart.entries()].filter(([, q]) => q > 0);
      let total = 0, count = 0;
      cartEl.innerHTML = lines.map(([k, q]) => {
        const it = all[k]; total += it[1] * q; count += q;
        return '<li><span class="cn">' + esc(it[0]) + '<small>' + money(it[1]) + '</small></span>' +
          '<span class="qty"><button type="button" data-dec="' + esc(k) + '" aria-label="' + esc('Убрать одну: ' + it[0]) + '">' + icon('minus') + '</button>' +
          '<b>' + q + '</b><button type="button" data-inc="' + esc(k) + '" aria-label="' + esc('Добавить ещё: ' + it[0]) + '">' + icon('plus') + '</button></span></li>';
      }).join('');
      emptyEl.hidden = lines.length > 0;
      $('[data-f="cart"]', root).classList.toggle('is-done', lines.length > 0);
      $('[data-f="pick"]', root).classList.toggle('is-done', !!st.pick);
      $('[data-f="name"]', root).classList.toggle('is-done', !!st.name.trim());
      T.row('items', count ? String(count) : '');
      T.row('pick', st.pick ? lc(st.pick) : '');
      T.row('total', total ? money(total) : '');
      let text = '';
      if (lines.length) {
        const list = lines.map(([k, q]) => lc(all[k][0]) + (q > 1 ? ' ×' + q : '')).join(', ');
        text = greet + ' Хочу заказать с собой: ' + list + '. Итого ' + money(total) + '.' +
          (st.pick ? ' Заберу ' + lc(st.pick) + '.' : '') + (st.name.trim() ? ' Меня зовут ' + st.name.trim() + '.' : '');
      }
      const need = [];
      if (!lines.length) need.push('что-нибудь из меню');
      if (!st.pick) need.push('когда заберёте');
      const ready = !need.length;
      T.set(text, ready, ready ? 'Готово. Откроется WhatsApp с заказом, останется нажать «Отправить».' : 'Осталось выбрать: ' + need.join(', ') + '.');
      if (mbarBtn) mbarBtn.textContent = count ? 'Заказ · ' + count + ' · ' + money(total) : 'Заказать с собой';
      paintQty();
    }
    const add = (k, d) => { cart.set(k, Math.max(0, (cart.get(k) || 0) + d)); if (!cart.get(k)) cart.delete(k); update(); };
    grid.addEventListener('click', e => {
      const b = e.target.closest('.dish-add'); if (!b) return;
      add(b.dataset.k, 1);
      if (!reduce) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
      toast(all[b.dataset.k][0] + ': в заказе');
    });
    cartEl.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.inc) add(b.dataset.inc, 1);
      if (b.dataset.dec) add(b.dataset.dec, -1);
    });
    pickBox.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; st.pick = b.dataset.v; renderPick(); update(); });
    $('#orName', root).addEventListener('input', e => { st.name = e.target.value; update(); });
    T.send.addEventListener('click', e => {
      if (T.send.getAttribute('aria-disabled') === 'true') {
        e.preventDefault();
        const key = cart.size ? 'pick' : 'cart';
        toast(cart.size ? 'Выберите, когда заберёте' : 'Добавьте что-нибудь из меню');
        flagField(root, key);
      } else toast('Открываем WhatsApp…');
    });
    renderPick(); update();
  }

  /* ---------- Ближайшее свободное окно ---------- */
  $$('[data-next-slot]').forEach(el => {
    const B = D.booking; if (!B) return;
    const base = today0();
    for (let i = 1; i < 14; i++) {
      const d = new Date(base); d.setDate(base.getDate() + i);
      if (B.workdays && !B.workdays.includes(d.getDay())) continue;
      const t = B.times.find(x => slotFree(d, x, ''));
      if (t) { el.textContent = cap(i === 1 ? 'завтра' : DAY_IN[d.getDay()]) + ', ' + t; break; }
    }
  });

  /* ---------- «Открыто до…» по часам работы ---------- */
  $$('[data-open]').forEach(el => {
    if (!D.hours) return;
    const n = new Date(), m = n.getHours() * 60 + n.getMinutes();
    const fm = x => Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0');
    const [a, b] = D.hours[n.getDay()];
    const label = $('span:last-child', el);
    if (m >= a && m < b) label.textContent = 'Открыто до ' + fm(b);
    else {
      el.classList.add('closed');
      label.textContent = m < a ? 'Закрыто, откроемся в ' + fm(a) : 'Закрыто, откроемся завтра в ' + fm(D.hours[(n.getDay() + 1) % 7][0]);
    }
  });

  /* ---------- Декоративный QR-код ---------- */
  $$('[data-qr]').forEach(el => {
    const N = 25; let s = 7, out = '';
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const finder = (x, y, i, j) => {
      const a = i - x, b = j - y;
      if (a < 0 || b < 0 || a > 6 || b > 6) return null;
      return a === 0 || b === 0 || a === 6 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5);
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let on = finder(0, 0, i, j) ?? finder(N - 7, 0, i, j) ?? finder(0, N - 7, i, j);
      if (on === null) on = (i < 8 && j < 8) || (i > N - 9 && j < 8) || (i < 8 && j > N - 9) ? false : rnd() > .52;
      if (on) out += '<rect x="' + i + '" y="' + j + '" width="1" height="1"/>';
    }
    el.innerHTML = '<svg viewBox="-1 -1 ' + (N + 2) + ' ' + (N + 2) + '" shape-rendering="crispEdges" aria-hidden="true">' + out + '</svg>';
  });

  /* ---------- Нижняя панель на телефоне ---------- */
  const mbar = $('.mbar');
  if (mbar) {
    const stops = $$('[data-mbar-hide]');
    addFx({
      instant: true,
      measure() { this.r = stops.map(s => [docTop(s), s.offsetHeight]); },
      target(y, h) {
        if (y < h * .55) return 0;
        return this.r && this.r.some(([t, hh]) => y + h > t + 120 && y < t + hh - 120) ? 0 : 1;
      },
      apply(v) { mbar.classList.toggle('on', v === 1); }
    });
  }

  /* ---------- Запуск ---------- */
  if (D.prices && $('#prices')) initPrices($('#prices'), D.prices);
  if (D.prices && $('#board')) initBoard($('#board'), D.prices);
  if (D.booking && $('#book')) initBooking($('#book'), D.booking);
  if (D.order && $('#orderBox')) initOrder(D.order);
  $$('[data-book]').forEach(b => b.addEventListener('click', e => {
    if (!booking) return;
    e.preventDefault();
    const [g, i] = b.dataset.book.split('|');
    booking.pick(g, +i);
  }));
  $$('[data-master]').forEach(b => b.addEventListener('click', e => {
    if (!booking) return;
    e.preventDefault();
    booking.master(b.dataset.master);
  }));
  $$('[data-cat]').forEach(b => b.addEventListener('click', e => {
    if (!pricesApi) return;
    e.preventDefault();
    pricesApi.show(b.dataset.cat);
  }));
  remeasure();
})();
