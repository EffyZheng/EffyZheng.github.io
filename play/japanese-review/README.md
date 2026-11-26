# Japanese Review Session

A browser-only spaced-repetition exercise with eight common synthetic vocabulary examples. It is separate from the personal Japanese Learning Log and contains no study notes or progress records.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/japanese-review/`.

Reveal a word, choose Again / Hard / Good / Easy (mapped to SM-2 quality values 1, 3, 4 and 5), and continue through the set. The scheduler calculates intervals and an ease factor but keeps session state only in page memory; reload resets it. It does not make a language-proficiency claim.

## Validate

```sh
node --test play/japanese-review/scheduler.test.mjs
node --check play/japanese-review/scheduler.mjs
node --check play/japanese-review/app.mjs
```

AI assistance was used to implement this independent educational experience. No private vocabulary, learning history or original application source is included.
