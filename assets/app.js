/* Портфолио Константина. Чистый JS без зависимостей.
   Анимации трогают только transform, opacity и clip-path. */
(() => {
  'use strict';

  // ===== Контакты: впишите свои и всё заработает =====
  const CONTACT = {
    // Номер WhatsApp записан задом наперёд и частями, чтобы его не собирали боты,
    // которые ищут номера в коде сайтов. В ссылку он попадает только при нажатии на кнопку.
    // Пример для 77001234567: ['7654', '3210', '077']. Сюда только рабочий номер, не личный.
    whatsapp: [],
    telegram: 'sites_konstantin',   // имя пользователя без @, например konstantin_sites
  };
  // ===================================================

  const doc = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const docTop = el => el.getBoundingClientRect().top + window.scrollY;

  /* ---------- Ссылки WhatsApp и Telegram ---------- */
  const DEFAULT_MSG = 'Здравствуйте, Константин! Пишу с вашего сайта. Хочу обсудить сайт для своего бизнеса.';
  // Если указан Telegram, кнопки ведут в него, иначе в WhatsApp. Текст сообщения подставляется сам.
  const tgUser = CONTACT.telegram.replace(/^@/, '').trim();
  const waNumber = Array.from(CONTACT.whatsapp.join('')).reverse().join('');
  const contactLink = text => {
    const base = tgUser ? 'https://t.me/' + tgUser : waNumber ? 'https://wa.me/' + waNumber : '';
    return base && base + '?text=' + encodeURIComponent(text);
  };
  const setWa = (a, text) => { a.dataset.wa = text || DEFAULT_MSG; };
  $$('[data-wa]').forEach(a => {
    setWa(a, a.dataset.wa);
    // click срабатывает и от Enter на клавиатуре
    const arm = () => {
      const url = contactLink(a.dataset.wa);
      if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
    };
    ['pointerdown', 'click', 'contextmenu'].forEach(ev => a.addEventListener(ev, arm));
  });

  /* ---------- Движок scroll-эффектов: один rAF, lerp-сглаживание ---------- */
  const fx = [];
  let raf = 0;
  const addFx = o => { o.cur = o.cur ?? 0; o.last = NaN; fx.push(o); return o; };
  const measureAll = () => fx.forEach(o => o.measure && o.measure());
  function loop() {
    raf = 0;
    const y = window.scrollY, h = window.innerHeight;
    let moving = false;
    for (const o of fx) {
      const t = o.target(y, h);
      if (o.instant || reduce) o.cur = t;
      else {
        o.cur += (t - o.cur) * (o.k || .12);
        if (Math.abs(t - o.cur) < .0005) o.cur = t; else moving = true;
      }
      if (o.cur !== o.last) { o.apply(o.cur); o.last = o.cur; }
    }
    if (moving) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const remeasure = () => { measureAll(); kick(); };  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', remeasure);
  addEventListener('load', remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);

  /* ---------- Навигация ---------- */
  const nav = $('#nav');
  const bar = $('.progress i');
  addFx({
    instant: true,
    measure() { this.max = Math.max(1, doc.scrollHeight - window.innerHeight); },
    target(y) { return clamp(y / this.max); },
    apply(v) { bar.style.transform = 'scaleX(' + v.toFixed(4) + ')'; }
  });

  const darkSecs = $$('[data-nav="dark"]');
  addFx({
    instant: true,
    measure() { this.r = darkSecs.map(s => [docTop(s), s.offsetHeight]); },
    target(y) { const line = y + 26; return this.r.some(([t, hh]) => line >= t && line < t + hh) ? 1 : 0; },
    apply(v) { nav.classList.toggle('on-dark', v === 1); }
  });

  const navLinks = $$('.nav-links a');
  const navSecs = navLinks.map(a => document.getElementById(a.getAttribute('href').slice(1)));
  addFx({
    instant: true,
    measure() { this.r = navSecs.map(s => [docTop(s), s.offsetHeight]); },
    target(y, h) { const line = y + h * .35; return this.r.findIndex(([t, hh]) => line >= t && line < t + hh); },
    apply(i) { navLinks.forEach((a, j) => a.classList.toggle('is-current', j === i)); }
  });

  const burger = $('.burger'), menu = $('#menu');
  const setMenu = open => {
    nav.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.inert = !open;
    doc.classList.toggle('lock', open);
    if (open) $('a', menu).focus({ preventScroll: true });
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
  matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

  /* ---------- Появление при скролле ---------- */
  const revealEls = $$('[data-reveal]');
  const done = el => {
    el.classList.add('in');
    // после появления убираем задержки, чтобы hover-переходы работали сразу
    setTimeout(() => el.removeAttribute('data-reveal'), 1600);
  };
  if (reduce || !('IntersectionObserver' in window)) revealEls.forEach(el => el.classList.add('in'));
  else {
    // Задержка лесенкой только внутри одной пачки: элемент, который появился один, не ждёт
    const io = new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting)
        .map(e => [e.target, e.boundingClientRect])
        .sort((a, b) => (a[1].top - b[1].top) || (a[1].left - b[1].left))
        .forEach(([el], n) => {
          el.style.setProperty('--d', Math.min(n, 4) * 90 + 'ms');
          done(el); io.unobserve(el);
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .1 });
    revealEls.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * .92 && r.bottom > 0) el.classList.add('in');
      else io.observe(el);
    });
    doc.classList.add('rv');
  }

  /* ---------- Hero: переключение ниш, наклон телефона ---------- */
  const NICHES = {
    clinic: ['Дентария', 'clinic.html'],
    barber: ['Бритва', 'barber.html'],
    coffee: ['Зерно', 'coffee.html'],
    salon: ['Локон', 'salon.html'],
    grooming: ['Лапа', 'grooming.html'],
  };
  const segBtns = $$('.seg [data-niche]');
  const minis = $$('.hero-phone .mini');
  const heroLive = $('#heroLive'), heroLiveName = $('#heroLiveName');
  segBtns.forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.niche;
    segBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    minis.forEach(m => m.classList.toggle('is-on', m.dataset.niche === k));
    heroLive.href = NICHES[k][1];
    heroLiveName.textContent = NICHES[k][0];
  }));

  const hero = $('.hero'), heroCopy = $('.hero-copy'), heroTilt = $('.hero-tilt'), heroStage = $('.hero-stage');
  if (!reduce) {
    const hs = { p: 0, rx: 0, ry: 0 };
    const render = () => {
      heroTilt.style.transform = 'translate3d(0,' + (hs.p * 64).toFixed(2) + 'px,0) rotateX(' + (hs.p * 14 + hs.rx).toFixed(3) + 'deg) rotateY(' + hs.ry.toFixed(3) + 'deg) scale(' + (1 - hs.p * .08).toFixed(4) + ')';
      heroCopy.style.transform = 'translate3d(0,' + (hs.p * -44).toFixed(2) + 'px,0)';
      heroCopy.style.opacity = String(1 - hs.p * .6);
    };
    addFx({
      k: .14,
      measure() { this.h = hero.offsetHeight; },
      target(y) { return clamp(y / (this.h * .9)); },
      apply(v) { hs.p = v; render(); }
    });
    if (finePointer) {
      const tx = addFx({ k: .07, tgt: 0, target() { return this.tgt; }, apply(v) { hs.ry = v; render(); } });
      const ty = addFx({ k: .07, tgt: 0, target() { return this.tgt; }, apply(v) { hs.rx = v; render(); } });
      hero.addEventListener('pointermove', e => {
        const r = heroStage.getBoundingClientRect();
        tx.tgt = clamp((e.clientX - (r.left + r.width / 2)) / r.width, -1, 1) * 9;
        ty.tgt = clamp((e.clientY - (r.top + r.height / 2)) / r.height, -1, 1) * -7;
        kick();
      });
      hero.addEventListener('pointerleave', () => { tx.tgt = 0; ty.tgt = 0; kick(); });
    }
  }

  /* ---------- Story: sticky-телефон и шаги ---------- */
  const steps = $$('.story-step');
  const storyPhone = $('.story-device .phone');
  const states = $$('.st', storyPhone);
  // для мобильной версии: под каждым шагом своя копия нужного экрана
  steps.forEach((step, i) => {
    const slot = $('.step-media', step);
    if (!slot || !states[i]) return;
    const clone = storyPhone.cloneNode(true);
    $$('.st', clone).forEach((s, j) => { if (j !== i) s.remove(); else s.classList.remove('is-on'); });
    slot.appendChild(clone);
  });
  const setStep = i => {
    steps.forEach((s, j) => s.classList.toggle('is-active', j === i));
    states.forEach((s, j) => s.classList.toggle('is-on', j === i));
  };
  if ('IntersectionObserver' in window) {
    const stepIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setStep(+e.target.dataset.step); }), { rootMargin: '-48% 0px -48% 0px' });
    steps.forEach(s => stepIO.observe(s));
    const cloneIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-on'); cloneIO.unobserve(e.target); } }), { threshold: .45 });
    $$('.step-media .st').forEach(s => cloneIO.observe(s));
  }
  const storyCol = $('.story-col'), rail = $('.story-rail i');
  addFx({
    k: .18,
    measure() { this.top = docTop(storyCol); this.h = storyCol.offsetHeight; },
    target(y, h) { return clamp((y + h * .5 - this.top) / this.h); },
    apply(v) { rail.style.transform = 'scaleY(' + v.toFixed(4) + ')'; }
  });

  /* ---------- Кейсы: параллакс телефонов ---------- */
  const cases = $$('.case');
  if (!reduce) cases.forEach(c => {
    const f = $('.par-f', c), b = $('.par-b', c);
    addFx({
      k: .1,
      measure() { this.top = docTop(c); this.h = c.offsetHeight; },
      target(y, h) { return this.h ? clamp((y + h - this.top) / (h + this.h)) : .5; },
      apply(v) {
        const d = v - .5;
        f.style.transform = 'translate3d(0,' + (d * -60).toFixed(2) + 'px,0)';
        b.style.transform = 'translate3d(0,' + (d * -24).toFixed(2) + 'px,0)';
      }
    });
  });

  /* ---------- Кейсы: фильтр с FLIP-перестройкой ---------- */
  const filterBtns = $$('.filters [data-filter]');
  const filterStatus = $('#filterStatus');
  let filterGen = 0;
  filterBtns.forEach(btn => btn.addEventListener('click', () => {
    if (btn.getAttribute('aria-pressed') === 'true') return;
    filterBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    applyFilter(btn.dataset.filter);
  }));
  async function applyFilter(cat) {
    const gen = ++filterGen;
    const show = c => cat === 'all' || c.dataset.cat === cat;
    cases.forEach(c => c.getAnimations().forEach(a => a.cancel()));
    const leaving = cases.filter(c => !c.hidden && !show(c));
    const entering = cases.filter(c => c.hidden && show(c));
    const staying = cases.filter(c => !c.hidden && show(c));
    const n = cases.filter(show).length;
    filterStatus.textContent = 'Показано примеров: ' + n;

    if (reduce) { cases.forEach(c => { c.hidden = !show(c); }); remeasure(); return; }

    if (leaving.length) {
      await Promise.all(leaving.map(c => c.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }],
        { duration: 240, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }
      ).finished.catch(() => {})));
      if (gen !== filterGen) return;
    }
    const first = new Map(staying.map(c => [c, c.getBoundingClientRect()]));
    leaving.forEach(c => { c.hidden = true; c.getAnimations().forEach(a => a.cancel()); });
    entering.forEach(c => { c.hidden = false; });
    staying.forEach(c => {
      const a = first.get(c), b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > .5 || Math.abs(dy) > .5) c.animate(
        [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
        { duration: 760, easing: EASE }
      );
    });
    entering.forEach((c, i) => c.animate(
      [{ opacity: 0, transform: 'translateY(36px) scale(.97)' }, { opacity: 1, transform: 'none' }],
      { duration: 800, delay: 60 + i * 90, easing: EASE, fill: 'backwards' }
    ));
    remeasure();
  }

  /* ---------- Быстрый просмотр демо в рамке iPhone ---------- */
  const qv = $('#qv'), qvFrame = $('#qvFrame'), qvScreen = $('.qv-screen');
  const qvTitle = $('#qvTitle'), qvOpen = $('#qvOpen');
  let qvTrigger = null, qvTimer = 0;
  const fitQV = () => { qvFrame.style.transform = 'scale(' + (qvScreen.clientWidth / 390) + ')'; };
  function openQV(btn) {
    clearTimeout(qvTimer);
    qvTrigger = btn;
    const src = btn.dataset.qv, title = btn.dataset.title;
    qvTitle.textContent = title;
    qvOpen.href = src;
    qvFrame.title = 'Демо-сайт «' + title + '» в окне телефона';
    qv.classList.remove('is-loaded');
    qvFrame.src = src;
    if (typeof qv.showModal === 'function') qv.showModal(); else qv.setAttribute('open', '');
    doc.classList.add('lock');
    fitQV();
    requestAnimationFrame(() => requestAnimationFrame(() => qv.classList.add('is-open')));
  }
  function closeQV() {
    if (!qv.open) return;
    qv.classList.remove('is-open');
    const finish = () => {
      if (typeof qv.close === 'function') qv.close(); else qv.removeAttribute('open');
      qvFrame.src = 'about:blank';
      doc.classList.remove('lock');
      if (qvTrigger) qvTrigger.focus();
    };
    if (reduce) finish(); else qvTimer = setTimeout(finish, 360);
  }
  $$('[data-qv]').forEach(b => b.addEventListener('click', () => openQV(b)));
  qvFrame.addEventListener('load', () => { if (qvFrame.getAttribute('src') !== 'about:blank') qv.classList.add('is-loaded'); });
  qv.addEventListener('cancel', e => { e.preventDefault(); closeQV(); });
  qv.addEventListener('click', e => { if (e.target === qv || e.target.classList.contains('qv-inner')) closeQV(); });
  $('.qv-close').addEventListener('click', closeQV);
  addEventListener('resize', () => { if (qv.open) fitQV(); });

  /* ---------- Bento: декоративный QR-узор ---------- */
  const qr = $('#qrArt');
  if (qr) {
    let seed = 20261216;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const finder = (x, y) => 'M' + x + ' ' + y + 'h7v7h-7zM' + (x + 1) + ' ' + (y + 1) + 'v5h5v-5zM' + (x + 2) + ' ' + (y + 2) + 'h3v3h-3z';
    const inFinder = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    let d = finder(0, 0) + finder(14, 0) + finder(0, 14);
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
      if (!inFinder(x, y) && rnd() > .52) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    }
    qr.innerHTML = '<path fill-rule="evenodd" d="' + d + '"/>';
  }

  /* ---------- Spotlight и «магнитные» кнопки (только мышь) ---------- */
  if (finePointer && !reduce) {
    $$('.spot').forEach(el => el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
    }));
    $$('.magnetic').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * .18, y = (e.clientY - r.top - r.height / 2) * .28;
        el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- Симулятор «Попробуйте как клиент» ---------- */
  const SIM = {
    clinic:   { biz: 'Дентария', who: 'стоматологии', svc: [['Консультация и план лечения', 3000, false], ['Профессиональная гигиена', 15000, true], ['Лечение кариеса', 15000, true]], times: ['10:00', '12:00', '15:00', '17:00', '19:00'] },
    salon:    { biz: 'Локон', who: 'салона красоты', svc: [['Женская стрижка', 6000, false], ['Мужская стрижка', 4000, false], ['Укладка', 5000, false]], times: ['11:30', '13:00', '14:30', '16:00', '17:30'] },
    barber:   { biz: 'Бритва', who: 'барбершопа', svc: [['Мужская стрижка', 5000, false], ['Стрижка машинкой', 3000, false], ['Детская стрижка', 3500, false]], times: ['11:00', '12:30', '15:30', '17:00', '18:30'] },
    grooming: { biz: 'Лапа', who: 'груминг-студии', svc: [['Полный груминг', 9000, true], ['Экспресс-линька', 7000, true], ['Гигиена', 3500, false]], times: ['10:00', '12:00', '14:00', '16:00', '18:00'] },
    coffee:   { biz: 'Зерно', who: 'кофейни', order: true, svc: [['Капучино', 1400, false], ['Флэт уайт', 1500, false], ['Раф классический', 1700, false]], times: ['8:00', '8:30', '9:00', '12:30', '13:00'] },
  };
  const sim = $('#sim');
  if (sim) {
    const svcBox = $('#simSvc'), timeBox = $('#simTime'), svcLabel = $('#simSvcLabel');
    const simText = $('#simText'), simClock = $('#simClock'), simBody = $('#simBody'), simBubble = $('#simBubble'), simCta = $('#simCta');
    const money = (p, from) => (from ? 'от ' : '') + p.toLocaleString('ru-RU') + ' ₸';
    const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
    const val = name => { const el = sim.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : null; };
    const clock = () => { const d = new Date(); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
    let typingTimer = 0;

    const renderOptions = () => {
      const n = SIM[val('niche')];
      svcLabel.textContent = n.order ? 'Заказ с собой' : 'Услуга';
      svcBox.innerHTML = n.svc.map((s, i) =>
        '<label class="chip"><input type="radio" name="svc" value="' + i + '"' + (i === 0 ? ' checked' : '') + '><span>' + s[0] + '<small>' + money(s[1], s[2]) + '</small></span></label>'
      ).join('');
      timeBox.innerHTML = n.times.map((t, i) =>
        '<label class="chip"><input type="radio" name="time" value="' + t + '"' + (i === 2 ? ' checked' : '') + '><span>' + t + '</span></label>'
      ).join('');
    };
    const message = () => {
      const n = SIM[val('niche')], s = n.svc[+val('svc')], day = val('day'), time = val('time');
      const item = lower(s[0]) + ' (' + money(s[1], s[2]) + ')';
      return n.order
        ? 'Здравствуйте! Пишу с сайта «' + n.biz + '». Хочу заказать с собой: ' + item + '. Заберу ' + day + ' в ' + time + '.'
        : 'Здравствуйте! Пишу с сайта «' + n.biz + '». Хочу записаться: ' + item + ', ' + day + ' в ' + time + '.';
    };
    const update = animate => {
      const text = message();
      setWa(simCta, 'Здравствуйте, Константин! Пишу с вашего сайта. Хочу такой же сайт с записью в WhatsApp для ' + SIM[val('niche')].who + '.');
      clearTimeout(typingTimer);
      if (!animate || reduce) { simText.textContent = text; simClock.textContent = clock(); simBody.classList.remove('is-typing'); return; }
      simBody.classList.add('is-typing');
      typingTimer = setTimeout(() => {
        simText.textContent = text;
        simClock.textContent = clock();
        simBody.classList.remove('is-typing');
        simBubble.animate([{ opacity: 0, transform: 'translateY(.6em) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: EASE });
      }, 460);
    };
    sim.addEventListener('change', e => {
      if (e.target.name === 'niche') renderOptions();
      update(true);
    });
    renderOptions();
    update(false);
  }

  /* ---------- FAQ: плавное раскрытие (FLIP соседей, без анимации высоты) ---------- */
  const faqItems = $$('.faq-item');
  const faqFollowers = () => [$('#contact'), $('.foot')];
  faqItems.forEach((d, idx) => {
    const sum = $('summary', d), body = $('.faq-a', d);
    sum.addEventListener('click', e => {
      if (reduce || !body.animate) return;
      e.preventDefault();
      const after = faqItems.slice(idx + 1).concat(faqFollowers());
      const flip = before => after.forEach(x => {
        const dy = before.get(x) - x.getBoundingClientRect().top;
        if (Math.abs(dy) > .5) x.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 560, easing: EASE });
      });
      const snap = () => new Map(after.map(x => [x, x.getBoundingClientRect().top]));
      if (!d.open) {
        const before = snap();
        d.open = true;
        flip(before);
        body.animate([
          { opacity: 0, transform: 'translateY(-10px)', clipPath: 'inset(0 0 100% 0)' },
          { opacity: 1, transform: 'none', clipPath: 'inset(0 0 0 0)' }
        ], { duration: 560, easing: EASE });
      } else {
        body.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' })
          .finished.then(a => {
            const before = snap();
            d.open = false;
            body.getAnimations().forEach(x => x.cancel());
            flip(before);
          }).catch(() => {});
      }
    });
  });

  /* ---------- Финальный CTA: мягкое проявление заголовка ---------- */
  const finalSec = $('#contact'), finalTitle = $('.final-title');
  if (!reduce) addFx({
    k: .12,
    measure() { this.top = docTop(finalSec); },
    target(y, h) { return clamp((y + h - this.top) / (h * .62)); },
    apply(v) {
      finalTitle.style.transform = 'scale(' + (.9 + v * .1).toFixed(4) + ')';
      finalTitle.style.opacity = String(.2 + v * .8);
    }
  });

  remeasure();
})();
