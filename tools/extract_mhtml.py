#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
tools/extract_mhtml.py · wx-layout v2 公众号 MHTML 样式抽取器（零依赖）
========================================================================
相比旧版 extract_dom.py，一次性补齐 5 个实测盲区：
  1. 跳过视频播放器（mpvideo / .video_iframe 等）内部隐藏 DOM，彻底去噪
  2. 统一归一化 rgb()/rgba() -> #hex，不再漏掉微信内联 rgb 配色
  3. 完整捕获四面边框（border 简写与拆写的 border-width/style/color）
  4. 将 <strong> / <b> 语义标签计入标题字重检测（避免漏判加粗标题）
  5. 自动检测极端宽矮比例的装饰图/章节号 Banner，并从 MHTML 解包采样主色（PNG）

用法：
  python3 tools/extract_mhtml.py path/to/article.mhtml
  python3 tools/extract_mhtml.py path/to/article.mhtml --outdir _archive/analysis
"""

import argparse
import json
import os
import re
import struct
import sys
import zlib
from collections import Counter
from email import message_from_binary_file, policy
from html.parser import HTMLParser


VOID_TAGS = {"img", "br", "hr", "input", "meta", "link", "source", "col", "wbr"}
VIDEO_TAGS = {
    "mpvideo", "mp-common-videosnap", "mp-common-videov2",
    "mp-common-miniprogramvideo", "mpvideosnap",
}
VIDEO_CLASS_HINTS = ("mpvideo_wrp", "video_iframe", "page_video", "mpvideo")
NATIVE_COMPONENT_TAGS = {
    "mp-common-profile", "mp-common-mpaudio", "mp-common-product",
    "mp-common-vote", "mp-common-miniprogram", "qqmusic", "mpvoice",
}

RGB_RE = re.compile(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)")
HEX_RE = re.compile(r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b")
GRAD_RE = re.compile(r"(linear|radial)-gradient\([^)]+\)", re.I)

AGG_PROPS = [
    "font-size", "font-family", "line-height", "font-weight",
    "letter-spacing", "text-align", "padding", "margin",
    "border-radius", "border", "border-left", "border-bottom", "border-top",
    "border-width", "border-style", "border-color",
    "width", "display", "overflow-x", "white-space",
]


def norm_hex(s):
    """把 rgb(r,g,b) / #abc 统一归一化为小写 #rrggbb。"""
    s = (s or "").strip()

    def _rgb(m):
        return "#%02x%02x%02x" % (int(m.group(1)), int(m.group(2)), int(m.group(3)))

    s = RGB_RE.sub(_rgb, s)

    def _short(m):
        h = m.group(0).lower()
        if len(h) == 4:
            return "#" + h[1] * 2 + h[2] * 2 + h[3] * 2
        return h

    return HEX_RE.sub(_short, s)


def extract_colors(val):
    norm = norm_hex(val)
    return HEX_RE.findall(norm)


def parse_style(raw):
    out = {}
    for item in (raw or "").split(";"):
        if ":" not in item:
            continue
        k, v = item.split(":", 1)
        k, v = k.strip().lower(), v.strip()
        if k and v:
            out[k] = v
    return out


def decode_part(part):
    raw = part.get_payload(decode=True) or b""
    cs = part.get_content_charset()
    for enc in [c for c in [cs, "utf-8", "gb18030"] if c]:
        try:
            return raw.decode(enc)
        except (UnicodeDecodeError, LookupError):
            continue
    return raw.decode("utf-8", "replace")


def read_source(path):
    """读取 .mhtml / .html，返回 (html_str, source_url, image_parts_map)。"""
    ext = os.path.splitext(path)[1].lower()
    if ext in (".mhtml", ".mht"):
        with open(path, "rb") as f:
            msg = message_from_binary_file(f, policy=policy.default)
        html_str, url = "", ""
        img_parts = {}
        fallback_html, fallback_url = "", ""
        for part in msg.walk():
            ct = part.get_content_type()
            loc = part.get("Content-Location", "") or ""
            if ct == "text/html":
                if "/s/" in loc and not html_str:
                    html_str, url = decode_part(part), loc
                elif not fallback_html:
                    fallback_html, fallback_url = decode_part(part), loc
            elif ct.startswith("image/") and loc:
                img_parts[loc] = (ct, part.get_payload(decode=True) or b"")
        if not html_str:
            html_str, url = fallback_html, fallback_url
        if not html_str:
            sys.exit("MHTML 中未找到 text/html 部分。")
        return html_str, url, img_parts
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.read(), "", {}


# ---------------- HTML 树 ----------------

class Node:
    __slots__ = ("tag", "attrs", "children", "parent")

    def __init__(self, tag, attrs, parent):
        self.tag = tag.lower()
        self.attrs = dict(attrs)
        self.children = []
        self.parent = parent


class TreeBuilder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", {}, None)
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.stack[-1])
        self.stack[-1].children.append(n)
        if n.tag not in VOID_TAGS:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Node(tag, attrs, self.stack[-1]))

    def handle_endtag(self, tag):
        t = tag.lower()
        for k in range(len(self.stack) - 1, 0, -1):
            if self.stack[k].tag == t:
                self.stack = self.stack[:k]
                break

    def handle_data(self, data):
        if data:
            self.stack[-1].children.append(data)


def find_by_id(node, target_id):
    if isinstance(node, Node):
        if node.attrs.get("id") == target_id:
            return node
        for c in node.children:
            hit = find_by_id(c, target_id)
            if hit is not None:
                return hit
    return None


def direct_text(node):
    parts = [c.strip() for c in node.children if isinstance(c, str) and c.strip()]
    return re.sub(r"\s+", " ", " ".join(parts)).strip()


def subtree_text(node):
    out = []
    stack = [node]
    while stack:
        cur = stack.pop()
        if isinstance(cur, str):
            out.append(cur)
        else:
            for c in reversed(cur.children):
                stack.append(c)
    return re.sub(r"\s+", " ", "".join(out)).strip()


def is_video_node(n):
    if n.tag in VIDEO_TAGS:
        return True
    cls = n.attrs.get("class", "")
    if cls and any(h in cls for h in VIDEO_CLASS_HINTS):
        return True
    if n.attrs.get("data-type") == "video":
        return True
    if n.tag == "iframe":
        src = (n.attrs.get("data-src") or n.attrs.get("src") or "").lower()
        if "video" in src:
            return True
    return False


# ---------------- 轻量 PNG 主色采样（纯标准库） ----------------

def sample_png_colors(raw_bytes):
    if raw_bytes[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    try:
        pos = 8
        w = h = col = 0
        idat = b""
        while pos < len(raw_bytes):
            ln = struct.unpack(">I", raw_bytes[pos:pos + 4])[0]
            ct = raw_bytes[pos + 4:pos + 8]
            data = raw_bytes[pos + 8:pos + 8 + ln]
            pos += 12 + ln
            if ct == b"IHDR":
                w, h, bd, col, _, _, _ = struct.unpack(">IIBBBBB", data)
                if bd != 8 or col not in (2, 6):
                    return None
            elif ct == b"IDAT":
                idat += data
            elif ct == b"IEND":
                break
        if not w or not h:
            return None
        raw = zlib.decompress(idat)
        bpp = 4 if col == 6 else 3
        stride = w * bpp
        prev = bytearray(stride)
        idx = 0
        cnt = Counter()
        y_step = max(1, h // 80)
        x_step = max(1, w // 120)
        for y in range(h):
            ft = raw[idx]
            idx += 1
            row = bytearray(raw[idx:idx + stride])
            idx += stride
            for x in range(stride):
                a = row[x - bpp] if x >= bpp else 0
                b = prev[x]
                c = prev[x - bpp] if x >= bpp else 0
                if ft == 1:
                    row[x] = (row[x] + a) & 255
                elif ft == 2:
                    row[x] = (row[x] + b) & 255
                elif ft == 3:
                    row[x] = (row[x] + ((a + b) // 2)) & 255
                elif ft == 4:
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                    row[x] = (row[x] + pr) & 255
            prev = row
            if y % y_step != 0:
                continue
            for x in range(0, w, x_step):
                r, g, b = row[x * bpp], row[x * bpp + 1], row[x * bpp + 2]
                a = row[x * bpp + 3] if bpp == 4 else 255
                if a > 200 and not (r > 245 and g > 245 and b > 245) and not (r < 25 and g < 25 and b < 25):
                    cnt["#%02x%02x%02x" % (r, g, b)] += 1
        return [c for c, _ in cnt.most_common(5)]
    except Exception:
        return None


def find_image_payload(src, img_parts):
    if not src:
        return None
    if src in img_parts:
        return img_parts[src]
    # 微信 http/https 或 query 参数差异宽松匹配
    key = src.split("?")[0].replace("http://", "https://")
    for loc, val in img_parts.items():
        if loc.split("?")[0].replace("http://", "https://") == key:
            return val
    return None


# ---------------- 主分析逻辑 ----------------

def analyze_content(content_node, img_parts):
    prop_counters = {p: Counter() for p in AGG_PROPS}
    text_colors = Counter()
    bg_colors = Counter()
    border_combos = Counter()
    gradients = Counter()
    headings = []
    highlights = []
    images = []
    banner_candidates = []
    videos = []
    native_components = []
    scroll_containers = []
    svgs = []
    outline = []
    node_count = 0

    def summarize_svg(svg_node):
        counts = {"path": 0, "rect": 0, "circle": 0, "animate": 0, "text": 0, "image": 0}
        stack = [svg_node]
        while stack:
            cur = stack.pop()
            if isinstance(cur, Node):
                if cur.tag in counts:
                    counts[cur.tag] += 1
                elif cur.tag in ("animatetransform", "animatemotion", "set"):
                    counts["animate"] += 1
                for ch in cur.children:
                    stack.append(ch)
        vb = svg_node.attrs.get("viewbox") or svg_node.attrs.get("viewBox") or ""
        label = (svg_node.attrs.get("aria-label") or "").strip()[:50]
        complex_svg = (counts["animate"] > 0) or (counts["path"] >= 3) or (counts["rect"] >= 6) or bool(label)
        return {
            "viewBox": vb,
            "aria_label": label,
            "paths": counts["path"],
            "rects": counts["rect"],
            "animations": counts["animate"],
            "texts": counts["text"],
            "images": counts["image"],
            "is_complex_or_branded": complex_svg,
        }

    def walk(node, depth, bold_ctx, fs_ctx, color_ctx, align_ctx):
        nonlocal node_count
        if not isinstance(node, Node):
            return
        if node.attrs.get("style", "").find("display: none") >= 0 or node.attrs.get("style", "").find("display:none") >= 0:
            return

        node_count += 1
        st = parse_style(node.attrs.get("style", ""))
        indent = "  " * min(depth, 16)

        # 视频节点：只记录外层，立刻停止深入，彻底杜绝播放器内部 200+ 行噪声
        if is_video_node(node):
            dur_m = re.search(r"\d{2}:\d{2}", subtree_text(node))
            videos.append({
                "tag": node.tag,
                "class": node.attrs.get("class", "")[:50],
                "width": st.get("width", ""),
                "height": st.get("height", ""),
                "duration": dur_m.group(0) if dur_m else "",
            })
            outline.append("%s★[VIDEO] <%s> %s" % (indent, node.tag, ("dur=" + dur_m.group(0)) if dur_m else ""))
            return

        # 微信原生动态组件（如文末名片 mp-common-profile）
        if node.tag in NATIVE_COMPONENT_TAGS:
            native_components.append({"tag": node.tag, "class": node.attrs.get("class", "")[:60]})
            outline.append("%s★[NATIVE] <%s>" % (indent, node.tag))
            return

        # 更新上下文继承
        cur_bold = bold_ctx or (node.tag in ("strong", "b")) or (
            re.sub(r"\D", "", st.get("font-weight", "")) not in ("", "400")
            and st.get("font-weight", "").lower() not in ("normal", "lighter")
        )
        if node.tag == "span" and st.get("font-weight", "").lower() in ("normal", "400"):
            cur_bold = False
        cur_fs = st.get("font-size", fs_ctx)
        cur_color = norm_hex(st["color"]) if "color" in st else color_ctx
        cur_align = st.get("text-align", align_ctx)

        # 聚合样式令牌
        for p in AGG_PROPS:
            if p in st:
                val = norm_hex(st[p]) if p in ("border", "border-left", "border-bottom", "border-top", "border-color") else st[p]
                prop_counters[p][val] += 1

        if "color" in st:
            for c in extract_colors(st["color"]):
                text_colors[c] += 1
        for bg_prop in ("background-color", "background"):
            if bg_prop in st:
                raw_bg = st[bg_prop]
                for g in GRAD_RE.findall(raw_bg):
                    gradients[norm_hex(raw_bg)[:80]] += 1
                if "gradient" not in raw_bg.lower() and "url(" not in raw_bg.lower():
                    for c in extract_colors(raw_bg):
                        bg_colors[c] += 1

        # 捕获四面边框（支持简写 border 与拆写 border-width/style/color）
        if "border" in st and "none" not in st["border"].lower():
            border_combos["border: " + norm_hex(st["border"])] += 1
        elif "border-width" in st and st.get("border-style", "solid") != "none":
            combo = "border: %s %s %s" % (
                st.get("border-width"),
                st.get("border-style", "solid"),
                norm_hex(st.get("border-color", "")),
            )
            border_combos[combo] += 1

        # 捕获横向滚动容器
        if st.get("overflow-x") in ("auto", "scroll"):
            scroll_containers.append({
                "tag": node.tag,
                "overflow-x": st.get("overflow-x"),
                "white-space": st.get("white-space", ""),
            })

        # 文本检查：标题候选（含 <strong> / <b>！）与荧光高亮片段
        dtxt = direct_text(node)
        if dtxt:
            fs_m = re.match(r"^(\d+(?:\.\d+)?)px$", cur_fs or "")
            fs_val = float(fs_m.group(1)) if fs_m else 16.0
            if cur_bold and (fs_val >= 16 or len(dtxt) <= 18):
                headings.append({
                    "text": dtxt[:50],
                    "font_size": cur_fs or "inherit",
                    "color": cur_color or "inherit",
                    "align": cur_align or "left",
                    "via": "tag" if node.tag in ("strong", "b") else ("bold_ctx" if bold_ctx else "style"),
                })
            # 若自身或直系父级有非白背景色，记录荧光高亮示例
            bg_raw = st.get("background-color", "")
            if not bg_raw and node.parent is not None:
                bg_raw = parse_style(node.parent.attrs.get("style", "")).get("background-color", "")
            hl_cols = [c for c in extract_colors(bg_raw) if c not in ("#ffffff", "#000000")]
            if hl_cols and len(dtxt) >= 2:
                highlights.append({"color": hl_cols[0], "text": dtxt[:60]})

        # 图片检查：父级边框、宽度、极端宽矮比 Banner 检测 + MHTML 主色采样
        if node.tag == "img":
            src = node.attrs.get("data-src") or node.attrs.get("src") or ""
            ratio_s = node.attrs.get("data-ratio", "")
            try:
                ratio = float(ratio_s) if ratio_s else 0.0
            except ValueError:
                ratio = 0.0
            parent_st = parse_style(node.parent.attrs.get("style", "")) if node.parent else {}
            p_width = parent_st.get("width", "")
            p_border = ""
            if "border-width" in parent_st and parent_st.get("border-style", "solid") != "none":
                p_border = "%s %s %s" % (
                    parent_st.get("border-width"),
                    parent_st.get("border-style", "solid"),
                    norm_hex(parent_st.get("border-color", "")),
                )
            elif "border" in parent_st:
                p_border = norm_hex(parent_st["border"])

            info = {
                "ratio": round(ratio, 3) if ratio else None,
                "data_w": node.attrs.get("data-w", ""),
                "wrapper_width": p_width,
                "wrapper_border": p_border,
                "src": src[:90],
            }
            payload = find_image_payload(src, img_parts)
            if payload:
                ct, raw_img = payload
                info["mime"] = ct
                if ct == "image/png":
                    info["png_colors"] = sample_png_colors(raw_img)
                if ratio and ratio <= 0.25:
                    info["_raw"] = (ct, raw_img)
            images.append(info)
            if ratio and ratio <= 0.25:
                banner_candidates.append(info)
            outline.append("%s<img> w=%s ratio=%s border=[%s]%s" % (
                indent, p_width or "-", ratio_s[:5] or "-", p_border or "-",
                " ★疑为装饰条/章节号图" if (ratio and ratio <= 0.25) else "",
            ))
            return

        # SVG 节点：记录特征并停止深入，避免噪声，并明确提示无法复刻 / 可能含个人品牌信息
        if node.tag == "svg":
            s_info = summarize_svg(node)
            svgs.append(s_info)
            flag = " ★复杂/动态/含标注SVG（无法复刻，可能含个人品牌信息）" if s_info["is_complex_or_branded"] else " (SVG，无法保证复刻)"
            outline.append("%s⚠️[SVG] vb=[%s] paths=%d anims=%d%s" % (
                indent, s_info["viewBox"] or "-", s_info["paths"], s_info["animations"], flag,
            ))
            return

        # 骨架行（精简）
        if node.tag != "svg":
            sig = []
            for p in ("font-size", "color", "background-color", "letter-spacing",
                      "padding", "margin", "text-align", "width", "border-width",
                      "border-color", "border-left", "border-bottom", "border-radius"):
                if p in st:
                    v = norm_hex(st[p]) if ("color" in p or "border" in p) else st[p]
                    sig.append("%s:%s" % (p, v[:32]))
            if sig or dtxt or node.tag in ("strong", "b", "p"):
                outline.append("%s<%s> %s%s" % (
                    indent, node.tag, "；".join(sig),
                    (" | " + dtxt[:46] + ("…" if len(dtxt) > 46 else "")) if dtxt else "",
                ))

        for c in node.children:
            walk(c, depth + 1, cur_bold, cur_fs, cur_color, cur_align)

    walk(content_node, 0, False, "", "", "")

    complex_svgs = [s for s in svgs if s["is_complex_or_branded"]]
    animated_svgs = [s for s in svgs if s["animations"] > 0]
    svg_warning = None
    if svgs:
        svg_warning = {
            "total": len(svgs),
            "complex_or_branded": len(complex_svgs),
            "animated": len(animated_svgs),
            "message": "检测到 %d 个 SVG（其中复杂/动态/含标注 %d 个，动画 %d 个）。定制 SVG 无法复刻，且很有可能带有原作者个人品牌信息；这里只能复刻 HTML/CSS 排版结构，请改用纯 HTML/CSS 或替换为自己的图片。" % (
                len(svgs), len(complex_svgs), len(animated_svgs)
            ),
            "items": svgs[:20],
        }
        outline.insert(0, "============================================================")
        outline.insert(1, "⚠️ SVG 警告：" + svg_warning["message"])
        outline.insert(2, "============================================================\n")

    return {
        "node_count_clean": node_count,
        "text_colors": dict(text_colors.most_common(12)),
        "bg_colors": dict(bg_colors.most_common(12)),
        "border_combos": dict(border_combos.most_common(12)),
        "gradients": dict(gradients.most_common(10)),
        "props": {k: dict(v.most_common(12)) for k, v in prop_counters.items() if v},
        "scroll_containers": scroll_containers,
        "videos": videos,
        "native_components": native_components,
        "svg_warning": svg_warning,
        "headings": headings,
        "highlights": highlights,
        "images": images,
        "banner_candidates": banner_candidates,
    }, "\n".join(outline)


def main():
    ap = argparse.ArgumentParser(description="wx-layout v2 公众号 MHTML 样式抽取器")
    ap.add_argument("page", help="保存的公众号 .mhtml 或 .html 文件")
    ap.add_argument("--outdir", help="输出目录（默认放在输入文件同目录）")
    args = ap.parse_args()

    html_str, url, img_parts = read_source(args.page)
    tb = TreeBuilder()
    tb.feed(html_str)
    content = find_by_id(tb.root, "js_content")
    if content is None:
        sys.exit("未找到 #js_content，可能不是公众号文章页面。")

    js_name = find_by_id(tb.root, "js_name")
    account = subtree_text(js_name) if js_name else ""
    title_el = find_by_id(tb.root, "activity-name")
    title = subtree_text(title_el) if title_el else ""

    report, outline = analyze_content(content, img_parts)
    report.update({"source": os.path.basename(args.page), "url": url, "account": account, "title": title})

    outdir = args.outdir or os.path.dirname(os.path.abspath(args.page))
    os.makedirs(outdir, exist_ok=True)
    base = os.path.splitext(os.path.basename(args.page))[0]

    # 把疑似装饰 Banner / 章节号图解包落地（含 webp），方便直接肉眼查看或取色
    saved_banners = []
    for idx, b in enumerate(report["banner_candidates"], 1):
        raw_pair = b.pop("_raw", None)
        if not raw_pair:
            continue
        ct, raw_img = raw_pair
        ext = ct.split("/")[-1].replace("jpeg", "jpg").split("+")[0]
        bdir = os.path.join(outdir, base + "_banners")
        os.makedirs(bdir, exist_ok=True)
        bpath = os.path.join(bdir, "banner_%02d.%s" % (idx, ext))
        with open(bpath, "wb") as bf:
            bf.write(raw_img)
        b["saved_path"] = bpath
        saved_banners.append(bpath)

    json_path = os.path.join(outdir, base + ".v2.dom.json")
    outline_path = os.path.join(outdir, base + ".v2.outline.txt")

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    with open(outline_path, "w", encoding="utf-8") as f:
        f.write(outline)

    # 清晰终端报告
    print("来源：%s（%s）" % (account or "未知公众号", title))
    print("去噪后元素数：%d | 视频占位：%d | 原生组件：%d | 图片：%d | 疑似装饰条图：%d | SVG：%d" % (
        report["node_count_clean"], len(report["videos"]),
        len(report["native_components"]), len(report["images"]),
        len(report["banner_candidates"]),
        report["svg_warning"]["total"] if report["svg_warning"] else 0,
    ))
    if report["svg_warning"]:
        print("\n" + "!" * 64)
        print("⚠️  重要警告：检测到 SVG，无法复刻！")
        print("   " + report["svg_warning"]["message"])
        print("   -> 复刻时请只提取外层 HTML/CSS 排版，跳过并丢弃对方定制 SVG。")
        print("!" * 64)
    print("\n文字色 (rgb→hex)：", report["text_colors"])
    print("背景色 (rgb→hex)：", report["bg_colors"])
    print("边框组合：", report["border_combos"])
    if report["gradients"]:
        print("渐变（注意微信会弹警告）：", report["gradients"])
    if report["scroll_containers"]:
        print("横向滚动容器：", report["scroll_containers"])
    if report["native_components"]:
        print("原生组件（需后台手插）：", report["native_components"])
    if report["banner_candidates"]:
        print("疑似装饰 Banner / 章节号图（已解包，可直接打开查看）：")
        for b in report["banner_candidates"]:
            print("  ratio=%s w=%s data_w=%s mime=%s png_colors=%s%s" % (
                b["ratio"], b["wrapper_width"], b["data_w"], b.get("mime", "-"),
                b.get("png_colors"), (" -> " + b["saved_path"]) if b.get("saved_path") else ""
            ))
    print("\n识别到的加粗标题/小标题（含 <strong>/<b>）：%d 个" % len(report["headings"]))
    for h in report["headings"][:10]:
        print("  [%s / %s / %s] %s" % (h["font_size"], h["align"], h["via"], h["text"]))
    print("\n荧光高亮片段：%d 处" % len(report["highlights"]))
    for hl in report["highlights"][:6]:
        print("  [%s] %s" % (hl["color"], hl["text"]))
    print("\n已写出：\n  %s\n  %s" % (json_path, outline_path))


if __name__ == "__main__":
    main()
