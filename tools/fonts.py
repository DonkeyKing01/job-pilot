# JobPilot 原型的字体脚本：按现在的文案，重新裁剪两套中文字体。
#
#   pip install fonttools brotli        第一次用之前装一次
#   python tools/fonts.py
#
# 什么时候要跑：准备发布之前。平时改文案、本地看效果，不用跑。
#
# prototype/assets/fonts/ 里，每套中文字体有两个文件：
#   NotoSansSC.woff2、SmileySans.woff2
#       裁出来的小字体，只包含 prototype/js/ 和 assets/app.css 里出现过的字，外加常用的标点。页面先加载它们。
#   full/NotoSansSC-VF.woff2、full/SmileySans-Oblique.ttf.woff2
#       完整字体，也是裁剪的来源。页面上出现了小字体里没有的字，浏览器才会去加载。
# 所以新写的文案、输入框里打的字，不重新裁剪也会用对的字体显示，只是要多加载一个大文件
# （Noto Sans SC 约 7.8 MB，得意黑约 1.2 MB）。发布前跑一次这个脚本，把新写的字收进小字体，
# 线上的页面就不用为它们加载大文件。
#
# 会更新下面这些文件，要一起提交。字没有变化时什么都不改。
#   prototype/assets/fonts/NotoSansSC.woff2、SmileySans.woff2
#   prototype/assets/fonts.css      字体声明：每个字体文件的版本号，以及完整字体负责哪些字
#   prototype/index.html            最后会跑一次 tools/build.py
# 合并分支时这些文件冲突了，不用手动解：先把 js 和 app.css 里的冲突解完，再跑一次这个脚本，然后 git add。
#
# 字体的来源和许可见 prototype/assets/licenses/NOTICE.txt。仓库里的小字体是用 fonttools 4.62.1 裁的。
import glob, hashlib, os, re, runpy, sys, unicodedata, warnings

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(errors="replace")
warnings.filterwarnings("ignore", category=DeprecationWarning)

try:
    from fontTools import subset
    from fontTools.ttLib import TTFont, newTable, woff2
    ready = woff2.haveBrotli
except ImportError:
    ready = False
if not ready:
    sys.exit("这个脚本需要 fonttools 和 brotli。先安装：pip install fonttools brotli")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(HERE), "prototype")
FONTS = os.path.join(ROOT, "assets", "fonts")
SHEET = os.path.join(ROOT, "assets", "fonts.css")

ASCII = "".join(chr(c) for c in range(0x20, 0x7F))
# 不管文案里有没有出现，都放进小字体的标点和符号
COMMON = "，。、；：？！「」（）《》·…"
MORE = "“”‘’〈〉『』【】—–～％→←↑↓×÷±≈≤≥°′″§¶№✓•"

# 裁剪过的字体算修改版，按 SIL Open Font License 的要求：要带上版权和许可声明，并且不能沿用原字体保留的名字。
# 得意黑保留了 Smiley 和「得意黑」，所以它的小字体改名叫 JobPilot Display；Noto Sans SC 只保留了 Source，名字不用改。
OFL = ("This Font Software is licensed under the SIL Open Font License, Version 1.1. "
       "This license is available with a FAQ at: https://openfontlicense.org")
NOTO_NAMES = {
    0: "Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'",
    7: "Source is a trademark of Adobe in the United States and/or other countries.",
    10: "Glyph subset of Noto Sans SC made for the JobPilot prototype.",
    13: OFL,
    14: "https://openfontlicense.org",
}
SMILEY_NAMES = {
    0: "Copyright (c) 2022--2024, atelierAnchor <https://atelier-anchor.com>, with Reserved Font Name <Smiley> and <得意黑>.",
    1: "JobPilot Display",
    3: "JobPilotDisplay-Regular;subset of Smiley Sans Oblique 2.0.1",
    4: "JobPilot Display",
    6: "JobPilotDisplay-Regular",
    10: "Glyph subset of Smiley Sans Oblique 2.0.1 (https://github.com/atelier-anchor/smiley-sans) made for the JobPilot prototype. "
        "Renamed because Modified Versions may not use the Reserved Font Names.",
    13: OFL,
    14: "https://openfontlicense.org",
}

# family 是样式里用的名字，完整字体的名字是它后面加 " Full"（见 assets/app.css 开头的 --ui、--dsp、--mono）。
# layout 是要不要保留字体里的排版特性。得意黑不保留：保留的话它自带的字距调整会生效，标点和英文的间距会变，
# 而页面是按不调字距的效果排的。
# smooth 是要不要在字体里写明「所有字号都做平滑」（gasp 表）。Noto Sans SC 的小字体最初是从 Windows 自带的那份裁的，
# 那一份带这一项，官方发布的不带。这里给小字体补上，Windows 上的显示才和之前一样。
FAMILIES = [
    dict(family="JP Sans", full="full/NotoSansSC-VF.woff2", out="NotoSansSC.woff2", weight="100 900",
         always=COMMON + MORE, layout=True, smooth=True, names=NOTO_NAMES, missing="Noto Sans SC 里没有这些字，会用系统字体显示"),
    dict(family="JP Smiley", full="full/SmileySans-Oblique.ttf.woff2", out="SmileySans.woff2", weight="400",
         always=COMMON, layout=False, smooth=False, names=SMILEY_NAMES, missing="得意黑里没有这些字，会用 Noto Sans SC 显示"),
]
# 汉字所在的两个大区
IDEOGRAPHS = [(0x3400, 0x4DBF), (0x4E00, 0x9FFF)]


def read(p):
    return open(p, encoding="utf-8").read()


def wanted():
    """prototype/js/ 和 app.css（注释除外）里出现过的字。"""
    text = "\n".join(read(f) for f in sorted(glob.glob(os.path.join(ROOT, "js", "*.js"))))
    text += re.sub(r"/\*.*?\*/", "", read(os.path.join(ROOT, "assets", "app.css")), flags=re.S)
    return {c for c in text if c >= " " and c != "\x7f"} | set(ASCII)


def cut(src, chars, layout, smooth):
    """从完整字体里裁出只含 chars 的字体。返回裁好的字体，和完整字体里所有字的编码。"""
    font = TTFont(src, recalcTimestamp=False)
    have = set(font.getBestCmap())
    o = subset.Options()
    o.layout_features = ["*"] if layout else []
    o.notdef_outline = True
    o.hinting = False
    o.name_IDs = [1, 2, 3, 4, 6]
    o.drop_tables += ["DSIG", "meta"]
    if not layout:
        o.drop_tables += ["GSUB", "GPOS", "GDEF", "vhea", "vmtx"]
    s = subset.Subsetter(o)
    s.populate(unicodes=sorted(ord(c) for c in chars if ord(c) in have))
    s.subset(font)
    if smooth:
        gasp = newTable("gasp")
        gasp.version = 1
        gasp.gaspRange = {0xFFFF: 0x000A}
        font["gasp"] = gasp
    return font, have


def stamp(font, names):
    table = font["name"]
    table.names = [r for r in table.names if r.nameID not in names]
    for nid, text in names.items():
        table.setName(text, nid, 3, 1, 0x409)


def sig(font):
    """两个字体文件算不算同一个字体，看这几样：字形顺序和轮廓、字和字形的对应、字宽、有哪些表、名字信息。"""
    glyf, h = font["glyf"], hashlib.md5()
    for g in font.getGlyphOrder():
        x = glyf[g]
        if x.isComposite():
            h.update(repr([(c.glyphName, getattr(c, "x", None), getattr(c, "y", None), c.flags) for c in x.components]).encode())
        elif x.numberOfContours > 0:
            h.update(repr((list(x.coordinates), bytes(x.flags), list(x.endPtsOfContours))).encode())
        h.update(b"|")
    names = sorted((r.nameID, r.platformID, r.platEncID, r.langID, r.toUnicode()) for r in font["name"].names)
    return font.getGlyphOrder(), h.hexdigest(), dict(font.getBestCmap()), dict(font["hmtx"].metrics), sorted(font.keys()), names


def save(font, path):
    """存成 woff2。和已有的文件是同一个字体（见 sig）时不动它：
    不同电脑上存出来的文件不一定每个字节都一样，不做这个判断的话，字没变也会被 git 当成改动。
    返回：现在文件里的字、原来文件里的字、有没有改写文件。"""
    os.makedirs(os.path.join(HERE, ".tmp"), exist_ok=True)
    tmp = os.path.join(HERE, ".tmp", os.path.basename(path))
    font.flavor = "woff2"
    font.save(tmp)
    new = TTFont(tmp)
    old = TTFont(path) if os.path.exists(path) else None
    after = set(new.getBestCmap())
    before = set(old.getBestCmap()) if old else set()
    same = old is not None and sig(new) == sig(old)
    new.close()
    if old:
        old.close()
    if same:
        os.remove(tmp)
    else:
        os.replace(tmp, path)
    return after, before, not same


def ranges(codes):
    out = []
    for c in sorted(codes):
        if out and c == out[-1][1] + 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return ",".join("U+%X" % a if a == b else "U+%X-%X" % (a, b) for a, b in out)


def rest(full, small):
    """完整字体负责哪些字：它有、小字体没有的。写进 unicode-range 之后，页面上只有出现了这些字才会加载完整字体。
    只算基本平面里 ASCII 以外的字，空格和看不见的控制字符不算。
    汉字的两个大区，字体覆盖了三成以上的就按整个区算，不逐字列出，否则声明会非常长。"""
    keep = {c for c in full if 0xA0 <= c <= 0xFFFF and unicodedata.category(chr(c)) not in ("Zs", "Zl", "Zp", "Cc", "Cf")}
    for lo, hi in IDEOGRAPHS:
        block = set(range(lo, hi + 1))
        if len(keep & block) * 10 >= len(block) * 3:
            keep |= block
    return ranges(keep - small)


def face(family, file, weight, rng=""):
    path = os.path.join(FONTS, *file.split("/"))
    v = hashlib.md5(open(path, "rb").read()).hexdigest()[:8]
    return '@font-face{font-family:"%s";src:url("fonts/%s?v=%s") format("woff2");font-weight:%s;font-display:swap%s}' % (
        family, file, v, weight, ";unicode-range:" + rng if rng else "")


def show(codes):
    text = "".join(chr(c) for c in sorted(codes))
    return text if len(text) <= 60 else text[:60] + " 等"


print("正在裁剪字体，大约要一分钟。")
chars = wanted()
faces = []
for f in FAMILIES:
    src = os.path.join(FONTS, *f["full"].split("/"))
    if not os.path.exists(src):
        sys.exit("找不到完整字体：prototype/assets/fonts/" + f["full"])
    font, full = cut(src, chars | set(f["always"]), f["layout"], f["smooth"])
    stamp(font, f["names"])
    out = os.path.join(FONTS, f["out"])
    after, before, changed = save(font, out)
    line = "%s：%.0f KB，%d 个字，" % (f["out"], os.path.getsize(out) / 1024, len(after))
    if not changed:
        line += "没有变化"
    else:
        line += "已更新"
        if before and after - before:
            line += "，新增 %d 个字 %s" % (len(after - before), show(after - before))
        if before - after:
            line += "，去掉 %d 个字 %s" % (len(before - after), show(before - after))
    print(line)
    missing = {ord(c) for c in chars if ord(c) not in full and c.strip()}
    if missing:
        print("  %s：%s" % (f["missing"], show(missing)))
    faces.append(face(f["family"], f["out"], f["weight"]))
    faces.append(face(f["family"] + " Full", f["full"], f["weight"], rest(full, after)))
faces.append(face("JP Geist Mono", "GeistMono.woff2", "100 900", "U+0020-007E"))

sheet = """/* 字体声明，由 tools/fonts.py 生成，不要手动修改。
   fonts/ 下是按页面上用到的字裁出来的小字体，页面先加载它们。
   fonts/full/ 下是完整字体，unicode-range 里是「完整字体有、小字体没有」的字，页面上出现了这些字才会加载。 */
""" + "\n".join(faces) + "\n"
if not os.path.exists(SHEET) or read(SHEET) != sheet:
    open(SHEET, "w", encoding="utf-8", newline="\n").write(sheet)
    print("fonts.css：已更新")
else:
    print("fonts.css：没有变化")

# index.html 里记着 fonts.css 的版本号，跟着更新一次
runpy.run_path(os.path.join(HERE, "build.py"), run_name="__main__")
