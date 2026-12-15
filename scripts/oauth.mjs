import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'

export async function authorize({ analytics, search }) {
  if (process.env.GOOGLE_ACCESS_TOKEN) return
  const file = process.env.GOOGLE_DESKTOP_CLIENT
  if (!file)
    throw Error(
      '请将 GOOGLE_DESKTOP_CLIENT 指向仓库外的 Google 桌面客户端 JSON',
    )
  const client = JSON.parse(readFileSync(file, 'utf8')).installed
  if (!client?.client_id || !client.client_secret)
    throw Error('缺少 Google 桌面客户端配置')
  const scopes = [
    ...(analytics ? ['analytics.edit'] : []),
    ...(search ? ['siteverification', 'webmasters'] : []),
  ]
  const state = randomBytes(32).toString('base64url')
  const verifier = randomBytes(48).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const { code, redirect_uri } = await new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1')
      if (u.pathname !== '/' || u.searchParams.get('state') !== state) {
        res.writeHead(400).end('Invalid request')
        return
      }
      const code = u.searchParams.get('code')
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      })
      res.end('请返回终端查看 HourKit 运行结果。')
      clearTimeout(timer)
      server.close()
      if (!code) reject(Error('未获得 Google 授权'))
      else resolve({ code, redirect_uri })
    })
    let redirect_uri
    const timer = setTimeout(() => {
      server.close()
      reject(Error('Google 授权超时'))
    }, 180000)
    server.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
    server.listen(0, '127.0.0.1', () => {
      redirect_uri = 'http://127.0.0.1:' + server.address().port + '/'
      const params = new URLSearchParams({
        client_id: client.client_id,
        response_type: 'code',
        redirect_uri,
        state,
        scope: scopes
          .map((x) => 'https://www.googleapis.com/auth/' + x)
          .join(' '),
        code_challenge: challenge,
        code_challenge_method: 'S256',
      })
      console.log(
        '请在本机浏览器中打开以下 Google 授权链接，三分钟内有效：\nhttps://accounts.google.com/o/oauth2/v2/auth?' +
          params,
      )
    })
  })
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({
      code,
      redirect_uri,
      client_id: client.client_id,
      client_secret: client.client_secret,
      code_verifier: verifier,
      grant_type: 'authorization_code',
    }),
  })
  if (!response.ok) throw Error('Google 登录失败，请检查桌面客户端和测试用户')
  const token = (await response.json()).access_token
  if (!token) throw Error('Google 未返回令牌')
  process.env.GOOGLE_ACCESS_TOKEN = token
}
