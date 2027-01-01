import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const mime = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css',
  '.webp':'image/webp', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.mp3':'audio/mpeg' }
const port = Number(process.env.PORT ?? 5178)
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname === '/' ? '/index.html' : url.pathname
  try {
    if (!/^\/(?:index\.html|style\.css|game\.js|assets\/[\w/-]+\.[a-z0-9]+)$/.test(path)) throw Error()
    const file = await readFile('.' + path)
    res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache' })
    res.end(file)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, '127.0.0.1', () => console.log('Playing at http://127.0.0.1:' + port))
