#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_single.py · 一键打包零依赖单文件 dist/公众号排版工坊.html
- 官方主题来自 index.html 引用的 themes-md/ 与 themes-replica/。
- 如果本地存在 my-themes/（已 gitignore，不上传 GitHub），自动一并打入该单文件。
"""

import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "index.html")
DIST_DIR = os.path.join(ROOT, "dist")
LOCAL_DIR = os.path.join(ROOT, "my-themes")
OUT = os.path.join(DIST_DIR, "公众号排版工坊.html")

SCRIPT_RE = re.compile(r'<script\s+src="([^"]+)"></script>')
LOCAL_SLOT = "<!-- LOCAL_THEMES_SLOT -->"


def collect_local_scripts():
    if not os.path.isdir(LOCAL_DIR):
        return []
    files = [f for f in os.listdir(LOCAL_DIR) if f.endswith(".js")]
    # 资产文件 (*-assets.js) 优先于主题定义加载
    files.sort(key=lambda fn: (0 if fn.endswith("-assets.js") else 1, fn))
    blocks = []
    for fn in files:
        path = os.path.join(LOCAL_DIR, fn)
        code = open(path, encoding="utf-8").read().replace("</script>", "<\\/script>")
        blocks.append("<script>\n/* --- my-themes/%s --- */\n%s\n</script>" % (fn, code))
    return blocks


def main():
    with open(SRC, encoding="utf-8") as f:
        html = f.read()

    def inline_script(m):
        rel = m.group(1)
        path = os.path.join(ROOT, rel)
        if not os.path.exists(path):
            raise FileNotFoundError("缺少脚本文件：%s" % path)
        code = open(path, encoding="utf-8").read().replace("</script>", "<\\/script>")
        return "<script>\n/* --- %s --- */\n%s\n</script>" % (rel, code)

    bundled = SCRIPT_RE.sub(inline_script, html)
    local_blocks = collect_local_scripts()
    bundled = bundled.replace(LOCAL_SLOT, "\n".join(local_blocks))

    os.makedirs(DIST_DIR, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(bundled)
    size_kb = os.path.getsize(OUT) / 1024
    extra = ("（含 %d 个本地 my-themes/ 脚本）" % len(local_blocks)) if local_blocks else "（仅官方主题）"
    print("已生成：%s（%.1f KB）%s" % (OUT, size_kb, extra))


if __name__ == "__main__":
    main()
