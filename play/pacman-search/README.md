# Pacman Search Lab

An independent, browser-native teaching playground for BFS, Dijkstra, and A* over small hand-authored grids. It is a new portfolio experiment, not a reproduction of the FIT3080 environment or submitted implementation.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/pacman-search/`. The module uses native ES modules, so use an HTTP server instead of opening the file URL.

## Controls and model

- Select BFS, Dijkstra, or A* and one of three included maps.
- **Step** performs one actual frontier expansion; **Run search** repeatedly calls the same step operation; **Reset** creates a fresh run.
- `#` is a wall, `.` is ordinary terrain, `~` costs 5 to enter, `S` is the start, and `G` is the goal.
- BFS counts each move as one and minimizes edge count. Dijkstra and A* minimize entry cost. A* uses Manhattan distance; with four-direction movement and entry costs of at least one, that heuristic is admissible and consistent.
- The fixed neighbor order and stable insertion-order tie break make runs deterministic.

## Validate

```sh
node --test play/pacman-search/search.test.mjs
node --check play/pacman-search/search.mjs
node --check play/pacman-search/app.mjs
```

The tests cover malformed maps, unit-cost shortest paths, costly terrain, unreachable goals, deterministic stepping, and unsupported algorithms.

## Boundaries

This project is AI-assisted. The implementation uses no FIT3080 source code, supplied maps, tests, assignment assets, or recorded outputs. The historical coursework and its separate Assignment 1 / Assignment 3 implementations are described in the portfolio case study; this page does not claim to execute them.
