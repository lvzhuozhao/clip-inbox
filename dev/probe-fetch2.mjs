const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const base = {
  'User-Agent': UA,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'none',
  'sec-fetch-user': '?1',
  'upgrade-insecure-requests': '1',
};

const wx = 'https://mp.weixin.qq.com/s?__biz=MzYzMzM5NTM1NA==&mid=2247484963&idx=1&sn=242ac85556727c9baad9693405cd47f6';

async function attempt(name, url, extra = {}) {
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { ...base, ...extra } });
    const html = await res.text();
    const captcha = /wappoc_appmsgcaptcha|环境异常|验证/.test(html.slice(0, 3000));
    console.log(`${name}: ${res.status} len=${html.length} captcha=${captcha} js_content=${html.includes('js_content')}`);
    if (!captcha) {
      const title = html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] || '';
      console.log('  title:', title.slice(0, 60));
    }
  } catch (e) {
    console.log(`${name}: FAILED ${e.message}`);
  }
}

await attempt('wx plain', wx);
await attempt('wx referer', wx, { Referer: 'https://mp.weixin.qq.com/' });
await attempt('zhihu', 'https://zhuanlan.zhihu.com/p/2058599988696036060');
await attempt('juejin', 'https://juejin.cn/post/7611068495068971017');
