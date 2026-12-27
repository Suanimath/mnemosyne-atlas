'use strict';
const $ = s => document.querySelector(s);
const board = $('#board'), world = $('#world'), drawer = $('#drawer'), article = $('article');
const num = n => String(n+1).padStart(2,'0');
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const rings = rs => rs.map(r=>'<circle r="'+r+'"/>').join('');
const rays = (n,start,length) => repeat(n,i=>`<path transform="rotate(${360*i/n})" d="M0 ${start}v${length(i)}"/>`);
$('#compass').innerHTML = `<g stroke-width=".75">${rings([18,24,26])}${rays(64,20,i=>i%4?2:7)}
 ${repeat(8,i=>`<g transform="rotate(${i*45})"><path d="M-4 4 0 ${i%2?21:31} 4 4" fill="#242019"/><path fill="currentColor" d="M0 4v${i%2?17:27}L4 4Z"/></g>`)}
 <circle r="6" fill="#201d18"/><path d="M0 -4 2 0 0 4 -2 0Z" fill="currentColor"/></g>`;
$('#sky').innerHTML = `${rings([192,272,278,301,447,453])}${rays(180,281,i=>i%5?5:14)}
<g stroke-dasharray="2 7">${rings([185,328,436])}<path d="M-585 0h1170M0 -585v1170M-440 -440 440 440M-440 440 440 -440"/></g>
<g opacity=".7">${repeat(12,i=>`<g transform="rotate(${i*30})"><path d="M0 192v255"/><circle cy="301" r="4"/><path d="M-8 447h16M0 437v20"/></g>`)}</g>`;
const sample = type => `<svg class="sample ${type}" aria-hidden="true" viewBox="0 0 46 18"><path class="wire" d="M1 9h44"/><path d="M23 5l4 4-4 4-4-4Z" fill="#201d18"/></svg>`;
const art = i => `<span class="plate" style="--x:${i%2*100}%;--y:${Math.floor(i/2)*50}%"></span>`;
const meta = i => `<span class="meta">Nº ${num(i)}<i></i>${records[i].field}</span>`;
const tag = i => `<button data-atom="${i}" class="tag">${i<0?'全部':atoms[i]}</button>`;
$('#legend').innerHTML = Object.entries(types).map(([key,[name,alias]])=>
  `<button data-type="${key}" aria-pressed="true" title="切换${name} / ${alias}">${sample(key)}${name}</button>`).join('');
$('#atoms').innerHTML = tag(-1)+atoms.map((_,i)=>tag(i)).join('');
$('#cards').innerHTML = records.map((r,i)=>`<button class="card" data-card="${i}" aria-label="${r.title} · ${r.author}">${art(i)}<span class="pin"></span>${meta(i)}<strong>${r.title}</strong><em>${r.latin}</em></button>`).join('');
$('#threads').innerHTML = relations.map(([a,b,t,title],i)=>
  `<g role="button" aria-label="${types[t][0]} · ${title}" tabindex="0" data-line="${i}" class="thread ${t}"><title>${types[t][0]} · ${title}</title>
  <path class="wire"/><path class="hit"/><circle r="4" fill="#241c15"/><circle r="4" fill="#241c15"/>
  <g class="marker"><circle r="16" stroke="none" fill="transparent"/><path class="jewel" d="M0 -9 9 0 0 9 -9 0Z" fill="#191715"/><path fill="currentColor" d="M0 -3 3 0 0 3 -3 0Z"/></g></g>`).join('');
const cards = [...document.querySelectorAll('.card')], lines = [...document.querySelectorAll('.thread')];
const off = new Set();
let active=-1, selected=null, depth=1, lastFocus=null;
function highlight(){
  const matches=i=>active<0||records[i].ids.includes(active);
  document.querySelectorAll('.tag').forEach(el=>el.setAttribute('aria-pressed', +el.dataset.atom===active));
  cards.forEach((el,i)=>{
    el.classList.toggle('dim',!matches(i));
    el.classList.toggle('resonant',active>=0&&matches(i));
    el.classList.toggle('selected',selected===el);
  });
  lines.forEach((el,i)=>{
    const [a,b,t]=relations[i], bright=matches(a)&&matches(b);
    el.style.display=off.has(t)?'none':'';
    el.classList.toggle('dim',!bright);
    el.classList.toggle('resonant',active>=0&&bright);
    el.classList.toggle('selected',selected===el);
  });
  document.querySelectorAll('#legend button').forEach(el=>el.setAttribute('aria-pressed',!off.has(el.dataset.type)));
  $('#status').textContent=(active<0?'全部':atoms[active])+'，共'+cards.filter((_,i)=>matches(i)).length+'张档案';
}

// World coordinates use card centers. All lines intersect the actual rectangular edges.
let pos=[], base=1, scale=1, x=0, y=0, width, height, portrait;
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
function renderView(){
  world.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  $('#percent').textContent=Math.round(100*scale/base)+'%';
  $('#minus').disabled=scale<=base*.25;
  $('#plus').disabled=scale>=base*4;
}
function drawLine(i){
  const [a,b]=relations[i], line=lines[i];
  const [ax,ay]=pos[a], [bx,by]=pos[b];
  const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||1;
  const bend=[-30,-18,11,23,-34,92,-92][i];
  const cx=(ax+bx)/2-bend*dy/d, cy=(ay+by)/2+bend*dx/d;
  function edge(px,py){
    const u=cx-px,v=cy-py,k=1/Math.max(Math.abs(u)/126,Math.abs(v)/111,0.001);
    return [px+u*k,py+v*k];
  }
  const [sx,sy]=edge(ax,ay), [ex,ey]=edge(bx,by);
  line.querySelector('.marker circle').setAttribute('r',portrait?26:16);
  const path=`M${sx} ${sy}Q${cx} ${cy} ${ex} ${ey}`;
  line.children[1].setAttribute('d',path);
  line.children[2].setAttribute('d',path);
  line.children[3].setAttribute('transform',`translate(${sx} ${sy})`);
  line.children[4].setAttribute('transform',`translate(${ex} ${ey})`);
  line.lastElementChild.setAttribute('transform',`translate(${(sx+2*cx+ex)/4} ${(sy+2*cy+ey)/4})`);
}
function moveCard(i){
  const [px,py]=pos[i];
  cards[i].style.transform=`translate(${px-126}px,${py-111}px)`;
}
function arrange(){
  const w=board.clientWidth,h=board.clientHeight;
  const vertical=w/h<1.21;
  if(w===width&&h===height)return;
  const reset=!pos.length||portrait!==vertical;
  portrait=vertical;width=w;height=h;
  base=Math.min((w-24)/(portrait?632:1170),(h-60)/(portrait?899:605));
  const spread=clamp(w/base/1190,1,1.22);
  const layout=portrait?[[-162,-316],[162,-302],[-162,297],[-162,-10],[162,0],[162,311]]:
   [[-434,-112],[-33,-176],[-370,176],[46,133],[379,-137],[438,159]].map(([px,py])=>[px*spread,py]);
  if(reset) pos=layout;
  else pos=layout.map(([px,py],i)=>cards[i].moved?pos[i]:[px,py]);
  if(reset) cards.forEach(c=>c.moved=false);
  cards.forEach((_,i)=>moveCard(i));
  lines.forEach((_,i)=>drawLine(i));
  fit();
}
function fit(){
  const xs=pos.map(p=>p[0]),ys=pos.map(p=>p[1]);
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  scale=Math.min(base,(width-28)/(r-l+258),(height-66)/(b-t+225));
  x=(width-(l+r)*scale)/2; y=(height-40-(t+b)*scale)/2;
  renderView();
}
function zoom(target,px=width/2,py=height/2){
  const s=clamp(target,base*.25,base*4);
  x=px-(px-x)*s/scale; y=py-(py-y)*s/scale;scale=s;renderView();
}
$('#fit').onclick=fit;
$('#percent').onclick=()=>zoom(base);
$('#minus').onclick=()=>zoom(scale/1.2);
$('#plus').onclick=()=>zoom(scale*1.2);
$('#reset').onclick=()=>{closePanel();pos=[];width=0;off.clear();active=-1;arrange();highlight();$('#atoms').scrollLeft=0;};
new ResizeObserver(arrange).observe(board);
arrange();
highlight();

const pointers=new Map();
let drag=null;
function local(e){
  const r=board.getBoundingClientRect();
  return [e.clientX-r.left,e.clientY-r.top];
}
function pinch(){
  const [[u,v],[s,t]]=pointers.values();
  return [(u+s)/2,(v+t)/2,Math.hypot(s-u,t-v)||1];
}
board.addEventListener('wheel',e=>{
  e.preventDefault();
  zoom(scale*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-180,180)*.002),...local(e));
},{passive:false});
board.onpointerdown=e=>{
  if(e.button!==0)return;
  const [px,py]=local(e);
  pointers.set(e.pointerId,[px,py]);
  board.setPointerCapture(e.pointerId);
  if(pointers.size>1){drag={pinch:pinch(),moved:true};return;}
  const el=e.target.closest('.card,.thread');
  drag={px,py,el,card:el?.classList.contains('card')?+el.dataset.card:-1};
};
board.onpointermove=e=>{
  if(!drag||!pointers.has(e.pointerId))return;
  const [px,py]=local(e);
  pointers.set(e.pointerId,[px,py]);
  if(drag.pinch){
    if(pointers.size<2)return;
    const [mx,my,dist]=drag.pinch,[nx,ny,next]=pinch();
    x+=nx-mx;y+=ny-my;zoom(scale*next/dist,nx,ny);
    drag.pinch=[nx,ny,next];return;
  }
  const dx=px-drag.px,dy=py-drag.py,i=drag.card;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;drag.px=px;drag.py=py;
  board.classList.add('dragging');
  if(i<0){x+=dx;y+=dy;renderView();return;}
  if(!cards[i].classList.contains("moving")){cards[i].style.zIndex=++depth;cards[i].classList.add("moving");}
  cards[i].moved=true;
  pos[i][0]+=dx/scale;pos[i][1]+=dy/scale;
  moveCard(i);
  relations.forEach(([a,b],j)=>{if(a===i||b===i)drawLine(j);});
};
board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
  if(!pointers.delete(e.pointerId)||pointers.size)return;
  board.classList.remove('dragging');
  cards.forEach(c=>c.classList.remove('moving'));
  if(!drag?.moved&&e.type==='pointerup'){
    if(drag.el)openPanel(drag.el);
    else closePanel();
  }
  drag=null;
};
board.addEventListener('click',e=>{
  if(!e.detail&&e.target.closest('.card,.thread'))openPanel(e.target.closest('.card,.thread'));
});
$('#threads').onkeydown=e=>{
  if(['Enter',' '].includes(e.key)){e.preventDefault();openPanel(e.target.closest('.thread'));}
};

const diagrams=[
  rings([5,18,31,44])+'<path d="M-60 0H60M0 -44V44M22 -22 0 0h9M0 0v-9"/>',
  repeat(5,i=>`<circle r="${9+i*5}" cx="${i*18-38}" cy="${20-i*8}"/>`),
  '<path d="M-64 -24 64 24H-64L64 -24ZM0 -40V40"/>'+rings([5,29]),
  '<path d="M-60 35 0 -33 60 35ZM-60 -35 0 33 60 -35Z"/>'+rings([7,22]),
  repeat(4,i=>`<path d="M-66 ${i*18-25}l14 -11 21 18 15 -10h62" transform="translate(${i*8} 0)"/>`),
  repeat(3,i=>`<path d="M-66 0q11 -36 22 0t22 0 22 0 22 0 22 0 22 0" transform="translate(0 ${i*16-16})"/>`)+'<path d="M12 -42V42" stroke="#b44936" stroke-width="3"/>'
];
const link=(url,caption)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${caption} ↗</a>`;
const endpoint=i=>`<button class="endpoint" data-open="${i}">${art(i)}${records[i].title}<span>↗</span></button>`;
function openPanel(el){
  lastFocus=el;
  selected=el;
  const guide=el===$('#guide');
  $('#panel-title').innerHTML=guide?'图集导览<small>Mnemosyne Atlas</small>':'间隔批注<small>Zwischenraum</small>';
  if(guide){
    article.innerHTML=`<h2>观念史与跨媒介形式</h2>
    <p>瓦尔堡将图像钉在黑布上，让相隔几个世纪的作品互相照亮。借用洛夫乔伊的“单元观念”，这张展板把思想片段和形式母题编进同一份索引。</p>
    <h3>从一个原子开始</h3>
    <p>试选“目的论复归”，看看哪些档案同时亮起。再点选两张卡片之间的线或菱形，阅读它们的相似与分歧。</p>
    <div class="tags">${tag(0)}${tag(7)}</div>
    <h3>关系图例</h3>
    ${Object.entries(types).map(([t,[name,alias,,desc]])=>`<p>${sample(t)}${name} / ${alias}<br>${desc}</p>`).join('')}
    <h3>操作展板</h3>
    <p>点击卡片打开档案，拖动卡片改变排列。拖动空白处平移，用滚轮或双指缩放。点击顶部图例可单独隐藏或显示一类连线。</p>
    <p>选择“全部”取消筛选。底部取景框可找回全部卡片，回转箭头恢复初始展板。按 Esc 退出批注或筛选。</p>
    <h3>编目说明</h3><p>原子归类和连线是策展解读。卡片插图为 AI 生成的仿版画，几何图式为形式示意。各条目下的出处链接可供核对。</p>`;
  }else if(el.dataset.card!=null){
    const i=+el.dataset.card,r=records[i];
    article.innerHTML=`${meta(i)}<h2>${r.title}</h2><em>${r.author} · ${r.latin}</em>
      <h3>原典切片</h3><blockquote>${r.excerpt}</blockquote>${link(r.url,r.source)}
      <figure><svg viewBox="-80 -46 160 92">${diagrams[i]}</svg><figcaption>FIG. ${num(i)}<br>${r.figure}</figcaption></figure>
      <p>${r.note}</p><h3>单元原子</h3><div class="tags">${r.ids.map(tag).join('')}</div>
      <h3>关联批注</h3>${relations.map(([a,b,t,heading],j)=>a===i||b===i?`<button class="endpoint" data-relation="${j}">${sample(t)}${heading}<span>↗</span></button>`:'').join('')}`;
  }else{
    const i=+el.dataset.line,[a,b,t,title,note,url]=relations[i];
    const common=records[a].ids.filter(n=>records[b].ids.includes(n));
    article.innerHTML=`<div class="meta">REL. ${num(i)}<i></i>${types[t][0]} / ${types[t][1]}${sample(t)}</div>
    <h2>${title}</h2><em>${types[t][2]}</em>
    ${endpoint(a)}${endpoint(b)}<h3>策展短评</h3><p>${note}</p>
    ${url?link(url,'马克思《资本论》第一卷第二版跋'):''}
    ${common.length?`<h3>共振原子</h3><div class="tags">${common.map(tag).join('')}</div>`:''}`;
  }
  drawer.inert=false;drawer.classList.add('open');article.scrollTop=0;
  $('#close').focus({preventScroll:true});highlight();
}
function closePanel(){
  if(drawer.inert)return;
  drawer.classList.remove('open');drawer.inert=true;selected=null;
  lastFocus?.focus({preventScroll:true});highlight();
}
function choose(i){
  active=i===active?-1:i;
  closePanel();highlight();
  const btn=$('#atoms [aria-pressed=true]');
  btn.scrollIntoView({block:'nearest',inline:'nearest'});
  btn.focus({preventScroll:true});
}
$('#legend').onclick=e=>{
  const el=e.target.closest('button');if(!el)return;
  const t=el.dataset.type;
  if(selected?.classList.contains(t))closePanel();
  off.has(t)?off.delete(t):off.add(t);highlight();
};
$('#guide').onclick=()=>openPanel($('#guide'));
$('#close').onclick=closePanel;
$('#atoms').onclick=article.onclick=e=>{
  const target=e.target.closest('button');if(!target)return;
  const {atom,open,relation}=target.dataset;
  if(atom!=null)choose(+atom);
  if(open!=null)openPanel(cards[+open]);
  if(relation!=null)openPanel(lines[+relation]);
};
document.addEventListener('keydown',e=>{
  if(e.key==='Tab'&&!drawer.inert){
    const controls=drawer.querySelectorAll('button,a');
    const first=controls[0],last=controls[controls.length-1];
    if(!drawer.contains(document.activeElement)||(e.shiftKey?document.activeElement===first:document.activeElement===last)){
      e.preventDefault();
      (e.shiftKey?last:first).focus();
    }
  }
  if(e.key==='Escape'){
    if(!drawer.inert)closePanel();
    else if(active>=0)choose(-1);
  }
});
