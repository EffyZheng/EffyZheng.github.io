# Binary Machine

A browser-only, step-driven deterministic Turing machine that increments a binary word. It is a new educational implementation and is explicitly separate from the FIT2014 Tuatara coursework artifact; it does not claim to reproduce or validate SuperIncSeq.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/turing-machine/`.

Enter 1–16 binary digits, then use **Step** to inspect one transition or **Run to halt** to finish. The example `1011` becomes `1100`; `111` grows a cell and becomes `1000`. The machine uses a sparse integer-indexed tape and a six-rule deterministic transition table. The run button has a 100-step guard.

## Validate

```sh
node --test play/turing-machine/engine.test.mjs
node --check play/turing-machine/engine.mjs
node --check play/turing-machine/app.mjs
```

AI assistance was used to implement this independent demonstration. No course source, machine file, assignment specification, test or asset is included.
