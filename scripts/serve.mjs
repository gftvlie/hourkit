import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const root = resolve(process.argv[2])
const port = Number(
  process.env.PORT || (process.argv[2] === 'demo' ? 4173 : 4174),
)
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
}
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(
      new URL(req.url, 'http://localhost').pathname,
    )
    const file = resolve(
      root,
      '.' + path + (path.endsWith('/') ? 'index.html' : ''),
    )
    if (!file.startsWith(root + sep)) throw Error()
    const body = await readFile(file)
    res
      .writeHead(200, {
        'Content-Type':
          (types[extname(file)] || 'text/plain') + '; charset=utf-8',
        'X-Robots-Tag': 'noindex',
        'Cache-Control': 'no-store',
      })
      .end(body)
  } catch {
    res.writeHead(404).end('Not found')
  }
}).listen(port, '127.0.0.1', () =>
  console.log('http://127.0.0.1:' + port + '/'),
)
