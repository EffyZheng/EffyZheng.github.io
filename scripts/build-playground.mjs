import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const registryPath = resolve(root, 'data/project-registry.json');
const outputPath = resolve(root, 'playground/index.html');

const html = (value = '') => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

async function localPathExists(route) {
  if (typeof route !== 'string' || !route.startsWith('/') || route.startsWith('//')) return false;
  const pathname = decodeURIComponent(route.split(/[?#]/, 1)[0]);
  const path = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  try { await readFile(resolve(root, `.${path}`)); return true; } catch { return false; }
}

export async function validateRegistry(registry) {
  if (registry?.schemaVersion !== 1 || !Array.isArray(registry.projects)) throw new Error('Unsupported project registry schema.');
  const ids = new Set();
  for (const project of registry.projects) {
    if (!project.id || ids.has(project.id)) throw new Error(`Missing or duplicate project id: ${project.id ?? '(empty)'}`);
    ids.add(project.id);
    if (!project.title?.en || !project.title?.zh || !project.caseStudy || !project.cover || !project.version || !Array.isArray(project.dependencies) || !Array.isArray(project.related)) {
      throw new Error(`Incomplete registry fields for ${project.id}.`);
    }
  }
  for (const project of registry.projects) {
    if (!await localPathExists(project.caseStudy)) throw new Error(`Missing case study for ${project.id}: ${project.caseStudy}`);
    if (!await localPathExists(project.cover)) throw new Error(`Missing cover for ${project.id}: ${project.cover}`);
    for (const related of project.related) if (!ids.has(related)) throw new Error(`Unknown related project ${related} from ${project.id}.`);
    if (project.experience && !await localPathExists(project.experience.route)) throw new Error(`Missing experience route for ${project.id}: ${project.experience.route}`);
    for (const experience of project.additionalExperiences ?? []) if (!await localPathExists(experience.route)) throw new Error(`Missing additional experience route for ${project.id}: ${experience.route}`);
    for (const caseStudy of project.supplementalCaseStudies ?? []) {
      if (!caseStudy.id || !caseStudy.title?.en || !caseStudy.title?.zh || !await localPathExists(caseStudy.route)) throw new Error(`Missing supplemental case study for ${project.id}: ${caseStudy.route}`);
    }
    if (project.experience?.quickstart && !await localPathExists(project.experience.quickstart)) throw new Error(`Missing quickstart route for ${project.id}.`);
  }
  const index = await readFile(resolve(root, 'projects/index.html'), 'utf8');
  const indexIds = [...index.matchAll(/data-project-id="([^"]+)"/g)].map(match => match[1]);
  if (new Set(indexIds).size !== indexIds.length || ids.size !== indexIds.length || [...ids].some(id => !indexIds.includes(id))) {
    throw new Error('Registry IDs must match the project exhibition IDs one-to-one.');
  }
  return registry.projects;
}

function localize(text) {
  return `data-en="${html(text.en)}" data-zh="${html(text.zh)}"`;
}

function featureMarkup(project, index, byId) {
  const related = project.related.slice(0, 2).map(id => byId.get(id)).filter(Boolean);
  const links = [
    `<a class="play-route" href="${html(project.experience.route)}" ${localize(project.experience.label)}>${html(project.experience.label.en)}</a>`,
    `<a class="play-case" href="${html(project.caseStudy)}" data-en="Read the case study" data-zh="阅读项目案例">Read the case study</a>`
  ];
  for (const experience of project.additionalExperiences ?? []) {
    links.push(`<a class="play-case" href="${html(experience.route)}" ${localize(experience.label)}>${html(experience.label.en)}</a>`);
  }
  for (const caseStudy of project.supplementalCaseStudies ?? []) {
    links.push(`<a class="play-case" href="${html(caseStudy.route)}" ${localize(caseStudy.title)}>${html(caseStudy.title.en)}</a>`);
  }
  if (project.experience.quickstart) links.push(`<a class="play-case" href="${html(project.experience.quickstart)}" data-en="Run locally" data-zh="在本地运行">Run locally</a>`);
  return `<article class="play-feature play-feature--${html(project.id)}">
    <a class="play-art" href="${html(project.experience.route)}" aria-label="${html(project.experience.label.en)}"><img src="${html(project.cover)}" width="640" height="800" alt="" loading="lazy"></a>
    <div class="play-feature-copy"><p class="page-context" data-en="${String(index + 1).padStart(2, '0')} / Featured experiment" data-zh="${String(index + 1).padStart(2, '0')} / 重点实验">${String(index + 1).padStart(2, '0')} / Featured experiment</p>
      <h2><a href="${html(project.experience.route)}" ${localize(project.title)}>${html(project.title.en)}</a></h2>
      <p ${localize(project.summary)}>${html(project.summary.en)}</p><div class="play-actions">${links.join('')}</div>
      <p class="play-related"><span data-en="Related" data-zh="相关项目">Related</span> ${related.map(item => `<a href="${html(item.caseStudy)}" ${localize(item.title)}>${html(item.title.en)}</a>`).join(' · ')}</p>
    </div>
  </article>`;
}

function indexMarkup(project, byId) {
  const related = project.related[0] ? byId.get(project.related[0]) : null;
  const label = project.experience.label;
  const type = project.experience.type;
  const typeCopy = type === 'developer-guide'
    ? { en: 'Developer guide', zh: '开发者指南' }
    : type === 'developer-tool'
      ? { en: 'Developer tool · report', zh: '开发者工具 · 分析报告' }
      : type === 'browser-sandbox'
        ? { en: 'Browser sandbox · local application', zh: '浏览器沙盒 · 本地应用' }
        : { en: 'Interactive browser experiment', zh: '浏览器交互实验' };
  return `<li class="play-entry play-entry--${html(project.id)}">
    <a class="play-entry-art" href="${html(project.experience.route)}" aria-label="${html(label.en)}"><img src="${html(project.cover)}" width="160" height="200" alt="" loading="lazy"></a>
    <div class="play-entry-copy"><p class="play-entry-type" ${localize(typeCopy)}>${html(typeCopy.en)}</p><h3><a href="${html(project.experience.route)}" ${localize(project.title)}>${html(project.title.en)}</a></h3><p ${localize(project.summary)}>${html(project.summary.en)}</p><p class="play-entry-case"><a href="${html(project.caseStudy)}" data-en="Read the case study" data-zh="阅读项目案例">Read the case study</a></p>
      ${related ? `<p class="play-related"><span data-en="Related" data-zh="相关项目">Related</span> <a href="${html(related.caseStudy)}" ${localize(related.title)}>${html(related.title.en)}</a></p>` : ''}
    </div><div class="play-entry-actions"><a class="play-entry-link" href="${html(project.experience.route)}" ${localize(label)}>${html(label.en)}</a>${(project.additionalExperiences ?? []).map(experience => `<a class="play-entry-link play-entry-link--secondary" href="${html(experience.route)}" ${localize(experience.label)}>${html(experience.label.en)}</a>`).join('')}</div>
  </li>`;
}

export async function buildPlayground() {
  const registry = JSON.parse(await readFile(registryPath, 'utf8'));
  const projects = await validateRegistry(registry);
  const byId = new Map(projects.map(project => [project.id, project]));
  const featuredIds = ['pacman-lab', 'git-inspector-v2', 'tiptop-v2'];
  const featured = featuredIds.map(id => byId.get(id));
  if (featured.some(project => !project?.experience)) throw new Error('Featured experience is absent from the registry.');
  const remaining = projects.filter(project => project.experience && !featuredIds.includes(project.id));
  const allExperiences = projects.flatMap(project => [project.experience, ...(project.additionalExperiences ?? [])].filter(Boolean));
  const interactiveCount = allExperiences.filter(experience => ['browser-playground', 'browser-sandbox', 'developer-tool', 'browser-game'].includes(experience.type)).length;
  const guideCount = projects.filter(project => project.experience?.type === 'developer-guide').length;
  const htmlDocument = `<!doctype html>
<html lang="en" data-theme="dark">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#18211d"><meta name="description" content="A curated collection of browser experiments and developer tools by Effy Zheng."><title>Playground — Effy Zheng</title><script>(()=>{const r=document.documentElement;try{const t=localStorage.getItem('theme');if(t==='light'||t==='dark')r.dataset.theme=t}catch{}r.classList.add('js-enabled')})()</script><link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../assets/playground.css"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/favicon.svg"></head>
<body data-page="playground" data-title-en="Playground — Effy Zheng" data-title-zh="互动实验室 — 郑婉妍">
<a class="skip-link" href="#main" data-en="Skip to main content" data-zh="跳到主要内容">Skip to main content</a>
<header class="site-header"><a class="wordmark" href="/" aria-label="Effy Zheng, home">Effy Zheng<span>.</span></a><nav class="primary-nav" aria-label="Primary navigation"><a href="/" data-en="Home" data-zh="首页">Home</a><a href="/projects/" data-en="Projects" data-zh="项目">Projects</a><a href="/playground/" aria-current="page" data-en="Playground" data-zh="互动实验室">Playground</a><a href="/about/" data-en="About" data-zh="关于">About</a><a href="/explore/" data-en="Explore" data-zh="探索">Explore</a><a href="/contact/" data-en="Contact" data-zh="联系">Contact</a></nav><div class="site-controls" role="group" aria-label="Page settings"><button id="language-toggle" type="button" aria-label="Switch to Chinese">中文</button><button id="theme-toggle" type="button" aria-label="Switch to light theme">Light</button></div></header>
<main id="main" class="playground-page">
  <header class="playground-opening"><div><p class="section-kicker" data-en="A place to test ideas" data-zh="动手验证想法">A place to test ideas</p><h1><span data-en="Try the idea." data-zh="试试这个想法。">Try the idea.</span><span data-en="See what happens." data-zh="看看会发生什么。">See what happens.</span></h1><p class="playground-lead" data-en="Small, working studies in search, data structures, parsing and play. Each experience tells you what it really runs—and what it does not." data-zh="围绕搜索、数据结构、解析和游戏构建的小型实作。每个体验都会说明它实际运行的内容，以及它不包含什么。">Small, working studies in search, data structures, parsing and play. Each experience tells you what it really runs—and what it does not.</p></div><div class="playground-totals"><dl><div><dt data-en="Browser experiences" data-zh="浏览器交互">Browser experiences</dt><dd>${interactiveCount}</dd></div><div><dt data-en="Developer guide" data-zh="开发者指南">Developer guide</dt><dd>${guideCount}</dd></div></dl><p data-en="All route links work without JavaScript." data-zh="禁用 JavaScript 后，所有页面链接仍可使用。">All route links work without JavaScript.</p></div></header>
  <section class="playground-featured" aria-labelledby="play-feature-title"><header class="play-section-heading"><p class="page-context" data-en="Begin with a deeper experiment" data-zh="从深入实验开始">Begin with a deeper experiment</p><h2 id="play-feature-title" data-en="Run the model yourself." data-zh="亲自运行模型。">Run the model yourself.</h2></header>${featured.map((project, index) => featureMarkup(project, index, byId)).join('\n')}</section>
  <section class="playground-index" aria-labelledby="play-index-title"><header class="play-section-heading play-index-heading"><p class="page-context" data-en="The open collection" data-zh="开放体验目录">The open collection</p><h2 id="play-index-title" data-en="Choose a small system." data-zh="选择一个小型系统。">Choose a small system.</h2><p data-en="Every entry opens a real implementation, a clearly bounded sandbox, or an honest developer guide. Historical coursework and independent demonstrations remain distinct." data-zh="每一项都会打开实际实现、边界明确的沙盒，或内容准确的开发指南。历史课程项目与独立演示始终区分。">Every entry opens a real implementation, a clearly bounded sandbox, or an honest developer guide. Historical coursework and independent demonstrations remain distinct.</p></header><ol class="play-index-list">${remaining.map(project => indexMarkup(project, byId)).join('\n')}</ol></section>
</main><footer class="site-footer"><a class="footer-mark" href="/">EZ.</a><a href="/projects/" data-en="Return to the project exhibition" data-zh="返回项目展览">Return to the project exhibition</a><a class="footer-email" href="mailto:wzhe0035@student.monash.edu">wzhe0035@student.monash.edu</a><span>© <span id="footer-year">2026</span> Effy Zheng</span></footer><script src="../main.js" defer></script>
</body></html>`;
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, htmlDocument);
  return { projects: projects.length, experiences: allExperiences.length, interactive: interactiveCount, guides: guideCount, outputPath };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await buildPlayground())); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
