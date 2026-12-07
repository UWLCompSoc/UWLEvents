{
const D=window.UWL;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HR=36e5,DAY=864e5;
const hash=s=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const COLS=['#0055A3','#652E43','#2f6f8f','#3C3C3B','#2c6e49','#7a5200','#4b3f9e','#8a3a2a','#00698a'];
const avc=n=>COLS[hash(n)%COLS.length];
const ini=n=>String(n).split(' ').filter(x=>!/^Dr$/.test(x)).map(x=>x[0]||'').join('').slice(0,2).toUpperCase();
const av=(n,c='')=>`<span class="av ${c}" style="background:${avc(n)}" title="${esc(n)}">${esc(ini(n))}</span>`;
const gbp=n=>'£'+Number(n).toLocaleString('en-GB');
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const ICON={
home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.6 5.2"/>',
code:'<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/>',
tool:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
layers:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
brief:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M9 17h6"/>',
spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
gift:'<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 3.5 7 8 12 8zm0 0s1.5-5 4-4.5S17 8 12 8z"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.3-2.5 4M12 17.5v.1"/>',
grid:'<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
tv:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
ticket:'<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
qr:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.1M14 20h.1M17 17h4v4"/>',
send:'<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
bell:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
award:'<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.3-7 8-7s7 2.5 8 7"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
check:'<path d="M5 12l5 5 9-10"/>'
};
const ic=(k,s=20)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]||''}</svg>`;
const TY=k=>D.types[k]||D.types.social;

/* ---------- state ---------- */
const KEY='uwlevents-v7';
let S;
function mkSeed(){
  let s=20270320;const r=()=>(s=s*16807%2147483647)/2147483647;const pick=a=>a[Math.floor(r()*a.length)];
  const users=[],names=new Set(['Amara Okafor']);
  const add=(n,o)=>{const u=Object.assign({id:'u'+users.length,n,uni:D.unis[0],sk:[],yr:'2nd year',first:false,course:pick(D.courses)},o);users.push(u);return u};
  add('Amara Okafor',{sk:['Frontend','Design'],first:true,course:'BSc Computer Science',yr:'2nd year'});
  for(let i=0;i<239;i++){let n;do{n=pick(D.firsts)+' '+pick(D.lasts)}while(names.has(n));names.add(n);const sk=[pick(D.skills)];if(r()<.6){const x=pick(D.skills);if(!sk.includes(x))sk.push(x)}
    add(n,{uni:r()<.55?D.unis[0]:pick(D.unis.slice(1)),sk,first:r()<.35,yr:pick(['1st year','2nd year','3rd year','Masters','Graduate'])})}
  const regs=[];const used=new Set();
  const code=()=>{let c;do{c='UWL-'+Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(r()*32)]).join('')}while(used.has(c));used.add(c);return c};
  const reg=(e,u,st,o={})=>regs.push(Object.assign({e,u,st,c:code(),inS:false,t:'standard',at:0,cs:r()<.58,src:'uwl'},o));
  const pool=users.slice(1);
  const fill=(e,n,{pend=0,wait=0,inRate=.74,uwlBias=0}={})=>{const sh=pool.slice().sort((a,b)=>hash(a.id+e)-hash(b.id+e));let k=0;
    for(let i=0;i<n;i++)reg(e,sh[k++].id,'approved',{inS:r()<inRate});for(let i=0;i<pend;i++)reg(e,sh[k++].id,'pending');for(let i=0;i<wait;i++)reg(e,sh[k++].id,'waitlist');};
  reg('hack27','u0','approved',{inS:false});fill('hack27',47,{pend:14,wait:9,inRate:.7});
  reg('ai-chat','u0','approved');fill('ai-chat',33);
  reg('web-boot','u0','approved');fill('web-boot',19,{pend:17});
  reg('careers','u0','approved');fill('careers',205);
  fill('wit',96);fill('pitch',38,{pend:6});fill('ctf',88);fill('lcm-jam',22);
  reg('freshers','u0','approved',{inS:true});fill('freshers',103,{inRate:.78});
  reg('git','u0','approved',{inS:true});fill('git',37,{inRate:.86});
  regs.forEach(x=>x.at=Date.parse(D.events.find(e=>e.id===x.e).start)-Math.floor(r()*70+3)*DAY);
  // hackathon teams & projects
  const TN=['Byte Club','Null Pointers','West Side Devs','Ealing Coders','Stack Overflowers','The Debuggers','Pixel Pirates','Brentford Builders','Async Squad','Kernel Panic','Team Lambda','404 Sleep','Green Thumbs','Sound Engineers'];
  const teams=TN.map((n,i)=>({id:'t'+(i+1),e:'hack27',n,code:'JOIN-'+(1000+Math.floor(r()*9000)),m:[]}));
  const hk=regs.filter(x=>x.e==='hack27'&&x.st==='approved'&&x.u!=='u0').map(x=>x.u);let k=0;
  teams[0].m.push('u0');
  teams.forEach((t,i)=>{const size=i===0?2:i===12?1:2+Math.floor(r()*3);for(let j=0;j<size&&k<hk.length;j++)t.m.push(hk[k++])});
  const PN=['Founders Inc','GreenLoop','Hire Ground','MediMate','Campus Eats','RentRight','StudyLink','SoundBank'];
  const pr=regs.filter(x=>x.e==='pitch'&&x.st==='approved').map(x=>x.u);let q=0;
  PN.forEach((n,i)=>teams.push({id:'pt'+(i+1),e:'pitch',n,code:'JOIN-'+(2000+i),m:[pr[q++],pr[q++]].filter(Boolean)}));
  const P=[
    ['t1','MindMate','A check-in companion that spots early signs of burnout and points students to the right support.','health',['b1'],['React','Node','OpenAI'],'draft'],
    ['t2','SplitSmart','Shared-house bills split fairly, with reminders nobody hates and a monthly budget view.','fintech',['b2'],['Flutter','Firebase']],
    ['t3','BinSense','Point your phone at rubbish and it tells you which bin, in under a second.','green',['b5','b1'],['Swift','CoreML']],
    ['t4','Route Zero','Shows the carbon cost of each route to campus and rewards greener journeys.','green',['b3'],['Next.js','Mapbox','Python']],
    ['t5','LectureLens','Turns lecture recordings into searchable notes, summaries and flashcards.','open',['b1'],['Python','Whisper','Svelte']],
    ['t6','Pantry Pal','Matches surplus food from campus cafés with students who need it, before it goes to waste.','health',[],['Vue','Supabase']],
    ['t7','Beat Builder','A browser loop station you can jam on together from different laptops.','creative',['b4'],['Web Audio','WebRTC']],
    ['t8','FirstRole','Matches students to part-time roles and internships based on modules and skills.','fintech',['b2'],['Django','Postgres']],
    ['t9','Quiet Spaces','Live map of free quiet study spaces across campus, from sensor and booking data.','open',['b3'],['React Native','IoT']],
    ['t10','StageCue','Lighting and sound cues that follow performers automatically using pose tracking.','creative',['b4','b1'],['Python','OpenCV']],
    ['pt1','Founders Inc','A co-founder matching app for students with startup ideas.','open',[],['Pitch deck']],
    ['pt2','GreenLoop','Rent-not-buy marketplace for student kitchen kit.','green',[],['Pitch deck']],
    ['pt3','Hire Ground','Skills-based CVs that employers can search.','fintech',[],['Pitch deck']],
    ['pt4','MediMate','Medication reminders built for carers.','health',[],['Pitch deck']],
    ['pt5','Campus Eats','Pre-order from campus cafés and skip the queue.','open',[],['Pitch deck']],
    ['pt6','RentRight','Verified reviews of student landlords.','fintech',[],['Pitch deck']]
  ];
  const projects=P.map(([tm,t,g,tr,bty,stack,st],i)=>{const team=teams.find(x=>x.id===tm);return{id:'p'+(i+1),e:team.e,team:tm,t,g,tr,bty,stack,status:st||'submitted',repo:'github.com/'+team.n.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'/'+t.toLowerCase().replace(/[^a-z0-9]+/g,''),video:'youtu.be/demo',desc:'',votes:Math.floor(r()*40)+3,table:i<10?i+1:i-9}});
  const wins={p3:'1st overall',p7:'2nd overall',p4:'3rd overall',p2:'Best student finance tool',p8:'Best first-time team'};
  projects.forEach(p=>p.win=wins[p.id]||null);
  const scores={};const sc=(pid,j,b,qq)=>{const o={};['inn','tech','imp','pres'].forEach(c=>o[c]=Math.max(1,Math.min(10,Math.round(5.6+b+qq+(r()*2.4-1.2)))));(scores[pid]=scores[pid]||{})[j]=o};
  const qh={p3:1.6,p7:1.2,p4:1,p2:.6,p8:.4,p5:.2,p9:0,p10:-.2,p6:-.6};
  projects.filter(p=>p.e==='hack27'&&p.status==='submitted').forEach(p=>{['Dr Hannah Clarke','Marcus Reid','Aisha Bello'].forEach((j,ji)=>sc(p.id,j,[1.3,-1.1,.2][ji],qh[p.id]||0))});
  projects.filter(p=>p.e==='pitch').forEach((p,i)=>{sc(p.id,'Ben Carter',.4,1-i*.3);if(i<4)sc(p.id,'Aisha Bello',-.6,1-i*.3)});
  const cps={};teams.filter(t=>t.e==='hack27').forEach((t,i)=>{cps[t.id]={cp1:i!==0&&i!==9,cp2:i!==0&&i%4!==1}});
  const ev=JSON.parse(JSON.stringify(D.events));
  const cm=['Loved it, more please!','Great speakers and really well run.','Would have liked more time for questions.','The pizza ran out fast.','Perfect for beginners.','Clear, practical and friendly.','Room was a bit crowded.','Best event I have been to at UWL.'];
  const ratings={};['freshers','git'].forEach(id=>{const n=id==='freshers'?58:27;ratings[id]=Array.from({length:n},(_,i)=>({r:Math.max(2,Math.min(5,Math.round(4.3+(r()-.5)*2.2))),c:i<5?cm[(i*3+id.length)%cm.length]:''}))});
  const members=[['UWL Events Team','Admin','All events'],['Dr Hannah Clarke','Organiser','School of Computing and Engineering'],['Priya Nair','Organiser','Careers & Enterprise'],['Tom Walsh','Organiser','London College of Music'],['Sam Okoye','Check-in volunteer','UWL Hackathon 2027'],['Oliver Grant','Judge','UWL Hackathon 2027, Startup Pitch Night'],['Ben Carter','Judge','Startup Pitch Night']].map(([n,role,scope])=>({n,role,scope}));
  // pairwise comparisons for the hackathon expo
  const pairs={hack27:[]};const hp=projects.filter(p=>p.e==='hack27'&&p.status==='submitted');
  ['Dr Hannah Clarke','Marcus Reid','Aisha Bello'].forEach(j=>{for(let i=0;i<22;i++){const a=pick(hp),b=pick(hp);if(a===b)continue;const pa=1/(1+Math.exp(-((qh[a.id]||0)-(qh[b.id]||0))*1.6));pairs.hack27.push({a:a.id,b:b.id,w:r()<pa?a.id:b.id,j})}});
  projects.forEach(p=>p.qv=p.e==='hack27'?Math.round(8+(qh[p.id]||0)*9+r()*10):Math.round(3+r()*12));
  users.forEach((u,i)=>{if(i)u.pts=Math.round(r()<.35?r()*420+60:r()*90);u.net=r()<.7});
  const qa={
    wit:[['How did you handle imposter syndrome in your first role?','Leila Haddad',41,false],['What do you look for in a junior CV?','Kwame Asante',33,false],['Is a master\u2019s worth it for a career in data?','Mei Lin',19,true],['How can men be better allies in tech teams?','Daniel Mensah',27,false],['Best way to find a mentor?','Priya Shah',14,false]],
    careers:[['Which employers offer placement years?','Tomasz Nowak',22,false],['Can I come without a printed CV?','Chloe Evans',9,true]],
    hack27:[['Can we use pre-trained AI models?','Arjun Patel',18,true],['Is there a quiet room overnight?','Grace Chen',11,false]],
    'ai-chat':[['Do I need my own API key?','Omar Ali',7,false]]};
  const QA={};Object.entries(qa).forEach(([e,l])=>QA[e]=l.map(([q,by,v,ans],i)=>({id:e+'q'+i,q,by,v,ans,at:Date.parse(D.events.find(x=>x.id===e).start)-(i+2)*DAY})));
  const polls={wit:{q:'Which area of tech interests you most?',opts:[['Software engineering',34],['Data & AI',41],['Design & UX',18],['Cyber security',12]],live:true},
    hack27:{q:'What should the late-night activity be?',opts:[['Quiz',22],['Karaoke',15],['Film night',9]],live:true},
    careers:{q:'What are you looking for today?',opts:[['Placement year',58],['Graduate job',44],['Summer internship',71]],live:true}};
  const proposals=[{id:'pr1',title:'Intro to Figma for non-designers',type:'workshop',host:'Design Society',by:'Nadia Rahman',date:'2027-02-24',size:30,desc:'A two-hour hands-on session for coders who want to make their projects look good.',st:'new',at:Date.parse('2026-11-28T10:00:00Z')},
    {id:'pr2',title:'Women in Cyber evening',type:'talk',host:'Cyber Security Society',by:'Fatima Khan',date:'2027-03-17',size:80,desc:'Panel and networking with women working in security, followed by a beginner CTF taster.',st:'new',at:Date.parse('2026-12-01T15:00:00Z')}];
  return{v:5,auth:null,meId:'u0',users,regs,teams,projects,scores,cps,events:ev,ratings,fb:{},members,scope:'all',pairs,qa:QA,polls,pollVotes:{},qvMine:{},follow:['School of Computing and Engineering'],netOptIn:true,conn:[],meet:[],booths:[],proposals,mailToday:37,imports:[],passPublic:true,
    tasks:{t1:[{t:'Wireframe check-in flow',s:0},{t:'Set up repo and CI',s:2},{t:'Mood scoring API',s:1},{t:'Support resources list',s:0},{t:'Record demo video',s:0}]},
    help:[{id:'h1',e:'hack27',who:'Pixel Pirates',topic:'Web Audio latency between laptops',mentor:'Sofia Rossi',st:'In progress'},{id:'h2',e:'hack27',who:'Kernel Panic',topic:'OpenCV pose tracking is slow',mentor:null,st:'Waiting'}],
    ann:{hack27:[{t:'Welcome to UWL Hack! Wi-Fi: UWL-Guest. Mentors are in room 2.04 all weekend.',at:Date.parse('2027-03-20T08:00:00Z'),aud:'Everyone'},{t:'Applications are open. UWL students get instant tickets.',at:Date.parse('2026-11-20T10:00:00Z'),aud:'Everyone'}],
      'ai-chat':[{t:'Bring a laptop and charger. We will share the starter code on the day.',at:Date.parse('2026-12-01T10:00:00Z'),aud:'Everyone'}],
      'web-boot':[{t:'Welcome to the bootcamp! Session 1 joining links are in your email.',at:Date.parse('2026-12-02T10:00:00Z'),aud:'Everyone'}]},
    chat:[{me:0,t:"Hi Amara, I'm the AI mentor for UWL Hackathon 2027. Ask me about ideas, tech choices, deploying or pitching."}],
    votes:{},boot:{},notes:{},cv:false,share:true,clock:'real',seen:0,
    ui:{ftype:'all',fwhen:'upcoming',fmode:'all',fprice:'all',q:'',mtab:{},otab:'overview',wtab:'overview',gEvent:'all',myTab:'upcoming',wiz:null,judgeSel:{},appFilter:'pending',norm:true,day:'Sat'}};
}
function load(){try{const j=JSON.parse(localStorage.getItem(KEY));if(j&&j.v===5)return j}catch(e){}return mkSeed()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){try{toast('This browser is out of storage for the prototype. Remove an image, or reset the demo.')}catch(_){}}}
S=load();
let clockAt=Date.now();
const me=()=>S.users.find(u=>u.id===S.meId)||S.users[0];
const uById=id=>S.users.find(u=>u.id===id);
const EV=id=>S.events.find(e=>e.id===id);
const team=id=>S.teams.find(t=>t.id===id);
const myTeam=eid=>S.teams.find(t=>t.e===eid&&t.m.includes(S.meId));
const myReg=eid=>S.regs.find(r=>r.e===eid&&r.u===S.meId);
const regsOf=(eid,st)=>S.regs.filter(r=>r.e===eid&&(!st||r.st===st));
const going=eid=>regsOf(eid,'approved').length;

/* ---------- time ---------- */
const T=e=>({s:Date.parse(e.start),d:Date.parse(e.deadline||e.end),e:Date.parse(e.end)});
function clockBase(){const [k,id]=String(S.clock).split(':');const e=id&&EV(id);if(!e)return null;const t=T(e);
  if(k==='during')return t.s+Math.min(.55*(t.d-t.s),14*HR)+(t.d-t.s>2*DAY?0:0);if(k==='judging')return t.d+.4*(t.e-t.d);if(k==='after')return t.e+HR;return null}
const now=()=>{const b=S.clock&&S.clock!=='real'?clockBase():null;return b==null?Date.now():b+(Date.now()-clockAt)};
const evPhase=(e,n=now())=>{const t=T(e);return n<t.s?'before':n<t.d?'live':n<t.e?(e.deadline?'judging':'live'):'done'};
const isPast=e=>Date.parse(e.end)<now();
const isLive=e=>Date.parse(e.start)<=now()&&!isPast(e);
const isIn=r=>r.in||(r.inS&&now()>=Date.parse(EV(r.e).start));
const two=n=>String(n).padStart(2,'0');
const dur=ms=>{ms=Math.max(0,ms);const d=Math.floor(ms/DAY),h=Math.floor(ms/HR)%24,m=Math.floor(ms/6e4)%60,s=Math.floor(ms/1e3)%60;return (d?d+'d ':'')+two(h)+':'+two(m)+':'+two(s)};
const tz={timeZone:'Europe/London'};
const fd=(ts,o)=>new Date(ts).toLocaleString('en-GB',{...tz,...o});
const fTime=ts=>fd(ts,{hour:'2-digit',minute:'2-digit'});
function fWhen(e){const a=Date.parse(e.start),b=Date.parse(e.end);const same=fd(a,{day:'numeric',month:'numeric',year:'numeric'})===fd(b,{day:'numeric',month:'numeric',year:'numeric'});
  if(e.type==='bootcamp')return `${fd(a,{day:'numeric',month:'short'})} – ${fd(b,{day:'numeric',month:'short'})} · ${e.sessions?.length||6} weeks`;
  if(same)return `${fd(a,{weekday:'short',day:'numeric',month:'short'})} · ${fTime(a)}–${fTime(b)}`;
  return `${fd(a,{weekday:'short',day:'numeric'})} – ${fd(b,{weekday:'short',day:'numeric',month:'short'})}`}
const ago=ts=>{const m=Math.round((now()-ts)/6e4);if(m<0)return fd(ts,{day:'numeric',month:'short'});if(m<1)return'just now';if(m<60)return m+' min ago';const h=Math.round(m/60);if(h<48)return h+' h ago';return Math.round(h/24)+' days ago'};
const until=e=>{const ms=Date.parse(e.start)-now();if(ms<0)return isPast(e)?'Ended':'Happening now';const d=Math.ceil(ms/DAY);return d<=1?'Tomorrow':d<14?`In ${d} days`:d<60?`In ${Math.round(d/7)} weeks`:`In ${Math.round(d/30)} months`};

/* ---------- ui helpers ---------- */
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2600)};
const openModal=(h,wide)=>{const m=$('#modal');m.className='modal'+(wide?' wide':'');m.innerHTML=h;$('#ov').classList.add('on');setTimeout(()=>m.querySelector('input,button,a')?.focus(),30)};
const closeModal=()=>$('#ov').classList.remove('on');
const qrSvg=(txt,cell=4)=>{try{if(typeof qrcode==='function'){const q=qrcode(0,'M');q.addData(txt);q.make();return q.createSvgTag({cellSize:cell,margin:2,scalable:true})}}catch(e){}
  let s=hash(txt)||1;const r=()=>(s=s*16807%2147483647)/2147483647;let o='';const fz=(x,y)=>(x<7&&y<7)||(x>17&&y<7)||(x<7&&y>17);
  for(let y=0;y<25;y++)for(let x=0;x<25;x++){let on;if(fz(x,y)){const a=x%18,b=y%18;on=a===0||a===6||b===0||b===6||(a>1&&a<5&&b>1&&b<5)}else on=r()>.52;if(on)o+=`<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`}
  return `<svg viewBox="-2 -2 29 29" xmlns="http://www.w3.org/2000/svg"><rect x="-2" y="-2" width="29" height="29" fill="#fff"/><g fill="#0d1826">${o}</g></svg>`};
function skyline(){let s=11;const r=()=>(s=s*16807%2147483647)/2147483647;const W=1440,H=240;let back='',mid='',win='',front='';
  for(let x=-20;x<W;){const w=40+r()*70,h=70+r()*120;back+=`<rect x="${x.toFixed(0)}" y="${(H-h-40).toFixed(0)}" width="${w.toFixed(0)}" height="${(h+40).toFixed(0)}"/>`;x+=w+4}
  for(let x=-10;x<W;){const w=46+r()*80,h=60+r()*110,y=H-h;mid+=`<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}"/>`;
    for(let wy=y+12;wy<H-30;wy+=16)for(let wx=x+9;wx<x+w-12;wx+=14)if(r()<.32)win+=`<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="6" height="8" opacity="${(.45+r()*.55).toFixed(2)}"/>`;
    if(r()<.12)mid+=`<rect x="${(x+w/2-2).toFixed(0)}" y="${(y-26).toFixed(0)}" width="4" height="26"/>`;x+=w+6}
  for(let x=-30;x<W;){const w=80+r()*140,h=18+r()*46;front+=`<rect x="${x.toFixed(0)}" y="${(H-h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="2"/>`;x+=w-10}
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#73A8C8" opacity=".18">${back}</g><g fill="#03203c" opacity=".85">${mid}</g><g fill="#cfe4f3">${win}</g><g style="fill:var(--bg)">${front}</g></svg>`}
function projCover(p){const tr=D.tracks.find(t=>t.id===p.tr);const base=tr?tr.c:'#0055A3';let s=hash(p.id+p.t)||3;const r=()=>(s=s*16807%2147483647)/2147483647;let g='';
  for(let y=0;y<8;y++)for(let x=0;x<14;x++){const v=r();if(v<.42)g+=`<rect x="${12+x*22}" y="${12+y*20}" width="16" height="14" rx="3" fill="#fff" opacity="${(v<.12?.55:.1+v*.25).toFixed(2)}"/>`}
  return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="180" fill="${base}"/>${g}<rect x="0" y="110" width="320" height="70" fill="#04223F" opacity=".55"/><text x="18" y="160" fill="#fff" font-family=""Instrument Sans",system-ui,sans-serif" font-weight="800" font-size="26" letter-spacing="-.5">${esc(p.t)}</text></svg>`}
const priceTxt=e=>e.price?gbp(e.price):'Free';
function regTag(r){if(!r)return'';if(r.st==='pending')return'<span class="tag warn">Applied</span>';if(r.st==='waitlist')return'<span class="tag grey">Waitlist</span>';const e=EV(r.e);if(isPast(e))return isIn(r)?'<span class="tag ok">Attended</span>':'<span class="tag grey">Missed</span>';return isIn(r)?'<span class="tag ok">Checked in</span>':'<span class="tag ok">Going</span>'}
const chipRow=(list,isOn,act,lbl=v=>v)=>list.map(v=>`<button type="button" class="chip" aria-pressed="${isOn(v)}" data-act="${act}" data-v="${esc(v)}">${esc(lbl(v))}</button>`).join('');
const pageH=(t,sub,act='')=>`<div class="page-h"><div><h1>${t}</h1>${sub?`<p>${sub}</p>`:''}</div>${act?`<div style="display:flex;gap:10px;flex-wrap:wrap">${act}</div>`:''}</div>`;
const published=()=>S.events.filter(e=>e.status==='published');
const upcoming=()=>published().filter(e=>!isPast(e)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
/* ================= PARTICIPANT ================= */
function vExplore(){const u=S.ui;const q=u.q.toLowerCase();
  let list=published().filter(e=>(u.ftype==='all'||e.type===u.ftype)&&(u.fwhen==='all'||(u.fwhen==='past'?isPast(e):!isPast(e)))&&(u.fmode==='all'||e.mode===u.fmode)&&(u.fprice==='all'||(u.fprice==='free'?!e.price:!!e.price))&&(!q||(e.title+' '+e.summary+' '+e.host+' '+TY(e.type).n).toLowerCase().includes(q)));
  list.sort((a,b)=>u.fwhen==='past'?Date.parse(b.start)-Date.parse(a.start):Date.parse(a.start)-Date.parse(b.start));
  const groups={};list.forEach(e=>{const k=fd(Date.parse(e.start),{month:'long',year:'numeric'});(groups[k]=groups[k]||[]).push(e)});
  return `<section class="band" style="padding-top:36px"><div class="wrap">
${pageH('Explore events',`${plural(list.length,'event')} ${u.fwhen==='past'?'in the archive':u.fwhen==='all'?'in total':'coming up'}`,`<button class="btn sm" data-act="calfeed">${ic('cal',16)} Subscribe to calendar</button><button class="btn pri sm" data-act="propose">${ic('plus',16)} Propose an event</button>`)}
<div class="filters"><div class="row"><input type="search" id="fq" placeholder="Search events, topics, schools" value="${esc(u.q)}" aria-label="Search events">
<select id="fwhen" aria-label="When"><option value="upcoming" ${u.fwhen==='upcoming'?'selected':''}>Upcoming</option><option value="past" ${u.fwhen==='past'?'selected':''}>Past events</option><option value="all" ${u.fwhen==='all'?'selected':''}>All dates</option></select>
<select id="fmode" aria-label="Format"><option value="all">Any format</option>${['In person','Online','Hybrid'].map(m=>`<option ${u.fmode===m?'selected':''}>${m}</option>`).join('')}</select>
<select id="fprice" aria-label="Price"><option value="all">Any price</option><option value="free" ${u.fprice==='free'?'selected':''}>Free</option><option value="paid" ${u.fprice==='paid'?'selected':''}>Paid</option></select></div>
<div class="row chips">${chipRow(['all',...Object.keys(D.types)],v=>u.ftype===v,'ftype',v=>v==='all'?'All types':TY(v).n)}</div></div>${exploreExtras()}
${Object.entries(groups).map(([m,es])=>`<h2 class="month-h">${esc(m)}<span>${plural(es.length,'event')}</span></h2><div class="grid g3">${es.map(ecard).join('')}</div>`).join('')||'<div class="empty">No events match those filters. <button class="btn sm" data-act="fclear" style="margin-left:8px">Clear filters</button></div>'}
</div></section>`}

function vEvent(id){const e=EV(id);if(!e||(e.status!=='published'&&!isOrg()))return `<section class="band"><div class="wrap"><div class="empty">Event not found. <a href="#explore">Browse events</a></div></div></section>`;
  const t=TY(e.type),g=going(e.id),left=Math.max(0,e.cap-g),past=isPast(e),r=S.auth==='participant'?myReg(e.id):null,m=e.modules||{};
  let cta;
  if(e.status!=='published')cta='<div class="reg-state wait">Draft: only organisers can see this page.</div>';
  else if(past)cta=r&&isIn(r)?`<div class="reg-state ok">You attended this event.</div>${m.certificate?'<a class="btn pri block" href="#profile">View certificate</a>':''}`:'<div class="reg-state wait" style="background:var(--surf);color:var(--mute)">This event has ended.</div>';
  else if(!r)cta=`<button class="btn pri block" data-act="register" data-v="${e.id}">${S.auth!=='participant'?'Sign in to register':left?(e.approval?'Request a place':'Get a free ticket'):'Join the waitlist'}</button><p class="note" style="margin-top:8px">${e.approval?'Organisers confirm each place. UWL students for the hackathon get instant tickets.':'Free. Your QR ticket arrives instantly.'}</p>`;
  else if(r.st==='approved')cta=`<div class="reg-state ok">${ic('check',16)} You're going</div><div class="grid" style="gap:8px"><button class="btn pri block" data-act="ticket" data-v="${e.id}">${ic('ticket',18)} View ticket</button>${m.teams||m.submissions?`<a class="btn block" href="#workspace-${e.id}">${ic('code',18)} Open workspace</a>`:''}<button class="btn block" data-act="ical">${ic('cal',18)} Add to calendar</button></div>`;
  else cta=`<div class="reg-state wait">${r.st==='pending'?'Request received. We\'ll email you when organisers confirm your place.':'You\'re on the waitlist. We\'ll offer you a place automatically if one frees up.'}</div>`;
  const prz=e.prizes||[];const trk=(e.tracks||[]).map(id=>D.tracks.find(x=>x.id===id)).filter(Boolean);const bty=(e.bounties||[]).map(id=>D.bounties.find(x=>x.id===id)).filter(Boolean);
  return `<section class="ev6"><div class="wrap ev6-in"><div class="ev6-txt">
<a class="back" href="#explore">All events</a>
${e.logo?`<div class="ev6-logo">${evLogo(e)}</div>`:''}<div class="ev6-tags">${typeTag(e)}<span class="tag grey">${esc(e.mode)}</span>${isLive(e)?'<span class="tag wine"><span class="live-dot" style="background:currentColor"></span> Happening now</span>':''}</div>
<h1>${esc(e.title)}</h1><p class="lead">${esc(e.summary)}</p>
<dl class="facts6"><div><dt>When</dt><dd>${esc(fWhen(e))}<small>${until(e)}</small></dd></div><div><dt>Where</dt><dd>${esc(e.mode==='Online'?'Online':e.venue.split(',')[0])}<small>${esc(e.mode)}</small></dd></div><div><dt>Hosted by</dt><dd>${esc(e.host.replace('School of ',''))}<small>${g} going</small></dd></div></dl>
<div style="margin-top:20px">${followBtn(e.host,true)}</div></div>
<div class="ev6-cv">${evCover(e)}</div></div></section>
<section class="band" style="padding-top:8px"><div class="wrap ev-body"><div>
${past&&e.status==='published'?recapHtml(e):''}
${m.qa&&isLive(e)?qaHtml(e,r):''}
<div class="ev-sec"><h2>About</h2><p>${esc(e.about)}</p></div>
${m.sessions?`<div class="ev-sec"><h2>Sessions</h2>${e.sessions.map((x,i)=>`<div class="sess"><span class="no">${i+1}</span><div><b>${esc(x)}</b><div class="note">${esc(fd(Date.parse(e.start)+i*7*DAY,{weekday:'short',day:'numeric',month:'short'}))} · ${esc(fTime(Date.parse(e.start)))}–${esc(fTime(Date.parse(e.start)+2*HR))}</div></div><span class="tag grey">${i===5?'In person':'Hybrid'}</span></div>`).join('')}</div>`:''}
${e.agenda?.length?`<div class="ev-sec"><h2>Agenda</h2><ul class="tl">${e.agenda.map(([tm,a])=>`<li><time>${esc(tm)}</time><span class="rail"><i></i></span><div><b>${esc(a)}</b></div></li>`).join('')}</ul></div>`:''}
${trk.length?`<div class="ev-sec"><h2>Tracks</h2><div class="grid g2">${trk.map(x=>`<div class="card flat" style="display:flex;gap:12px;align-items:center"><span class="dot" style="width:12px;height:12px;border-radius:4px;background:${x.c}"></span><b>${esc(x.n)}</b></div>`).join('')}</div></div>`:''}
${bty.length?`<div class="ev-sec"><h2>Sponsor bounties</h2><div class="grid g2">${bty.map(b=>`<div class="card flat"><div class="note">${esc(b.sp)}</div><b>${esc(b.t)}</b><div class="price" style="margin-top:6px">${gbp(b.pool)}</div></div>`).join('')}</div></div>`:''}
${prz.length?`<div class="ev-sec"><h2>Prizes</h2>${prz.length>=3?`<div class="podium">${[prz[1],prz[0],prz[2]].map((p,i)=>`<div class="pod ${['p2','p1','p3'][i]}" style="min-height:${[160,190,140][i]}px"><span class="place">${esc(p[0])}</span><b>${esc(p[1])}</b></div>`).join('')}</div>`:''}${prz.slice(3).length||prz.length<3?`<div class="grid g2" style="margin-top:12px">${(prz.length<3?prz:prz.slice(3)).map(p=>`<div class="card flat" style="display:flex;justify-content:space-between;gap:12px;align-items:center"><b>${esc(p[0])}</b><span class="tag wine">${esc(p[1])}</span></div>`).join('')}</div>`:''}</div>`:''}
${e.speakers?.length?`<div class="ev-sec"><h2>${m.judging?'Judges & speakers':'Speakers'}</h2><div class="grid g2">${e.speakers.map(n=>`<div class="person-card">${av(n,'lg')}<div><b>${esc(n)}</b><div class="muted small">${esc(D.people[n]||'')}</div></div></div>`).join('')}</div></div>`:''}
${m.qa&&!isLive(e)&&!past?qaHtml(e,r):''}${m.networking&&!past?netHtml(e,r):''}<div class="ev-sec"><h2>Location</h2><div class="card tint flat" style="display:flex;gap:14px;align-items:flex-start"><span style="color:var(--link)">${ic(e.mode==='Online'?'globe':'pin',24)}</span><div><b>${esc(e.venue)}</b><p class="small" style="margin-top:4px">${e.mode==='Online'?'Joining link sent to registered attendees.':'University of West London, St Mary\'s Road, Ealing, London W5 5RF. A short walk from Ealing Broadway station.'}</p></div></div></div>
</div>
<aside class="regcard card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><span class="price">${priceTxt(e)}</span></div>
<div class="note" style="margin-top:4px">${past?'Event ended':left?`${left} of ${e.cap} places left`:'Full · waitlist open'}</div>
<div class="spots" style="margin-top:6px"><span class="tr" style="width:100%;height:8px"><i style="width:${Math.min(100,g/e.cap*100)}%"></i></span></div>
<div style="margin-top:14px">${cta}</div>
<ul class="list small" style="margin-top:16px"><li>${ic('cal',16)}<span class="grow">${esc(fWhen(e))}</span></li><li>${ic('pin',16)}<span class="grow">${esc(e.venue)}</span></li><li>${ic('user',16)}<span class="grow">${esc(e.host)}</span></li>${m.certificate?`<li>${ic('award',16)}<span class="grow">Certificate on completion</span></li>`:''}${e.prize?`<li>${ic('trophy',16)}<span class="grow">${esc(e.prize)}</span></li>`:''}</ul>
<button class="btn sm block" style="margin-top:12px" data-act="shareev" data-v="${e.id}">${ic('copy',16)} Copy link to share</button></aside>
</div></section>`}

function vSignin(){const after=S.ui.after;
  return `<h1 class="sr">Sign in to UWL Events</h1><div class="signin"><section class="s1"><span class="tag" style="align-self:flex-start">Students, alumni & guests</span><h2>Attend events</h2><p class="muted">Register for events, get your tickets, join teams and build your profile.</p>
<div class="sso"><button data-act="login" data-v="participant"><span class="ic" style="background:var(--blue)">U</span><span><b>Continue with UWL account</b><small>Current students and alumni</small></span></button>
<button data-act="login" data-v="participant"><span class="ic" style="background:#24292f">G</span><span><b>Continue with GitHub</b><small>Students from other universities</small></span></button>
<button data-act="login" data-v="participant"><span class="ic" style="background:#3c7a3c">G</span><span><b>Continue with Google</b><small>Anyone else</small></span></button>
<button data-act="login" data-v="participant"><span class="ic" style="background:var(--grey)">@</span><span><b>Continue with email</b><small>We'll send you a magic link</small></span></button></div>
${after?'<p class="note">You\'ll go straight back to the event after signing in.</p>':''}</section>
<section class="s2"><span class="tag grey" style="align-self:flex-start">Staff, societies & judges</span><h2>UWL Events Studio</h2><p class="muted">Create and run events, manage registrations and check-in, and judge submissions. Students can run events too: the UWL Events team approves them before they go live.</p>
<div class="sso"><button data-act="login" data-v="organiser"><span class="ic" style="background:var(--blue)">${ic('chart',18)}</span><span><b>Sign in as staff organiser</b><small>UWL staff · UWL single sign-on</small></span></button>
<button data-act="login" data-v="student"><span class="ic" style="background:#2c6e49">${ic('users',18)}</span><span><b>Sign in as student organiser</b><small>Society committees and student-led events · UWL single sign-on</small></span></button>
<button data-act="login" data-v="judge"><span class="ic" style="background:var(--wine)">${ic('star',18)}</span><span><b>Sign in as judge</b><small>Invited judges · secure link from your invitation email</small></span></button></div>
<p class="muted small">Prototype: sign-in is simulated.</p></section></div>`}

function vMy(){const u=me(),tab=S.ui.myTab;const mine=S.regs.filter(r=>r.u===u.id).map(r=>({r,e:EV(r.e)})).filter(x=>x.e&&x.e.status==='published');
  const up=mine.filter(x=>!isPast(x.e)).sort((a,b)=>Date.parse(a.e.start)-Date.parse(b.e.start));const past=mine.filter(x=>isPast(x.e)).sort((a,b)=>Date.parse(b.e.start)-Date.parse(a.e.start));
  const list=tab==='past'?past:up;const next=up.find(x=>x.r.st==='approved');
  return `<section class="band" style="padding-top:36px"><div class="wrap">
${pageH(`My events`,`${plural(up.length,'upcoming event')} · ${plural(past.filter(x=>isIn(x.r)).length,'event')} attended`,'<button class="btn sm" data-act="orgstudent">Organise an event</button><a class="btn pri sm" href="#explore">Find more events</a>')}
${next?`<div class="card" style="margin-bottom:22px;display:flex;gap:18px;align-items:center;flex-wrap:wrap;border-color:${TY(next.e.type).c}"><div style="flex:1;min-width:220px"><div class="note">Next up · ${until(next.e)}</div><h2 class="h3" style="margin:4px 0">${esc(next.e.title)}</h2><div class="muted small">${esc(fWhen(next.e))} · ${esc(next.e.venue.split(',')[0])}</div></div><button class="btn pri" data-act="ticket" data-v="${next.e.id}">${ic('ticket',18)} Show ticket</button></div>`:''}
${myExtras()}<div class="tabsbar" role="tablist"><button role="tab" aria-selected="${tab!=='past'}" data-act="mytab" data-v="upcoming">Upcoming (${up.length})</button><button role="tab" aria-selected="${tab==='past'}" data-act="mytab" data-v="past">Past (${past.length})</button></div>
${list.map(({r,e})=>{const m=e.modules||{};const bootDone=(S.boot[e.id]||[]).length;return `<div class="ticket">${datebox(e)}<div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${typeTag(e)}${regTag(r)}</div><h2 class="h3" style="margin:6px 0 2px;font-size:18px"><a href="#event-${e.id}" style="color:inherit;text-decoration:none">${esc(e.title)}</a></h2><div class="note">${esc(fWhen(e))} · ${esc(e.mode==='Online'?'Online':e.venue.split(',')[0])}</div>
${m.sessions&&r.st==='approved'?`<div class="note" style="margin-top:6px">Assignments ${bootDone} of ${e.sessions.length} · certificate at 5</div><div class="prog"><i style="width:${bootDone/e.sessions.length*100}%"></i></div>`:''}</div>
<div class="acts">${tab==='past'?((m.feedback&&isIn(r)?(S.fb[e.id]?`<span class="tag ok">You rated it ${S.fb[e.id].r} ★</span>`:`<button class="btn sm" data-act="rate" data-v="${e.id}">Rate this event</button>`):'')+(m.certificate&&isIn(r)?'<a class="btn sm" href="#profile">'+ic('award',16)+' Certificate</a>':'')):r.st==='approved'?`<button class="btn sm pri" data-act="ticket" data-v="${e.id}">Ticket</button>${m.teams||m.submissions?`<a class="btn sm" href="#workspace-${e.id}">Workspace</a>`:''}${m.sessions?`<button class="btn sm" data-act="bootmod" data-v="${e.id}">Assignments</button>`:''}<button class="btn sm" data-act="cancel" data-v="${e.id}">Cancel</button>`:`<button class="btn sm" data-act="cancel" data-v="${e.id}">Withdraw</button>`}</div></div>`}).join('')||`<div class="empty">${tab==='past'?'No past events yet.':'You have no upcoming events.'} <a href="#explore">Explore events</a></div>`}
</div></section>`}

const resultsOut=e=>!!e&&(!!e.results||(!!e.modules?.judging&&isPast(e)));

/* ---------- participant workspace (hackathons & competitions) ---------- */
const needs=m=>['Frontend','Backend','Design','Pitching','Data','AI/ML'].filter(s=>!m.some(id=>uById(id)?.sk.includes(s)));
function cpStatus(tid,e){e=e||EV(team(tid)?.e);const n=now();const done=S.cps[tid]||{};let open=false;return (e?.checkpoints||[]).map(c=>{const at=Date.parse(c.at);let st;if(done[c.id])st='done';else if(evPhase(e,n)==='before')st='soon';else if(n>at+30*60e3)st='missed';else if(!open){st='now';open=true}else st='soon';return{...c,st}})}
function vWorkspace(id){const e=EV(id);const m=e?.modules||{};const r=myReg(id);
  if(!e||!r||r.st!=='approved')return `<section class="band"><div class="wrap"><div class="empty">You need a confirmed place to open this workspace. <a href="#event-${esc(id)}">View event</a></div></div></section>`;
  const tabs=[['overview','Overview'],...(m.teams?[['team','Team']]:[]),...(m.submissions?[['project','Project']]:[]),...(e.type==='hackathon'?[['mentors','Mentors & AI']]:[])];
  const tab=tabs.find(t=>t[0]===S.ui.wtab)?S.ui.wtab:'overview';
  const body={overview:wOverview,team:wTeam,project:wProject,mentors:wMentors}[tab](e);
  return `<section class="band" style="padding-top:28px"><div class="wrap">
<a href="#my" class="small" style="text-decoration:none">← My events</a>
<div class="ev-head" style="margin-top:12px"><div class="cvs">${evCover(e)}</div><div style="flex:1"><div style="display:flex;gap:8px;flex-wrap:wrap">${typeTag(e)}${regTag(r)}</div><h1 style="font-size:clamp(26px,3vw,36px);margin-top:6px">${esc(e.title)}</h1><p class="muted small">${esc(fWhen(e))}</p></div><button class="btn sm" data-act="ticket" data-v="${e.id}">${ic('ticket',16)} Ticket</button></div>
<div class="tabsbar" role="tablist" style="margin-top:18px">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" data-act="wtab" data-v="${k}">${l}</button>`).join('')}</div>${body}</div></section>`}
function wOverview(e){const t=myTeam(e.id),p=t&&S.projects.find(x=>x.team===t.id),n=now(),hk=!!e.checkpoints?.length;const ph0=evPhase(e);const ph=ph0==='live'?'hacking':ph0;
  const cps=hk&&t?cpStatus(t.id,e):[];const cur=cps.find(c=>c.st==='now');const end=T(e).d;
  const checks=[['Place confirmed',true],['Joined a team',!!t],...(e.modules.submissions?[['Project started',!!p&&!!p.t],['Project submitted',p?.status==='submitted']]:[]),...(hk?[['Checkpoint 1',cps[0]?.st==='done'],['Checkpoint 2',cps[1]?.st==='done']]:[])];
  const pct=Math.round(checks.filter(c=>c[1]).length/checks.length*100);const C=2*Math.PI*36;const anns=S.ann[e.id]||[];
  return `<div class="dash">
<div class="card c4"><div class="card-h"><h2 class="h3">${ph==='before'?'Starts in':ph==='hacking'?'Submissions close in':'Status'}</h2></div><div class="score-big" ${ph==='before'?`data-cd="${Date.parse(e.start)}"`:ph==='hacking'?`data-cd="${end}"`:''}>${ph==='before'?dur(Date.parse(e.start)-n):ph==='hacking'?dur(end-n):ph==='judging'?'Judging':'Finished'}</div><p class="note">${esc(fWhen(e))}</p></div>
<div class="card c4"><div class="card-h"><h2 class="h3">${t?esc(t.n):'Your team'}</h2>${t?`<span class="tag">${t.m.length}/4</span>`:''}</div>${t?`<div class="av-stack" style="margin-bottom:10px">${t.m.map(id=>av(uById(id).n)).join('')}</div><div class="note">Needs: ${esc(needs(t.m).slice(0,3).join(', ')||'nothing')}</div>`:'<p class="muted small" style="margin-bottom:12px">No team yet. Auto-match finds teams missing your skills.</p>'}<button class="btn xs" style="margin-top:12px" data-act="wtab" data-v="team">${t?'Manage team':'Find a team'}</button></div>
<div class="card c4"><div class="card-h"><h2 class="h3">Readiness</h2></div><div style="display:flex;gap:14px;align-items:center"><svg class="ring" viewBox="0 0 84 84" role="img" aria-label="${pct}% ready"><circle cx="42" cy="42" r="36" stroke="var(--surf)"/><circle cx="42" cy="42" r="36" stroke="var(--blue)" stroke-linecap="round" stroke-dasharray="${(C*pct/100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 42 42)"/><text x="42" y="48" text-anchor="middle" font-family=""Instrument Sans",system-ui,sans-serif" font-weight="800" font-size="19" fill="currentColor">${pct}%</text></svg>
<ul class="list small" style="flex:1">${checks.map(([l,ok])=>`<li style="padding:4px 0;border:0"><span class="tick ${ok?'on':''}" style="width:20px;height:20px;font-size:11px">${ok?'✓':''}</span>${l}</li>`).join('')}</ul></div></div>
${hk?`<div class="card c8"><div class="card-h"><h2 class="h3">Checkpoints</h2>${cur?`<button class="btn pri sm" data-act="cp" data-v="${cur.id}">Submit ${esc(cur.n.toLowerCase())}</button>`:''}</div><div class="cps">${(t?cps:e.checkpoints.map(c=>({...c,st:'soon'}))).map(c=>`<div class="cp ${c.st==='done'?'done':c.st==='now'?'now':''}"><i></i><b>${esc(c.n)}</b><small>${esc(fd(Date.parse(c.at),{weekday:'short',hour:'2-digit',minute:'2-digit'}))}</small><small style="margin-top:4px">${{done:'<span class="tag ok">Submitted</span>',now:'<span class="tag wine">Open now</span>',missed:'<span class="tag warn">Missed: a mentor will check in</span>',soon:'<span class="tag grey">Upcoming</span>'}[c.st]}</small></div>`).join('')}</div>${!cur&&ph==='before'?'<p class="note" style="margin-top:12px">Checkpoints open once hacking starts.</p>':''}</div>`:''}
<div class="card ${hk?'c4':'c12'}"><div class="card-h"><h2 class="h3">Announcements</h2></div>${anns.slice(0,4).map(a=>`<div class="ann-item"><div class="small">${esc(a.t)}</div><small>${esc(a.aud)} · ${ago(a.at)}</small></div>`).join('')||'<p class="muted small">No announcements yet.</p>'}</div>${questsCard(e)}</div>`}
function wTeam(e){const u=me(),t=myTeam(e.id);const inTeam=new Set(S.teams.filter(x=>x.e===e.id).flatMap(x=>x.m));
  const free=regsOf(e.id,'approved').map(r=>uById(r.u)).filter(x=>x&&!inTeam.has(x.id)&&x.id!==u.id);const max=e.type==='competition'&&e.id==='ctf'?3:4;
  if(!t){const sug=S.teams.filter(x=>x.e===e.id&&x.m.length<max).map(x=>{const gap=needs(x.m);const fit=u.sk.filter(s=>gap.includes(s)).length;return{x,gap,score:Math.min(98,52+fit*18+(max-x.m.length)*6+(hash(x.id+u.id)%7))}}).sort((a,b)=>b.score-a.score).slice(0,3);
    return `<div class="grid g3" style="margin-bottom:22px"><div class="card"><h2 class="h3">Create a team</h2><p class="muted small" style="margin:8px 0 16px">Name it and share the invite code.</p><button class="btn pri sm" data-act="newteam" data-v="${e.id}">Create team</button></div>
<div class="card"><h2 class="h3">Join with a code</h2><form id="joinForm" data-e="${e.id}" style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><input id="joinCode" placeholder="JOIN-1234" aria-label="Invite code" style="flex:1 1 8em"><button class="btn sm" type="submit">Join</button></form></div>
<div class="card" style="background:var(--blue);color:#fff;border-color:var(--blue)"><h2 class="h3">Auto-match</h2><p class="small" style="color:#d8e6f4;margin-top:8px">Based on your skills: ${esc(u.sk.join(', '))}.</p></div></div>
<h2 class="h3" style="margin-bottom:12px">Suggested teams</h2><div class="grid g3">${sug.map(s=>`<div class="card"><div class="card-h"><h2 class="h3">${esc(s.x.n)}</h2><span class="tag ok">${s.score}% match</span></div><div class="av-stack" style="margin-bottom:10px">${s.x.m.map(id=>av(uById(id).n,'sm')).join('')}</div><p class="note">Looking for: ${esc(s.gap.slice(0,3).join(', '))}</p><button class="btn sm pri" style="margin-top:12px" data-act="jointeam" data-v="${s.x.id}">Join</button></div>`).join('')||'<div class="empty">No teams yet. Create the first one.</div>'}</div>`}
  return `<div class="card-h"><h2>${esc(t.n)}</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="copy" data-v="${esc(t.code)}">${ic('copy',16)} ${esc(t.code)}</button><button class="btn sm" data-act="leave" data-v="${t.id}">Leave team</button></div></div>
<div class="grid g2" style="margin-bottom:22px">${t.m.map(id=>{const x=uById(id);return `<div class="card person-card">${av(x.n,'lg')}<div style="flex:1"><b>${esc(x.n)}${x.id===u.id?' <span class="tag grey">You</span>':''}</b><div class="muted small">${esc(x.uni)} · ${esc(x.yr)}</div><div class="tags" style="margin-top:6px">${x.sk.map(s=>`<span class="tag">${esc(s)}</span>`).join('')}</div></div></div>`}).join('')}${t.m.length<max?`<div class="card tint flat" style="display:flex;flex-direction:column;justify-content:center;gap:6px"><b>${plural(max-t.m.length,'open spot')}</b><span class="note">Missing: ${esc(needs(t.m).join(', ')||'nothing')}</span></div>`:''}</div>
<div class="card"><div class="card-h"><h2 class="h3">Looking for a team</h2></div><ul class="list">${free.slice(0,8).map(x=>`<li>${av(x.n)}<div class="grow"><b>${esc(x.n)}</b><small>${esc(x.uni)} · ${esc(x.sk.join(', '))}${x.first?' · First event':''}</small></div><button class="btn xs" data-act="invite" ${t.m.length>=max?'disabled':''}>Invite</button></li>`).join('')||'<li class="muted">Everyone is in a team.</li>'}</ul></div>`}
function wProject(e){const t=myTeam(e.id);if(!t)return '<div class="empty">Join a team to start a project.</div>';
  let p=S.projects.find(x=>x.team===t.id);if(!p){p={id:'p'+Date.now(),e:e.id,team:t.id,t:'',g:'',tr:'open',bty:[],stack:[],status:'draft',repo:'',video:'',desc:'',votes:0,table:S.projects.length+1};S.projects.push(p);save()}
  const hk=!!e.tracks?.length;const bty=(e.bounties||[]).map(id=>D.bounties.find(x=>x.id===id)).filter(Boolean);const end=T(e).d;const locked=now()>=end;const tasks=S.tasks[t.id]||(S.tasks[t.id]=[]);
  return `<div class="dash"><div class="card c7"><div class="card-h"><h2 class="h3">${esc(p.t||'Untitled project')}</h2><span class="tag ${p.status==='submitted'?'ok':'warn'}">${p.status==='submitted'?'Submitted':'Draft'}</span></div><form id="projForm" novalidate><fieldset style="border:0;padding:0;margin:0" ${locked?'disabled':''}>
${locked?'<div class="ci-res bad" style="margin:0 0 16px">Submissions are locked.</div>':''}
<div class="grid g2"><div class="field"><label for="pT">Project name</label><input id="pT" value="${esc(p.t)}"></div>${hk?`<div class="field"><label for="pTr">Track</label><select id="pTr">${e.tracks.map(id=>D.tracks.find(x=>x.id===id)).map(x=>`<option value="${x.id}" ${p.tr===x.id?'selected':''}>${esc(x.n)}</option>`).join('')}</select></div>`:'<div></div>'}</div>
<div class="field"><label for="pG">One-line pitch</label><input id="pG" value="${esc(p.g)}" maxlength="140"></div>
${bty.length?`<div class="field"><label>Sponsor bounties</label><div class="chips">${bty.map(b=>`<button type="button" class="chip" aria-pressed="${p.bty.includes(b.id)}" data-act="bty" data-v="${b.id}">${esc(b.t)} · ${gbp(b.pool)}</button>`).join('')}</div></div>`:''}
<div class="grid g2"><div class="field"><label for="pR">${e.type==='hackathon'?'GitHub repository':'Link to deck or repo'}</label><input id="pR" value="${esc(p.repo)}"></div><div class="field"><label for="pV">Demo video</label><input id="pV" value="${esc(p.video)}"></div></div>
<div class="field"><label for="pS">Built with</label><input id="pS" value="${esc(p.stack.join(', '))}" placeholder="React, Node, Postgres"></div>
<div class="field"><label for="pD">Description</label><textarea id="pD">${esc(p.desc)}</textarea></div>
<div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn" data-act="psave">Save draft</button><button type="submit" class="btn pri">${p.status==='submitted'?'Update submission':'Submit project'}</button></div></fieldset></form></div>
<div class="c5 grid" style="align-content:start"><div class="card"><h2 class="h3">Deadline</h2><div class="score-big" data-cd="${end}">${dur(end-Math.max(now(),Date.parse(e.start)))}</div><p class="note">${esc(fd(end,{weekday:'long',hour:'2-digit',minute:'2-digit'}))}. Enforced by the server clock.</p></div>
${aiFeedbackCard(p,e)}<div class="card flat tint"><div class="note" style="margin-bottom:10px">Showcase preview</div><div class="card proj" style="pointer-events:none"><div class="cv">${projCover({...p,t:p.t||'Your project'})}</div><div class="bd"><p>${esc(p.g||'Your one-line pitch appears here.')}</p></div></div></div></div>
<div class="card c12"><div class="card-h"><h2 class="h3">Team task board</h2><form id="taskForm" data-t="${t.id}" style="display:flex;gap:8px;flex-wrap:wrap"><input id="taskIn" placeholder="Add a task" aria-label="New task" style="width:16em"><button class="btn sm" type="submit">Add</button></form></div>
<div class="kb">${['To do','Doing','Done'].map((c,ci)=>`<div class="kb-col"><h3 class="h4">${c}<span class="note">${tasks.filter(x=>x.s===ci).length}</span></h3>${tasks.map((x,i)=>x.s===ci?`<div class="kb-card"><span>${esc(x.t)}</span>${ci<2?`<button data-act="task" data-v="${i}" data-t="${t.id}">${ci===0?'Start':'Done'}</button>`:`<button data-act="taskdel" data-v="${i}" data-t="${t.id}" aria-label="Remove">✕</button>`}</div>`:'').join('')}</div>`).join('')}</div></div></div>`}
function readProj(e){const t=myTeam(e);const p=S.projects.find(x=>x.team===t?.id);if(!p)return null;p.t=$('#pT').value.trim();if($('#pTr'))p.tr=$('#pTr').value;p.g=$('#pG').value.trim();p.repo=$('#pR').value.trim();p.video=$('#pV').value.trim();p.stack=$('#pS').value.split(',').map(x=>x.trim()).filter(Boolean);p.desc=$('#pD').value.trim();return p}
function aiReply(q){q=q.toLowerCase();
  if(/idea|stuck|build|brainstorm/.test(q))return 'Start from a problem you have had at university. List three annoyances from the last week, pick the one with the clearest user, and cut it to one feature you can demo in 60 seconds.';
  if(/deploy|host|online|server/.test(q))return 'Push to GitHub, then import the repo into a free host like Vercel, Netlify or Render. Deploy something rough in the first two hours so the final deploy is boring.';
  if(/pitch|present|demo/.test(q))return 'Three minutes: 20 seconds on the problem (one real person), 90 seconds of live demo, 30 seconds on how it works, 20 seconds on what is next. Keep a recorded backup.';
  if(/judg|criteria|score|win/.test(q))return 'Judges score innovation (30%), technical execution (30%), impact (25%) and presentation (15%). Scores are normalised across judges, so a polished demo of one thing beats five half-built features.';
  if(/team/.test(q))return 'Use Auto-match on the Team tab. It suggests teams missing the skills you bring.';
  return 'I can help with ideas, tech choices, deployment, judging criteria and pitching. If you need a person, request a mentor on the right.'}
function wMentors(e){const t=myTeam(e.id);const mine=S.help.filter(h=>h.e===e.id&&t&&h.who===t.n);const waiting=S.help.filter(h=>h.e===e.id&&h.st==='Waiting');
  return `<div class="dash"><div class="card c7"><div class="card-h"><h2 class="h3">AI mentor</h2><span class="tag grey">Preview</span></div><div class="chat"><div class="chat-log" id="chatLog">${S.chat.map(c=>`<div class="msg ${c.me?'me':'bot'}">${esc(c.t)}</div>`).join('')}</div>
<div class="chips" style="margin:8px 0">${['Help me find an idea','How do I deploy fast?','How is judging scored?','Structure my pitch'].map(x=>`<button class="chip" data-act="ask" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
<form id="chatForm"><input id="chatIn" placeholder="Ask the AI mentor…" aria-label="Message the AI mentor" autocomplete="off"><button class="btn pri" type="submit" aria-label="Send">${ic('send',18)}</button></form></div><p class="note" style="margin-top:8px">Prototype: replies are scripted.</p></div>
<div class="c5 grid" style="align-content:start"><div class="card"><div class="card-h"><h2 class="h3">Request a mentor</h2><span class="note">${plural(waiting.length,'team')} waiting</span></div>${mine.map(h=>`<div class="ann-item"><b class="small">${esc(h.topic)}</b><div class="note">${h.mentor?esc(h.mentor)+' is on the way':'Position '+(waiting.indexOf(h)+1)+' in queue'}</div></div>`).join('')}
<form id="helpForm" data-e="${e.id}" style="margin-top:10px"><label for="helpIn">What do you need help with?</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="helpIn" placeholder="e.g. Our API calls fail on deploy" style="flex:1 1 12em"><button class="btn pri sm" type="submit">Request</button></div></form></div>
<div class="card"><h2 class="h3" style="margin-bottom:6px">Mentors on site</h2><ul class="list">${['Sofia Rossi','James Okoro','Elena Petrova','Ben Carter','Nadia Rahman'].map((n,i)=>`<li>${av(n)}<div class="grow"><b class="small">${esc(n)}</b><small>${esc(D.people[n])}</small></div><span class="tag ${i===2?'grey':'ok'}">${i===2?'Busy':'Free'}</span></li>`).join('')}</ul></div></div></div>`}

/* ================= STUDIO ================= */
const ME_J='Oliver Grant';
const judgeEvents=()=>S.events.filter(e=>e.modules?.judging&&(e.judges||[]).includes(ME_J)&&e.status==='published');
function sNav(v){
  if(S.auth==='judge')return [['Judging',[['judging','My judging','star']]],['Assigned events',judgeEvents().map(e=>[`judge-${e.id}`,e.title,'trophy',fd(Date.parse(e.start),{day:'numeric',month:'short'})])]];
  const up=scoped().filter(e=>!isPast(e)&&e.status==='published').sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)).slice(0,5);
  return [['Studio',[['studio','Overview','chart'],['sevents','All events','cal'],['create','Create event','plus'],...(S.scope==='all'?[['proposals',`Proposals${S.proposals.filter(p=>p.st==='new').length?` (${S.proposals.filter(p=>p.st==='new').length})`:''}`,'send']]:[])]],['Upcoming',up.map(e=>[`manage-${e.id}`,e.title,TY(e.type).ic,fd(Date.parse(e.start),{day:'numeric',month:'short'})])],['Settings',[['team','Team & permissions','users'],...(S.scope==='all'?[['integrations','Setup & costs (£0)','bolt']]:[])]]]}
function clockOptions(){const o=[['real','Real time']];published().filter(e=>!isPast(e)||S.clock.endsWith(':'+e.id)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)).forEach(e=>{o.push([`during:${e.id}`,`During: ${e.title}`]);if(e.deadline)o.push([`judging:${e.id}`,`Judging: ${e.title}`]);if(e.modules?.judging||e.modules?.certificate)o.push([`after:${e.id}`,`After: ${e.title}`])});return o}
function studioShell(v){const cur=location.hash.slice(1);
  const groups=sNav(v);const allIds=groups.flatMap(g=>g[1].map(x=>x[0]));
  $('#sideNav').innerHTML=groups.map(([h,items])=>items.length?`<h5>${h}</h5>`+items.map(([id,l,i,sub])=>{const pend=id.startsWith('manage-')?regsOf(id.slice(7),'pending').length:0;return `<a href="#${id}" ${cur===id||(id==='sevents'&&cur.startsWith('manage-')&&!allIds.includes(cur))?'aria-current="page"':''}>${ic(i)}<span>${esc(l)}${sub?`<span class="ev-mini">${esc(sub)}</span>`:''}</span>${pend?`<span class="cnt" aria-label="${pend} pending">${pend}</span>`:''}</a>`}).join(''):'').join('');
  const who=S.auth==='student'?studentWho():S.auth==='judge'?{n:ME_J,s:'Judge'}:S.scope==='all'?{n:'UWL Events Team',s:'Admin · all events'}:{n:S.scope==='School of Computing and Engineering'?'Dr Hannah Clarke':S.scope==='Careers & Enterprise'?'Priya Nair':'Tom Walsh',s:'Organiser · '+S.scope.replace('School of ','')};
  $('#studioMe').innerHTML=`${av(who.n,'sm')}<span>${esc(who.n)}<br><small class="note" style="font-weight:500">${esc(who.s)}</small></span>`;
  const dc=$('#demoClock');dc.innerHTML=clockOptions().map(([v,l])=>`<option value="${esc(v)}" ${S.clock===v?'selected':''}>${esc(l)}</option>`).join('');
  const ss=$('#scopeSel');if(ss){ss.parentElement.hidden=S.auth!=='organiser';ss.innerHTML=[['all','UWL Events (admin)'],...['School of Computing and Engineering','Careers & Enterprise','London College of Music'].map(x=>[x,x.replace('School of ','')])].map(([v,l])=>`<option value="${esc(v)}" ${S.scope===v?'selected':''}>${esc(l)}</option>`).join('')}}
const crumbs=(...a)=>{$('#crumb').innerHTML=a.map((x,i)=>i<a.length-1?`<a href="#${x[1]}">${esc(x[0])}</a><span>/</span>`:`<b>${esc(x[0])}</b>`).join('')};

const greet=()=>{const h=+fd(now(),{hour:'numeric',hour12:false});return h<5?'Hello':h<12?'Good morning':h<18?'Good afternoon':'Good evening'};
const avgRating=eid=>{const a=S.ratings[eid]||[];const mine=S.fb[eid];const all=mine?[...a,mine]:a;return all.length?{v:all.reduce((x,y)=>x+y.r,0)/all.length,n:all.length,list:all}:null};
const stars=v=>`<span class="stars" aria-label="${v.toFixed(1)} out of 5">${[1,2,3,4,5].map(i=>`<span style="color:${i<=Math.round(v)?'#c98a00':'var(--line)'}">★</span>`).join('')}</span>`;
function vStudio(){crumbs(['Overview']);const pub=scoped().filter(e=>e.status==='published'),up=pub.filter(e=>!isPast(e)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
  const regsUp=S.regs.filter(r=>up.some(e=>e.id===r.e));const pend=regsUp.filter(r=>r.st==='pending').length;const soon=up.filter(e=>Date.parse(e.start)-now()<30*DAY).length;
  const past=pub.filter(isPast);const pastRegs=S.regs.filter(r=>past.some(e=>e.id===r.e)&&r.st==='approved');const rate=pastRegs.length?Math.round(pastRegs.filter(isIn).length/pastRegs.length*100):null;
  const rs=past.map(e=>avgRating(e.id)).filter(Boolean);const ravg=rs.length?rs.reduce((a,b)=>a+b.v*b.n,0)/rs.reduce((a,b)=>a+b.n,0):null;
  const attn=[];up.forEach(e=>{const p=regsOf(e.id,'pending').length;if(p)attn.push(['warn',`${plural(p,'ticket request')} waiting`,e,'Review','regs']);const g=going(e.id);if(g/e.cap>=.9)attn.push(['wine',g>=e.cap?'Full: waitlist is open':`${Math.round(g/e.cap*100)}% full`,e,'Manage','overview']);if(e.modules?.judging){const subs=S.projects.filter(x=>x.e===e.id&&x.status==='submitted');const left=subs.filter(x=>Object.keys(S.scores[x.id]||{}).length<(e.judges||[]).length).length;if(subs.length&&left)attn.push(['grey',`Judging: ${left} of ${subs.length} not fully scored`,e,'Judging','judging'])}});
  scoped().filter(e=>e.status==='draft').forEach(e=>attn.push(e.review?['warn',S.scope==='all'?'Student event waiting for your approval':'Waiting for approval',e,'Review','details']:['warn','Draft: not published yet',e,'Finish','details']));
  const wk=[];for(let i=11;i>=0;i--){const a=now()-(i+1)*7*DAY,b=now()-i*7*DAY;wk.push(S.regs.filter(r=>r.at>=a&&r.at<b&&scoped().some(e=>e.id===r.e)).length)}const wmax=Math.max(1,...wk);
  const bt={};pub.forEach(e=>bt[e.type]=(bt[e.type]||0)+going(e.id));const btm=Math.max(1,...Object.values(bt));
  return pageH(greet(),S.scope==='all'?'Everything happening across UWL Events.':`Events hosted by ${esc(S.scope)}.`,`<a class="btn sm" href="#home">${ic('globe',16)} Participant site</a><a class="btn pri sm" href="#create">${ic('plus',16)} Create event</a>`)+
`<div class="grid g4" style="margin-bottom:16px">${[[up.length,'Upcoming events',`${soon} in the next 30 days`],[regsUp.filter(r=>r.st==='approved').length.toLocaleString('en-GB'),'Confirmed tickets','Free tickets, issued by UWL Events'],[pend,'Ticket requests to review','Approve or waitlist'],[ravg?ravg.toFixed(1)+' / 5':'–','Average rating',rate!=null?`${rate}% attendance at past events`:'No past events yet']].map(([v,l,d])=>`<div class="card kpi"><span>${l}</span><b>${v}</b><span class="note">${d}</span></div>`).join('')}</div>
<div class="dash"><div class="card c7"><div class="card-h"><h2 class="h3">Needs attention</h2><span class="note">${plural(attn.length,'item')}</span></div><ul class="list attn">${attn.slice(0,7).map(([c,t,e,b,tab])=>`<li><span class="ic" style="background:var(--${c==='warn'?'warnl':c==='wine'?'winel':'surf'});color:var(--${c==='warn'?'warn':c==='wine'?'winet':'mute'})">${ic(c==='grey'?'star':'bolt',16)}</span><div class="grow"><b class="small">${esc(e.title)}</b><small>${esc(t)}</small></div><button class="btn xs" data-act="goto" data-v="manage-${e.id}" data-tab="${tab}">${b}</button></li>`).join('')||'<li class="muted">All clear.</li>'}</ul></div>
<div class="card c5"><div class="card-h"><h2 class="h3">Registrations per week</h2><span class="note">Last 12 weeks</span></div><div class="wkbars" role="img" aria-label="Weekly registrations, most recent ${wk[11]}">${wk.map((v,i)=>`<div><span class="note" style="font-size:11px">${v||''}</span><i style="height:${v/wmax*140}px;background:${i===11?'var(--wine)':'var(--blue)'}"></i></div>`).join('')}</div><div class="note" style="display:flex;justify-content:space-between;margin-top:6px"><span>12 weeks ago</span><span>This week</span></div></div>
<div class="card c8"><div class="card-h"><h2 class="h3">Upcoming events</h2><a class="small" href="#sevents">All events</a></div><div class="scroll"><table><thead><tr><th>Event</th><th>Date</th><th>Tickets</th><th class="n">Requests</th></tr></thead><tbody>${up.slice(0,7).map(e=>{const g=going(e.id);return `<tr><td><a class="evrow" href="#manage-${e.id}" style="color:inherit;text-decoration:none"><span class="dot" style="background:${TY(e.type).c}"></span><b>${esc(e.title)}</b></a></td><td class="small nowrap">${esc(fd(Date.parse(e.start),{day:'numeric',month:'short'}))}</td><td><div class="bar" style="grid-template-columns:minmax(60px,1fr) 5.5em;gap:8px"><span class="tr"><i style="width:${Math.min(100,g/e.cap*100)}%"></i></span><span class="v small">${g}/${e.cap}</span></div></td><td class="n">${regsOf(e.id,'pending').length||'–'}</td></tr>`}).join('')||'<tr><td colspan="4" class="muted">No upcoming events.</td></tr>'}</tbody></table></div></div>
<div class="card c4"><div class="card-h"><h2 class="h3">Attendees by event type</h2></div><div class="bars">${Object.entries(bt).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar" style="grid-template-columns:minmax(6em,8em) minmax(0,1fr) 3em"><span>${esc(TY(k).n)}</span><span class="tr"><i style="width:${v/btm*100}%;background:${TY(k).c}"></i></span><span class="v">${v}</span></div>`).join('')}</div></div></div>
<p class="note" style="margin-top:14px">All figures are generated sample data.</p>`}

function vSEvents(){crumbs(['All events']);const f=S.ui.sf||'upcoming';const all=scoped();const list=all.filter(e=>f==='all'||(f==='draft'?e.status==='draft':f==='past'?isPast(e)&&e.status==='published':!isPast(e)&&e.status==='published')).sort((a,b)=>f==='past'?Date.parse(b.start)-Date.parse(a.start):Date.parse(a.start)-Date.parse(b.start));
  return pageH('Events',`${plural(all.length,'event')}${S.scope==='all'?' across UWL':' for '+esc(S.scope)}`,`<a class="btn pri sm" href="#create">${ic('plus',16)} Create event</a>`)+
`<div class="toolbar"><div class="seg" role="tablist">${[['upcoming','Upcoming'],['past','Past'],['draft','Drafts'],['all','All']].map(([k,l])=>`<button role="tab" aria-selected="${f===k}" data-act="sf" data-v="${k}">${l}</button>`).join('')}</div></div>
<div class="card" style="padding:6px 16px"><div class="scroll"><table class="stack"><thead><tr><th>Event</th><th>Type</th><th>Date</th><th>Status</th><th class="n">Tickets</th><th class="n">Checked in</th><th class="n">Rating</th><th class="n"><span class="sr">Actions</span></th></tr></thead><tbody>${list.map(e=>{const g=going(e.id),ins=regsOf(e.id,'approved').filter(isIn).length,ar=avgRating(e.id);return `<tr><td><div class="evrow"><span class="dot" style="background:${TY(e.type).c}"></span><span><b>${esc(e.title)}</b><br><span class="note">${esc(e.host)}</span></span></div></td><td class="small">${esc(TY(e.type).n)}</td><td class="small nowrap">${esc(fd(Date.parse(e.start),{day:'numeric',month:'short',year:'numeric'}))}</td><td>${e.status==='draft'?(e.review?'<span class="status draft">Awaiting approval</span>':'<span class="status draft">Draft</span>'):isPast(e)?'<span class="status past">Ended</span>':'<span class="status pub">Published</span>'}</td><td class="n">${g}/${e.cap}</td><td class="n">${isPast(e)||isLive(e)?ins:'–'}</td><td class="n">${ar&&isPast(e)?ar.v.toFixed(1)+' ★':'–'}</td><td class="n"><a class="btn xs pri" href="#manage-${e.id}">Manage</a></td></tr>`}).join('')||'<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">Nothing here.</td></tr>'}</tbody></table></div></div>`}
const MODS=[['approval','Approve ticket requests','Guests request a place and you confirm it here'],['teams','Teams','Participants create, join or auto-match into teams'],['submissions','Submissions','Teams submit projects to the public showcase'],['judging','Judging','Invite judges, set criteria and normalise scores'],['checkpoints','Checkpoints','Progress check-ins that flag teams falling behind'],['sessions','Multiple sessions','Weekly sessions with assignments and progress'],['certificate','Certificates','Issued automatically to people who attended'],['feedback','Feedback survey','Ask attendees to rate the event afterwards'],['live','Live screen','Countdown and announcements for projectors']];
const DEFMODS={hackathon:['approval','teams','submissions','judging','checkpoints','certificate','feedback','live'],workshop:['certificate','feedback'],bootcamp:['approval','sessions','certificate','feedback'],talk:['feedback','live'],careers:['feedback'],competition:['approval','teams','submissions','judging','feedback'],social:['feedback']};
function vCreate(){crumbs(['All events','sevents'],['Create event']);const W=S.ui.wiz||(S.ui.wiz={step:0,type:null,title:'',date:'2027-05-20',time:'14:00',endtime:'17:00',venue:'Ealing campus',mode:'In person',cap:50,price:0,host:S.scope!=='all'?S.scope:D.schools[0],summary:'',mods:{}});
  const steps=['Type','Details','Features','Review'];let body='';
  if(W.step===0)body=`<h2 class="h3" style="margin-bottom:14px">What kind of event?</h2><div class="wiz-types">${Object.entries(D.types).map(([k,t])=>`<button data-act="wtype" data-v="${k}" aria-pressed="${W.type===k}"><span class="ti" style="background:${t.c}">${ic(t.ic,20)}</span><b>${esc(t.n)}</b><span class="note">${esc(t.d)}</span></button>`).join('')}</div><p class="note" style="margin-top:14px">Each type switches on sensible features. You can change them in the next steps.</p>`;
  if(W.step===1)body=`<form id="wizForm" novalidate><div class="field"><label for="wT">Event name</label><input id="wT" value="${esc(W.title)}" placeholder="${W.type==='workshop'?'Intro to Python':'Spring Hackathon'}"></div>
<div class="field"><label for="wS">One-line summary</label><input id="wS" value="${esc(W.summary)}" maxlength="140"></div>
<div class="field"><span class="lbl">Banner and logo <span class="note">(optional)</span></span>${mediaFields('w',W)}</div>
<div class="grid g3"><div class="field"><label for="wD">Date</label><input id="wD" type="date" value="${esc(W.date)}"></div><div class="field"><label for="wSt">Starts</label><input id="wSt" type="time" value="${esc(W.time)}"></div><div class="field"><label for="wEt">Ends</label><input id="wEt" type="time" value="${esc(W.endtime)}"></div></div>
<div class="grid g3"><div class="field"><label for="wM">Format</label><select id="wM">${['In person','Online','Hybrid'].map(m=>`<option ${W.mode===m?'selected':''}>${m}</option>`).join('')}</select></div><div class="field"><label for="wV">Venue</label><input id="wV" value="${esc(W.venue)}"></div><div class="field"><label for="wC">Capacity</label><input id="wC" type="number" min="1" value="${W.cap}"></div></div>
<div class="grid g2"><div class="field"><label for="wH">Hosted by</label><select id="wH" ${S.scope!=='all'?'disabled':''}>${hostList().map(s=>`<option ${W.host===s?'selected':''}>${esc(s)}</option>`).join('')}</select></div><div class="field"><label for="wP">Ticket price (£, 0 for free)</label><input id="wP" type="number" min="0" step="1" value="${W.price}"><div class="hint">Leave at 0. Student events are free; paid tickets would need a payment provider, which costs money.</div></div></div>
<div style="display:flex;gap:10px"><button type="button" class="btn" data-act="wback">Back</button><button class="btn pri" type="submit">Continue</button></div></form>`;
  if(W.step===2)body=`<h2 class="h3" style="margin-bottom:6px">Features</h2><p class="note" style="margin-bottom:12px">Switched on for a ${esc(TY(W.type).n.toLowerCase())} by default. Free tickets, waitlist, QR check-in and email are built in.</p><div class="mods">${MODS.map(([k,l,d])=>`<label class="switch"><span><b class="small">${l}</b><span class="note" style="display:block">${d}</span></span><input type="checkbox" class="toggle" data-mod="${k}" ${W.mods[k]?'checked':''}></label>`).join('')}</div>
<div style="display:flex;gap:10px;margin-top:20px"><button class="btn" data-act="wback">Back</button><button class="btn pri" data-act="wnext">Continue</button></div>`;
  if(W.step===3){const fake={id:'preview',type:W.type,title:W.title||'Untitled event',banner:W.banner};body=`<div class="card flat" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="ev-head" style="margin:0"><div class="cvs">${evCover(fake)}</div></div><div style="flex:1"><b style="font:800 22px "Instrument Sans",system-ui,sans-serif">${esc(W.title||'Untitled event')}</b><div class="muted small">${esc(TY(W.type).n)} · ${esc(W.date)} ${esc(W.time)}–${esc(W.endtime)} · ${esc(W.mode)} · ${esc(W.venue)}</div><div class="tags" style="margin-top:8px">${MODS.filter(([k])=>W.mods[k]).map(([,l])=>`<span class="tag">${l}</span>`).join('')||'<span class="tag grey">Registration only</span>'}</div></div><div class="price">${W.price?gbp(W.price):'Free'}</div></div>
<div class="luma-note-card" style="margin-top:16px">${ic('ticket',16)}<span>Publishing opens free tickets straight away. Already selling on Luma? Import the guest list as a CSV file from the Registrations tab.</span></div><div style="display:flex;gap:10px;margin-top:20px;flex-wrap:wrap"><button class="btn" data-act="wback">Back</button><button class="btn" data-act="wpub" data-v="draft">Save as draft</button><button class="btn pri" data-act="wpub" data-v="published">${S.auth==='student'?'Submit for approval':'Publish event'}</button></div>`}
  return pageH('Create an event','Set it up in four steps. Publish when you\'re ready.')+`<div class="card" style="max-width:900px"><div class="steps" style="margin-top:0">${steps.map((s,i)=>`<div class="${i<W.step?'done':i===W.step?'on':''}">${s}</div>`).join('')}</div>${body}</div>`}

function vManage(id){const e=EV(id);if(!e||!scoped().includes(e))return '<div class="empty">Event not found, or not one your team manages.</div>';const m=e.modules||{};crumbs(['All events','sevents'],[e.title]);
  const tabs=[['overview','Overview'],['details','Details'],['regs',`Registrations${regsOf(id,'pending').length?` (${regsOf(id,'pending').length})`:''}`],['checkin','Check-in'],['comms','Announcements'],...(m.teams?[['teams',e.checkpoints?.length?'Team health':'Teams']]:[]),...(m.submissions?[['subs','Submissions']]:[]),...(m.judging?[['judging','Judging']]:[]),...(m.qa?[['qa','Live Q&A']]:[]),['settings','Settings']];
  const tab=tabs.find(t=>t[0]===S.ui.mtab[id])?S.ui.mtab[id]:'overview';
  const body={overview:mOverview,details:mDetails,regs:mRegs,checkin:mCheckin,comms:mComms,teams:mTeams,subs:mSubs,judging:mJudging,qa:mQa,settings:mSettings}[tab](e);
  return `<div class="ev-head"><div class="cvs">${evCover(e)}</div><div style="flex:1;min-width:220px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${typeTag(e)}${e.status==='draft'?(e.review?'<span class="status draft">Awaiting approval</span>':'<span class="status draft">Draft</span>'):isPast(e)?'<span class="status past">Ended</span>':isLive(e)?'<span class="status pub">Live now</span>':'<span class="status pub">Published</span>'}</div><h1 style="font-size:clamp(26px,3vw,36px);margin-top:6px">${esc(e.title)}</h1><p class="muted small">${esc(fWhen(e))} · ${esc(e.venue)}</p></div>
<div class="head-acts"><a class="btn sm" href="#event-${e.id}">${ic('globe',16)} Public page</a>${m.live?`<a class="btn sm" href="#live-${e.id}">${ic('tv',16)} Live screen</a>`:''}<button class="btn sm" data-act="export">Export CSV</button></div></div>
${reviewBanner(e)}<div class="luma-strip">${ic('ticket',16)}<span><b>Free tickets</b> · ${plural(regsOf(e.id,'approved').length,'ticket')} issued here${regsOf(e.id).some(r=>r.src==='luma')?` · ${regsOf(e.id).filter(r=>r.src==='luma').length} imported from Luma`:''}</span><span class="sp"></span><button class="btn xs" data-act="lumaimport" data-v="${e.id}">Import from Luma (CSV)</button></div>
<div class="tabsbar" role="tablist" style="margin-top:16px">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" data-act="mtab" data-v="${k}" data-e="${e.id}">${l}</button>`).join('')}</div>${body}`}
function mOverview(e){const all=regsOf(e.id);const ap=all.filter(r=>r.st==='approved');const ins=ap.filter(isIn).length;const pend=all.filter(r=>r.st==='pending').length;const wait=all.filter(r=>r.st==='waitlist').length;
  const byU={};ap.forEach(r=>{const u=uById(r.u);byU[u.uni]=(byU[u.uni]||0)+1});const uni=Object.entries(byU).sort((a,b)=>b[1]-a[1]).slice(0,6);const um=uni[0]?.[1]||1;
  const wk=[];const st=Date.parse(e.start);for(let i=9;i>=0;i--){const a=st-(i+1)*7*DAY,b=st-i*7*DAY;wk.push(all.filter(r=>r.at>=a&&r.at<b).length)}const wm=Math.max(1,...wk);
  const ar=avgRating(e.id);const past=isPast(e);
  const k4=e.modules?.teams?[S.teams.filter(t=>t.e===e.id).length,'Teams']:past?[ar?ar.v.toFixed(1)+' ★':'–','Average rating']:[Math.max(0,e.cap-ap.length),'Places left'];
  return `<div class="grid g4" style="margin-bottom:16px">${[[`${ap.length}<span class="muted" style="font-size:18px"> / ${e.cap}</span>`,'Confirmed tickets'],[pend+(wait?` <span class="muted" style="font-size:16px">+${wait} waitlist</span>`:''),'Requests to review'],[past||isLive(e)?`${ins}`:'–','Checked in'],k4].map(([v,l])=>`<div class="card kpi"><span>${l}</span><b>${v}</b></div>`).join('')}</div>
<div class="dash"><div class="card c7"><div class="card-h"><h2 class="h3">Registrations by week</h2><span class="note">10 weeks before the event</span></div><div class="wkbars" role="img" aria-label="Registrations by week">${wk.map(v=>`<div><span class="note" style="font-size:11px">${v||''}</span><i style="height:${v/wm*130}px;background:${TY(e.type).c}"></i></div>`).join('')}</div></div>
<div class="card c5"><div class="card-h"><h2 class="h3">Where attendees come from</h2></div><div class="bars">${uni.map(([l,v])=>`<div class="bar"><span>${esc(l.replace('University of ','U. of ').replace(' University',''))}</span><span class="tr"><i style="width:${v/um*100}%;${l===D.unis[0]?'':'background:var(--sky)'}"></i></span><span class="v">${v}</span></div>`).join('')||'<p class="muted small">No registrations yet.</p>'}</div></div>
<div class="card c6"><div class="card-h"><h2 class="h3">Ticket types</h2><span class="note">Issued by UWL Events</span></div><ul class="list">${[[e.price?'Standard ticket':'Free ticket',e.price?gbp(e.price):'Free',ap.filter(r=>r.t!=='supporter').length],...(e.supporter?[['Supporter ticket','£'+e.supporter,ap.filter(r=>r.t==='supporter').length]]:[])].map(([n,p,c])=>`<li><div class="grow"><b class="small">${n}</b><small>${p}</small></div><span class="v small">${c} sold</span></li>`).join('')}</ul><p class="note" style="margin-top:8px">Tickets are free and issued here, with a QR code that works in Apple and Google Wallet.</p></div>
<div class="card c6">${ar&&past?`<div class="card-h"><h2 class="h3">Feedback</h2><span class="note">${plural(ar.n,'response')}</span></div><div style="display:flex;gap:12px;align-items:center;margin-bottom:10px"><span class="score-big">${ar.v.toFixed(1)}</span>${stars(ar.v)}</div>${ar.list.filter(x=>x.c).slice(0,3).map(x=>`<div class="ann-item small">“${esc(x.c)}”</div>`).join('')}`:`<div class="card-h"><h2 class="h3">Share this event</h2></div><p class="note" style="margin-bottom:12px">uwl.ac.uk/events/${esc(e.id)}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="shareev" data-v="${e.id}">${ic('copy',16)} Copy link</button><button class="btn sm" data-act="qrposter" data-v="${e.id}">${ic('qr',16)} QR poster</button></div>${e.modules?.feedback?'<p class="note" style="margin-top:12px">A feedback survey is sent automatically the day after the event.</p>':''}`}</div></div>`}
const toLocal=iso=>iso?iso.slice(0,16):'';const fromLocal=v=>v?v+':00Z':'';
function edOf(e){if(!S.ui.ed||S.ui.ed.id!==e.id)S.ui.ed=JSON.parse(JSON.stringify(e));return S.ui.ed}
function readDetails(){const ed=S.ui.ed;if(!ed||!$('#dT'))return ed;ed.title=$('#dT').value.trim()||ed.title;ed.summary=$('#dS').value.trim();ed.about=$('#dA').value.trim();ed.start=fromLocal($('#dSt').value)||ed.start;ed.end=fromLocal($('#dEn').value)||ed.end;if($('#dDl'))ed.deadline=fromLocal($('#dDl').value)||ed.deadline;ed.venue=$('#dV').value.trim();ed.mode=$('#dM').value;ed.host=$('#dH').value;ed.cap=Math.max(1,+$('#dC').value||1);
  ed.agenda=$$('.ag-row').map(r=>[r.querySelector('.ag-t').value.trim(),r.querySelector('.ag-a').value.trim()]).filter(x=>x[0]||x[1]);ed.prizes=$$('.pz-row').map(r=>[r.querySelector('.pz-p').value.trim(),r.querySelector('.pz-a').value.trim()]).filter(x=>x[0]||x[1]);return ed}
function mDetails(e){const ed=edOf(e);const m=ed.modules||{};const people=Object.keys(D.people);const dirty=JSON.stringify(ed)!==JSON.stringify(e);
  return `<form id="detForm" novalidate><div class="dash"><div class="card c7"><h2 class="h3" style="margin-bottom:14px">Basics</h2>
<div class="field"><label for="dT">Event name</label><input id="dT" value="${esc(ed.title)}"></div>
<div class="field"><label for="dS">One-line summary</label><input id="dS" value="${esc(ed.summary)}" maxlength="140"></div>
<div class="field"><label for="dA">Description</label><textarea id="dA" style="min-height:130px">${esc(ed.about)}</textarea></div>
<div class="grid g2"><div class="field"><label for="dSt">Starts</label><input id="dSt" type="datetime-local" value="${toLocal(ed.start)}"></div><div class="field"><label for="dEn">Ends</label><input id="dEn" type="datetime-local" value="${toLocal(ed.end)}"></div></div>
${m.submissions?`<div class="field"><label for="dDl">Submission deadline</label><input id="dDl" type="datetime-local" value="${toLocal(ed.deadline||ed.end)}"></div>`:''}
<div class="grid g3"><div class="field"><label for="dM">Format</label><select id="dM">${['In person','Online','Hybrid'].map(x=>`<option ${ed.mode===x?'selected':''}>${x}</option>`).join('')}</select></div><div class="field"><label for="dV">Venue</label><input id="dV" value="${esc(ed.venue)}"></div><div class="field"><label for="dC">Capacity</label><input id="dC" type="number" min="1" value="${ed.cap}"></div></div>
<div class="field"><label for="dH">Hosted by</label><select id="dH" ${S.scope!=='all'?'disabled':''}>${hostList().map(x=>`<option ${ed.host===x?'selected':''}>${esc(x)}</option>`).join('')}</select></div></div>
<div class="c5 grid" style="align-content:start">
<div class="card"><h2 class="h3" style="margin-bottom:12px">Banner and logo</h2>${mediaFields('d',ed)}</div>
<div class="card"><div class="card-h"><h2 class="h3">Agenda</h2><button type="button" class="btn xs" data-act="agadd">${ic('plus',14)} Add</button></div>${(ed.agenda||[]).map((a,i)=>`<div class="ag-row rowedit"><input class="ag-t" value="${esc(a[0])}" aria-label="Time" placeholder="10:00"><input class="ag-a" value="${esc(a[1])}" aria-label="What happens" placeholder="Opening talk"><button type="button" class="icon-btn" data-act="agdel" data-v="${i}" aria-label="Remove agenda item">✕</button></div>`).join('')||'<p class="note">No agenda yet.</p>'}</div>
<div class="card"><h2 class="h3" style="margin-bottom:10px">Speakers${m.judging?' & judges':''}</h2><div class="chips">${people.map(p=>`<button type="button" class="chip" aria-pressed="${(ed.speakers||[]).includes(p)}" data-act="spk" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>${m.judging?`<h3 class="h4" style="margin:14px 0 8px">Judges</h3><div class="chips">${people.map(p=>`<button type="button" class="chip" aria-pressed="${(ed.judges||[]).includes(p)}" data-act="jdg" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>`:''}</div>
${m.teams||m.submissions?`<div class="card"><h2 class="h3" style="margin-bottom:10px">Tracks</h2><div class="chips">${D.tracks.map(t=>`<button type="button" class="chip" aria-pressed="${(ed.tracks||[]).includes(t.id)}" data-act="trk" data-v="${t.id}">${esc(t.n)}</button>`).join('')}</div></div>
<div class="card"><div class="card-h"><h2 class="h3">Prizes</h2><button type="button" class="btn xs" data-act="pzadd">${ic('plus',14)} Add</button></div>${(ed.prizes||[]).map((p,i)=>`<div class="pz-row rowedit"><input class="pz-p" value="${esc(p[0])}" aria-label="Prize name" placeholder="1st place"><input class="pz-a" value="${esc(p[1])}" aria-label="Prize" placeholder="£500"><button type="button" class="icon-btn" data-act="pzdel" data-v="${i}" aria-label="Remove prize">✕</button></div>`).join('')||'<p class="note">No prizes yet.</p>'}</div>`:''}
</div></div>
<div class="savebar"><span class="note">${dirty?'Unsaved changes':'All changes saved'} · guests get an email if the time or venue changes</span><button type="button" class="btn" data-act="detreset" ${dirty?'':'disabled'}>Discard</button><button type="submit" class="btn pri">Save changes</button></div></form>`}
function mTeams(e){const ts=S.teams.filter(t=>t.e===e.id);const hk=!!e.checkpoints?.length;
  const rows=ts.map(t=>{const cs=hk?cpStatus(t.id,e):[];const p=S.projects.find(x=>x.team===t.id);const flags=[];if(t.m.length===1)flags.push(['Solo','warn']);if(cs.some(c=>c.st==='missed'))flags.push(['Missed checkpoint','wine']);if(t.m.length&&!t.m.some(id=>uById(id).sk.includes('Design')))flags.push(['No designer','grey']);if(e.modules?.submissions&&['judging','done'].includes(evPhase(e))&&(!p||p.status!=='submitted'))flags.push(['No submission','wine']);return{t,cs,p,flags}}).sort((a,b)=>b.flags.length-a.flags.length);
  const risk=rows.filter(r=>r.flags.some(f=>f[1]!=='grey')).length;
  return `${hk?`<div class="card" style="margin-bottom:16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;${risk?'border-color:var(--wine)':''}"><span class="tick" style="width:36px;height:36px;border-color:var(--wine);color:var(--winet)">${ic('bolt',16)}</span><div style="flex:1"><b>${plural(risk,'team')} may need help</b><div class="note">Missed checkpoints, solo participants and missing submissions are flagged automatically.</div></div></div>`:''}
<div class="card" style="padding:6px 16px"><div class="scroll"><table><thead><tr><th>Team</th><th>Members</th>${hk?'<th>Checkpoints</th>':''}<th>Project</th><th>Flags</th><th class="n"></th></tr></thead><tbody>
${rows.map(r=>`<tr><td><b>${esc(r.t.n)}</b></td><td><span class="av-stack">${r.t.m.map(id=>av(uById(id).n,'sm')).join('')}</span></td>${hk?`<td class="nowrap">${r.cs.map(c=>`<span title="${esc(c.n)}" class="tick ${c.st==='done'?'on':''}" style="display:inline-grid;width:20px;height:20px;font-size:11px;margin-right:3px;${c.st==='missed'?'border-color:var(--wine)':''}">${c.st==='done'?'✓':''}</span>`).join('')}</td>`:''}<td class="small">${r.p?esc(r.p.t)+(r.p.status==='submitted'?' <span class="tag ok">Submitted</span>':' <span class="tag warn">Draft</span>'):'<span class="muted">None yet</span>'}</td><td><div class="tags">${r.flags.map(([f,c])=>`<span class="tag ${c}">${f}</span>`).join('')||'<span class="tag ok">On track</span>'}</div></td><td class="n">${r.flags.length?`<button class="btn xs" data-act="sendmentor" data-v="${e.id}|${esc(r.t.n)}">Send mentor</button>`:''}</td></tr>`).join('')||'<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">No teams yet.</td></tr>'}</tbody></table></div></div>`}
function mSubs(e){const ps=S.projects.filter(p=>p.e===e.id);return `<div class="card" style="padding:6px 16px"><div class="scroll"><table><thead><tr><th>Project</th><th>Team</th><th>Status</th><th class="n">Judges scored</th><th class="n">Votes</th></tr></thead><tbody>${ps.map(p=>`<tr style="cursor:pointer" data-act="proj" data-v="${p.id}"><td><b>${esc(p.t||'Untitled')}</b><br><span class="note">${esc(p.g)}</span></td><td class="small">${esc(team(p.team)?.n||'')}</td><td>${p.status==='submitted'?'<span class="tag ok">Submitted</span>':'<span class="tag warn">Draft</span>'}</td><td class="n">${Object.keys(S.scores[p.id]||{}).length}/${(e.judges||[]).length}</td><td class="n">${p.votes+(S.votes[p.id]?1:0)}</td></tr>`).join('')||'<tr><td colspan="5" class="muted" style="text-align:center;padding:24px">No submissions yet.</td></tr>'}</tbody></table></div></div>`}
const RUB=[['inn','Innovation',.3,'How new or surprising is the idea?'],['tech','Technical',.3,'How well is it built? Does it work?'],['imp','Impact',.25,'Would real people use it?'],['pres','Presentation',.15,'Was the demo clear and convincing?']];
const wt=r=>RUB.reduce((a,[k,,w])=>a+r[k]*w,0);
function board(eid,norm){const ps=S.projects.filter(p=>p.e===eid&&p.status==='submitted');const js=new Set();ps.forEach(p=>Object.keys(S.scores[p.id]||{}).forEach(j=>js.add(j)));const st={};
  js.forEach(j=>{const v=ps.map(p=>S.scores[p.id]?.[j]).filter(Boolean).map(wt);if(!v.length)return;const m=v.reduce((a,b)=>a+b,0)/v.length;const sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length)||1;st[j]={m,sd}});
  return ps.map(p=>{const en=Object.entries(S.scores[p.id]||{});if(!en.length)return{p,n:0,v:null};const v=norm?en.reduce((a,[j,r])=>a+(wt(r)-st[j].m)/st[j].sd,0)/en.length:en.reduce((a,[,r])=>a+wt(r),0)/en.length;return{p,n:en.length,v}}).sort((a,b)=>(b.v??-99)-(a.v??-99))}
function mSettings(e){const m=e.modules||{};const ap=regsOf(e.id);const cs=ap.length?Math.round(ap.filter(r=>r.cs).length/ap.length*100):0;
  return `<div class="dash"><div class="card c7"><h2 class="h3" style="margin-bottom:8px">Features</h2><div>${MODS.map(([k,l,d])=>`<label class="switch"><span><b class="small">${l}</b><span class="note" style="display:block">${d}</span></span><input type="checkbox" class="toggle" data-emod="${k}" data-e="${e.id}" ${(k==='approval'?(m.approval||e.approval):m[k])?'checked':''}></label>`).join('')}</div></div>
<div class="c5 grid" style="align-content:start"><div class="card"><h2 class="h3" style="margin-bottom:12px">Publishing</h2><div class="field"><label for="eStatus">Status</label><select id="eStatus" data-e="${e.id}"><option value="published" ${e.status==='published'?'selected':''} ${S.auth==='student'&&e.status!=='published'?'disabled':''}>Published: visible to everyone</option><option value="draft" ${e.status==='draft'?'selected':''}>Draft: organisers only</option></select></div><p class="note">Published events appear on Explore and in followers' calendar feeds.</p></div>
<div class="card"><h2 class="h3" style="margin-bottom:8px">Data & privacy</h2><ul class="list small"><li><span class="grow">Agreed to partner sharing</span><b>${cs}%</b></li><li><span class="grow">Lawful basis</span><b>Consent at registration</b></li></ul>
<div class="field" style="margin-top:12px"><label for="eRet">Delete registration data</label><select id="eRet" data-e="${e.id}">${['12 months after the event','24 months after the event','36 months after the event'].map(x=>`<option ${(e.retention||'24 months after the event')===x?'selected':''}>${x}</option>`).join('')}</select><div class="hint">Suggested default. Confirm with the university's data protection officer.</div></div>
<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn xs" data-act="dsar">Export a person's data</button><button class="btn xs" data-act="dsar">Delete a person's data</button></div></div></div></div>`}

const ROLES=[['Admin','Every event, settings, integrations and team'],['Organiser','Create and run events for their school or society'],['Check-in volunteer','Check guests in on the day of one event'],['Judge','Score submissions for events they are invited to']];
function vTeam(){crumbs(['Settings','team'],['Team & permissions']);const admin=S.scope==='all';const list=S.members.filter(x=>admin||x.scope===S.scope||x.scope.includes('Hackathon')||x.role==='Admin');
  return pageH('Team & permissions',admin?'Who can do what in UWL Events Studio.':`Your team at ${esc(S.scope)}.`,admin?`<button class="btn pri sm" data-act="invitemember">${ic('plus',16)} Invite someone</button>`:'')+
`<div class="dash"><div class="card c8" style="padding:6px 16px"><div class="scroll"><table class="stack"><thead><tr><th>Person</th><th>Role</th><th>Can manage</th></tr></thead><tbody>${list.map((x,i)=>`<tr><td><div style="display:flex;gap:10px;align-items:center">${av(x.n,'sm')}<b>${esc(x.n)}</b></div></td><td>${admin&&x.role!=='Admin'?`<select aria-label="Role for ${esc(x.n)}" data-role="${S.members.indexOf(x)}" style="width:auto;min-height:38px;padding:4px 8px">${ROLES.slice(1).map(([r])=>`<option ${x.role===r?'selected':''}>${r}</option>`).join('')}</select>`:esc(x.role)}</td><td class="small">${esc(x.scope)}</td></tr>`).join('')}</tbody></table></div></div>
<div class="card c4"><h2 class="h3" style="margin-bottom:8px">Roles</h2>${ROLES.map(([r,d])=>`<div class="ann-item"><b class="small">${r}</b><div class="note">${d}</div></div>`).join('')}<p class="note" style="margin-top:10px">Demo tip: switch "Viewing as" in the top bar to see Studio as a school organiser.</p></div></div>`}

/* ---------- judge ---------- */
function vJudging(){crumbs(['My judging']);const evs=judgeEvents();
  return pageH(`Welcome, ${ME_J.split(' ')[0]}`,'Events you have been invited to judge.')+`<div class="grid g2 judge-home">${evs.map(e=>{const ps=S.projects.filter(p=>p.e===e.id&&p.status==='submitted');const d=ps.filter(p=>S.scores[p.id]?.[ME_J]).length;return `<div class="card"><div class="ev-head" style="margin:0"><div class="cvs" style="width:56px;height:56px">${evCover(e)}</div><div><b style="font:800 19px "Instrument Sans",system-ui,sans-serif">${esc(e.title)}</b><div class="note">${esc(fWhen(e))}</div></div></div><div><div class="note" style="margin-bottom:6px">${d} of ${ps.length} scored</div><div class="bar" style="grid-template-columns:minmax(0,1fr)"><span class="tr" style="height:10px"><i style="width:${ps.length?d/ps.length*100:0}%"></i></span></div></div><a class="btn pri sm" style="align-self:flex-start" href="#judge-${e.id}">${d<ps.length?'Continue judging':'Review scores'}</a></div>`}).join('')||'<div class="empty">No events assigned yet.</div>'}</div>
<div class="card tint flat" style="margin-top:16px"><b>How judging works</b><p class="muted small" style="margin-top:6px">Score each submission against four weighted criteria. Your scores stay private: organisers combine them with other judges' scores and normalise them before results are published.</p></div>`}
/* ---------- live screen ---------- */
function vLive(id){const e=EV(id)||S.events[0];const n=now();const t=T(e);const ph=evPhase(e,n);const hk=e.type==='hackathon';
  const lbl={before:hk?'Hacking starts in':'Starts in',live:e.deadline?(hk?'Hacking ends in':'Submissions close in'):'Ends in',judging:'Judging in progress · results in',done:'Thanks for coming'}[ph];const target=ph==='before'?t.s:ph==='live'?(e.deadline?t.d:t.e):ph==='judging'?t.e:0;
  const anns=S.ann[e.id]||[];const ap=regsOf(e.id,'approved');
  return `<h1 class="sr">Live screen: ${esc(e.title)}</h1><div class="live-top"><a class="brand inv" href="#manage-${e.id}"><span class="logo-slot"><img src="assets/uwl-mark-reversed.svg" alt="University of West London"></span><span class="brand-txt"><b>${esc(e.title)}</b><small>University of West London</small></span></a><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span style="display:flex;gap:8px;align-items:center;font-weight:600"><span class="live-dot"></span>Live</span><select id="liveClock" aria-label="Demo time" style="width:auto;background:#ffffff14;color:#fff;border-color:#ffffff33">${[['real','Real time'],[`during:${e.id}`,'During the event'],...(e.deadline?[[`judging:${e.id}`,'Judging']]:[]),[`after:${e.id}`,'After the event']].map(([v,l])=>`<option value="${v}" ${S.clock===v?'selected':''} style="color:#000">${l}</option>`).join('')}</select><a class="btn glass sm" href="#manage-${e.id}">Exit</a></div></div>
<div class="live-main"><div><div style="font-size:clamp(18px,2vw,24px);color:#a9c3dd;margin-bottom:10px">${lbl}</div><div class="live-cd" id="liveCd" data-cd="${target||''}">${target?dur(target-n):'See you next time'}</div>
<div class="grid g2" style="margin-top:32px">${(e.agenda||[]).slice(0,2).map((a,i)=>`<div class="live-panel"><div style="color:#a9c3dd;font-size:14px">${i?'Next':'On the agenda'} · ${esc(a[0])}</div><div class="live-ann" style="font-size:clamp(18px,2vw,26px)">${esc(a[1])}</div></div>`).join('')}</div></div>
<div><div class="live-panel" style="border-color:#73A8C866"><div style="display:flex;gap:8px;align-items:center;color:#73A8C8;font-weight:600;font-size:14px">${ic('bolt',16)} Latest announcement</div><div class="live-ann">${esc(anns[0]?.t||'Welcome!')}</div>${anns[0]?`<div style="color:#a9c3dd;font-size:14px;margin-top:8px">${ago(anns[0].at)}</div>`:''}</div>
${liveQa(e)}<div class="live-stats">${[[ap.filter(isIn).length,'checked in'],[ap.length,'registered'],[e.modules?.submissions?S.projects.filter(p=>p.e===e.id&&p.status==='submitted').length:e.cap,e.modules?.submissions?'projects':'capacity']].map(([v,l])=>`<div class="live-panel" style="padding:18px"><b>${v}</b><span>${l}</span></div>`).join('')}</div></div></div>
<div class="live-foot"><span>Partners</span>${D.partners.map(s=>`<span style="color:#fff">${esc(s.n)}</span>`).join('')}<span style="margin-left:auto">Wi-Fi: UWL-Guest · #UWLEvents</span></div>`}

/* ---------- shells & router ---------- */
function pubShell(k){const p=S.auth==='participant';
  const links=[['home','Home'],['explore','Explore'],['showcase','Showcase'],...(p?[['my','My events'],['profile','Profile']]:[])];
  $('#pubLinks').innerHTML=links.map(([h,l])=>`<a href="#${h}" ${k===h||(k==='event'&&h==='explore')||(k==='workspace'&&h==='my')?'aria-current="page"':''}>${l}</a>`).join('');
  const unseen=p?myAnns().filter(a=>a.at>S.seen).length:0;
  $('#pubCta').innerHTML=p?`<button class="icon-btn" data-act="bell" aria-label="Notifications">${ic('bell',20)}${unseen?'<i class="bell-dot"></i>':''}</button><button class="avatar-btn" data-act="usermenu">${av(me().n,'sm')}<span>${esc(me().n.split(' ')[0])}</span></button>`
    :S.auth?`<a class="btn pri sm" href="#${S.auth==='judge'?'judging':'studio'}">Back to Studio</a>`
    :`<a class="btn ghost-ink sm org-link" href="#signin" data-act="studiosignin"><span class="hide-s">For organisers</span><span class="show-s">Organisers</span></a><a class="btn pri sm" href="#signin">Sign in</a>`}
const myAnns=()=>S.regs.filter(r=>r.u===S.meId&&r.st==='approved').flatMap(r=>(S.ann[r.e]||[]).map(a=>({...a,e:r.e}))).filter(a=>a.at<=now()).sort((a,b)=>b.at-a.at);
const PUBR={home:vHome,explore:vExplore,signin:vSignin,my:vMy,profile:vProfile,showcase:vShowcase},PUBID={event:vEvent,workspace:vWorkspace};
const STR={studio:vStudio,sevents:vSEvents,create:vCreate,judging:vJudging,team:vTeam,integrations:vIntegrations},STID={manage:vManage,judge:vJudge};
const NEEDP=['my','profile','workspace'];
const parse=()=>{const h=location.hash.slice(1)||'home';const i=h.indexOf('-');return i>0?{h,k:h.slice(0,i),id:h.slice(i+1)}:{h,k:h,id:null}};
let lastH=null;
function render(keep){const {h,k,id}=parse();const y=window.scrollY;
  const isStudio=!!(STR[k]&&!id)||!!(STID[k]&&id),isPub=!!(PUBR[k]&&!id)||!!(PUBID[k]&&id),isLiveR=k==='live';
  if(!isStudio&&!isPub&&!isLiveR){location.hash='home';return}
  if(isPub&&NEEDP.includes(k)&&S.auth!=='participant'){S.ui.after=h;location.hash='signin';return}
  if(isStudio&&!['organiser','judge','student'].includes(S.auth)){S.ui.studioNext=h;location.hash='signin';return}
  if(isStudio&&S.auth==='judge'&&!['judging','judge'].includes(k)){location.hash='judging';return}
  if(isLiveR&&!isOrg()){location.hash='signin';return}
  $('#pub').hidden=!isPub;$('#studio').hidden=!isStudio;$('#liveWrap').hidden=!isLiveR;
  if(isPub){pubShell(k);$('#main').innerHTML=id?PUBID[k](id):PUBR[k]()}
  else if(isStudio){studioShell(k);$('#smain').innerHTML=id?STID[k](id):STR[k]();studioShell(k);$('#side').classList.remove('on')}
  else $('#liveWrap').innerHTML=vLive(id);
  if(h!==lastH&&!keep)window.scrollTo(0,0);else window.scrollTo(0,y);lastH=h;
  const cl=$('#chatLog');if(cl)cl.scrollTop=cl.scrollHeight;tick()}
window.addEventListener('hashchange',()=>render());
function tick(){const n=now();$$('[data-cd]').forEach(el=>{const t=+el.dataset.cd;if(t)el.textContent=dur(t-n)})}
setInterval(tick,1000);

/* ---------- actions ---------- */
const rerender=()=>{save();render(true)};
const go=h=>{if(location.hash.slice(1)===h)render();else location.hash=h};
function checkIn(eid,code){const r=S.regs.find(x=>x.e===eid&&x.c===code.trim().toUpperCase());S.ui.ci=S.ui.ci||{};S.ui.recent=S.ui.recent||{};
  if(!r)S.ui.ci[eid]={ok:false,m:'No ticket for this event with code '+code};else if(r.st!=='approved')S.ui.ci[eid]={ok:false,m:uById(r.u).n+' does not have a confirmed place'};else if(isIn(r))S.ui.ci[eid]={ok:false,m:uById(r.u).n+' is already checked in'};
  else{r.in=true;S.ui.recent[eid]=[r.u,...(S.ui.recent[eid]||[])];S.ui.ci[eid]={ok:true,m:`✓ ${uById(r.u).n} checked in · ${uById(r.u).uni}`}}rerender()}
function sendChat(t){t=t.trim();if(!t)return;S.chat.push({me:1,t});rerender();const log=$('#chatLog');if(log){log.insertAdjacentHTML('beforeend','<div class="msg bot"><span class="typing"><i></i><i></i><i></i></span></div>');log.scrollTop=log.scrollHeight}
  setTimeout(()=>{S.chat.push({me:0,t:aiReply(t)});save();if(parse().k==='workspace')render(true)},750)}
function promoteWaitlist(eid){const e=EV(eid);if(going(eid)>=e.cap)return null;const w=regsOf(eid,'waitlist').sort((a,b)=>a.at-b.at)[0];if(!w)return null;w.st='approved';return w}
const ACT={
 close:()=>closeModal(),
 gotype:el=>{S.ui.ftype=el.dataset.v;S.ui.fwhen='upcoming';save();go('explore')},
 ftype:el=>{S.ui.ftype=el.dataset.v;if(parse().k==='explore')rerender();else{save();go('explore')}},
 fclear:()=>{Object.assign(S.ui,{ftype:'all',fwhen:'upcoming',fmode:'all',fprice:'all',q:''});rerender()},
 studiosignin:()=>{S.ui.studioNext='studio';save();go('signin')},
 login:el=>{const v=el.dataset.v;S.auth=v;S.scope=v==='student'?'Computing Society':'all';clockAt=Date.now();save();if(v==='participant'){const a=S.ui.after;S.ui.after=null;go(a||'my');toast('Signed in as '+me().n)}else{const n=S.ui.studioNext;S.ui.studioNext=null;go(v==='judge'?'judging':(n&&!n.startsWith('judg')?n:'studio'));toast(v==='judge'?'Signed in as judge':'Signed in to Studio')}},
 signout:()=>{S.auth=null;save();go('home');toast('Signed out')},
 usermenu:()=>openModal(`<div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${av(me().n,'lg')}<div><b id="mTitle" style="font:800 20px "Instrument Sans",system-ui,sans-serif">${esc(me().n)}</b><div class="note">${esc(me().course)} · ${esc(me().uni)}</div></div></div><div class="grid" style="gap:8px"><a class="btn block" href="#my" data-act="close">${ic('ticket',18)} My events</a><a class="btn block" href="#profile" data-act="close">${ic('user',18)} Profile & certificates</a><button class="btn block" data-act="signout">Sign out</button></div><p class="note" style="margin-top:14px">Organiser or judge? <a href="#signin" data-act="studiosignin">Open Studio</a></p>`),
 bell:()=>{const d=$('#drawer');const a=myAnns();d.innerHTML=`<div class="card-h"><h3>Notifications</h3><button class="icon-btn" data-act="closedrawer" aria-label="Close">✕</button></div>${a.map(x=>`<div class="ann-item"><div class="note" style="color:var(--link);font-weight:600">${esc(EV(x.e).title)}</div><div class="small">${esc(x.t)}</div><small>${ago(x.at)}</small></div>`).join('')||'<p class="muted">No notifications yet.</p>'}`;d.classList.add('on');S.seen=now();save();pubShell(parse().k)},
 closedrawer:()=>$('#drawer').classList.remove('on'),
 register:el=>{const e=EV(el.dataset.v);if(S.auth!=='participant'){S.ui.after='event-'+e.id;save();go('signin');return}
  openModal(`<h2 id="mTitle">${e.approval||e.modules?.approval?'Request a ticket for':'Get tickets for'} ${esc(e.title)}</h2><p class="muted" style="margin:6px 0 14px">${esc(fWhen(e))} · ${esc(e.mode==='Online'?'Online':e.venue.split(',')[0])}</p>${lumaCheckout(e)}`)},
 regconfirm:el=>{const eid=el.dataset.v;if(!$('#rgC').checked){toast('Please agree to the code of conduct');return}const t=document.querySelector('[name=rt]:checked')?.value||'standard';doRegister(eid,t,$('#rgP')?.checked)},
 ticket:el=>ticketModal(el.dataset.v),
 cancel:el=>{const e=EV(el.dataset.v);openModal(`<h2 id="mTitle">Cancel your place?</h2><p class="muted" style="margin:10px 0 18px">This cancels your ticket. If there's a waitlist, your place goes to the next person automatically.</p><div style="display:flex;gap:10px"><button class="btn wine" data-act="docancel" data-v="${e.id}">Cancel my place</button><button class="btn" data-act="close">Keep it</button></div>`)},
 docancel:el=>{const eid=el.dataset.v;S.regs=S.regs.filter(r=>!(r.e===eid&&r.u===S.meId));const t=myTeam(eid);if(t)t.m=t.m.filter(x=>x!==S.meId);const w=promoteWaitlist(eid);closeModal();rerender();toast(w?'Cancelled. Your place went to the next person on the waitlist':'Place cancelled')},
 bootmod:el=>{const e=EV(el.dataset.v);const done=S.boot[e.id]||[];openModal(`<h2 id="mTitle">Assignments</h2><p class="muted" style="margin:6px 0 14px">Complete five of six to earn your certificate.</p>${e.sessions.map((s,i)=>`<label class="switch"><span><b class="small">Week ${i+1}: ${esc(s)}</b><span class="note" style="display:block">Due ${esc(fd(Date.parse(e.start)+(i*7+6)*DAY,{weekday:'short',day:'numeric',month:'short'}))}</span></span><input type="checkbox" class="toggle" data-boot="${e.id}" data-i="${i}" ${done.includes(i)?'checked':''}></label>`).join('')}<button class="btn pri" style="margin-top:14px" data-act="close">Done</button>`)},
 wallet:()=>toast('Prototype: the ticket would be added to your wallet'),
 ical:()=>toast('Prototype: adds the event to your calendar'),
 cert:()=>toast('Prototype: downloads a verified PDF certificate'),
 shareprof:async()=>{try{await navigator.clipboard.writeText('uwl.ac.uk/events/u/amara-okafor');toast('Profile link copied')}catch(e){toast('uwl.ac.uk/events/u/amara-okafor')}},
 editprof:()=>toast('Prototype: edit your course, skills and links'),
 shareev:async el=>{const u='uwl.ac.uk/events/'+el.dataset.v;try{await navigator.clipboard.writeText(u);toast('Link copied')}catch(e){toast(u)}},
 qrposter:()=>toast('Prototype: downloads a printable QR poster'),
 partner:()=>openModal(`<h2 id="mTitle">Partner with UWL Events</h2><p class="muted" style="margin:10px 0 18px">Sponsor a hackathon, set a challenge, mentor students, judge, or meet future hires at careers events.</p><div class="grid g3">${[['Event partner','Sponsor one event, set a bounty, send mentors'],['Programme partner','A season of workshops, a bootcamp and a hackathon'],['Talent partner','Consented access to student profiles and CVs']].map(([a,b])=>`<div class="card flat tint"><b>${a}</b><p class="note" style="margin-top:6px">${b}</p></div>`).join('')}</div><p class="note" style="margin-top:14px">Sample packages. Partnerships are agreed with the university.</p><button class="btn pri" style="margin-top:14px" data-act="close">Close</button>`,true),
 proj:el=>projModal(el.dataset.v),
 vote:el=>{const id=el.dataset.v;S.votes[id]=!S.votes[id];save();projModal(id);toast(S.votes[id]?'Vote counted':'Vote removed')},
 share:async el=>{const p=S.projects.find(x=>x.id===el.dataset.v);const e=EV(p.e);try{await navigator.clipboard.writeText(`I built ${p.t} at ${e.title}, University of West London. #UWLEvents`);toast('Post text copied. Paste it into LinkedIn')}catch(x){toast('Prototype: a LinkedIn share card would open here')}},
 copy:async el=>{try{await navigator.clipboard.writeText(el.dataset.v);toast('Invite code copied')}catch(e){toast('Code: '+el.dataset.v)}},
 mytab:el=>{S.ui.myTab=el.dataset.v;rerender()},
 gevent:el=>{S.ui.gEvent=el.dataset.v;rerender()},
 wtab:el=>{S.ui.wtab=el.dataset.v;rerender()},
 cp:el=>{const c=(EV(parse().id)?.checkpoints||[]).find(x=>x.id===el.dataset.v);openModal(`<h2 id="mTitle">Checkpoint: ${esc(c.n)}</h2><p class="muted" style="margin:8px 0 18px">${esc(c.d)}. Mentors read every update.</p><form id="cpForm" data-cp="${c.id}"><div class="field"><label for="cpT">Your update</label><textarea id="cpT"></textarea></div><div style="display:flex;gap:10px"><button class="btn pri" type="submit">Submit checkpoint</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`)},
 newteam:el=>openModal(`<h2 id="mTitle">Create a team</h2><form id="ntForm" data-e="${el.dataset.v}" style="margin-top:16px"><div class="field"><label for="ntN">Team name</label><input id="ntN" maxlength="40"></div><div style="display:flex;gap:10px"><button class="btn pri" type="submit">Create</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`),
 jointeam:el=>{const t=team(el.dataset.v);if(t.m.length>=4){toast('That team is full');return}t.m.push(S.meId);rerender();toast('You joined '+t.n)},
 leave:el=>{const t=team(el.dataset.v);t.m=t.m.filter(x=>x!==S.meId);rerender();toast('You left '+t.n)},
 invite:el=>{el.textContent='Invited';el.disabled=true;toast('Invite sent')},
 bty:el=>{const eid=parse().id;const p=readProj(eid);if(!p)return;const id=el.dataset.v;p.bty=p.bty.includes(id)?p.bty.filter(x=>x!==id):[...p.bty,id];rerender()},
 psave:()=>{readProj(parse().id);rerender();toast('Draft saved')},
 task:el=>{const t=S.tasks[el.dataset.t][+el.dataset.v];t.s=Math.min(2,t.s+1);rerender()},
 taskdel:el=>{S.tasks[el.dataset.t].splice(+el.dataset.v,1);rerender()},
 ask:el=>sendChat(el.dataset.v),
 /* studio */
 goto:el=>{const v=el.dataset.v;if(el.dataset.tab){S.ui.mtab[v.slice(7)]=el.dataset.tab}save();go(v)},
 sf:el=>{S.ui.sf=el.dataset.v;rerender()},
 mtab:el=>{S.ui.mtab[el.dataset.e]=el.dataset.v;rerender()},
 afilter:el=>{S.ui.appFilter=el.dataset.v;rerender()},
 approve:el=>{const [eid,uid]=el.dataset.v.split('|');const r=S.regs.find(x=>x.e===eid&&x.u===uid);r.st='approved';rerender();toast('Confirmed. '+uById(uid).n.split(' ')[0]+' gets their ticket by email')},
 waitlist:el=>{const [eid,uid]=el.dataset.v.split('|');const r=S.regs.find(x=>x.e===eid&&x.u===uid);r.st='waitlist';rerender();toast(uById(uid).n+' moved to the waitlist')},
 release:el=>{const p=regsOf(el.dataset.v,'pending').slice(0,10);p.forEach(r=>r.st='approved');rerender();toast(p.length?`${p.length} places confirmed and tickets emailed`:'No requests waiting')},
 scan:el=>{const eid=el.dataset.v;const c=regsOf(eid,'approved').filter(r=>!isIn(r));if(!c.length){S.ui.ci=S.ui.ci||{};S.ui.ci[eid]={ok:false,m:'Everyone with a ticket is checked in.'};rerender();return}checkIn(eid,c[Math.floor(Math.random()*c.length)].c)},
 sendmentor:el=>{const [eid,n]=el.dataset.v.split('|');S.help.unshift({id:'h'+Date.now(),e:eid,who:n,topic:'Organiser check-in',mentor:'Sofia Rossi',st:'In progress'});rerender();toast('A mentor is on the way to '+n)},
 export:()=>toast('Prototype: downloads attendees as a CSV'),
 invitejudge:()=>toast('Prototype: sends a secure judging invite by email'),
 publishres:el=>{const e=EV(el.dataset.v);e.results=true;rerender();toast('Results published to the showcase')},
 wtype:el=>{const W=S.ui.wiz;W.type=el.dataset.v;W.mods={};(DEFMODS[W.type]||[]).forEach(k=>W.mods[k]=true);W.step=1;rerender()},
 wback:()=>{readWiz();S.ui.wiz.step=Math.max(0,S.ui.wiz.step-1);rerender()},
 wnext:()=>{S.ui.wiz.step++;rerender()},
 wpub:el=>{const W=S.ui.wiz;readWiz();const id='ev'+Date.now().toString(36);const st=`${W.date}T${W.time}:00Z`,en=`${W.date}T${W.endtime}:00Z`;
  S.events.push({id,title:W.title||'Untitled event',type:W.type,host:W.host,start:st,end:en,venue:W.venue,mode:W.mode,price:+W.price||0,cap:+W.cap||50,approval:!!W.mods.approval,status:S.auth==='student'?'draft':el.dataset.v,review:S.auth==='student'&&el.dataset.v==='published',banner:W.banner,logo:W.logo,summary:W.summary||'Details to follow.',about:W.summary||'More details coming soon.',modules:{...W.mods},agenda:[],speakers:[],judges:W.mods.judging?[ME_J]:[],sessions:W.mods.sessions?['Session 1','Session 2','Session 3','Session 4','Session 5','Session 6']:undefined});
  S.ui.wiz=null;S.ui.mtab[id]='details';save();go('manage-'+id);toast(S.auth==='student'&&el.dataset.v==='published'?'Sent to the UWL Events team for approval. We\'ll email you when it\'s live':el.dataset.v==='published'?'Published. Free tickets are open. Add the agenda and speakers next':'Draft saved')},
 jsel:el=>{S.ui.judgeSel[el.dataset.e]=el.dataset.v;S.ui.jcur=null;rerender()},
 jsave:el=>{const eid=el.dataset.v;const c=S.ui.jcur;(S.scores[c.id]=S.scores[c.id]||{})[ME_J]={inn:c.inn,tech:c.tech,imp:c.imp,pres:c.pres};S.notes[c.id]=$('#jNote').value;const nx=S.projects.find(x=>x.e===eid&&x.status==='submitted'&&!S.scores[x.id]?.[ME_J]);if(nx){S.ui.judgeSel[eid]=nx.id;S.ui.jcur=null}rerender();toast(nx?'Saved. Next: '+nx.t:'All projects scored')},
 coi:()=>toast('Conflict declared. This submission moves to another judge'),
 rate:el=>{const e=EV(el.dataset.v);openModal(`<h2 id="mTitle">How was ${esc(e.title)}?</h2><form id="rateForm" data-e="${e.id}" style="margin-top:14px"><fieldset class="rate" style="border:0;padding:0;margin:0 0 14px"><legend class="sr">Rating out of 5</legend>${[1,2,3,4,5].map(i=>`<input type="radio" name="rr" id="rr${i}" value="${i}" ${i===5?'checked':''}><label for="rr${i}" aria-label="${i} star${i>1?'s':''}">★</label>`).join('')}</fieldset><div class="field"><label for="rc">Anything we should know? (optional)</label><textarea id="rc" style="min-height:80px"></textarea></div><div style="display:flex;gap:10px"><button class="btn pri" type="submit">Send feedback</button><button class="btn" type="button" data-act="close">Not now</button></div></form>`)},
 dsar:()=>toast('Prototype: finds a person by email and exports or deletes their data'),
 invitemember:()=>openModal(`<h2 id="mTitle">Invite someone to Studio</h2><form id="memForm" style="margin-top:14px"><div class="field"><label for="mN">Name</label><input id="mN"></div><div class="grid g2"><div class="field"><label for="mR">Role</label><select id="mR">${ROLES.slice(1).map(([r])=>`<option>${r}</option>`).join('')}</select></div><div class="field"><label for="mS">Can manage</label><select id="mS">${[...D.schools,...S.events.filter(e=>!isPast(e)).map(e=>e.title)].map(x=>`<option>${esc(x)}</option>`).join('')}</select></div></div><div style="display:flex;gap:10px"><button class="btn pri" type="submit">Send invite</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`),
 agadd:()=>{const ed=readDetails();(ed.agenda=ed.agenda||[]).push(['','']);rerender()},
 agdel:el=>{const ed=readDetails();ed.agenda.splice(+el.dataset.v,1);rerender()},
 pzadd:()=>{const ed=readDetails();(ed.prizes=ed.prizes||[]).push(['','']);rerender()},
 pzdel:el=>{const ed=readDetails();ed.prizes.splice(+el.dataset.v,1);rerender()},
 spk:el=>{const ed=readDetails();const v=el.dataset.v;ed.speakers=(ed.speakers||[]).includes(v)?ed.speakers.filter(x=>x!==v):[...(ed.speakers||[]),v];rerender()},
 jdg:el=>{const ed=readDetails();const v=el.dataset.v;ed.judges=(ed.judges||[]).includes(v)?ed.judges.filter(x=>x!==v):[...(ed.judges||[]),v];rerender()},
 trk:el=>{const ed=readDetails();const v=el.dataset.v;ed.tracks=(ed.tracks||[]).includes(v)?ed.tracks.filter(x=>x!==v):[...(ed.tracks||[]),v];rerender()},
 detreset:()=>{S.ui.ed=null;rerender();toast('Changes discarded')},
 reset:()=>{S=mkSeed();save();render();toast('Demo data reset')}
};
function readWiz(){const W=S.ui.wiz;if(!W||W.step!==1||!$('#wT'))return;W.title=$('#wT').value.trim();W.summary=$('#wS').value.trim();W.date=$('#wD').value;W.time=$('#wSt').value;W.endtime=$('#wEt').value;W.mode=$('#wM').value;W.venue=$('#wV').value;W.cap=$('#wC').value;W.host=$('#wH').value;W.price=$('#wP').value}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const f=ACT[el.dataset.act];if(!f)return;e.preventDefault();
  if(el.tagName==='A'&&el.dataset.act==='close'){closeModal();go(el.getAttribute('href').slice(1));return}
  f(el,e)});
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();$('#drawer').classList.remove('on');$('#side').classList.remove('on')}});
document.addEventListener('submit',e=>{const f=e.target;e.preventDefault();
  if(f.id==='projForm'){const eid=parse().id;const p=readProj(eid);if(!p.t||!p.g){toast('Add a project name and one-line pitch');return}const first=p.status!=='submitted';p.status='submitted';rerender();toast(first?'Submitted! Your project is in the showcase':'Submission updated')}
  else if(f.id==='taskForm'){const v=$('#taskIn').value.trim();if(v){(S.tasks[f.dataset.t]=S.tasks[f.dataset.t]||[]).push({t:v,s:0});rerender()}}
  else if(f.id==='cpForm'){if(!$('#cpT').value.trim()){toast('Write a short update first');return}const t=myTeam(parse().id);(S.cps[t.id]=S.cps[t.id]||{})[f.dataset.cp]=true;closeModal();rerender();toast('Checkpoint submitted')}
  else if(f.id==='ntForm'){const n=$('#ntN').value.trim();if(!n)return;const t={id:'t'+Date.now(),e:f.dataset.e,n,code:'JOIN-'+(1000+Math.floor(Math.random()*9000)),m:[S.meId]};S.teams.push(t);closeModal();rerender();toast('Team created. Share code '+t.code)}
  else if(f.id==='joinForm'){const c=$('#joinCode').value.trim().toUpperCase();const t=S.teams.find(x=>x.e===f.dataset.e&&x.code===c);if(!t){toast('No team with that code');return}if(t.m.length>=4){toast('That team is full');return}t.m.push(S.meId);rerender();toast('You joined '+t.n)}
  else if(f.id==='chatForm')sendChat($('#chatIn').value);
  else if(f.id==='helpForm'){const v=$('#helpIn').value.trim();const t=myTeam(f.dataset.e);if(!v)return;if(!t){toast('Join a team first');return}S.help.push({id:'h'+Date.now(),e:f.dataset.e,who:t.n,topic:v,mentor:null,st:'Waiting'});rerender();toast('Request sent. A mentor will come to you')}
  else if(f.id==='ciForm')checkIn(f.dataset.e,$('#ciCode').value);
  else if(f.id==='annForm'){const t=$('#annT').value.trim();if(!t)return;(S.ann[f.dataset.e]=S.ann[f.dataset.e]||[]).unshift({t,at:now(),aud:$('#annA').value});rerender();toast('Announcement sent')}
  else if(f.id==='detForm'){const ed=readDetails();if(Date.parse(ed.end)<=Date.parse(ed.start)){toast('The end time must be after the start');return}const i=S.events.findIndex(x=>x.id===ed.id);S.events[i]=JSON.parse(JSON.stringify(ed));S.ui.ed=null;rerender();toast('Saved. Guests are emailed if the time or venue changed')}
  else if(f.id==='rateForm'){const r=+document.querySelector('[name=rr]:checked').value;S.fb[f.dataset.e]={r,c:$('#rc').value.trim()};closeModal();rerender();toast('Thanks for your feedback')}
  else if(f.id==='memForm'){const n=$('#mN').value.trim();if(!n){toast('Add a name');return}S.members.push({n,role:$('#mR').value,scope:$('#mS').value});closeModal();rerender();toast('Invite sent to '+n)}
  else if(f.id==='wizForm'){readWiz();if(!S.ui.wiz.title){toast('Give your event a name');return}S.ui.wiz.step=2;rerender()}
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.matches('.rng input')){const k=t.dataset.k;S.ui.jcur[k]=+t.value;$('#jo-'+k).textContent=t.value;$('#jTot').textContent=wt(S.ui.jcur).toFixed(1)}
  else if(t.id==='fq'){S.ui.q=t.value;const pos=t.selectionStart;$('#main').innerHTML=vExplore();const n=$('#fq');n.focus();n.setSelectionRange(pos,pos)}
  else if(t.id==='aq'){S.ui.aq=t.value;const pos=t.selectionStart;$('#smain').innerHTML=vManage(parse().id);const n=$('#aq');n.focus();n.setSelectionRange(pos,pos)}
});
document.addEventListener('change',e=>{const t=e.target;
  if(['fwhen','fmode','fprice'].includes(t.id)){S.ui[t.id]=t.value;rerender()}
  else if(t.id==='normT'){S.ui.norm=t.checked;rerender()}
  else if(t.id==='demoClock'||t.id==='liveClock'){S.clock=t.value;clockAt=Date.now();rerender();toast('Demo time: '+t.options[t.selectedIndex].text)}
  else if(t.dataset.mod){S.ui.wiz.mods[t.dataset.mod]=t.checked;save()}
  else if(t.dataset.emod){const ev=EV(t.dataset.e);ev.modules=ev.modules||{};ev.modules[t.dataset.emod]=t.checked;if(t.dataset.emod==='approval')ev.approval=t.checked;rerender();toast('Saved')}
  else if(t.id==='eStatus'){EV(t.dataset.e).status=t.value;rerender();toast(t.value==='published'?'Event published':'Moved to drafts')}
  else if(t.id==='scopeSel'){S.scope=t.value;save();go('studio');toast(t.value==='all'?'Viewing as admin':'Viewing as organiser for '+t.value)}
  else if(t.dataset.role){S.members[+t.dataset.role].role=t.value;save();toast('Role updated')}
  else if(t.id==='eRet'){EV(t.dataset.e).retention=t.value;save();toast('Retention setting saved')}
  else if(t.id==='eCap'){EV(t.dataset.e).cap=Math.max(1,+t.value||1);rerender();toast('Capacity saved')}
  else if(t.dataset.boot){const id=t.dataset.boot,i=+t.dataset.i;const d=S.boot[id]=S.boot[id]||[];if(t.checked&&!d.includes(i))d.push(i);if(!t.checked)S.boot[id]=d.filter(x=>x!==i);save();if(parse().k==='my')$('#main').innerHTML=vMy();if((S.boot[id]||[]).length===5&&t.checked)toast('Certificate earned! See your profile')}
  else if(t.id==='tShare'){S.share=t.checked;save();toast(t.checked?'Profile shared with partners':'Profile hidden from partners')}
  else if(t.id==='tCv'){S.cv=t.checked;rerender();toast(t.checked?'CV added':'CV removed')}
});
/* ================= v5: public side ================= */
const QV_CREDITS=25;
const follows=h=>S.auth==='participant'&&S.follow.includes(h);
function followBtn(h,big){const on=follows(h);return `<button class="btn ${big?'sm':'xs'} ${on||!big?'':'pri'}" data-act="follow" data-v="${esc(h)}" aria-pressed="${on}">${on?ic('check',15)+' Following':ic('plus',15)+' Follow'} <span class="sr">${esc(h)}</span></button>`}
const hosts=()=>[...new Set(S.events.filter(e=>e.status==='published').map(e=>e.host))];

/* ---- recap pages, generated when an event ends ---- */
function recapHtml(e){const ap=regsOf(e.id,'approved');const att=ap.filter(isIn);const unis=new Set(att.map(r=>uById(r.u).uni)).size;const rt=avgRating(e.id);
  const ps=S.projects.filter(p=>p.e===e.id&&p.status==='submitted');const wins=resultsOut(e)?ps.filter(p=>p.win):[];
  const quotes=(rt?.list||[]).filter(x=>x.c).slice(0,3);const first=att.filter(r=>uById(r.u).first).length;
  return `<div class="card recap" style="margin-bottom:22px"><div class="card-h"><div><span class="kicker-s">${ic('spark',15)} Event recap</span><h2 class="h3" style="margin-top:4px">How ${esc(e.title)} went</h2></div><button class="btn xs" data-act="sharerecap" data-v="${e.id}">${ic('copy',14)} Share recap</button></div>
<div class="grid g4" style="margin-bottom:14px">${[[att.length||ap.length,'people came'],[unis||1,unis===1?'university':'universities'],[rt?rt.v.toFixed(1)+' ★':'–','average rating'],[ps.length||first,ps.length?'projects built':'first-timers']].map(([v,l])=>`<div class="kpi flat"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
${wins.length?`<h3 class="h4" style="margin:6px 0 8px">Winners</h3><div class="grid g3" style="margin-bottom:12px">${wins.slice(0,3).map(projCard).join('')}</div>`:''}
${quotes.length?`<div class="quotes">${quotes.map(q=>`<blockquote>“${esc(q.c)}”<span>${stars(q.r)}</span></blockquote>`).join('')}</div>`:''}
<p class="note" style="margin-top:10px">Written automatically from check-ins, results and feedback when the event ends. Organisers can edit it before it goes out.</p></div>`}

/* ---- live Q&A and polls ---- */
function qaHtml(e,r){const list=(S.qa[e.id]||[]).filter(q=>!q.hid).sort((a,b)=>(a.ans-b.ans)||(b.v+(S.ui.qv?.[b.id]?1:0))-(a.v+(S.ui.qv?.[a.id]?1:0)));const can=S.auth==='participant'&&r&&r.st==='approved';const poll=S.polls[e.id];const myP=S.pollVotes[e.id];
  const tot=poll?poll.opts.reduce((a,o)=>a+o[1],0):0;
  return `<div class="card qa" style="margin-bottom:22px"><div class="card-h"><div><h2 class="h3">${isLive(e)?'<span class="live-dot"></span> ':''}Live Q&amp;A</h2><p class="note">Ask anything. Upvote the questions you want answered${isLive(e)?' — the top ones appear on the big screen':''}.</p></div><span class="tag grey">${plural(list.length,'question')}</span></div>
${poll&&poll.live?`<div class="poll"><b class="small">${ic('chart',15)} Poll: ${esc(poll.q)}</b>${poll.opts.map(([l,c],i)=>{const pc=tot?Math.round(c/tot*100):0;return myP!=null||!can?`<div class="pbar ${myP===i?'mine':''}"><i style="width:${pc}%"></i><span>${esc(l)}</span><b>${pc}%</b></div>`:`<button class="pbtn" data-act="pvote" data-v="${e.id}|${i}">${esc(l)}</button>`}).join('')}<span class="note">${plural(tot,'vote')}${!can&&myP==null?' · get a ticket to vote':''}</span></div>`:''}
${can?`<form id="qaForm" data-e="${e.id}" class="qa-ask"><label class="sr" for="qaIn">Your question</label><input id="qaIn" maxlength="200" placeholder="Ask the speakers a question"><label class="check" style="margin:0;font-size:13px;white-space:nowrap"><input type="checkbox" id="qaAnon"> Anonymous</label><button class="btn pri sm" type="submit">Ask</button></form>`:`<p class="note" style="margin-bottom:10px">${S.auth==='participant'?'Get a ticket to ask and upvote questions.':'<a href="#signin">Sign in</a> and get a ticket to ask questions.'}</p>`}
<ul class="qlist">${list.slice(0,6).map(q=>{const up=!!S.ui.qv?.[q.id];return `<li class="${q.ans?'done':''}"><button class="qup" data-act="qup" data-v="${e.id}|${q.id}" aria-pressed="${up}" ${can&&!q.ans?'':'disabled'} aria-label="Upvote (${q.v+(up?1:0)} votes)">▲<b>${q.v+(up?1:0)}</b></button><div><div class="small">${esc(q.q)}</div><small class="note">${esc(q.by)}${q.ans?' · <span class="ok">Answered</span>':''}</small></div></li>`}).join('')||'<li class="muted small">No questions yet. Be the first.</li>'}</ul></div>`}

/* ---- networking: people to meet + employer chats ---- */
function netHtml(e,r){const u=me();const can=S.auth==='participant'&&r&&r.st==='approved';
  if(e.type==='careers'){const mine=S.meet.filter(m=>m.e===e.id);
    return `<div class="card" style="margin-bottom:22px"><div class="card-h"><div><h2 class="h3">Book a 10-minute chat with an employer</h2><p class="note">Skip the queue. Pick an employer and a time, and they see your profile before you arrive.</p></div>${mine.length?`<span class="tag ok">${plural(mine.length,'chat')} booked</span>`:''}</div>
<div class="emps">${D.employers.map(m=>{const b=mine.find(x=>x.emp===m.n);return `<div class="emp"><span class="sp-logo" style="background:${m.c}">${esc(ini(m.n))}</span><div class="grow"><b class="small">${esc(m.n)}</b><small class="note">Stand ${m.booth} · ${esc(m.roles.join(' · '))}</small></div>${b?`<span class="tag ok">${esc(b.slot)}</span>`:can?`<button class="btn xs" data-act="book" data-v="${e.id}|${esc(m.n)}">Book</button>`:''}</div>`}).join('')}</div>
${can?'':`<p class="note" style="margin-top:10px">${S.auth==='participant'?'Get a free ticket to book chats.':'Sign in and get a free ticket to book chats.'}</p>`}</div>`}
  const pool=S.users.filter(x=>x.id!==u.id&&x.net&&S.regs.some(g=>g.e===e.id&&g.u===x.id&&g.st==='approved'));
  const score=x=>x.sk.filter(s=>!u.sk.includes(s)).length*2+(x.uni!==u.uni?1:0)+(hash(x.id+e.id)%3);
  const top=pool.sort((a,b)=>score(b)-score(a)).slice(0,4);
  return `<div class="card" style="margin-bottom:22px"><div class="card-h"><div><h2 class="h3">People to meet</h2><p class="note">${plural(pool.length,'attendee')} opted in to networking. Picked for skills that complement yours.</p></div>
${can?`<label class="check" style="margin:0;font-size:14px"><input type="checkbox" id="netOpt" ${S.netOptIn?'checked':''}> Show me in the directory</label>`:''}</div>
${can?`<div class="grid g2">${top.map(x=>{const c=S.conn.includes(x.id);return `<div class="person">${av(x.n)}<div class="grow"><b class="small">${esc(x.n)}</b><small class="note" style="display:block">${esc(x.course||'')} · ${esc(x.uni)}</small><div class="tags" style="margin-top:4px">${x.sk.slice(0,3).map(s=>`<span class="tag ${u.sk.includes(s)?'grey':''}">${esc(s)}</span>`).join('')}</div></div><button class="btn xs ${c?'':'pri'}" data-act="connect" data-v="${x.id}">${c?'Connected':'Connect'}</button></div>`}).join('')}</div>`:`<p class="note">${S.auth==='participant'?'Get a ticket to see who is coming.':'Sign in and get a ticket to see who is coming.'} Only people who opt in are shown.</p>`}</div>`}

/* ---- points, quests, season ---- */
function questDone(q,eid){const t=myTeam(eid),p=t&&S.projects.find(x=>x.team===t.id),r=myReg(eid);
  if(q.booths)return S.booths.length>=q.booths;
  return {checkin:!!r&&isIn(r),team:!!t,cp1:!!t&&!!S.cps[t.id]?.cp1,qa:(S.qa[eid]||[]).some(x=>x.mine),submit:p?.status==='submitted',vote:Object.keys(S.qvMine).some(k=>S.qvMine[k]>0),rate:!!S.fb[eid]}[q.auto]||false}
function myPts(){const u=me();const att=S.regs.filter(r=>r.u===u.id&&isIn(r)&&isPast(EV(r.e)));
  const ev=att.length*25,cert=att.filter(r=>EV(r.e).modules?.certificate).length*15,qs=myReg('hack27')?D.quests.filter(q=>questDone(q,'hack27')).reduce((a,q)=>a+q.p,0):0,qa=(Object.values(S.qa).flat().filter(x=>x.mine).length)*5,net=S.conn.length*5;
  return {total:ev+cert+qs+qa+net,parts:[['Events attended',ev],['Certificates',cert],['Hackathon quests',qs],['Questions asked',qa],['Connections made',net]]}}
function season(){const me0=me();const list=S.users.filter(u=>u.id!==me0.id&&u.pts).map(u=>({u,p:u.pts}));list.push({u:me0,p:myPts().total,me:true});return list.sort((a,b)=>b.p-a.p)}
function questsCard(e){if(!e.modules?.quests)return '';const done=D.quests.filter(q=>questDone(q,e.id));const pts=done.reduce((a,q)=>a+q.p,0),max=D.quests.reduce((a,q)=>a+q.p,0);
  return `<div class="card c12"><div class="card-h"><div><h2 class="h3">Quests</h2><p class="note">Small challenges that earn season points. Scan partner booth QR codes to tick off visits.</p></div><span class="tag">${pts} / ${max} points</span></div>
<div class="quests">${D.quests.map(q=>{const ok=questDone(q,e.id);return `<div class="quest ${ok?'on':''}"><span class="tick ${ok?'on':''}">${ok?'✓':''}</span><span class="grow small">${esc(q.n)}${q.booths?` <span class="note">(${Math.min(S.booths.length,q.booths)}/${q.booths})</span>`:''}</span><b class="small">+${q.p}</b>${q.booths&&!ok?`<button class="btn xs" data-act="booth">Scan booth</button>`:''}</div>`}).join('')}</div></div>`}

/* ---- skills passport ---- */
function passportData(){const u=me();const att=S.regs.filter(r=>r.u===u.id&&isIn(r)&&isPast(EV(r.e))).map(r=>EV(r.e));const sk={};
  att.forEach(e=>(e.skills||[]).forEach(s=>{(sk[s]=sk[s]||[]).push(e)}));
  const certs=att.filter(e=>e.modules?.certificate);const bootE=EV('web-boot');if((S.boot['web-boot']||[]).length>=5&&!certs.includes(bootE)){certs.push(bootE);(bootE.skills||[]).forEach(s=>{(sk[s]=sk[s]||[]).push(bootE)})}
  return {att,sk,certs}}
function passportHtml(){const u=me();const {sk,certs,att}=passportData();const ent=Object.entries(sk).sort((a,b)=>b[1].length-a[1].length);
  return `<div class="dash"><div class="card c8"><div class="card-h"><div><h2 class="h3">Skills passport</h2><p class="note">Skills are added automatically when you attend. Each one links to the events that prove it.</p></div><button class="btn xs" data-act="passlink">${ic('copy',14)} Copy public link</button></div>
${ent.length?`<div class="skills">${ent.map(([s,es])=>`<div class="skill"><b>${esc(s)}</b><span class="lvl" aria-label="Level ${Math.min(3,es.length)} of 3">${[1,2,3].map(i=>`<i class="${i<=es.length?'on':''}"></i>`).join('')}</span><small class="note">${es.map(e=>esc(e.title)).join(' · ')}</small></div>`).join('')}</div>`:'<div class="empty">Attend an event to start your passport.</div>'}
<label class="switch" style="margin-top:14px"><span><b class="small">Public passport</b><span class="note" style="display:block">Anyone with the link can check your skills and certificates, e.g. an employer reading your CV.</span></span><input type="checkbox" class="toggle" id="tPass" ${S.passPublic?'checked':''}></label></div>
<div class="c4 grid" style="align-content:start"><div class="card"><h2 class="h3" style="margin-bottom:8px">Verifiable certificates</h2><p class="note" style="margin-bottom:12px">Issued as Open Badges 3.0, the open standard for digital credentials. Anyone can check one is genuine, without contacting UWL.</p>
${certs.map(e=>`<div class="cert" style="margin-bottom:8px"><span class="seal">${ic('award',20)}</span><div style="flex:1;min-width:0"><b class="small">${esc(e.title)}</b><div class="note">${esc(fd(Date.parse(e.end),{month:'short',year:'numeric'}))}</div></div></div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:-2px 0 12px 46px"><button class="btn xs" data-act="linkedin" data-v="${e.id}">Add to LinkedIn</button><button class="btn xs" data-act="badgejson" data-v="${e.id}">Badge file</button><button class="btn xs" data-act="cert">PDF</button></div>`).join('')||'<p class="muted small">None yet.</p>'}</div>
<div class="card flat tint"><b class="small">${plural(att.length,'event')} · ${plural(ent.length,'skill')}</b><p class="note" style="margin-top:4px">Your passport stays yours after you graduate.</p></div></div></div>`}
function seasonHtml(){const L=season();const mine=myPts();const pos=L.findIndex(x=>x.me)+1;
  return `<div class="dash"><div class="card c7"><div class="card-h"><div><h2 class="h3">Season leaderboard 2026–27</h2><p class="note">Points for attending, building, asking and helping. Resets each September.</p></div><span class="tag">You're #${pos}</span></div>
<ol class="lb">${L.slice(0,10).map((x,i)=>`<li class="${x.me?'me':''}"><span class="rk">${i+1}</span>${av(x.u.n,'sm')}<span class="grow small"><b>${esc(x.me?'You':x.u.n)}</b> <span class="note">${esc(x.u.uni===D.unis[0]?(x.u.course||''):x.u.uni)}</span></span><b>${x.p}</b></li>`).join('')}${pos>10?`<li class="me"><span class="rk">${pos}</span>${av(me().n,'sm')}<span class="grow small"><b>You</b></span><b>${mine.total}</b></li>`:''}</ol></div>
<div class="card c5"><h2 class="h3" style="margin-bottom:10px">Your ${mine.total} points</h2><ul class="list small">${mine.parts.map(([l,v])=>`<li><span class="grow">${l}</span><b>${v}</b></li>`).join('')}</ul><p class="note" style="margin-top:12px">Top 3 at the end of the season get a spot on the UWL Events wall and first pick of hackathon places.</p></div></div>`}

function vProfile(){const u=me();const tab=S.ui.ptab||'overview';const {att,certs}=passportData();
  const projs=S.projects.filter(p=>team(p.team)?.m.includes(u.id));const inTeam=S.teams.some(t=>t.m.includes(u.id));const types=new Set(att.map(e=>e.type));const bootE=EV('web-boot');
  const B=[['First event','Attended your first UWL event',att.length>=1,'#0055A3','star'],['Social butterfly','Came to a social',types.has('social'),'#5b3f8f','users'],['Certified','Earned a certificate',certs.length>=1,'#652E43','award'],['Team player','Joined a team',inTeam,'#2c6e49','users'],['Workshop regular','Attended three workshops',att.filter(e=>e.type==='workshop').length>=3,'#00698a','tool'],['Hacker','Completed a hackathon',types.has('hackathon'),'#0055A3','code'],['Bootcamp graduate','Finished a bootcamp',certs.includes(bootE),'#652E43','layers'],['Careers ready','CV added to your profile',S.cv,'#2c6e49','brief'],['Networker','Made 3 connections at events',S.conn.length>=3,'#8a4b00','users']];
  const hours=att.reduce((a,e)=>a+Math.round((Date.parse(e.end)-Date.parse(e.start))/HR),0);
  const tabs=[['overview','Overview'],['passport','Skills passport'],['season','Season']];
  const body=tab==='passport'?passportHtml():tab==='season'?seasonHtml():`<div class="dash">
<div class="card c8"><div class="card-h"><h2 class="h3">Achievements</h2><span class="note">${B.filter(b=>b[2]).length} of ${B.length} earned</span></div><div class="badges">${B.map(([n,d,ok,c,i])=>`<div class="bdg ${ok?'':'locked'}"><span class="medal" style="background:${c}">${ic(i,24)}</span><b>${esc(n)}</b><span>${esc(d)}</span></div>`).join('')}</div></div>
<div class="c4 grid" style="align-content:start"><div class="card"><h2 class="h3" style="margin-bottom:6px">Career settings</h2>
<label class="switch"><span><b class="small">Share my profile with UWL partners</b><span class="note" style="display:block">Employers who sponsor UWL events can view your profile and CV.</span></span><input type="checkbox" class="toggle" id="tShare" ${S.share?'checked':''}></label>
<label class="switch"><span><b class="small">CV uploaded</b><span class="note" style="display:block">${S.cv?'cv-amara-okafor.pdf':'Add your CV for careers fairs'}</span></span><input type="checkbox" class="toggle" id="tCv" ${S.cv?'checked':''}></label></div>
<div class="card"><h2 class="h3" style="margin-bottom:8px">Following</h2>${S.follow.map(h=>`<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:8px"><span class="small">${esc(h)}</span>${followBtn(h)}</div>`).join('')||'<p class="muted small">Follow schools and societies on Explore.</p>'}</div></div>
<div class="card c12"><div class="card-h"><h2 class="h3">Portfolio</h2><a class="small" href="#showcase">Showcase</a></div><div class="grid g3">${projs.map(projCard).join('')||'<div class="empty">Projects you build at hackathons and competitions appear here.</div>'}</div></div></div>`;
  return `<section class="band" style="padding-top:36px"><div class="wrap">
<div class="card" style="margin-bottom:20px"><div class="prof-h">${av(u.n,'lg')}<div style="flex:1;min-width:220px"><h1 style="font-size:clamp(28px,3vw,38px)">${esc(u.n)}</h1><p class="muted">${esc(u.course)} · ${esc(u.yr)} · ${esc(u.uni)}</p><div class="tags" style="margin-top:8px">${u.sk.map(s=>`<span class="tag">${esc(s)}</span>`).join('')}</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="shareprof">${ic('copy',16)} Share profile</button><button class="btn sm" data-act="editprof">Edit</button></div></div></div>
<div class="grid g4" style="margin-bottom:20px">${[[att.length,'Events attended'],[hours,'Hours of learning and building'],[certs.length,'Certificates'],[myPts().total,'Season points']].map(([v,l])=>`<div class="card kpi"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
<div class="tabsbar" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" data-act="ptab" data-v="${k}">${l}</button>`).join('')}</div>${body}</div></section>`}

/* ---- showcase with quadratic People's choice ---- */
const qvSpent=()=>Object.values(S.qvMine).reduce((a,v)=>a+v*v,0);
const qvTotal=p=>(p.qv||0)+(S.qvMine[p.id]||0);
function vShowcase(){const ev=S.ui.gEvent;const evs=[...new Set(S.projects.filter(p=>p.status==='submitted').map(p=>p.e))];const list=S.projects.filter(p=>p.status==='submitted'&&(ev==='all'||p.e===ev)).sort((a,b)=>qvTotal(b)-qvTotal(a));const left=QV_CREDITS-qvSpent();
  return `<section class="hero" style="padding-bottom:0"><div class="wrap" style="padding-top:clamp(40px,6vw,72px);padding-bottom:clamp(40px,6vw,64px);position:relative;z-index:2"><h1 style="font-size:clamp(36px,5vw,56px)">Built at UWL</h1><p class="lead">Every project from UWL hackathons and competitions gets a permanent public page, ready for CVs and LinkedIn.</p></div></section>
<section class="band" style="padding-top:28px"><div class="wrap">
<div class="card tint flat qv-intro"><div><b>People's choice uses quadratic voting</b><p class="note" style="margin-top:4px">You get ${QV_CREDITS} credits. One vote costs 1, two votes cost 4, three cost 9. You can back a favourite strongly, but one big group can't drown out everyone else.</p></div>${S.auth==='participant'?`<div class="qv-meter"><b>${left}</b><span>credits left</span></div>`:'<a class="btn sm" href="#signin">Sign in to vote</a>'}</div>
<div class="toolbar"><div class="chips">${chipRow(['all',...evs],v=>ev===v,'gevent',v=>v==='all'?'All events':EV(v).title)}</div><span class="note" style="margin-left:auto">${plural(list.length,'project')}</span></div>
<div class="grid g3">${list.map(projCard).join('')}</div><p class="note" style="margin-top:18px">Projects shown are sample data.</p></div></section>`}
function projCard(p){const e=EV(p.e);const tm=team(p.team);const tr=D.tracks.find(t=>t.id===p.tr);const mine=S.qvMine[p.id]||0;
  return `<button class="card proj" data-act="proj" data-v="${p.id}"><div class="cv">${projCover(p)}${resultsOut(e)&&p.win?`<span class="tag wine">${ic('star',13)} ${esc(p.win)}</span>`:''}</div><div class="bd"><div class="tags"><span class="tag grey">${esc(e.title)}</span>${tr&&e.id==='hack27'?`<span class="tag">${esc(tr.n)}</span>`:''}</div><b class="h4" style="display:block">${esc(p.t)}</b><p>${esc(p.g)}</p><div class="ft"><span class="av-stack">${(tm?.m||[]).slice(0,4).map(id=>av(uById(id).n,'sm')).join('')}</span><span class="note">${esc(tm?.n||'')} · ▲ ${qvTotal(p)}${mine?` <span class="ok">(+${mine} yours)</span>`:''}</span></div></div></button>`}
function projModal(id){const p=S.projects.find(x=>x.id===id);if(!p)return;const e=EV(p.e);const tm=team(p.team);const mine=S.qvMine[p.id]||0;const left=QV_CREDITS-qvSpent();const nextCost=(mine+1)**2-mine**2;const canVote=S.auth==='participant';
  openModal(`<div style="border-radius:14px;overflow:hidden;line-height:0;margin:-6px 0 18px">${projCover(p)}</div><div class="tags"><span class="tag grey">${esc(e.title)}</span>${resultsOut(e)&&p.win?`<span class="tag wine">${esc(p.win)}</span>`:''}</div>
<h2 id="mTitle" style="margin:12px 0 8px">${esc(p.t)}</h2><p style="font-size:17px">${esc(p.g)}</p>${p.desc?`<p class="muted" style="margin-top:10px">${esc(p.desc)}</p>`:''}
<div class="grid g2" style="margin-top:18px"><div><div class="note">Built with</div><div class="tags" style="margin-top:6px">${p.stack.map(s=>`<span class="tag grey">${esc(s)}</span>`).join('')}</div></div><div><div class="note">Links</div><div class="small" style="margin-top:6px;overflow-wrap:anywhere">${esc(p.repo)}<br>${esc(p.video)}</div></div></div>
<div style="margin-top:18px"><div class="note" style="margin-bottom:8px">${esc(tm?.n||'')}</div><div style="display:flex;flex-wrap:wrap;gap:12px">${(tm?.m||[]).map(id=>{const u=uById(id);return `<div style="display:flex;gap:8px;align-items:center">${av(u.n,'sm')}<span class="small"><b>${esc(u.n)}</b><br><span class="muted">${esc(u.uni)}</span></span></div>`}).join('')}</div></div>
<div class="qv-box"><div><b class="small">People's choice</b><div class="note">${qvTotal(p)} votes in total · ${canVote?`${left} credits left`:'sign in to vote'}</div></div>${canVote?`<div class="qv-ctl"><button class="btn xs" data-act="qv" data-v="${p.id}|-1" ${mine?'':'disabled'} aria-label="Remove a vote">−</button><b aria-live="polite">${mine}</b><button class="btn xs pri" data-act="qv" data-v="${p.id}|1" ${nextCost<=left?'':'disabled'} aria-label="Add a vote">+</button><span class="note">next costs ${nextCost}</span></div>`:''}</div>
<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><button class="btn pri sm" data-act="share" data-v="${p.id}">Share on LinkedIn</button><button class="btn sm" data-act="close" style="margin-left:auto">Close</button></div>`,true)}

/* ---- my events: meetings + connections ---- */
function myExtras(){const mt=S.meet;const cn=S.conn.map(uById).filter(Boolean);if(!mt.length&&!cn.length)return '';
  return `<div class="grid g2" style="margin-bottom:22px">${mt.length?`<div class="card"><h2 class="h3" style="margin-bottom:8px">Employer chats</h2><ul class="list small">${mt.map(m=>`<li><span class="sp-logo" style="background:${D.employers.find(x=>x.n===m.emp)?.c||'#0055A3'};width:30px;height:30px;font-size:12px">${esc(ini(m.emp))}</span><span class="grow"><b>${esc(m.emp)}</b><small>${esc(EV(m.e).title)} · stand ${esc(D.employers.find(x=>x.n===m.emp)?.booth||'')}</small></span><b>${esc(m.slot)}</b></li>`).join('')}</ul></div>`:''}
${cn.length?`<div class="card"><h2 class="h3" style="margin-bottom:8px">Connections</h2><ul class="list small">${cn.slice(0,5).map(x=>`<li>${av(x.n,'sm')}<span class="grow"><b>${esc(x.n)}</b><small>${esc(x.uni)}</small></span></li>`).join('')}</ul><p class="note" style="margin-top:8px">Connections can see each other's public passport.</p></div>`:''}</div>`}

/* ---- home: for you + leaderboard ---- */
function forYou(){const u=me();const mine=new Set(S.regs.filter(r=>r.u===u.id).map(r=>r.e));
  return upcoming().filter(e=>!mine.has(e.id)).map(e=>({e,s:(follows(e.host)?3:0)+(e.skills||[]).filter(s=>u.sk.some(k=>s.toLowerCase().includes(k.toLowerCase().split('/')[0]))).length*2+(e.type==='hackathon'?1:0)})).sort((a,b)=>b.s-a.s).slice(0,3).map(x=>x.e)}
function homeExtras(){if(S.auth!=='participant')return '';const fy=forYou();const L=season();const pos=L.findIndex(x=>x.me)+1;
  return `<section class="band" style="padding-top:0"><div class="wrap"><div class="sec-h"><div><h2>For you, ${esc(me().n.split(' ')[0])}</h2><p>Picked from the schools you follow and the skills on your profile.</p></div><a class="btn" href="#explore">Explore all</a></div>
<div class="dash"><div class="c8 grid g3" style="align-content:start">${fy.map(ecard).join('')||'<div class="empty">You\'re signed up to everything coming up.</div>'}</div>
<div class="card c4"><div class="card-h"><h2 class="h3">Season leaderboard</h2><a class="small" href="#profile" data-act="ptab" data-v="season">You're #${pos}</a></div><ol class="lb">${L.slice(0,5).map((x,i)=>`<li class="${x.me?'me':''}"><span class="rk">${i+1}</span>${av(x.u.n,'sm')}<span class="grow small"><b>${esc(x.me?'You':x.u.n)}</b></span><b>${x.p}</b></li>`).join('')}</ol></div></div></div></section>`}

/* ---- explore: follow, calendar feed, propose ---- */
function exploreExtras(){return `<div class="follow-row"><span class="note">Follow to get new events by email and in your calendar:</span>${hosts().map(h=>`<span class="fchip">${esc(h)} ${followBtn(h)}</span>`).join('')}</div>`}

/* ================= v5: tickets we run ourselves ================= */
function regForm(e){const appr=e.approval||e.modules?.approval;
  return `<div class="tix" style="margin:4px 0 14px"><label><input type="radio" name="rt" value="standard" checked><span>${appr?'Ticket request':'Free ticket'}<small>${appr?'Organisers confirm your place, usually within two days':'Your QR ticket arrives straight away'}</small></span><span class="pr">Free</span></label></div>
<div class="field"><label for="rgNeeds">Access or dietary needs <span class="note">(optional, only organisers see this)</span></label><input id="rgNeeds" placeholder="e.g. step-free access, vegetarian"></div>
<label class="check" style="margin-bottom:8px"><input type="checkbox" id="rgC" checked> I agree to the code of conduct</label>
<label class="check" style="margin-bottom:8px"><input type="checkbox" id="rgN" ${S.netOptIn?'checked':''}> Show me in this event's networking directory</label>
<label class="check" style="margin-bottom:16px"><input type="checkbox" id="rgP"> Share my profile with this event's partners (optional)</label>
<div class="grid" style="gap:8px"><button class="btn pri block" data-act="regconfirm" data-v="${e.id}">${appr?'Send request':'Get my free ticket'}</button><button class="btn block" data-act="close">Cancel</button></div>
<p class="note" style="margin-top:10px;text-align:center">No payment, no third-party account. Your ticket lives in your UWL Events profile.</p>`}
function doRegister(eid,t,cs){const e=EV(eid);const u=me();const full=going(eid)>=e.cap;const appr=(e.approval||e.modules?.approval)&&!(eid==='hack27'&&u.uni===D.unis[0]);
  const st=full?'waitlist':appr?'pending':'approved';const c='UWL-'+Math.random().toString(36).slice(2,6).toUpperCase();if($('#rgN'))S.netOptIn=$('#rgN').checked;
  S.regs.push({e:eid,u:u.id,st,c,inS:false,t:t||'standard',at:now(),cs:!!cs,src:'uwl',needs:$('#rgNeeds')?.value||''});closeModal();rerender();
  if(st==='approved'){toast('You\'re in! Ticket '+c+' is also in your email');ticketModal(eid)}else toast(st==='pending'?'Request sent. We\'ll email you when it\'s confirmed.':'The event is full, so you\'re on the waitlist. We\'ll email you if a place opens.')}
function ticketModal(eid){const e=EV(eid),r=myReg(eid);openModal(`<h2 id="mTitle" style="margin-bottom:14px">Your ticket</h2><div class="pass" style="display:block;padding:0;filter:none;width:100%;max-width:360px;margin:0 auto">${passHtml(me(),e,r)}</div><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:16px"><button class="btn sm pri" data-act="wallet">Add to Google Wallet</button><button class="btn sm" data-act="ics" data-v="${e.id}">${ic('cal',16)} Add to calendar</button><button class="btn sm" data-act="close">Close</button></div><p class="note" style="text-align:center;margin-top:10px">Also emailed to you. The QR code works offline, so it scans even with no signal at the door.</p>`)}

/* ---- import a guest list exported from Luma's free plan ---- */
const LUMA_SAMPLE=`name,email,approval_status,checked_in_at,ticket_name
Jade Thompson,jade.thompson@student.uwl.ac.uk,approved,,Free ticket
Rafael Costa,r.costa@brunel.ac.uk,approved,,Free ticket
"Okonkwo, Chidi",chidi.okonkwo@student.uwl.ac.uk,pending_approval,,Free ticket
Hannah Wright,hannah.w@kcl.ac.uk,waitlist,,Free ticket
Amara Okafor,amara.okafor@student.uwl.ac.uk,approved,,Free ticket
Lewis Park,lewis.park@westminster.ac.uk,approved,,Free ticket`;
function parseCSV(t){const rows=[];let row=[],f='',q=false;t=t.replace(/\r\n?/g,'\n');
  for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f);rows.push(row);row=[];f=''}else f+=c}
  if(f||row.length){row.push(f);rows.push(row)}return rows.filter(r=>r.some(x=>x.trim()))}
function lumaRows(t){const R=parseCSV(t);if(R.length<2)return {err:'Paste a CSV with a header row and at least one guest.'};const h=R[0].map(x=>x.trim().toLowerCase());const ix=k=>h.findIndex(x=>x===k);
  const iN=ix('name'),iF=ix('first_name'),iL=ix('last_name'),iE=ix('email'),iA=ix('approval_status'),iC=ix('checked_in_at');if(iE<0||(iN<0&&iF<0))return {err:'The CSV needs a "name" (or "first_name") column and an "email" column, as in Luma\'s guest export.'};
  return {rows:R.slice(1).map(r=>({n:(iN>=0?r[iN]:((r[iF]||'')+' '+(r[iL]||''))).trim().replace(/^(.+), (.+)$/,'$2 $1'),em:(r[iE]||'').trim().toLowerCase(),st:({approved:'approved',pending_approval:'pending',waitlist:'waitlist',declined:null,invited:'pending'})[(r[iA]||'approved').trim().toLowerCase()]??'approved',in:iC>=0&&!!(r[iC]||'').trim()})).filter(x=>x.n&&x.st)}}
function lumaImportModal(eid){const e=EV(eid);openModal(`<h2 id="mTitle">Import guests from Luma</h2><p class="muted" style="margin:6px 0 14px">For ${esc(e.title)}. Luma's free plan lets you export a guest list as a CSV file (Manage event → Guests → Download). Upload it, or paste it below. No Luma Plus or API key needed.</p>
<div class="field"><label for="lumaFile">CSV file</label><input type="file" id="lumaFile" accept=".csv,text/csv"></div>
<div class="field"><label for="lumaCsv">Or paste the CSV</label><textarea id="lumaCsv" class="mono" style="min-height:150px;font-size:13px">${esc(LUMA_SAMPLE)}</textarea><div class="hint">A sample export is filled in so you can try it.</div></div>
<div id="lumaPrev" class="note" role="status" style="margin-bottom:12px">${lumaPreview(LUMA_SAMPLE,eid)}</div>
<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="lumado" data-v="${eid}">Import guests</button><button class="btn" data-act="close">Cancel</button></div>`)}
function lumaPreview(t,eid){const r=lumaRows(t);if(r.err)return `<span class="bad">${esc(r.err)}</span>`;const ex=r.rows.filter(x=>{const u=S.users.find(u=>(u.email&&u.email===x.em)||u.n.toLowerCase()===x.n.toLowerCase());return u&&S.regs.some(g=>g.e===eid&&g.u===u.id)}).length;
  const c=s=>r.rows.filter(x=>x.st===s).length;return `Found <b>${plural(r.rows.length,'guest')}</b>: ${c('approved')} confirmed, ${c('pending')} awaiting approval, ${c('waitlist')} on the waitlist.${ex?` ${ex} already registered here will be skipped.`:''}`}

/* ---- registrations, check-in, comms ---- */
function mRegs(e){const f=S.ui.appFilter;const q=(S.ui.aq||'').toLowerCase();const all=regsOf(e.id);const list=all.filter(r=>(f==='all'||r.st===f)).map(r=>({r,u:uById(r.u)})).filter(x=>!q||(x.u.n+' '+x.u.uni).toLowerCase().includes(q));const appr=e.approval||e.modules?.approval;
  return `<div class="luma-note-card">${ic('ticket',16)}<span>Free tickets are issued here. ${appr?'Confirming or waitlisting someone emails them straight away.':'Tickets are confirmed automatically.'} When someone cancels, the next person on the waitlist gets the place and an email.</span><button class="btn xs" style="margin-left:auto" data-act="lumaimport" data-v="${e.id}">Import from Luma (CSV)</button></div>
<div class="toolbar"><div class="seg" role="tablist">${[['pending','Requests'],['approved','Confirmed'],['waitlist','Waitlist'],['all','All']].map(([k,l])=>`<button role="tab" aria-selected="${f===k}" data-act="afilter" data-v="${k}">${l} <span class="note">${k==='all'?all.length:all.filter(r=>r.st===k).length}</span></button>`).join('')}</div>
<input type="search" id="aq" placeholder="Search name or university" value="${esc(S.ui.aq||'')}" aria-label="Search registrations" style="max-width:260px">${appr?`<button class="btn pri sm" style="margin-left:auto" data-act="release" data-v="${e.id}">Confirm next 10</button>`:''}</div>
<div class="card" style="padding:6px 16px"><div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>University</th><th>Course or skills</th><th>Registered</th><th>Source</th><th>Status</th><th class="n"><span class="sr">Actions</span></th></tr></thead><tbody>
${list.slice(0,40).map(({r,u})=>`<tr><td><div style="display:flex;gap:10px;align-items:center">${av(u.n,'sm')}<span><b>${esc(u.n)}</b>${u.first?' <span class="tag grey">First event</span>':''}${r.needs?` <span class="tag warn" title="${esc(r.needs)}">Needs</span>`:''}</span></div></td><td class="small">${esc(u.uni)}</td><td class="small muted">${esc(u.uni===D.unis[0]?u.course:u.sk.join(', '))}</td><td class="small nowrap">${esc(fd(r.at,{day:'numeric',month:'short'}))}</td><td class="small">${r.src==='luma'?'<span class="tag grey">Luma import</span>':'UWL Events'}</td><td>${r.st==='approved'?(isIn(r)?'<span class="tag ok">Checked in</span>':'<span class="tag ok">Confirmed</span>'):r.st==='pending'?'<span class="tag warn">Requested</span>':'<span class="tag grey">Waitlist</span>'}</td><td class="n">${r.st!=='approved'?`<button class="btn xs pri" data-act="approve" data-v="${e.id}|${r.u}">Confirm</button>`:''} ${r.st==='pending'?`<button class="btn xs" data-act="waitlist" data-v="${e.id}|${r.u}">Waitlist</button>`:''}</td></tr>`).join('')||'<tr><td colspan="7" class="muted" style="text-align:center;padding:28px">No registrations here.</td></tr>'}
</tbody></table></div></div>${list.length>40?`<p class="note" style="margin-top:8px">Showing 40 of ${list.length}.</p>`:''}<p class="note" style="margin-top:8px">Exports for partners only include people who agreed to partner sharing.</p>`}
function mCheckin(e){const ap=regsOf(e.id,'approved');const ins=ap.filter(isIn);const res=S.ui.ci?.[e.id];const recent=(S.ui.recent?.[e.id]||[]).map(uById).filter(Boolean);const ph=evPhase(e);
  return `<div class="dash"><div class="card c6"><div class="card-h"><h2 class="h3">Scan tickets</h2><span class="tag grey">Any phone</span></div>
<div class="scanner"><div class="frame"></div><span class="laser"></span><p>Point the camera at a ticket QR code</p></div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button class="btn pri" data-act="scan" data-v="${e.id}">${ic('bolt',18)} Scan next guest (demo)</button><button class="btn" data-act="volunteer" data-v="${e.id}">Add a volunteer</button></div>
<form id="ciForm" data-e="${e.id}" style="display:flex;gap:8px;flex-wrap:wrap"><label class="sr" for="ciCode">Ticket code</label><input id="ciCode" placeholder="Or type a ticket code" style="flex:1 1 12em"><button class="btn sm" type="submit">Check in</button></form><p class="note" style="margin-top:6px">Try <b class="mono">${esc(myReg(e.id)?.c||ap[0]?.c||'')}</b>. Works offline and syncs when the signal comes back.</p>
${ph==='before'?'<p class="note" style="margin-top:6px">Demo tip: set Demo time to "During" this event.</p>':''}
${res?`<div class="ci-res ${res.ok?'ok':'bad'}" role="status">${esc(res.m)}</div>`:''}</div>
<div class="card c6"><div class="card-h"><h2 class="h3">Arrivals</h2><span class="tag ok">${ins.length} / ${ap.length}</span></div><div class="bar" style="grid-template-columns:minmax(0,1fr);margin-bottom:16px"><span class="tr" style="height:14px"><i style="width:${ins.length/Math.max(1,ap.length)*100}%;background:var(--ok)"></i></span></div>
<ul class="list">${recent.slice(0,7).map(u=>`<li>${av(u.n,'sm')}<div class="grow"><b class="small">${esc(u.n)}</b><small>${esc(u.uni)}</small></div><span class="tag ok">Checked in</span></li>`).join('')||`<li class="muted">${ins.length?`${ins.length} people checked in.`:'Arrivals appear here as tickets are scanned.'}</li>`}</ul>
<p class="note" style="margin-top:12px">Check-in triggers certificates, badges, season points and the feedback survey automatically.</p></div></div>`}
const MAIL_FREE=100,M365_DAY=10000;
function mailMeter(){const pc=Math.min(100,S.mailToday/MAIL_FREE*100);return `<div class="meter"><div class="card-h" style="margin-bottom:6px"><b class="small">Email sent today</b><span class="note">${S.mailToday} of ${MAIL_FREE} on the free tier</span></div><span class="tr"><i style="width:${pc}%;background:${pc>80?'var(--warn)':'var(--blue)'}"></i></span><p class="note" style="margin-top:6px">Small sends use Resend's free tier (100 a day, 3,000 a month). Bigger sends go out from the university's Microsoft 365 mailbox, which allows up to ${M365_DAY.toLocaleString('en-GB')} recipients a day at no extra cost.</p></div>`}
function mComms(e){const anns=S.ann[e.id]||[];const n=regsOf(e.id,'approved').length;return `<div class="dash"><div class="card c6"><h2 class="h3" style="margin-bottom:14px">New announcement</h2><form id="annForm" data-e="${e.id}">
<div class="field"><label for="annT">Message</label><textarea id="annT" style="min-height:90px" placeholder="Doors open in 30 minutes"></textarea></div>
<div class="grid g2"><div class="field"><label for="annA">Audience</label><select id="annA"><option>Everyone</option><option>Confirmed attendees</option><option>Waitlist</option>${e.modules?.judging?'<option>Judges</option>':''}${e.checkpoints?.length?'<option>Teams that missed a checkpoint</option>':''}</select></div>
<fieldset class="field" style="border:0;padding:0;margin:0 0 16px"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">Channels</legend><label class="check"><input type="checkbox" checked> In-app and push (free)</label><label class="check"><input type="checkbox" id="annMail" checked> Email (${n} ${n===1?'person':'people'})</label>${e.modules?.live?'<label class="check"><input type="checkbox" checked> Live screen</label>':''}</fieldset></div>
<button class="btn pri" type="submit">${ic('send',18)} Send</button></form>${mailMeter()}</div>
<div class="card c6"><div class="card-h"><h2 class="h3">Sent</h2><span class="note">${anns.length}</span></div>${anns.map(a=>`<div class="ann-item"><div class="small">${esc(a.t)}</div><small>${esc(a.aud)} · ${ago(a.at)}${a.via?' · '+esc(a.via):''}</small></div>`).join('')||'<p class="muted small">Nothing sent yet.</p>'}</div></div>`}

/* ---- Live Q&A management ---- */
function mQa(e){const list=(S.qa[e.id]||[]).slice().sort((a,b)=>(a.ans-b.ans)||(b.v-a.v));const poll=S.polls[e.id];const tot=poll?poll.opts.reduce((a,o)=>a+o[1],0):0;
  return `<div class="dash"><div class="card c7"><div class="card-h"><h2 class="h3">Questions</h2><span class="note">${list.filter(q=>!q.ans&&!q.hid).length} open · sorted by votes</span></div>
<ul class="qlist">${list.map(q=>`<li class="${q.ans?'done':''} ${q.hid?'hid':''}"><span class="qup" aria-hidden="true">▲<b>${q.v}</b></span><div class="grow"><div class="small">${esc(q.q)}</div><small class="note">${esc(q.by)}${q.ans?' · Answered':''}${q.hid?' · Hidden':''}</small></div><div style="display:flex;gap:6px;flex-wrap:wrap">${q.ans?'':`<button class="btn xs pri" data-act="qans" data-v="${e.id}|${q.id}">Mark answered</button>`}<button class="btn xs" data-act="qhide" data-v="${e.id}|${q.id}">${q.hid?'Show':'Hide'}</button></div></li>`).join('')||'<li class="muted small">No questions yet.</li>'}</ul>
<p class="note" style="margin-top:10px">The top three open questions show on the live screen. Hidden questions are only visible to organisers.</p></div>
<div class="card c5"><div class="card-h"><h2 class="h3">Poll</h2>${poll?`<button class="btn xs" data-act="ptoggle" data-v="${e.id}">${poll.live?'Close poll':'Reopen poll'}</button>`:''}</div>
${poll?`<b class="small">${esc(poll.q)}</b><div class="poll" style="border:0;padding:0;margin-top:8px">${poll.opts.map(([l,c])=>{const pc=tot?Math.round(c/tot*100):0;return `<div class="pbar"><i style="width:${pc}%"></i><span>${esc(l)}</span><b>${pc}%</b></div>`}).join('')}<span class="note">${plural(tot,'vote')} · ${poll.live?'open':'closed'}</span></div>`:'<p class="muted small" style="margin-bottom:10px">No poll yet.</p>'}
<form id="pollForm" data-e="${e.id}" style="margin-top:14px"><div class="field"><label for="pollQ">${poll?'Replace with a new poll':'New poll'}</label><input id="pollQ" placeholder="Which topic should we cover next?"></div><div class="field"><label for="pollO">Options, one per line</label><textarea id="pollO" style="min-height:80px" placeholder="Option A&#10;Option B"></textarea></div><button class="btn sm pri" type="submit">Start poll</button></form></div></div>`}

/* ---- judging: rubric, head-to-head (Bradley-Terry), or both ---- */
function bt(eid){const ps=S.projects.filter(p=>p.e===eid&&p.status==='submitted');const P=S.pairs[eid]||[];const id=ps.map(p=>p.id);const s={},w={},n={};id.forEach(x=>{s[x]=1;w[x]=0;n[x]=0});
  P.forEach(c=>{if(s[c.a]==null||s[c.b]==null)return;w[c.w]+=1;n[c.a]++;n[c.b]++});
  for(let it=0;it<100;it++){const ns={};id.forEach(i=>{let d=0;P.forEach(c=>{if(c.a===i||c.b===i){const j=c.a===i?c.b:c.a;if(s[j]!=null)d+=1/(s[i]+s[j])}});ns[i]=d?Math.max(1e-3,(w[i]+.5)/d):s[i]});const g=Math.exp(id.reduce((a,i)=>a+Math.log(ns[i]),0)/id.length);id.forEach(i=>s[i]=ns[i]/g)}
  return ps.map(p=>({p,v:Math.log(s[p.id]),n:n[p.id],w:w[p.id]})).sort((a,b)=>b.v-a.v)}
const jmode=e=>e.jmode||(e.id==='hack27'?'combined':'rubric');
function combined(eid){const r=board(eid,true).filter(x=>x.v!=null),b=bt(eid);const z=a=>{const v=a.map(x=>x.v);const m=v.reduce((x,y)=>x+y,0)/v.length;const sd=Math.sqrt(v.reduce((x,y)=>x+(y-m)**2,0)/v.length)||1;const o={};a.forEach(x=>o[x.p.id]=(x.v-m)/sd);return o};const zr=z(r),zb=z(b);
  return b.map(x=>({p:x.p,r:zr[x.p.id],b:zb[x.p.id],v:((zr[x.p.id]??0)+(zb[x.p.id]??0))/((zr[x.p.id]!=null)+1)})).sort((a,c)=>c.v-a.v)}
function mJudging(e){const ps=S.projects.filter(p=>p.e===e.id&&p.status==='submitted');const norm=S.ui.norm!==false;const mode=jmode(e);const P=S.pairs[e.id]||[];
  const rows=mode==='pairwise'?bt(e.id).map(x=>({p:x.p,n:x.n,v:x.v,txt:(x.v>0?'+':'')+x.v.toFixed(2)})):mode==='combined'?combined(e.id).map(x=>({p:x.p,n:'',v:x.v,txt:(x.v>0?'+':'')+x.v.toFixed(2),sub:`rubric ${x.r==null?'–':x.r.toFixed(1)} · head-to-head ${x.b.toFixed(1)}`})):board(e.id,norm).map(r=>({p:r.p,n:r.n,v:r.v,txt:r.v==null?'–':norm?(r.v>0?'+':'')+r.v.toFixed(2):r.v.toFixed(1)}));
  const M=[['rubric','Rubric scores','Judges score each project 1–10 on weighted criteria. Best when judges can see every project.'],['pairwise','Head-to-head','Judges see two projects and pick the better one. Rankings come from the Bradley-Terry model, the method behind Gavel at MIT and HackMIT. Best for big expos where no judge sees everything.'],['combined','Both','Each judge does a few rubric scores and many quick comparisons. The two rankings are standardised and averaged.']];
  return `<div class="card" style="margin-bottom:16px"><div class="card-h"><h2 class="h3">How this event is judged</h2></div><div class="modes" role="radiogroup" aria-label="Judging method">${M.map(([k,l,d])=>`<button role="radio" aria-checked="${mode===k}" class="mode ${mode===k?'on':''}" data-act="jmode" data-v="${e.id}|${k}"><b>${l}</b><span class="note">${d}</span></button>`).join('')}</div></div>
<div class="dash"><div class="card c5"><div class="card-h"><h2 class="h3">Judges</h2><button class="btn xs" data-act="invitejudge">Invite judge</button></div><ul class="list">${(e.judges||[]).map(j=>{const d=ps.filter(p=>S.scores[p.id]?.[j]).length;const c=P.filter(x=>x.j===j).length;return `<li>${av(j,'sm')}<div class="grow"><b class="small">${esc(j)}</b><small>${esc(D.people[j]||'')}</small><div class="note" style="margin-top:4px">${mode!=='pairwise'?`${d}/${ps.length} scored`:''}${mode==='combined'?' · ':''}${mode!=='rubric'?`${c} comparisons`:''}</div></div></li>`}).join('')||'<li class="muted">No judges yet.</li>'}</ul>
${mode!=='pairwise'?`<h3 class="h4" style="margin:18px 0 8px">Rubric</h3><div class="bars">${RUB.map(([,l,w])=>`<div class="bar" style="grid-template-columns:minmax(0,7em) minmax(0,1fr) 3em"><span>${l}</span><span class="tr"><i style="width:${w*100/.3}%;background:var(--sky)"></i></span><span class="v">${w*100}%</span></div>`).join('')}</div>`:''}
${mode!=='rubric'?`<div class="card flat tint" style="margin-top:16px"><b class="small">${P.length} head-to-head comparisons</b><p class="note" style="margin-top:4px">About ${Math.max(0,ps.length*6-P.length)} more would give a stable ranking (roughly six per project).</p></div>`:''}</div>
<div class="card c7"><div class="card-h"><h2 class="h3">Leaderboard</h2><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${mode==='rubric'?`<label class="check" style="margin:0;font-size:14px"><input type="checkbox" id="normT" ${norm?'checked':''}> Normalised</label>`:''}<button class="btn xs ${e.results||resultsOut(e)?'':'pri'}" data-act="publishres" data-v="${e.id}">${resultsOut(e)?'Results published':'Publish results'}</button></div></div>
<div class="scroll"><table><thead><tr><th>#</th><th>Project</th>${mode==='pairwise'?'<th class="n">Comparisons</th>':mode==='rubric'?'<th class="n">Judges</th>':''}<th class="n">Score</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${r.v==null?'–':i+1}</td><td><b>${esc(r.p.t)}</b><br><span class="note">${esc(team(r.p.team)?.n||'')}${r.sub?' · '+r.sub:''}</span></td>${mode!=='combined'?`<td class="n">${r.n}</td>`:''}<td class="n"><b>${r.txt}</b></td></tr>`).join('')}</tbody></table></div>
<p class="note" style="margin-top:10px">${mode==='rubric'?'Normalised scores are z-scores averaged across judges, so strict and generous judges carry equal weight.':mode==='pairwise'?'Scores are Bradley-Terry strengths on a log scale: +0.7 means about twice as likely to win a head-to-head.':'Rubric and head-to-head rankings are each standardised, then averaged.'} Only organisers see this table.</p></div></div>`}
function aiBrief(p,e){const tr=D.tracks.find(t=>t.id===p.tr);const cps=S.cps[p.team]||{};const by=(p.bty||[]).map(id=>D.bounties.find(b=>b.id===id)?.t).filter(Boolean);
  const pos=[p.stack.length>=3?`Full stack: ${p.stack.slice(0,3).join(', ')}`:`Lean build with ${p.stack.join(' and ')||'an unstated stack'}`,tr?`Entered in ${tr.n}`:'',by.length?`Going for: ${by.join(', ')}`:'',cps.cp1&&cps.cp2?'Hit both checkpoints on time':''].filter(Boolean);
  const qs=[`Who is the first real user of ${p.t}, and have you spoken to them?`,p.stack.some(s=>/ai|ml|openai|llm|gpt|tensor/i.test(s))?'Which parts use AI, and what happens when it gets something wrong?':'What was the hardest technical problem, and how did you solve it?',!cps.cp2?'You missed a checkpoint. What changed in your plan?':'What would you build next with another week?'];
  return `<details class="ai-brief" open><summary>${ic('spark',15)} AI brief <span class="note">from the submission and repo · check before relying on it</span></summary><div class="grid g2" style="margin-top:8px"><div><b class="small">What stands out</b><ul class="small">${pos.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div><div><b class="small">Questions to ask</b><ul class="small">${qs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></div></details>`}
function nextPair(eid){const ps=S.projects.filter(p=>p.e===eid&&p.status==='submitted');const P=S.pairs[eid]||[];const c={};ps.forEach(p=>c[p.id]=P.filter(x=>x.a===p.id||x.b===p.id).length);
  const s=ps.slice().sort((a,b)=>c[a.id]-c[b.id]||hash(a.id+P.length)%7-hash(b.id+P.length)%7);const a=s[0];const b=s.slice(1).find(x=>!P.some(y=>y.j===ME_J&&((y.a===a.id&&y.b===x.id)||(y.b===a.id&&y.a===x.id))))||s[1];return [a?.id,b?.id]}
function vJudge(id){const e=EV(id);if(!e)return '';crumbs(['My judging','judging'],[e.title]);const list=S.projects.filter(p=>p.e===id&&p.status==='submitted');const mode=jmode(e);
  S.ui.jview=S.ui.jview||{};const view=mode==='rubric'?'score':mode==='pairwise'?'compare':(S.ui.jview[id]||'compare');
  const sw=mode==='combined'?`<div class="seg" role="tablist" style="margin-bottom:14px"><button role="tab" aria-selected="${view==='compare'}" data-act="jview" data-v="${id}|compare">Compare two</button><button role="tab" aria-selected="${view==='score'}" data-act="jview" data-v="${id}|score">Score one</button></div>`:'';
  if(view==='compare'){S.ui.pair=S.ui.pair||{};let pr=S.ui.pair[id];if(!pr||!pr.every(x=>list.find(p=>p.id===x)))pr=S.ui.pair[id]=nextPair(id);const [A,B]=pr.map(x=>list.find(p=>p.id===x));if(!A||!B)return pageH(esc(e.title),'')+'<div class="empty">Not enough submissions to compare.</div>';
    const mine=(S.pairs[id]||[]).filter(x=>x.j===ME_J).length;
    const side=(p,o)=>`<div class="card vs-card"><div style="border-radius:12px;overflow:hidden;line-height:0;margin-bottom:12px">${projCover(p)}</div><span class="tag grey">Table ${e.id==='hack27'?'T'+p.table:p.table}</span><h2 class="h3" style="margin:8px 0 4px">${esc(p.t)}</h2><p class="small">${esc(p.g)}</p><p class="note" style="margin:6px 0 12px">${esc(team(p.team)?.n||'')} · ${esc(p.stack.join(', '))}</p>${aiBrief(p,e)}<button class="btn pri block" style="margin-top:12px" data-act="pick" data-v="${id}|${p.id}|${o.id}">${esc(p.t)} is better</button></div>`;
    return pageH(esc(e.title),`${mine} comparisons made · Which project is stronger overall?`)+sw+`<div class="vs">${side(A,B)}<span class="vs-mid" aria-hidden="true">vs</span>${side(B,A)}</div><div style="display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap"><button class="btn sm" data-act="pskip" data-v="${id}">Skip this pair</button><button class="btn sm" data-act="coi">Declare conflict</button></div><p class="note" style="text-align:center;margin-top:10px">Quick decisions are fine. Many small comparisons from different judges add up to a fair ranking.</p>`}
  let sel=S.ui.judgeSel[id];if(!sel||!list.find(p=>p.id===sel))sel=S.ui.judgeSel[id]=list[0]?.id;const p=list.find(x=>x.id===sel);if(!p)return '<div class="empty">No submissions yet.</div>';
  const mine=S.scores[p.id]?.[ME_J];const cur=S.ui.jcur&&S.ui.jcur.id===p.id?S.ui.jcur:{id:p.id,...(mine||{inn:6,tech:6,imp:6,pres:6})};S.ui.jcur=cur;const done=list.filter(x=>S.scores[x.id]?.[ME_J]).length;
  return pageH(esc(e.title),`${done} of ${list.length} scored · ${e.id==='hack27'?'Visit each team at their expo table.':'Watch each pitch video before scoring.'}`)+sw+
`<div class="judge" style="grid-template-columns:minmax(0,.8fr) minmax(0,1.6fr)"><div class="card queue"><div class="card-h"><h2 class="h3">Your queue</h2></div>${list.map(x=>{const sc=S.scores[x.id]?.[ME_J];return `<button data-act="jsel" data-v="${x.id}" data-e="${id}" ${x.id===p.id?'aria-current="true"':''}><span class="tbl">${e.id==='hack27'?'T'+x.table:x.table}</span><span style="flex:1"><b class="small">${esc(x.t)}</b><br><span class="note">${esc(team(x.team)?.n||'')}</span></span>${sc?`<span class="tag ok">${wt(sc).toFixed(1)}</span>`:'<span class="tag grey">To do</span>'}</button>`}).join('')}</div>
<div class="card"><div style="border-radius:12px;overflow:hidden;line-height:0;margin-bottom:16px">${projCover(p)}</div><p style="font-size:17px;margin-bottom:4px">${esc(p.g)}</p><p class="note" style="margin-bottom:14px">${esc(team(p.team)?.n||'')} · ${esc(p.stack.join(', '))} · ${esc(p.repo)}</p>${aiBrief(p,e)}<div style="height:16px"></div>
${RUB.map(([k,l,w,h])=>`<div class="rng"><label for="j-${k}">${l}<span class="hint" style="display:block">${w*100}% · ${h}</span></label><input type="range" id="j-${k}" min="1" max="10" value="${cur[k]}" data-k="${k}"><output id="jo-${k}">${cur[k]}</output></div>`).join('')}
<div class="field"><label for="jNote">Private notes</label><textarea id="jNote" style="min-height:80px" placeholder="Only you and the organisers see this">${esc(S.notes[p.id]||'')}</textarea></div>
<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><div class="note">Weighted score</div><span class="score-big" id="jTot">${wt(cur).toFixed(1)}</span><span class="muted"> / 10</span></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="coi">Declare conflict</button><button class="btn pri" data-act="jsave" data-v="${id}">Save & next</button></div></div></div></div>`}

/* ---- AI feedback on a draft submission ---- */
function aiFeedbackCard(p,e){const on=S.ui.aifb===p.id;const chk=[['One-line pitch under 100 characters',p.g&&p.g.length<=100],['Repository link',!!p.repo],['Demo video',!!p.video],['Stack listed (judges filter by it)',p.stack.length>0],['Description of at least 2 sentences',(p.desc.match(/[.!?](\s|$)/g)||[]).length>=2],...((e.bounties||[]).length?[['Entered at least one sponsor bounty',p.bty.length>0]]:[])];const sc=chk.filter(c=>c[1]).length;
  return `<div class="card"><div class="card-h"><h2 class="h3">${ic('spark',16)} AI submission check</h2>${on?`<span class="tag ${sc===chk.length?'ok':'warn'}">${sc}/${chk.length}</span>`:''}</div>${on?`<ul class="list small">${chk.map(([l,ok])=>`<li style="padding:5px 0"><span class="tick ${ok?'on':''}" style="width:20px;height:20px;font-size:11px">${ok?'✓':''}</span>${esc(l)}</li>`).join('')}</ul><p class="small" style="margin-top:10px">${sc===chk.length?'Looks complete. In the demo, lead with the user\'s problem before the tech.':!p.video?'Record a 2-minute video now. Judges at big expos often watch videos before visiting tables.':!p.desc?'Add a short description: the problem, who it\'s for, and what works today.':'Fill the gaps above, then save again.'}</p><button class="btn xs" style="margin-top:10px" data-act="aifb" data-v="${p.id}">Check again</button>`:`<p class="note" style="margin-bottom:10px">Checks your draft against what judges look for, before the deadline.</p><button class="btn sm" data-act="aifb" data-v="${p.id}">Check my submission</button>`}</div>`}

/* ---- live screen: Q&A and poll ---- */
function liveQa(e){if(!e.modules?.qa)return '';const q=(S.qa[e.id]||[]).filter(x=>!x.ans&&!x.hid).sort((a,b)=>b.v-a.v).slice(0,3);const poll=S.polls[e.id];const tot=poll?poll.opts.reduce((a,o)=>a+o[1],0):0;
  return `<div class="live-panel" style="margin-top:16px"><div style="color:#73A8C8;font-weight:600;font-size:14px;margin-bottom:8px">Top questions · ask at events.uwl.ac.uk/e/${e.id}</div>${q.map(x=>`<div class="live-q"><b>▲ ${x.v}</b><span>${esc(x.q)}</span></div>`).join('')||'<div class="live-q"><span>No questions yet</span></div>'}</div>
${poll&&poll.live?`<div class="live-panel" style="margin-top:16px"><div style="color:#73A8C8;font-weight:600;font-size:14px;margin-bottom:8px">Poll · ${esc(poll.q)}</div>${poll.opts.map(([l,c])=>{const pc=tot?Math.round(c/tot*100):0;return `<div class="live-pb"><i style="width:${pc}%"></i><span>${esc(l)}</span><b>${pc}%</b></div>`}).join('')}</div>`:''}`}

/* ---- proposals: anyone can suggest an event ---- */
function vProposals(){crumbs(['Proposals']);const L=S.proposals.slice().sort((a,b)=>(a.st!=='new')-(b.st!=='new')||b.at-a.at);
  return pageH('Event proposals','Students, societies and staff suggest events. Approve one to turn it into a draft you can edit.')+`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))">${L.map(p=>`<div class="card"><div class="card-h"><div>${typeTag({type:p.type})}<h2 class="h3" style="margin-top:6px">${esc(p.title)}</h2></div><span class="tag ${p.st==='new'?'warn':p.st==='approved'?'ok':'grey'}">${{new:'New',approved:'Approved',declined:'Declined',changes:'Changes asked'}[p.st]}</span></div>
<p class="small">${esc(p.desc)}</p><ul class="list small" style="margin-top:10px"><li><span class="grow">Proposed by</span><b>${esc(p.by)}</b></li><li><span class="grow">Host</span><b>${esc(p.host)}</b></li><li><span class="grow">Preferred date</span><b>${esc(fd(Date.parse(p.date),{day:'numeric',month:'short',year:'numeric'}))}</b></li><li><span class="grow">Expected size</span><b>${p.size}</b></li></ul>
${p.st==='new'||p.st==='changes'?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn pri sm" data-act="propok" data-v="${p.id}">Approve as draft</button><button class="btn sm" data-act="propchg" data-v="${p.id}">Ask for changes</button><button class="btn sm" data-act="propno" data-v="${p.id}">Decline</button></div>`:p.ev?`<a class="btn sm" style="margin-top:14px" href="#manage-${p.ev}">Open draft</a>`:''}</div>`).join('')||'<div class="empty">No proposals yet.</div>'}</div>`}

/* ---- setup & costs: how this runs for £0 ---- */
function vIntegrations(){crumbs(['Settings','team'],['Setup & costs']);
  const stack=[['Website and app','Cloudflare Pages','Free plan, no limit on visitors for a static site','globe'],['Database, sign-in, file storage','Supabase','Free plan: 500 MB database, 50,000 monthly active users. Pauses after a week with no activity, so a free daily job keeps it awake','layers'],['Background jobs and calendar feeds','Cloudflare Workers','Free plan: 100,000 requests a day','bolt'],['UWL sign-in','Microsoft Entra ID','The university already has it. Students and staff use their UWL account','user'],['Email','Microsoft 365 + Resend','Uni mailbox for big sends (10,000 recipients a day); Resend free tier as backup (100 a day)','send'],['Push notifications','Web Push','Built into browsers. No cost per message','bell'],['Tickets and QR codes','Built in','Generated in the browser, scanned with any phone camera','ticket'],['Wallet passes','Google Wallet','Free. Apple Wallet needs a £79-a-year developer account, so iPhone users save the ticket to their home screen instead','award'],['AI mentor and summaries','Cloudflare Workers AI','Free daily allowance, enough for a hackathon\'s mentor chat','spark'],['Analytics','Cloudflare Web Analytics','Free, cookie-free, no consent banner needed','chart'],['Domain','events.uwl.ac.uk','A subdomain from UWL IT, no purchase needed','pin']];
  return pageH('Setup & costs','Everything UWL Events runs on, and what it costs. Total: £0 a year.')+
`<div class="cost-hero card"><div><span class="kicker-s">Running cost</span><b class="big">£0</b><span class="note">per year, at UWL's scale</span></div><div><span class="kicker-s">Compared with</span><ul class="small"><li>Luma Plus: paid per month to unlock its API</li><li>Hackathon platforms: often free to students, paid by organisers or sponsors</li><li>Hiring a developer agency: thousands of pounds</li></ul></div></div>
<div class="card" style="padding:6px 16px;margin-top:16px"><div class="scroll"><table><thead><tr><th>Part</th><th>Runs on</th><th>Free allowance</th><th class="n">Cost</th></tr></thead><tbody>${stack.map(([a,b,c,i])=>`<tr><td><div style="display:flex;gap:10px;align-items:center"><span class="intlogo" style="width:32px;height:32px">${ic(i,16)}</span><b class="small">${a}</b></div></td><td class="small">${b}</td><td class="small muted">${c}</td><td class="n"><b>£0</b></td></tr>`).join('')}</tbody></table></div></div>
<div class="dash" style="margin-top:16px"><div class="card c6"><div class="card-h"><div style="display:flex;gap:12px;align-items:center"><span class="intlogo">${ic('ticket',20)}</span><div><h2 class="h3">Luma guest import</h2><div class="note">For events already selling on Luma</div></div></div><span class="tag ok">Free</span></div><p class="small">Luma's free plan can export a guest list as a CSV file. Import it into any event and those guests get UWL tickets, check-in, certificates and points like everyone else.</p>${S.imports.length?`<ul class="list small" style="margin-top:10px">${S.imports.slice(0,4).map(x=>`<li><span class="grow">${esc(EV(x.e)?.title||'')}</span><b>${plural(x.n,'guest')}</b><small>${ago(x.at)}</small></li>`).join('')}</ul>`:''}<p class="note" style="margin-top:10px">Live syncing with Luma needs Luma Plus, a paid plan, so it's left out on purpose.</p></div>
<div class="card c6"><h2 class="h3" style="margin-bottom:8px">Limits to know about</h2><ul class="list small"><li><span class="grow">Free plans can change their terms. Everything here can move to another free host, as it's standard web code.</span></li><li><span class="grow">Paid tickets would need a payment provider, which takes a fee per sale. All student events are free, so none is set up.</span></li><li><span class="grow">If the database sleeps, the first visit after a quiet week takes a few seconds longer. The daily job prevents this.</span></li></ul></div></div>`}

/* ================= v5: routes, actions, listeners ================= */
Object.assign(STR,{proposals:vProposals});
const split=el=>el.dataset.v.split('|');
const taken=(eid,emp,slot)=>hash(eid+emp+slot)%3===0;
Object.assign(ACT,{
 register:el=>{const e=EV(el.dataset.v);if(S.auth!=='participant'){S.ui.after='event-'+e.id;save();go('signin');return}
  openModal(`<h2 id="mTitle">${e.approval||e.modules?.approval?'Request a place at':'Get a free ticket for'} ${esc(e.title)}</h2><p class="muted" style="margin:6px 0 14px">${esc(fWhen(e))} · ${esc(e.mode==='Online'?'Online':e.venue.split(',')[0])}</p>${regForm(e)}`)},
 ics:el=>toast('Prototype: downloads an .ics file for '+EV(el.dataset.v).title),
 follow:el=>{const h=el.dataset.v;if(S.auth!=='participant'){S.ui.after=location.hash.slice(1);save();go('signin');toast('Sign in to follow '+h);return}S.follow=follows(h)?S.follow.filter(x=>x!==h):[...S.follow,h];rerender();toast(follows(h)?`Following ${h}. New events will reach your email and calendar feed`:`Unfollowed ${h}`)},
 sharerecap:async el=>{const e=EV(el.dataset.v);try{await navigator.clipboard.writeText(`${location.origin}${location.pathname}#event-${e.id}`);toast('Recap link copied')}catch(x){toast('Prototype: copies a link to this recap')}},
 qup:el=>{const [,q]=split(el);S.ui.qv=S.ui.qv||{};S.ui.qv[q]=!S.ui.qv[q];rerender()},
 pvote:el=>{const [eid,i]=split(el);if(S.pollVotes[eid]!=null)return;S.pollVotes[eid]=+i;S.polls[eid].opts[+i][1]++;rerender();toast('Vote counted')},
 book:el=>{const [eid,emp]=split(el);const m=D.employers.find(x=>x.n===emp);openModal(`<h2 id="mTitle">Chat with ${esc(emp)}</h2><p class="muted" style="margin:6px 0 14px">10 minutes at stand ${m.booth}. They'll see your profile${S.cv?' and CV':''} before you arrive. Hiring for: ${esc(m.roles.join(', '))}.</p><div class="slots">${D.slots.map(s=>{const t=taken(eid,emp,s)||S.meet.some(x=>x.slot===s);return `<button class="btn sm" data-act="bookslot" data-v="${eid}|${esc(emp)}|${s}" ${t?'disabled':''}>${s}${t?' <span class="sr">taken</span>':''}</button>`}).join('')}</div><p class="note" style="margin-top:12px">Greyed-out times are taken, or clash with a chat you've already booked.</p>`)},
 bookslot:el=>{const [eid,emp,slot]=split(el);S.meet.push({e:eid,emp,slot});closeModal();rerender();toast(`Booked: ${emp} at ${slot}. It's in My events`)},
 connect:el=>{const id=el.dataset.v;S.conn=S.conn.includes(id)?S.conn.filter(x=>x!==id):[...S.conn,id];rerender();toast(S.conn.includes(id)?`Connection request sent to ${uById(id).n}`:'Connection removed')},
 booth:()=>{const nx=D.employers.find(m=>!S.booths.includes(m.n));if(!nx){toast('You have visited every booth');return}S.booths.push(nx.n);rerender();toast(`Scanned ${nx.n}'s booth code (${S.booths.length} visited)`)},
 ptab:el=>{S.ui.ptab=el.dataset.v;if(parse().k==='profile')rerender();else{save();go('profile')}},
 passlink:async()=>{const u=`${location.origin}${location.pathname}#passport-${me().id}`;try{await navigator.clipboard.writeText(u);toast('Passport link copied')}catch(x){toast('Prototype: copies your public passport link')}},
 linkedin:el=>{const e=EV(el.dataset.v);const d=new Date(e.end);const url='https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name='+encodeURIComponent(e.title)+'&organizationName='+encodeURIComponent('University of West London')+'&issueYear='+d.getUTCFullYear()+'&issueMonth='+(d.getUTCMonth()+1)+'&certId='+encodeURIComponent((myReg(e.id)?.c||'UWL')+'-'+e.id);
  openModal(`<h2 id="mTitle">Add to LinkedIn</h2><p class="muted" style="margin:8px 0 14px">In the live platform this button opens LinkedIn with the certificate already filled in: name, issuer, date and a link back to the verification page. It uses LinkedIn's free "Add to profile" link, so it needs no API key.</p><div class="mono small" style="background:var(--surf);padding:12px;border-radius:10px;overflow-wrap:anywhere">${esc(url)}</div><div style="display:flex;gap:8px;margin-top:14px"><button class="btn" data-act="close">Close</button></div>`)},
 badgejson:el=>{const e=EV(el.dataset.v);const j={'@context':['https://www.w3.org/ns/credentials/v2','https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'],type:['VerifiableCredential','OpenBadgeCredential'],issuer:{id:'https://events.uwl.ac.uk/issuer',type:['Profile'],name:'University of West London'},validFrom:e.end,credentialSubject:{type:['AchievementSubject'],name:me().n,achievement:{type:['Achievement'],name:e.title,description:e.summary,criteria:{narrative:'Attended and completed the event, verified by check-in.'},tag:e.skills||[]}}};
  openModal(`<h2 id="mTitle">Open Badge file</h2><p class="muted" style="margin:8px 0 12px">An Open Badges 3.0 credential. In the live platform it is signed by UWL, so any badge wallet or employer can check it is genuine.</p><pre class="mono small" style="background:var(--surf);padding:12px;border-radius:10px;overflow:auto;max-height:300px">${esc(JSON.stringify(j,null,2))}</pre><button class="btn" data-act="close" style="margin-top:12px">Close</button>`)},
 qv:el=>{const [id,d]=split(el);const cur=S.qvMine[id]||0;const nv=Math.max(0,cur+ +d);const spent=qvSpent()-cur*cur+nv*nv;if(spent>QV_CREDITS){toast('Not enough credits left');return}S.qvMine[id]=nv;if(!nv)delete S.qvMine[id];save();projModal(id);if(parse().k==='showcase'||parse().k==='home')render(true)},
 calfeed:()=>{const url=`webcal://events.uwl.ac.uk/feed/${S.auth==='participant'?me().id:'all'}.ics`;openModal(`<h2 id="mTitle">Subscribe to UWL events</h2><p class="muted" style="margin:8px 0 14px">${S.auth==='participant'?`Your feed has the events you're going to, plus new events from ${plural(S.follow.length,'school or society','schools and societies')} you follow.`:'This feed has every public UWL event.'} It updates by itself in Outlook, Google Calendar and Apple Calendar.</p><div class="mono small" style="background:var(--surf);padding:12px;border-radius:10px;overflow-wrap:anywhere">${esc(url)}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn pri" data-act="copy" data-v="${esc(url)}">${ic('copy',16)} Copy link</button><button class="btn" data-act="close">Close</button></div>`)},
 propose:()=>{if(S.auth!=='participant'){S.ui.after='explore';save();go('signin');toast('Sign in to propose an event');return}openModal(`<h2 id="mTitle">Propose an event</h2><p class="muted" style="margin:6px 0 14px">Got an idea for a workshop, talk or social? Tell us. The events team replies within a week.</p><form id="propForm"><div class="field"><label for="prT">Event name</label><input id="prT" required></div><div class="grid g2"><div class="field"><label for="prY">Type</label><select id="prY">${Object.entries(D.types).map(([k,t])=>`<option value="${k}">${esc(t.n)}</option>`).join('')}</select></div><div class="field"><label for="prD">Preferred date</label><input id="prD" type="date" value="2027-03-10"></div></div><div class="grid g2"><div class="field"><label for="prH">Hosted by</label><input id="prH" placeholder="e.g. Computing Society"></div><div class="field"><label for="prS">Expected size</label><input id="prS" type="number" min="5" value="30"></div></div><div class="field"><label for="prX">What happens at it?</label><textarea id="prX" style="min-height:80px"></textarea></div><div style="display:flex;gap:8px"><button class="btn pri" type="submit">Send proposal</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`)},
 lumaimport:el=>lumaImportModal(el.dataset.v),
 lumado:el=>{const eid=el.dataset.v;const r=lumaRows($('#lumaCsv').value);if(r.err){toast(r.err);return}let add=0,skip=0;
  r.rows.forEach(x=>{let u=S.users.find(u=>(u.email&&u.email===x.em)||u.n.toLowerCase()===x.n.toLowerCase());
   if(!u){const dom=x.em.split('@')[1]||'';u={id:'u'+S.users.length,n:x.n,email:x.em,uni:/uwl\.ac\.uk$/.test(dom)?D.unis[0]:/brunel/.test(dom)?D.unis[1]:/kcl/.test(dom)?D.unis[2]:/westminster/.test(dom)?D.unis[3]:'Guest',sk:[],yr:'',first:true,course:''};S.users.push(u)}
   if(S.regs.some(g=>g.e===eid&&g.u===u.id)){skip++;return}S.regs.push({e:eid,u:u.id,st:x.st,c:'UWL-'+Math.random().toString(36).slice(2,6).toUpperCase(),at:now(),t:'standard',cs:false,src:'luma',in:x.in});add++});
  S.imports.unshift({e:eid,n:add,at:now()});closeModal();S.ui.appFilter='all';rerender();toast(`Imported ${plural(add,'guest')} from Luma${skip?` · ${skip} already registered, skipped`:''}. They get UWL tickets by email`)},
 volunteer:()=>toast('Prototype: sends a one-day check-in link. Volunteers need no account'),
 qans:el=>{const [eid,q]=split(el);S.qa[eid].find(x=>x.id===q).ans=true;rerender();toast('Marked as answered')},
 qhide:el=>{const [eid,q]=split(el);const x=S.qa[eid].find(x=>x.id===q);x.hid=!x.hid;rerender();toast(x.hid?'Hidden from the public':'Visible again')},
 ptoggle:el=>{const p=S.polls[el.dataset.v];p.live=!p.live;rerender();toast(p.live?'Poll reopened':'Poll closed')},
 jmode:el=>{const [eid,k]=split(el);EV(eid).jmode=k;rerender();toast('Judging method: '+{rubric:'rubric scores',pairwise:'head-to-head',combined:'both'}[k])},
 jview:el=>{const [eid,v]=split(el);S.ui.jview=S.ui.jview||{};S.ui.jview[eid]=v;rerender()},
 pick:el=>{const [eid,w,l]=split(el);(S.pairs[eid]=S.pairs[eid]||[]).push({a:w,b:l,w,j:ME_J});S.ui.pair[eid]=null;rerender();toast('Saved. Next pair')},
 pskip:el=>{const eid=el.dataset.v;const [a,b]=S.ui.pair[eid]||[];const ps=S.projects.filter(p=>p.e===eid&&p.status==='submitted'&&p.id!==a&&p.id!==b);if(ps.length>=2){const i=hash(a+b+Date.now())%ps.length;S.ui.pair[eid]=[ps[i].id,ps[(i+1)%ps.length].id]}rerender()},
 aifb:el=>{const k=parse();if(k.k==='workspace'&&$('#pT'))readProj(k.id);S.ui.aifb=el.dataset.v;rerender()},
 propok:el=>{const p=S.proposals.find(x=>x.id===el.dataset.v);const id='ev'+Date.now().toString(36);const st=p.date+'T17:00:00Z',en=p.date+'T19:00:00Z';
  S.events.push({id,title:p.title,type:p.type,host:D.schools.includes(p.host)?p.host:D.schools[0],start:st,end:en,venue:'To be confirmed',mode:'In person',price:0,cap:p.size,status:'draft',summary:p.desc.split('.')[0]+'.',about:p.desc+' Proposed by '+p.by+' ('+p.host+').',modules:{...(DEFMODS[p.type]||{feedback:true})},agenda:[],speakers:[],skills:[]});
  p.st='approved';p.ev=id;S.ui.mtab[id]='details';save();go('manage-'+id);toast(`Draft created. ${p.by.split(' ')[0]} has been emailed`)},
 propchg:el=>{const p=S.proposals.find(x=>x.id===el.dataset.v);p.st='changes';rerender();toast(`Asked ${p.by.split(' ')[0]} for more detail`)},
 propno:el=>{const p=S.proposals.find(x=>x.id===el.dataset.v);p.st='declined';rerender();toast('Declined. A polite email was sent')},
});
document.addEventListener('submit',e=>{const f=e.target;
  if(f.id==='qaForm'){const t=$('#qaIn').value.trim();if(!t)return;(S.qa[f.dataset.e]=S.qa[f.dataset.e]||[]).push({id:'q'+Date.now(),q:t,by:$('#qaAnon').checked?'Anonymous':me().n,v:0,ans:false,at:now(),mine:true});S.ui.qv=S.ui.qv||{};rerender();toast('Question posted')}
  else if(f.id==='pollForm'){const q=$('#pollQ').value.trim();const o=$('#pollO').value.split('\n').map(x=>x.trim()).filter(Boolean);if(!q||o.length<2){toast('Add a question and at least two options');return}S.polls[f.dataset.e]={q,opts:o.map(x=>[x,0]),live:true};Object.keys(S.pollVotes).forEach(k=>{if(k===f.dataset.e)delete S.pollVotes[k]});rerender();toast('Poll is live on the event page and big screen')}
  else if(f.id==='propForm'){const t=$('#prT').value.trim();if(!t){toast('Give your event a name');return}S.proposals.unshift({id:'pr'+Date.now(),title:t,type:$('#prY').value,host:$('#prH').value.trim()||'Independent',by:me().n,date:$('#prD').value||'2027-03-10',size:+$('#prS').value||30,desc:$('#prX').value.trim()||'No description yet.',st:'new',at:now()});closeModal();save();toast('Proposal sent. The events team will reply within a week')}
  else if(f.id==='annForm'&&$('#annMail')?.checked){const ev=f.dataset.e;const n=regsOf(ev,'approved').length;const a=(S.ann[ev]||[])[0];if(a&&now()-a.at<5000){const viaFree=S.mailToday+n<=MAIL_FREE;a.via=viaFree?'email via free tier':'email via UWL Microsoft 365';if(viaFree)S.mailToday+=n;rerender()}}
});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='netOpt'){S.netOptIn=t.checked;save();toast(t.checked?'You appear in networking directories':'Hidden from networking directories')}
  else if(t.id==='tPass'){S.passPublic=t.checked;save();toast(t.checked?'Passport is public':'Passport is private')}
  else if(t.id==='lumaFile'&&t.files[0]){const r=new FileReader();r.onload=()=>{$('#lumaCsv').value=r.result;$('#lumaPrev').innerHTML=lumaPreview(r.result,$('[data-act=lumado]').dataset.v)};r.readAsText(t.files[0])}
});
document.addEventListener('input',e=>{if(e.target.id==='lumaCsv')$('#lumaPrev').innerHTML=lumaPreview(e.target.value,$('[data-act=lumado]').dataset.v)});

/* ================= v6: clean premium redesign ================= */
const MON=t=>fd(t,{month:'short'});
const datebox=e=>`<span class="datebox" style="--c:${TY(e.type).c}"><b>${fd(Date.parse(e.start),{day:'numeric'})}</b><small>${MON(Date.parse(e.start))}</small></span>`;
const typeTag=e=>`<span class="tag type" style="--c:${TY(e.type).c}"><i></i>${esc(TY(e.type).n)}</span>`;

/* event artwork: one fine-line motif per kind of event, on the event's colour */
function genCover(e){const c=TY(e.type).c;let s=hash(e.id+e.title)||5;const r=()=>(s=s*16807%2147483647)/2147483647;let g='';const W=400,H=240;const st='fill="none" stroke="#fff" stroke-linecap="round"';
  switch(e.type){
  case 'hackathon':for(let y=0;y<7;y++)for(let x=0;x<12;x++){const v=r();if(v<.5)g+=`<rect x="${150+x*20}" y="${40+y*24}" width="12" height="12" rx="2.5" ${v<.1?'fill="#fff" opacity=".85"':`${st} stroke-width="1.2" opacity=".45"`}/>`}break;
  case 'workshop':for(let i=0;i<7;i++)g+=`<path d="M${150+i*16} 200 C ${210+i*16} ${120-i*8}, ${300+i*10} ${150-i*10}, ${380} ${60+i*6}" ${st} stroke-width="1.3" opacity="${(.25+i*.08).toFixed(2)}"/>`;break;
  case 'bootcamp':for(let i=0;i<6;i++)g+=`<line x1="${170+i*14}" y1="${190-i*24}" x2="370" y2="${190-i*24}" ${st} stroke-width="${i===5?3:1.3}" opacity="${(.3+i*.1).toFixed(2)}"/>`;break;
  case 'talk':for(let i=1;i<8;i++)g+=`<circle cx="330" cy="200" r="${i*24}" ${st} stroke-width="1.3" opacity="${(.7-i*.07).toFixed(2)}"/>`;g+='<circle cx="330" cy="200" r="8" fill="#fff"/>';break;
  case 'careers':for(let i=0;i<8;i++){const h=24+i*18;g+=`<rect x="${180+i*24}" y="${210-h}" width="14" height="${h}" rx="3" ${i===7?'fill="#fff"':`${st} stroke-width="1.3" opacity=".55"`}/>`}break;
  case 'competition':for(let i=0;i<5;i++)g+=`<path d="M${200+i*30} ${210} L${290} ${50+i*6} L${380-i*30} 210" ${st} stroke-width="1.3" opacity="${(.3+i*.12).toFixed(2)}"/>`;g+='<circle cx="290" cy="50" r="7" fill="#fff"/>';break;
  default:for(let i=0;i<14;i++)g+=`<circle cx="${(180+r()*200).toFixed(0)}" cy="${(30+r()*180).toFixed(0)}" r="${(6+r()*22).toFixed(0)}" ${st} stroke-width="1.3" opacity="${(.3+r()*.4).toFixed(2)}"/>`}
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><rect width="${W}" height="${H}" fill="${c}"/>${g}</svg>`}

function ecard(e){const g=going(e.id),left=Math.max(0,e.cap-g),r=S.auth==='participant'?myReg(e.id):null;
  return `<a class="ecard" href="#event-${e.id}"><div class="cv">${evCover(e)}${evLogo(e,'onc')}${r?`<span class="badge-s">${regTag(r)}</span>`:''}</div><div class="bd">
${typeTag(e)}<h3>${esc(e.title)}</h3><div class="when">${esc(fWhen(e))}</div><p class="muted small">${esc(e.summary)}</p>
<div class="ft"><span class="small">${esc(e.mode==='Online'?'Online':e.venue.split(',')[0])}</span>${isPast(e)?'<span class="note">Ended</span>':`<span class="note">${left?`${left} places left`:'Waitlist open'}</span>`}</div></div></a>`}

function arow(e){const g=going(e.id),left=Math.max(0,e.cap-g),r=S.auth==='participant'?myReg(e.id):null;
  return `<a class="arow" href="#event-${e.id}">${datebox(e)}<span class="ab">${typeTag(e)}<b>${esc(e.title)}</b><span class="note">${esc(fWhen(e))}, ${esc(e.mode==='Online'?'online':e.venue.split(',')[0])}</span></span><span class="as">${r?regTag(r):`<b class="small">${priceTxt(e)}</b><span class="note">${left?`${left} left`:'Waitlist'}</span>`}</span></a>`}

/* the term at a glance: every event this term on one line */
function termLine(){const evs=published().slice().sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));const t0=now();
  const startD=new Date(t0);startD.setUTCDate(1);startD.setUTCHours(0,0,0,0);const a=startD.getTime();
  const lastUp=evs.filter(e=>!isPast(e)).slice(-1)[0];const endD=new Date(lastUp?Date.parse(lastUp.start):t0+90*DAY);endD.setUTCMonth(endD.getUTCMonth()+1,1);endD.setUTCHours(0,0,0,0);const b=endD.getTime();
  const pos=t=>Math.max(0,Math.min(100,(t-a)/(b-a)*100));const inR=evs.filter(e=>Date.parse(e.start)>=a&&Date.parse(e.start)<b);
  const months=[];for(let d=new Date(a);d.getTime()<b;d.setUTCMonth(d.getUTCMonth()+1))months.push(d.getTime());
  const next=inR.find(e=>!isPast(e));let lastX=-9,lane=0;
  const dots=inR.map(e=>{const x=pos(Date.parse(e.start));lane=x-lastX<2.2?(lane+1)%3:0;lastX=x;const p=isPast(e);
    return `<a class="tdot ${p?'past':''} ${e===next?'next':''}" href="#event-${e.id}" style="left:${x.toFixed(2)}%;--c:${TY(e.type).c};--lane:${lane}" aria-label="${esc(e.title)}, ${esc(fWhen(e))}"><span class="tip"><b>${esc(e.title)}</b><small>${esc(fWhen(e))}</small></span></a>`}).join('');
  const types=[...new Set(inR.map(e=>e.type))];
  const anim=!termLine.done;termLine.done=true;return `<div class="term${anim?' anim':''}"><div class="term-h"><h2 class="h4">This term at a glance</h2><div class="term-key">${types.map(k=>`<span><i style="background:${TY(k).c}"></i>${esc(TY(k).n)}</span>`).join('')}</div></div>
<div class="term-track"><div class="term-line"></div><span class="term-now" style="left:${pos(t0).toFixed(2)}%"><span>Today</span></span>${dots}
${next?`<a class="term-next" href="#event-${next.id}" style="left:${Math.min(78,pos(Date.parse(next.start))).toFixed(2)}%"><small>Next up</small><b>${esc(next.title)}</b><span class="note">${esc(fWhen(next))}</span></a>`:''}</div>
<div class="term-axis">${months.map(m=>`<span style="left:${pos(m).toFixed(2)}%">${esc(fd(m,{month:'long'}))}</span>`).join('')}</div></div>`}

function vHome(){const up=upcoming();const f=EV('hack27');const counts={};published().forEach(e=>counts[e.type]=(counts[e.type]||0)+1);const signed=S.auth==='participant';
  return `<section class="h6"><div class="wrap">
<div class="h6-top"><div><h1>What’s on at UWL</h1><p class="lead">Workshops, hackathons, talks, bootcamps and careers events across the University of West London. Free for students and open to everyone.</p></div>
<form id="hSearch" class="h6-search" role="search"><label class="sr" for="hq">Search events</label>${ic('search',18)}<input id="hq" type="search" placeholder="Search events, topics or schools"><button class="btn pri sm" type="submit">Search</button></form></div>
${termLine()}</div></section>

<section class="band tight"><div class="wrap h6-grid">
<div><div class="sec-h"><h2>Coming up</h2><a class="small" href="#explore">All ${up.length} events</a></div><div class="agenda">${up.slice(0,6).map(arow).join('')}</div></div>
${f&&f.status==='published'?`<a class="feat6" href="#event-${f.id}"><div class="cv">${evCover(f)}${evLogo(f,'onc')}</div><div class="bd">${typeTag(f)}<h2>${esc(f.title)}</h2><p class="muted">${esc(f.summary)}</p>
<dl class="facts6"><div><dt>When</dt><dd>${esc(fWhen(f))}</dd></div><div><dt>Prizes</dt><dd>${esc(f.prize)}</dd></div><div><dt>Going</dt><dd>${going(f.id)} people</dd></div></dl><span class="btn pri">See the hackathon</span></div></a>`:''}
</div></section>
${homeExtras()}
<section class="band tight"><div class="wrap"><div class="sec-h"><h2>Browse by kind</h2></div>
<div class="kinds">${Object.entries(D.types).map(([k,t])=>`<button class="kind" data-act="gotype" data-v="${k}" style="--c:${t.c}"><i></i><b>${esc(t.n)}</b><span class="note">${plural(counts[k]||0,'event')}</span></button>`).join('')}</div></div></section>

<section class="band tight"><div class="wrap"><div class="sec-h"><div><h2>How it adds up</h2><p>Each event you attend goes on your profile, so employers see what you’ve learned and built.</p></div></div>
<ol class="steps6"><li><b>Learn</b><p>Workshops and bootcamps taught by staff, alumni and industry engineers. Certificates as you go.</p></li><li><b>Build</b><p>Hackathons and competitions. Team up across courses and ship projects that stay in the showcase.</p></li><li><b>Get hired</b><p>Meet employers at careers fairs, book chats, and share your skills passport when you choose.</p></li></ol></div></section>

<section class="band tight"><div class="wrap"><div class="sec-h"><h2>Built at UWL</h2><a class="small" href="#showcase">Open the showcase</a></div>
<div class="grid g3">${S.projects.filter(p=>p.status==='submitted'&&p.e==='hack27').slice(0,3).map(projCard).join('')}</div></div></section>

<section class="band tight"><div class="wrap"><div class="sec-h"><div><h2>Partners</h2><p>Organisations that sponsor, mentor, judge and hire.</p></div><button class="btn sm" data-act="partner">Partner with UWL</button></div>
<div class="sponsors">${D.partners.map(s=>`<div class="sponsor"><span class="sp-logo" style="background:${s.c};width:30px;height:30px;font-size:12px">${esc(ini(s.n))}</span>${esc(s.n)}</div>`).join('')}</div>
<div class="studio-cta"><div><h2 class="h3">Running an event at UWL?</h2><p class="muted">Staff, schools and societies create events, take registrations, check people in and run judging in UWL Events Studio.</p></div><a class="btn" href="#signin" data-act="studiosignin">Open Studio</a></div>
<p class="note" style="margin-top:20px">Prototype: events, people, partners and numbers are sample content.</p></div></section>`}

/* the ticket */
const passHtml=(u,e,r)=>`<div class="pass6" style="--c:${TY(e.type).c}"><div class="p6-top"><img src="assets/uwl-mark.svg" alt="" class="p6-mark"><span><b>UWL Events</b><small>${esc(TY(e.type).n)} ticket</small></span><span class="p6-date">${esc(fd(Date.parse(e.start),{day:'numeric',month:'short'}))}</span></div>
<div class="p6-body"><div class="p6-name">${esc(u.n)}</div><div class="p6-ev">${esc(e.title)}</div>
<dl class="p6-meta"><div><dt>Time</dt><dd>${esc(fTime(Date.parse(e.start)))}</dd></div><div><dt>Place</dt><dd>${esc(e.mode==='Online'?'Online':e.venue.split(',')[0])}</dd></div></dl></div>
<div class="p6-cut"></div><div class="p6-qr"><div class="qr">${qrSvg(r?.c||e.id)}</div><span class="p6-code">${esc(r?.c||'UWL-0000')}</span></div></div>`;
document.addEventListener('submit',ev=>{if(ev.target.id==='hSearch'){S.ui.q=$('#hq').value.trim();S.ui.fwhen='upcoming';save();go('explore')}});

/* ================= v7: student organisers + event images ================= */
const hostList=()=>[...D.schools,...D.societies];
const isOrg=()=>S.auth==='organiser'||S.auth==='student';
const scoped=()=>S.events.filter(e=>S.scope==='all'||e.host===S.scope||e.cohost===S.scope);

/* artwork: an uploaded banner wins over the generated cover */
function evCover(e){return e.banner?`<img class="banner" src="${e.banner}" alt="">`:genCover(e)}
const evLogo=(e,cls='')=>e.logo?`<img class="evlogo ${cls}" src="${e.logo}" alt="${esc(e.title)} logo">`:'';

/* shrink a picked image in the browser before storing it */
function readImg(file,max,type){return new Promise((ok,no)=>{
  if(!file)return no('');if(!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type))return no('Choose a JPG, PNG, WebP or SVG image.');if(file.size>8e6)return no('That image is over 8 MB. Choose a smaller one.');
  const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const w=im.naturalWidth||max,h=im.naturalHeight||max;const k=Math.min(1,max/Math.max(w,h));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const x=c.getContext('2d');if(type==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);ok({url:c.toDataURL(type,.84),w,h})};im.onerror=()=>no('That file could not be opened as an image.');im.src=fr.result};fr.onerror=()=>no('That file could not be read.');fr.readAsDataURL(file)})}

function mediaFields(src,o){return `<div class="media6">
<div class="mf"><span class="mf-l" id="${src}BanL">Banner</span><div class="mf-ban">${o.banner?`<img src="${o.banner}" alt="Banner preview">`:`<span class="note">No banner yet. Events without one get a generated cover in the event's colour.</span>`}</div>
<div class="mf-a"><label class="btn sm" for="${src}Ban">${o.banner?'Replace banner':'Upload banner'}</label><input type="file" id="${src}Ban" class="sr" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-labelledby="${src}BanL">${o.banner?`<button type="button" class="btn sm" data-act="imgdel" data-v="${src}|banner">Remove</button>`:''}<span class="hint">Wide image, ideally 1600 × 900 px. It's cropped to fit cards and the event page.</span></div></div>
<div class="mf"><span class="mf-l" id="${src}LogoL">Logo</span><div class="mf-logo">${o.logo?`<img src="${o.logo}" alt="Logo preview">`:`<span class="note">None</span>`}</div>
<div class="mf-a"><label class="btn sm" for="${src}Logo">${o.logo?'Replace logo':'Upload logo'}</label><input type="file" id="${src}Logo" class="sr" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-labelledby="${src}LogoL">${o.logo?`<button type="button" class="btn sm" data-act="imgdel" data-v="${src}|logo">Remove</button>`:''}<span class="hint">Square, transparent PNG or SVG works best.</span></div></div></div>`}

/* approval flow for student-run events */
function reviewBanner(e){const stu=S.auth==='student';
  if(e.review&&S.scope==='all')return `<div class="rev6">${ic('send',18)}<div class="grow"><b>Waiting for approval</b><div class="note">Submitted by ${esc(e.host)}. Check the details, then publish it or send it back with a note.</div></div><button class="btn sm" data-act="revback" data-v="${e.id}">Ask for changes</button><button class="btn pri sm" data-act="revok" data-v="${e.id}">Approve and publish</button></div>`;
  if(e.review&&stu)return `<div class="rev6">${ic('clock',18)}<div class="grow"><b>Sent for approval</b><div class="note">The UWL Events team usually replies within two working days. You can keep editing while you wait.</div></div></div>`;
  if(stu&&e.status==='draft'&&!e.review)return `<div class="rev6 soft">${ic('tool',18)}<div class="grow"><b>Draft</b><div class="note">${e.changes?`The UWL Events team asked for changes: “${esc(e.changes)}”`:'Student events are checked by the UWL Events team before they go live.'}</div></div><button class="btn pri sm" data-act="revsend" data-v="${e.id}">Submit for approval</button></div>`;
  return ''}

function studentWho(){return {n:me().n,s:'Student organiser · '+S.scope}}

const imgKey=src=>src==='w'?S.ui.wiz:S.ui.ed;
Object.assign(ACT,{
 orgstudent:()=>{S.auth='student';S.scope='Computing Society';save();go('studio');toast('Opened Studio as a Computing Society organiser')},
 imgdel:el=>{const [src,k]=el.dataset.v.split('|');src==='w'?readWiz():readDetails();delete imgKey(src)[k];rerender()},
 revsend:el=>{const e=EV(el.dataset.v);e.review=true;delete e.changes;if(S.ui.ed&&S.ui.ed.id===e.id){S.ui.ed.review=true;delete S.ui.ed.changes}rerender();toast('Sent to the UWL Events team for approval')},
 revok:el=>{const e=EV(el.dataset.v);e.review=false;e.status='published';if(S.ui.ed&&S.ui.ed.id===e.id){S.ui.ed.review=false;S.ui.ed.status='published'}rerender();toast(`Published. ${e.host} has been emailed`)},
 revback:el=>{const e=EV(el.dataset.v);openModal(`<h2 id="mTitle">Ask for changes</h2><p class="muted" style="margin:6px 0 14px">${esc(e.host)} gets this note by email and sees it on the event.</p><div class="field"><label for="revNote">What needs changing?</label><textarea id="revNote" style="min-height:100px">Please add a room booking reference and a second organiser's contact.</textarea></div><div style="display:flex;gap:8px"><button class="btn pri" data-act="revbackgo" data-v="${e.id}">Send note</button><button class="btn" data-act="close">Cancel</button></div>`)},
 revbackgo:el=>{const e=EV(el.dataset.v);e.review=false;e.changes=$('#revNote').value.trim()||'Please review the details.';if(S.ui.ed&&S.ui.ed.id===e.id){S.ui.ed.review=false;S.ui.ed.changes=e.changes}closeModal();rerender();toast('Note sent to '+e.host)},
});
document.addEventListener('change',async ev=>{const t=ev.target;const m=/^(w|d)(Ban|Logo)$/.exec(t.id||'');if(!m||!t.files[0])return;const [,src,kind]=m;
  try{const r=await readImg(t.files[0],kind==='Ban'?1600:360,kind==='Ban'?'image/jpeg':'image/png');src==='w'?readWiz():readDetails();const o=imgKey(src);if(!o)return;o[kind==='Ban'?'banner':'logo']=r.url;rerender();
    toast(kind==='Ban'&&r.w<1000?'Banner added. It\'s quite small, so it may look soft on big screens':kind==='Ban'?'Banner added':'Logo added')}
  catch(err){if(err)toast(err)}});

$('#menuBtn').onclick=()=>$('#side').classList.toggle('on');
render();
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document.body,{childList:true,subtree:true});

}
