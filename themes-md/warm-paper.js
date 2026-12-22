/* ============================================================
 * themes-md/warm-paper.js · 暖纸沙龙（轨道 ① 纯 Markdown）
 * 特点：米杏纸面、赤陶琥珀、虚线收口，温润耐读的个人通讯风格。
 * ============================================================ */
(function (global) {
  "use strict";
  var D = global.WxDom;

  var T = {
    ACCENT: "#c2410c",
    BOLD: "#9a3412",
    SOFT: "#fff7ed",
    BORDER: "#fed7aa",
    PAPER: "#fdfbf7",
    INK: "#1c1917",
    TEXT: "#292524",
    MUTED: "#78716c"
  };

  function inlineOpts() {
    return {
      linkColor: T.ACCENT,
      boldColor: T.BOLD,
      mutedColor: T.MUTED,
      codeHtml: function (inner) {
        return '<span style="background:' + T.SOFT + ";color:" + T.BOLD +
          ";padding:1px 6px;border-radius:4px;border:1px solid " + T.BORDER +
          ";font-family:" + D.FONT_MONO + ';font-size:13px;">' + inner + "</span>";
      }
    };
  }

  function render(parsed, profile, opts) {
    profile = profile || {};
    opts = opts || {};
    var showCaption = typeof opts.showCaption === "boolean" ? opts.showCaption : true;
    var blocks = parsed.blocks || [];
    var meta = parsed.meta || {};
    var out = [];
    var secNum = 0;

    var account = profile.accountName || "";
    var issue = meta.issue || profile.issueCount || "";
    if (account || issue) {
      var line = account ? (account + (issue ? (" · " + issue) : "")) : issue;
      out.push(
        '<section style="margin:0 0 22px;text-align:center;">' +
        '<span style="display:inline-block;padding:3px 12px;border-radius:999px;background:' +
        T.SOFT + ";border:1px solid " + T.BORDER + ";color:" + T.ACCENT +
        ';font-size:11.5px;font-weight:700;letter-spacing:1px;">' +
        '<span leaf="">' + D.esc(line, false) + "</span></span></section>"
      );
    }

    blocks.forEach(function (b) {
      var t = b.type;
      if (t === "lead") {
        out.push(
          '<section style="margin:4px 0 24px;padding:18px 20px;background:' + T.SOFT +
          ";border:1px solid " + T.BORDER + ';border-radius:12px;box-sizing:border-box;">' +
          '<p style="margin:0 0 8px;font-size:10.5px;font-weight:700;letter-spacing:1.2px;color:' + T.ACCENT + ';">' +
          '<span leaf="">✦ 导读</span></p>' +
          '<p style="margin:0;font-size:15.5px;font-weight:700;line-height:1.85;color:' + T.INK + ';text-align:justify;">' +
          '<span leaf="">' + D.esc(b.text, false) + "</span></p></section>"
        );
      } else if (t === "section") {
        secNum += 1;
        var numStr = (secNum < 10 ? "0" : "") + secNum;
        out.push(
          '<section style="margin:40px 0 18px;padding-bottom:12px;border-bottom:1px dashed ' + T.BORDER + ';">' +
          '<section style="display:flex;align-items:flex-start;gap:12px;">' +
          '<section style="flex-shrink:0;width:28px;height:28px;border-radius:8px;background:' + T.ACCENT +
          ';text-align:center;line-height:28px;margin-top:2px;">' +
          '<span style="font-size:12.5px;font-weight:800;color:#ffffff;">' + numStr + "</span></section>" +
          '<section style="flex:1;min-width:0;"><p style="margin:0;font-size:18.5px;font-weight:800;line-height:1.5;color:' + T.INK + ';">' +
          '<span leaf="">' + D.esc(b.title, false) + "</span></p></section></section></section>"
        );
      } else if (t === "sub") {
        out.push(
          '<section style="margin:24px 0 10px;"><p style="margin:0;font-size:16px;font-weight:800;color:' + T.BOLD + ';">' +
          '<span leaf="">' + D.esc(b.title, false) + "</span></p></section>"
        );
      } else if (t === "para") {
        out.push(
          '<section style="margin-top:18px;"><p style="margin:0;font-size:15px;line-height:1.92;' +
          "text-align:justify;color:" + T.TEXT + ';">' + D.leaf(b.text, inlineOpts()) + "</p></section>"
        );
      } else if (t === "bullet_list") {
        var rows = b.items.map(function (it, j) {
          return '<p style="margin:0;padding:' +
            (j === 0 ? "0 0 10px" : (j === b.items.length - 1 ? "10px 0 0" : "10px 0")) +
            ";font-size:15px;line-height:1.85;text-align:justify;color:" + T.TEXT + ";" +
            (j < b.items.length - 1 ? ("border-bottom:1px dashed " + T.BORDER + ";") : "") + '">' +
            D.leaf("• " + it, inlineOpts()) + "</p>";
        }).join("");
        out.push(
          '<section style="margin:18px 0;padding:14px 16px;background:' + T.SOFT +
          ";border:1px solid " + T.BORDER + ';border-radius:10px;">' + rows + "</section>"
        );
      } else if (t === "ordered_list") {
        var oRows = b.items.map(function (it, j) {
          return '<p style="margin:' + (j < b.items.length - 1 ? "0 0 10px" : "0") +
            ";font-size:15px;line-height:1.85;text-align:justify;color:" + T.TEXT + ';">' +
            '<span style="color:' + T.ACCENT + ';font-weight:700;margin-right:6px;">' + D.esc(it.num, false) + ".</span>" +
            D.leaf(it.text, inlineOpts()) + "</p>";
        }).join("");
        out.push('<section style="margin:18px 0;">' + oRows + "</section>");
      } else if (t === "code") {
        out.push(
          '<section style="margin:18px 0;padding:12px 14px;background:' + T.SOFT +
          ";border:1px solid " + T.BORDER + ';border-radius:10px;">' +
          '<p style="margin:0;font-family:' + D.FONT_MONO + ';font-size:13px;line-height:1.75;color:#431407;white-space:pre-wrap;word-break:break-word;">' +
          '<span leaf="">' + D.esc(b.code, false) + "</span></p></section>"
        );
      } else if (t === "quote") {
        var qb = b.paras.map(function (p, j) {
          return '<p style="margin:' + (j < b.paras.length - 1 ? "0 0 7px" : "0") +
            ";font-size:14.5px;line-height:1.85;color:" + T.MUTED + ';">' + D.leaf(p, inlineOpts()) + "</p>";
        }).join("");
        out.push(
          '<section style="margin:18px 0;padding:12px 16px;background:' + T.SOFT +
          ";border-left:3px solid " + T.ACCENT + ';border-radius:0 8px 8px 0;">' + qb + "</section>"
        );
      } else if (t === "table") {
        var ths = b.headers.map(function (h) {
          return '<th style="padding:8px 10px;background:' + T.SOFT + ";color:" + T.BOLD +
            ";font-size:13px;font-weight:700;text-align:left;border:1px solid " + T.BORDER + ';">' +
            D.leaf(h, inlineOpts()) + "</th>";
        }).join("");
        var trs = b.rows.map(function (r) {
          return "<tr>" + r.map(function (c) {
            return '<td style="padding:7px 10px;font-size:13px;color:' + T.TEXT +
              ";border:1px solid " + T.BORDER + ';background:#ffffff;">' + D.leaf(c, inlineOpts()) + "</td>";
          }).join("") + "</tr>";
        }).join("");
        out.push('<section style="margin:18px 0;overflow-x:auto;"><table style="width:100%;border-collapse:collapse;">' +
          "<thead><tr>" + ths + "</tr></thead><tbody>" + trs + "</tbody></table></section>");
      } else if (t === "image") {
        var cap = (showCaption && b.alt)
          ? '<figcaption style="margin-top:8px;font-size:12px;color:' + T.MUTED + ';text-align:center;">' +
            '<span leaf="">' + D.esc(b.alt, false) + "</span></figcaption>"
          : "";
        out.push(
          '<section style="margin:22px 0;"><figure style="margin:0;">' +
          '<section style="border:1px solid ' + T.BORDER + ';border-radius:10px;padding:5px;background:#fff;overflow:hidden;">' +
          '<img src="' + D.esc(D.resolveImgSrc(b.src), true) +
          '" style="max-width:100%;width:100%;height:auto;display:block;border-radius:6px;" /></section>' +
          cap + "</figure></section>"
        );
      } else if (t === "image_placeholder") {
        out.push(D.imagePlaceholder({
          title: b.title, desc: b.desc, accent: T.ACCENT, soft: T.SOFT, border: T.BORDER,
          muted: T.MUTED, radius: "10px", mb: "20px", showCaption: showCaption
        }));
      } else if (t === "video") {
        out.push(D.videoCard({
          title: b.title, desc: b.desc, border: T.BORDER, ink: T.INK, muted: T.MUTED,
          mb: "20px", inlineOpts: inlineOpts()
        }));
      } else if (t === "closing_note") {
        out.push(
          '<section style="margin:26px 0 16px;padding:14px 16px;background:' + T.SOFT +
          ";border:1px solid " + T.BORDER + ';border-radius:10px;">' +
          '<p style="margin:0;font-size:14px;line-height:1.85;color:' + T.BOLD + ';text-align:center;">' +
          '<span leaf="">' + D.esc(b.text, false) + "</span></p></section>"
        );
      } else if (t === "hr") {
        out.push('<section style="margin:24px auto;width:56px;height:2px;background:' + T.BORDER + ';"><span leaf="">&nbsp;</span></section>');
      }
    });

    if (opts.showFooter !== false) {
      out.push(
        '<section style="margin:30px 0 8px;text-align:center;">' +
        '<span style="font-size:11px;letter-spacing:2px;color:' + T.ACCENT + ';font-weight:700;">' +
        '<span leaf="">— FIN —</span></span></section>'
      );
    }

    return '<section style="max-width:677px;margin:0 auto;padding:18px 18px 26px;box-sizing:border-box;' +
      "background:" + T.PAPER + ";color:" + T.TEXT + ";font-family:" + D.FONT_SANS + ';line-height:1.75;">' +
      out.join("") + "</section>";
  }

  D.registerMdTheme({
    id: "warm-paper",
    label: "暖纸沙龙",
    desc: "米杏纸面、赤陶琥珀、虚线收口，温润耐读的通讯感",
    accent: T.ACCENT,
    pageBg: T.PAPER,
    slots: { header: "issue_line", footer: "end_line", caption: true },
    render: render
  });
})(window);
