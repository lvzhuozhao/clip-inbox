const urls = [
  'https://zhuozhao.gumroad.com/l/ggpqq',
  'https://mortaki12.gumroad.com/l/gQQpQ',
];

for (const url of urls) {
  try {
    const res = await fetch(url, { redirect: 'follow' });
    const html = await res.text();
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    const og = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || '';
    const price = (html.match(/\$([0-9]+)/) || [])[0] || '';
    console.log(`${url}\n  status=${res.status} title="${title.slice(0, 80)}" og="${og.slice(0, 80)}" price=${price}`);
    console.log('  contains Clip Inbox:', /clip inbox/i.test(html), '| len', html.length);
  } catch (error) {
    console.log(url, 'ERR', error.message);
  }
}
