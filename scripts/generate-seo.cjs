'use strict';
const BASE='https://girodabola.github.io';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=s=>typeof s==='string'&&/^https?:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s\\<>"'\x00-\x1f\x7f]*)?$/i.test(s)?s:'';
const slugOk=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=180;
const pathFor=s=>'/noticias/'+s+'/';
const json=s=>JSON.stringify(s).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
const date=s=>new Date(s).toISOString();
const fmt=s=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeStyle:'short',timeZone:'America/Fortaleza'}).format(new Date(s));
const css=':root{color-scheme:dark;--green:#c6ff3d}*{box-sizing:border-box}body{margin:0;background:#07090a;color:#f1f3e6;font:16px/1.65 Outfit,system-ui,sans-serif}header{border-bottom:1px solid #ffffff24;padding:18px max(5%,calc((100% - 900px)/2));display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}header a{font-weight:800;text-decoration:none;color:inherit}header b,.category,a{color:var(--green)}main{width:min(900px,92%);margin:40px auto 70px}h1{font-size:clamp(30px,5vw,54px);line-height:1.12;letter-spacing:-.03em;margin:12px 0 20px}h2{line-height:1.25}.category{font-size:14px;font-weight:700}.meta,figcaption{color:#b5bdb5;font-size:14px}.summary{font-size:20px;color:#cdd6cd}figure{margin:24px 0}figure img{display:block;width:100%;max-height:520px;object-fit:contain;border-radius:16px;background:#151a17}figcaption{padding-top:8px}article p{overflow-wrap:anywhere}.copy{border:1px solid #ffffff24;border-radius:16px;padding:22px;margin-top:30px}footer{border-top:1px solid #ffffff24;text-align:center;padding:25px;color:#b5bdb5}.list{list-style:none;padding:0}.list li{border-bottom:1px solid #ffffff24;padding:18px 0}.list a{font-size:20px;font-weight:700;text-decoration:none}.list p{margin:5px 0;color:#cdd6cd}a:focus-visible{outline:2px solid var(--green);outline-offset:4px}';
function head(title,description,canonical,extra=''){return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="google-adsense-account" content="ca-pub-2234911625851492"><title>'+esc(title)+'</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+esc(canonical)+'"><meta property="og:site_name" content="O Giro da Bola"><meta property="og:locale" content="pt_BR"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(canonical)+'">'+extra+'<style>'+css+'</style></head><body><header><a href="/">O GIRO DA <b>BOLA</b></a><nav aria-label="Navegação"><a href="/noticias/">Notícias</a> · <a href="/#jogos">Jogos</a></nav></header>'}
const footer='<footer>O Giro da Bola · <a href="/">Portal</a> · <a href="/noticias/">Todas as notícias</a> · <a href="/privacidade/">Privacidade</a> · <a href="/privacidade/#cookies">Cookies</a></footer></body></html>\n';
function article(a){
 const canonical=BASE+pathFor(a.slug), title=a.title, desc=(a.summary||a.body||title).replace(/\s+/g,' ').trim().slice(0,240), published=date(a.published_at);
 // Only reuse an image if its already recorded rights and attribution are complete.
 const image=a.rights_verified===true&&a.image_author&&a.image_license&&url(a.image_source_page)&&url(a.image_license_url)?url(a.image_url):'';
 const data={'@context':'https://schema.org','@type':'NewsArticle',headline:title,description:desc,datePublished:published,mainEntityOfPage:canonical,inLanguage:'pt-BR',publisher:{'@type':'Organization',name:'O Giro da Bola',url:BASE+'/'}};
 if(image)data.image=[image];
 const extra='<meta property="og:type" content="article"><meta property="article:published_time" content="'+esc(published)+'"><meta name="twitter:card" content="'+(image?'summary_large_image':'summary')+'">'+(image?'<meta property="og:image" content="'+esc(image)+'"><meta property="og:image:alt" content="'+esc(title)+'">':'')+'<script type="application/ld+json">'+json(data)+'</script>';
 const figure=image?'<figure><img src="'+esc(image)+'" alt="'+esc(title)+'" decoding="async"><figcaption>Imagem: '+esc(a.image_author)+' · <a href="'+esc(url(a.image_license_url))+'">'+esc(a.image_license)+'</a> · <a href="'+esc(url(a.image_source_page))+'">Arquivo original</a></figcaption></figure>':'';
 const body=String(a.body||a.summary||'').split(/\n\s*\n|\n/).filter(s=>s.trim()).map(s=>'<p>'+esc(s)+'</p>').join('');
 const source=url(a.source_url);
 return head(title+' | O Giro da Bola',desc,canonical,extra)+'<main><article><p class="category">'+esc(a.category||'Futebol')+'</p><h1>'+esc(title)+'</h1><p class="meta">Publicado em <time datetime="'+esc(published)+'">'+esc(fmt(published))+'</time> · Horário de Brasília</p>'+(a.summary&&a.summary!==a.body?'<p class="summary">'+esc(a.summary)+'</p>':'')+figure+body+(source?'<p><a href="'+esc(source)+'" rel="noopener noreferrer">Consultar fonte original</a></p>':'')+'<p class="copy"><a href="https://wa.me/?text='+encodeURIComponent(title+' '+canonical)+'" rel="noopener noreferrer">Compartilhar no WhatsApp</a> · <a href="/noticias/">Ver todas as notícias</a></p></article></main>'+footer;
}
function generate(rows){
 const files={}, seen=new Set(), selected=[];
 for(const a of rows){if(a.status!=='published'||!a.published_at||!Number.isFinite(Date.parse(a.published_at))||Date.parse(a.published_at)>Date.now()||!slugOk(a.slug)||!a.title||!(a.body||a.summary)||seen.has(a.slug))continue;if(a.image_url&&a.rights_verified!==true)continue;seen.add(a.slug);selected.push(a)}
 selected.sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at)||a.slug.localeCompare(b.slug));
 for(const a of selected)files['noticias/'+a.slug+'/index.html']=article(a);
 files['noticias/manifest.json']=JSON.stringify(selected.map(a=>a.slug),null,2)+'\n';
 const list=selected.map(a=>'<li><p class="category">'+esc(a.category||'Futebol')+'</p><a href="'+pathFor(a.slug)+'">'+esc(a.title)+'</a><p class="meta">'+esc(fmt(a.published_at))+'</p><p>'+esc(a.summary||'')+'</p></li>').join('');
 files['noticias/index.html']=head('Notícias de futebol | O Giro da Bola','Leia as notícias publicadas no O Giro da Bola.',BASE+'/noticias/','<meta property="og:type" content="website"><meta name="twitter:card" content="summary">')+'<main><h1>Notícias de futebol</h1><p>Acompanhe as matérias publicadas no portal.</p><ul class="list">'+list+'</ul></main>'+footer;
 files['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>'+BASE+'/</loc></url>\n  <url><loc>'+BASE+'/noticias/</loc></url>\n'+selected.map(a=>'  <url><loc>'+BASE+pathFor(a.slug)+'</loc></url>').join('\n')+'\n</urlset>\n';
 return files;
}
module.exports={generate,slugOk};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 async function main(){
  const endpoint='https://kkhmueisszednbtjldif.supabase.co/rest/v1/articles',key='sb_publishable_UIvpP8q2dWPiNVoVEOAkgg_tWSC-ubB',rows=[];
  for(let offset=0;;offset+=100){
   const u=new URL(endpoint);u.searchParams.set('select','slug,title,summary,body,category,source_url,image_url,image_author,image_license,image_license_url,image_source_page,published_at,status,rights_verified');u.searchParams.set('status','eq.published');u.searchParams.set('published_at','lte.'+new Date().toISOString());u.searchParams.set('order','published_at.desc,slug.asc');u.searchParams.set('limit','100');u.searchParams.set('offset',String(offset));
   const r=await fetch(u,{headers:{apikey:key,Accept:'application/json'},signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Supabase HTTP '+r.status);const batch=await r.json();if(!Array.isArray(batch))throw Error('Resposta inválida');rows.push(...batch);if(batch.length<100)break;if(offset>=10000)throw Error('Limite de segurança atingido');
  }
  const generated=generate(rows);
  const prior=fs.existsSync('noticias/manifest.json')?JSON.parse(fs.readFileSync('noticias/manifest.json','utf8')):[];
  const current=JSON.parse(generated['noticias/manifest.json']);
  if(!current.length&&prior.length)throw Error('Resposta vazia inesperada; arquivos preservados');
  for(const [file,content] of Object.entries(generated)){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content)}
  for(const s of prior)if(slugOk(s)&&!current.includes(s)){const file='noticias/'+s+'/index.html';if(fs.existsSync(file))fs.unlinkSync(file)}
  console.log('Páginas de notícias:',current.length);
 }
 main().catch(e=>{console.error(e.message);process.exitCode=1});
}
