import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files = (await readdir('dist', { recursive: true })).filter(
  (f) => /\.(js|glb|bin|html|css|woff2|png|webp|svg|webmanifest)$/.test(f) && f !== 'sw.js',
)
const version = createHash('sha256')
for (const path of files) version.update(await readFile('dist/' + path))
const hash = version.digest('hex').slice(0, 12)
const build = process.env.GITHUB_RUN_NUMBER || hash.slice(0, 7)
const html = await readFile('dist/index.html', 'utf8')
await writeFile('dist/index.html', html.replace('<html ', `<html data-build="${build}" `))
// Keep the published version outside the offline asset list.
await writeFile('dist/version.json', JSON.stringify({ build }))
await writeFile(
  'dist/sw.js',
  `
const key='dunemaw-${hash}-${build}'
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll(${JSON.stringify(['./', ...files.map((f) => './' + f)])}.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dunemaw-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return
 e.respondWith(caches.open(key).then(cache=>cache.match(e.request,{ignoreSearch:true,ignoreVary:true})).then(found=>found||fetch(e.request)))
})
`,
)
