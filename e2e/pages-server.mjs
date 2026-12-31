// Serves dist/client the way GitHub Pages does: plain files, and 404.html for anything unknown.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../dist/client", import.meta.url));
const port = Number(process.env.PORT ?? 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};

createServer((req, res) => {
  let file = root;
  try {
    file = join(root, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
  } catch {
    file = join(root, "malformed address");
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  const found = file.startsWith(root) && existsSync(file);
  if (!found) file = join(root, "404.html");
  res.writeHead(found ? 200 : 404, {
    "content-type": types[extname(file)] ?? "application/octet-stream",
  });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`http://localhost:${port}`));
