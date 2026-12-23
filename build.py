from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def built_files():
    page = read("src/page.html")
    parts = {"style": "src/style.css", "symbols": "src/symbols.html", "app": "src/app.js"}
    for name, path in parts.items():
        page = page.replace("{{" + name + "}}", read(path))
    return {
        "index.html": page,
        "data.js": read("src/data.js"),
        "rank.browser.js": read("ranking/rank.browser.js"),
    }


def check_assets(files):
    used = set(re.findall(r"(?:fonts|img|audio)/[A-Za-z0-9._-]+", files["index.html"] + files["data.js"]))
    present = {str(path.relative_to(PUBLIC)) for folder in ("fonts", "img", "audio") for path in (PUBLIC / folder).iterdir()}
    sources = read("SOURCES.md")
    problems = {
        "missing": used - present,
        "not used": present - used,
        "not in SOURCES.md": {path for path in present if f"`{path}`" not in sources},
    }
    for label, paths in problems.items():
        if paths:
            raise SystemExit(f"{label}: {', '.join(sorted(paths))}")
    return len(used)


files = built_files()
count = check_assets(files)

if "--check" in sys.argv:
    old = [name for name, text in files.items() if (PUBLIC / name).read_text(encoding="utf-8") != text]
    if old:
        raise SystemExit("run python3 build.py, these files are old: " + ", ".join(old))
    print(f"public/ is up to date, {count} assets")
else:
    for name, text in files.items():
        (PUBLIC / name).write_text(text, encoding="utf-8")
    print(f"built public/index.html, {count} assets")
