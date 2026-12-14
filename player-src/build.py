"""Builds the TV player scripts so they also run on very old TV browsers (Chrome 38 / LG webOS).

Edit player-src/player.js (and demo-stub.js), then run from the project folder:
    python3 player-src/build.py
It needs the TypeScript compiler (npx tsc, or set TSC=path/to/tsc).
The script turns the code into old JavaScript (ES5) and writes it into public/player.html
(and docs/index.html for the online demo), between the BUILD markers.
"""
import os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TSC = os.environ.get("TSC") or shutil.which("tsc") or "npx tsc"


def to_es5(code: str) -> str:
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, "in.js")
        open(src, "w", encoding="utf8").write(code)
        cmd = f'{TSC} --allowJs --target ES5 --lib es2015,dom,dom.iterable --downlevelIteration --ignoreDeprecations 6.0 --noCheck --removeComments false --outDir "{d}/out" "{src}"'
        r = subprocess.run(cmd, shell=True, capture_output=True, text=True, cwd=d)  # temp folder: no tsconfig.json there
        out = os.path.join(d, "out", "in.js")
        if not os.path.exists(out):
            sys.exit("tsc failed:\n" + r.stdout + r.stderr)
        return open(out, encoding="utf8").read()


def block(name: str, js: str) -> str:
    return f"<!-- BUILD:{name} -->\n<script>\n{js}\n</script>\n<!-- /BUILD:{name} -->"


def put(html: str, name: str, js: str, before: str) -> str:
    pat = re.compile(rf"<!-- BUILD:{name} -->.*?<!-- /BUILD:{name} -->", re.S)
    if pat.search(html):
        return pat.sub(lambda m: block(name, js), html)
    return html.replace(before, block(name, js) + "\n" + before, 1)


def main():
    poly = open(os.path.join(HERE, "polyfills.js"), encoding="utf8").read()
    player = to_es5(open(os.path.join(HERE, "player.js"), encoding="utf8").read())
    stub = to_es5(open(os.path.join(HERE, "demo-stub.js"), encoding="utf8").read())
    import datetime
    build_id = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M%S")
    targets = [("public/player.html", False), ("docs/index.html", True)]
    for rel, demo in targets:
        path = os.path.join(ROOT, rel)
        if not os.path.exists(path):
            continue
        html = open(path, encoding="utf8").read()
        # remove inline scripts from older builds (everything except the error reporter)
        if "BUILD:player" not in html:
            def drop(m):
                body = m.group(0)
                keep = "Player error" in body or ("__fitscreen" not in body and "demobar" not in body)
                return body if keep else ""
            html = re.sub(r"<script>.*?</script>\n?", drop, html, flags=re.S)
        html = put(html, "version", f'window.__fitscreenBuild = "{build_id}";', "</head>")
        html = put(html, "polyfills", poly, "</head>")
        if demo:
            html = put(html, "demo", stub, "</body>")
        html = put(html, "player", player, "</body>")
        open(path, "w", encoding="utf8").write(html)
        # the player compares this file with its own build id and reloads when it changed
        open(os.path.join(os.path.dirname(path), "version.txt"), "w").write(build_id + "\n")
        print("built", rel, build_id)


if __name__ == "__main__":
    main()
