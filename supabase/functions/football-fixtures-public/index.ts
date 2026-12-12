
const BASE=Deno.env.get("SUPABASE_URL")||"";
const SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const HEAD={"apikey":SERVICE,"Authorization":"Bearer "+SERVICE,"Content-Type":"application/json"};
const ALLOWED_ORIGINS=new Set(["https://girodabola.github.io","https://ogirodabola.pages.dev"]);
function corsFor(req:Request):Record<string,string>{
 const origin=req.headers.get("Origin")||"";
 return {"Vary":"Origin","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"content-type,apikey,authorization","X-Content-Type-Options":"nosniff",...(ALLOWED_ORIGINS.has(origin)?{"Access-Control-Allow-Origin":origin}:{})};
}
const EXPECTED_TOKEN_HASH="393a780e64bf1c97995e841f5d51f779b65115e13c6ff766b316d1b75c77ad42";
async function validAutomationToken(req:Request){
 const token=req.headers.get("x-football-automation-token")||"";
 if(!/^[a-f0-9]{64}$/.test(token))return false;
 const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token)));
 const hash=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
 let mismatch=0;for(let i=0;i<64;i++)mismatch|=hash.charCodeAt(i)^EXPECTED_TOKEN_HASH.charCodeAt(i);
 return mismatch===0;
}
async function db(path:string,opt:RequestInit={}){
 const r=await fetch(BASE+"/rest/v1/"+path,{...opt,headers:{...HEAD,...opt.headers},signal:AbortSignal.timeout(16000)});
 if(!r.ok)throw Error("db_"+r.status+"_"+path.slice(0,32));
 return r.status===204?[]:r.json();
}
// Temporadas calculadas automaticamente: Brasil = ano corrente; Europa = julho a junho. Se o arquivo da temporada nova ainda não existir, usa a anterior.
function leagueDefs(){
 const now=new Date(),y=now.getUTCFullYear(),eu=now.getUTCMonth()>=6?y:y-1;
 const euS=(s:number)=>s+"-"+String(s+1).slice(2);
 const euSeasons=[euS(eu),euS(eu-1)],brSeasons=[String(y),String(y-1)];
 return [
  {id:"br.1",label:"Brasileirão Série A",tz:"America/Sao_Paulo",seasons:brSeasons},
  {id:"en.1",label:"Premier League",tz:"Europe/London",seasons:euSeasons},
  {id:"es.1",label:"La Liga",tz:"Europe/Madrid",seasons:euSeasons},
  {id:"de.1",label:"Bundesliga",tz:"Europe/Berlin",seasons:euSeasons},
  {id:"it.1",label:"Serie A Italiana",tz:"Europe/Rome",seasons:euSeasons},
  {id:"fr.1",label:"Ligue 1",tz:"Europe/Paris",seasons:euSeasons},
  {id:"pt.1",label:"Primeira Liga (Portugal)",tz:"Europe/Lisbon",seasons:euSeasons},
  {id:"nl.1",label:"Eredivisie (Holanda)",tz:"Europe/Amsterdam",seasons:euSeasons},
  {id:"en.2",label:"EFL Championship (Inglaterra)",tz:"Europe/London",seasons:euSeasons}
 ];
}
async function upsert(table:string,rows:any[]){
 if(!rows.length)return [];
 const all=[];
 for(let i=0;i<rows.length;i+=150){
  const r=await db(table+"?on_conflict=provider_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify(rows.slice(i,i+150))});
  all.push(...r);
 }
 return all;
}
function validKickoff(time:unknown){return typeof time==="string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);}
function toUtc(date:string,time:string,tz:string){
 const [y,mo,d]=date.split("-").map(Number),[hour,minute]=(time||"12:00").split(":").map(Number);
 if(!y||!mo||!d||!Number.isFinite(hour)||!Number.isFinite(minute))return null;
 const wall=Date.UTC(y,mo-1,d,hour,minute);
 let millis=wall;
 const format=new Intl.DateTimeFormat("en-US",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 for(let i=0;i<3;i++){
  const p=Object.fromEntries(format.formatToParts(new Date(millis)).filter(x=>x.type!=="literal").map(x=>[x.type,Number(x.value)]));
  const shown=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
  const delta=wall-shown;
  millis+=delta;
  if(Math.abs(delta)<60000)break;
 }
 return new Date(millis).toISOString();
}

const wikiTitles:Record<string,string>={
 "Botafogo FR":"Botafogo de Futebol e Regatas",
 "CA Mineiro":"Clube Atlético Mineiro",
 "CA Paranaense":"Club Athletico Paranaense",
 "Chapecoense AF":"Associação Chapecoense de Futebol",
 "Clube do Remo":"Clube do Remo",
 "Coritiba FBC":"Coritiba Foot Ball Club",
 "CR Flamengo":"Clube de Regatas do Flamengo",
 "CR Vasco da Gama":"Club de Regatas Vasco da Gama",
 "Cruzeiro EC":"Cruzeiro Esporte Clube",
 "EC Bahia":"Esporte Clube Bahia",
 "EC Vitória":"Esporte Clube Vitória",
 "Fluminense FC":"Fluminense Football Club",
 "Grêmio FBPA":"Grêmio Foot-Ball Porto Alegrense",
 "Mirassol FC":"Mirassol Futebol Clube",
 "RB Bragantino":"Red Bull Bragantino",
 "Santos FC":"Santos Futebol Clube",
 "São Paulo FC":"São Paulo Futebol Clube",
 "SC Corinthians Paulista":"Sport Club Corinthians Paulista",
 "SC Internacional":"Sport Club Internacional",
 "SE Palmeiras":"Sociedade Esportiva Palmeiras"
};
// Só aceita imagens hospedadas no Wikimedia Commons (licenças livres verificáveis) e descarta fotografias (jpg).
async function wikiBadge(title:string,lang="pt"):Promise<string|null>{
 try{
  const url="https://"+lang+".wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(title.replace(/ /g,"_"));
  const r=await fetch(url,{headers:{"Accept":"application/json","User-Agent":"OGiroDaBola/1.0 (website: https://girodabola.github.io/; Wikimedia crest lookup)"},signal:AbortSignal.timeout(10000)});
  if(!r.ok)return null;
  const d=await r.json();
  if(d?.type==="disambiguation")return null;
  const image=String(d?.thumbnail?.source||"");
  if(!(image.startsWith("https://upload.wikimedia.org/wikipedia/commons/")||image.startsWith("https://thumb.wikimedia.org/wikipedia/commons/")))return null;
  const parsed=new URL(image);
  const m=parsed.pathname.match(/^\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/([^/]+)(?:\/[^/]+)?$/i);
  if(!m)return null;
  const filename=decodeURIComponent(m[1]);
  if(!/\.(svg|png|webp)$/i.test(filename)||!/(logo|crest|badge|escudo|wappen|emblem|blason)/i.test(filename))return null;
  const query=new URLSearchParams({action:"query",format:"json",prop:"imageinfo",iiprop:"extmetadata",titles:"File:"+filename});
  const metaResponse=await fetch("https://commons.wikimedia.org/w/api.php?"+query,{headers:{"Accept":"application/json","User-Agent":"OGiroDaBola/1.0 (https://girodabola.github.io/; crest license verification)"},signal:AbortSignal.timeout(8000)});
  if(!metaResponse.ok)return null;
  const metaData=await metaResponse.json();
  const page:any=Object.values(metaData?.query?.pages||{})[0];
  const metadata=page?.imageinfo?.[0]?.extmetadata;
  if(!metadata)return null;
  const license=String(metadata.LicenseShortName?.value||"").trim();
  const attribution=String(metadata.AttributionRequired?.value||"").toLowerCase();
  if(!/^(Public domain|CC0(?: 1\.0)?)$/i.test(license)||attribution==="true")return null;
  return image;
 }catch{return null}
}

async function importOpenFootball(){
 const collected:any[]=[];
 const failures:string[]=[];
 for(const file of leagueDefs()){
  try{
   let data:any=null,season="",lastErr="";
   for(const s of file.seasons){
    try{
     const url="https://raw.githubusercontent.com/openfootball/football.json/master/"+s+"/"+file.id+".json";
     const response=await fetch(url,{signal:AbortSignal.timeout(14000),headers:{"Accept":"application/json"}});
     if(!response.ok)throw Error("HTTP "+response.status);
     const j=await response.json();
     if(!Array.isArray(j.matches)||!j.matches.length)throw Error("No matches");
     data=j;season=s;break;
    }catch(e){lastErr=String(e)}
   }
   if(!data)throw Error(lastErr||"Sem dados");
   for(const g of data.matches){
    if(!g.date||!g.team1||!g.team2)continue;
    const confirmed=validKickoff(g.time);
    const starts=toUtc(g.date,confirmed?g.time:"12:00",file.tz);
    if(!starts)continue;
    const ft=g.score?.ft;
    const played=Array.isArray(ft)&&ft.length===2&&ft.every((v:any)=>Number.isInteger(v));
    const finished=played&&new Date(starts).getTime()<Date.now();
    collected.push({
     key:"openfootball:"+file.id+":"+season+":"+g.date+":"+g.team1+":"+g.team2,
     competition:"openfootball:"+file.id+":"+season,
     club1:"openfootball:"+file.id+":"+g.team1,
     club2:"openfootball:"+file.id+":"+g.team2,
     home:g.team1,away:g.team2,
     league:file.label,season:Number(season.slice(0,4)),
     start:starts,status:finished?"FT":"NS",time_confirmed:confirmed,round_number:Number(String(g.round||"").match(/\d+/)?.[0]||0)||null,
     home_score:finished?ft[0]:null,away_score:finished?ft[1]:null
    });
   }
  }catch(e){failures.push(file.id+":"+String(e).slice(0,50));}
 }
 if(!collected.length)throw Error("Sem dados OpenFootball: "+failures.join("; "));
 const clubs=[...new Map(collected.flatMap(x=>[[x.club1,{provider_id:x.club1,name:x.home,crest_url:null,published:true}],[x.club2,{provider_id:x.club2,name:x.away,crest_url:null,published:true}]] )).values()];
 const comps=[...new Map(collected.map(x=>[x.competition,{provider_id:x.competition,name:x.league,season:x.season,published:true}])).values()];
 
 // Preserva escudos já cadastrados e busca no Wikimedia Commons (até 10 clubes sem escudo por execução; validação conservadora da licença).
 const current=await db("clubs?select=provider_id,crest_url&limit=1000");
 const saved=new Map(current.map((x:any)=>[x.provider_id,x.crest_url]));
 for(const club of clubs){club.crest_url=saved.get(club.provider_id)||null;}
 const needing=clubs.filter(x=>!x.crest_url).sort(()=>Math.random()-.5).slice(0,10);
 for(let i=0;i<needing.length;i+=5){
  const group=needing.slice(i,i+5);
  const badges=await Promise.all(group.map(x=>{
   const br=x.provider_id.startsWith("openfootball:br.1:");
   return wikiBadge(br&&wikiTitles[x.name]?wikiTitles[x.name]:x.name,br?"pt":"en");
  }));
  for(let j=0;j<group.length;j++){if(badges[j])group[j].crest_url=badges[j];}
 }
 const crows=await upsert("clubs",clubs),lrows=await upsert("competitions",comps);

 const cids=new Map(crows.map((x:any)=>[x.provider_id,x.id])),lids=new Map(lrows.map((x:any)=>[x.provider_id,x.id]));
 const recent=new Date(Date.now()-35*86400000).getTime(),ahead=new Date(Date.now()+65*86400000).getTime();
 const matches=collected.filter(x=>x.competition.startsWith("openfootball:br.1:")||(new Date(x.start).getTime()>=recent&&new Date(x.start).getTime()<=ahead)).map(x=>({
  provider_id:x.key,competition_id:lids.get(x.competition),home_club_id:cids.get(x.club1),away_club_id:cids.get(x.club2),starts_at:x.start,status:x.status,time_confirmed:x.time_confirmed,round_number:x.round_number,home_score:x.home_score,away_score:x.away_score,published:true
 })).filter(x=>x.competition_id&&x.home_club_id&&x.away_club_id&&x.home_club_id!==x.away_club_id);
 // Preserva placares e horários confirmados nas seis ligas quando o arquivo de origem está incompleto.
 const known=new Map<string,any>();
 for(const competitionId of new Set(matches.map(m=>m.competition_id))){
  const params=new URLSearchParams({select:"provider_id,status,home_score,away_score,starts_at,time_confirmed",competition_id:"eq."+competitionId,limit:"900"});
  const previous=await db("matches?"+params);
  for(const row of previous)known.set(row.provider_id,row);
 }
 for(const match of matches){
  const prior=known.get(match.provider_id);
  if(prior?.time_confirmed && !match.time_confirmed){
   match.starts_at=prior.starts_at;match.time_confirmed=true;
  }
  if(prior?.status==="FT" && Number.isInteger(prior.home_score) && Number.isInteger(prior.away_score) &&
     !(match.status==="FT" && Number.isInteger(match.home_score) && Number.isInteger(match.away_score))){
    match.status="FT";match.home_score=prior.home_score;match.away_score=prior.away_score;
  }
 }
 await upsert("matches",matches);
 return {count:matches.length,failures};
}
Deno.serve(async req=>{
 const CORS=corsFor(req);
 const respond=(data:unknown,status=200,cacheable=false)=>new Response(JSON.stringify(data),{status,headers:{...CORS,"Content-Type":"application/json; charset=utf-8","Cache-Control":cacheable?"public, max-age=120":"no-store"}});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:CORS});
 if(req.method==="POST"){
  if(!await validAutomationToken(req))return respond({error:"Acesso negado"},403);
  if(!BASE||!SERVICE)return respond({error:"Banco indisponível"},503);
  try{
   const state=await db("fixture_refresh_state?select=last_attempt_at,last_success_at,last_error&id=eq.true&limit=1");
   const last=state[0],minimum=last?.last_error?10*60000:55*60000;
   if(!last)return respond({error:"Estado de sincronização indisponível"},503);
   if(last.last_attempt_at&&Date.now()-new Date(last.last_attempt_at).getTime()<minimum)return respond({ok:true,skipped:true,reason:"intervalo mínimo"});
   const cond=new URLSearchParams({id:"eq.true"});
   if(last.last_attempt_at)cond.append("last_attempt_at","eq."+last.last_attempt_at);
   else cond.append("last_attempt_at","is.null");
   const claimed=await db("fixture_refresh_state?"+cond,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({last_attempt_at:new Date().toISOString()})});
   if(!claimed.length)return respond({ok:true,skipped:true,reason:"sincronização em andamento"});
   try{
    const result=await importOpenFootball();
    const notice=result.failures.length?"Algumas ligas indisponíveis: "+result.failures.map(x=>x.split(":")[0]).join(", "):null;
    await db("fixture_refresh_state?id=eq.true",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify(notice?{last_error:notice}:{last_success_at:new Date().toISOString(),last_error:null})});
    return respond({ok:!notice,count:result.count,partial:!!notice},notice?502:200);
   }catch(e){
    console.error("fixtures_refresh_failed",String(e).slice(0,220));
    await db("fixture_refresh_state?id=eq.true",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({last_error:"Falha na sincronização; consulte os logs."})});
    return respond({error:"Falha na sincronização"},502);
   }
  }catch(e){console.error("fixtures_refresh_state_failed",String(e).slice(0,220));return respond({error:"Sincronização indisponível"},503);}
 }
 if(req.method!=="GET")return respond({error:"Método inválido"},405);
 if(!BASE||!SERVICE)return respond({games:[],error:"Banco indisponível"},503);
 try{
  const start=new Date(Date.now()-30*86400000).toISOString(),end=new Date(Date.now()+60*86400000).toISOString();
  const params=new URLSearchParams({select:"provider_id,starts_at,status,time_confirmed,round_number,home_score,away_score,competition:competitions(name,season),home:clubs!matches_home_club_id_fkey(name,crest_url),away:clubs!matches_away_club_id_fkey(name,crest_url)",published:"eq.true",order:"starts_at.asc,provider_id.asc",limit:"500"});
  params.append("starts_at","gte."+start);
  params.append("starts_at","lt."+end);
  const games:any[]=[];
  for(let offset=0;;offset+=500){
   params.set("offset",String(offset));
   const page=await db("matches?"+params);
   if(!Array.isArray(page))throw Error("invalid_fixtures_page");
   games.push(...page);
   if(page.length<500)break;
   if(offset>=4500)throw Error("fixtures_page_limit");
  }
  // Brasileirão da temporada mais recente cadastrada (não fixa o ano).
  const brComp=await db("competitions?select=id,season&name=eq."+encodeURIComponent("Brasileirão Série A")+"&published=eq.true&order=season.desc&limit=1");
  let brazil:any[]=[];
  if(brComp[0]){
   const brParams=new URLSearchParams({select:"provider_id,starts_at,status,time_confirmed,round_number,home_score,away_score,competition:competitions(name,season),home:clubs!matches_home_club_id_fkey(name,crest_url),away:clubs!matches_away_club_id_fkey(name,crest_url)",competition_id:"eq."+brComp[0].id,order:"starts_at.asc",limit:"450",published:"eq.true"});
   brazil=await db("matches?"+brParams);
  }
  const info=await db("fixture_refresh_state?select=last_success_at,last_error&id=eq.true&limit=1");
  return respond({games,brazil,brazil_season:brComp[0]?.season||null,updated_at:info[0]?.last_success_at||null,notice:info[0]?.last_error?"Algumas informações podem estar desatualizadas.":null,source:"OpenFootball (domínio público)",live:false},200,true);
 }catch(e){console.error("fixtures_read_failed",String(e).slice(0,220));return respond({games:[],error:"Jogos temporariamente indisponíveis"},503);}
});
