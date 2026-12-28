import test from 'node:test';
import assert from 'node:assert/strict';
import { createToken, verifyToken } from './auth';

test('valid token', () => assert.ok(verifyToken(createToken('s'), 's')));
test('expired, tampered, wrong secret', () => {
  assert.equal(verifyToken(createToken('s', -1), 's'), false);
  assert.equal(verifyToken(createToken('s') + 'x', 's'), false);
  assert.equal(verifyToken(createToken('s'), 'other'), false);
});
