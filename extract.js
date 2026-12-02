'use strict';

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

module.exports = { decodeEntities, extractTitle, extractAuthor, extractContainer, toMarkdown, extractArticle, sanitizeFileName, looksBlocked };
