# Bit Flip — independent ring puzzle

This portfolio experiment is a new eight-bit puzzle, separate from the historical FIT2102 falling-target game. A move XORs one position and its two neighbors on a circular byte. The goal is `0x00`. Puzzles are created by applying a deterministic sequence of valid moves to the solved state, so every generated starting state is solvable. This does not reuse coursework source, tests, instructions or assets.

## Run

From the portfolio root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/bit-flip/`. The game uses browser JavaScript only and stores no gameplay data. If JavaScript is unavailable, the page still explains the rules and shows a labeled static example state.

## Controls

- Click/tap a bit to toggle it and the two ring neighbors.
- Focus a bit and press Enter or Space; use Left/Right arrows to move focus.
- Press 1–8 to toggle a position while a bit control is focused.
- Reset restores the current pattern; Undo reverses one move; New puzzle generates another reachable pattern.

## Tests

```sh
node --test tests/bit-flip-engine.test.mjs
```

The Node tests cover the pure bit-state engine. Browser behavior and responsive layouts require a browser session; test output alone is not evidence for those checks.
