import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  existsSync,
} from 'node:fs'
import { resolve, dirname } from 'node:path'
import { need } from './providers.mjs'

function run(bin, args, cwd, input) {
  try {
    return execFileSync(bin, args, {
      cwd,
      encoding: 'utf8',
      input,
      stdio: ['pipe', 'pipe', 'inherit'],
    }).trim()
  } catch {
    throw Error(bin + ' 执行失败，请检查 CLI 登录、仓库权限和上面的提示')
  }
}
const gh = (...args) => run('gh', args, '.')
export function createClient(s, repo) {
  if (!/^[a-z0-9][a-z0-9-]{0,60}$/i.test(repo || ''))
    throw Error('请用 --repo 指定新仓库短名')
  if (process.env.GH_HOST && process.env.GH_HOST !== 'github.com')
    throw Error('仅支持 github.com')
  const owner = gh('api', 'user', '--jq', '.login')
  const full = owner + '/' + repo
  const cwd = resolve('.hourkit', repo)
  mkdirSync('.hourkit', { recursive: true })
  mkdirSync(cwd)
  const paths = [
    'package.json',
    'package-lock.json',
    'scripts/cli.mjs',
    'scripts/oauth.mjs',
    'scripts/site.mjs',
    'scripts/github.mjs',
    'scripts/providers.mjs',
    'scripts/serve.mjs',
    'demo/kit.js',
    'templates/site.css',
    'templates/consent.js',
    'docs/operations.md',
    'test/site.test.mjs',
    'test/providers.test.mjs',
  ]
  for (const item of [...paths, 'templates/publish.yml']) {
    const path = resolve(
      cwd,
      item === 'templates/publish.yml' ? '.github/workflows/publish.yml' : item,
    )
    mkdirSync(dirname(path), { recursive: true })
    if (item === 'package.json') {
      const pkg = JSON.parse(readFileSync(item, 'utf8'))
      delete pkg.scripts.demo
      delete pkg.scripts.init
      writeFileSync(path, JSON.stringify(pkg, null, 2) + '\n')
    } else copyFileSync(item, path)
  }
  writeFileSync(cwd + '/site.json', JSON.stringify(s, null, 2) + '\n')
  writeFileSync(
    cwd + '/.gitignore',
    'node_modules/\ndist/\n.wrangler/\n.hourkit/\n.env*\n.dev.vars*\n*.key\n*.pem\n.DS_Store\nbrief.json\n',
  )
  writeFileSync(
    cwd + '/README.md',
    '# ' +
      s.domain +
      '\n\n由 HourKit 生成的独立站。运行 `npm ci`、`npm run preview`。审核 site.json 后按 [运维指南](docs/operations.md) 启用发布。\n',
  )
  const git = (...args) => run('git', args, cwd)
  git('init', '-b', 'main')
  git('config', 'user.name', 'Site Maintainers')
  git('config', 'user.email', 'maintainers@site.invalid')
  git(
    'add',
    '--',
    ...paths,
    '.github/workflows/publish.yml',
    'site.json',
    'README.md',
    '.gitignore',
  )
  git('commit', '-m', 'Initialize independent site')
  run(
    'gh',
    [
      'repo',
      'create',
      full,
      '--private',
      '--source',
      '.',
      '--remote',
      'origin',
    ],
    cwd,
  )
  if (
    gh('repo', 'view', full, '--json', 'visibility', '--jq', '.visibility') !==
    'PRIVATE'
  )
    throw Error('仓库并非私有，停止推送')
  git('push', '-u', 'origin', 'main')
  console.log('客户站代码已存入私有仓库。后续请在独立工作副本中操作：', cwd)
}
export function clientRepo() {
  if (!existsSync('.github/workflows/publish.yml'))
    throw Error('只可从生成的客户站仓库启用')
  if (process.env.GH_REPO) throw Error('请先取消 GH_REPO 覆盖')
  const meta = JSON.parse(
    gh('repo', 'view', '--json', 'nameWithOwner,visibility'),
  )
  if (meta.visibility !== 'PRIVATE') throw Error('客户仓库必须是私有的')
  const remote = run('git', ['remote', 'get-url', 'origin'], '.')
  if (
    !['git@github.com:', 'https://github.com/'].some(
      (prefix) => remote.replace(/\.git$/, '') === prefix + meta.nameWithOwner,
    )
  )
    throw Error('origin 与目标不符')
  return meta.nameWithOwner
}
export function enable(s) {
  const repo = clientRepo()
  for (const key of ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN'])
    run('gh', ['secret', 'set', key, '-R', repo], '.', need(key))
  gh('variable', 'set', 'HOURKIT_DOMAIN', '-R', repo, '--body', s.domain)
  dispatch(repo)
}
function dispatch(repo) {
  gh('workflow', 'run', 'publish.yml', '-R', repo, '--ref', 'main')
  console.log('已请求部署，请在 Actions 核对结果')
}
export function analyticsVariable(repo, id) {
  gh('variable', 'set', 'GA_MEASUREMENT_ID', '-R', repo, '--body', id)
  dispatch(repo)
}
