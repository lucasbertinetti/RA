'use strict';
const $=s=>document.querySelector(s);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const get=async file=>{const r=await fetch(file,{cache:'no-store'});if(!r.ok)throw Error(file+': '+r.status);return r.json();};
const link=(g,cls,text)=>{const a=el('a',cls,text);a.href='https://retroachievements.org/game/'+Number(g.id);a.target='_blank';a.rel='noopener noreferrer';return a;};
let beaten=null, cards=[];
const isBeaten=g=>beaten?.has(Number(g.id));
const count=games=>{if(beaten===null)return 'Progress unavailable';const done=games.filter(isBeaten).length;const percent=games.length?Math.min(done===games.length?100:99.9,Math.round(1000*done/games.length)/10):0;return `${done} / ${games.length} beaten (${percent}%)`;};
// Merge the curated roster with the current log without modifying either JSON.
const normalize=v=>typeof v==='string'?v.trim().normalize('NFKC').toLowerCase():'';
const label=v=>typeof v==='string'&& !['','—','-','n/a','null'].includes(v.trim().toLowerCase())?v.trim():'';
function mergeSeries(curated,log){
 const series=[], byName=new Map(), byId=new Map();
 function getSeries(name,seed={}){const key=normalize(name);if(!byName.has(key)){const item={...seed,name,games:[],subseries:[]};byName.set(key,item);series.push(item);}return byName.get(key);}
 function add(s,sub,g){const id=Number(g.id);if(!Number.isSafeInteger(id)||id<=0||byId.has(id))return;let list=s.games;if(sub){let group=s.subseries.find(x=>normalize(x.name)===normalize(sub));if(!group){group={name:sub,games:[]};s.subseries.push(group);}list=group.games;}const entry={...g,id};list.push(entry);byId.set(id,entry);}
 for(const s of curated){const dest=getSeries(s.name,s);for(const g of s.games||[])add(dest,'',g);for(const sub of s.subseries||[])for(const g of sub.games||[])add(dest,sub.name,g);}
 for(const g of log){const id=Number(g.id);const existing=byId.get(id);if(existing){for(const [key,value] of Object.entries(g))if(value!=null&&value!==''&&!['id','Serie','Subserie'].includes(key))existing[key]=value;continue;}const name=label(g.Serie);const dest=byName.get(normalize(name));if(!dest)continue;const sub=label(g.Subserie);const knownSub=dest.subseries.find(x=>normalize(x.name)===normalize(sub));if(sub&&!knownSub)continue;add(dest,knownSub?.name||'',g);}
 return series;
}
function gameRow(g){
 const done=isBeaten(g), row=el('li','franchise-game'+(done?' is-beaten':''));
 const state=el('span','franchise-game-status',beaten===null?'?':done?'✓':'○');state.title=beaten===null?'Progress unavailable':done?'Beaten':'Not in beaten log';state.setAttribute('aria-label',state.title);
 const icon=link(g,'franchise-game-icon');if(g.badge_url){const img=el('img');img.src=g.badge_url;img.alt='';img.loading='lazy';img.width=44;img.height=44;icon.append(img);}icon.setAttribute('aria-label',g.name+' on RetroAchievements');
 const copy=el('div','franchise-game-copy');copy.append(link(g,'franchise-game-title',g.name),el('span','franchise-game-meta',[g.console,g.releaseDate?.slice(0,g.releaseGranularity==='year'?4:g.releaseGranularity==='month'?7:10),g.genre].filter(Boolean).join(' · ')));const detail=el('span','franchise-game-meta',[g.developer,g.publisher&&'Publisher: '+g.publisher,done&&beaten.get(Number(g.id))?.timeToBeat].filter(Boolean).join(' · '));copy.append(detail);
 row.append(state,icon,copy);return row;
}
function group(name,games){const section=el('section','subseries-card');const title=el('div','subseries-heading');title.append(el('h3','',name),el('span','franchise-progress',count(games)));section.append(title);const list=el('ol','franchise-game-list');games.forEach(g=>list.append(gameRow(g)));section.append(list);return section;}
function makeCard(s){const subs=s.subseries||[], direct=s.games||[], games=[...direct,...subs.flatMap(x=>x.games||[])];const card=el('details','franchise-card');card.open=false;const summary=el('summary','franchise-card-header');const heading=el('div','franchise-card-heading');const title=el('div','franchise-card-title-row');title.append(el('h2','',s.name),el('span','franchise-progress',count(games)));heading.append(title,el('p','',`${games.length} games · ${subs.length} subseries`));summary.append(heading,el('span','franchise-chevron'));card.append(summary);const body=el('div','franchise-card-body');if(beaten!==null){const progress=el('progress','series-progress-bar');progress.max=games.length||1;progress.value=games.filter(isBeaten).length;progress.setAttribute('aria-label',count(games));body.append(progress);}const grid=el('div','subseries-grid');const groups=[...(direct.length?[{name:subs.length?'Main series':s.name,games:direct}]:[]),...subs.map(sub=>({name:sub.name,games:sub.games||[]}))];
 // Keep the first group at the top left; pack the others into independent columns.
 const columns=[el('div','subseries-column'),el('div','subseries-column')], weights=[0,0];
 const place=(item,index)=>{columns[index].append(group(item.name,item.games));weights[index]+=item.games.length+1;};
 if(groups.length){place(groups[0],0);for(const item of groups.slice(1).sort((a,b)=>b.games.length-a.games.length)){place(item,weights[0]<=weights[1]?0:1);}}
 grid.append(...columns.filter(column=>column.childElementCount));body.append(grid);card.append(body);return {card,search:[s.name,...subs.map(x=>x.name),...games.flatMap(g=>[g.name,g.console,g.genre])].join(' ').toLowerCase()};}
function render(){const q=$('#franchiseSearch').value.trim().toLowerCase();const shown=cards.filter(x=>x.search.includes(q));$('#franchiseList').replaceChildren(...shown.map(x=>x.card));if(!shown.length)$('#franchiseList').append(el('p','franchise-note','No matching series.'));}
$('#franchiseSearch').addEventListener('input',render);$('#toggleAll').addEventListener('click',()=>{const expand=cards.some(x=>!x.card.open);cards.forEach(x=>x.card.open=expand);$('#toggleAll').textContent=expand?'Collapse all':'Expand all';});
(async()=>{const [catalog,log]=await Promise.allSettled([get('franchises.json'),get('games-log.json')]);if(catalog.status!=='fulfilled')throw catalog.reason;if(log.status==='fulfilled'&&Array.isArray(log.value.games))beaten=new Map(log.value.games.map(g=>[Number(g.id),g]));const series=mergeSeries(catalog.value.series,beaten===null?[]:[...beaten.values()]);series.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base',numeric:true}));cards=series.map(makeCard);$('#franchiseCount').textContent=`${series.length} ${series.length===1?'series':'series'}`;$('#statusNote').textContent=beaten===null?'Beaten log unavailable. Completion status cannot be determined.':'Automatically synchronized with the current Beaten Games List. Only manually registered series and subseries are displayed.';render();})().catch(e=>{$('#franchiseCount').textContent='Unable to load';$('#statusNote').textContent='Could not load franchise catalog: '+e.message;});
