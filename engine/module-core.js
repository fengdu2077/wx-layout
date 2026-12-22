/* ============================================================
 * engine/module-core.js · :::模块 复刻内核（轨道 ②）
 * 迁移自 legacy web/core.js，修复 **[text](url)** 嵌套并接入 WxDom。
 * ============================================================ */
(function (global) {
  "use strict";

  var DEFAULT_CONTAINERS = ["issue", "quote", "author", "card", "gallery", "callout",
    "faq", "timeline", "compare", "steps", "highlights", "profile", "toc", "stats",
    "keyvalue", "note", "tip", "warning", "code", "table", "cta", "audio"];
  var SINGLETON_ROLES = ["part", "sub", "shot", "video", "end", "divider", "image"];

  var esc = function (s, q) { return global.WxDom.esc(s, q); };

  function Block(role, pos, kw, bodyLines, bullet) {
    this.role = role;
    this.pos = pos || [];
    this.kw = kw || {};
    this.bodyLines = bodyLines || [];
    this.bullet = !!bullet;
    this.blocks = [];
    this.fields = {};
  }
  Block.prototype.get = function (i, d) {
    return i < this.pos.length ? this.pos[i] : (d === undefined ? "" : d);
  };

  var IMG_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
  var HEADING_RE = /^(#{1,6})\s+(.*)$/;
  var URL_RE = /^(https?:\/\/\S+|local:\/\/img-\d+|[\w\-./\\]+\.(?:png|jpe?g|gif|webp|bmp))\s*$/i;
  var LINK_RE_G = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  var LINK_ONLY_RE = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\s*$/;
  var LIST_LINE_RE = /^\s*[-*]\s+/;

  function parseBodyElements(lines) {
    var elements = [];
    var paras = [], buf = [];
    lines.concat([""]).forEach(function (ln) {
      if (ln.trim() === "") {
        if (buf.length) { paras.push(buf); buf = []; }
      } else buf.push(ln);
    });
    if (buf.length) paras.push(buf);

    paras.forEach(function (plines) {
      if (plines.every(function (x) { return LIST_LINE_RE.test(x); })) {
        elements.push({
          type: "list",
          items: plines.map(function (x) { return x.replace(LIST_LINE_RE, "").trim(); })
        });
        return;
      }
      plines.forEach(function (x) {
        var s = x.trim(), m;
        m = s.match(IMG_RE);
        if (m) { elements.push({ type: "image", alt: m[1], src: m[2] }); return; }
        m = s.match(HEADING_RE);
        if (m) { elements.push({ type: "heading", level: m[1].length, text: m[2].trim() }); return; }
        if (URL_RE.test(s)) { elements.push({ type: "image", alt: "", src: s }); return; }
        m = s.match(LINK_ONLY_RE);
        if (m) { elements.push({ type: "link", text: m[1], href: m[2] }); return; }
        elements.push({ type: "para", text: s });
      });
    });

    var links = [];
    elements.forEach(function (e) {
      if (e.type === "link") links.push({ text: e.text, href: e.href });
      if (e.type === "para") {
        var g, re = new RegExp(LINK_RE_G.source, "g");
        while ((g = re.exec(e.text)) !== null) links.push({ text: g[1], href: g[2] });
      }
    });
    var fields = {
      images: elements.filter(function (e) { return e.type === "image"; }).map(function (e) { return e.src; }),
      paras: elements.filter(function (e) { return e.type === "para"; }).map(function (e) { return e.text; }),
      headings: elements.filter(function (e) { return e.type === "heading"; }).map(function (e) { return e.text; }),
      lists: elements.filter(function (e) { return e.type === "list"; }).map(function (e) { return e.items; }),
      links: links
    };
    fields.image = fields.images[0] || "";
    fields.link = fields.links[0] ? fields.links[0].href : "";
    fields.heading = fields.headings[0] || "";
    return [elements, fields];
  }

  function parseHead(head) {
    var pos = [], kw = {};
    head.split("|").map(function (x) { return x.trim(); }).forEach(function (part) {
      if (!part) return;
      var m = part.match(/^([A-Za-z_][\w\-]*)\s*=\s*(.+)$/);
      if (m) kw[m[1]] = m[2].trim();
      else pos.push(part);
    });
    return [pos, kw];
  }

  function parse(mdText, containers) {
    mdText = String(mdText || "").replace(/<!--[\s\S]*?-->/g, "");
    var lines = mdText.split(/\r?\n/);
    var out = [], i = 0;
    while (i < lines.length) {
      var s = lines[i].trim();
      if (!s) { i++; continue; }

      if (s.indexOf(":::") !== 0) {
        var buf = [];
        while (i < lines.length && lines[i].trim().indexOf(":::") !== 0) {
          buf.push(lines[i]); i++;
        }
        var chunks = buf.join("\n").split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
        chunks.forEach(function (chunk) {
          var clines = chunk.split("\n").filter(function (ln) { return ln.trim(); });
          var items = clines.filter(function (ln) { return LIST_LINE_RE.test(ln); });
          if (items.length && items.length === clines.length) {
            items.forEach(function (it) {
              var b = new Block("para", null, null, null, true);
              var pf = parseBodyElements([it]);
              b.blocks = pf[0]; b.fields = pf[1];
              b.fields.text = it.replace(LIST_LINE_RE, "").trim();
              out.push(b);
            });
          } else {
            var b2 = new Block("para");
            var pf2 = parseBodyElements(clines);
            b2.blocks = pf2[0]; b2.fields = pf2[1];
            b2.fields.text = clines.map(function (x) { return x.trim(); }).join(" ");
            out.push(b2);
          }
        });
        continue;
      }

      var m = s.match(/^:::([A-Za-z_][\w\-]*)\s*(.*)$/);
      if (!m) { i++; continue; }
      var role = m[1], head = m[2];
      var ph = parseHead(head), pos = ph[0], kw = ph[1];

      if (containers.indexOf(role) >= 0) {
        var body = [], j = i + 1;
        while (j < lines.length && lines[j].trim() !== ":::") {
          body.push(lines[j]); j++;
        }
        var b3 = new Block(role, pos, kw, body);
        var pf3 = parseBodyElements(body);
        b3.blocks = pf3[0]; b3.fields = pf3[1];
        out.push(b3);
        i = j + 1;
      } else {
        out.push(new Block(role, pos, kw));
        i++;
      }
    }
    return out;
  }

  function Engine(theme, profile) {
    this.theme = theme;
    this.t = (theme.THEME.tokens) || {};
    this.profile = profile || {};
  }
  Engine.prototype.inline = function (text) {
    return global.WxDom.inline(text, {
      linkColor: this.t.BLUE || "#2563eb",
      boldColor: this.t.BOLD_INK || "rgb(17,24,39)",
      boldWeight: "600"
    });
  };
  Engine.prototype.leaf = function (text) {
    return global.WxDom.wrapLeafRuns(this.inline(text));
  };
  Engine.prototype.escAttr = function (text) {
    return esc(global.WxDom.resolveImgSrc(text), true);
  };
  Engine.prototype.containers = function () {
    var extra = this.theme.THEME.containers || [];
    var set = {};
    DEFAULT_CONTAINERS.concat(extra).forEach(function (r) {
      if (SINGLETON_ROLES.indexOf(r) < 0) set[r] = 1;
    });
    return Object.keys(set);
  };
  Engine.prototype.render = function (mdText, profile) {
    if (profile) this.profile = profile;
    var blocks = parse(mdText, this.containers());
    var roles = this.theme.ROLES || {};
    var pieces = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i], fn = roles[b.role];
      if (fn) pieces.push(fn(b, this));
      else if (this.theme.fallback) pieces.push(this.theme.fallback(b, this));
      else pieces.push(this.defaultFallback(b));
    }
    var t = this.t;
    return '<section style="max-width:677px;margin:0 auto;padding:8px 16px;box-sizing:border-box;' +
      "background:" + (t.PAGE_BG || "#ffffff") + ";color:" + (t.TEXT || "#374151") +
      ";font-family:" + (t.FONT || global.WxDom.FONT_SANS) + ';line-height:1.75;">' +
      pieces.join("") + "</section>";
  };
  Engine.prototype.videoPlaceholder = function (b) {
    return global.WxDom.videoCard({
      title: (b.get && b.get(0)) || b.pos[0] || "",
      desc: (b.get && b.get(1)) || b.pos[1] || "",
      mb: "24px",
      inlineOpts: { linkColor: this.t.BLUE || "#2563eb", boldColor: this.t.BOLD_INK || "#111827" }
    });
  };
  Engine.prototype.defaultFallback = function (b) {
    if (b.role === "video") return this.videoPlaceholder(b);
    if (b.role === "para") {
      var text = (b.bullet ? "• " : "") + (b.fields.text || "");
      return '<section style="margin-top:20px;"><p style="margin:0;font-size:15px;' +
        "line-height:1.95;text-align:justify;color:" + (this.t.TEXT || "#374151") +
        ';letter-spacing:0;">' + this.leaf(text) + "</p></section>";
    }
    var txt = (b.fields.paras || []).join(" ") || b.pos.join(" ");
    return '<section style="margin-top:16px;padding:10px 12px;background:#f8fafc;' +
      'border-radius:8px;"><p style="margin:0;font-size:14px;color:' + (this.t.TEXT || "#374151") +
      ';">' + (txt ? "" : "[" + b.role + "] ") + this.leaf(txt) + "</p></section>";
  };

  var THEMES = {};
  var ORDER = [];
  function registerTheme(theme) {
    var name = theme.THEME.name;
    if (!theme.THEME.source) theme.THEME.source = "official";
    if (!THEMES[name]) ORDER.push(name);
    THEMES[name] = theme;
  }
  function unregisterTheme(name) {
    if (!THEMES[name]) return;
    delete THEMES[name];
    ORDER = ORDER.filter(function (k) { return k !== name; });
  }
  function listThemes() {
    return ORDER.map(function (name) {
      var th = THEMES[name].THEME;
      return {
        name: name,
        label: th.label || name,
        source: th.source || "official",
        desc: th.desc || "",
        slots: th.slots || { header: "issue_card", footer: "author_card", caption: true },
        roles: Object.keys(THEMES[name].ROLES || {})
      };
    });
  }
  function getTheme(name) {
    if (THEMES[name]) return THEMES[name];
    for (var i = 0; i < ORDER.length; i++) {
      var th = THEMES[ORDER[i]];
      if (th.THEME.label === name) return th;
    }
    throw new Error("主题不存在：" + name);
  }

  global.WX = {
    Block: Block,
    Engine: Engine,
    parse: parse,
    esc: esc,
    registerTheme: registerTheme,
    unregisterTheme: unregisterTheme,
    listThemes: listThemes,
    getTheme: getTheme
  };
})(window);
