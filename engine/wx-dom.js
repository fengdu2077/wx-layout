/* ============================================================
 * engine/wx-dom.js · 微信安全 DOM 公共底座（纯前端、零依赖）
 * 所有轨道 ①（纯 Markdown）与轨道 ②（:::模块 复刻）主题共用。
 * ============================================================ */
(function (global) {
  "use strict";

  var FONT_SANS =
    "-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif";
  var FONT_MONO =
    "ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace";

  /* 本地拖拽/粘贴预览图仓库（仅当前浏览器会话内存有效） */
  var LOCAL_IMAGES = {};
  var localSeq = 0;

  function addLocalImage(dataUrl, name) {
    localSeq += 1;
    var key = "local://img-" + localSeq;
    LOCAL_IMAGES[key] = { dataUrl: dataUrl, name: name || ("截图 " + localSeq) };
    return key;
  }

  function resolveImgSrc(src) {
    if (!src) return "";
    if (LOCAL_IMAGES[src]) return LOCAL_IMAGES[src].dataUrl;
    return src;
  }

  function countLocalImages(htmlOrMd) {
    var m = String(htmlOrMd || "").match(/local:\/\/img-\d+/g);
    if (!m) return 0;
    var seen = {};
    m.forEach(function (k) { seen[k] = 1; });
    return Object.keys(seen).length;
  }

  /* HTML 转义 */
  function esc(s, quote) {
    s = String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    if (quote) s = s.replace(/"/g, "&quot;");
    return s;
  }

  /*
   * 行内 Markdown → 微信安全内联 HTML
   * 修复旧版 **[text](url)** 嵌套时链接失效的问题：先解析链接，再解析加粗。
   * 支持主题覆写 opts.boldHtml(inner), opts.codeHtml(inner), opts.italicHtml(inner), opts.linkColor
   */
  function inline(text, opts) {
    opts = opts || {};
    var s = esc(text, false);
    var stash = {};
    var seq = 0;
    function keep(frag) {
      var k = "\x00W" + (seq++) + "\x00";
      stash[k] = frag;
      return k;
    }
    var linkColor = opts.linkColor || "#2563eb";
    var boldColor = opts.boldColor || "#111827";
    var boldWeight = opts.boldWeight || "700";

    // 1. 反引号包裹的纯 URL -> 可点击链接（去掉反引号）
    s = s.replace(/`(https?:\/\/[^`\s]+)`/g, function (_, url) {
      return keep(
        '<a href="' + esc(url, true) + '" style="color:' + linkColor +
        ';text-decoration:underline;word-break:break-all;">' + url + "</a>"
      );
    });

    // 2. 行内代码 `...`（先于加粗/链接解析，防止反引号里的 ** 或 []() 被误解析）
    s = s.replace(/`([^`\n]+)`/g, function (_, inner) {
      if (typeof opts.codeHtml === "function") return keep(opts.codeHtml(inner));
      return keep(
        '<span style="background:#f3f4f6;color:#1f2937;padding:1px 6px;border-radius:4px;' +
        "font-family:" + FONT_MONO + ';font-size:13.5px;">' + inner + "</span>"
      );
    });

    // 3. Markdown 链接 [text](url)（先于加粗解析，允许 **[text](url)** 正常生效）
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (_, label, url) {
      return keep(
        '<a href="' + esc(url, true) + '" style="color:' + linkColor +
        ';text-decoration:underline;word-break:break-all;">' + label + "</a>"
      );
    });

    // 4. 加粗 **...**
    s = s.replace(/\*\*([^*]+)\*\*/g, function (_, inner) {
      if (typeof opts.boldHtml === "function") return keep(opts.boldHtml(inner));
      return keep(
        '<span textstyle="" style="color:' + boldColor +
        ";font-weight:" + boldWeight + ';">' + inner + "</span>"
      );
    });

    // 5. 斜体 *...*
    s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, function (_, prefix, inner) {
      var frag = typeof opts.italicHtml === "function"
        ? opts.italicHtml(inner)
        : '<span style="font-style:italic;color:' + (opts.mutedColor || "#6b7280") + ';">' + inner + "</span>";
      return prefix + keep(frag);
    });

    // 6. 裸 URL
    s = s.replace(/(https?:\/\/[^\s<>"'`\u3000-\u303f\uff00-\uffef]+)/g, function (_, url) {
      return keep(
        '<a href="' + esc(url, true) + '" style="color:' + linkColor +
        ';text-decoration:underline;word-break:break-all;">' + url + "</a>"
      );
    });

    // 还原占位（最多两轮以支持 **[text](url)** 嵌套）
    for (var pass = 0; pass < 3; pass++) {
      var changed = false;
      Object.keys(stash).forEach(function (k) {
        if (s.indexOf(k) >= 0) {
          s = s.split(k).join(stash[k]);
          changed = true;
        }
      });
      if (!changed) break;
    }
    return s;
  }

  /* 微信 #2.2 span[leaf] 节点规范：只包裹纯文本叶子，绝不嵌套子元素或块级元素 */
  function wrapLeafRuns(html) {
    if (!html) return "";
    return String(html).split(/(<[^>]+>)/).map(function (part) {
      if (!part) return "";
      if (part.charAt(0) === "<") return part;
      return '<span leaf="">' + part + "</span>";
    }).join("");
  }

  function leaf(text, opts) {
    return wrapLeafRuns(inline(text, opts));
  }

  /* 通用视频占位卡片（微信视频无法 HTML 生成，只能留框由后台插入素材库视频） */
  function videoCard(opts) {
    opts = opts || {};
    var title = opts.title || "";
    var desc = opts.desc || "";
    var border = opts.border || "#e2e8f0";
    var ink = opts.ink || "#1e293b";
    var muted = opts.muted || "#64748b";
    var fullBleed = !!opts.fullBleed;
    var mb = opts.mb || "22px";
    var radius = fullBleed ? "0px" : "12px";
    var wrapBorder = fullBleed ? "none" : ("1px solid " + border);

    var slot =
      '<section style="width:100%;aspect-ratio:16/9;min-height:176px;background:#0f172a;' +
      "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
      'text-align:center;padding:16px;box-sizing:border-box;">' +
      '<p style="margin:0;font-size:14px;font-weight:700;color:#e2e8f0;letter-spacing:0;">' +
      "▶ 视频位置｜在此插入视频</p>" +
      '<p style="margin:8px 0 0;font-size:11px;line-height:1.65;color:#94a3b8;letter-spacing:0;">' +
      "将光标放本框，点公众号后台工具栏「视频」，从素材库上传/选择对应视频替换。</p></section>";

    var cap = "";
    if (fullBleed) {
      if (opts.showCaption && (title || desc)) {
        var line = title + (desc ? ("｜" + desc) : "");
        cap = '<p style="margin:7px 12px 0;font-size:12px;color:' + muted +
          ';text-align:center;line-height:1.5;letter-spacing:0.4px;">' +
          '<span leaf="">' + esc(line, false) + "</span></p>";
      }
      return '<section style="text-align:center;margin:0 0 ' + mb + ';box-sizing:border-box;">' +
        slot + cap + "</section>";
    }

    if (title) {
      cap += '<p style="margin:11px 14px 0;font-size:14px;font-weight:700;color:' + ink +
        ';letter-spacing:0;">' + leaf(title, opts.inlineOpts) + "</p>";
    }
    if (desc) {
      cap += '<p style="margin:4px 14px 12px;font-size:12px;line-height:1.65;color:' + muted +
        ';letter-spacing:0;">' + leaf(desc, opts.inlineOpts) + "</p>";
    } else if (title) {
      cap += '<section style="height:11px;"></section>';
    }
    return '<section style="margin:0 0 ' + mb + ';box-sizing:border-box;">' +
      '<section style="border:' + wrapBorder + ";border-radius:" + radius +
      ';overflow:hidden;background:#ffffff;box-sizing:border-box;">' + slot + cap + "</section></section>";
  }

  /* 通用图片占位框 */
  function imagePlaceholder(opts) {
    opts = opts || {};
    var title = opts.title || "配图";
    var desc = opts.desc || "";
    var accent = opts.accent || "#2563eb";
    var soft = opts.soft || "#eff6ff";
    var border = opts.border || "#93c5fd";
    var muted = opts.muted || "#6b7280";
    var width = opts.width || "100%";
    var borderWidth = opts.borderWidth || "1px";
    var borderStyle = opts.borderStyle || "dashed";
    var radius = opts.radius || "10px";
    var mb = opts.mb || "22px";
    var capHtml = "";
    if (opts.showCaption && (title || desc)) {
      var capText = desc ? (title + "：" + desc) : title;
      capHtml = '<p style="margin:8px 16px 0;font-size:12px;color:' + muted +
        ';text-align:center;line-height:1.5;letter-spacing:0.4px;">' +
        '<span leaf="">' + esc(capText, false) + "</span></p>";
    }
    return '<section style="text-align:center;margin:0 0 ' + mb + ';box-sizing:border-box;">' +
      '<section style="display:inline-block;width:' + width + ";max-width:100%;" +
      "border:" + borderWidth + " " + borderStyle + " " + border + ";border-radius:" + radius +
      ";background:" + soft + ';padding:22px 14px;box-sizing:border-box;">' +
      '<p style="margin:0;font-size:13px;font-weight:700;color:' + accent + ';">' +
      '<span leaf="">🖼 图片位置｜在此插入 ' + esc(title, false) + "</span></p>" +
      '<p style="margin:6px 0 0;font-size:12px;line-height:1.6;color:' + muted + ';">' +
      '<span leaf="">' + esc(desc || "可将截图直接拖进左侧编辑框预览，发文时在后台上传替换", false) + "</span></p>" +
      "</section>" + capHtml + "</section>";
  }

  /* 微信官方名片占位（对应 mp-common-profile） */
  function mpProfileSlot(profile, opts) {
    opts = opts || {};
    var name = (profile && profile.accountName) || "你的公众号名片";
    var avatarBg = opts.accent || "#9fcb8c";
    var initial = name.trim() ? name.trim().charAt(0) : "公";
    return '<section style="margin:18px 10px 8px;padding:15px 18px;border:1px solid #ededed;' +
      "border-radius:8px;background:#f7f7f7;display:flex;align-items:center;" +
      'justify-content:space-between;box-sizing:border-box;">' +
      '<section style="display:flex;align-items:center;gap:12px;">' +
      '<span style="width:42px;height:42px;border-radius:50%;background:' + avatarBg +
      ';display:inline-block;text-align:center;line-height:42px;color:#ffffff;' +
      'font-weight:700;font-size:16px;flex-shrink:0;">' + esc(initial, false) + "</span>" +
      '<section style="text-align:left;">' +
      '<p style="margin:0;font-size:15px;font-weight:600;color:#111827;">' +
      '<span leaf="">' + esc(name, false) + "</span></p>" +
      '<p style="margin:2px 0 0;font-size:12px;color:#888888;">' +
      '<span leaf="">后台点击「名片」插入真实关注卡片</span></p>' +
      "</section></section>" +
      '<span style="font-size:13px;color:#07c160;font-weight:600;flex-shrink:0;">关注 ›</span>' +
      "</section>";
  }

  /* 复制 HTML 到剪贴板（写入 text/html + text/plain，兼容公众号编辑器） */
  function copyRichHtml(html, plainText, callback) {
    function done(ok, msg) { if (callback) callback(ok, msg); }
    if (navigator.clipboard && window.ClipboardItem) {
      try {
        var item = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plainText || ""], { type: "text/plain" })
        });
        navigator.clipboard.write([item]).then(
          function () { done(true, "已复制！去公众号后台正文区粘贴"); },
          function () { fallbackCopy(); }
        );
        return;
      } catch (e) { /* fall through */ }
    }
    fallbackCopy();

    function fallbackCopy() {
      var box = document.createElement("div");
      box.style.cssText = "position:fixed;left:-99999px;top:0;width:677px;background:#fff;";
      box.innerHTML = html;
      document.body.appendChild(box);
      var ok = false;
      try {
        var range = document.createRange();
        range.selectNodeContents(box);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        ok = document.execCommand("copy");
        sel.removeAllRanges();
      } catch (e) { ok = false; }
      document.body.removeChild(box);
      done(ok, ok ? "已复制！去公众号后台正文区粘贴" : "复制失败，请在预览区全选手动复制");
    }
  }

  /* 通用纯 Markdown 主题注册表 */
  var MD_THEMES = {};
  var MD_ORDER = [];
  function registerMdTheme(def) {
    if (!def.source) def.source = "official";
    if (!MD_THEMES[def.id]) MD_ORDER.push(def.id);
    MD_THEMES[def.id] = def;
  }
  function unregisterMdTheme(id) {
    if (!MD_THEMES[id]) return;
    delete MD_THEMES[id];
    MD_ORDER = MD_ORDER.filter(function (k) { return k !== id; });
  }
  function listMdThemes() {
    return MD_ORDER.map(function (id) { return MD_THEMES[id]; });
  }
  function getMdTheme(id) {
    return MD_THEMES[id] || MD_THEMES[MD_ORDER[0]];
  }

  global.WxDom = {
    FONT_SANS: FONT_SANS,
    FONT_MONO: FONT_MONO,
    esc: esc,
    inline: inline,
    wrapLeafRuns: wrapLeafRuns,
    leaf: leaf,
    videoCard: videoCard,
    imagePlaceholder: imagePlaceholder,
    mpProfileSlot: mpProfileSlot,
    copyRichHtml: copyRichHtml,
    addLocalImage: addLocalImage,
    resolveImgSrc: resolveImgSrc,
    countLocalImages: countLocalImages,
    registerMdTheme: registerMdTheme,
    unregisterMdTheme: unregisterMdTheme,
    listMdThemes: listMdThemes,
    getMdTheme: getMdTheme
  };
})(window);
