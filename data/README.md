# Project registry

`project-registry.json` is the canonical index for the 18 project chapters and their locally available experiences. It holds stable project IDs, bilingual names and summaries, case-study/experience routes, local experience versions, runtime dependencies, related IDs, provenance and publication boundaries.

The Projects exhibition remains authored HTML because its chapter compositions are intentionally art-directed. The Playground directory is generated from the registry:

```sh
node scripts/build-playground.mjs
node --test tests/project-registry.test.mjs
```

The generator checks registry IDs against the project exhibition and verifies that all local case-study, cover, experience, quickstart and related-project routes resolve before writing a static, no-JavaScript-capable page. Keep each existing case-study's source-backed prose and static navigation in its page. When a project needs more than one experience, use `additionalExperiences` so distinct implementations remain separately discoverable. Preserve the historical/independent boundary in both pages, then run the generator and tests.

Version strings describe local implementation state; they are not release tags unless a versioned source release is explicitly named. Browser demonstrations use native ES modules unless the record states otherwise. No credentials, private paths, or personal repositories belong in this file.
