/* Общий сценарий всех страниц. Подключается файлом: CSP запрещает встроенные скрипты. */

/* Защита от встраивания во фрейм (clickjacking). GitHub Pages не даёт отправить
   X-Frame-Options или frame-ancestors, а в <meta> CSP frame-ancestors не действует,
   поэтому страница сама выходит из чужого фрейма, а если не может — прячется. */
(function () {
  if (window.top === window.self) return;
  try {
    window.top.location.replace(window.self.location.href);
  } catch (e) {
    document.documentElement.style.display = 'none';
  }
})();

(function(){var k='namedin-cookie-notice',b=document.getElementById('ck');try{if(localStorage.getItem(k))return;}catch(e){}b.style.display='flex';document.getElementById('ck-ok').onclick=function(){b.style.display='none';try{localStorage.setItem(k,'1');}catch(e){}};})();
