const crypto = require('node:crypto');

const createKeys = () => crypto.generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const fingerprint = (publicKey) =>
  crypto.createHash('sha256').update(publicKey).digest('hex').slice(0, 32);

const payload = ({ name, url, version, publicKey }) =>
  Buffer.from(JSON.stringify([name, url, version, publicKey]));

function signRecord(name, url, version, keys) {
  if (!/^[a-z0-9-]{3,32}$/.test(name)) throw new Error('invalid name');
  const record = { name, url, version, publicKey: keys.publicKey };
  record.signature = crypto.sign(null, payload(record), keys.privateKey).toString('base64');
  return record;
}

const verifyRecord = (record) => crypto.verify(
  null, payload(record), record.publicKey, Buffer.from(record.signature, 'base64'));

const address = (record) => `${record.name}#${fingerprint(record.publicKey)}`;

module.exports = { createKeys, signRecord, verifyRecord, address };
