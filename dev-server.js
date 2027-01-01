// Local development: serves app/ with the same headers that Vercel will send (read from vercel.json).
const http = require('http'), fs = require('fs'), path = require('path');
const config = require('./vercel.json');
const root = path.join(__dirname, config.outputDirectory);
const port = Number(process.env.PORT) || 5178;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const headers = Object.fromEntries(config.headers[0].headers.map((h) => [h.key, h.value]));

const server = http.createServer((req, res) => {
  const name = path.basename(req.url.split('?')[0]) || 'index.html'; // app/ is flat, so the base name is enough
  fs.readFile(path.join(root, name), (err, data) => {
    res.writeHead(err ? 404 : 200, { ...headers, 'Content-Type': types[path.extname(name)] || 'text/plain', 'Cache-Control': 'no-store' });
    res.end(err ? 'Not found' : data);
  });
});
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. The tool may already be running at http://localhost:${port}` : e.message);
  process.exit(1);
});
server.listen(port, 'localhost', () => console.log(`Stone Designer: http://localhost:${port}  (Ctrl+C to stop)`));
