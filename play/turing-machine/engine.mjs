const transitionTable = {
  'scan:0': { write: '0', move: 1, next: 'scan' },
  'scan:1': { write: '1', move: 1, next: 'scan' },
  'scan:□': { write: '□', move: -1, next: 'carry' },
  'carry:1': { write: '0', move: -1, next: 'carry' },
  'carry:0': { write: '1', move: 1, next: 'done' },
  'carry:□': { write: '1', move: 1, next: 'done' },
};

export function createMachine(input) {
  if (typeof input !== 'string' || !/^[01]{1,16}$/.test(input)) {
    throw new TypeError('Enter a binary word from 1 to 16 bits.');
  }
  const tape = new Map([...input].map((symbol, position) => [position, symbol]));
  return { tape, head: 0, state: 'scan', steps: 0, halted: false, haltReason: '' };
}

export function stepMachine(machine) {
  if (machine.halted) return machine;
  const symbol = machine.tape.get(machine.head) ?? '□';
  const transition = transitionTable[`${machine.state}:${symbol}`];
  if (!transition) return { ...machine, halted: true, haltReason: `No transition for ${machine.state} reading ${symbol}.` };
  const tape = new Map(machine.tape);
  if (transition.write === '□') tape.delete(machine.head);
  else tape.set(machine.head, transition.write);
  return {
    tape,
    head: machine.head + transition.move,
    state: transition.next,
    steps: machine.steps + 1,
    halted: transition.next === 'done',
    haltReason: transition.next === 'done' ? 'accept' : '',
  };
}

export function runMachine(machine, maxSteps = 100) {
  if (!Number.isInteger(maxSteps) || maxSteps < 1) throw new RangeError('Step limit must be a positive integer.');
  let current = machine;
  let count = 0;
  let lastTransition = '';
  while (!current.halted && count < maxSteps) {
    lastTransition = machineTransition(current);
    current = stepMachine(current);
    count += 1;
  }
  return { machine: current, executed: count, limited: !current.halted, lastTransition };
}

export function machineOutput(machine) {
  if (machine.tape.size === 0) return '';
  const min = Math.min(...machine.tape.keys());
  const max = Math.max(...machine.tape.keys());
  return Array.from({ length: max - min + 1 }, (_, offset) => machine.tape.get(min + offset) ?? '□').join('');
}

export function machineTransition(machine) {
  if (machine.halted) return '';
  const symbol = machine.tape.get(machine.head) ?? '□';
  const transition = transitionTable[`${machine.state}:${symbol}`];
  if (!transition) return '';
  const move = transition.move < 0 ? 'L' : 'R';
  return `q${machine.state} · ${symbol} → ${transition.write} · ${move} · q${transition.next}`;
}
