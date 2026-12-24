/* Сценарии главной страницы (вынесены из HTML: CSP без 'unsafe-inline'). */
/* Блок 1 — отдельно, чтобы ошибка в одном не останавливала остальные. */
try {
(function () {
  'use strict';
  var en = document.documentElement.lang === 'en', t = function (ru, eng) { return en ? eng : ru; };
  var ENDPOINT = '/api/lead';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  // Быстрая проверка на первом экране: переносит адрес сайта в форму заявки.
  var quick = document.getElementById('quick');
  if (quick) quick.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = (document.getElementById('q-dom').value || '').trim();
    window.dispatchEvent(new Event('namedin:flow'));
    var target = document.getElementById('f-dom');
    if (v && target) target.value = v;
    document.getElementById('request').scrollIntoView({behavior: reduce ? 'auto' : 'smooth'});
    setTimeout(function () { (v ? document.getElementById('f-to') : target).focus({preventScroll: true}); }, 500);
  });

  // Меню на телефоне и планшете.
  var burger = document.getElementById('burger'), menu = document.getElementById('menu');
  function toggle(open) {
    menu.hidden = !open; burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? t('Закрыть меню', 'Close menu') : t('Открыть меню', 'Open menu'));
  }
  if (burger && menu) {
    burger.addEventListener('click', function () { toggle(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !e.target.closest('.top')) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { toggle(false); burger.focus(); } });
  }

  // Тариф, который человек выбрал в ценах, приходит в форму и уходит вместе с заявкой.
  var plan = '', picked = document.getElementById('f-plan');
  function choose(name) { plan = name; picked.hidden = !name; picked.querySelector('b').textContent = name ? t('«' + name + '»', '“' + name + '”') : ''; }
  document.querySelectorAll('[data-plan]').forEach(function (a) { a.addEventListener('click', function () { choose(a.getAttribute('data-plan')); }); });
  if (picked) picked.querySelector('button').addEventListener('click', function () { choose(''); });

  var form = document.getElementById('req');
  if (!form) return;
  var err = document.getElementById('f-err');
  var btn = document.getElementById('f-btn');
  var sent = document.getElementById('f-sent');

  // Проверка «Подтвердите, что вы не робот» (Cloudflare Turnstile). Грузится, когда
  // человек подходит к форме. Если не загрузилась, форма всё равно отправляется.
  var box = document.getElementById('f-check'), widget = null, token = '', asked = false;
  function guard() {
    if (asked || !box) return;
    asked = true;
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = function () {
      box.hidden = false;
      widget = window.turnstile.render(box, {
        sitekey: box.getAttribute('data-key'), language: en ? 'en' : 'ru', theme: 'light', size: 'flexible',
        callback: function (v) { token = v; if (err.dataset.why === 'check') { err.textContent = ''; err.dataset.why = ''; } },
        'expired-callback': function () { token = ''; },
        'error-callback': function () { token = ''; widget = null; box.hidden = true; return true; }
      });
    };
    document.head.appendChild(s);
  }
  function again() { token = ''; if (widget !== null) window.turnstile.reset(widget); }
  form.addEventListener('focusin', guard);
  if (hasIO) {
    var near = new IntersectionObserver(function (es) {
      if (es.some(function (x) { return x.isIntersecting; })) { near.disconnect(); guard(); }
    }, {rootMargin: '600px 0px'});
    near.observe(form);
  } else guard();

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    err.textContent = ''; err.dataset.why = '';

    var data = {
      name: form.name.value.trim(),
      dom: form.dom.value.trim(),
      // Пометка EN: заявка с английской версии, отвечать по-английски.
      cat: ((en ? '[EN] ' : '') + (plan ? '[Тариф: ' + plan + '] ' : '') + form.cat.value.trim()).slice(0, 160),
      to: form.to.value.trim(),
      comp: form.comp.value.trim(),
      site: form.site.value.trim()
    };

    // Обязательны только сайт и контакт: чем короче первый шаг, тем больше
    // людей его проходят. Имя и категорию спрашиваем уже в переписке.
    var bad = !/^[^\s@]+\.[^\s@.]{2,}/.test(data.dom) ? [form.dom, t('Укажите адрес сайта, например: ваш-сайт.ru', 'Enter your website address, for example: your-site.com')]
      : !(/\S+@\S+\.\S+/.test(data.to) || /^@\w{4,}/.test(data.to) || data.to.replace(/\D/g, '').length >= 7) ? [form.to, t('Укажите телефон или почту, чтобы мы могли прислать отчёт.', 'Enter a phone number or email so we can send the report.')] : null;
    [form.dom, form.to].forEach(function (f) { f.removeAttribute('aria-invalid'); });
    if (bad) {
      err.textContent = bad[1]; bad[0].setAttribute('aria-invalid', 'true'); bad[0].focus();
      return;
    }
    if (!document.getElementById('f-ok').checked) {
      err.textContent = t('Нужно согласие на обработку контактов.', 'Please agree to the use of your contact details.');
      return;
    }

    if (widget !== null && !token) {
      err.dataset.why = 'check';
      err.textContent = t('Подтвердите, что вы не робот: отметьте поле над кнопкой.', 'Please confirm you are human using the check above the button.');
      return;
    }
    data.token = token;

    btn.disabled = true;
    var was = btn.textContent;
    btn.textContent = t('Отправляем…', 'Sending…');
    try {
      var r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
      });
      if (!r.ok) { var why = new Error('bad status ' + r.status); why.code = r.status; throw why; }
      form.querySelectorAll('.field, .agree, #f-btn').forEach(function (n) { n.hidden = true; });
      sent.hidden = false;
    } catch (ex) {
      btn.disabled = false;
      btn.textContent = was;
      again();
      err.textContent = ex.code === 403 ? t('Проверка «не робот» не прошла. Отметьте поле ещё раз и отправьте.', 'The human check did not pass. Please complete it again and resend.')
        : ex.code === 429 ? t('С вашего адреса уже пришло несколько заявок. Попробуйте через час.', 'We already have several requests from you. Please try again in an hour.')
        : t('Не отправилось. Проверьте соединение и попробуйте ещё раз через минуту.', 'Not sent. Check your connection and try again in a minute.');
    }
  });
})();
} catch (e) { console.error(e); }

/* Блок 2 — отдельно, чтобы ошибка в одном не останавливала остальные. */
try {
(function () {
  // Демо приложения на первом экране: семь шагов по кругу; клик по шагу — переход, наведение — пауза.
  var pv = document.getElementById('pv'); if (!pv) return;
  var tabs = [].slice.call(pv.querySelectorAll('.ap-nav button')), scenes = [].slice.call(pv.querySelectorAll('.sc'));
  var step = pv.querySelector('.ap-step'), bar = pv.querySelector('.ap-bar i');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DUR = [5200, 4600, 5200, 4800, 4400, 5000, 5600];
  var i = 0, timer = null, visible = false, hover = false, user = false;
  function count(sc) {
    sc.querySelectorAll('.cnt').forEach(function (el) {
      var to = +el.getAttribute('data-to'), suf = el.getAttribute('data-suf') || '', from = parseInt(el.textContent, 10) || 0;
      if (reduce) { el.textContent = to + suf; return; }
      var t0 = null, d = 1100, delay = sc.getAttribute('data-i') === '6' ? 500 : 150;
      setTimeout(function () {
        (function f(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(from + (to - from) * e) + suf; if (k < 1) requestAnimationFrame(f); })(performance.now());
      }, delay);
    });
  }
  function reset(sc) {
    sc.querySelectorAll('.cnt').forEach(function (el) {
      var suf = el.getAttribute('data-suf') || '', start = sc.getAttribute('data-i') === '6' ? (el.getAttribute('data-to') === '38' ? '7' : '1') : '0';
      el.textContent = start + suf;
    });
  }
  function show(n) {
    i = (n + scenes.length) % scenes.length;
    tabs.forEach(function (t, j) { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; t.classList.toggle('done', j < i); });
    scenes.forEach(function (s, j) { if (j === i) { reset(s); s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); count(s); } else s.classList.remove('on'); });
    var nav = tabs[i].closest('.ap-nav'); if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({left: tabs[i].parentNode.offsetLeft - 8, behavior: reduce ? 'auto' : 'smooth'});
    step.textContent = (document.documentElement.lang === 'en' ? 'Step ' + (i + 1) + ' of ' : 'Шаг ' + (i + 1) + ' из ') + scenes.length + ' · ' + tabs[i].textContent;
    bar.style.setProperty('--dur', DUR[i] + 'ms'); bar.classList.remove('run'); void bar.offsetWidth;
    if (!reduce && !user) bar.classList.add('run');
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (reduce || user || !visible || hover) return;
    timer = setTimeout(function () { show(i + 1); }, DUR[i]);
  }
  tabs.forEach(function (t, j) {
    t.addEventListener('click', function () { user = true; show(j); setTimeout(function () { user = false; schedule(); }, 9000); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); user = true; show(i + d); tabs[i].focus(); }
    });
  });
  pv.addEventListener('mouseenter', function () { hover = true; pv.classList.add('paused'); clearTimeout(timer); });
  pv.addEventListener('mouseleave', function () { hover = false; pv.classList.remove('paused'); schedule(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; schedule(); }, {threshold: .3}).observe(pv);
  } else visible = true;
  show(reduce ? 2 : 0);
})();
} catch (e) { console.error(e); }

/* Блок 3 — отдельно, чтобы ошибка в одном не останавливала остальные. */
try {
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window)) return;
  if (!reduce) {
    var els = document.querySelectorAll('.band .head, .log, .st3-b, .faq, .trust-l > div, .band .split > .stack');
    document.documentElement.classList.add('js-rv');
    var o = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } });
    }, {rootMargin: '0px 0px -8% 0px'});
    els.forEach(function (el) {
      if (el.closest('.tabp')) return;
      var sib = el.parentNode ? [].indexOf.call(el.parentNode.children, el) : 0;
      el.classList.add('rv'); el.style.setProperty('--rd', Math.min(sib, 5) * 0.07 + 's'); o.observe(el);
    });
  }
  var links = {}; document.querySelectorAll('.navlinks a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  var cur = null;
  var no = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      if (cur) cur.classList.remove('here');
      cur = links[e.target.id] || null; if (cur) cur.classList.add('here');
    });
  }, {rootMargin: '-45% 0px -50% 0px'});
  document.querySelectorAll('section[id]').forEach(function (el) { no.observe(el); });
})();
} catch (e) { console.error(e); }

/* Блок 4 — отдельно, чтобы ошибка в одном не останавливала остальные. */
try {
(function () {
  // Линия через всю страницу. Трёхмерная версия — assets/scene.js; если она недоступна
  // (нет WebGL, экономия трафика, отключены анимации), та же линия рисуется плоской.
  var main = document.querySelector('main'), NS = 'http://www.w3.org/2000/svg', svg = null, timer;
  function draw() {
    var w = document.documentElement.clientWidth, h = main.offsetHeight, top = main.getBoundingClientRect().top, small = w < 860;
    var wave = [], rest = [];
    [].slice.call(main.querySelectorAll('.wp,[data-fan]')).forEach(function (e) {
      if (getComputedStyle(e).display === 'none') return;
      var r = e.getBoundingClientRect(), f = e.getAttribute('data-fan'), y = r.top - top, m = y + r.height / 2;
      if (e.closest('.hero')) wave.push([r.left, y]);
      else if (!f) rest.push([r.left, y]);
      else if (small && e.id !== 'pv') rest.push([w / 2, y - 60], [w / 2, r.bottom - top + 60]);
      else if (f === 'right') rest.push([r.right + 90, m], [r.left - 90, m]);
      else rest.push([r.left - 90, m], [r.right + 90, m]);
    });
    if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'flatline'); svg.setAttribute('aria-hidden', 'true'); main.prepend(svg); }
    svg.setAttribute('width', w); svg.setAttribute('height', h); svg.textContent = '';
    [wave, rest].forEach(function (p) { ribbon(p, small ? 12 : 18, small ? 4.4 : 6.6); });
  }
  function ribbon(p, N, gap) {
    if (p.length < 2) return;
    var pts = [], lanes = [], i, k, run = 0;
    for (i = 0; i < p.length - 1; i++) for (k = 0; k < 24; k++) {
      var u = k / 24, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      pts.push([0, 1].map(function (q) { return .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u); }));
    }
    for (i = 0; i < N; i++) lanes.push([]);
    pts.forEach(function (q, n) {
      var e = pts[Math.min(pts.length - 1, n + 1)], s = pts[Math.max(0, n - 1)], dx = e[0] - s[0], dy = e[1] - s[1], l = Math.hypot(dx, dy) || 1;
      run += l / 2; var tw = .74 + .26 * Math.cos(run / 330);
      for (i = 0; i < N; i++) { var o = (i - (N - 1) / 2) * gap * tw; lanes[i].push((q[0] - dy / l * o).toFixed(1) + ' ' + (q[1] + dx / l * o).toFixed(1)); }
    });
    lanes.forEach(function (ln, j) {
      var e = document.createElementNS(NS, 'path');
      e.setAttribute('d', 'M' + ln.join('L')); e.setAttribute('stroke-width', gap * .8);
      if (j % 7 === 2 || j % 7 === 3) e.setAttribute('class', 'v');
      svg.appendChild(e);
    });
  }
  function flat() {
    draw();
    if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(timer); timer = setTimeout(draw, 150); }).observe(main);
  }
  var net = navigator.connection || {}, probe = document.createElement('canvas');
  var able = !matchMedia('(prefers-reduced-motion: reduce)').matches && !net.saveData && !/2g/.test(net.effectiveType || '') && (navigator.deviceMemory || 8) > 2 && !!probe.getContext('webgl2');
  if (!able) { flat(); return; }
  function load() { import('/assets/scene.js?v=b01e61bb34').then(function (m) { return m.ready; }).catch(function (e) { console.warn('3D недоступно', e); flat(); }); }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();
} catch (e) { console.error(e); }
