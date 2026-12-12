'use strict';
const SITE='https://girodabola.github.io';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=v=>JSON.stringify(v).replace(/</g,'\\u003c');
const https=v=>{try{let u=new URL(v);return u.protocol==='https:'?u.href:''}catch{return ''}};
const validSlug=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=180;
const url=n=>SITE+'/noticias/'+n.slug+'/';
const short=v=>String(v??'').replace(/\s+/g,' ').trim().slice(0,160);
const css='*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#07090a;color:#f4f7ef;font:17px/1.65 system-ui,sans-serif}a{color:#c6ff3d;text-decoration-thickness:1px;text-underline-offset:3px}header{border-bottom:1px solid #ffffff24;padding:22px max(20px,calc((100% - 880px)/2))}header a{font-weight:900;text-decoration:none;color:#fff}header b{color:#c6ff3d}main{max-width:880px;margin:auto;padding:36px 20px 64px}h1{font-size:clamp(29px,5vw,48px);line-height:1.13;letter-spacing:-.035em}h2{line-height:1.25}.meta,figcaption,footer{color:#aeb9af;font-size:14px}.tag{color:#c6ff3d;font-weight:700}.summary{font-size:20px;color:#ccd4cb}figure{margin:28px 0}figure img{width:100%;max-height:480px;object-fit:contain;background:#121915;border-radius:16px}article p{overflow-wrap:anywhere}.items{list-style:none;padding:0}.items li{border:1px solid #ffffff20;border-radius:16px;padding:20px;margin:12px 0;background:#121915}.items a{font-weight:700;color:#f4f7ef}footer{border-top:1px solid #ffffff20;padding-top:22px;margin-top:36px}';
function shell({title,desc,canonical,kind='website',image='',data='',body}){
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#07090a"><title>'+esc(title)+'</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+esc(canonical)+'"><meta property="og:type" content="'+kind+'"><meta property="og:site_name" content="O Giro da Bola"><meta property="og:locale" content="pt_BR"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+esc(canonical)+'">'+(image?'<meta property="og:image" content="'+esc(image)+'">':'')+'<meta name="twitter:card" content="'+(image?'summary_large_image':'summary')+'">'+(data?'<script type="application/ld+json">'+json(data)+'</script>':'')+'<style>'+css+'</style></head><body><header><a href="/">O GIRO DA <b>BOLA</b></a></header><main><nav aria-label="Navegação"><a href="/">Início</a> · <a href="/noticias/">Notícias</a> · <a href="/#jogos">Jogos</a></nav>'+body+'<footer>O Giro da Bola — portal independente de futebol. <a href="/#sobre">Sobre o portal</a> · <a href="/#faq">Dúvidas</a></footer></main></body></html>';
}
function date(n){const d=new Date(n.published_at);if(!Number.isFinite(+d))throw Error('Data inválida: '+n.slug);return d.toISOString()}
function human(n){return new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeStyle:'short',timeZone:'America/Fortaleza'}).format(new Date(date(n)))}
function link(v,label){const u=https(v);return u?'<a href="'+esc(u)+'" rel="noopener noreferrer">'+esc(label)+'</a>':''}
function items(rows){return '<ul class="items">'+rows.map(n=>'<li><div class="meta">'+esc(n.category||'Futebol')+' · '+esc(human(n))+'</div><a href="/noticias/'+esc(n.slug)+'/">'+esc(n.title)+'</a><p>'+esc(n.summary||'')+'</p></li>').join('')+'</ul>'}
function build(rows,home){
 if(!Array.isArray(rows)||!rows.length)throw Error('Nenhuma matéria retornada; preservar publicação anterior.');
 const seen=new Set();
 for(const n of rows){if(!validSlug(n.slug)||seen.has(n.slug)||!String(n.title||'').trim()||!String(n.body||'').trim())throw Error('Matéria inválida/duplicada: '+String(n.slug));seen.add(n.slug);date(n)}
 const out={};
 for(const n of rows){
  const desc=short(n.summary||n.body),canonical=url(n);
  const image=n.image_author&&n.image_license?https(n.image_url):'';
  const data={'@context':'https://schema.org','@type':'NewsArticle',headline:n.title,description:desc,datePublished:date(n),mainEntityOfPage:{'@type':'WebPage','@id':canonical},publisher:{'@type':'Organization',name:'O Giro da Bola',url:SITE+'/'},inLanguage:'pt-BR'};
  if(image)data.image=[image];
  const source=link(n.source_url,'Consultar fonte original');
  const paragraphs=String(n.body).trim().split(/\n+/).filter(Boolean).map(p=>'<p>'+esc(p)+'</p>').join('');
  const figure=image?'<figure><img src="'+esc(image)+'" alt="Imagem da notícia" loading="lazy"><figcaption>'+esc(n.image_author)+' · '+esc(n.image_license)+' '+link(n.image_source_page,'Original')+' '+link(n.image_license_url,'Licença')+'</figcaption></figure>':'';
  const body='<article><p class="tag">'+esc(n.category||'Futebol')+'</p><h1>'+esc(n.title)+'</h1><p class="meta"><time datetime="'+date(n)+'">'+esc(human(n))+'</time> (horário de Brasília)</p>'+(n.summary?'<p class="summary">'+esc(n.summary)+'</p>':'')+figure+paragraphs+(source?'<p>'+source+'</p>':'')+'</article><h2>Mais notícias</h2>'+items(rows.filter(x=>x.slug!==n.slug).slice(0,4));
  out['noticias/'+n.slug+'/index.html']=shell({title:n.title+' | O Giro da Bola',desc,canonical,kind:'article',image,data,body});
 }
 out['noticias/index.html']=shell({title:'Notícias de futebol | O Giro da Bola',desc:'Últimas notícias de futebol nacional e internacional publicadas no O Giro da Bola.',canonical:SITE+'/noticias/',body:'<h1>Notícias de futebol</h1><p>Confira as matérias publicadas pelo portal.</p>'+items(rows)});
 const sitemap=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">','<url><loc>'+SITE+'/</loc></url>','<url><loc>'+SITE+'/noticias/</loc></url>',...rows.map(n=>'<url><loc>'+esc(url(n))+'</loc></url>'),'</urlset>'].join('\n');
 out['sitemap.xml']=sitemap;
 const marker='<section class="games-section"';
 if(!home.includes(marker))throw Error('Estrutura da home mudou; revisar integração.');
 const nav='<section style="padding:24px 0;background:#101413"><div class="wrap"><h2 style="font-size:22px">Leia as últimas notícias</h2><ul style="padding-left:20px">'+rows.slice(0,12).map(n=>'<li style="margin:8px 0"><a style="text-decoration:underline" href="/noticias/'+esc(n.slug)+'/">'+esc(n.title)+'</a></li>').join('')+'</ul><p><a style="color:#c6ff3d" href="/noticias/">Ver todas as notícias ↗</a></p></div></section>';
 out['index.html']=home.replace(marker,nav+marker);
 return out;
}
async function main(){
 const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
 const dest=path.resolve('_site');if(fs.existsSync(dest))fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest);
 const home=fs.readFileSync('index.html','utf8');
 const settings=home.match(/const API='([^']+)',KEY='([^']+)'/);
 if(!settings||!settings[2].startsWith('sb_publishable_'))throw Error('Chave pública do portal não encontrada.');
 const rows=[];
 for(let offset=0;;offset+=200){
  const u=new URL(settings[1]+'/articles');
  u.searchParams.set('select','id,slug,title,summary,body,category,source_url,image_url,image_author,image_license,image_license_url,image_source_page,published_at');
  u.searchParams.set('status','eq.published');u.searchParams.set('order','published_at.desc,id.asc');u.searchParams.set('limit','200');u.searchParams.set('offset',String(offset));
  const r=await fetch(u,{headers:{apikey:settings[2],Accept:'application/json'},signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('Supabase HTTP '+r.status);
  const page=await r.json();if(!Array.isArray(page))throw Error('Resposta inesperada');
  rows.push(...page);if(page.length<200)break;if(offset>=19800)throw Error('Limite de segurança atingido.');
 }
 const output=build(rows,home);
 const tracked=cp.execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
 for(const f of tracked){if(f.startsWith('.github/')||f.startsWith('scripts/')||f.startsWith('noticias/')||f.startsWith('_site/')||f.startsWith('.git')||f==='README.md')continue;const st=fs.lstatSync(f);if(!st.isFile())continue;const target=path.join(dest,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(f,target)}
 for(const [f,content] of Object.entries(output)){const target=path.join(dest,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content)}
 console.log('Páginas de notícias geradas: '+rows.length+'; sitemap atualizado.');
}
module.exports={build};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
