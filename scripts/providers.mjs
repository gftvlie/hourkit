import { worker } from './site.mjs'
export function need(key) {
  if (!process.env[key]) throw Error('请先配置 ' + key)
  return process.env[key]
}

async function call(url, key, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: 'Bearer ' + need(key),
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.text()
  if (!res.ok)
    throw Error(
      `${new URL(url).hostname} ${method} HTTP ${res.status}，请检查授权、所有权及 DNS 生效状态`,
    )
  return data ? JSON.parse(data) : {}
}
const account = () => need('CLOUDFLARE_ACCOUNT_ID')
async function cf(path, method, body) {
  const response = await call(
    'https://api.cloudflare.com/client/v4/' + path,
    'CLOUDFLARE_API_TOKEN',
    method,
    body,
  )
  if (response.success !== true) throw Error('Cloudflare 请求失败')
  if (response.result_info?.total_pages > 1)
    throw Error('结果含多页，请缩小查询或在控制台核对')
  return response.result
}
export async function zone({ domain }, create = false) {
  const list = await cf(`zones?name=${domain}&account.id=${account()}`)
  let z = list.find(
    (item) => item.name === domain && item.account.id === account(),
  )
  if (!z && create)
    z = await cf('zones', 'POST', {
      name: domain,
      type: 'full',
      account: { id: account() },
    })
  if (!z)
    throw Error(
      '未找到对应区域，请核对账户，或运行 npm run zone -- --apply 创建',
    )
  if (z.name !== domain || z.account.id !== account())
    throw Error('区域与账户不符')
  return z
}
async function active(s) {
  const z = await zone(s)
  if (z.status !== 'active')
    throw Error('区域尚未激活，请核实注册商的 NS 配置后重试')
  return z
}
export async function preflight(s) {
  const z = await active(s)
  const base = 'accounts/' + account() + '/workers/'
  const name = worker(s.domain)
  const domains = await cf(base + 'domains?hostname=' + s.domain)
  const binding = domains.find((d) => d.hostname === s.domain)
  if (binding) {
    if (binding.service !== name || binding.zone_id !== z.id)
      throw Error('域名已绑定其他服务，停止发布')
    return
  }
  const dns = await cf(`zones/${z.id}/dns_records?name=${s.domain}`)
  if (dns.some((r) => ['A', 'AAAA', 'CNAME', 'NS', 'HTTPS'].includes(r.type)))
    throw Error('已有 DNS 指向，停止自动接管')
  const scripts = await cf(base + 'scripts')
  if (scripts.some((x) => x.id === name))
    throw Error('存在同名 Worker，停止覆盖，请核对绑定')
}
export async function readLive(s, path) {
  const r = await fetch('https://' + s.domain + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    cache: 'no-store',
  })
  if (!r.ok) throw Error(path + ' HTTP ' + r.status)
  return r.text()
}
export async function verify(s, release) {
  const origin = 'https://' + s.domain
  const checks = [
    ['/', `rel="canonical" href="${origin}/"`],
    ['/privacy/', '隐私与统计'],
    ['/robots.txt', 'Sitemap: ' + origin + '/sitemap.xml'],
    ['/sitemap.xml', '<loc>' + origin + '/</loc>'],
    ['/llms.txt', origin + '/'],
    ['/release.txt', release || /^[a-f0-9]{64}$/],
  ]
  for (const [path, expected] of checks) {
    const body = await readLive(s, path)
    if (
      !(typeof expected === 'string'
        ? body.includes(expected)
        : expected.test(body)) ||
      (path === '/' && body.includes('noindex'))
    )
      throw Error(path + ' 内容不符')
  }
}

const google = (url, method, body) =>
  call(url, 'GOOGLE_ACCESS_TOKEN', method, body)
const analytics = 'https://analyticsadmin.googleapis.com/v1beta/'
async function findOne(url, field, match) {
  const found = []
  let next = ''
  do {
    const q = new URL(url)
    if (next) q.searchParams.set('pageToken', next)
    const page = await google(q.href)
    found.push(...(page[field] || []).filter(match))
    next = page.nextPageToken
  } while (next)
  if (found.length > 1) throw Error('Google 存在多个同名资源，请在控制台核对')
  return found[0]
}
export async function ga4(s) {
  const id = need('GA_ACCOUNT_ID')
  if (!/^\d+$/.test(id)) throw Error('GA_ACCOUNT_ID 应为纯数字')
  const parent = 'accounts/' + id
  const displayName = s.domain
  const prop =
    (await findOne(
      analytics + 'properties?filter=' + encodeURIComponent('parent:' + parent),
      'properties',
      (p) => p.displayName === displayName,
    )) ||
    (await google(analytics + 'properties', 'POST', {
      parent,
      displayName,
      timeZone: s.timeZone,
    }))
  const endpoint = analytics + prop.name + '/dataStreams'
  const defaultUri = 'https://' + s.domain
  const stream =
    (await findOne(
      endpoint,
      'dataStreams',
      (x) => x.webStreamData?.defaultUri?.replace(/\/$/, '') === defaultUri,
    )) ||
    (await google(endpoint, 'POST', {
      type: 'WEB_DATA_STREAM',
      displayName,
      webStreamData: { defaultUri },
    }))
  const measurement = stream.webStreamData?.measurementId
  if (!/^G-[A-Z0-9]{6,16}$/.test(measurement))
    throw Error('未获得有效的 GA4 测量 ID')
  return measurement
}
export async function searchConsole(s) {
  const z = await active(s)
  const site = { type: 'INET_DOMAIN', identifier: s.domain }
  const api = 'https://www.googleapis.com/siteVerification/v1/'
  const verificationMethod = 'DNS_TXT'
  const verified = await google(api + 'webResource')
  if (
    !verified.items?.some(
      (x) => x.site?.type === site.type && x.site.identifier === s.domain,
    )
  ) {
    const { token } = await google(api + 'token', 'POST', {
      site,
      verificationMethod,
    })
    if (!/^google-site-verification=[\w-]+$/.test(token))
      throw Error('Google DNS 验证值格式不符')
    const path = `zones/${z.id}/dns_records`
    const records = await cf(path + '?type=TXT&name=' + s.domain)
    if (!records.some((x) => x.content.replace(/^"|"$/g, '') === token)) {
      await cf(path, 'POST', {
        type: 'TXT',
        name: s.domain,
        content: '"' + token + '"',
        ttl: 1,
      })
      console.log('已加入 Google TXT。若验证未通过，等待 DNS 生效后重跑。')
    }
    await google(
      api + 'webResource?verificationMethod=' + verificationMethod,
      'POST',
      { site },
    )
  }
  const resource =
    'https://www.googleapis.com/webmasters/v3/sites/' +
    encodeURIComponent('sc-domain:' + s.domain)
  await google(resource, 'PUT')
  await google(
    resource +
      '/sitemaps/' +
      encodeURIComponent('https://' + s.domain + '/sitemap.xml'),
    'PUT',
  )
}
