/* Сценарии главной страницы (вынесены из HTML: CSP без 'unsafe-inline'). */
/* Блок 1 — отдельно, чтобы ошибка в одном не останавливала остальные. */
try {
(function () {
  'use strict';
  var ENDPOINT = 'https://namedin-leads.marywjgkmpjennings.workers.dev';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  // Быстрая проверка на первом экране: переносит адрес сайта в форму заявки.
  var quick = document.getElementById('quick');
  if (quick) quick.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = (document.getElementById('q-dom').value || '').trim();
    var target = document.getElementById('f-dom');
    if (v && target) target.value = v;
    document.getElementById('request').scrollIntoView({behavior: reduce ? 'auto' : 'smooth'});
    setTimeout(function () { (v ? document.getElementById('f-to') : target).focus({preventScroll: true}); }, 500);
  });

  var form = document.getElementById('req');
  if (!form) return;
  var err = document.getElementById('f-err');
  var btn = document.getElementById('f-btn');
  var sent = document.getElementById('f-sent');

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    err.textContent = '';

    var data = {
      name: form.name.value.trim(),
      dom: form.dom.value.trim(),
      cat: form.cat.value.trim(),
      to: form.to.value.trim(),
      comp: form.comp.value.trim(),
      site: form.site.value.trim()
    };

    // Обязательны только сайт и контакт: чем короче первый шаг, тем больше
    // людей его проходят. Имя и категорию спрашиваем уже в переписке.
    if (!data.dom || !data.to) {
      err.textContent = 'Нужны только сайт и способ связи — остальное необязательно.';
      return;
    }
    if (!document.getElementById('f-ok').checked) {
      err.textContent = 'Нужно согласие на обработку контактов.';
      return;
    }

    btn.disabled = true;
    var was = btn.textContent;
    btn.textContent = 'Отправляем…';
    try {
      var r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
      });
      if (!r.ok) throw new Error('bad status ' + r.status);
      form.querySelectorAll('.field, .agree, #f-btn').forEach(function (n) { n.hidden = true; });
      sent.hidden = false;
    } catch (ex) {
      btn.disabled = false;
      btn.textContent = was;
      err.textContent = 'Не отправилось. Проверьте соединение и попробуйте ещё раз через минуту.';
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
    step.textContent = 'Шаг ' + (i + 1) + ' из ' + scenes.length + ' · ' + tabs[i].textContent;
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
    var els = document.querySelectorAll('.band .head, .band .card, .band .steps > li, .band .split > *, .band .ctaline, .band details');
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
  // Подсветка карточки следует за курсором.
  if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) return;
  document.addEventListener('pointermove', function (e) {
    var c = e.target.closest && e.target.closest('.band .card'); if (!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, {passive: true});
})();
} catch (e) { console.error(e); }

/* Блок 5 — отдельно, чтобы ошибка в одном не останавливала остальные. */
try {
(function () {
  // Анимации первого экрана не тратят батарею, когда он прокручен.
  var h = document.querySelector('.hero');
  if (!h || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (es) { h.classList.toggle('off', !es[0].isIntersecting); }).observe(h);
  document.addEventListener('visibilitychange', function () { h.classList.toggle('off', document.hidden); });
})();
} catch (e) { console.error(e); }
