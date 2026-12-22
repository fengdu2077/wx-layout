/* ============================================================
 * themes-replica/radesign-mono.js · 极简画册灰（复刻自 RaDesign，轨道 ② :::模块）
 * 实测来源：_archive/analysis/radesign.mhtml
 * 原文链接：https://mp.weixin.qq.com/s?__biz=MzIyOTc4NjE2NA==&mid=2247498777&idx=1&sn=f76e54487ead1e558f756e28fea46aad&chksm=e9aee15a2ff1ee506201847430da3e6271146f035fde097afdc1856e483fc4b137d7ec9626bb&scene=27#wechat_redirect
 *
 * 行内标记：
 *   **词**     纯黑强调（#000000，非加粗，靠灰度差出层次）
 *   __词__     浅灰轻注（#b2b2b2）
 *   [文](url)  内链蓝（#0080ff）
 *
 * 支持模块（ROLES）：
 *   para    普通段落 / `- ` 列表（自动转为「· 」前缀）
 *   part    :::part 章节标题             （1px solid #000000 顶线 + 20px 常规字重纯黑标题）
 *   sub     :::sub 小标题                （15.5px 常规字重纯黑）
 *   shot    :::shot 图片地址|可选图注     （100% 满幅零边框零圆角）
 *   video   :::video 标题|说明           （满幅视频占位）
 *   quote   :::quote（容器）             （左 1px 黑线极简引用）
 *   end     :::end 可选公众号名           （1px 黑线 + 三行 👉 互动引导）
 * ============================================================ */
(function (global) {
  "use strict";

  var THEME = {
    name: "radesign-mono",
    label: "极简画册灰",
    version: "1.0",
    desc: "复刻自 RaDesign：零底色块、#888 正文 + #000 强调 + 1px 黑线 + 满幅无框图",
    containers: ["quote"],
    slots: { header: "none", footer: "end_cta", caption: false },
    tokens: {
      BLACK: "#000000",
      BODY: "#888888",
      NOTE: "#b2b2b2",
      LINK: "#0080ff",
      SOFT_LINE: "#e5e5e5",
      PAGE_BG: "#ffffff",
      FONT: 'mp-quote,"PingFang SC",system-ui,-apple-system,BlinkMacSystemFont,"Helvetica Neue","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",Arial,sans-serif',
      MONO: "Menlo,'SF Mono',Consolas,'Courier New',monospace"
    }
  };

  function raInline(text, c) {
    var t = c.t;
    var s = global.WxDom.esc(text || "", false);
    var stash = {};
    var seq = 0;
    function keep(frag) {
      var k = "\x00R" + (seq++) + "\x00";
      stash[k] = frag;
      return k;
    }

    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (_, lbl, url) {
      return keep('<a href="' + global.WxDom.esc(url, true) + '" style="color:' + t.LINK + ';text-decoration:none;">' + lbl + "</a>");
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, function (_, inner) {
      return keep('<span style="color:' + t.BLACK + ';font-size:14px;letter-spacing:0.5px;">' + inner + "</span>");
    });
    s = s.replace(/__([^_]+)__/g, function (_, inner) {
      return keep('<span style="color:' + t.NOTE + ';font-size:14px;letter-spacing:0.5px;">' + inner + "</span>");
    });
    s = s.replace(/`([^`]+)`/g, function (_, inner) {
      return keep('<span style="color:' + t.BLACK + ";border-bottom:1px solid " + t.SOFT_LINE + ";padding:0 2px;font-family:" + t.MONO + ';font-size:13px;">' + inner + "</span>");
    });
    for (var pass = 0; pass < 3; pass++) {
      var changed = false;
      s = s.replace(/\x00R(\d+)\x00/g, function (m) {
        if (stash[m] !== undefined) { changed = true; return stash[m]; }
        return m;
      });
      if (!changed) break;
    }
    return global.WxDom.wrapLeafRuns(s);
  }

  function rule(t) {
    return '<hr style="padding:0;margin:28px 0 22px;border-style:solid;border-width:1px 0 0;border-color:' + t.BLACK + ';height:0;box-sizing:border-box;" />';
  }

  var ROLES = {
    para: function (b, c) {
      var t = c.t;
      var line = ((b.bullet ? "· " : "") + (b.fields.text || "")).trim();
      if (!line) return "";
      return '<section style="margin:0 0 18px;box-sizing:border-box;">' +
        '<p style="margin:0;padding:0;font-size:14px;line-height:1.75em;letter-spacing:0.5px;color:' + t.BODY + ';text-align:justify;">' +
        raInline(line, c) + "</p></section>";
    },
    part: function (b, c) {
      var t = c.t;
      var title = b.get(0) || "";
      return rule(t) +
        '<section style="margin:0 0 18px;box-sizing:border-box;">' +
        '<p style="margin:0;padding:0;font-size:20px;font-weight:400;line-height:1.6em;letter-spacing:0.5px;color:' + t.BLACK + ';text-align:left;">' +
        '<span leaf="">' + global.WxDom.esc(title, false) + "</span></p></section>";
    },
    sub: function (b, c) {
      var t = c.t;
      var title = b.get(0) || "";
      return '<section style="margin:22px 0 10px;box-sizing:border-box;">' +
        '<p style="margin:0;padding:0;font-size:15.5px;font-weight:400;line-height:1.6em;letter-spacing:0.5px;color:' + t.BLACK + ';">' +
        '<span leaf="">' + global.WxDom.esc(title, false) + "</span></p></section>";
    },
    shot: function (b, c) {
      var t = c.t;
      var src = c.escAttr(b.get(0) || "");
      var cap = (b.get(1) || "").trim();
      var capHtml = cap
        ? '<p style="margin:6px 0 0;font-size:12px;color:' + t.NOTE + ';text-align:left;line-height:1.5;letter-spacing:0.4px;"><span leaf="">' + global.WxDom.esc(cap, false) + "</span></p>"
        : "";
      return '<section style="text-align:center;margin:20px 0 22px;line-height:0;box-sizing:border-box;">' +
        '<img src="' + src + '" style="vertical-align:middle;max-width:100%;width:100%;height:auto;display:block;" />' +
        capHtml + "</section>";
    },
    video: function (b, c) {
      return global.WxDom.videoCard({
        title: b.get(0) || "视频",
        desc: b.get(1) || "",
        fullBleed: true,
        mb: "22px",
        muted: c.t.NOTE,
        showCaption: false
      });
    },
    quote: function (b, c) {
      var t = c.t;
      var raw = (b.body || []).join("\n").trim() || b.get(0) || "";
      var lines = raw.split("\n").filter(function (ln) { return ln.trim(); });
      var inner = lines.map(function (ln, idx) {
        return '<p style="margin:' + (idx < lines.length - 1 ? "0 0 8px" : "0") +
          ';font-size:14px;line-height:1.75em;letter-spacing:0.5px;color:' + t.BODY + ';">' + raInline(ln, c) + "</p>";
      }).join("");
      return '<section style="margin:16px 0 20px;padding:2px 0 2px 14px;border-left:1px solid ' + t.BLACK + ';box-sizing:border-box;">' + inner + "</section>";
    },
    end: function (b, c) {
      var t = c.t, p = c.profile || {};
      var acct = (p.accountName || b.get(0) || "").trim();
      var acctTxt = acct ? ("「" + acct + "」") : "";
      return rule(t) +
        '<section style="margin:0 0 10px;box-sizing:border-box;">' +
        '<p style="margin:0 0 14px;font-size:14px;line-height:1.6em;letter-spacing:0.5px;color:' + t.BODY + ';"><span leaf="">👉 如果觉得不错，随手点个赞、在看、转发三连</span></p>' +
        '<p style="margin:0 0 14px;font-size:14px;line-height:1.6em;letter-spacing:0.5px;color:' + t.BODY + ';"><span leaf="">👉 如果想第一时间收到推送，也可以给' + global.WxDom.esc(acctTxt, false) + '点个星标 ⭐</span></p>' +
        '<p style="margin:0;font-size:14px;line-height:1.6em;letter-spacing:0.5px;color:' + t.BODY + ';"><span leaf="">👉 评论区聊聊你在用 AI 做设计时最常卡在哪一步</span></p>' +
        "</section>";
    }
  };

  function wrap(inner, t) {
    return '<section style="max-width:677px;margin:0 auto;padding:12px 10px 24px;box-sizing:border-box;background:#ffffff;color:' +
      t.BODY + ";font-family:" + t.FONT + ';font-size:14px;letter-spacing:0.5px;line-height:1.75em;text-align:justify;">' +
      inner + "</section>";
  }

  global.WX.registerTheme({
    THEME: THEME,
    ROLES: ROLES,
    wrap: wrap
  });
})(window);
