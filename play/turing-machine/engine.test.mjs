import test from 'node:test';
import assert from 'node:assert/strict';
import { createMachine, machineOutput, runMachine, stepMachine } from './engine.mjs';

test('binary increment scans to the least significant bit then propagates carry', () => {
  let machine = createMachine('101');
  machine = stepMachine(machine); // scan 1
  machine = stepMachine(machine); // scan 0
  machine = stepMachine(machine); // scan 1
  machine = stepMachine(machine); // find blank, turn left
  assert.equal(machine.state, 'carry');
  assert.equal(machine.head, 2);
  machine = stepMachine(machine); // 1 -> 0, carry left
  machine = stepMachine(machine); // 0 -> 1, halt
  assert.equal(machine.halted, true);
  assert.equal(machineOutput(machine), '110');
});

test('all-one input grows the tape by one cell', () => {
  const result = runMachine(createMachine('111'));
  assert.equal(result.limited, false);
  assert.equal(machineOutput(result.machine), '1000');
  assert.equal(result.machine.haltReason, 'accept');
  assert.equal(result.lastTransition, 'qcarry · □ → 1 · R · qdone');
});

test('least-significant zero increments without growing the word', () => {
  const result = runMachine(createMachine('100'));
  assert.equal(machineOutput(result.machine), '101');
  assert.equal(result.machine.steps, 5);
});

test('rejects empty, non-binary and oversized input', () => {
  for (const input of ['', '2', '10x', '1'.repeat(17)]) assert.throws(() => createMachine(input), /1 to 16 bits/);
});

test('run step cap reports incomplete computation and can continue', () => {
  const first = runMachine(createMachine('111'), 2);
  assert.equal(first.limited, true);
  assert.equal(first.executed, 2);
  const rest = runMachine(first.machine, 100);
  assert.equal(rest.limited, false);
  assert.equal(machineOutput(rest.machine), '1000');
  assert.throws(() => runMachine(first.machine, 0), /positive integer/);
});

test('a halted machine remains stable under another step', () => {
  const result = runMachine(createMachine('0')).machine;
  assert.equal(stepMachine(result), result);
});
