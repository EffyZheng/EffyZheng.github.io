import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExpression, tokenize } from './parser.mjs';

test('tokenizes numbers, names, punctuation and source offsets', () => {
  assert.deepEqual(tokenize('rate_2 + 3.50')[0], { type: 'identifier', value: 'rate_2', start: 0, end: 6 });
  assert.deepEqual(tokenize('rate_2 + 3.50').map(token => token.type), ['identifier', '+', 'number', 'eof']);
});

test('multiplication binds before addition and parentheses override precedence', () => {
  const { ast } = parseExpression('a + 2 * (b - 1)');
  assert.equal(ast.type, 'binary');
  assert.equal(ast.operator, '+');
  assert.equal(ast.right.operator, '*');
  assert.equal(ast.right.right.type, 'group');
  assert.equal(ast.right.right.value.operator, '-');
});

test('power is right associative and unary signs bind around power expressions', () => {
  const power = parseExpression('-2^3^2').ast;
  assert.equal(power.type, 'unary');
  assert.equal(power.argument.operator, '^');
  assert.equal(power.argument.right.operator, '^');
  assert.equal(parseExpression('2^-3').ast.right.operator, '-');
});

test('parses function calls with zero or multiple arguments', () => {
  const { ast } = parseExpression('max(1, abs(-2), 3 + 4)');
  assert.equal(ast.type, 'call');
  assert.equal(ast.args.length, 3);
  assert.equal(ast.args[1].name, 'abs');
});

test('reports lexical and syntax errors with character offsets', () => {
  assert.throws(() => tokenize('2 @ 3'), error => error.offset === 2 && /character 3/.test(error.message));
  assert.throws(() => parseExpression('1 +'), error => error.offset === 3 && /Expected a number/.test(error.message));
  assert.throws(() => parseExpression('(1 + 2'), /Expected “\)”/);
  assert.throws(() => parseExpression('1 2'), /after expression/);
  assert.throws(() => parseExpression(''), /Expression is empty/);
});

test('enforces input, token and nesting bounds', () => {
  assert.throws(() => tokenize('1'.repeat(5001)), RangeError);
  assert.throws(() => tokenize(Array(1002).fill('1').join('+')), RangeError);
  assert.throws(() => parseExpression('('.repeat(102) + '1' + ')'.repeat(102)), RangeError);
});
