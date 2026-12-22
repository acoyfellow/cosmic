// signed-patch.test.mjs
// Run: node --test test/experimental/signed-patch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  signPatch,
  verifyPatch,
  generateKeyPair,
  exportPublicKeyRaw,
  importPublicKeyRaw,
  parseEnvelope,
  applyPatch,
} from '../../src/experimental/signed-patch.mjs';

const PATCH = 'set #rps value=1890';

async function freshKeys() {
  return generateKeyPair();
}

test('valid signed COSM patch verifies and applies cleanly', async () => {
  const { privateKey, publicKey } = await freshKeys();
  const envelope = await signPatch(PATCH, privateKey);

  const lines = envelope.split('\n');
  assert.equal(lines[0], PATCH);
  assert.equal(lines.length, 2);
  assert.match(lines[1], /^sig=[A-Za-z0-9_-]+$/);

  const result = await verifyPatch(envelope, publicKey);
  assert.equal(result.ok, true);
  assert.equal(result.patch, PATCH);
  assert.equal(typeof result.verifiedMs, 'number');
  assert.ok(result.verifiedMs >= 0 && result.verifiedMs < 1000);

  const { state, ops } = applyPatch(result.patch, { rps: 0 });
  assert.deepEqual(state, { rps: 1890 });
  assert.deepEqual(ops, [{ op: 'set', key: 'rps', value: 1890 }]);
});

test('1-byte tampered patch (1890 -> 9999) is rejected', async () => {
  const { privateKey, publicKey } = await freshKeys();
  const envelope = await signPatch(PATCH, privateKey);

  const tamperedEnvelope = envelope.replace('1890', '9999');
  assert.notEqual(tamperedEnvelope, envelope);
  assert.ok(tamperedEnvelope.includes('set #rps value=9999'));

  const tampered = await verifyPatch(tamperedEnvelope, publicKey);
  assert.equal(tampered.ok, false);
  assert.equal(tampered.patch, null);
  assert.equal(tampered.reason, 'bad-signature');
  assert.equal(typeof tampered.verifiedMs, 'number');

  const oneCharEnvelope = envelope.replace('1890', '1891');
  const oneChar = await verifyPatch(oneCharEnvelope, publicKey);
  assert.equal(oneChar.ok, false);
  assert.equal(oneChar.reason, 'bad-signature');
});

test('tampered signature, wrong key, and malformed envelopes are rejected', async () => {
  const { privateKey, publicKey } = await freshKeys();
  const other = await freshKeys();
  const envelope = await signPatch(PATCH, privateKey);

  const sigStart = envelope.lastIndexOf('sig=') + 4;
  const flippedChar = envelope[sigStart] === 'A' ? 'B' : 'A';
  const badSigEnvelope = envelope.slice(0, sigStart) + flippedChar + envelope.slice(sigStart + 1);
  const badSig = await verifyPatch(badSigEnvelope, publicKey);
  assert.equal(badSig.ok, false);
  assert.equal(badSig.patch, null);
  assert.ok(badSig.reason === 'bad-signature' || badSig.reason === 'malformed-signature');

  const wrongKey = await verifyPatch(envelope, other.publicKey);
  assert.equal(wrongKey.ok, false);
  assert.equal(wrongKey.reason, 'bad-signature');

  const noSig = await verifyPatch(PATCH, publicKey);
  assert.equal(noSig.ok, false);
  assert.equal(noSig.reason, 'malformed-envelope');
  assert.equal(parseEnvelope(PATCH), null);

  const emptySig = await verifyPatch(`${PATCH}\nsig=`, publicKey);
  assert.equal(emptySig.ok, false);
  assert.equal(emptySig.reason, 'malformed-envelope');

  const garbage = await verifyPatch('', publicKey);
  assert.equal(garbage.ok, false);
  assert.equal(garbage.reason, 'malformed-envelope');
});

test('raw public key export/import keeps attestation verifiable', async () => {
  const { privateKey, publicKey } = await freshKeys();
  const raw = await exportPublicKeyRaw(publicKey);
  assert.equal(raw.length, 32);
  const imported = await importPublicKeyRaw(raw);
  const envelope = await signPatch(PATCH, privateKey);
  const result = await verifyPatch(envelope, imported);
  assert.equal(result.ok, true);
  assert.equal(result.patch, PATCH);
});

test('patch text round-trips exactly, including trailing newlines', async () => {
  const { privateKey, publicKey } = await freshKeys();
  const multiline = 'set #rps value=1890\nset #name value=firstlight\n';
  const envelope = await signPatch(multiline, privateKey);
  const result = await verifyPatch(envelope, publicKey);
  assert.equal(result.ok, true);
  assert.equal(result.patch, multiline);
  const { state } = applyPatch(result.patch, {});
  assert.deepEqual(state, { rps: 1890, name: 'firstlight' });
});

test('median verify latency over 200 runs', async () => {
  const { privateKey, publicKey } = await freshKeys();
  const envelope = await signPatch(PATCH, privateKey);

  assert.equal((await verifyPatch(envelope, publicKey)).ok, true);

  const RUNS = 200;
  const samples = [];
  for (let i = 0; i < RUNS; i++) {
    const result = await verifyPatch(envelope, publicKey);
    assert.equal(result.ok, true);
    samples.push(result.verifiedMs);
  }
  assert.equal(samples.length, RUNS);

  samples.sort((a, b) => a - b);
  const mid = RUNS / 2;
  const median = (samples[mid - 1] + samples[mid]) / 2;
  assert.ok(Number.isFinite(median) && median > 0, 'median must be a positive finite number');
});
