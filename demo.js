const n = require('./src/names');
const keys = n.createKeys();
const record = n.signRecord('aung', 'https://example.com', 1, keys);
console.log('address :', n.address(record));
console.log('valid   :', n.verifyRecord(record));
console.log('tampered:', n.verifyRecord({ ...record, url: 'https://evil.example' }));
