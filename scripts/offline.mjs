import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const assets = [
  './',
  ...readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name !== 'sw.js')
    .map((f) => './' + (f.parentPath + '/' + f.name).replaceAll('\\', '/').slice(5)),
]
const hash = createHash('sha256')
for (const asset of assets.slice(1)) hash.update(asset).update(readFileSync('dist/' + asset))
writeFileSync(
  'dist/sw.js',
  `
const key='pokepos-'+${JSON.stringify(hash.digest('hex').slice(0, 16))}
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll(${JSON.stringify(assets)}))))
self.addEventListener('activate',e=>e.waitUntil(Promise.all([
  self.clients.claim(),
  caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith('pokepos-')&&n!==key).map(n=>caches.delete(n))))
])))
self.addEventListener('fetch',e=>{
  // The manifest only contains our own static assets. Crossorigin module requests
  // may send a different Origin header from the install-time request.
  if(e.request.method==='GET' && new URL(e.request.url).origin===self.location.origin){
    e.respondWith(caches.open(key).then(async c=>(await c.match(e.request,{ignoreSearch:true,ignoreVary:true}))||fetch(e.request)))
  }
})
`,
)

// Also build a standalone copy that opens from file:// with no local server.
const read = (path) => readFileSync('dist/' + path, 'utf8')
const uri = (path, mime) => 'data:' + mime + ';base64,' + readFileSync('dist/' + path).toString('base64')
const ball = uri('ball.svg', 'image/svg+xml')
const portable = read('index.html')
  .replace(/<link rel="manifest"[^>]*>/, '')
  .replace('./ball.svg', ball)
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, file) => {
    const styles = read(file).replace('../sprites.webp', uri('sprites.webp', 'image/webp'))
    return '<style>' + styles + '</style>'
  })
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, file) => {
    const js = read(file)
      .replaceAll('./ball.svg', ball)
      .replace('./boxes.wasm', uri('boxes.wasm', 'application/wasm'))
      .replace('./catalog.json', uri('catalog.json', 'application/json'))
      .replaceAll('</script', '<\\/script')
    return '<script type="module">' + js + '</script>'
  })
if (
  !['data:application/json', 'data:application/wasm', 'data:image/webp'].every((s) =>
    portable.includes(s),
  )
)
  throw Error('Standalone assets missing')
writeFileSync('PokePos.html', portable)
