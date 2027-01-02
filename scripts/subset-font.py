"""Cut Noto Sans SC down to the characters this theme shows.

    pip install fonttools brotli
    python scripts/subset-font.py path/to/NotoSansSC[wght].ttf

Source: https://github.com/google/fonts/tree/main/ofl/notosanssc (OFL-1.1).
Run it again after adding Chinese text. tests/pulse-font.test.js says when.
"""
import io
import pathlib
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "src/pulse/fonts"
# Words people use to name nodes, carriers and groups, so a name does not mix
# two typefaces. Anything else falls back to the system font.
NAMES = (
    "北京上海广州深圳杭州南京成都重庆武汉西安天津苏州青岛宁波厦门郑州长沙沈阳香港台湾澳门台北"
    "东京大阪首尔新加坡曼谷吉隆坡雅加达胡志明河内马尼拉孟买迪拜洛杉矶圣何塞西雅图纽约达拉斯芝加哥"
    "迈阿密凤凰城弗里蒙特硅谷多伦多温哥华伦敦法兰克福巴黎阿姆斯特丹莫斯科斯德哥尔摩悉尼圣保罗"
    "中国美日本韩英德法俄荷兰加拿大澳利亚印度越南泰国马来西亚菲律宾土耳其波兰瑞典瑞士"
    "电信联通移动教育广电铁通国际精品优化直连中转落地家宽专线线路入口出口骨干"
    "搬瓦工阿里云腾讯华为甲骨文谷歌微软亚马逊主站博客监控服务器探针节点机房独立轻量备用测试生产开发"
    "数据库下载存储代理网关边缘公司家里办公室一二三四五六七八九十零号年月日免费默认分组"
)


def characters():
    used = set(NAMES)
    files = [*ROOT.glob("src/pulse/*.vue"), *ROOT.glob("src/pulse/*.js"), ROOT / "src/utils/worldMapData.js"]
    for f in files:
        used |= {c for c in f.read_text(encoding="utf-8") if ord(c) > 0x2E7F}
    return "".join(sorted(used))


def main(source):
    text = characters()
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "glyphs.txt").write_text(text + "\n", encoding="utf-8", newline="\n")
    for weight in (400, 600):
        font = instancer.instantiateVariableFont(TTFont(source), {"wght": weight})
        buffer = io.BytesIO()
        font.save(buffer)
        buffer.seek(0)
        options = subset.Options(flavor="woff2", layout_features=["kern", "halt", "palt"], hinting=False, notdef_outline=True)
        font = subset.load_font(buffer, options)
        cut = subset.Subsetter(options)
        cut.populate(text=text)
        cut.subset(font)
        path = OUT / f"pulse-sans-sc-{weight}.woff2"
        subset.save_font(font, str(path), options)
        print(path.relative_to(ROOT), f"{path.stat().st_size / 1024:.0f} KB", len(text), "characters")


if __name__ == "__main__":
    main(sys.argv[1])
