# Small Model Lab

An independent browser-only finite-domain CSP teaching experiment. It is deliberately a tiny custom language, not a MiniZinc-compatible compiler and not the FIT2102 coursework implementation.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/minizinc-playground/`.

## Supported syntax

```text
var name in integer..integer;
constraint linear-expression RELATION linear-expression;
solve satisfy;
```

Linear expressions contain declared variables, signed integer constants, addition and subtraction. Relations are `=`, `!=`, `<`, `<=`, `>` and `>=`. Domains are inclusive integer ranges. The solver uses deterministic declaration-order backtracking and interval bounds to prune partial assignments. Limits are 20,000 model characters, 8 variables, 50 values per domain, safe JavaScript integers, 50,000 visited nodes and 50 displayed solutions. If a cap is reached, output explicitly marks the run as incomplete.

Arrays, sets, multiplication, Boolean combinators, optimization objectives, comments and general MiniZinc syntax are not supported. Models remain in the page and are processed locally.

## Validate

```sh
node --test play/minizinc-playground/solver.test.mjs
node --check play/minizinc-playground/solver.mjs
node --check play/minizinc-playground/app.mjs
```

This AI-assisted experiment uses no FIT2102 parser, solver, assignment tests, specification or assets.
