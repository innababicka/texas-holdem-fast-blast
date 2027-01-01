import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

// The checked-in bundle plays directly on GitHub Pages, even under a subpath.
await build({
  entryPoints: ['src/main.js'], outfile: 'game.js', bundle: true, minify: true,
  target: ['es2022'], format: 'iife', legalComments: 'inline',
  loader: { '.svg': 'base64', '.mp3': 'dataurl', '.webp': 'dataurl', '.mp4': 'binary' }
})

// Also create one self-contained HTML file for local play without a server.
const text = path => readFile(path, 'utf8')
const styles = await text('style.css')
let html = (await text('index.html')).replace('<link rel="stylesheet" href="style.css">',
  () => '<style>' + styles + '</style>')
async function inline(text) {
  const types = { webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' }
  const paths = new Set(text.match(/assets\/[\w./-]+\.(?:webp|svg|woff2)/g))
  for (const path of paths) {
    const data = (await readFile(path)).toString('base64')
    text = text.replaceAll(path, 'data:' + types[path.split('.').at(-1)] + ';base64,' + data)
  }
  return text
}
html = await inline(html)
const notices = await Promise.all(['LICENSE', 'assets/video/NOTICE.txt', 'assets/three-LICENSE.txt', 'assets/marks/LICENSE.txt',
  'assets/fonts/dm-sans-LICENSE.txt', 'assets/fonts/instrument-serif-LICENSE.txt'].map(text))
const credits = '<script id="licenses" type="text/plain">' + notices.join('\n\n') + '</script>'
const js = (await text('game.js')).replaceAll('</script', '<\\/script')
html = html.replace('<script defer src="game.js"></script>', '')
  .replace('</body>', () => credits + '<script>' + js + '</script></body>')
await mkdir('output', { recursive: true })
await writeFile('output/Fast Blast.html', html)
