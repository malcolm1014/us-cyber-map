// Plays 100 seeded games through the real quest.js logic and reports dead ends, repeats and weak clues.
// Usage: node scripts/play-quests.js . /tmp/games.json
const fs=require('fs'),vm=require('vm');const dir=process.argv[2];
const html=fs.readFileSync(dir+'/index.html','utf8'),main=html.slice(html.indexOf('const OPENED_WITH'),html.lastIndexOf('<script src="quest.js">'));
const grab=n=>{let i=main.search(new RegExp('^(async )?function '+n+'\\(','m'));if(i<0)throw n;const l=main.slice(i).split('\n');if(/\}\s*(\/\/.*)?$/.test(l[0])&&(l[0].match(/{/g)||[]).length===(l[0].match(/}/g)||[]).length)return l[0];return l.slice(0,l.findIndex(x=>x==='}')+1).join('\n')};
const block=(a,b)=>main.slice(main.indexOf(a),main.indexOf(b,main.indexOf(a)));
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296};
const M=Object.create(Math);for(const k of Object.getOwnPropertyNames(Math))M[k]=Math[k];M.random=rnd;
const q=fs.readFileSync(dir+'/quest.js','utf8');const cat=fs.readFileSync(dir+'/cat.js','utf8');const field=fs.readFileSync(dir+'/landmarks.js','utf8')+['field.js','story.js','terminal.js','signal.js','trips.js','legends.js','daily.js','conday.js','journey.js','roleplay.js','backup.js'].map(f=>{const s=fs.readFileSync(dir+'/'+f,'utf8');return s.slice(0,s.indexOf('/* ---- Page half'))}).join('\n')+'/* ---- Page half';
const src=fs.readFileSync(dir+'/data.js','utf8')+'\n'+['ymd','parseISO'].map(n=>{try{return grab(n)}catch{const m=main.match(new RegExp('^const '+n+'\\b.*$','m'));return m?m[0]:''}}).join('\n')
+'\nconst TODAY=new Date();const TODAY_YMD=ymd(TODAY);function getCSS(){return "#000"}const STATES={};const localStorage={getItem(){return null},setItem(){}};\n'
+(main.match(/^const MONTHS[^;]*;/m)||[''])[0]+'\n'+['conEndYMD','isPast','isOngoing','milesTo','isVague','resourceId','sameTrip','fmtMiles','fmtDates'].map(grab).join('\n')
+'\n'+block('const CATEGORIES','};')+'};\n'+block('const TOPICS','};')+'};\n'+block('const CERTS','\n};')+'\n};\n'
+block('const byName = new Map','const plural')+'const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");\nconst trailOf = r => TRAILS.find(x => x.rows.includes(r));const networkOf = r => NETWORKS.find(c => c.groups.includes(r) || c.heads.includes(r));\n'
+field.slice(0,field.indexOf('/* ---- Page half'))+'\n'+q.slice(0,q.indexOf('/* ---- Map layer'))+'\n'+q.slice(q.indexOf('const stateName'),q.indexOf('function pickPlace'))
+'\n'+cat.slice(0,cat.indexOf('/* ---- Page half'))
+`;globalThis.G={CAT_LESSONS,CAT_TALK,CAT_MAX,localLines,doorLines,lessonsLearned,RESOURCES,QUESTS,STYLES,BADGES,Q,doorsFor,clueFor:typeof clueFor==='undefined'?null:clueFor,stateStart,startStates,stateName,resourceId,byId,foundRows,styleScore,milesTo,CATEGORIES,linkedPlaces,looksInactive,isPast}`;
const c={Math:M,console};vm.runInNewContext(src,c);const G=c.G;
// Every game sets its own seed and starts with an empty logbook, so two processes can take turns: even games and odd games.
const PART=process.env.PLAY_PART,PARTS=Math.min(2,require('os').cpus().length);
const st=G.startStates(),games=[],said=[];
const play=(from,by)=>{for(let g=from;g<100;g+=by){seed=g*7919+17;
 const quest=G.QUESTS[g%G.QUESTS.length],style=G.STYLES[Math.floor(g/G.QUESTS.length)%G.STYLES.length],k=st[(g*11)%st.length];
 G.Q.found={};G.Q.cat={learned:{},said:{},quiet:false};said.push(...G.localLines(G.stateStart(k)).map(l=>({g,...l})));const run={quest:quest.key,style:style.key,from:G.stateStart(k),stops:[]};const steps=[];const n=quest.steps?quest.steps.length:10;
 for(let i=0;i<n;i++){const t=Date.now(),d=G.doorsFor(run),here=run.stops.length?G.byId.get(run.stops[i-1]):run.from;if(!d.length){steps.push({dead:true});break}
  const pol=(g+Math.floor(g/G.QUESTS.length))%4,pick=pol===0?0:pol===1?Math.min(1,d.length-1):pol===2?d.length-1:Math.floor(rnd()*d.length);
  steps.push({ms:Date.now()-t,pick,doors:d.map(o=>({kind:o.kind,name:o.r.name,cat:o.r.category,city:o.r.city,st:o.r.st,d:Math.round(o.d),clue:o.clue||G.clueFor(o.r,style),next:o.r.next,score:G.styleScore(o.r,style),notes:(o.r.notes||'').length,when:o.r.when||''}))});
  const r=d[pick].r;const cl=G.doorLines(r,!run.stops.some(x=>G.byId.get(x).st===r.st));said.push(...cl.map(l=>({g,r:r.name,cat:r.category,...l})));cl.forEach(l=>{if(l.lesson)G.Q.cat.learned[l.lesson]='x'});run.stops.push(G.resourceId(r));G.Q.found[G.resourceId(r)]='x'}
 games.push({g,quest:quest.key,style:style.key,start:k,steps})}};
if(PART!==undefined){play(+PART,PARTS);process.send({games,said},()=>process.exit(0));return}
const {fork}=require('child_process');
Promise.all(Array.from({length:PARTS},(_,k)=>new Promise((done,fail)=>{let got;const p=fork(__filename,process.argv.slice(2),{env:{...process.env,PLAY_PART:String(k)}});p.on('message',m=>{got=m});p.on('exit',code=>code||!got?fail(Error('part '+k+' stopped early')):done(got))}))).then(all=>{
games.push(...all.flatMap(x=>x.games));said.push(...all.flatMap(x=>x.said));games.sort((a,b)=>a.g-b.g);said.sort((a,b)=>a.g-b.g);
if(games.length!==100||games.some((x,i)=>x.g!==i))throw Error('games are missing');
fs.writeFileSync(process.argv[3],JSON.stringify(games));
const D=games.flatMap(g=>g.steps.flatMap(s=>s.doors||[])),S=games.flatMap(g=>g.steps),P=games.flatMap(g=>g.steps.filter(s=>s.doors).map(s=>s.doors[s.pick]));
const cnt=(a,f)=>Object.entries(a.reduce((o,x)=>(o[f(x)]=(o[f(x)]||0)+1,o),{})).sort((a,b)=>b[1]-a[1]);
const pct=(n,d)=>(100*n/d).toFixed(1)+'%';
console.log('games',games.length,'stops',S.length,'doors',D.length,'dead ends',S.filter(s=>s.dead).length,'under 3 doors',S.filter(s=>s.doors&&s.doors.length<3).length,'slowest ms',Math.max(...S.map(s=>s.ms||0)));
console.log('doors kinds',cnt(D,x=>x.kind));
console.log('weak clue (in State)',pct(D.filter(x=>/^in /.test(x.clue)).length,D.length),'| three doors same clue',S.filter(s=>s.doors&&new Set(s.doors.map(x=>x.clue)).size===1).length,'| two same',S.filter(s=>s.doors&&new Set(s.doors.map(x=>x.clue)).size<s.doors.length).length);
const multi=s=>new Set(s.doors.map(x=>x.cat)).size>1;const wide=games.flatMap(g=>g.steps.filter((s,i)=>g.quest==='open'||(g.quest==='con'&&[1,2].includes(i))||(g.quest==='school'&&[0,2,4].includes(i))));console.log('where 2+ kinds allowed: stops',wide.length,'with no variety',wide.filter(s=>!multi(s)).length);const ms=S.map(s=>s.ms).sort((a,b)=>a-b);console.log('ms median',ms[ms.length>>1],'p95',ms[Math.floor(ms.length*.95)]);
console.log('all doors same category',S.filter(s=>s.doors&&new Set(s.doors.map(x=>x.cat)).size===1).length);
console.log('"Your style" door offered',pct(S.filter(s=>(s.doors||[]).some(x=>x.kind==='Your style')).length,S.length),'| wild card',pct(S.filter(s=>(s.doors||[]).some(x=>x.kind==='Wild card')).length,S.length));
console.log('thin notes <60 chars',pct(D.filter(x=>x.notes<60).length,D.length),'| distinct places',new Set(D.map(x=>x.name+x.city)).size);
console.log('most shown',cnt(D,x=>x.name+' / '+x.city).slice(0,25));
console.log('style score 0 on wild',pct(D.filter(x=>x.kind==='Wild card'&&!x.score).length,D.filter(x=>x.kind==='Wild card').length));
console.log('finale',cnt(games.filter(g=>g.quest==='con').map(g=>g.steps.at(-1)).flatMap(s=>s.doors||[]),x=>x.name).slice(0,20));
const ss=games.filter(g=>g.quest==='season');console.log('season games',ss.length,'out of date order',ss.filter(g=>{const p=g.steps.map(s=>s.doors[s.pick].next);return p.some((x,i)=>i&&x<=p[i-1])}).length,'sample',ss.slice(0,3).map(g=>g.steps.map(s=>s.doors[s.pick].next+' '+s.doors[s.pick].name).join(' > ')));
console.log('cats in open',cnt(games.filter(g=>g.quest==='open').flatMap(g=>g.steps).flatMap(s=>s.doors||[]),x=>x.cat));
const lines=[...said,...Object.values(G.CAT_TALK).flat(),...G.CAT_LESSONS.flatMap(l=>l.say.map(t=>({t})))],bad=lines.filter(l=>!l.t||l.t.length>G.CAT_MAX||/undefined|null|NaN|\[object/.test(l.t));
const taught=said.filter(l=>l.lesson),perGame=games.map(x=>taught.filter(l=>l.g===x.g).length);
console.log('Ping: messages',said.length,'| bad',bad.length,'| lessons never reached',G.CAT_LESSONS.filter(l=>!taught.some(t=>t.lesson===l.id)).map(l=>l.id),'| lessons per game min',Math.min(...perGame),'avg',(perGame.reduce((a,b)=>a+b,0)/games.length).toFixed(1),'| quiet starts',said.filter(l=>/quiet around/.test(l.t)).length,'| cut short',said.filter(l=>/…$/.test(l.t)).length);
if(bad.length){console.log(bad.slice(0,8));process.exitCode=1}
}).catch(e=>{console.error(e);process.exit(1)});
