# Geo Explorer

An independent browser simulation using original synthetic maps and a small state model. The rover moves over a toroidal grid, cannot enter water, expends more energy on rough terrain, and records visited cells and landmarks.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/geo-explorer/`. The ES modules require an HTTP server.

## Validate

```sh
node --test play/geo-explorer/simulation.test.mjs
node --check play/geo-explorer/simulation.mjs
node --check play/geo-explorer/app.mjs
```

Tests cover rectangular map validation, horizontal and vertical wraparound, terrain energy, one-time landmark discovery, blocked water, reset and invalid inputs.

## Provenance

This is an AI-assisted, independently authored portfolio experiment. It uses synthetic maps and generic simulation rules, not FIT1045 source, maps, assignment instructions or assets. It is not the original coursework application.
