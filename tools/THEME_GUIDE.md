# wx-layout v2 · 主题复刻极简指南（单端 JS）

新版只需写 **1 份 JS 文件**（不再需要 Python + JS 双端同步与 parity 校验）。

## 三步复刻一套新公众号主题

### 第 1 步：抽取真实 MHTML 样式与结构
在浏览器打开目标公众号文章 → 保存为「网页，单个文件（`.mhtml`）」，然后运行：

```bash
python3 tools/extract_mhtml.py <文章.mhtml> --outdir _archive/analysis
```

脚本会自动完成：
- 跳过视频播放器内部隐藏 DOM，彻底去噪；
- 归一化 `rgb()/rgba()` → `#hex`；
- 捕获四面边框（`border` 简写与 `border-width/style/color` 拆分）；
- 识别 `<strong>` / `<b>` 语义标题与荧光高亮片段；
- 标记微信原生组件（如 `mp-common-profile`）与极端宽矮比的装饰 Banner / 章节号图，并自动解包到 `*_banners/` 目录供肉眼查看和取色。

> [!WARNING]
> **遇到 SVG 时必须明确提示用户：无法复刻！**
> - 本工具**只能复刻 HTML/CSS 排版结构**，无法把对方定制的 SVG（尤其是动画、插画、路径文字）复刻成可编辑模板；
> - 复刻下来的 SVG **很有可能带有原作者的个人品牌信息**（Logo、IP 形象、账号名、死字路径等），**禁止直接照搬复用**；
> - 遇到 SVG 区域一律改为 **纯 HTML/CSS 近似结构**，或留空图片占位让用户换成自己的图片 / 专属设计。

### 第 2 步：按明确命名选对轨道（绝不混放）

| 口令 / 命名 | 对应轨道 | 存放目录 | 语法与说明 |
| :--- | :--- | :--- | :--- |
| **Markdown 排版**（`md-theme`） | 轨道 ① | `themes-md/<id>.js` | 标准 Markdown 直出（无 `:::`），通用原创风格 |
| **自定义高级语法**（`replica-theme`） | 轨道 ② | `themes-replica/<name>.js` | **模块式高级语法**（底层标记 `:::`）；复刻第三方大号版式一律放这里 |
| **专属排版**（个人私有） | 本地隔离 | `my-themes/<name>.js` | 个人定制 IP 主题与本地复刻完整示例（已 gitignore，不上传 GitHub） |

> 规则：以后凡是说 **「复刻排版 / 自定义高级语法 / 复刻某某模板」**，默认一律写入 **`themes-replica/`（自定义高级语法）**；只有明确说 **「Markdown 排版」** 时才写入 **`themes-md/`**。
> 复刻验收时，可将原文完整内容转成 `:::模块` 范本挂进本地 `my-themes/local-samples.js` 的 `WX_MOD_THEME_SAMPLES["<name>"]`（在对应主题点「示例」直接看完整效果，不上传 GitHub）。

参考模板：
- 轨道 ①（`md-theme`）：`themes-md/matcha-minimal.js`
- 轨道 ②（`replica-theme`）：`themes-replica/cinema-lab.js`、`themes-replica/radesign-mono.js`、`themes-replica/blue-editorial.js`

注意每套主题声明自己的 `slots`：
```js
slots: {
  header: "issue_line" | "issue_card" | "none",   // 没有刊头就写 none，绝不硬塞
  footer: "mp_profile" | "author_card" | "end_line" | "none",
  caption: true | false                           // 默认是否显示图注
}
```

### 第 3 步：登记并重打包单文件
1. 在 `index.html` 中引入新主题的 `<script src="...">`（如果是轨道 ②，同时在 `samples/replica-samples.js` 补一条范例供「复制 AI 排版提示词」使用）；
2. 打包单文件发群：
   ```bash
   python3 build_single.py
   ```
   输出 `dist/公众号排版工坊.html`。

## 微信硬边界（复刻时注意）
- 仅使用内联 CSS，禁用 `class` / `<style>` / `position:absolute`；
- 可见文字必须包 `<span leaf="">...</span>`（统一走 `WxDom.leaf()`）；
- 含文字的背景避免使用 `linear-gradient`（微信后台会弹窗提示）；
- 视频与文末 `mp-common-profile` 名片一律使用 `WxDom.videoCard()` / `WxDom.mpProfileSlot()` 占位，发文时在后台手动插入。
