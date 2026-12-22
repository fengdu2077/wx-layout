/* ============================================================
 * themes-md/emerald-lab.js · 森系实验室（轨道 ① 纯 Markdown）
 * 特点：翠绿主色 + 深色终端代码块，专为开源项目与硬核科技实测设计。
 * ============================================================ */
(function (global) {
  "use strict";
  var D = global.WxDom;

  var T = {
    ACCENT: "#047857",
    BOLD: "#065f46",
    SOFT: "#ecfdf5",
    CARD: "#f0fdf4",
    BORDER: "#a7f3d0",
    INK: "#0f172a",
    TEXT: "#1f2937",
    MUTED: "#6b7280"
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
    var out = [];
    var secNum = 0;

    blocks.forEach(function (b) {
      var t = b.type;
      if (t === "lead") {
        out.push(
          '<section style="margin:6px 0 24px;padding:16px 18px;background:' + T.SOFT +
          ";border:1px solid " + T.BORDER + ";border-left:4px solid " + T.ACCENT + ';border-radius:10px;">' +
          '<p style="margin:0 0 8px;font-family:' + D.FONT_MONO + ';font-size:10px;font-weight:800;letter-spacing:1.2px;color:' + T.ACCENT + ';">' +
          '<span leaf="">LAB BRIEF</span></p>' +
          '<p style="margin:0;font-size:15.5px;font-weight:700;line-height:1.75;color:' + T.INK + ';">' +
          '<span leaf="">' + D.esc(b.text, false) + "</span></p></section>"
        );
      } else if (t === "section") {
        secNum += 1;
        var numStr = (secNum < 10 ? "0" : "") + secNum;
        out.push(
          '<section style="margin:42px 0 18px;padding:12px 14px;background:' + T.SOFT +
          ";border-left:4px solid " + T.ACCENT + ';border-radius:0 10px 10px 0;">' +
          '<p style="margin:0 0 4px;font-family:' + D.FONT_MONO + ';font-size:11px;font-weight:800;letter-spacing:1px;color:' + T.ACCENT + ';">' +
          '<span leaf="">[ ' + numStr + " ]</span></p>" +
          '<p style="margin:0;font-size:18.5px;font-weight:800;line-height:1.45;color:' + T.INK + ';word-break:break-word;">' +
          '<span leaf="">' + D.esc(b.title, false) + "</span></p></section>"
        );
      } else if (t === "sub") {
        out.push(
          '<section style="margin:24px 0 10px;"><p style="margin:0;font-size:15.5px;font-weight:800;color:' + T.BOLD + ';">' +
          '<span style="color:' + T.ACCENT + ';margin-right:6px;">▸</span>' +
          '<span leaf="">' + D.esc(b.title, false) + "</span></p></section>"
        );
      } else if (t === "para") {
        out.push(
          '<section style="margin-top:16px;"><p style="margin:0;font-size:15px;line-height:1.9;' +
          "text-align:justify;color:" + T.TEXT + ';">' + D.leaf(b.text, inlineOpts()) + "</p></section>"
        );
      } else if (t === "bullet_list") {
        var rows = b.items.map(function (it, j) {
          return '<p style="margin:' + (j < b.items.length - 1 ? "0 0 10px" : "0") +
            ";font-size:15px;line-height:1.85;text-align:justify;color:" + T.TEXT + ';">' +
            D.leaf("▸ " + it, inlineOpts()) + "</p>";
        }).join("");
        out.push(
          '<section style="margin:18px 0;padding:14px 16px;background:' + T.CARD +
          ";border:1px solid " + T.BORDER + ';border-radius:10px;">' + rows + "</section>"
        );
      } else if (t === "ordered_list") {
        var oRows = b.items.map(function (it, j) {
          return '<p style="margin:' + (j < b.items.length - 1 ? "0 0 10px" : "0") +
            ";font-size:15px;line-height:1.85;text-align:justify;color:" + T.TEXT + ';">' +
            '<span style="font-family:' + D.FONT_MONO + ";color:" + T.ACCENT + ';font-weight:700;margin-right:6px;">' +
            D.esc(it.num, false) + ".</span>" + D.leaf(it.text, inlineOpts()) + "</p>";
        }).join("");
        out.push('<section style="margin:16px 0;">' + oRows + "</section>");
      } else if (t === "code") {
        var lbl = (!b.lang || b.lang === "text" || b.lang === "txt") ? "TERMINAL / PROMPT" : b.lang.toUpperCase();
        var dots =
          '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ef4444;margin-right:5px;"><span leaf="">&nbsp;</span></span>' +
          '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#f59e0b;margin-right:5px;"><span leaf="">&nbsp;</span></span>' +
          '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#10b981;margin-right:10px;"><span leaf="">&nbsp;</span></span>';
        out.push(
          '<section style="margin:18px 0;border-radius:10px;overflow:hidden;background:#0f172a;">' +
          '<section style="padding:8px 14px;background:#1e293b;display:flex;align-items:center;">' +
          dots + '<span style="font-family:' + D.FONT_MONO + ';font-size:10px;font-weight:700;letter-spacing:1px;color:#94a3b8;">' +
          '<span leaf="">' + D.esc(lbl, false) + "</span></span></section>" +
          '<section style="padding:13px 16px;"><p style="margin:0;font-family:' + D.FONT_MONO +
          ';font-size:13px;line-height:1.75;color:#e2e8f0;white-space:pre-wrap;word-break:break-word;">' +
          '<span leaf="">' + D.esc(b.code, false) + "</span></p></section></section>"
        );
      } else if (t === "quote") {
        var qb = b.paras.map(function (p, j) {
          return '<p style="margin:' + (j < b.paras.length - 1 ? "0 0 7px" : "0") +
            ";font-size:14.5px;line-height:1.85;color:" + T.TEXT + ';">' + D.leaf(p, inlineOpts()) + "</p>";
        }).join("");
        out.push(
          '<section style="margin:18px 0;padding:12px 14px;background:' + T.CARD +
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
              ";border:1px solid " + T.BORDER + ';">' + D.leaf(c, inlineOpts()) + "</td>";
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
        out.push('<section style="margin:24px 0;height:1px;background:' + T.BORDER + ';"><span leaf="">&nbsp;</span></section>');
      }
    });

    if (opts.showFooter !== false) {
      out.push(
        '<section style="margin:30px 0 8px;display:flex;align-items:center;gap:12px;">' +
        '<span style="height:1px;background:' + T.BORDER + ';flex:1;display:inline-block;"><span leaf="">&nbsp;</span></span>' +
        '<span style="font-family:' + D.FONT_MONO + ";font-size:10px;font-weight:800;letter-spacing:1.8px;color:" + T.ACCENT + ';">' +
        '<span leaf="">END</span></span>' +
        '<span style="height:1px;background:' + T.BORDER + ';flex:1;display:inline-block;"><span leaf="">&nbsp;</span></span></section>'
      );
    }

    return '<section style="max-width:677px;margin:0 auto;padding:16px 18px 24px;box-sizing:border-box;' +
      "background:#ffffff;color:" + T.TEXT + ";font-family:" + D.FONT_SANS + ';line-height:1.75;">' +
      out.join("") + "</section>";
  }

  D.registerMdTheme({
    id: "emerald-lab",
    label: "森系实验室",
    desc: "森林翠绿 + 深色终端代码块，适合开源拆解与硬核实测",
    accent: T.ACCENT,
    pageBg: "#ffffff",
    slots: { header: "none", footer: "end_line", caption: true },
    render: render
  });
})(window);
