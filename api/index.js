const { verifyRecord } = require('../src/names');

async function db(query, options = {}) {
  const key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/names${query}`, { ...options, headers });
  if (res.status === 409) return null;
  if (!res.ok) throw new Error(`database error ${res.status}`);
  return res.json();
}

const valid = (name) => /^[a-z0-9-]{3,32}$/.test(name);
const find = async (name) => valid(name) ? (await db(`?name=eq.${name}`))[0] : undefined;

async function register(r) {
  if (!valid(r.name) || !Number.isSafeInteger(r.version) ||
      !/^https:\/\//.test(r.url) || !verifyRecord(r)) return [400, 'invalid record'];
  const row = { name: r.name, public_key: r.publicKey, version: r.version, record: r };
  const old = await find(r.name);
  if (!old) {
    const owned = await db(`?select=name&public_key=eq.${encodeURIComponent(r.publicKey)}`);
    if (owned.length >= 3) return [429, 'name limit reached'];
    const added = await db('', { method: 'POST', body: JSON.stringify(row) });
    return added ? [201, 'saved'] : [409, 'name taken'];
  }
  if (old.public_key !== r.publicKey) return [409, 'name taken'];
  const changed = await db(`?name=eq.${r.name}&version=lt.${r.version}`,
    { method: 'PATCH', body: JSON.stringify(row) });
  return changed.length ? [201, 'saved'] : [409, 'old version'];
}

const PAGE = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OpenNames</title>
<h1>OpenNames</h1>
<form action="/go">
  <input name="name" placeholder="aung" required>
  <button>သွားမယ်</button>
</form>
<p><a href="/register.html">နာမည်အသစ် ယူရန်</a></p>`;

module.exports = async (req, res) => {
  const send = (code, body) => {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  try {
    const params = new URL(req.url, 'http://localhost').searchParams;
    const path = params.get('path') || '';
    if (req.method === 'POST') {
      let record;
      try {
        record = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
        const [code, message] = await register(record);
        return send(code, { message });
      } catch (error) {
        if (error.message.startsWith('database')) throw error;
        return send(400, { error: 'bad request' });
      }
    }
    if (req.method !== 'GET') return send(405, { error: 'method not allowed' });
    if (path === '') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(PAGE);
    }
    const name = path === 'go' ? (params.get('name') || '').trim().toLowerCase() : path;
    const row = await find(name);
    if (!row) return send(404, { error: 'not found' });
    if (path !== 'go') return send(200, row.record);
    res.writeHead(302, { Location: new URL(row.record.url).href });
    res.end();
  } catch (error) {
    console.error(error.message);
    send(500, { error: 'server error' });
  }
};
