import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { INSTALL, PROJECT, RECIPES, SITE, STARTER, type Recipe } from './src/recipes';

const read = (path: string) => readFileSync(resolve(import.meta.dirname, path), 'utf8');
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const pages = RECIPES.map(r => '/' + r.path + '/');
const url = (path: string) => SITE + path;

function cards(list: Recipe[]) {
  return list.map(r => `<a href="/${r.path}/"><strong>${escape(r.title)} ↗</strong><span>${escape(r.intro)}</span></a>`).join('');
}

function html(recipe?: Recipe) {
  const title = recipe?.title ?? 'React AI chat guides';
  const description = recipe?.intro ?? 'Build a chat panel, answer from public pages and ask before making changes. Try working examples in React 19 and Next.js.';
  const canonical = url(recipe ? '/' + recipe.path + '/' : '/guides/');
  const code = (value: string, name: string) => `<div class="code"><button type="button" aria-label="Copy ${name}" data-testid="copy-${name}" hidden><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16H3V3h12v2"/></svg></button><pre><code>${escape(value)}</code></pre></div>`;
  const i = recipe ? RECIPES.indexOf(recipe) : 0;
  const others = RECIPES.slice(i+1).concat(RECIPES.slice(0,i)).slice(0,3);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · Jugaaadi Assistant</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escape(title)} · Jugaaadi Assistant">
<meta property="og:description" content="${escape(description)}">
<meta property="og:type" content="article"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/approval.gif"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/guide.css"><script defer src="/copy-example.js"></script>
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':recipe?'TechArticle':'CollectionPage',headline:title,description,url:canonical,author:{'@type':'Organization',name:'Jugaaadi'}})}</script>
</head>
<body class="assistant-root"><header><a href="/">Jugaaadi Assistant</a><nav><a href="/guides/">Guides</a><a href="/try/">Try chat ↗</a></nav></header>
<main><small>MIT LICENCE &nbsp; / &nbsp; REACT 18 + 19</small><h1>${escape(title)}</h1><p class="intro">${escape(description)}</p>
${recipe ? `<a class="primary" href="${escape(recipe.example)}" data-testid="guide-example">${escape(recipe.label)} ↗</a>
<h2>How to set it up</h2>
${recipe.path === 'build-your-own-ai-assistant' ? '<p>For guest credits, an optional fingerprint helps recognise returning browsers. <a href="/settings/#device">How it works</a> · <a href="/settings/">Search all settings</a></p>' : ''}<ol>${recipe.steps.map(step => '<li>'+escape(step)+'</li>').join('')}</ol>
${recipe.path === 'guides/react-19-ai-chat' ? '' : code(recipe.path === 'guides/express-node-ai-assistant' ? INSTALL + ' express\nnpm install -D @types/express' : INSTALL,'install')}
${code(recipe.code,'example')}<span role="status"></span>
<aside>${escape(recipe.note)}</aside><h2>More guides</h2><div class="cards">${cards(others)}</div>`
: `<a class="primary" href="/try/">Try without a key ↗</a><h2>Choose a task</h2><div class="cards">${cards(RECIPES)}</div>`}
</main><footer><a href="${STARTER}react-chat">React starter ↗</a><a href="${STARTER}next-chat">Next.js starter ↗</a><a href="${PROJECT}">GitHub ↗</a></footer></body></html>`;
}

function assets() {
  const files = new Map<string,string>();
  const links = ['/', '/guides/', '/try/', '/providers.html', '/settings/', ...pages];
  files.set('/guide.css', read('../../packages/assistant/src/styles.css') + read('./src/guide.css'));
  files.set('/guides/index.html', html());
  for (const recipe of RECIPES) files.set('/' + recipe.path + '/index.html', html(recipe));
  const component = {
    name: 'assistant', type: 'registry:component', title: 'Jugaaadi Assistant',
    description: 'A React chat panel that answers a sample question locally.',
    dependencies: ['@jugaaadi/assistant'],
    files: [{ path: 'components/jugaaadi-chat.tsx', type: 'registry:component', content: "'use client';\n\n" + read('../../examples/react-chat/Chat.tsx') }],
  };
  files.set('/r/assistant.json', JSON.stringify({ $schema: 'https://ui.shadcn.com/schema/registry-item.json', ...component }));
  files.set('/robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + SITE + '/sitemap.xml\n');
  files.set('/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    links.map(path => '<url><loc>' + url(path) + '</loc></url>').join('\n') + '</urlset>');
  files.set('/llms.txt', read('./guide-reference.md') + '\n## Guides\n\n' + RECIPES.map(r => '- [' + r.title + '](' + url('/'+r.path+'/') + '): ' + r.intro).join('\n') + '\n');
  return files;
}

export function guidePages(): Plugin {
  return {
    name: 'assistant-guides',
    transformIndexHtml: {
      order: 'pre',
      handler(source, context) {
        if (context.path !== '/index.html') return source;
        return source.replace('<div id="root"></div>', '<div id="root"><h1>Jugaaadi Assistant</h1><p>Open-source AI chat for React 18 and 19.</p><a href="/try/">Try chat</a> · <a href="/guides/">All guides</a><nav>' + cards(RECIPES) + '</nav></div>');
      },
    },
    configureServer(server) {
      const files = assets();
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? '';
        const key = files.has(path) ? path : path.replace(/\/?$/, '/index.html');
        const body = files.get(key);
        if (!body) return next();
        res.setHeader('Content-Type', (key.endsWith('.html') ? 'text/html' : key.endsWith('.css') ? 'text/css' : key.endsWith('.json') ? 'application/json' : key.endsWith('.xml') ? 'application/xml' : 'text/plain') + '; charset=utf-8');
        res.end(body);
      });
    },
    generateBundle() {
      for (const [path, source] of assets()) this.emitFile({ type: 'asset', fileName: path.slice(1), source });
    },
  };
}
