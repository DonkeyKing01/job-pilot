# JobPilot 原型的构建脚本：生成 prototype/assets/icons.js 和 prototype/index.html。
#
#   python tools/build.py
#
# 什么时候要跑：
#   - 用了新的图标（比如 <${Ic} n="..." /> 里出现了新名字），不跑的话页面上会缺这个图标
#   - 新增或删除了 prototype/js/ 下的文件，不跑的话 index.html 不会加载它
#   - 准备发布之前。index.html 里每个文件后面的 ?v= 会跟着内容变，浏览器不会用到旧缓存
#     （发布前更建议跑 python tools/fonts.py：它先按现在的文案重新裁剪字体，最后会跑这个脚本）
# 只改已有文件的内容、本地双击 index.html 看效果，不用跑。
# 合并分支时 index.html 或 assets/icons.js 冲突了，不用手动解：先把 js 里的冲突解完，再跑一次这个脚本。
#
# 图标用 Phosphor 的 bold 版，名字以 -fill 结尾的取 fill 版。用到哪些图标，从 js 里这几种写法收集：
#   n="check"    ic="check"    ic: 'check'    n=${ok ? 'check' : 'x'}    /* icons: check x */
# 最后一种是给「名字要运行时才拼出来」的情况用的，把可能用到的名字列在注释里。
# 用到的图标 SVG 都放在 tools/icons/ 里，一起提交。这里没有的会从 jsDelivr 下载一次存进来。
#
# assets/fonts/ 里的字体和 assets/fonts.css 不由这个脚本生成，见 tools/fonts.py。
# 文案里新出现的字不用特别处理：小字体里没有的字，页面会自动用 assets/fonts/full/ 里的完整字体显示。
#
# 只用到 Python 3 标准库。
import glob, hashlib, os, re, sys, time, urllib.error, urllib.request

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(errors="replace")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(HERE), "prototype")
JS = os.path.join(ROOT, "js")
CACHE = os.path.join(HERE, "icons")
PH = "https://cdn.jsdelivr.net/npm/@phosphor-icons/core@2.1.1/assets/"
UA = "Mozilla/5.0 Chrome/126.0"
# 先加载的基础文件，顺序固定。其余的页面文件排在后面：先 s-（求职者端），再 e-（企业端）
ORDER = ["core", "data", "logic", "actions", "iv", "seed", "ui", "assistant", "shell"]


def read(p):
    return open(p, encoding="utf-8").read()


def fetch_icon(name):
    """返回图标的 SVG 文本；Phosphor 里没有这个名字时返回 None。"""
    fill = name.endswith("-fill")
    base = name[:-5] if fill else name
    cache = os.path.join(CACHE, ("phf-" if fill else "phb-") + base + ".svg")
    if os.path.exists(cache):
        return read(cache)
    url = PH + ("fill/" + base + "-fill.svg" if fill else "bold/" + base + "-bold.svg")
    last = None
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            svg = urllib.request.urlopen(req, timeout=30).read().decode("utf-8")
            open(cache, "w", encoding="utf-8", newline="\n").write(svg)
            return svg
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            last = e
        except Exception as e:
            last = e
        time.sleep(0.6 * (i + 1))
    sys.exit("下载图标 %s 失败：%s\n检查网络后重新运行。" % (name, last))


files = sorted(glob.glob(os.path.join(JS, "*.js")))
src = {os.path.basename(f)[:-3]: read(f) for f in files}
allsrc = "\n".join(src.values())

# ── 图标 ─────────────────────────────────────────────────────────────────────
names = set()
names.update(re.findall(r'\bn="([a-z0-9-]+)"', allsrc))
names.update(re.findall(r'\bic="([a-z0-9-]+)"', allsrc))
names.update(re.findall(r"\bic: '([a-z0-9-]+)'", allsrc))
for m in re.finditer(r"\b(?:n|ic|icr)=\$\{([^}]*)\}", allsrc):
    names.update(re.findall(r"'([a-z][a-z0-9-]+)'", m.group(1)))
for m in re.finditer(r"/\* icons: ([a-z0-9 \-]+)\*/", allsrc):
    names.update(m.group(1).split())
# 上面的写法也会匹配到一些不是图标的名字（别的组件也有叫 n 的属性）。
# 查过不是图标的记在 _not-icons.txt 里，下次不再去下载。
os.makedirs(CACHE, exist_ok=True)
miss_file = os.path.join(CACHE, "_not-icons.txt")
known = set(read(miss_file).split()) if os.path.exists(miss_file) else set()
symbols, ok, missing = [], [], []
for n in sorted(names):
    svg = None if n in known else fetch_icon(n)
    if svg is None:
        missing.append(n)
        continue
    vb = re.search(r'viewBox="([^"]+)"', svg).group(1)
    inner = re.sub(r"^.*?<svg[^>]*>", "", svg, flags=re.S)
    inner = re.sub(r"</svg>\s*$", "", inner, flags=re.S)
    inner = re.sub(r">\s+<", "><", inner).strip()
    symbols.append('<symbol id="i-%s" viewBox="%s">%s</symbol>' % (n, vb, inner))
    ok.append(n)
sprite = ('<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">'
          + "".join(symbols) + "</svg>")
os.makedirs(os.path.join(ROOT, "assets"), exist_ok=True)
icons_js = "window.JP_ICONS=" + "{" + ",".join('"%s":1' % n for n in ok) + "};\nwindow.JP_SPRITE='" + sprite.replace("\\", "\\\\").replace("'", "\\'") + "';\n"
open(os.path.join(ROOT, "assets", "icons.js"), "w", encoding="utf-8", newline="\n").write(icons_js)
open(miss_file, "w", encoding="utf-8", newline="\n").write(" ".join(sorted(set(missing) | known)))
print("图标：%d 个，%.1f KB" % (len(ok), len(icons_js) / 1024))
new_missing = sorted(set(missing) - known)
if new_missing:
    print("这几个名字在 Phosphor 里找不到，已记为「不是图标」：" + "、".join(new_missing))
    print("如果其中有图标名，说明拼错了：改对之后，把它从 tools/icons/_not-icons.txt 里删掉再运行。")

# ── index.html ───────────────────────────────────────────────────────────────
pages = sorted(k for k in src if k not in ORDER)
order = ORDER + [p for p in pages if p.startswith("s-")] + [p for p in pages if p.startswith("e-")] + [p for p in pages if not p.startswith(("s-", "e-"))]
css = read(os.path.join(ROOT, "assets", "app.css"))
seeker_css = read(os.path.join(ROOT, "assets", "seeker.css"))
h = lambda t: hashlib.md5(t.encode("utf-8")).hexdigest()[:8]
work_styles = ["workbench", "work-editor", "work-goals", "work-sidebar", "work-settings", "pilo-settings", "employer", "hire-apps", "hire"]
work_links = "\n".join('<link rel="stylesheet" href="assets/%s.css?v=%s">' %
                       (k, h(read(os.path.join(ROOT, "assets", k + ".css")))) for k in work_styles)
fonts_css = os.path.join(ROOT, "assets", "fonts.css")
if not os.path.exists(fonts_css):
    sys.exit("缺少 prototype/assets/fonts.css。从仓库里恢复这个文件，或者运行 python tools/fonts.py 重新生成。")
fonts = read(fonts_css)
tags = "\n".join('<script src="js/%s.js?v=%s"></script>' % (k, h(src[k])) for k in order)
html = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1280">
<meta name="robots" content="noindex">
<title>JobPilot</title>
<link rel="icon" href="data:image/svg+xml,%%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%%3E%%3Crect x='5' y='5' width='54' height='54' rx='16' fill='%%23FFE14D' stroke='%%2316201B' stroke-width='5'/%%3E%%3Cpath d='M46 18 18 28l11 5 5 11z' fill='none' stroke='%%2316201B' stroke-width='5' stroke-linejoin='round'/%%3E%%3C/svg%%3E">
<link rel="stylesheet" href="assets/fonts.css?v=%s">
<link rel="stylesheet" href="assets/app.css?v=%s">
<link rel="stylesheet" href="assets/seeker.css?v=%s">
%s
</head>
<body>
<div id="app"></div>
<script src="assets/vendor/htm-preact.js"></script>
<script src="assets/icons.js?v=%s"></script>
%s
<script>JP.start();</script>
</body>
</html>
""" % (h(fonts), h(css), h(seeker_css), work_links, h(icons_js), tags)
open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8", newline="\n").write(html)
print("index.html：%d 个脚本，js %.0f KB，css %.0f KB" % (len(order), sum(len(v.encode("utf-8")) for v in src.values()) / 1024, len((css + seeker_css).encode("utf-8")) / 1024))
