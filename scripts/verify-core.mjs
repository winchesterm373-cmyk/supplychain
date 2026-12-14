import assert from 'node:assert/strict';

process.env.SESSION_SECRET = 'test-secret-key-minimum-32-characters-long';

const { signSessionToken, verifySessionToken } = await import('../lib/session-token.ts');
const { getStockStatus, formatPHP, todayISODate } = await import('../lib/format.ts');

// 1. Session token sign, verify, and tamper detection
const token = await signSessionToken({
  userId: 1,
  email: 'admin@novagear.ph',
  fullName: 'Elena Reyes',
  role: 'admin',
  supplierId: null,
});

const verified = await verifySessionToken(token);
assert.equal(verified?.userId, 1);
assert.equal(verified?.role, 'admin');

const tampered = `${token.slice(0, -2)}xx`;
assert.equal(await verifySessionToken(tampered), null, 'Tampered token must fail verification');

// 2. Stock status thresholds
assert.equal(getStockStatus(0, 10), 'Out of Stock');
assert.equal(getStockStatus(10, 10), 'Low Stock');
assert.equal(getStockStatus(12, 10), 'In Stock');

// 3. Currency & date formatting
assert.match(formatPHP(1250), /1,250\.00/);
assert.match(todayISODate(), /^\d{4}-\d{2}-\d{2}$/);

console.log('verify-core: all assertions passed');
