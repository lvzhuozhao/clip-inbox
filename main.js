'use strict';

const { Plugin, PluginSettingTab, Setting, Modal, Notice, requestUrl, normalizePath } = require('obsidian');

// ---- inlined extraction helpers (generated from extract.js) ----
/**
 * Pure HTML -> article extraction / markdown helpers.
 * No Obsidian dependency so it can be unit-tested with Node.
 */

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', copy: '©', reg: '®', trade: '™',
  ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', middot: '·', bull: '•',
  times: '×', divide: '÷', laquo: '«', raquo: '»',
};

function decodeEntities(input) {
  return String(input)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z]+);/gi, (m, name) => {
      const key = name.toLowerCase();
      return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : m;
    });
}

function safeCodePoint(code) {
  try { return String.fromCodePoint(code); } catch { return ''; }
}

function stripTags(html) {
  return decodeEntities(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function firstMatch(html, patterns) {
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return m[1];
  }
  return '';
}

function decodeUnicodeEscapes(input) {
  return String(input).replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractTitle(html) {
  const raw = firstMatch(html, [
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i,
    /<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["']/i,
    /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']*)["']/i,
    /<h1[^>]*>([\s\S]*?)<\/h1>/i,
    /<title[^>]*>([\s\S]*?)<\/title>/i,
  ]);
  return decodeUnicodeEscapes(stripTags(raw)).replace(/\s*[-_|·—]\s*(微信公众平台|知乎|少数派|掘金|CSDN).*$/, '').trim();
}

function extractAuthor(html) {
  const jsonld = html.match(/"author"\s*:\s*\{[^}]*?"name"\s*:\s*"([^"]+)"/i)
    || html.match(/"author"\s*:\s*"([^"]+)"/i);
  if (jsonld && jsonld[1]) return decodeUnicodeEscapes(decodeEntities(jsonld[1])).slice(0, 60);
  const raw = firstMatch(html, [
    /<meta[^>]+name=["']author["'][^>]+content=["']([^"']*)["']/i,
    /<meta[^>]+property=["']article:author["'][^>]+content=["']([^"']*)["']/i,
  ]);
  return stripTags(raw).slice(0, 60);
}

function escapeRegExp(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function balancedDivInner(html, start) {
  let depth = 1;
  const re = /<\/?div\b[^>]*>/gi;
  re.lastIndex = start;
  let match;
  while ((match = re.exec(html))) {
    if (match[0][1] === '/') depth -= 1;
    else depth += 1;
    if (depth === 0) return html.slice(start, match.index);
  }
  return html.slice(start);
}

function findDivByClass(html, token) {
  const t = escapeRegExp(token);
  const re = new RegExp('<div[^>]*class=(?:"[^"]*' + t + '[^"]*"|\'[^\']*' + t + '[^\']*\')[^>]*>', 'i');
  const match = re.exec(html);
  if (!match) return null;
  return balancedDivInner(html, match.index + match[0].length);
}

function findDivById(html, id) {
  const re = new RegExp('<div[^>]*id=(?:"' + escapeRegExp(id) + '"|\'' + escapeRegExp(id) + '\')[^>]*>', 'i');
  const match = re.exec(html);
  if (!match) return null;
  return balancedDivInner(html, match.index + match[0].length);
}

const CLASS_CONTAINERS = [
  'article-body',
  'article-content',
  'post-content',
  'entry-content',
  'rich_media_content',
  'markdown-body',
  'mw-parser-output',
  'article__main__content',
];

function extractContainer(html) {
  const cleaned = String(html)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside)[\s\S]*?<\/\1>/gi, ' ');

  const candidates = [];
  const byId = findDivById(cleaned, 'js_content');
  if (byId) candidates.push(byId);
  for (const cls of CLASS_CONTAINERS) {
    const inner = findDivByClass(cleaned, cls);
    if (inner) candidates.push(inner);
  }
  for (const inner of candidates) {
    if (stripTags(inner).length > 200) return inner;
  }

  const article = cleaned.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  if (article && stripTags(article[1]).length > 200) return article[1];
  const main = cleaned.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  if (main && stripTags(main[1]).length > 200) return main[1];
  const body = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return body ? body[1] : cleaned;
}

function toMarkdown(html) {
  let s = String(html)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|form)[\s\S]*?<\/\1>/gi, ' ');

  // Preserve code blocks before inline processing.
  const codeBlocks = [];
  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner) => {
    const code = decodeEntities(inner.replace(/<[^>]+>/g, '')).replace(/^\n+|\n+$/g, '');
    codeBlocks.push(code);
    return `\n\n@@CODEBLOCK${codeBlocks.length - 1}@@\n\n`;
  });

  s = s
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, lvl, inner) => `\n\n${'#'.repeat(Number(lvl))} ${stripTags(inner)}\n\n`)
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
      const text = stripTags(inner);
      return text ? `\n\n> ${text}\n\n` : '\n\n';
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n- ${stripTags(inner)}`)
    .replace(/<(ul|ol)[^>]*>/gi, '\n\n')
    .replace(/<\/(ul|ol)>/gi, '\n\n')
    .replace(/<a[^>]+href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) => {
      const text = stripTags(inner);
      return text ? `[${text}](${href})` : '';
    })
    .replace(/<img[^>]*>/gi, (tag) => {
      const src = tag.match(/(?:data-src|data-original|src)=["']([^"']+)["']/i);
      const alt = tag.match(/alt=["']([^"']*)["']/i);
      return src ? `\n\n![${decodeEntities(alt ? alt[1] : '')}](${src[1]})\n\n` : '';
    })
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t, inner) => `**${stripTags(inner)}**`)
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t, inner) => `*${stripTags(inner)}*`)
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_, inner) => `\`${decodeEntities(inner.replace(/<[^>]+>/g, ''))}\``)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<hr[^>]*>/gi, '\n\n---\n\n')
    .replace(/<\/(p|div|section|article|h[1-6]|blockquote)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  s = decodeEntities(s);
  s = s
    .replace(/@@CODEBLOCK(\d+)@@/g, (_, i) => '```\n' + (codeBlocks[Number(i)] || '') + '\n```')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s+|\s+$/g, '');
  return s;
}

function cleanMarkdown(markdown, title) {
  let text = String(markdown || '').replace(/\u200b/g, '');
  const lines = text.split('\n');
  if (title && lines.length) {
    const first = lines[0].replace(/^#\s+/, '').trim();
    if (/^#\s+/.test(lines[0]) && first === String(title).trim()) lines.shift();
  }
  text = lines.join('\n');
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function extractArticle(html, url) {
  const title = extractTitle(html);
  const author = extractAuthor(html);
  const container = extractContainer(html);
  const markdown = cleanMarkdown(toMarkdown(container), title);
  return { title, author, markdown, url };
}

function sanitizeFileName(name) {
  return String(name || '未命名')
    .replace(/[\\/:*?"<>|#^[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || '未命名';
}

function looksBlocked(html) {
  if (!html || html.length < 1500) return true;
  const head = html.slice(0, 5000);
  return /wappoc_appmsgcaptcha|环境异常|访问过于频繁|请在微信客户端打开|Just a moment|cf-challenge/i.test(head);
}
// ---- end inlined helpers ----



const DEFAULT_PROMPT = `你是中文内容编辑。请阅读下面的文章，用简洁中文输出：
1. 三句话摘要；
2. 5 个标签，每个以 # 开头，用逗号分隔；
3. 一句话说明「它值得读的理由」。
不要复述原文，不要编造文中没有的事实。`;

const DEFAULT_SETTINGS = {
  inboxFolder: 'Inbox',
  aiEnabled: false,
  apiBaseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  summaryPrompt: DEFAULT_PROMPT,
  openAfterClip: false,
  licenseKey: '',
  autoClipEnabled: false,
  autoClipFile: 'links.md',
  processedLinks: [],
};

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  'Referer': 'https://mp.weixin.qq.com/',
};

const LICENSE_PUBLIC_KEY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsfzAm+OkDVgJafFY9NYm8MjopbfbxzCF4zi1BZDGc8Ytxi7jU4YHHzNOSJ77JH5aHeS2RcbS06kfn5WynlJecjACk605ZhcWJBkiknwDmkYbY1BBTvgILbm6WJbk8JoKArG620cn0N+6s4nyywVBBdXObL0oooSsvQzWHA71ZgSgABPWKfHplGzFbmhWNuRM5PeuW4ybr5Ho95bRQWmjKUgwkEDp/f7m4E/Te83GHJXjF/UtABEMaHK+/0t/7LibmxEQw18Dw30p6IBV0rGfJWVzhfQUbjp2c4f600UtZTNBrNERrBGX7238u6aS5XFjXe0XMj7m85x1mBY/JG5sTwIDAQAB';

const PURCHASE_URL = 'https://zhuozhao.gumroad.com/l/ggpqq';

function base64ToArrayBuffer(input) {
  const b64 = String(input).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function yamlString(value) {
  return '"' + String(value == null ? '' : value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ') + '"';
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('请求超时')), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

class UrlModal extends Modal {
  constructor(app, plugin, prefill = '') {
    super(app);
    this.plugin = plugin;
    this.prefill = prefill;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: '剪藏到收件箱' });
    contentEl.createEl('p', {
      text: '每行一个链接。公众号、小红书、知乎等抓取失败的，会提示你粘贴正文。',
      cls: 'clip-inbox-hint',
    });
    const textarea = contentEl.createEl('textarea', { cls: 'clip-inbox-url-input', attr: { rows: '6' } });
    textarea.value = this.prefill;
    const row = contentEl.createDiv({ cls: 'clip-inbox-buttons' });
    const start = row.createEl('button', { text: '开始剪藏', cls: 'mod-cta' });
    start.onClickEvent(() => {
      const urls = textarea.value.split(/\s+/).map((s) => s.trim()).filter(Boolean);
      this.close();
      void this.plugin.processUrls(urls);
    });
    const cancel = row.createEl('button', { text: '取消' });
    cancel.onClickEvent(() => this.close());
  }

  onClose() {
    this.contentEl.empty();
  }
}

class PasteModal extends Modal {
  constructor(app, plugin, options = {}) {
    super(app);
    this.plugin = plugin;
    this.options = options;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: '粘贴正文' });
    if (this.options.reason) {
      contentEl.createEl('p', { text: this.options.reason, cls: 'clip-inbox-hint clip-inbox-warn' });
    }
    contentEl.createEl('label', { text: '标题', cls: 'clip-inbox-label' });
    const titleEl = contentEl.createEl('input', { cls: 'clip-inbox-input', attr: { type: 'text', placeholder: '文章标题' } });
    titleEl.value = this.options.title || '';
    contentEl.createEl('label', { text: '原文链接（可选）', cls: 'clip-inbox-label' });
    const urlEl = contentEl.createEl('input', { cls: 'clip-inbox-input', attr: { type: 'text', placeholder: 'https://...' } });
    urlEl.value = this.options.url || '';
    contentEl.createEl('label', { text: '正文', cls: 'clip-inbox-label' });
    const bodyEl = contentEl.createEl('textarea', { cls: 'clip-inbox-paste-input', attr: { rows: '12', placeholder: '把正文粘贴到这里' } });
    bodyEl.value = this.options.markdown || '';
    const row = contentEl.createDiv({ cls: 'clip-inbox-buttons' });
    const save = row.createEl('button', { text: '保存到收件箱', cls: 'mod-cta' });
    save.onClickEvent(() => {
      const title = titleEl.value.trim();
      const body = bodyEl.value.trim();
      if (!body) {
        new Notice('正文不能为空');
        return;
      }
      this.close();
      void this.plugin.saveArticle({
        title: title || '未命名剪藏',
        url: urlEl.value.trim(),
        markdown: body,
        author: '',
      });
    });
    const cancel = row.createEl('button', { text: '取消' });
    cancel.onClickEvent(() => this.close());
  }

  onClose() {
    this.contentEl.empty();
  }
}

class ClipInboxPlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.addRibbonIcon('inbox', '剪藏到收件箱', () => this.openUrlModal());
    this.addCommand({ id: 'clip-url', name: '剪藏链接到收件箱', callback: () => this.openUrlModal() });
    this.addCommand({ id: 'clip-clipboard', name: '剪藏剪贴板内容', callback: () => void this.clipClipboard() });
    this.addCommand({ id: 'batch-process', name: '批量整理收件箱（Pro）', callback: () => void this.batchProcess() });
    this.addCommand({ id: 'process-links-file', name: '处理链接文件（Pro）', callback: () => void this.processLinksFile() });
    this.addSettingTab(new ClipInboxSettingTab(this.app, this));

    this.registerEvent(this.app.vault.on('modify', (file) => this.onLinksFileModified(file)));
    this.app.workspace.onLayoutReady(() => { void this.processLinksFileIfEnabled(); });
  }

  onunload() {}

  openUrlModal(prefill = '') {
    new UrlModal(this.app, this, prefill).open();
  }

  openPasteModal(options) {
    new PasteModal(this.app, this, options).open();
  }

  async clipClipboard() {
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch {
      new Notice('读取剪贴板失败，请手动打开「剪藏链接」。');
      return;
    }
    text = (text || '').trim();
    if (!text) {
      new Notice('剪贴板是空的');
      return;
    }
    if (/^https?:\/\//i.test(text)) {
      this.openUrlModal(text);
    } else {
      this.openPasteModal({ markdown: text });
    }
  }

  async processUrls(urls) {
    if (!urls.length) {
      new Notice('没有识别到链接');
      return;
    }
    const failed = [];
    for (const url of urls) {
      try {
        const article = await this.fetchArticle(url);
        const path = await this.saveArticle(article);
        new Notice(`已剪藏：${path}`);
      } catch (error) {
        failed.push({ url, reason: error.message });
      }
    }
    if (failed.length) {
      const first = failed[0];
      new Notice(`抓取失败：${first.url}（${first.reason}）`, 6000);
      this.openPasteModal({ url: first.url, reason: `${first.reason}。请打开原文，复制正文后粘贴到这里。` });
    }
  }

  async fetchArticle(url) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error('链接格式不对');
    }
    if (!/^https?:$/.test(parsed.protocol)) throw new Error('只支持 http/https 链接');

    const response = await withTimeout(
      requestUrl({ url, method: 'GET', headers: BROWSER_HEADERS }),
      25000,
    );
    const html = response && response.text ? response.text : '';
    if (looksBlocked(html)) throw new Error('被反爬拦截，请粘贴正文');
    const article = extractArticle(html, url);
    if (!article.title) article.title = parsed.hostname;
    if (!article.markdown || article.markdown.length < 120) throw new Error('正文提取失败，请粘贴正文');
    return article;
  }

  async ensureFolder(folder) {
    const existing = this.app.vault.getAbstractFileByPath(folder);
    if (existing) return;
    try {
      await this.app.vault.createFolder(folder);
    } catch (error) {
      if (!/already exists/i.test(String(error && error.message))) throw error;
    }
  }

  async saveArticle(article) {
    const folder = normalizePath(this.settings.inboxFolder || 'Inbox');
    await this.ensureFolder(folder);

    const baseName = sanitizeFileName(article.title || '未命名剪藏');
    let path = normalizePath(`${folder}/${baseName}.md`);
    let index = 2;
    while (this.app.vault.getAbstractFileByPath(path)) {
      path = normalizePath(`${folder}/${baseName} ${index}.md`);
      index += 1;
    }

    let summaryBlock = '';
    if (this.settings.aiEnabled && this.settings.apiKey) {
      try {
        const summary = await this.summarize(article.markdown);
        if (summary) {
          summaryBlock = '> [!summary] AI 摘要\n> ' + summary.replace(/\r?\n/g, '\n> ') + '\n\n';
        }
      } catch (error) {
        new Notice('AI 摘要失败：' + error.message);
      }
    }

    const frontmatter = [
      '---',
      `source: ${yamlString(article.url || '')}`,
      `clipped: ${yamlString(new Date().toISOString())}`,
      `author: ${yamlString(article.author || '')}`,
      'tags:',
      '  - inbox',
      'status: inbox',
      '---',
      '',
      `# ${article.title || '未命名剪藏'}`,
      '',
      summaryBlock,
      article.markdown || '',
      '',
    ].join('\n');

    const file = await this.app.vault.create(path, frontmatter);
    if (this.settings.openAfterClip) {
      await this.app.workspace.getLeaf(true).openFile(file);
    }
    return path;
  }

  async summarize(markdown) {
    const base = String(this.settings.apiBaseUrl || '').replace(/\/+$/, '');
    if (!base) throw new Error('未配置 API 地址');
    const response = await withTimeout(
      requestUrl({
        url: `${base}/chat/completions`,
        method: 'POST',
        contentType: 'application/json',
        headers: { Authorization: `Bearer ${this.settings.apiKey}` },
        body: JSON.stringify({
          model: this.settings.model || 'gpt-4o-mini',
          temperature: 0.3,
          messages: [
            { role: 'system', content: this.settings.summaryPrompt || DEFAULT_PROMPT },
            { role: 'user', content: String(markdown).slice(0, 14000) },
          ],
        }),
      }),
      60000,
    );
    const data = JSON.parse(response.text);
    return data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '').trim()
      : '';
  }

  onLinksFileModified(file) {
    if (!this.settings.autoClipEnabled) return;
    if (!file || file.path !== normalizePath(this.settings.autoClipFile)) return;
    if (this.autoClipBusy) return;
    if (this.autoClipSkipUntil && Date.now() < this.autoClipSkipUntil) return;
    if (this.autoClipTimer) clearTimeout(this.autoClipTimer);
    this.autoClipTimer = setTimeout(() => void this.processLinksFile(), 1500);
  }

  async processLinksFileIfEnabled() {
    if (!this.settings.autoClipEnabled) return;
    const path = normalizePath(this.settings.autoClipFile);
    if (this.app.vault.getAbstractFileByPath(path)) await this.processLinksFile();
  }

  async processLinksFile() {
    if (this.autoClipBusy) return;
    const path = normalizePath(this.settings.autoClipFile || 'links.md');
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file) {
      new Notice(`找不到链接文件：${path}，请在设置里确认路径`);
      return;
    }
    if (!(await this.isPro())) {
      new Notice(`自动剪藏是 Pro 功能。购买后把许可证填入设置即可解锁：${PURCHASE_URL}`, 10000);
      return;
    }

    this.autoClipBusy = true;
    try {
      const content = await this.app.vault.read(file);
      const lines = content.split('\n');
      const processed = new Set(this.settings.processedLinks || []);
      const remaining = [];
      let done = 0;
      let changed = false;

      for (const line of lines) {
        const url = line.trim();
        if (!/^https?:\/\//i.test(url)) {
          remaining.push(line);
          continue;
        }
        if (processed.has(url)) continue;
        changed = true;
        try {
          const article = await this.fetchArticle(url);
          await this.saveArticle(article);
          processed.add(url);
          done += 1;
        } catch (error) {
          remaining.push(line);
          new Notice(`自动剪藏失败：${url}（${error.message}）`, 6000);
        }
      }

      this.settings.processedLinks = Array.from(processed).slice(-500);
      await this.saveSettings();

      if (changed) {
        this.autoClipSkipUntil = Date.now() + 2000;
        await this.app.vault.modify(file, remaining.join('\n'));
      }
      if (done > 0) new Notice(`自动剪藏完成：${done} 条`);
    } finally {
      this.autoClipBusy = false;
    }
  }

  async isPro() {
    const license = String(this.settings.licenseKey || '').trim();
    if (!license) return false;
    const parts = license.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
    try {
      const payload = JSON.parse(new TextDecoder().decode(base64ToArrayBuffer(parts[0])));
      if (!payload || payload.plan !== 'pro') return false;
      if (payload.exp && Date.now() > Number(payload.exp)) return false;
      const key = await crypto.subtle.importKey(
        'spki',
        base64ToArrayBuffer(LICENSE_PUBLIC_KEY),
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      return await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        key,
        base64ToArrayBuffer(parts[1]),
        new TextEncoder().encode(parts[0]),
      );
    } catch {
      return false;
    }
  }

  async batchProcess() {
    if (!(await this.isPro())) {
      new Notice(`批量整理是 Pro 功能。购买后把许可证填入设置即可解锁：${PURCHASE_URL}`, 10000);
      return;
    }
    if (!this.settings.aiEnabled || !this.settings.apiKey) {
      new Notice('批量整理需要先开启 AI 摘要并配置 API Key');
      return;
    }
    const folder = normalizePath(this.settings.inboxFolder || 'Inbox');
    const all = this.app.vault.getMarkdownFiles().filter((file) => file.path.startsWith(folder + '/'));
    const targets = all.filter((file) => {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache && cache.frontmatter ? cache.frontmatter : {};
      if (fm.type === 'report') return false;
      return !fm.status || fm.status === 'inbox';
    });

    if (!targets.length) {
      new Notice('收件箱里没有待处理的笔记');
      return;
    }
    new Notice(`开始整理 ${targets.length} 篇，会调用 AI，可能消耗额度`, 5000);

    const seen = new Map();
    const report = [];
    let processed = 0;
    let skipped = 0;
    let duplicated = 0;

    for (const file of targets) {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache && cache.frontmatter ? cache.frontmatter : {};
      const source = String(fm.source || '');
      if (source && seen.has(source)) {
        await this.markStatus(file, 'duplicate');
        duplicated += 1;
        report.push(`- 重复：${file.basename}（与「${seen.get(source)}」相同）`);
        continue;
      }
      if (source) seen.set(source, file.basename);

      const content = await this.app.vault.read(file);
      if (/> \[!summary\]/.test(content)) {
        await this.markStatus(file, 'processed');
        skipped += 1;
        report.push(`- 已有摘要：${file.basename}`);
        continue;
      }
      const body = content.replace(/^---[\s\S]*?---\n/, '');
      try {
        const summary = await this.summarize(body);
        if (summary) {
          await this.insertSummary(file, summary);
          await this.markStatus(file, 'processed');
          processed += 1;
          report.push(`- 已整理：${file.basename}`);
        }
      } catch (error) {
        report.push(`- 失败：${file.basename}（${error.message}）`);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    const reportPath = await this.writeReport({ processed, skipped, duplicated, report });
    new Notice(`整理完成：${processed} 篇已整理，${skipped} 篇已有摘要，${duplicated} 篇重复。报告：${reportPath}`, 9000);
  }

  async markStatus(file, status) {
    let content = await this.app.vault.read(file);
    if (/^status:\s*\S+/m.test(content)) {
      content = content.replace(/^status:\s*\S+/m, `status: ${status}`);
    } else if (content.startsWith('---\n')) {
      content = content.replace('---\n', `---\nstatus: ${status}\n`);
    } else {
      content = `---\nstatus: ${status}\n---\n\n${content}`;
    }
    await this.app.vault.modify(file, content);
  }

  async insertSummary(file, summary) {
    const content = await this.app.vault.read(file);
    const block = '> [!summary] AI 摘要\n' + String(summary).split('\n').map((line) => '> ' + line).join('\n') + '\n\n';
    const heading = content.match(/^# .+$/m);
    let next;
    if (heading) {
      const index = heading.index + heading[0].length;
      next = content.slice(0, index) + '\n\n' + block + content.slice(index).replace(/^\n+/, '\n');
    } else {
      next = content.replace(/^---[\s\S]*?---\n/, (match) => match + '\n' + block);
    }
    await this.app.vault.modify(file, next);
  }

  async writeReport({ processed, skipped, duplicated, report }) {
    const folder = normalizePath(this.settings.inboxFolder || 'Inbox');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const path = normalizePath(`${folder}/整理报告 ${stamp}.md`);
    const content = [
      '---',
      'type: report',
      `created: ${yamlString(new Date().toISOString())}`,
      '---',
      '',
      '# 收件箱整理报告',
      '',
      `- 已整理：${processed}`,
      `- 已有摘要跳过：${skipped}`,
      `- 重复：${duplicated}`,
      '',
      ...report,
      '',
    ].join('\n');
    const file = await this.app.vault.create(path, content);
    return file.path;
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

class ClipInboxSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h3', { text: 'Pro 许可证' });
    new Setting(containerEl)
      .setName('许可证')
      .setDesc('批量整理等 Pro 功能需要许可证。粘贴购买后收到的 license，自动验证。')
      .addText((text) => text
        .setPlaceholder('粘贴 license')
        .setValue(this.plugin.settings.licenseKey)
        .onChange(async (value) => {
          this.plugin.settings.licenseKey = value.trim();
          await this.plugin.saveSettings();
          const ok = await this.plugin.isPro();
          new Notice(ok ? '许可证有效，Pro 功能已解锁' : '许可证无效或已过期');
        }));

    new Setting(containerEl)
      .setName('购买 Pro')
      .setDesc('$29 一次性买断，购买后收到许可证，粘贴到上方即可解锁。')
      .addButton((button) => button
        .setButtonText('打开购买页')
        .setCta()
        .onClick(() => window.open(PURCHASE_URL)));

    containerEl.createEl('h3', { text: '基础设置' });
    new Setting(containerEl)
      .setName('收件箱目录')
      .setDesc('剪藏笔记保存到哪个文件夹')
      .addText((text) => text
        .setPlaceholder('Inbox')
        .setValue(this.plugin.settings.inboxFolder)
        .onChange(async (value) => {
          this.plugin.settings.inboxFolder = value.trim() || 'Inbox';
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('剪藏后打开笔记')
      .addToggle((toggle) => toggle
        .setValue(!!this.plugin.settings.openAfterClip)
        .onChange(async (value) => {
          this.plugin.settings.openAfterClip = value;
          await this.plugin.saveSettings();
        }));

    containerEl.createEl('h3', { text: 'AI 摘要（可选）' });

    new Setting(containerEl)
      .setName('启用 AI 摘要')
      .setDesc('调用你自己的 API，把摘要和标签写进笔记')
      .addToggle((toggle) => toggle
        .setValue(!!this.plugin.settings.aiEnabled)
        .onChange(async (value) => {
          this.plugin.settings.aiEnabled = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('API 地址')
      .setDesc('OpenAI 兼容接口，例如 DeepSeek、通义、硅基流动')
      .addText((text) => text
        .setPlaceholder('https://api.deepseek.com/v1')
        .setValue(this.plugin.settings.apiBaseUrl)
        .onChange(async (value) => {
          this.plugin.settings.apiBaseUrl = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('API Key')
      .addText((text) => text
        .setPlaceholder('sk-...')
        .setValue(this.plugin.settings.apiKey)
        .onChange(async (value) => {
          this.plugin.settings.apiKey = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('模型')
      .addText((text) => text
        .setPlaceholder('deepseek-chat')
        .setValue(this.plugin.settings.model)
        .onChange(async (value) => {
          this.plugin.settings.model = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('摘要提示词')
      .addTextArea((text) => text
        .setValue(this.plugin.settings.summaryPrompt)
        .onChange(async (value) => {
          this.plugin.settings.summaryPrompt = value;
          await this.plugin.saveSettings();
        }));

    containerEl.createEl('h3', { text: '自动剪藏（Pro）' });

    new Setting(containerEl)
      .setName('启用自动剪藏')
      .setDesc('监听下面的文件，把链接粘进去（每行一个），自动抓取、AI 摘要并入库')
      .addToggle((toggle) => toggle
        .setValue(!!this.plugin.settings.autoClipEnabled)
        .onChange(async (value) => {
          this.plugin.settings.autoClipEnabled = value;
          await this.plugin.saveSettings();
          if (value) await this.plugin.processLinksFileIfEnabled();
        }));

    new Setting(containerEl)
      .setName('链接文件')
      .setDesc('vault 内的相对路径，例如 links.md')
      .addText((text) => text
        .setPlaceholder('links.md')
        .setValue(this.plugin.settings.autoClipFile)
        .onChange(async (value) => {
          this.plugin.settings.autoClipFile = value.trim() || 'links.md';
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('立即处理链接文件')
      .setDesc('手动触发一次，处理文件里所有未剪藏的链接')
      .addButton((button) => button
        .setButtonText('处理')
        .onClick(() => void this.plugin.processLinksFile()));
  }
}

module.exports = ClipInboxPlugin;
