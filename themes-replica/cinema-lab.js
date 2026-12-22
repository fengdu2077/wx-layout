/* ============================================================
 * themes-replica/cinema-lab.js · 影院实测风（复刻自摸鱼小李，轨道 ② :::模块）
 * 实测来源：_archive/analysis/target.mhtml（tools/extract_mhtml.py 抽取）
 * 原文链接：https://mp.weixin.qq.com/s/rS5Bt4XsxFyz1uyEq3JQGw
 *
 * 说明：复刻原文约 80% 最具辨识度的纯 HTML/CSS 静态骨架；
 *       原文 16 个 SMIL 动态 SVG / 交互盲测卡片 / iframe 彩蛋已降级为静态组件。
 *
 * 行内标记：
 *   **词**     浅灰胶囊高亮（#f3f4f6 底 + #111827 字）
 *   __词__     锐利黑下划线（border-bottom: 1px solid #111827）
 *   ^^30|秒^^  大号数字（16px #111827）+ 小灰单位（11px #9ca3af）
 *   [文](url)  翠绿下划线链接（#0da77d）
 *
 * 支持模块（ROLES）：
 *   para    普通段落 / `- ` 列表
 *   part    :::part CASE 01|标题         （黑底胶囊 + 翠绿点 + 标题）
 *   sub     :::sub 标题  或  :::sub 标签名|标签值|标题 （双格参数标签 + 标题）
 *   shot    :::shot 图片地址|浏览器标题栏  （Mac 三圆点浏览器窗口截图卡）
 *   video   :::video 标题|模型或参数|时长  （深黑 #0f1115 摄影机 CAM A 监视器框）
 *   code    :::code 标题（容器）          （灰底 PROMPT 提示词可滑动卡）
 *   quote   :::quote 词头（容器）          （术语解释微卡，12px #6b7280）
 *   compare :::compare 盲测标题（容器）    （静态 A/B 盲测对比卡）
 *   end     :::end
 * ============================================================ */
(function (global) {
  "use strict";

  var THEME = {
    name: "cinema-lab",
    label: "影院实测",
    version: "1.0",
    desc: "复刻自摸鱼小李：CAM A 监视器视频框 + Mac 浏览器截图卡 + PROMPT 滑动卡",
    containers: ["compare"],
    slots: { header: "none", footer: "end_line", caption: true },
    tokens: {
      BLUE: "#0da77d",
      INK: "#111827",
      BOLD_INK: "#111827",
      TEXT: "#374151",
      MUTED: "#9ca3af",
      SUB_MUTED: "#6b7280",
      CAM_BG: "#0f1115",
      CARD_BG: "#f3f4f6",
      BORDER: "#e5e7eb",
      DOT_GRAY: "#d1d5db",
      PAGE_BG: "#ffffff",
      FONT: "'PingFang SC',-apple-system,BlinkMacSystemFont,'Hiragino Sans GB','Microsoft YaHei',sans-serif",
      MONO: "Menlo,'SF Mono',Consolas,'Courier New',monospace"
    }
  };

  function cinemaInline(text, c) {
    var t = c.t;
    var s = global.WxDom.esc(text, false);
    var stash = {};
    var seq = 0;
    function keep(frag) {
      var k = "\x00C" + (seq++) + "\x00";
      stash[k] = frag;
      return k;
    }

    // 1. 链接
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (_, lbl, url) {
      return keep(
        '<a href="' + global.WxDom.esc(url, true) + '" style="color:' + t.BLUE +
        ';text-decoration:underline;word-break:break-all;">' + lbl + "</a>"
      );
    });
    // 2. 大号数字 + 小灰单位：^^30|秒^^
    s = s.replace(/\^\^([^|^]+)\|([^^]+)\^\^/g, function (_, num, unit) {
      return keep(
        '<span style="margin:0 3px;white-space:nowrap;">' +
        '<span style="font-size:16px;font-weight:700;color:' + t.INK + ';letter-spacing:0.3px;">' + num + "</span>" +
        '<span style="font-size:11px;color:' + t.MUTED + ';margin-left:1px;">' + unit + "</span></span>"
      );
    });
    // 3. 锐利黑下划线：__词__
    s = s.replace(/__([^_]+)__/g, function (_, inner) {
      return keep(
        '<span style="color:' + t.INK + ";border-bottom:1px solid " + t.INK +
        ';padding-bottom:2px;font-weight:600;-webkit-box-decoration-break:clone;box-decoration-break:clone;">' + inner + "</span>"
      );
    });
    // 4. 浅灰底胶囊高亮：**词**（去除 textstyle="" 避免微信剥离 padding/border-radius）
    s = s.replace(/\*\*([^*]+)\*\*/g, function (_, inner) {
      return keep(
        '<span style="color:' + t.INK + ";background:" + t.CARD_BG +
        ';padding:1px 4px;border-radius:3px;font-weight:600;-webkit-box-decoration-break:clone;box-decoration-break:clone;">' + inner + "</span>"
      );
    });
    // 5. 行内代码
    s = s.replace(/`([^`\n]+)`/g, function (_, inner) {
      return keep(
        '<span style="font-family:' + t.MONO + ";font-size:12.5px;color:" + t.INK +
        ";background:" + t.CARD_BG + ';padding:1px 5px;border-radius:3px;">' + inner + "</span>"
      );
    });

    for (var pass = 0; pass < 3; pass++) {
      var changed = false;
      Object.keys(stash).forEach(function (k) {
        if (s.indexOf(k) >= 0) { s = s.split(k).join(stash[k]); changed = true; }
      });
      if (!changed) break;
    }
    return global.WxDom.wrapLeafRuns(s);
  }

  /* 正文段落 / 列表 */
  function renderPara(b, c) {
    var t = c.t;
    var text = (b.bullet ? "· " : "") + (b.fields.text || "");
    return '<section style="padding:0 12px;margin:0 0 16px;box-sizing:border-box;">' +
      '<p style="margin:0;font-size:14px;line-height:1.8;letter-spacing:0.5px;text-align:justify;color:' + t.TEXT + ';">' +
      cinemaInline(text, c) + "</p></section>";
  }

  /* CASE 01 黑底胶囊章节头：:::part CASE 01|标题 */
  function renderPart(b, c) {
    var t = c.t;
    var badge = b.get(0) || "CASE";
    var title = b.get(1) || "";
    return '<section style="padding:0 12px;margin:30px 0 12px;box-sizing:border-box;">' +
      '<section style="display:flex;align-items:center;">' +
      '<section style="flex-shrink:0;background:' + t.INK + ';padding:4px 9px 4px 8px;' +
      'border-radius:12px;display:inline-flex;align-items:center;">' +
      '<span style="display:inline-block;width:6px;height:6px;border-radius:3px;background:' + t.BLUE +
      ';font-size:0;line-height:0;flex-shrink:0;"><span leaf="">&nbsp;</span></span>' +
      '<p style="margin:0 0 0 5px;font-family:' + t.FONT + ';font-size:10px;font-weight:700;' +
      'line-height:1;white-space:nowrap;color:#ffffff;letter-spacing:0.5px;">' +
      '<span leaf="">' + global.WxDom.esc(badge, false) + "</span></p></section>" +
      '<p style="margin:0 0 0 9px;font-size:15px;font-weight:800;color:' + t.INK +
      ';line-height:1.6;letter-spacing:0.5px;flex:1;min-width:0;">' +
      cinemaInline(title, c) + "</p></section></section>";
  }

  /* 双格参数标签 + 小标题：:::sub 标签键|标签值|标题  或  :::sub 标题 */
  function renderSub(b, c) {
    var t = c.t;
    if (b.pos.length >= 3) {
      var k = b.get(0), v = b.get(1), title = b.get(2);
      return '<section style="padding:0 12px;margin:28px 0 12px;box-sizing:border-box;">' +
        '<section style="margin:0 0 6px;">' +
        '<section style="display:inline-flex;align-items:stretch;border:1px solid ' + t.BORDER +
        ';border-radius:4px;overflow:hidden;">' +
        '<p style="margin:0;background:' + t.CARD_BG + ';color:' + t.MUTED +
        ';font-size:10px;line-height:1.2;letter-spacing:0;padding:4px 6px;">' +
        '<span leaf="">' + global.WxDom.esc(k, false) + "</span></p>" +
        '<p style="margin:0;background:#ffffff;color:' + t.INK +
        ';font-size:10px;font-weight:700;line-height:1.2;letter-spacing:0;padding:4px 7px;">' +
        '<span leaf="">' + global.WxDom.esc(v, false) + "</span></p></section></section>" +
        '<p style="margin:0;font-size:15px;font-weight:800;color:' + t.INK +
        ';letter-spacing:0.5px;line-height:1.5;">' + cinemaInline(title, c) + "</p></section>";
    }
    return '<section style="padding:0 12px;margin:26px 0 10px;box-sizing:border-box;">' +
      '<p style="margin:0;font-size:15px;font-weight:800;color:' + t.INK +
      ';letter-spacing:0.5px;line-height:1.5;">' + cinemaInline(b.get(0), c) + "</p></section>";
  }

  /* Mac 三圆点浏览器窗口截图卡：:::shot 图片地址|窗口标题 */
  function renderShot(b, c) {
    var t = c.t;
    var src = c.escAttr(b.get(0));
    var winTitle = b.get(1) || "Preview";
    var dot = function () {
      return '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' +
        t.DOT_GRAY + ';font-size:0;line-height:0;margin-right:5px;flex-shrink:0;"><span leaf="">&nbsp;</span></span>';
    };
    return '<section style="padding:0 12px;margin:16px 0 22px;box-sizing:border-box;">' +
      '<section style="background:' + t.CARD_BG + ";border:1px solid " + t.BORDER +
      ';border-radius:8px;overflow:hidden;box-sizing:border-box;">' +
      '<section style="padding:8px 10px;border-bottom:1px solid ' + t.BORDER +
      ';display:flex;align-items:center;">' + dot() + dot() + dot() +
      '<section style="flex:1;min-width:0;margin-left:5px;background:#ffffff;border-radius:4px;padding:3px 8px;">' +
      '<p style="margin:0;font-family:' + t.MONO + ';font-size:10px;color:' + t.MUTED +
      ';line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
      '<span leaf="">' + global.WxDom.esc(winTitle, false) + "</span></p></section></section>" +
      '<section style="line-height:0;"><img src="' + src +
      '" style="display:block;width:100%;max-width:100%;height:auto;" /></section>' +
      "</section></section>";
  }

  /* 摄影机 CAM A 监视器视频框：:::video 标题或机位信息|时长|LUT标签 */
  function renderVideo(b, c) {
    var t = c.t;
    var meta = b.get(0) || "CAM A · 实拍片段";
    var tc = b.get(1) || "00:00:30";
    var lut = b.get(2) || "LUT · REC709";
    var poster = b.kw && b.kw.poster ? c.escAttr(b.kw.poster) : "";

    var middle;
    if (poster) {
      middle = '<section style="line-height:0;background:#000000;">' +
        '<img src="' + poster + '" style="display:block;width:100%;height:auto;max-width:100%;" /></section>';
    } else {
      middle = '<section style="width:100%;aspect-ratio:16/9;min-height:176px;background:#161920;' +
        'display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;box-sizing:border-box;">' +
        '<p style="margin:0;font-size:13px;font-weight:700;color:#e2e8f0;letter-spacing:0.5px;">▶ 视频位置｜在此插入视频</p>' +
        '<p style="margin:7px 0 0;font-size:11px;line-height:1.6;color:#94a3b8;">将光标放本框，点后台工具栏「视频」从素材库插入</p></section>';
    }

    return '<section style="padding:0 12px;margin:16px 0 22px;box-sizing:border-box;">' +
      '<section style="background:' + t.CAM_BG + ';border-radius:10px;overflow:hidden;padding:0 6px;box-sizing:border-box;">' +
      '<section style="padding:7px 10px;display:flex;align-items:center;">' +
      '<p style="margin:0 10px 0 0;font-family:' + t.MONO + ';font-size:9px;color:#ffffff;letter-spacing:1.5px;line-height:1.4;font-weight:700;flex-shrink:0;">' +
      '<span leaf="">CAM A</span></p>' +
      '<span style="display:inline-block;width:6px;height:6px;border-radius:3px;background:' + t.BLUE +
      ';margin-right:10px;flex-shrink:0;line-height:0;font-size:0;"><span leaf="">&nbsp;</span></span>' +
      '<p style="margin:0;font-family:' + t.MONO + ';font-size:8px;color:' + t.MUTED +
      ';letter-spacing:1.5px;line-height:1.4;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
      '<span leaf="">' + global.WxDom.esc(meta, false) + "</span></p></section>" +
      middle +
      '<section style="padding:7px 10px 8px;display:flex;align-items:center;justify-content:space-between;">' +
      '<p style="margin:0;font-family:' + t.MONO + ';font-size:9px;color:#ffffff;letter-spacing:1.5px;line-height:1.4;">' +
      '<span leaf="">TC ' + global.WxDom.esc(tc, false) + "</span></p>" +
      '<p style="margin:0;font-family:' + t.MONO + ';font-size:8px;color:' + t.CAM_BG +
      ';background:' + t.MUTED + ';padding:2px 6px;border-radius:3px;letter-spacing:1px;line-height:1.4;flex-shrink:0;">' +
      '<span leaf="">' + global.WxDom.esc(lut, false) + "</span></p></section></section></section>";
  }

  /* PROMPT 可滑动提示词卡：:::code 标题 */
  function renderCode(b, c) {
    var t = c.t;
    var title = b.get(0) || "提示词原文";
    var lines = (b.bodyLines || []).map(function (ln) {
      var trimmed = ln.trim();
      if (!trimmed) return '<section style="height:6px;"></section>';
      return '<p style="margin:0 0 8px;font-size:12px;line-height:1.75;color:' + t.TEXT + ';text-align:left;word-break:break-word;">' +
        '<span leaf="">' + global.WxDom.esc(trimmed, false) + "</span></p>";
    }).join("");
    return '<section style="padding:0 12px;margin:22px 0 24px;box-sizing:border-box;">' +
      '<section style="background:' + t.CARD_BG + ";border:1px solid " + t.BORDER +
      ';border-radius:8px;overflow:hidden;box-sizing:border-box;">' +
      '<section style="padding:10px 14px;border-bottom:1px solid ' + t.BORDER +
      ';display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
      '<section style="display:flex;align-items:center;gap:8px;min-width:0;">' +
      '<span style="display:inline-block;background:' + t.INK + ';color:#ffffff;font-size:10px;' +
      'font-weight:700;letter-spacing:1px;padding:2px 6px;border-radius:3px;line-height:1.4;flex-shrink:0;">' +
      '<span leaf="">PROMPT</span></span>' +
      '<p style="margin:0;font-size:13px;font-weight:700;color:' + t.INK + ';line-height:1.4;">' +
      '<span leaf="">' + global.WxDom.esc(title, false) + "</span></p></section>" +
      '<p style="margin:0;font-size:11px;color:' + t.MUTED + ';line-height:1;letter-spacing:0.5px;white-space:nowrap;">' +
      '<span leaf="">上下滑动 ↕</span></p></section>' +
      '<section style="max-height:260px;overflow-y:auto;box-sizing:border-box;padding:14px 16px 8px;">' +
      lines + "</section></section></section>";
  }

  /* 术语微注卡：:::quote 词头 */
  function renderQuote(b, c) {
    var t = c.t;
    var label = b.get(0) || "";
    var paras = (b.fields.paras || []).join(" ");
    var head = label
      ? '<span style="color:' + t.INK + ';font-weight:700;">' + global.WxDom.esc(label, false) + "：</span>"
      : "";
    return '<section style="padding:0 12px;margin:0 0 18px;box-sizing:border-box;">' +
      '<section style="padding:9px 12px;background:' + t.CARD_BG + ';border-left:2px solid ' + t.BLUE +
      ';border-radius:0 6px 6px 0;">' +
      '<p style="margin:0;font-size:12px;line-height:1.7;color:' + t.SUB_MUTED + ';letter-spacing:0.3px;">' +
      head + cinemaInline(paras, c) + "</p></section></section>";
  }

  /* 静态盲测对比卡（降级替代原文 SMIL 交互盲测）：:::compare 问题标题 */
  function renderCompare(b, c) {
    var t = c.t;
    var q = b.get(0) || "哪一条更符合预期？";
    var lines = (b.fields.paras || []);
    var rows = lines.map(function (ln, idx) {
      var letter = String.fromCharCode(65 + idx);
      var isFirst = idx === 0;
      var col = isFirst ? t.BLUE : t.INK;
      return '<section style="display:flex;align-items:center;padding:10px 12px;background:#ffffff;' +
        'border:1px solid ' + (isFirst ? t.BLUE : t.BORDER) + ';border-radius:6px;margin-top:8px;">' +
        '<p style="margin:0;font-size:14px;font-weight:800;color:' + col + ';width:24px;flex-shrink:0;">' +
        '<span leaf="">' + letter + "</span></p>" +
        '<p style="margin:0;font-size:13.5px;color:' + col + ';line-height:1.5;flex:1;">' +
        cinemaInline(ln, c) + "</p></section>";
    }).join("");
    return '<section style="padding:0 12px;margin:18px 0 22px;box-sizing:border-box;">' +
      '<section style="padding:14px;background:' + t.CARD_BG + ';border:1px solid ' + t.BORDER + ';border-radius:8px;">' +
      '<p style="margin:0;font-size:10px;color:' + t.MUTED + ';letter-spacing:3px;text-align:center;"><span leaf="">A/B 对比</span></p>' +
      '<p style="margin:4px 0 10px;font-size:15px;font-weight:800;color:' + t.INK + ';text-align:center;"><span leaf="">' +
      global.WxDom.esc(q, false) + "</span></p>" + rows + "</section></section>";
  }

  function renderEnd(b, c) {
    var t = c.t;
    return '<section style="padding:0 12px;margin:26px 0 12px;box-sizing:border-box;">' +
      '<section style="display:flex;align-items:center;gap:10px;">' +
      '<span style="height:1px;background:' + t.BORDER + ';flex:1;display:inline-block;"><span leaf="">&nbsp;</span></span>' +
      '<span style="font-family:' + t.MONO + ';font-size:9px;letter-spacing:2px;color:' + t.MUTED + ';">' +
      '<span leaf="">CUT · END</span></span>' +
      '<span style="height:1px;background:' + t.BORDER + ';flex:1;display:inline-block;"><span leaf="">&nbsp;</span></span>' +
      "</section></section>";
  }

  global.WX.registerTheme({
    THEME: THEME,
    ROLES: {
      para: renderPara,
      part: renderPart,
      sub: renderSub,
      shot: renderShot,
      video: renderVideo,
      code: renderCode,
      quote: renderQuote,
      compare: renderCompare,
      end: renderEnd
    }
  });
})(window);
