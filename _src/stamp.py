"""Номер версии (?v=…) у стилей и скриптов.

Cloudflare разрешает браузеру хранить их четыре часа. Без номера телефон открывает новую
страницу со старым скриптом: нет меню и линий. Запускать перед каждой публикацией:
    python3 _src/stamp.py
"""
import hashlib
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent


def version(name):
    return hashlib.sha256((root / name).read_bytes()).hexdigest()[:10]


def stamp(path, names):
    text = new = path.read_text()
    for name in names:
        new = re.sub(rf"/{re.escape(name)}(\?v=\w+)?(?=['\"])", f"/{name}?v={version(name)}", new)
    if new != text:
        path.write_text(new)
        print(path.relative_to(root))


# Сначала home.js: он подключает сцену, и от этого меняется его собственный номер.
stamp(root / "assets/home.js", ["assets/scene.js"])
shared = sorted(f"assets/{p.name}" for p in (root / "assets").iterdir() if p.suffix in {".css", ".js"} and p.name != "scene.js")
for page in sorted(root.rglob("*.html")):
    if "_src" not in page.parts:
        stamp(page, [*shared, "logo.svg", "favicon.ico"])
