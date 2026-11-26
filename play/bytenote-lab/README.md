# ByteNote Structures Lab

An independent browser experiment for four general data-structure ideas: Trie prefix lookup, linear probing, FIFO/LIFO processing order and anagram grouping by sorted-character signature. It uses synthetic words and is not an exchange, blockchain, fraud detector or copy of FIT1008 coursework.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/bytenote-lab/`.

The hash demonstration sums Unicode code points for the home slot and uses linear probing; this intentionally simple hash is an explanatory choice, not a claim about production quality. Inputs are bounded to 100 short ASCII tokens. No user data is stored or transmitted.

## Validate

```sh
node --test play/bytenote-lab/structures.test.mjs
node --check play/bytenote-lab/structures.mjs
node --check play/bytenote-lab/app.mjs
```

AI assistance was used during implementation. No course code, assessment specification, supplied test, or asset is included.
