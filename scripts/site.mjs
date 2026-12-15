import '../demo/kit.js'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const { draft } = globalThis.HourKit
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const hash = (data) => createHash('sha256').update(data).digest('hex')
export const worker = (domain) =>
  'hk-' +
  domain.replaceAll('.', '-').slice(0, 39) +
  '-' +
  hash(domain).slice(0, 8)
export function validate(s, live = false) {
  const sample = draft(s)
  const only = (o, keys) => {
    if (Object.keys(o).some((k) => !keys.includes(k)))
      throw Error('配置含未知字段，避免意外提交私有数据')
  }
  only(s, Object.keys(sample))
  s.questions.forEach((q) => only(q, ['q', 'a']))
  s.plan.forEach((p) => only(p, ['day', 'title']))
  if (
    s.advice.some((x) => typeof x !== 'string') ||
    s.plan.some((p) => typeof p.title !== 'string' || !Number.isInteger(p.day))
  )
    throw Error('建议或计划格式不符')
  if (sample.domain !== s.domain) throw Error('请统一使用小写域名')
  new Intl.DateTimeFormat('en', { timeZone: s.timeZone })
  if (
    live &&
    (s.approved !== true ||
      /(^|\.)(example|invalid|test|localhost|example\.(org|com|net))$/.test(
        s.domain,
      ))
  )
    throw Error('请使用真实域名并审核 site.json 后将 approved 设为 true')
  const fields = [
    s.name,
    s.idea,
    s.headline,
    s.intro,
    s.action,
    s.audience,
    s.timeZone,
    ...s.steps,
    ...s.questions.flatMap((x) => [x.q, x.a]),
  ]
  if (!s.steps.length || !s.questions.length || !Array.isArray(s.posts))
    throw Error('请检查步骤、问答和文章列表')
  const seen = new Set()
  for (const p of s.posts) {
    only(p, ['slug', 'title', 'answer', 'body', 'source', 'date', 'approved'])
    fields.push(p.title, p.answer, p.body, p.source, p.slug, p.date)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug) || seen.has(p.slug))
      throw Error('文章 slug 无效或重复')
    seen.add(p.slug)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(p.date) ||
      new Date(p.date).toISOString().slice(0, 10) !== p.date
    )
      throw Error('日期无效')
    const url = new URL(p.source)
    if (url.protocol !== 'https:' || url.username || url.password || url.search)
      throw Error('来源须为无凭据、无查询参数的 HTTPS 网址')
  }
  if (fields.some((f) => typeof f !== 'string' || !f.trim()))
    throw Error('缺少必填文本字段')
  if (
    /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:gh[pousr]_|github_pat_|sk-)[\w-]{14,}|-----BEGIN [\w ]*PRIVATE KEY|(?:\/Users\/|\/home\/)[^/]+\/|(?:\d[ -]?){10,15}/i.test(
      JSON.stringify(s),
    )
  )
    throw Error('配置可能包含敏感信息，请在本地检查')
}
export function render(s, { now = new Date(), live = false, ga = '' } = {}) {
  validate(s, live)
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: s.timeZone }).format(
    now,
  )
  const posts = s.posts
    .filter((p) => p.approved === true && p.date <= day)
    .sort((a, b) => b.date.localeCompare(a.date))
  const origin = 'https://' + s.domain
  const files = {
    'style.css': readFileSync(
      new URL('../templates/site.css', import.meta.url),
      'utf8',
    ),
  }
  const paths = []
  if (ga && !/^G-[A-Z0-9]{6,16}$/.test(ga)) throw Error('GA4 ID 格式错误')
  if (ga && live)
    files['consent.js'] = readFileSync(
      new URL('../templates/consent.js', import.meta.url),
      'utf8',
    )
  function page(path, title, desc, body, kind, extra = {}) {
    const url = origin + path
    paths.push([url, title])
    const schema = {
      '@context': 'https://schema.org',
      '@type': kind,
      url,
      name: title,
      description: desc,
      inLanguage: 'zh-CN',
      ...extra,
    }
    files[path.slice(1) + 'index.html'] =
      `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
${live ? '' : '<meta name="robots" content="noindex,nofollow">'}
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script></head>
<body><header><a href="/">${esc(s.name)}</a><a href="/#faq">常见问题</a></header>
<main>${body}</main><footer><a href="/">${esc(s.name)}</a> · <a href="/privacy/">隐私与统计</a>
${
  ga && live
    ? `<aside hidden id="choice">允许 Google Analytics 统计访问情况吗？ <a href="/privacy/">了解详情</a>
<button id="yes">允许</button><button id="no">拒绝</button></aside>
<button id="reset" hidden>更改统计偏好</button><script defer src="/consent.js" data-id="${ga}" data-host="${s.domain}"></script>`
    : ''
}</footer></body></html>`
  }
  page(
    '/',
    s.name + '｜' + s.headline,
    s.intro,
    `<small>${esc(s.audience)}</small><h1>${esc(s.headline)}</h1>
<p>${esc(s.intro)}</p><a class="action" href="#steps">${esc(s.action)} ↓</a>
<h2 id="steps">从这里开始</h2><ol>${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
${posts.length ? `<h2>近期更新</h2>${posts.map((p) => `<article><time>${p.date}</time><h3><a href="/notes/${p.slug}/">${esc(p.title)}</a></h3><p>${esc(p.answer)}</p></article>`).join('')}` : ''}
<h2 id="faq">常见问题</h2>${s.questions.map((x) => `<h3>${esc(x.q)}</h3><p>${esc(x.a)}</p>`).join('')}`,
    'WebSite',
  )
  for (const p of posts)
    page(
      '/notes/' + p.slug + '/',
      p.title + '｜' + s.name,
      p.answer,
      `<time>${p.date}</time><h1>${esc(p.title)}</h1><p><strong>${esc(p.answer)}</strong></p>${p.body
        .split('\n')
        .map((x) => `<p>${esc(x)}</p>`)
        .join('')}
    <a href="${esc(p.source)}" rel="noreferrer">查看原始来源 ↗</a>`,
      'Article',
      {
        headline: p.title,
        datePublished: p.date,
        citation: p.source,
        author: { '@type': 'Organization', name: s.name },
      },
    )
  page(
    '/privacy/',
    '隐私与统计｜' + s.name,
    '了解本站如何处理访问记录和统计偏好。',
    `<h1>隐私与统计</h1><p>本站由 Cloudflare 托管，提供服务时会处理 IP 地址等请求信息。<a href="https://www.cloudflare.com/privacypolicy/">Cloudflare 隐私政策</a></p><p>${ga && live ? '你允许后，本站会加载 Google Analytics 并通过 Cookie 统计页面浏览，Google 会处理浏览器和设备等信息。选择保存在本机，可通过页脚更改。撤回只影响未来加载，已保留的 Cookie 可在浏览器中清除。<a href="https://policies.google.com/privacy">Google 隐私政策</a>' : '本站未启用 Google Analytics。'}</p>`,
    'WebPage',
  )
  files['robots.txt'] = live
    ? `User-agent: *\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: ${origin}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n'
  files['sitemap.xml'] =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(([url]) => `<url><loc>${url}</loc></url>`).join('')}</urlset>`
  files['llms.txt'] =
    '# ' +
    s.name +
    '\n\n> ' +
    s.intro +
    '\n\n' +
    paths.map(([url, title]) => `- [${title}](${url})`).join('\n')
  files['404.html'] =
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>页面不存在</title><h1>页面不存在</h1><a href="/">返回首页</a></html>'
  files['_headers'] =
    '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n/release.txt\n  Cache-Control: no-store\n'
  files['release.txt'] = hash(JSON.stringify(files))
  return files
}
export function build(s, opts) {
  const files = render(s, opts)
  rmSync('dist', { recursive: true, force: true })
  for (const [file, body] of Object.entries(files)) {
    mkdirSync(dirname('dist/' + file), { recursive: true })
    writeFileSync('dist/' + file, body)
  }
  mkdirSync('.hourkit', { recursive: true })
  writeFileSync(
    '.hourkit/wrangler.json',
    JSON.stringify({
      name: worker(s.domain),
      compatibility_date: '2026-01-01',
      workers_dev: false,
      preview_urls: false,
      assets: {
        directory: '../dist',
        html_handling: 'auto-trailing-slash',
        not_found_handling: '404-page',
      },
      routes: [{ pattern: s.domain, custom_domain: true }],
    }),
  )
  return files['release.txt']
}
