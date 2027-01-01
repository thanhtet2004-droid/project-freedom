const http = require('node:http');
const fs = require('node:fs');
const { verifyRecord } = require('./src/names');

const FILE = 'records.json';
const db = new Map(fs.existsSync(FILE) ? Object.entries(JSON.parse(fs.readFileSync(FILE))) : []);

const PAGE = `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OpenNames</title>
<h1>OpenNames</h1>
<form action="/go">
  <input name="name" placeholder="aung" required>
  <button>သွားမယ်</button>
</form>`;

const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

function register(r) {
  if (!/^[a-z0-9-]{3,32}$/.test(r.name) || !Number.isSafeInteger(r.version) ||
      !/^https:\/\//.test(r.url) || !verifyRecord(r)) return [400, 'invalid record'];
  const old = db.get(r.name);
  if (old && old.publicKey !== r.publicKey) return [409, 'name taken'];
  if (old && r.version <= old.version) return [409, 'old version'];
  const owned = [...db.values()].filter((x) => x.publicKey === r.publicKey).length;
  if (!old && owned >= 3) return [429, 'name limit reached'];
  db.set(r.name, r);
  fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(db)));
  return [201, 'saved'];
}

http.createServer((req, res) => {
  if (req.method === 'GET') {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(PAGE);
    }
    if (pathname === '/go') {
      const found = db.get((searchParams.get('name') || '').trim().toLowerCase());
      if (!found) return send(res, 404, { error: 'not found' });
      res.writeHead(302, { Location: new URL(found.url).href });
      return res.end();
    }
    const record = db.get(req.url.slice(1));
    return record ? send(res, 200, record) : send(res, 404, { error: 'not found' });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 10000) req.destroy();
  });
  req.on('end', () => {
    try {
      const [code, message] = register(JSON.parse(body));
      send(res, code, { message });
    } catch {
      send(res, 400, { error: 'bad request' });
    }
  });
}).listen(3000, () => console.log('http://localhost:3000'));
