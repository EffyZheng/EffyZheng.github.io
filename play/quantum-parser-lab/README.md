# Expression Workshop

A browser-only tokenizer and recursive-descent parser for an independent, small arithmetic grammar. It demonstrates parsing concepts related to the Quantum Expression Lexer / Parser case study but does not copy its grammar, implement quantum syntax, or evaluate expressions.

## Run locally

From the portfolio root:

```sh
python3 -m http.server 5058
```

Open the local preview server path `/play/quantum-parser-lab/`. No package install or backend is required.

## Grammar boundary

Supports numeric literals, ASCII names, parentheses, comma-separated function-call syntax, unary plus/minus, addition, subtraction, multiplication, division and right-associative exponentiation. It outputs tokens with source ranges and an AST, but has no variable environment, function definitions, numeric evaluator, strings or assignment. Source is limited to 5,000 characters, 1,000 tokens and 100 nested primary expressions.

## Verify

```sh
node --test play/quantum-parser-lab/parser.test.mjs
node --check play/quantum-parser-lab/parser.mjs
node --check play/quantum-parser-lab/app.mjs
git diff --check
```
