import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildPlayground, validateRegistry } from '../scripts/build-playground.mjs';

const root = resolve(import.meta.dirname, '..');
const registry = JSON.parse(await readFile(resolve(root, 'data/project-registry.json'), 'utf8'));

test('registry IDs, case studies, covers, experiences, and related IDs resolve', async () => {
  const projects = await validateRegistry(registry);
  assert.equal(projects.length, 5);
  assert.equal(new Set(projects.map(project => project.id)).size, 5);
  assert.ok(projects.every(project => project.caseStudy.startsWith('/projects/')));
});

test('experience counts reflect actual registry route types', () => {
  const routes = registry.projects.flatMap(project => [project.experience, ...(project.additionalExperiences ?? [])].filter(Boolean));
  assert.equal(routes.length, 5);
  assert.equal(routes.filter(experience => ['browser-playground', 'browser-sandbox', 'developer-tool', 'browser-game'].includes(experience.type)).length, 4);
  assert.equal(routes.filter(experience => experience.type === 'developer-guide').length, 1);
});

test('generated static catalog exposes all real experience and case-study links', async () => {
  await buildPlayground();
  const html = await readFile(resolve(root, 'playground/index.html'), 'utf8');
  assert.match(html, /class="gallery-page playground-gallery"/);
  assert.match(html, /data-en="Try an idea\. See what happens\."/);
  assert.match(html, /Choose a chapter from the timeline, or scroll naturally through the collection/);
  assert.equal((html.match(/class="archive-entry play-stage/g) ?? []).length, 5);
  assert.equal((html.match(/class="timeline-rail playground-timeline"/g) ?? []).length, 1);
  assert.equal((html.match(/class="play-launch"/g) ?? []).length, 5);
  assert.equal((html.match(/class="play-case"/g) ?? []).length, 5);
  assert.doesNotMatch(html, /implementation|All route links work without JavaScript/);
  for (const project of registry.projects) {
    for (const experience of [project.experience, ...(project.additionalExperiences ?? [])].filter(Boolean)) {
      assert.ok(html.includes(`href="${experience.route}"`), `${project.id} experience link missing: ${experience.route}`);
    }
    for (const caseStudy of project.supplementalCaseStudies ?? []) {
      assert.ok(html.includes(`href="${caseStudy.route}"`), `${project.id} supplemental case-study link missing: ${caseStudy.route}`);
    }
    if (project.experience) assert.ok(html.includes(`href="${project.caseStudy}"`), `${project.id} case-study link missing`);
  }
  assert.match(html, /Pacman AI Arcade/);
  assert.match(html, /Git Repository Inspector V2/);
  assert.match(html, /TipTop V2/);
  assert.doesNotMatch(html, /Fake Food Review Detector|Winter Survival|FIT3080|FIT2102/);
  assert.doesNotMatch(html, /href="javascript:/i);
});
