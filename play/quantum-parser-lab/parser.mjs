const MAX_SOURCE = 5000;
const MAX_TOKENS = 1000;
const MAX_DEPTH = 100;

export function tokenize(source) {
  if (typeof source !== 'string') throw new TypeError('Source must be text.');
  if (source.length > MAX_SOURCE) throw new RangeError(`Source exceeds ${MAX_SOURCE} characters.`);
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (/\s/.test(char)) { i += 1; continue; }
    const start = i;
    if (/[0-9]/.test(char)) {
      i += 1;
      while (/[0-9]/.test(source[i] ?? '')) i += 1;
      if (source[i] === '.' && /[0-9]/.test(source[i + 1] ?? '')) {
        i += 1;
        while (/[0-9]/.test(source[i] ?? '')) i += 1;
      }
      const raw = source.slice(start, i);
      tokens.push({ type: 'number', value: raw, start, end: i });
    } else if (/[A-Za-z_]/.test(char)) {
      i += 1;
      while (/[A-Za-z0-9_]/.test(source[i] ?? '')) i += 1;
      tokens.push({ type: 'identifier', value: source.slice(start, i), start, end: i });
    } else if ('+-*/^(),'.includes(char)) {
      i += 1;
      tokens.push({ type: char, value: char, start, end: i });
    } else {
      throw syntaxError(`Unexpected character “${char}”`, start);
    }
    if (tokens.length > MAX_TOKENS) throw new RangeError(`Source exceeds ${MAX_TOKENS} tokens.`);
  }
  tokens.push({ type: 'eof', value: '', start: source.length, end: source.length });
  return tokens;
}

export function parseExpression(source) {
  const tokens = tokenize(source);
  let cursor = 0;
  let depth = 0;
  const peek = () => tokens[cursor];
  const take = type => {
    if (peek().type !== type) throw syntaxError(`Expected ${typeName(type)}, found ${typeName(peek().type)}`, peek().start);
    return tokens[cursor++];
  };
  const nested = parser => {
    depth += 1;
    if (depth > MAX_DEPTH) throw new RangeError(`Expression nesting exceeds ${MAX_DEPTH} levels.`);
    try { return parser(); } finally { depth -= 1; }
  };
  const primary = () => nested(() => {
    const token = peek();
    if (token.type === 'number') { cursor += 1; return { type: 'number', value: Number(token.value), raw: token.value, span: [token.start, token.end] }; }
    if (token.type === 'identifier') {
      cursor += 1;
      if (peek().type !== '(') return { type: 'identifier', name: token.value, span: [token.start, token.end] };
      take('(');
      const args = [];
      if (peek().type !== ')') {
        args.push(expression());
        while (peek().type === ',') { take(','); args.push(expression()); }
      }
      const close = take(')');
      return { type: 'call', name: token.value, args, span: [token.start, close.end] };
    }
    if (token.type === '(') {
      take('(');
      const value = expression();
      const close = take(')');
      return { type: 'group', value, span: [token.start, close.end] };
    }
    throw syntaxError(`Expected a number, name, or “(”; found ${typeName(token.type)}`, token.start);
  });
  const power = () => {
    const left = primary();
    if (peek().type !== '^') return left;
    take('^');
    const right = unary();
    return { type: 'binary', operator: '^', left, right, span: [left.span[0], right.span[1]] };
  };
  const unary = () => {
    if (peek().type === '+' || peek().type === '-') {
      const op = tokens[cursor++];
      const argument = unary();
      return { type: 'unary', operator: op.type, argument, span: [op.start, argument.span[1]] };
    }
    return power();
  };
  const term = () => {
    let left = unary();
    while (peek().type === '*' || peek().type === '/') {
      const op = tokens[cursor++];
      const right = unary();
      left = { type: 'binary', operator: op.type, left, right, span: [left.span[0], right.span[1]] };
    }
    return left;
  };
  const expression = () => {
    let left = term();
    while (peek().type === '+' || peek().type === '-') {
      const op = tokens[cursor++];
      const right = term();
      left = { type: 'binary', operator: op.type, left, right, span: [left.span[0], right.span[1]] };
    }
    return left;
  };
  if (peek().type === 'eof') throw syntaxError('Expression is empty', 0);
  const ast = expression();
  if (peek().type !== 'eof') throw syntaxError(`Unexpected ${typeName(peek().type)} after expression`, peek().start);
  return { ast, tokens: tokens.slice(0, -1) };
}

function typeName(type) {
  return ({ eof: 'end of input', number: 'number', identifier: 'name' })[type] ?? `“${type}”`;
}

function syntaxError(message, offset) {
  const error = new SyntaxError(`${message} at character ${offset + 1}.`);
  error.offset = offset;
  return error;
}
