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
    // Прокрутка до первого показа страницы обрывает измерение LCP, поэтому первый шаг не трогаем.
    var nav = tabs[i].closest('.ap-nav'), left = i ? tabs[i].parentNode.offsetLeft - 8 : 0;
    if (nav.scrollWidth > nav.clientWidth && Math.abs(nav.scrollLeft - left) > 1) nav.scrollTo({left: left, behavior: reduce ? 'auto' : 'smooth'});
    step.textContent = (document.documentElement.lang === 'en' ? 'Step ' + (i + 1) + ' of ' : 'Шаг ' + (i + 1) + ' из ') + scenes.length + ' · ' + tabs[i].textContent;
    bar.style.setProperty('--dur', DUR[i] + 'ms'); bar.classList.remove('run'); void bar.offsetWidth;
    if (!reduce && !user) bar.classList.add('run');
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (user || !visible || hover) return;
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
  show(0);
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
  // Линия через всю страницу. Трёхмерная версия — assets/scene.js. Если её нет (нет WebGL,
  // экономия трафика, телефон сбросил 3D), та же линия рисуется плоской и тоже живёт:
  // по проводам бегут огоньки, над ними плывёт лупа.
  var root = document.documentElement, main = document.querySelector('main'), NS = 'http://www.w3.org/2000/svg';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var box = null, svg, group, lens, copy, sparks = [], ropes = [], timer, raf = 0, prev = 0, clock = 0, at = -1, skip = false;
  function node(name, attrs, into) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); into.appendChild(e); return e; }
  function make() {
    box = document.createElement('div'); box.className = 'flat'; box.setAttribute('aria-hidden', 'true');
    svg = node('svg', {'class': 'flatline'}, box); group = node('g', {id: 'flat-line'}, svg);
    for (var i = 0; i < 9; i++) { var s = document.createElement('i'); s.className = 'spark'; box.appendChild(s); sparks.push({el: s, lane: (i * 5 + 2) % 12, n: -1, rope: 0, speed: 260 + (i * 67) % 150, wait: i * .35}); }
    // Лупа: облачко логотипа, внутри — те же провода крупнее.
    var shape = 'M34 6H106Q134 6 134 34V66Q134 94 106 94H56Q46 112 24 114Q34 104 32 94Q6 92 6 66V34Q6 6 34 6Z';
    lens = node('svg', {'class': 'flatlens', width: 140, height: 120, viewBox: '0 0 140 120'}, box);
    node('path', {d: shape}, node('clipPath', {id: 'flat-clip'}, lens));
    var inside = node('g', {'clip-path': 'url(#flat-clip)'}, lens);
    node('rect', {'class': 'lb', width: 140, height: 120}, inside);
    copy = node('use', {href: '#flat-line'}, inside);
    node('path', {'class': 'lr', d: shape}, lens); node('path', {'class': 'lh', d: 'M22 40Q22 20 42 19H78'}, lens);
    main.prepend(box);
  }
  function draw() {
    var w = root.clientWidth, h = main.offsetHeight, top = main.getBoundingClientRect().top, small = w < 860;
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
    if (!box) make();
    svg.setAttribute('width', w); svg.setAttribute('height', h); group.textContent = '';
    ropes = [wave, rest].map(function (p) { return ribbon(p, small ? 12 : 18, small ? 4.4 : 6.6); }).filter(Boolean);
    sparks.forEach(function (s) { s.n = -1; }); at = -1;
  }
  function ribbon(p, N, gap) {
    if (p.length < 2) return null;
    var pts = [], lanes = [], i, k, run = 0;
    for (i = 0; i < p.length - 1; i++) for (k = 0; k < 24; k++) {
      var u = k / 24, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      pts.push([0, 1].map(function (q) { return .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u); }));
    }
    for (i = 0; i < N; i++) lanes.push([]);
    pts.forEach(function (q, n) {
      var e = pts[Math.min(pts.length - 1, n + 1)], s = pts[Math.max(0, n - 1)], dx = e[0] - s[0], dy = e[1] - s[1], l = Math.hypot(dx, dy) || 1;
      run += l / 2; var tw = .74 + .26 * Math.cos(run / 330);
      for (i = 0; i < N; i++) { var o = (i - (N - 1) / 2) * gap * tw; lanes[i].push([+(q[0] - dy / l * o).toFixed(1), +(q[1] + dx / l * o).toFixed(1)]); }
    });
    lanes.forEach(function (ln, j) {
      var e = node('path', {d: 'M' + ln.map(function (q) { return q.join(' '); }).join('L'), 'stroke-width': gap * .8}, group);
      if (j % 7 === 2 || j % 7 === 3) e.setAttribute('class', 'v');
    });
    return {pts: pts, lanes: lanes, gap: gap};
  }
  function point(list, n) {
    var i = Math.max(0, Math.min(list.length - 2, Math.floor(n))), f = Math.min(1, Math.max(0, n - i)), a = list[i], b = list[i + 1];
    return {x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dx: b[0] - a[0], dy: b[1] - a[1]};
  }
  // Место на линии, где человек сейчас смотрит: сначала волна первого экрана, ниже — основная линия.
  function look(y) {
    var r = ropes.length > 1 && y > ropes[1].pts[0][1] ? 1 : 0, p = ropes[r].pts, best = 0, d = 1e9;
    for (var i = 0; i < p.length; i++) { var q = Math.abs(p[i][1] - y) + Math.abs(p[i][0] - root.clientWidth * .5) * .4; if (q < d) { d = q; best = i; } }
    return {r: r, n: best};
  }
  function frame(now) {
    raf = 0;
    if (document.hidden || root.classList.contains('live') || !ropes.length) { prev = 0; return; }
    raf = requestAnimationFrame(frame);
    skip = !skip; if (skip) return; // тридцати кадров в секунду достаточно
    var dt = Math.min((now - prev) / 1000 || .03, .1), top = main.getBoundingClientRect().top, H = innerHeight, slow = calm ? .5 : 1;
    prev = now; clock += dt;
    sparks.forEach(function (s) {
      if (s.wait > 0) { s.wait -= dt; return; }
      var rope = ropes[s.rope], ln = rope && rope.lanes[s.lane], q;
      if (s.n < 0 || !ln || s.n > ln.length - 2) q = null; else { q = point(ln, s.n); if (q.y + top > H + 160 || q.y + top < -160) q = null; }
      if (!q) {
        // Новый огонёк появляется там, где линия входит в экран.
        var r = look(H * .5 - top).r, list = ropes[r].lanes[s.lane], i = 0;
        while (i < list.length - 2 && list[i][1] + top < -120) i++;
        s.rope = r; s.n = i; s.wait = .2 + (s.lane % 4) * .3; s.el.style.opacity = 0; return;
      }
      s.n += s.speed * slow * dt / (Math.hypot(q.dx, q.dy) || 1);
      s.el.style.opacity = 1; s.el.style.height = rope.gap * .62 + 'px';
      s.el.style.transform = 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px) rotate(' + Math.atan2(q.dy, q.dx).toFixed(3) + 'rad) translate(-50%,-50%)';
    });
    var g = look(H * .5 - top);
    if (at < 0 || lens.r !== g.r) { at = g.n; lens.r = g.r; }
    at += (g.n - at) * (1 - Math.exp(-dt * 3));
    var c = point(ropes[g.r].pts, at + Math.sin(clock * .5 * slow) * 3), k = 1.4, x = c.x, y = c.y + Math.sin(clock * .9 * slow) * 7;
    // Линия ушла за край экрана или под блок — пустую лупу не показываем.
    lens.style.opacity = x > 40 && x < root.clientWidth - 40 ? 1 : 0;
    lens.style.transform = 'translate(' + (x - 70).toFixed(1) + 'px,' + (y - 52).toFixed(1) + 'px) rotate(' + (Math.sin(clock * .4 * slow) * 5).toFixed(2) + 'deg)';
    copy.setAttribute('transform', 'translate(' + (70 - x * k).toFixed(1) + ' ' + (52 - y * k).toFixed(1) + ') scale(' + k + ')');
  }
  function wake() { if (!raf && box) { prev = 0; raf = requestAnimationFrame(frame); } }
  function flat() {
    if (root.classList.contains('live')) return;
    var first = !box;
    draw(); wake();
    if (!first) return;
    document.addEventListener('visibilitychange', wake);
    if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(timer); timer = setTimeout(function () { if (!root.classList.contains('live')) { draw(); wake(); } }, 150); }).observe(main);
  }
  addEventListener('namedin:flat', flat);
  var net = navigator.connection || {}, able = false;
  try { able = !net.saveData && !!document.createElement('canvas').getContext('webgl2'); } catch (e) { able = false; }
  if (!able) { flat(); return; }
  function load() {
    // Связь медленная: пока объёмная линия едет, показываем плоскую.
    setTimeout(flat, 4000);
    import('/assets/scene.js?v=cbe5168e11').then(function (m) { return m.ready; }).catch(function (e) { console.warn('3D недоступно', e); flat(); });
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();
} catch (e) { console.error(e); }
