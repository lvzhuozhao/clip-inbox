import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { extractArticle, looksBlocked } = require('./extract.js');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const cases = [
  ['少数派', 'https://sspai.com/post/119133'],
  ['掘金', 'https://juejin.cn/post/7611068495068971017'],
  ['公众号', 'https://mp.weixin.qq.com/s?__biz=MzYzMzM5NTM1NA==&mid=2247484963&idx=1&sn=242ac85556727c9baad9693405cd47f6'],
];

for (const [name, url] of cases) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': UA, 'Referer': 'https://mp.weixin.qq.com/', 'Accept-Language': 'zh-CN,zh;q=0.9' },
    });
    const html = await res.text();
    if (looksBlocked(html)) {
      console.log(`\n[${name}] BLOCKED (len=${html.length}) -> 应走粘贴通道`);
      continue;
    }
    const art = extractArticle(html, url);
    console.log(`\n[${name}] status=${res.status} title="${art.title}" author="${art.author}" md=${art.markdown.length}`);
    console.log(art.markdown.slice(0, 240).replace(/\n/g, ' ⏎ '));
  } catch (e) {
    console.log(`\n[${name}] FAILED`, e.message);
  }
}
