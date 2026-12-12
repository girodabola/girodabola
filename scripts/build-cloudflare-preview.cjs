'use strict';
// Migration preview only. The GitHub Pages production build is not modified.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
cp.execFileSync(process.execPath,['scripts/build-seo.cjs'],{stdio:'inherit'});
const root=path.resolve('_site');
// Publish only known public files. Never expose backend source or workflow files.
const allowed=new Set(['index.html','noticias','privacidade','images','robots.txt','sitemap.xml','ads.txt']);
for(const entry of fs.readdirSync(root))if(!allowed.has(entry))fs.rmSync(path.join(root,entry),{recursive:true,force:true});
// Preserve original canonical URLs during validation; don't create duplicate search results.
fs.writeFileSync(path.join(root,'_headers'),'/*\n  X-Robots-Tag: noindex\n  X-Content-Type-Options: nosniff\n');
function mark(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())mark(p);else if(f.name.endsWith('.html')){let html=fs.readFileSync(p,'utf8');if(!html.includes('</head>'))throw Error('Missing head: '+p);html=html.replace('</head>','<meta name="robots" content="noindex"></head>');fs.writeFileSync(p,html)}}}
mark(root);
fs.writeFileSync(path.join(root,'robots.txt'),'User-agent: *\nAllow: /\n');
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
if(!home.includes('https://girodabola.github.io/')||!home.includes('animation:introK')||!home.includes('google-adsense-account')||home.includes('adsbygoogle.js'))throw Error('Preview integrity failed');
if(!fs.existsSync(path.join(root,'noticias','manifest.json'))||!fs.existsSync(path.join(root,'ads.txt'))||!fs.existsSync(path.join(root,'privacidade','index.html')))throw Error('Missing required public asset');
console.log('Cloudflare preview ready: original layout, old canonical URLs, noindex, no live ads, public files only.');
