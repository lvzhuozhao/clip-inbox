import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { extractArticle, looksBlocked } = require('../extract.js');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const url = 'https://zh.wikipedia.org/wiki/%E6%96%87%E7%AB%A0_(%E6%BC%94%E5%91%98)';

const res = await fetch(url, { headers: { 'User-Agent': UA } });
const html = await res.text();
if (looksBlocked(html)) {
  console.log('BLOCKED');
  process.exit(0);
}
const art = extractArticle(html, url);
console.log('title:', art.title);
console.log('author:', art.author);
console.log('md length:', art.markdown.length);
console.log('head:', art.markdown.slice(0, 160).replace(/\n/g, ' | '));
