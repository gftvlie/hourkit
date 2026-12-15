import test from 'node:test'
import assert from 'node:assert/strict'
import { draft, render, validate } from '../scripts/site.mjs'

const config = () => ({
  ...draft({
    domain: 'sample-demo.org',
    name: '小花园',
    idea: '怎样选择花盆',
    timeZone: 'Asia/Shanghai',
  }),
  approved: true,
})
const post = {
  slug: 'first',
  title: '看排水孔',
  answer: '从盆底开始。',
  body: '核对排水方式。',
  date: '2026-06-02',
  source: 'https://garden.example/guide',
  approved: true,
}
test('preview is offline and non-indexable', () => {
  const pages = render(config(), { ga: 'G-TESTONLY' })
  assert.match(pages['index.html'], /noindex/)
  assert.match(pages['robots.txt'], /Disallow: \//)
  assert.ok(!pages['consent.js'])
})
test('publishing observes approval, local midnight and stable output', () => {
  const s = config()
  s.posts = [
    post,
    { ...post, slug: 'private', approved: false, title: 'DRAFT_ONLY' },
  ]
  const before = render(s, {
    live: true,
    now: new Date('2026-06-01T15:59:59Z'),
  })
  const after = render(s, { live: true, now: new Date('2026-06-01T16:00:00Z') })
  assert.ok(!before['notes/first/index.html'])
  assert.ok(after['notes/first/index.html'])
  assert.doesNotMatch(JSON.stringify(after), /DRAFT_ONLY/)
  assert.notEqual(before['release.txt'], after['release.txt'])
  assert.equal(
    render(s, { live: true, now: new Date('2026-06-03') })['release.txt'],
    after['release.txt'],
  )
  assert.match(after['sitemap.xml'], /notes\/first\//)
  assert.match(after['llms.txt'], /看排水孔/)
  assert.match(after['robots.txt'], /OAI-SearchBot\nAllow: \//)
  for (const page of Object.keys(after).filter((k) =>
    k.endsWith('index.html'),
  )) {
    assert.equal(after[page].match(/<h1>/g).length, 1)
    const schema = JSON.parse(
      after[page].match(/application\/ld\+json">(.*?)<\/script>/s)[1],
    )
    assert.ok(after['sitemap.xml'].includes(schema.url + '</loc>'))
  }
})
test('raw text cannot break out of markup or JSON-LD', () => {
  const s = config()
  s.headline = '</script><img src=x>'
  const page = render(s)['index.html']
  assert.ok(!page.includes('<img'))
  assert.ok(page.includes('&lt;img'))
  assert.equal(
    JSON.parse(page.match(/application\/ld\+json">(.*?)<\/script>/s)[1]).name,
    s.name + '｜' + s.headline,
  )
})
test('reject unapproved live sites, reserved hosts, credentials and invalid articles', () => {
  assert.throws(() => validate({ ...config(), approved: false }, true))
  assert.throws(() => validate({ ...config(), domain: 'garden.example' }, true))
  assert.throws(() =>
    validate({ ...config(), intro: 'a' + '@' + 'mail.example' }),
  )
  assert.throws(() => validate({ ...config(), posts: [post, post] }))
  for (const props of [
    { slug: '../x' },
    { source: 'javascript:alert(1)' },
    { date: '2026-02-30' },
  ])
    assert.throws(() =>
      validate({ ...config(), posts: [{ ...post, ...props }] }),
    )
})
test('domain-only mode and all site types work', () => {
  for (const type of ['local', 'tools', 'guide', 'studio']) {
    const site = draft({ domain: 'garden.example', type })
    validate(site)
    assert.equal(site.plan.length, 7)
    assert.match(render(site)['index.html'], /garden/)
  }
})
