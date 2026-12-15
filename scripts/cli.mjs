import { authorize } from './oauth.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { draft, validate, build, worker } from './site.mjs'
import {
  zone,
  verify,
  readLive,
  preflight,
  ga4,
  searchConsole,
} from './providers.mjs'
import {
  createClient,
  clientRepo,
  enable,
  analyticsVariable,
} from './github.mjs'

async function main() {
  const [cmd, ...args] = process.argv.slice(2)
  const { values: v } = parseArgs({
    args,
    options: {
      ...Object.fromEntries(
        [
          'domain',
          'idea',
          'name',
          'type',
          'audience',
          'timeZone',
          'repo',
          'file',
        ].map((k) => [k, { type: 'string' }]),
      ),
      ...Object.fromEntries(
        ['apply', 'enable', 'analytics', 'search', 'dry-run'].map((k) => [
          k,
          { type: 'boolean' },
        ]),
      ),
    },
  })
  const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
  if (cmd === 'init') {
    const s = v.file ? json(v.file) : draft(v)
    validate(s)
    writeFileSync('site.json', JSON.stringify(s, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    })
    console.log('已生成 site.json，预览请运行 npm run preview')
    return
  }
  const s = json('site.json')
  validate(s)
  const ga = process.env.GA_MEASUREMENT_ID || ''
  if (cmd === 'plan') {
    console.log(s.advice.join('\n'))
    for (const p of s.plan) console.log('Day ' + p.day + ' · ' + p.title)
    console.log(
      '已审核文章',
      s.posts.filter((p) => p.approved === true).length,
      '｜时区',
      s.timeZone,
    )
    return
  }
  if (cmd === 'build') return build(s)
  if (cmd === 'verify')
    return verify(s).then(() =>
      console.log('线上首页、隐私页、robots、sitemap、llms 与版本文件检查通过'),
    )
  if (cmd === 'deploy' && v['dry-run']) {
    build(s, { live: s.approved === true, ga })
    return wrangler(true)
  }
  if (!v.apply) {
    console.log(
      '仅预览：',
      cmd,
      s.domain,
      worker(s.domain),
      '。确认操作后添加 --apply。',
    )
    return
  }
  if (cmd === 'zone') {
    const z = await zone(s, true)
    console.log(z.status, z.name_servers?.join(' · '))
    return
  }
  validate(s, true)
  if (cmd === 'github') return v.enable ? enable(s) : createClient(s, v.repo)
  if (cmd === 'deploy') {
    if (process.env.GITHUB_ACTIONS && process.env.HOURKIT_DOMAIN !== s.domain)
      throw Error('授权域名与配置不符')
    const release = build(s, { live: true, ga })
    await preflight(s)
    const previous = await readLive(s, '/release.txt').catch(() => '')
    if (previous === release) console.log('内容无变化，跳过上传')
    else wrangler(false)
    await verify(s, release)
    console.log('已验证 https://' + s.domain)
    return
  }
  if (cmd === 'google') {
    if (!v.analytics && !v.search) throw Error('请选择 --analytics 或 --search')
    await verify(s)
    await authorize(v)
    if (v.search) {
      await searchConsole(s)
      console.log('已验证 Search Console 并提交 sitemap')
    }
    if (v.analytics) {
      const repo = clientRepo()
      analyticsVariable(repo, await ga4(s))
    }
    return
  }
  throw Error('未知命令')
}
function wrangler(dry) {
  execFileSync(
    'wrangler',
    [
      'deploy',
      '--config',
      '.hourkit/wrangler.json',
      ...(dry ? ['--dry-run'] : []),
    ],
    {
      stdio: 'inherit',
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    },
  )
}
main().catch((e) => {
  console.error(
    e instanceof SyntaxError ? '请检查 JSON 内容是否正确' : e.message,
  )
  process.exitCode = 1
})
