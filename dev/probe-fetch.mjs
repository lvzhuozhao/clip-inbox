const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function probe(name, url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    });
    const html = await res.text();
    console.log(`\n=== ${name} ===`);
    console.log('status:', res.status, 'final url:', res.url);
    console.log('length:', html.length);
    console.log('has js_content:', html.includes('js_content'));
    console.log('has verify page:', /验证|环境异常|请在微信客户端打开/.test(html.slice(0, 5000)));
    const title = html.match(/<meta property="og:title" content="([^"]*)"/)?.[1]
      || html.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] || '';
    console.log('title:', title.trim().slice(0, 80));
    const body = html.match(/<div[^>]*id="js_content"[^>]*>([\s\S]*?)<\/div>\s*<script/)?.[1] || '';
    console.log('content block length:', body.length);
  } catch (e) {
    console.log(`\n=== ${name} FAILED ===`, e.message);
  }
}

await probe('WeChat article', 'https://mp.weixin.qq.com/s?__biz=MzYzMzM5NTM1NA==&mid=2247484963&idx=1&sn=242ac85556727c9baad9693405cd47f6');
await probe('Sspai article', 'https://sspai.com/post/119133');
