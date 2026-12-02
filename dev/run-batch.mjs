import fs from 'node:fs';
import path from 'node:path';

const DIR = 'C:/Users/pc/Documents/deepseek-harness/default-workspace/vaults/batch-test/Inbox';
const API = 'https://api.deepseek.com/v1/chat/completions';
const KEY = 'sk-8c330a2136e745069889c37a3a7a66d8';
const MODEL = 'deepseek-chat';

const PROMPT = `你是中文内容编辑。请阅读下面的文章，用简洁中文输出：
1. 三句话摘要；
2. 5 个标签，每个以 # 开头，用逗号分隔；
3. 一句话说明「它值得读的理由」。
不要复述原文，不要编造文中没有的事实。`;

function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  const fm = {};
  if (m) {
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^(\w+):\s*"?(.*?)"?$/);
      if (kv) fm[kv[1]] = kv[2];
    }
  }
  return fm;
}

async function summarize(body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(API, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: 700,
        messages: [
          { role: 'system', content: PROMPT },
          { role: 'user', content: String(body).slice(0, 14000) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return {
      text: data.choices?.[0]?.message?.content?.trim() || '',
      usage: data.usage || {},
    };
  } finally {
    clearTimeout(timer);
  }
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.md')).sort();
const startedAt = Date.now();
const seen = new Map();
const report = [];
let processed = 0;
let skipped = 0;
let duplicated = 0;
let failed = 0;
let totalPromptTokens = 0;
let totalCompletionTokens = 0;
const perNote = [];

for (const [index, name] of files.entries()) {
  const full = path.join(DIR, name);
  let content = fs.readFileSync(full, 'utf8');
  const fm = parseFrontmatter(content);
  const source = fm.source || '';

  if (source && seen.has(source)) {
    content = content.replace(/^status:.*$/m, 'status: duplicate');
    fs.writeFileSync(full, content, 'utf8');
    duplicated += 1;
    report.push(`- 重复：${name}`);
    continue;
  }
  if (source) seen.set(source, name);

  if (/> \[!summary\]/.test(content)) {
    content = content.replace(/^status:.*$/m, 'status: processed');
    fs.writeFileSync(full, content, 'utf8');
    skipped += 1;
    report.push(`- 已有摘要：${name}`);
    continue;
  }

  const body = content.replace(/^---[\s\S]*?---\n/, '');
  const noteStart = Date.now();
  try {
    const { text, usage } = await summarize(body);
    if (!text) throw new Error('empty summary');
    totalPromptTokens += usage.prompt_tokens || 0;
    totalCompletionTokens += usage.completion_tokens || 0;

    const block = '> [!summary] AI 摘要\n' + text.split('\n').map((l) => '> ' + l).join('\n') + '\n\n';
    const heading = content.match(/^# .+$/m);
    let next;
    if (heading) {
      const at = heading.index + heading[0].length;
      next = content.slice(0, at) + '\n\n' + block + content.slice(at).replace(/^\n+/, '\n');
    } else {
      next = content.replace(/^---[\s\S]*?---\n/, (m) => m + '\n' + block);
    }
    next = next.replace(/^status:.*$/m, 'status: processed');
    fs.writeFileSync(full, next, 'utf8');

    processed += 1;
    report.push(`- 已整理：${name}`);
    perNote.push({ name, ms: Date.now() - noteStart });
  } catch (error) {
    failed += 1;
    report.push(`- 失败：${name}（${error.message}）`);
  }

  if ((index + 1) % 5 === 0) {
    console.log(`progress ${index + 1}/${files.length} processed=${processed} failed=${failed} dup=${duplicated} elapsed=${Math.round((Date.now() - startedAt) / 1000)}s`);
  }
}

const totalMs = Date.now() - startedAt;
const reportPath = path.join(DIR, `整理报告 2026-12-02-test.md`);
fs.writeFileSync(reportPath, [
  '---',
  'type: report',
  '---',
  '',
  '# 收件箱整理报告（实测）',
  '',
  `- 已整理：${processed}`,
  `- 已有摘要跳过：${skipped}`,
  `- 重复：${duplicated}`,
  `- 失败：${failed}`,
  `- 总耗时：${(totalMs / 1000).toFixed(1)} 秒`,
  `- 平均每篇：${processed ? (totalMs / processed / 1000).toFixed(1) : 0} 秒`,
  `- 输入 tokens：${totalPromptTokens}`,
  `- 输出 tokens：${totalCompletionTokens}`,
  '',
  ...report,
  '',
].join('\n'), 'utf8');

const stats = {
  total: files.length,
  processed,
  skipped,
  duplicated,
  failed,
  totalSeconds: +(totalMs / 1000).toFixed(1),
  avgSeconds: processed ? +(totalMs / processed / 1000).toFixed(1) : 0,
  promptTokens: totalPromptTokens,
  completionTokens: totalCompletionTokens,
  slowest: perNote.sort((a, b) => b.ms - a.ms).slice(0, 3),
};
fs.writeFileSync(path.join(process.cwd(), 'dev/batch-result.json'), JSON.stringify(stats, null, 2), 'utf8');
console.log('DONE', JSON.stringify(stats));
