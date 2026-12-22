import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emitBoard,
  cosmToJson,
  jsonToCosm,
  validateBoard,
  readSeats,
  patchForEvent,
  applyPatch,
  simulateCockpit,
} from '../../src/experimental/assay-cockpit.mjs';

test('emitBoard emits valid N=6 seat cockpit', () => {
  const wire = emitBoard({ seats: 6 });
  const v = validateBoard(wire, { seats: 6 });
  assert.equal(v.ok, true);
  assert.equal(v.seats.length, 6);
  assert.equal(jsonToCosm(cosmToJson(wire)), wire);
});

test('applyPatch edits only target line and validates', () => {
  const wire = emitBoard({ seats: 6 });
  const next = applyPatch(wire, patchForEvent({ seat: 4, status: 'WARN', score: 58.5, ms: 210 }));
  const seats = readSeats(next);
  assert.equal(seats.find((s) => s.seat === 4).status, 'WARN');
  assert.equal(seats.filter((s) => s.seat !== 4).every((s) => s.status === 'QUEUED'), true);
  assert.throws(() => applyPatch(wire, 'set #seat-9 text="PASS 90 10ms" good'), /no node/);
  assert.throws(() => applyPatch(wire, 'del #seat-1'), /unsupported/);
});

test('simulateCockpit: 60 ticks across 6 seats cut bytes ~10x', () => {
  const r = simulateCockpit({ seats: 6, ticks: 60 });
  assert.equal(r.patches, 60);
  assert.ok(r.savingsMultiplier > 8);
  assert.equal(validateBoard(r.finalWire, { seats: 6 }).ok, true);
});
