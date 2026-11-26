import { parseExpression } from './parser.mjs';

const source = document.querySelector('#expression-input');
const tokenList = document.querySelector('#token-list');
const astOutput = document.querySelector('#ast-output');
const status = document.querySelector('#parser-status');
const errorOutput = document.querySelector('#parse-error');
const parseButton = document.querySelector('#parse-expression');

const msg = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
function publicAst(node) {
  switch (node.type) {
    case 'number': return { type: node.type, value: node.value };
    case 'identifier': return { type: node.type, name: node.name };
    case 'group': return { type: node.type, value: publicAst(node.value) };
    case 'unary': return { type: node.type, operator: node.operator, argument: publicAst(node.argument) };
    case 'binary': return { type: node.type, operator: node.operator, left: publicAst(node.left), right: publicAst(node.right) };
    case 'call': return { type: node.type, name: node.name, args: node.args.map(publicAst) };
    default: throw new TypeError(`Unknown AST node: ${node.type}`);
  }
}
const typeName = type => {
  if (type === 'identifier') return msg('name', '名称');
  if (type === 'number') return msg('number', '数字');
  return type;
};

function render() {
  try {
    const result = parseExpression(source.value);
    tokenList.replaceChildren();
    for (const token of result.tokens) {
      const item = document.createElement('li');
      const type = document.createElement('code');
      const value = document.createElement('span');
      const range = document.createElement('small');
      type.textContent = typeName(token.type);
      value.textContent = token.value;
      range.textContent = `${token.start + 1}–${token.end + 1}`;
      item.append(type, value, range);
      tokenList.append(item);
    }
    document.querySelector('#token-count').textContent = String(result.tokens.length);
    astOutput.textContent = JSON.stringify(publicAst(result.ast), null, 2);
    errorOutput.hidden = true;
    status.textContent = msg(`Parsed ${result.tokens.length} tokens into an AST. No expression was evaluated.`, `已将 ${result.tokens.length} 个词法单元解析为 AST；没有对表达式求值。`);
  } catch (error) {
    tokenList.replaceChildren();
    document.querySelector('#token-count').textContent = '—';
    astOutput.textContent = '';
    errorOutput.hidden = false;
    errorOutput.textContent = localizeError(error);
    status.textContent = msg('Parsing stopped at the first error.', '解析在首个错误处停止。');
  }
}

function localizeError(error) {
  if (document.documentElement.lang.startsWith('zh')) {
    let text = error.message
      .replace('Unexpected character', '无法识别的字符')
      .replace('Expected a number, name, or “(”; found', '此处需要数字、名称或“(”；实际为')
      .replace('Expected end of input, found', '此处需要表达式结束；实际为')
      .replace('Unexpected end of input after expression', '表达式后出现了多余内容')
      .replace(/Expected “(.+)”, found (.+) at character (\d+)\./, '此处需要“$1”，实际为 $2（第 $3 个字符）')
      .replace(/Unexpected (.+) after expression at character (\d+)\./, '表达式后存在多余内容：$1（第 $2 个字符）')
      .replace(/Source exceeds (\d+) characters\./, '输入超过 $1 个字符。')
      .replace(/Source exceeds (\d+) tokens\./, '词法单元超过 $1 个。')
      .replace(/Expression nesting exceeds (\d+) levels\./, '表达式嵌套超过 $1 层。')
      .replace('Expression is empty at character 1.', '表达式为空（第 1 个字符）。')
      .replaceAll('end of input', '输入结束');
    text = text.replace(/ at character (\d+)\./, '（第 $1 个字符）');
    return text;
  }
  return error.message;
}

parseButton.disabled = false;
document.querySelector('#parser-reset').disabled = false;
parseButton.addEventListener('click', render);
document.querySelector('#parser-reset').addEventListener('click', () => {
  source.value = 'max(3 + 2 * 4, 2^3)';
  render();
  source.focus();
});
source.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    render();
  }
});
new MutationObserver(() => render()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
render();
