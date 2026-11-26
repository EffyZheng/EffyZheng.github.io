const STATEMENT = {
  declaration: /^var\s+([A-Za-z][A-Za-z0-9_]*)\s+in\s+(-?\d+)\.\.(-?\d+)\s*;$/,
  constraint: /^constraint\s+(.+?)\s*(<=|>=|!=|=|<|>)\s*(.+?)\s*;$/,
  solve: /^solve\s+satisfy\s*;$/,
};
const MAX_MODEL_LENGTH = 20000;

function requireSafeInteger(value, label) {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${label} must remain within JavaScript’s safe integer range.`);
  return value;
}

function parseExpression(source, line) {
  const tokens = [];
  let offset = 0;
  while (offset < source.length) {
    if (/\s/.test(source[offset])) { offset += 1; continue; }
    const match = /^(?:[A-Za-z][A-Za-z0-9_]*|\d+|[+-])/.exec(source.slice(offset));
    if (!match) throw new SyntaxError(`Line ${line}: invalid expression near “${source.slice(offset)}”.`);
    tokens.push(match[0]); offset += match[0].length;
  }
  if (tokens.length === 0) throw new SyntaxError(`Line ${line}: expression is empty.`);
  let index = 0;
  let sign = 1;
  if (tokens[index] === '+' || tokens[index] === '-') {
    if (tokens[index] === '-') sign = -1;
    index += 1;
  }
  const coefficients = new Map();
  let constant = 0;
  let expectTerm = true;
  while (index < tokens.length) {
    if (!expectTerm) {
      if (tokens[index] !== '+' && tokens[index] !== '-') throw new SyntaxError(`Line ${line}: expected + or - in expression.`);
      sign = tokens[index] === '-' ? -1 : 1;
      index += 1;
      expectTerm = true;
      continue;
    }
    const token = tokens[index++];
    if (/^[+-]$/.test(token)) throw new SyntaxError(`Line ${line}: expected a value after an operator.`);
    if (/^\d+$/.test(token)) constant = requireSafeInteger(constant + sign * requireSafeInteger(Number(token), `Line ${line} integer`), `Line ${line} expression`);
    else coefficients.set(token, requireSafeInteger((coefficients.get(token) ?? 0) + sign, `Line ${line} coefficient`));
    expectTerm = false;
  }
  if (expectTerm) throw new SyntaxError(`Line ${line}: expression cannot end with an operator.`);
  return { coefficients, constant };
}

export function parseModel(source) {
  if (typeof source !== 'string') throw new TypeError('Model must be text.');
  if (source.length > MAX_MODEL_LENGTH) throw new RangeError(`Models are limited to ${MAX_MODEL_LENGTH} characters.`);
  const variables = new Map();
  const constraints = [];
  let hasSolve = false;
  const lines = source.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const lineNumber = index + 1;
    const line = lines[index].trim();
    if (!line) continue;
    if (hasSolve) throw new SyntaxError(`Line ${lineNumber}: solve satisfy; must be the final statement.`);
    let match = STATEMENT.declaration.exec(line);
    if (match) {
      const [, name, lowText, highText] = match;
      const low = requireSafeInteger(Number(lowText), `Line ${lineNumber} lower bound`);
      const high = requireSafeInteger(Number(highText), `Line ${lineNumber} upper bound`);
      if (variables.has(name)) throw new SyntaxError(`Line ${lineNumber}: “${name}” is declared more than once.`);
      if (low > high) throw new RangeError(`Line ${lineNumber}: domain lower bound exceeds upper bound.`);
      if (high - low + 1 > 50) throw new RangeError(`Line ${lineNumber}: domains are limited to 50 values.`);
      if (variables.size >= 8) throw new RangeError(`Line ${lineNumber}: models are limited to 8 variables.`);
      variables.set(name, Array.from({ length: high - low + 1 }, (_, i) => low + i));
      continue;
    }
    match = STATEMENT.constraint.exec(line);
    if (match) {
      const [, leftSource, relation, rightSource] = match;
      constraints.push({ line: lineNumber, left: parseExpression(leftSource, lineNumber), relation, right: parseExpression(rightSource, lineNumber) });
      continue;
    }
    if (STATEMENT.solve.test(line)) { hasSolve = true; continue; }
    throw new SyntaxError(`Line ${lineNumber}: statement is outside this playground’s supported syntax.`);
  }
  if (variables.size === 0) throw new SyntaxError('Declare at least one variable.');
  if (!hasSolve) throw new SyntaxError('Add “solve satisfy;” as the final statement.');
  for (const constraint of constraints) {
    for (const name of [...constraint.left.coefficients.keys(), ...constraint.right.coefficients.keys()]) {
      if (!variables.has(name)) throw new SyntaxError(`Line ${constraint.line}: variable “${name}” is not declared.`);
    }
  }
  return { variables, constraints };
}

function difference(constraint) {
  const coefficients = new Map(constraint.left.coefficients);
  for (const [name, coefficient] of constraint.right.coefficients) coefficients.set(name, requireSafeInteger((coefficients.get(name) ?? 0) - coefficient, `Line ${constraint.line} coefficient`));
  return { line: constraint.line, coefficients, constant: requireSafeInteger(constraint.left.constant - constraint.right.constant, `Line ${constraint.line} expression`), relation: constraint.relation };
}

function interval(expression, variables, assignment) {
  let min = expression.constant;
  let max = expression.constant;
  for (const [name, coefficient] of expression.coefficients) {
    if (assignment.has(name)) {
      const term = requireSafeInteger(coefficient * assignment.get(name), 'Constraint term');
      min = requireSafeInteger(min + term, 'Constraint bound'); max = requireSafeInteger(max + term, 'Constraint bound'); continue;
    }
    const domain = variables.get(name);
    const a = requireSafeInteger(coefficient * domain[0], 'Constraint term'); const b = requireSafeInteger(coefficient * domain.at(-1), 'Constraint term');
    min = requireSafeInteger(min + Math.min(a, b), 'Constraint bound'); max = requireSafeInteger(max + Math.max(a, b), 'Constraint bound');
  }
  return [min, max];
}

function feasible(relation, low, high) {
  if (relation === '=') return low <= 0 && high >= 0;
  if (relation === '!=') return low !== 0 || high !== 0;
  if (relation === '<=') return low <= 0;
  if (relation === '<') return low < 0;
  if (relation === '>=') return high >= 0;
  return high > 0;
}

export function solveModel(source, { maxNodes = 50000, maxSolutions = 50, traceLimit = 500 } = {}) {
  if (!Number.isInteger(maxNodes) || maxNodes < 1 || !Number.isInteger(maxSolutions) || maxSolutions < 1) throw new RangeError('Solver limits must be positive integers.');
  if (!Number.isInteger(traceLimit) || traceLimit < 1 || traceLimit > 2000) throw new RangeError('Trace limit must be an integer from 1 to 2000.');
  const model = parseModel(source);
  const constraints = model.constraints.map(difference);
  const names = [...model.variables.keys()];
  const assignment = new Map();
  const solutions = [];
  const trace = [];
  let nodes = 0;
  let pruned = 0;
  let limited = false;
  let traceTruncated = false;
  let limitRecorded = false;

  function record(event) {
    if (trace.length < traceLimit) trace.push({ ...event, assignment: Object.fromEntries(assignment) });
    else traceTruncated = true;
  }

  function visit(depth) {
    if (nodes >= maxNodes || solutions.length >= maxSolutions) {
      limited = true;
      if (!limitRecorded) {
        record({ kind: 'limit', node: nodes, depth, reason: nodes >= maxNodes ? 'nodes' : 'solutions' });
        limitRecorded = true;
      }
      return;
    }
    nodes += 1;
    record({ kind: 'visit', node: nodes, depth });
    for (const constraint of constraints) {
      const [low, high] = interval(constraint, model.variables, assignment);
      if (!feasible(constraint.relation, low, high)) {
        pruned += 1;
        record({ kind: 'prune', node: nodes, depth, line: constraint.line, relation: constraint.relation, interval: [low, high] });
        return;
      }
    }
    if (depth === names.length) {
      solutions.push(Object.fromEntries(names.map(name => [name, assignment.get(name)])));
      record({ kind: 'solution', node: nodes, depth });
      return;
    }
    const name = names[depth];
    for (const value of model.variables.get(name)) {
      assignment.set(name, value);
      visit(depth + 1);
      assignment.delete(name);
      if (limited) return;
    }
  }
  visit(0);
  return { variables: names, solutions, nodes, pruned, limited, constraintCount: constraints.length, trace, traceTruncated };
}
