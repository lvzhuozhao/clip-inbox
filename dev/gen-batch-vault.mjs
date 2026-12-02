import fs from 'node:fs';
import path from 'node:path';

const SRC = 'C:/Users/pc/Documents/deepseek-harness/default-workspace/vaults/clip-test/Inbox/App+1｜Mac 上已经有这么多解压软件，我为什么还要做 ArcZip？.md';
const OUT = 'C:/Users/pc/Documents/deepseek-harness/default-workspace/vaults/batch-test/Inbox';

const raw = fs.readFileSync(SRC, 'utf8');
// strip frontmatter and existing AI summary block, then take a representative body
let body = raw.replace(/^---[\s\S]*?---\n/, '');
body = body.replace(/^# .+$/m, '').replace(/> \[!summary\][\s\S]*?\n\n/, '');
body = body.slice(0, 3200);

fs.mkdirSync(OUT, { recursive: true });

const N = 50;
let duplicates = 0;

for (let i = 1; i <= N; i += 1) {
  const isDup = i > 1 && i % 17 === 0;
  const source = isDup ? `https://sspai.com/post/${119133 + i - 1}` : `https://sspai.com/post/${119133 + i}`;
  if (isDup) duplicates += 1;
  const title = `实测剪藏 ${String(i).padStart(2, '0')}：Obsidian 收藏整理笔记`;
  const content = [
    '---',
    `source: "${source}"`,
    'clipped: "2026-12-02T08:00:00.000Z"',
    'author: "测试作者"',
    'tags:',
    '  - inbox',
    'status: inbox',
    '---',
    '',
    `# ${title}`,
    '',
    body,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, `${title}.md`), content, 'utf8');
}

console.log(`created ${N} notes in ${OUT}, intentional duplicates: ${duplicates}`);
