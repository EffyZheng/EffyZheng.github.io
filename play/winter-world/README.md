# Frostline World Lab

An independent browser tile-world editor and deterministic survival simulation. It is separate from the FIT2099 team project and does not use the course source, map, engine, characters or assets. Development used AI assistance.

## Run locally

From the portfolio root:

```sh
python3 -m http.server 5058 --bind 127.0.0.1
```

Open the local preview server path `/play/winter-world/`. It uses browser-native ES modules and needs no package installation, API key, backend or network service.

## Try it

1. Select a brush, then click a tile to paint forest, snow, ice or cliff; place the start, shelter, food and wood.
2. Adjust map dimensions or create a repeatable map with an integer seed. A blocked route is explained, and the expedition remains unavailable until a valid path exists.
3. Give the map a name and save/load it in this browser. Browser storage is optional; if it is denied, the page says the map will not survive a reload.
4. Start the expedition. Focus the map and use arrow keys, tap the direction pad, or choose rest, fire or food from the survival actions.

## Model notes

The game engine is a pure ES module. `validateScenario` checks dimensions, terrain, resources, endpoints and path connectivity. Seeded generation uses a small xorshift PRNG and carves a known passable route before scattering supplies. Each action advances one turn; terrain changes energy and warmth costs, weather is deterministic from the seed and turn, and supplies are removed from the world on pickup. The game ends at the shelter, at zero health, or after 36 turns.

This is an authored teaching model rather than a port of the FIT2099 Java engine. It does not implement the course NPCs, inventory classes, Gemini service, original maps or team mechanics. Local save data remains in the current browser profile; there are no accounts, sync or backup.

## Tests

```sh
node --test play/winter-world/engine.test.mjs
node --check play/winter-world/engine.mjs
node --check play/winter-world/world.mjs
```
