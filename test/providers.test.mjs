import test from 'node:test'
import assert from 'node:assert/strict'
import { ga4, searchConsole, zone, preflight } from '../scripts/providers.mjs'
import { worker } from '../scripts/site.mjs'
const s = { domain: 'garden.example', timeZone: 'UTC' }
const z = {
  name: s.domain,
  id: 'zone',
  status: 'active',
  account: { id: 'account' },
}
function mock(t, handler) {
  for (const k of [
    'CLOUDFLARE_ACCOUNT_ID',
    'CLOUDFLARE_API_TOKEN',
    'GOOGLE_ACCESS_TOKEN',
    'GA_ACCOUNT_ID',
  ]) {
    const previous = process.env[k]
    process.env[k] = k === 'GA_ACCOUNT_ID' ? '42' : 'account'
    t.after(() => {
      if (previous === undefined) delete process.env[k]
      else process.env[k] = previous
    })
  }
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(opts.redirect, 'error')
    const value = handler(
      new URL(url),
      opts.method,
      opts.body && JSON.parse(opts.body),
    )
    assert.notEqual(value, undefined)
    return Response.json(value)
  })
}
const cf = (result) => ({ success: true, result })
test('create only missing zone, check account', (t) => {
  mock(t, (_, method, body) =>
    method === 'GET' ? cf([]) : cf({ ...z, ...body }),
  )
  return zone(s, true).then((result) => assert.equal(result.name, s.domain))
})
test('stop when existing records or a different Worker owns the target', async (t) => {
  let bindings = []
  mock(t, ({ pathname }) =>
    pathname.endsWith('/zones')
      ? cf([z])
      : pathname.endsWith('/domains')
        ? cf(bindings)
        : cf([{ type: 'A' }]),
  )
  await assert.rejects(preflight(s), /DNS/)
  bindings = [{ hostname: s.domain, service: 'other', zone_id: z.id }]
  await assert.rejects(preflight(s), /绑定/)
  bindings[0].service = worker(s.domain)
  await preflight(s)
})
test('GA4 creates property and stream once and reuses them', async (t) => {
  const properties = [],
    dataStreams = []
  mock(t, ({ pathname }, method, body) => {
    if (pathname.endsWith('/properties'))
      return method === 'GET'
        ? { properties }
        : properties[properties.push({ ...body, name: 'properties/1' }) - 1]
    if (method === 'GET') return { dataStreams }
    body.webStreamData.measurementId = 'G-TESTONLY'
    dataStreams.push(body)
    return body
  })
  assert.equal(await ga4(s), 'G-TESTONLY')
  assert.equal(await ga4(s), 'G-TESTONLY')
  assert.equal(properties.length, 1)
  assert.equal(dataStreams.length, 1)
})
test('search setup preserves DNS TXT and submits domain sitemap', async (t) => {
  const records = [],
    puts = []
  mock(t, ({ pathname }, method, body) => {
    if (pathname.endsWith('/zones')) return cf([z])
    if (pathname.endsWith('/token'))
      return { token: 'google-site-verification=sample' }
    if (pathname.endsWith('/dns_records')) {
      if (method === 'POST') records.push(body)
      return cf(records)
    }
    if (method === 'PUT') puts.push(decodeURIComponent(pathname))
    return {}
  })
  await searchConsole(s)
  await searchConsole(s)
  assert.equal(records.length, 1)
  assert.equal(
    puts[1],
    '/webmasters/v3/sites/sc-domain:garden.example/sitemaps/https://garden.example/sitemap.xml',
  )
})
