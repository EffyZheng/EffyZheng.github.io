# Hexfall — independent Bit Flip arcade

Hexfall is an independent browser-native arcade modernization built for this portfolio. It shares the broad idea of matching a falling hexadecimal value to a binary byte with the historical FIT2102 game, but does not copy its source, tests, assignment materials or assets. The separate ring-XOR puzzle remains available at `/play/bit-flip/`.

The game runs a deterministic seeded simulation in `engine.mjs`: eight lanes, binary/hex/mixed targets, player lane movement, byte switches, projectiles, exact-value collision checks, missed-target lives, score multipliers, wave speed and spawn progression, and pause/restart state. `game.mjs` draws that live state to a responsive Canvas and exposes byte switches, status and active target values to assistive technology. Sound uses the browser Web Audio API only after the visitor enables it. It defaults to muted.

This is a new AI-assisted portfolio implementation. The falling-target arcade feature set is not attributed to the old coursework submission. Canvas effects become static labels under reduced motion; essential target movement remains because it is the game mechanic. Without JavaScript, the page shows a static example and all controls remain disabled.

## Run locally

From the portfolio root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/bit-flip-arcade/`.

## Controls

- Click a bit switch or press `1`–`8` to form the target byte.
- Use `←` / `→` or `A` / `D` to move the shooter; click/tap a lane in the arena to position it.
- Fire with `Space` or the visible Fire button.
- Press `P` or the Pause button to pause/resume.
- Restart starts a new run. Challenge representation and pace are selected before starting.
- Enable sound manually; it is muted by default.

## Verify

```sh
node --test tests/bit-flip-arcade-engine.test.mjs
node --check play/bit-flip-arcade/engine.mjs
node --check play/bit-flip-arcade/game.mjs
```

The test file covers conversion, deterministic challenge generation, input and lane bounds, projectile state, collision scoring, escaped targets, pause and invalid configuration. Browser interaction and visual review are separate checks and are documented in the private project validation matrix.
