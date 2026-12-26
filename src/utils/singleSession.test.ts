import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSessionDisplacedMessage,
  clearStoredSessionId,
  detectDeviceLabel,
  evaluateSessionSnapshot,
  generateSessionId,
  getStoredSessionId,
  setStoredSessionId,
  type ActiveUserSessionRecord,
  type StorageLike,
} from './singleSession';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('generateSessionId creates unique, rules-compliant session tokens', () => {
  const a = generateSessionId();
  const b = generateSessionId();
  assert.notEqual(a, b);
  assert.match(a, /^sess_[a-f0-9]{32}$/);
  assert.match(b, /^sess_[a-f0-9]{32}$/);
});

test('stored session helpers isolate IDs per uid and reject malformed values', () => {
  const storage = createMemoryStorage();
  const id = generateSessionId();
  setStoredSessionId('uid-alpha', id, storage);

  assert.equal(getStoredSessionId('uid-alpha', storage), id);
  assert.equal(getStoredSessionId('uid-beta', storage), null);

  storage.setItem('estates_cafm_active_session_v1:uid-alpha', 'bad value!');
  assert.equal(getStoredSessionId('uid-alpha', storage), null);

  setStoredSessionId('uid-alpha', id, storage);
  clearStoredSessionId('uid-alpha', storage);
  assert.equal(getStoredSessionId('uid-alpha', storage), null);
});

test('detectDeviceLabel parses common desktop and mobile user agents cleanly', () => {
  assert.equal(
    detectDeviceLabel(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'
    ),
    'Windows · Chrome'
  );
  assert.equal(
    detectDeviceLabel(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
    ),
    'iPhone · Safari'
  );
  assert.equal(
    detectDeviceLabel(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
    ),
    'Mac · Edge'
  );
  assert.equal(detectDeviceLabel(''), 'Another device');
});

test('evaluateSessionSnapshot ignores cached/pending snapshots, claims empty docs, validates matching IDs, and flags displaced sessions', () => {
  const remote: ActiveUserSessionRecord = {
    sessionId: 'sess_11111111111111111111111111111111',
    ownerUid: 'uid-1',
    deviceLabel: 'iPhone · Safari',
    createdAt: '2026-12-26T09:00:00.000Z',
    updatedAt: '2026-12-26T09:05:00.000Z',
  };

  // Offline cache or optimistic local write must never kick a user out
  assert.deepEqual(
    evaluateSessionSnapshot({
      localSessionId: 'sess_22222222222222222222222222222222',
      remoteSession: remote,
      fromCache: true,
    }),
    { action: 'ignore' }
  );
  assert.deepEqual(
    evaluateSessionSnapshot({
      localSessionId: 'sess_22222222222222222222222222222222',
      remoteSession: remote,
      hasPendingWrites: true,
    }),
    { action: 'ignore' }
  );

  // Missing remote doc -> claim
  assert.deepEqual(
    evaluateSessionSnapshot({
      localSessionId: remote.sessionId,
      remoteSession: null,
    }),
    { action: 'claim' }
  );

  // Matching sessionId -> valid (same device or another tab on the same browser)
  assert.deepEqual(
    evaluateSessionSnapshot({
      localSessionId: remote.sessionId,
      remoteSession: remote,
    }),
    { action: 'valid' }
  );

  // Different sessionId -> displaced by newer device login
  assert.deepEqual(
    evaluateSessionSnapshot({
      localSessionId: 'sess_22222222222222222222222222222222',
      remoteSession: remote,
    }),
    {
      action: 'displaced',
      displacedByDevice: 'iPhone · Safari',
      displacedAt: '2026-12-26T09:05:00.000Z',
    }
  );
});

test('buildSessionDisplacedMessage formats a clear user-facing explanation', () => {
  const msg = buildSessionDisplacedMessage('Windows · Chrome', '2026-12-26T09:15:00.000Z');
  assert.match(msg, /signed out because this account was signed in on Windows · Chrome/i);
  assert.match(msg, /one active device per user seat/i);
});
