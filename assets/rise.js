/* Плавное появление разделов отчёта. */
(() => {
  const targets = document.querySelectorAll('.rise');
  if (!targets.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
  targets.forEach(el => io.observe(el));
  // safety net: a section taller than the viewport must never stay hidden
  setTimeout(() => targets.forEach(el => el.classList.add('in')), 1200);
})();
