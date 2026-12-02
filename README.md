# Clip Inbox（剪藏收件箱）

![Clip Inbox](./assets/cover-1280x720.png)

> Clip web pages and pasted text into an Obsidian inbox, with optional AI summaries and batch triage. Built for Chinese content workflows (WeChat articles, Xiaohongshu, Zhihu, generic web pages).

**English summary**: Clip a link or paste text into `Inbox/` with consistent frontmatter (`source`, `clipped`, `author`, `tags`, `status`). Optional AI summary uses your own OpenAI-compatible API key. A paid Pro tier adds batch inbox processing, duplicate detection, and a triage report. The free tier is fully usable without payment.

**Network use**: The plugin fetches the page you ask it to clip. When AI summary is enabled, it sends the article text to the API endpoint you configure, using your own key. No telemetry, no analytics, no ads.

**Pricing**: Free core; optional paid Pro license (offline RSA-signed key, verified locally). No account required.

把网页、链接和粘贴的正文统一收进 Obsidian 的 `Inbox` 文件夹，可选调用你自己的 AI 模型生成摘要和标签。

当前版本：**0.4.0**

## 功能

- **剪藏链接**：命令面板 →「剪藏链接到收件箱」，每行一个 URL，自动抓取标题与正文。
- **剪贴板剪藏**：复制链接后执行「剪藏剪贴板内容」。
- **粘贴正文**：公众号、小红书、知乎等有反爬的页面，抓取失败时会弹出粘贴框，手动贴正文即可入库。
- **批量整理（Pro）**：扫描收件箱里 `status: inbox` 的笔记，批量生成 AI 摘要、识别重复剪藏、写入整理报告。
- **自动剪藏（Pro）**：监听 `links.md`，把链接粘进去（每行一个）就自动抓取、AI 摘要、入库，处理完自动从文件移除。
- **统一格式**：每篇笔记带 `source / clipped / author / tags / status` 前置元数据，方便后续用 Bases 或 Dataview 管理。
- **AI 摘要（可选）**：配置 OpenAI 兼容 API 后，自动生成摘要与 5 个标签，写在正文顶部。

## Pro 许可证

**购买 Pro（$29 买断）**：https://zhuozhao.gumroad.com/l/ggpqq

国内用户可通过爱发电购买：https://afdian.com/a/clip-inbox

- Pro 功能（批量整理）需要许可证；免费功能不受影响。
- 许可证是 RSA-2048 离线签名串，插件内置公钥验签，不联网、不依赖服务器。
- 设置 → 剪藏收件箱 → 许可证，粘贴后自动验证，弹「许可证有效」即可。

### 签发许可证（卖家侧）

```bash
node dev/sign-license.mjs user@example.com 365
```

- 私钥在 `dev/license-private.pem`，**绝不要提交或随插件分发**。
- 输出即为许可证字符串，通过 Gumroad 自动发货或手动发给买家。

## 安装（开发模式）

1. 在本机安装 [Obsidian](https://obsidian.md/download)。
2. 新建一个测试用 vault（不要用主库）。
3. 把本目录整个复制到：

   ```
   <vault>/.obsidian/plugins/clip-inbox/
   ```

   目录里至少要有 `manifest.json`、`main.js`、`styles.css`。
4. 打开 Obsidian → 设置 → 第三方插件 → 关闭安全模式 → 刷新 → 启用「剪藏收件箱」。

## 使用

- 命令面板（Ctrl/Cmd+P）搜索「剪藏」。
- 默认写入 `Inbox/` 文件夹，可在插件设置里改。
- 抓取失败的链接会提示原因，并打开粘贴框。

## 截图

![Inbox 列表](./assets/screens/inbox-list.png)

![AI 摘要](./assets/screens/note-summary.png)

![整理报告](./assets/screens/triage-report.png)

## AI 配置

设置 → 剪藏收件箱：

| 项 | 示例 |
|---|---|
| API 地址 | `https://api.deepseek.com/v1`、`https://dashscope.aliyuncs.com/compatible-mode/v1`、`https://api.openai.com/v1` |
| API Key | 你的 key |
| 模型 | `deepseek-chat`、`qwen-plus`、`gpt-4o-mini` |

不开启 AI 也能正常使用，只是没有摘要。

## 已知限制

- **公众号 / 小红书 / 知乎**：有反爬或需要登录，插件内直接抓取大概率失败，会走粘贴通道。这是产品设计的一部分，不是 bug。
- **正文提取**：通用提取可能带少量导航/作者信息噪音，后续会针对常见站点做选择器优化。
- **图片**：只保留外链图片地址，不下载到本地。

## 开发与测试

- `extract.js` 是纯逻辑模块，不依赖 Obsidian，可用 Node 直接测试：

  ```bash
  node test-extract.mjs
  ```

- `main.js` 是 Obsidian 插件入口（CommonJS）。

## 路线图

- 0.2：批量整理收件箱（已完成：批量摘要、重复识别、整理报告）。
- 0.3：Pro license 离线验签（已完成）。
- 0.4：周报/待读清单、自定义模板、站点级正文清理。
- 后续：浏览器扩展（解决公众号/小红书抓取）、移动端快捷入口。

## 上架清单（待办）

- [ ] 在真实 vault 里跑通全部命令
- [ ] 补 `LICENSE` 与隐私政策（说明 AI/网络行为）
- [ ] 确定 Free / Optional payments 标签
- [ ] 提交到 Obsidian 社区目录（PR 到 `obsidian-releases`）
- [ ] Gumroad 商品页 + 许可证 key 方案
