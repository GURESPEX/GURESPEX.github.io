// Serves dist/client the way GitHub Pages does: folders by index.html, and 404.html for the rest.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/client', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
}

export function serve(port) {
  const server = createServer((request, response) => {
    let file
    try {
      file = normalize(join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname)))
    } catch {
      file = root + sep + 'missing'
    }
    if (file !== root && !file.startsWith(root + sep)) file = join(root, 'missing')
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    const found = existsSync(file)
    if (!found) file = join(root, '404.html')
    response.writeHead(found ? 200 : 404, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
    })
    createReadStream(file)
      .on('error', () => response.end())
      .pipe(response)
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, '127.0.0.1', () => done(server))
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173)
  await serve(port)
  console.log(`http://localhost:${port}`)
}
