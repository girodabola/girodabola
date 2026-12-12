'use strict';
// Migration preview only. The GitHub Pages production build is not modified.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
cp.execFileSync(process.execPath,['scripts/build-seo.cjs'],{stdio:'inherit'});
const root=path.resolve('_site');
// Endereço oficial aprovado; modo preview explícito conserva noindex.
const newBase='https://ogirodabola.pages.dev';
const oldBase='https://girodabola.github.io';
const release=process.env.GIRO_CLOUDFLARE_RELEASE!=='preview';
// Publish only known public files. Never expose backend source or workflow files.
const allowed=new Set(['index.html','noticias','privacidade','sobre','contato','termos','guia','images','robots.txt','sitemap.xml','ads.txt','googled71e59f5ed9f29e5.html']);
for(const entry of fs.readdirSync(root))if(!allowed.has(entry))fs.rmSync(path.join(root,entry),{recursive:true,force:true});
// Preserve original canonical URLs during validation; don't create duplicate search results.
fs.writeFileSync(path.join(root,'_headers'),'/*\n'+(release?'':'  X-Robots-Tag: noindex\n')+'  X-Content-Type-Options: nosniff\n');
function mark(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())mark(p);else if(f.name.endsWith('.html')&&!/^google[a-f0-9]+\.html$/.test(f.name)){let html=fs.readFileSync(p,'utf8');if(!html.includes('</head>'))throw Error('Missing head: '+p);if(release){html=html.split(oldBase).join(newBase).split(encodeURIComponent(oldBase)).join(encodeURIComponent(newBase));}else{html=html.replace('</head>','<meta name="robots" content="noindex"></head>');}fs.writeFileSync(p,html)}}}
mark(root);
if(release){const sitemap=path.join(root,'sitemap.xml');fs.writeFileSync(sitemap,fs.readFileSync(sitemap,'utf8').split(oldBase).join(newBase));}
fs.writeFileSync(path.join(root,'robots.txt'),'User-agent: *\nAllow: /\n'+(release?'Sitemap: '+newBase+'/sitemap.xml\n':''));
for(const s of ['sobre','contato','termos','guia'])if(!fs.existsSync(path.join(root,s,'index.html')))throw Error('Missing institutional page: '+s);
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
if(!home.includes((release?newBase:oldBase)+'/')||!home.includes('animation:introK')||!home.includes('google-adsense-account')||home.includes('adsbygoogle.js'))throw Error('Preview integrity failed');
if(!fs.existsSync(path.join(root,'noticias','manifest.json'))||!fs.existsSync(path.join(root,'ads.txt'))||!fs.existsSync(path.join(root,'privacidade','index.html')))throw Error('Missing required public asset');
console.log('Cloudflare build ready: '+(release?'new canonical URLs; indexable':'old canonical URLs; noindex')+'; original layout; no live ads; public files only.');
