'use strict';
// Replace only the old deployment artifact, never the repository source or Cloudflare build.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve('_site'),OLD='https://girodabola.github.io',NEW='https://ogirodabola.pages.dev';
const slugOk=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=180;
const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function redirect(target){
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>O Giro da Bola — novo endereço</title><link rel="canonical" href="'+esc(target)+'"><script>location.replace('+JSON.stringify(target)+'+location.search+location.hash);</script><meta http-equiv="refresh" content="0;url='+esc(target)+'"></head><body><p>O Giro da Bola mudou de endereço. <a href="'+esc(target)+'">Acesse o portal atual.</a></p></body></html>\n';
}
async function get(p){
 const r=await fetch(NEW+p,{signal:AbortSignal.timeout(25000),redirect:'follow'});if(!r.ok)throw Error('Cloudflare '+p+' HTTP '+r.status);return r;
}
async function main(){
 // Do not replace the old site until the new site is publicly reachable and indexable.
 const h=await get('/'),html=await h.text();
 assert.ok(html.includes('<link rel="canonical" href="'+NEW+'/">'));
 assert.ok(!/noindex/i.test(h.headers.get('x-robots-tag')||'')&&!/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html));
 assert.ok(html.includes('animation:introK')&&html.includes('google-adsense-account')&&!html.includes('adsbygoogle.js'));
 const manifest=await (await get('/noticias/manifest.json')).json();
 assert.ok(Array.isArray(manifest)&&manifest.length&&manifest.every(slugOk));
 const xml=await (await get('/sitemap.xml')).text();assert.ok(xml.includes('<loc>'+NEW+'/</loc>')&&!xml.includes(OLD));
 const robots=await (await get('/robots.txt')).text();assert.ok(robots.includes('Sitemap: '+NEW+'/sitemap.xml'));
 const ad=await (await get('/ads.txt')).text();assert.equal(ad.trim(),'google.com, pub-2234911625851492, DIRECT, f08c47fec0942fa0');
 const news=await (await get('/noticias/'+manifest[0]+'/')).text();assert.ok(news.includes('<link rel="canonical" href="'+NEW+'/noticias/'+manifest[0]+'/">'));
 const privacy=await get('/privacidade/');assert.ok((await privacy.text()).includes('Política de privacidade'));
 for(const s of ['sobre','contato','termos','guia']){const r=await get('/'+s+'/');const body=await r.text();assert.ok(body.includes('<link rel="canonical" href="'+NEW+'/'+s+'/">'));}
 const existing=JSON.parse(fs.readFileSync(path.join(ROOT,'noticias/manifest.json'),'utf8'));
 const live=new Set(manifest);
 // Preserve old article URLs, including current legacy static paths; fallback to new dynamic article reader if its static version is not ready.
 for(const slug of new Set([...existing,...manifest]))if(slugOk(slug)){
   const p=path.join(ROOT,'noticias',slug,'index.html');fs.mkdirSync(path.dirname(p),{recursive:true});
   fs.writeFileSync(p,redirect(live.has(slug)?NEW+'/noticias/'+slug+'/':NEW+'/?noticia='+encodeURIComponent(slug)));
 }
 for(const p of ['','noticias/','privacidade/','sobre/','contato/','termos/','guia/'])fs.writeFileSync(path.join(ROOT,p,'index.html'),redirect(NEW+'/'+p));
 // Keep the old sitemap/verification file, image and social media URLs valid for existing links.
 const allowed=new Set(['index.html','noticias','privacidade','sobre','contato','termos','guia','images','social','robots.txt','sitemap.xml','ads.txt','googled71e59f5ed9f29e5.html']);
 for(const entry of fs.readdirSync(ROOT))if(!allowed.has(entry))fs.rmSync(path.join(ROOT,entry),{recursive:true,force:true});
 console.log('Legacy HTML redirects ready; new canonical, noindex removal, ads.txt, news and privacy verified.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
