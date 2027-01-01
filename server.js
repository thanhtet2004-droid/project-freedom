const http = require('node:http');
const fs = require('node:fs');
const { verifyRecord } = require('./src/names');

const FILE = 'records.json';
const db = new Map(fs.existsSync(FILE) ? Object.entries(JSON.parse(fs.readFileSync(FILE))) : []);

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
  db.set(r.name, r);
  fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(db)));
  return [201, 'saved'];
}

http.createServer((req, res) => {
  if (req.method === 'GET') {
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
