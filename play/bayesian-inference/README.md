# Bayesian inference playground

A small, independent teaching example that computes exact posterior probabilities in a three-variable synthetic weather network:

- `Rain` has prior probability 0.20.
- `Sprinkler` depends on `Rain`.
- `Wet grass` depends on both `Rain` and `Sprinkler`.

The module enumerates all eight Boolean assignments, multiplies the factorized joint probabilities, filters by observed evidence, and normalizes the query-true mass. The visible conditional probability tables are the same values used by the model. There is no sampling, network call, course model, or medical claim.

## Run locally

From the portfolio root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/bayesian-inference/`.

## Verify

```sh
node --test play/bayesian-inference/model.test.mjs
node --check play/bayesian-inference/model.mjs
node --check play/bayesian-inference/app.mjs
```

This is a separate AI-assisted educational implementation and does not reproduce the FIT3080 Netica coursework model, its data or assets.
