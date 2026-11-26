# Review Signal Notes

An independent browser-only teaching experiment that applies a small, transparent set of text-pattern rules to the text in the page. It is not the hackathon backend, does not copy its scoring pipeline, and does not classify reviews as genuine or deceptive.

## Run locally

From the portfolio root:

```sh
python3 -m http.server 5058
```

Open the local preview server path `/play/review-signal-lab/`. No installation, backend, API, file access, storage or network request is used.

## Rules and limits

The illustrative point total comes from promotional phrases, urgency phrases, repeated emphasis marks, uppercase words, triply repeated content terms, and very short text. Each cue is displayed with its matched text and contribution. These hand-written weights are not calibrated, do not represent probabilities, and have no measured accuracy. Ordinary writers can use these patterns, and deceptive reviews can avoid them.

Only synthetic examples are supplied. User-entered text remains in the page and is not persisted or transmitted; the input is limited to 2,000 characters. The demo is distinct from the team hackathon prototype and does not expose its API or imply publication consent.

## Verify

```sh
node --test play/review-signal-lab/scorer.test.mjs
node --check play/review-signal-lab/scorer.mjs
node --check play/review-signal-lab/app.mjs
git diff --check
```
