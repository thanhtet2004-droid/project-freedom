const fs = require('node:fs');
const n = require('./src/names');
const BASE = process.env.BASE || 'http://localhost:3000';

const keys = fs.existsSync('my.key')
  ? JSON.parse(fs.readFileSync('my.key'))
  : n.createKeys();
fs.writeFileSync('my.key', JSON.stringify(keys));

const record = n.signRecord('aung', 'https://example.com', Date.now(), keys);

(async () => {
  const post = await fetch(BASE, { method: 'POST', body: JSON.stringify(record) });
  console.log(post.status, await post.json());
  const found = await (await fetch(BASE + '/aung')).json();
  console.log('verified:', n.verifyRecord(found), found.url);
})();
