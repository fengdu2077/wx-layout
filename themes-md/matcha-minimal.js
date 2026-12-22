/* ============================================================
 * themes-md/matcha-minimal.js · 抹茶轻盈风（轨道 ① 纯 Markdown）
 * 设计灵感：洛洛AI说 MHTML 实测提取（三档宽度 + 嫩绿荧光笔 + 大斜体纯CSS数字）
 * 特点：极简无框、轻松松弛；无刊头大卡片（仅顶部一行原创计数）；默认不显示图注。
 * ============================================================ */
(function (global) {
  "use strict";
  var D = global.WxDom;

  var T = {
    GREEN_NUM: "#98d291",
    GREEN_IP: "#9fcb8c",
    GREEN_HL: "#ddf7cb",
    GREEN_SOFT: "#f6fcf2",
    GREEN_BORDER: "#c5e8ae",
    INK: "#000000",
    ROOT_TEXT: "#3e3e3e",
    MUTED: "#526f48",
    LINK: "#2e6b21"
  };

  function inlineOpts() {
    return {
      linkColor: T.LINK,
      mutedColor: T.MUTED,
      boldHtml: function (inner) {
        return '<span style="background-color:' + T.GREEN_HL +
          ';padding:1px 4px;border-radius:3px;box-sizing:border-box;">' + inner + "</span>";
      },
      codeHtml: function (inner) {
        return '<span style="background:' + T.GREEN_SOFT + ";border:1px solid " + T.GREEN_BORDER +
          ';color:' + T.LINK + ";padding:0 5px;border-radius:3px;font-family:" + D.FONT_MONO +
          ';font-size:13.5px;">' + inner + "</span>";
      }
    };
  }

  function render(parsed, profile, opts) {
    profile = profile || {};
    opts = opts || {};
    var showCaption = typeof opts.showCaption === "boolean" ? opts.showCaption : false;
    var blocks = parsed.blocks || [];
    var meta = parsed.meta || {};
    var out = [];
    var secNum = 0;
    var mb = "22px";
    var lh = "1.76";
    var ls = "0.9px";
    var padX = "12px";

    // 顶部极简一行（slots.header = "issue_line"）
    var account = profile.accountName || "";
    var issue = meta.issue || profile.issueCount || "";
    if (account || issue) {
      var line = account
        ? (account + (issue ? (" · " + issue) : ""))
        : issue;
      out.push(
        '<section style="margin:0 0 24px;text-align:center;box-sizing:border-box;">' +
        '<span style="display:inline-block;padding:2px 11px;border-radius:4px;' +
        "background-color:" + T.GREEN_HL + ";color:" + T.MUTED +
        ';font-size:12px;letter-spacing:1px;">' +
        '<span leaf="">' + D.esc(line, false) + "</span></span></section>"
      );
    }

    blocks.forEach(function (b) {
      var t = b.type;
      if (t === "lead") {
        out.push(
          '<section style="margin:0 0 ' + mb + ';box-sizing:border-box;">' +
          '<section style="color:' + T.INK + ";letter-spacing:" + ls + ";padding:0 " + padX + ';box-sizing:border-box;">' +
          '<p style="margin:0;padding:0;line-height:' + lh + ';text-align:justify;box-sizing:border-box;">' +
          '<span style="background-color:' + T.GREEN_HL + ';padding:1px 4px;border-radius:3px;box-sizing:border-box;">' +
          '<span leaf="">' + D.esc(b.text, false) + "</span></span></p></section></section>"
        );
      } else if (t === "section") {
        secNum += 1;
        var numStr = (secNum < 10 ? "0" : "") + secNum;
        var isShort = b.title.length <= 10;
        out.push(
          '<section style="text-align:center;margin-top:34px;margin-bottom:8px;line-height:1;box-sizing:border-box;">' +
          '<p style="margin:0;font-size:48px;font-weight:800;font-style:italic;color:' + T.GREEN_NUM +
          ";line-height:1.1;letter-spacing:2px;font-family:" + D.FONT_SANS + ';">' +
          '<span leaf="">' + numStr + "</span></p></section>" +
          '<section style="margin:0 0 22px;padding:0 ' + padX + ';box-sizing:border-box;">' +
          '<p style="margin:0;text-align:' + (isShort ? "center" : "left") + ";font-size:" +
          (isShort ? "20px" : "18px") + ";font-weight:700;color:" + T.INK +
          ";line-height:1.55;letter-spacing:" + ls + ';">' +
          '<span leaf="">' + D.esc(b.title, false) + "</span></p></section>"
        );
      } else if (t === "sub") {
        out.push(
          '<section style="margin:0 0 ' + mb + ';box-sizing:border-box;">' +
          '<section style="color:' + T.INK + ";letter-spacing:" + ls + ";padding:0 " + padX + ';box-sizing:border-box;">' +
          '<p style="margin:0;padding:0;box-sizing:border-box;"><strong>' +
          '<span leaf="">' + D.esc(b.title, false) + "</span></strong></p></section></section>"
        );
      } else if (t === "para") {
        out.push(
          '<section style="margin:0 0 ' + mb + ';box-sizing:border-box;">' +
          '<section style="color:' + T.INK + ";letter-spacing:" + ls + ";padding:0 " + padX + ';box-sizing:border-box;">' +
          '<p style="margin:0;padding:0;line-height:' + lh + ';text-align:justify;box-sizing:border-box;">' +
          D.leaf(b.text, inlineOpts()) + "</p></section></section>"
        );
      } else if (t === "bullet_list") {
        var rows = b.items.map(function (it, j) {
          return '<p style="margin:' + (j < b.items.length - 1 ? "0 0 12px" : "0") +
            ";padding:0;line-height:" + lh + ';text-align:justify;">' +
            D.leaf("• " + it, inlineOpts()) + "</p>";
        }).join("");
        out.push(
          '<section style="margin:0 0 ' + mb + ";color:" + T.INK + ";letter-spacing:" + ls +
          ";padding:0 " + padX + ';box-sizing:border-box;">' + rows + "</section>"
        );
      } else if (t === "ordered_list") {
        var oRows = b.items.map(function (it, j) {
          return '<p style="margin:' + (j < b.items.length - 1 ? "0 0 10px" : "0") +
            ";padding:0;line-height:" + lh + ';text-align:justify;">' +
            '<span style="color:' + T.LINK + ';font-weight:700;margin-right:6px;">' + D.esc(it.num, false) + ".</span>" +
            D.leaf(it.text, inlineOpts()) + "</p>";
        }).join("");
        out.push(
          '<section style="margin:0 0 ' + mb + ";color:" + T.INK + ";letter-spacing:" + ls +
          ";padding:0 " + padX + ';box-sizing:border-box;">' + oRows + "</section>"
        );
      } else if (t === "code") {
        out.push(
          '<section style="margin:0 ' + padX + " " + mb + ";padding:11px 14px;border-left:3px solid " +
          T.GREEN_NUM + ";background:" + T.GREEN_SOFT + ';box-sizing:border-box;">' +
          '<p style="margin:0;font-family:' + D.FONT_MONO + ";font-size:13.5px;line-height:1.75;color:" +
          T.INK + ';white-space:pre-wrap;word-break:break-word;">' +
          '<span leaf="">' + D.esc(b.code, false) + "</span></p></section>"
        );
      } else if (t === "quote") {
        var qb = b.paras.map(function (p, j) {
          return '<p style="margin:' + (j < b.paras.length - 1 ? "0 0 8px" : "0") +
            ";line-height:" + lh + ";color:" + T.INK + ';">' + D.leaf(p, inlineOpts()) + "</p>";
        }).join("");
        out.push(
          '<section style="margin:0 ' + padX + " " + mb + ";padding:10px 14px;background:" + T.GREEN_SOFT +
          ";border-left:3px solid " + T.GREEN_NUM + ';box-sizing:border-box;">' + qb + "</section>"
        );
      } else if (t === "table") {
        var ths = b.headers.map(function (h) {
          return '<th style="padding:8px 10px;background:' + T.GREEN_HL + ";color:" + T.INK +
            ";font-size:13px;font-weight:700;text-align:left;border:1px solid " + T.GREEN_BORDER + ';">' +
            D.leaf(h, inlineOpts()) + "</th>";
        }).join("");
        var trs = b.rows.map(function (r) {
          return "<tr>" + r.map(function (c) {
            return '<td style="padding:7px 10px;font-size:13px;color:' + T.INK +
              ";border:1px solid " + T.GREEN_BORDER + ';background:#ffffff;">' +
              D.leaf(c, inlineOpts()) + "</td>";
          }).join("") + "</tr>";
        }).join("");
        out.push(
          '<section style="margin:0 ' + padX + " " + mb + ';overflow-x:auto;box-sizing:border-box;">' +
          '<table style="width:100%;border-collapse:collapse;"><thead><tr>' + ths +
          "</tr></thead><tbody>" + trs + "</tbody></table></section>"
        );
      } else if (t === "image") {
        var src = D.resolveImgSrc(b.src);
        var cap = (showCaption && b.alt)
          ? '<p style="margin:7px 24px 0;font-size:12px;color:' + T.MUTED +
            ';text-align:center;line-height:1.5;letter-spacing:0.4px;"><span leaf="">' +
            D.esc(b.alt, false) + "</span></p>"
          : "";
        out.push(
          '<section style="text-align:center;margin:0 0 ' + mb + ';line-height:0;box-sizing:border-box;">' +
          '<section style="max-width:100%;vertical-align:middle;display:inline-block;line-height:0;' +
          "border:3px solid " + T.GREEN_HL + ';border-radius:4px;width:90%;overflow:hidden;box-sizing:border-box;">' +
          '<img src="' + D.esc(src, true) +
          '" style="vertical-align:middle;max-width:100%;width:100%;height:auto;display:block;" />' +
          "</section>" + cap + "</section>"
        );
      } else if (t === "image_placeholder") {
        out.push(D.imagePlaceholder({
          title: b.title,
          desc: b.desc,
          accent: T.MUTED,
          soft: T.GREEN_SOFT,
          border: T.GREEN_HL,
          muted: T.MUTED,
          width: "90%",
          borderWidth: "3px",
          borderStyle: "solid",
          radius: "4px",
          mb: mb,
          showCaption: showCaption
        }));
      } else if (t === "video") {
        out.push(D.videoCard({
          title: b.title,
          desc: b.desc,
          fullBleed: true,
          mb: mb,
          muted: T.MUTED,
          showCaption: showCaption
        }));
      } else if (t === "closing_note") {
        out.push(
          '<section style="margin:0 0 ' + mb + ";padding:0 " + padX + ';box-sizing:border-box;">' +
          '<p style="margin:0;font-style:italic;color:' + T.MUTED + ";letter-spacing:" + ls +
          ";line-height:" + lh + ';"><span leaf="">' + D.esc(b.text, false) + "</span></p></section>"
        );
      }
    });

    // 文末：微信官方名片占位（slots.footer = "mp_profile"）
    if (opts.showFooter !== false) {
      out.push(D.mpProfileSlot(profile, { accent: T.GREEN_IP }));
    }

    return '<section style="max-width:677px;margin:0 auto;padding:16px 0 24px;box-sizing:border-box;' +
      "font-style:normal;font-weight:400;text-align:justify;font-size:16px;color:" + T.ROOT_TEXT +
      ";font-family:" + D.FONT_SANS + ';background:#ffffff;">' + out.join("") + "</section>";
  }

  D.registerMdTheme({
    id: "matcha-minimal",
    label: "抹茶轻盈风",
    desc: "洛洛风精炼版：无多余盒子、三档宽度、嫩绿荧光高亮、纯 CSS 斜体章号",
    accent: T.GREEN_NUM,
    pageBg: "#ffffff",
    slots: { header: "issue_line", footer: "mp_profile", caption: false },
    render: render
  });
})(window);
