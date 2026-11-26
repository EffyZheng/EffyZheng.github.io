# Frostline: Northbound

A small, independent browser game about taking a turn-based route through cold weather. This is not the FIT2099 Java game, and it does not copy or run the course engine, source, map, characters, course assets or Gemini integration.

## Run locally

From the portfolio root, start the existing static server:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/winter-simulation/`. The game uses only local HTML, CSS and JavaScript modules; no installation, API key, backend or network service is required.

## Tests

```sh
node --test play/winter-simulation/engine.test.mjs
node --check play/winter-simulation/engine.mjs
node --check play/winter-simulation/game.mjs
```

Each valid choice advances one day. Travel advances one stop, uses one provision when available, and costs energy and warmth. Each location has one forage cache. Firewood restores warmth before the deterministic night-cold cost; rest restores energy; eating restores a little health and energy. Reaching the cabin before the ninth day with health remaining wins. If health reaches zero or the day limit passes, the run ends.

The route, cache and weather rules are explicit in `engine.mjs`. The model is deterministic to make play and tests reproducible. A static rules explanation is present when JavaScript is disabled.
