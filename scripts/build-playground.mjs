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

const experienceTypes = {
  'browser-game': { en: 'Browser game', zh: '浏览器游戏' },
  'browser-playground': { en: 'Interactive browser study', zh: '浏览器交互实验' },
  'browser-sandbox': { en: 'Browser sandbox', zh: '浏览器沙盒' },
  'developer-tool': { en: 'Developer tool · sample report', zh: '开发者工具 · 示例报告' },
  'developer-guide': { en: 'Developer guide', zh: '开发者指南' }
};

const monthNumbers = new Map(['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((month, index) => [month, index + 1]));
function dateParts(value) {
  const match = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})$/.exec(value ?? '');
  return match ? { month: monthNumbers.get(match[1]), year: Number(match[2]) } : { month: 0, year: 0 };
}
function chineseDate(value) {
  const { month, year } = dateParts(value);
  return month && year ? `${year}年${month}月` : value;
}
function experienceAction(project) {
  const type = project.experience.type;
  if (type === 'developer-tool') return { en: 'Inspect the sample report', zh: '查看示例报告' };
  if (type === 'developer-guide') return { en: 'Open the developer guide', zh: '打开开发者指南' };
  return { en: 'Launch experiment', zh: '启动实验' };
}
function experienceStage(project, index) {
  const type = experienceTypes[project.experience.type] ?? { en: 'Interactive experience', zh: '交互体验' };
  const stageId = `play-${project.id}`;
  const action = experienceAction(project);
  const technologies = project.dependencies.slice(0, 4).map(item => item.name);
  return `<li class="archive-entry play-stage play-stage--${html(project.id)}${index === 0 ? ' is-current' : ''}" id="${html(stageId)}" data-project-id="${html(stageId)}" data-project-date="${html(project.date)}" data-project-category="${html(project.experience.type)}" data-project-tags="${html(technologies.join(','))}" data-project-route="${html(project.experience.route)}">
    <figure class="entry-art" style="view-transition-name: play-art-${html(project.id)}"><a class="entry-cover" href="${html(project.experience.route)}"><img src="${html(project.cover)}" width="640" height="800" alt=""${index === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}><span class="projects-visually-hidden" ${localize({en: `Open ${project.title.en} experience`, zh: `${project.title.zh}体验`})}>Open ${html(project.title.en)} experience</span></a></figure>
    <div class="entry-copy"><p class="entry-type" ${localize(type)}>${html(type.en)}</p><h2><a href="${html(project.experience.route)}" ${localize(project.title)}>${html(project.title.en)}</a></h2><p ${localize(project.summary)}>${html(project.summary.en)}</p><ul class="tag-list">${technologies.map(name => `<li>${html(name)}</li>`).join('')}</ul><div class="play-stage-actions"><a class="play-launch" href="${html(project.experience.route)}" ${localize(action)}>${html(action.en)}</a><a class="play-case" href="${html(project.caseStudy)}" data-en="Read the case study" data-zh="阅读项目案例">Read the case study</a></div></div>
  </li>`;
}

function timelineItem(project, index) {
  const stageId = `play-${project.id}`;
  const type = experienceTypes[project.experience.type] ?? { en: 'Interactive experience', zh: '交互体验' };
  return `<li><a href="#${html(stageId)}" data-project-target="${html(stageId)}"${index === 0 ? ' aria-current="true"' : ''}><span class="timeline-date" data-en="${html(project.date)}" data-zh="${html(chineseDate(project.date))}">${html(project.date)}</span><span class="timeline-name" ${localize(project.title)}>${html(project.title.en)}</span><span class="timeline-category" ${localize(type)}>${html(type.en)}</span></a></li>`;
}

export async function buildPlayground() {
  const registry = JSON.parse(await readFile(registryPath, 'utf8'));
  const projects = await validateRegistry(registry);
  const experiences = projects.filter(project => project.experience).sort((a, b) => {
    const dateA = dateParts(a.date), dateB = dateParts(b.date);
    return dateA.year - dateB.year || dateA.month - dateB.month || projects.indexOf(a) - projects.indexOf(b);
  });
  if (!experiences.length) throw new Error('No registered experiences are available.');
  const allExperiences = projects.flatMap(project => [project.experience, ...(project.additionalExperiences ?? [])].filter(Boolean));
  const interactiveCount = allExperiences.filter(experience => ['browser-playground', 'browser-sandbox', 'developer-tool', 'browser-game'].includes(experience.type)).length;
  const guideCount = projects.filter(project => project.experience?.type === 'developer-guide').length;
  const htmlDocument = `<!doctype html>
<html lang="en" data-theme="dark">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#18211d"><meta name="description" content="A curated collection of browser experiments and developer tools by Effy Zheng."><title>Playground — Effy Zheng</title><script>(()=>{const r=document.documentElement;try{const t=localStorage.getItem('theme');if(t==='light'||t==='dark')r.dataset.theme=t}catch{}r.classList.add('js-enabled')})()</script><link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../assets/playground.css"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/favicon.svg"></head>
<body data-page="playground" data-title-en="Playground — Effy Zheng" data-title-zh="互动实验室 — 郑婉妍">
<a class="skip-link" href="#main" data-en="Skip to main content" data-zh="跳到主要内容">Skip to main content</a>
<header class="site-header"><a class="wordmark" href="/" aria-label="Effy Zheng, home">Effy Zheng<span>.</span></a><nav class="primary-nav" aria-label="Primary navigation"><a href="/" data-en="Home" data-zh="首页">Home</a><a href="/projects/" data-en="Projects" data-zh="项目">Projects</a><a href="/playground/" aria-current="page" data-en="Playground" data-zh="互动实验室">Playground</a><a href="/about/" data-en="About" data-zh="关于">About</a><a href="/explore/" data-en="Explore" data-zh="探索">Explore</a><a href="/contact/" data-en="Contact" data-zh="联系">Contact</a></nav><div class="site-controls" role="group" aria-label="Page settings"><button id="language-toggle" type="button" aria-label="Switch to Chinese">中文</button><button id="theme-toggle" type="button" aria-label="Switch to light theme">Light</button></div></header>
<main id="main" class="gallery-page playground-gallery">
  <header class="gallery-opening playground-gallery-opening"><p class="page-context" data-en="Playground / Working experiences" data-zh="互动实验室 / 可运行体验">Playground / Working experiences</p><h1 id="playground-title" data-en="Try an idea. See what happens." data-zh="试试一个想法，看看会发生什么。">Try an idea. See what happens.</h1><p data-en="Move through playable studies, a generated report, a local application sandbox and a developer guide. Choose a chapter from the timeline, or scroll naturally through the collection." data-zh="在可游玩的实验、生成式报告、本地应用沙盒与开发者指南之间探索。可从时间索引选择章节，也可自然滚动浏览。">Move through playable studies, a generated report, a local application sandbox and a developer guide. Choose a chapter from the timeline, or scroll naturally through the collection.</p><a class="return-link" href="/projects/" data-en="Back to the project exhibition" data-zh="返回项目展览">Back to the project exhibition</a></header>
  <nav class="timeline-rail playground-timeline" aria-label="Experience timeline"><ol class="timeline-list">${experiences.map(timelineItem).join('\n')}</ol></nav>
  <ol class="vertical-archive featured-stages playground-stages" aria-label="Interactive experience chapters">${experiences.map(experienceStage).join('\n')}</ol>
</main><footer class="site-footer"><a class="footer-mark" href="/">EZ.</a><a href="/projects/" data-en="Return to the project exhibition" data-zh="返回项目展览">Return to the project exhibition</a><a class="footer-email" href="mailto:wzhe0035@student.monash.edu">wzhe0035@student.monash.edu</a><span>© <span id="footer-year">2026</span> Effy Zheng</span></footer><script src="../main.js" defer></script>
</body></html>`;
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, htmlDocument);
  return { projects: projects.length, experiences: allExperiences.length, interactive: interactiveCount, guides: guideCount, stages: experiences.length, outputPath };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await buildPlayground())); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
