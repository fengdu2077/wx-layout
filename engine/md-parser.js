/* ============================================================
 * engine/md-parser.js · 纯标准 Markdown 解析器（轨道 ①）
 * 零依赖、与任何写文系统解耦：
 *   - YAML frontmatter（cover / summary / date / issue / author）
 *   - 自动分离开头「# 备选标题... --- # 正文草稿」
 *   - 标准 # / ## / ### / ####、代码块、表格、引用、列表、图片、分隔线
 *   - 可选智能识别：> 【图 X ...】 / > 【视频 ...】 / --- 后的加粗章首句
 * ============================================================ */
(function (global) {
  "use strict";

  var RE_TITLE_SEC = /^#\s*备选标题/;
  var RE_DRAFT_BODY = /^#\s*正文(?:草稿)?\s*$/;
  var RE_HR = /^\s*([-*_])\1{2,}\s*$/;
  var RE_FENCE = /^```([A-Za-z0-9_-]*)\s*$/;
  var RE_HEADING = /^(#{1,6})\s+(.*)$/;
  var RE_IMG = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
  var RE_BULLET = /^\s*[-*]\s+(.*)$/;
  var RE_ORDERED = /^\s*(\d+)[.、]\s+(.*)$/;
  var RE_WHOLE_BOLD = /^\*\*([^*]+)\*\*\s*$/;
  var RE_WHOLE_ITALIC = /^\*([^*\n]+)\*\s*$/;
  var RE_TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;

  function splitVideoFields(body) {
    var m = body.trim().match(/^(\S+)\s+(\d{1,2}:\d{2}(?::\d{2})?)\s*(.*)$/);
    if (m) return { title: m[1] + "（" + m[2] + "）", desc: m[3].trim() };
    return { title: body.trim(), desc: "" };
  }

  function parseMediaPlaceholder(quoteText) {
    var m = quoteText.trim().match(/^【([\s\S]+)】$/);
    if (!m) return null;
    var inner = m[1].replace(/\s+/g, " ").trim();
    var items = [];

    var mBoth = inner.match(/^图\s*(\d+)\s*\+\s*视频\s+(.+)$/);
    if (mBoth) {
      var vf = splitVideoFields(mBoth[2]);
      items.push({ type: "image_placeholder", title: "图 " + mBoth[1], desc: vf.desc || vf.title });
      items.push({ type: "video", title: vf.title, desc: vf.desc });
      return items;
    }

    var pairRe = /《([^》]+)》\s*(\d{1,2}:\d{2}(?::\d{2})?)?/g;
    var pairs = [], pm;
    while ((pm = pairRe.exec(inner)) !== null) {
      pairs.push({ title: pm[1], dur: pm[2] || "" });
    }
    if (inner.indexOf("视频") === 0 && pairs.length >= 2) {
      pairs.forEach(function (p, idx) {
        items.push({
          type: "video",
          title: "视频 " + (idx + 1) + "｜《" + p.title + "》" + (p.dur ? "（" + p.dur + "）" : ""),
          desc: "成品视频对照（请在公众号后台插入对应视频）"
        });
      });
      return items;
    }

    if (inner.indexOf("视频") === 0) {
      var sv = splitVideoFields(inner.slice(2));
      items.push({ type: "video", title: sv.title, desc: sv.desc });
      return items;
    }

    var mPic = inner.match(/^图\s*(\d+)\s*(.*)$/);
    if (mPic) {
      items.push({ type: "image_placeholder", title: "图 " + mPic[1], desc: mPic[2].trim() });
      return items;
    }
    return null;
  }

  function parseTableRow(line) {
    var s = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return s.split("|").map(function (c) { return c.trim(); });
  }

  function parseFrontmatter(lines) {
    var meta = {};
    if (!lines.length || lines[0].trim() !== "---") return { meta: meta, rest: lines };
    var end = -1;
    for (var i = 1; i < Math.min(lines.length, 30); i++) {
      if (lines[i].trim() === "---") { end = i; break; }
    }
    if (end < 0) return { meta: meta, rest: lines };
    for (var j = 1; j < end; j++) {
      var m = lines[j].match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (m) meta[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, "");
    }
    return { meta: meta, rest: lines.slice(end + 1) };
  }

  function parseMarkdown(mdText, opts) {
    opts = opts || {};
    var smartMedia = opts.smartMedia !== false;
    var promoteBoldSection = opts.promoteBoldSection !== false;

    var rawLines = String(mdText || "").replace(/\r\n/g, "\n").split("\n");
    var fm = parseFrontmatter(rawLines);
    var meta = fm.meta;
    var lines = fm.rest;

    // 剥离开头「# 备选标题 ... --- # 正文草稿」
    var titleCandidates = [];
    if (lines.length && RE_TITLE_SEC.test(lines[0].trim())) {
      for (var k = 0; k < lines.length; k++) {
        if (RE_DRAFT_BODY.test(lines[k].trim())) {
          for (var h = 0; h < k; h++) {
            var om = lines[h].trim().match(RE_ORDERED);
            if (om) {
              titleCandidates.push(om[2].replace(/^\*\*|\*\*$/g, "").trim());
            }
          }
          lines = lines.slice(k + 1);
          break;
        }
      }
    }

    var blocks = [];
    var i = 0, n = lines.length;
    var afterHr = false;
    var firstParaSeen = false;

    while (i < n) {
      var raw = lines[i];
      var s = raw.trim();
      if (!s) { i++; continue; }

      if (RE_HR.test(s)) {
        afterHr = true;
        blocks.push({ type: "hr" });
        i++;
        continue;
      }

      var fmMatch = s.match(RE_FENCE);
      if (fmMatch) {
        var lang = fmMatch[1] || "text";
        var codeLines = [];
        i++;
        while (i < n && lines[i].trim().indexOf("```") !== 0) {
          codeLines.push(lines[i]);
          i++;
        }
        if (i < n) i++;
        blocks.push({ type: "code", lang: lang, code: codeLines.join("\n") });
        afterHr = false;
        continue;
      }

      // GFM 表格
      if (s.indexOf("|") >= 0 && i + 1 < n && RE_TABLE_SEP.test(lines[i + 1])) {
        var headers = parseTableRow(s);
        i += 2;
        var rows = [];
        while (i < n && lines[i].trim() && lines[i].indexOf("|") >= 0) {
          rows.push(parseTableRow(lines[i]));
          i++;
        }
        blocks.push({ type: "table", headers: headers, rows: rows });
        afterHr = false;
        continue;
      }

      var hm = s.match(RE_HEADING);
      if (hm) {
        var lvl = hm[1].length;
        var txt = hm[2].trim();
        blocks.push({ type: lvl <= 2 ? "section" : "sub", level: lvl, title: txt });
        afterHr = false;
        i++;
        continue;
      }

      var im = s.match(RE_IMG);
      if (im) {
        blocks.push({ type: "image", alt: im[1].trim(), src: im[2].trim() });
        afterHr = false;
        i++;
        continue;
      }

      if (s.charAt(0) === ">") {
        var qLines = [];
        while (i < n && lines[i].trim().charAt(0) === ">") {
          qLines.push(lines[i].replace(/^\s*>\s?/, "").trim());
          i++;
        }
        var qText = qLines.filter(Boolean).join(" ");
        var media = smartMedia ? parseMediaPlaceholder(qText) : null;
        if (media) {
          media.forEach(function (it) { blocks.push(it); });
        } else {
          blocks.push({ type: "quote", paras: qLines.filter(Boolean) });
        }
        afterHr = false;
        continue;
      }

      if (RE_BULLET.test(raw)) {
        var bItems = [];
        while (i < n && RE_BULLET.test(lines[i])) {
          bItems.push(lines[i].match(RE_BULLET)[1].trim());
          i++;
        }
        blocks.push({ type: "bullet_list", items: bItems });
        afterHr = false;
        continue;
      }

      if (RE_ORDERED.test(raw)) {
        var oItems = [];
        while (i < n && RE_ORDERED.test(lines[i])) {
          var om2 = lines[i].match(RE_ORDERED);
          oItems.push({ num: om2[1], text: om2[2].trim() });
          i++;
        }
        blocks.push({ type: "ordered_list", items: oItems });
        afterHr = false;
        continue;
      }

      // 普通段落
      var pLines = [];
      while (i < n) {
        var cur = lines[i], cs = cur.trim();
        if (!cs || RE_HR.test(cs) || RE_FENCE.test(cs) || RE_HEADING.test(cs) ||
            RE_IMG.test(cs) || cs.charAt(0) === ">" || RE_BULLET.test(cur) ||
            RE_ORDERED.test(cur) || (cs.indexOf("|") >= 0 && i + 1 < n && RE_TABLE_SEP.test(lines[i + 1]))) {
          break;
        }
        pLines.push(cs);
        i++;
      }
      var pText = pLines.join(" ");
      var bm = pText.match(RE_WHOLE_BOLD);
      var itm = pText.match(RE_WHOLE_ITALIC);

      if (!firstParaSeen && bm) {
        blocks.push({ type: "lead", text: bm[1].trim() });
        firstParaSeen = true;
        afterHr = false;
        continue;
      }
      firstParaSeen = true;

      if (promoteBoldSection && afterHr && bm && bm[1].length <= 60) {
        if (blocks.length && blocks[blocks.length - 1].type === "hr") blocks.pop();
        blocks.push({ type: "section", level: 2, title: bm[1].trim().replace(/。$/, "") });
        afterHr = false;
        continue;
      }

      if (itm) {
        if (blocks.length && blocks[blocks.length - 1].type === "hr") blocks.pop();
        blocks.push({ type: "closing_note", text: itm[1].trim() });
        afterHr = false;
        continue;
      }

      blocks.push({ type: "para", text: pText });
      afterHr = false;
    }

    return { meta: meta, titleCandidates: titleCandidates, blocks: blocks };
  }

  global.WxMd = { parse: parseMarkdown };
})(window);
