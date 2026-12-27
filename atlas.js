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
const catalog=[ideaRecords,cultureRecords,timeRecords],edges=[ideaRelations,cultureRelations,timeRelations];
const titles=['观念史与跨媒介形式','文化与记忆','时间的形状'];
const routes=['#ideas','#culture','#time'];
const currentBoard=()=>Math.max(0,routes.indexOf(location.hash));
let volume,culture,time,records,relations,cards,lines,halfWidth,halfHeight;
const art = i => records[i]?.image
  ? `<span class="plate uploaded" style="background-image:url(${records[i].image})"></span>`
  : i>=(culture?11:6) ? '<span class="plate etching" style="--x:100%;--y:100%"></span>' : culture
  ? `<span class="plate etching" style="--x:${i%3*50}%;--y:${Math.floor(i/3)*100/3}%"></span>`
  : `<span class="plate" style="--x:${i%2*100}%;--y:${Math.floor(i/2)*50}%"></span>`;
const cardNumber=i=>i<(culture?11:6)?num(i+[0,6,17][volume]):('ABC'[volume]+num(i));
const meta = i => `<span class="meta">Nº ${cardNumber(i)}<i></i>${records[i].field}</span>`;
function cardBody(r,i){
  if(!culture)return `${meta(i)}<strong>${r.title}</strong><em>${r.latin}</em>`;
  return `<strong class="${r.title.length>10?'long':''}">${r.title}</strong>
    <span class="meta">Nº ${cardNumber(i)}<i></i><em>${r.author}</em></span>`;
}
const tag = i => `<button data-atom="${i}" class="tag">${i<0?'全部':atoms[i]}</button>`;
$('#legend').innerHTML = Object.entries(types).map(([key,[name,alias]])=>
  `<button data-type="${key}" aria-pressed="true" title="切换${name} / ${alias}">${sample(key)}${name}</button>`).join('');
const savedViews = new Map();
function mount(next, filter) {
  closePanel();
  if (cards) {
    savedViews.set(volume,{pos,scale,x,y,width,height,active,moved:cards.map(c=>c.moved)});
  }
  document.body.classList.remove('rearranged');
  volume=next;
  culture=volume===1;
  time=volume===2;
  records=catalog[volume];
  relations=edges[volume];
  document.body.classList.toggle('time',time);
  document.body.classList.toggle('culture',culture);
  document.title='Ideenkonstellation · '+titles[volume];
  document.querySelectorAll('#volumes a').forEach((a,i)=>a.setAttribute('aria-current',i===volume?'page':'false'));
  const ids=atoms.map((_,i)=>i).filter(i=>records.some(r=>r.ids.includes(i)));
  const prev=savedViews.get(volume);
  active=filter??(ids.includes(active)?active:prev?.active===12?-1:prev?.active??-1);
  document.body.classList.toggle('many-atoms',ids.length>13||ids.some(id=>atoms[id].length>6));
  $('#atoms').innerHTML=tag(-1)+ids.map(tag).join('');
  $('#atoms').scrollLeft=0;
$('#cards').innerHTML = records.map((r,i)=>`<button class="card" data-card="${i}" aria-label="${r.title} · ${r.author}">${art(i)}<span class="pin"></span>${cardBody(r,i)}</button>`).join('');
$('#threads').innerHTML = relations.map(([a,b,t,title],i)=>
  `<g role="button" aria-label="${types[t][0]} · ${title}" tabindex="0" data-line="${i}" class="thread ${t}"><title>${types[t][0]} · ${title}</title>
  <path class="wire"/><path class="hit"/><circle r="4" fill="#241c15"/><circle r="4" fill="#241c15"/>
  <g class="marker"><circle r="16" stroke="none" fill="transparent"/><path class="jewel" d="M0 -9 9 0 0 9 -9 0Z" fill="#191715"/><path fill="currentColor" d="M0 -3 3 0 0 3 -3 0Z"/></g></g>`).join('');
  cards = [...document.querySelectorAll('.card')];
  lines = [...document.querySelectorAll('.thread')];
  width=0;pos=[];
  if(prev&&prev.pos.length===records.length&&prev.width===board.clientWidth&&prev.height===board.clientHeight){
    pos=prev.pos;
    cards.forEach((c,i)=>c.moved=prev.moved[i]);
  }
  arrange();
  if(prev&&prev.pos.length===records.length&&prev.width===width&&prev.height===height){
    scale=prev.scale;x=prev.x;y=prev.y;renderView();
  }
  highlight();
  if(active>=0)$('#atoms [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
}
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
  const bends = time ? [-14,16,12,-12,20,-18,14] : culture ? [12,-14,-15,portrait?-18:108,8,-10,16,-13,10,18] : [-30,-18,11,23,-34,92,-92];
  const bend=bends[i]||0;
  const cx=(ax+bx)/2-bend*dy/d, cy=(ay+by)/2+bend*dx/d;
  function edge(px,py){
    const u=cx-px,v=cy-py,k=1/Math.max(Math.abs(u)/halfWidth,Math.abs(v)/halfHeight,0.001);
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
  cards[i].style.transform=`translate(${px-halfWidth}px,${py-halfHeight}px)`;
}
function arrange(){
  const w=board.clientWidth,h=board.clientHeight;
  const vertical=w/h<(culture?1.02:1.21);
  if(w===width&&h===height)return;
  const reset=!pos.length||portrait!==vertical;
  portrait=vertical;width=w;height=h;
  board.classList.toggle('tall',portrait);
  halfWidth=cards[0].offsetWidth/2;
  halfHeight=cards[0].offsetHeight/2;
  let layout;
  if(culture){
    // Two chains meet at Warburg. The three views of kingship form a triangle.
    layout=portrait?
      [[174,0],[161,-208],[-168,0],[-161,-206],[-172,-420],[165,-420],[-169,419],[169,419],[0,626],[-172,214],[162,214]]:
      [[91,0],[71,-248],[-247,14],[-601,-8],[-614,-263],[-268,-239],[455,-227],[476,233],[622,1],[-423,239],[-27,252]];
    const fitScale=Math.min((w-26)/(portrait?632:1564),(h-(portrait?78:60))/(portrait?1210:733));
    const spread=clamp(w/fitScale/(portrait?670:1590),1,portrait?1.13:1.24);
    layout=layout.map(([px,py])=>[px*spread,py]);
    base=fitScale;
  }else{
  base=Math.min((w-24)/(portrait?632:1170),(h-60)/(portrait?899:605));
  const spread=clamp(w/base/1190,1,1.22);
  layout=portrait&&time?[[-162,-316],[-173,0],[162,-302],[162,-10],[-162,297],[162,311]]:portrait?[[-162,-316],[162,-302],[-162,297],[-162,-10],[162,0],[162,311]]:
   [[-434,-112],[-33,-176],[-370,176],[46,133],[379,-137],[438,159]].map(([px,py])=>[px*spread,py]);
  }
  const custom=window.atlasLayout?.[volume]?.[Number(portrait)];
  const count=layout.length;
  while(layout.length<records.length){
    const j=layout.length-count, cols=portrait?2:3;
    layout.push([(j%cols-(cols-1)/2)*348, Math.max(...layout.slice(0,count).map(pt=>pt[1]))+(1+Math.floor(j/cols))*288]);
  }
  if(custom)layout=layout.map((point,i)=>custom[i]||point);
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
  scale=Math.min(base,(width-28)/(r-l+halfWidth*2+6),(height-66)/(b-t+halfHeight*2+3));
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
$('#reset').onclick=()=>{document.body.classList.remove('rearranged');closePanel();pos=[];width=0;off.clear();active=-1;arrange();highlight();$('#atoms').scrollLeft=0;};
window.addEventListener('hashchange',()=>{
  const next=currentBoard();
  if(next!==volume)mount(next);
});
mount(currentBoard());
new ResizeObserver(arrange).observe(board);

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
  if(drag?.moved&&drag.card>=0)document.body.classList.add('rearranged');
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
const cultureDiagrams = [
  '<path d="M-62 -32h40v30h-40zM-12 -32h23v52h-23zM23 -15h39v47H23zM-55 12h27v20h-27z"/>',
  '<path d="M-70 0h48M18 0h52M13 -42 -13 4h18l-16 38L17 -5H0Z"/>',
  repeat(7,i=>`<circle r="6" cx="${i*15-55}" cy="${i===6?-26:12}"/>`)+'<circle cx="35" cy="-26" r="14"/>',
  '<path d="M-68 15H68M-48 15a48 48 0 0196 0M-38 15a38 38 0 0176 0M-60 24H60M-41 32H41"/>',
  '<path d="M-65 34v-66H65v66zM-22 -32v26m0 12v28M22 -32v26m0 12v28M-51 0H51" stroke-dasharray="65 1"/>'+repeat(3,i=>`<circle cx="${i*44-44}" r="5"/>`),
  '<path d="M-70 -30Q-30 -30 0 0T70 30M-70 30Q-30 30 0 0T70 -30M-70 0H70"/>'+rings([6,17]),
  repeat(3,i=>`<circle r="${i*10+5}" cx="-30"/><circle r="${i*10+5}" cx="30"/>`)+'<path d="M-30 0H30"/>',
  '<circle r="36" cx="-19"/><circle r="36" cx="19"/><path d="M0 -42V42M-55 0H55"/>',
  '<path d="M0 38V-30M0 16Q-44 19 -48 -12Q-12 -16 0 16M0 0Q8 -32 46 -30Q41 0 0 0Z"/>'+rings([38]),
  '<path d="M-70 0H-45l6 -10 9 20 9 -40 11 60L0 0H70M0 -36V36" />',
  repeat(3,i=>`<path d="M-60 ${i*23-23}l60 -19 60 19 -60 19Z"/>`)
];
const link=(url,caption)=>!url?(caption?`<p>${caption}</p>`:''):`<a href="${url}" target="_blank" rel="noopener noreferrer">${caption} ↗</a>`;
const timeDiagrams=[
  '<g transform="translate(-40 0)">'+rings([5,10,16,23])+'</g><g transform="translate(40 0)">'+rings([4,12,23])+'</g><path d="M-17 0H17" stroke-dasharray="3 4"/>',
  repeat(5,i=>`<path transform="translate(${(i-2)*25} -17)" d="M-12 0 0 -19 12 0 0 19Z"/>`)+'<path d="M-55 13V33H55V13M49 19 55 13 61 19"/>',
  '<path d="M-63 -32H55V18H-63Z M-47 -16H67V34H-47Z M-14 -32 -5 -8 -13 -2 2 18 M22 -16 15 5 28 19 26 34"/>',
  '<g transform="translate(-40 0)">'+repeat(7,i=>`<path transform="rotate(${i*360/7})" d="M0 0 C-30 -40 18 -43 0 0"/>`)+'</g>'+repeat(5,i=>`<path d="M9 ${i*12-24}h${i===4?35:56}"/>`),
  rings([7,32,36])+rays(6,7,()=>25)+'<path d="M18 -9 65 -33 54 -34M65 -33 60 -23"/>',
  '<path d="M-65 0H65L55 -8 M65 0 55 8 M58 -7Q0 -64 -58 -7L-46 -8M-58 -7 -58 -18"/>'+repeat(5,i=>`<circle cx="${i*26-55}" r="4"/>`)
];
const figures=[diagrams,cultureDiagrams,timeDiagrams];
// Each comparison appears at both ends, independently of the local line filters.
const comparisons=[
  [1,10,0,0,'潘诺夫斯基在《图像学研究》中专章讨论佛罗伦萨和意大利北部的新柏拉图主义。回到普罗提诺，再看古代哲学怎样进入文艺复兴的图像。'],
  [2,0,1,0,'把同一个姿势的两幅画钉在一起，眼睛很快就会从一张跳到另一张。树轮的追问恰好从这里开始。目光在一瞬间越过的路，当年的画师靠什么走完？'],
  [2,2,1,0,'瓦尔堡可以挪动一张图，试试空隙变宽以后读出了什么。壁画的缺口却挪不动。一个空白可以由编者安排，另一个得先追问它怎样留下。'],
  [2,1,1,4,'记忆宫殿要人沿熟悉的房间依次取回观念。试把窟中的壁画全抄在一张纸上，图像还在，绕行时迟一步才看见的东西还在吗？'],
  [2,3,0,5,'把一页纸逐行念出，怎样让人听见几件事同时发生？策兰让反复出现的句子彼此追赶，特德·姜让母亲的回忆走在女儿出生之前。'],
  [2,4,0,0,'一幅图上的“上方”许诺了什么？在普罗提诺那里，向上回溯使人接近根源。在生死轮中，即使已经置身天界，仍然没有离开轮回。'],
  [2,5,0,3,'依洛维特的读法，革命在历史叙述里占据了末日审判曾经占据的位置。拿这条类比重读马克思，劳动、所有制和人的实践，有多少能被“救赎”一词说明？'],
  [2,5,1,2,'编者读洛维特时又回到了布克哈特。若个体的觉醒既让人获得自由，也给野心以可乘之机，文艺复兴还适合只用“黎明”来命名吗？']
];
function bridge(i){
  const links=comparisons.map(([a,u,b,v,note])=>{
    if(volume===b&&i===v){b=a;v=u}
    else if(volume!==a||i!==u)return '';
    return `<p>${note}</p><button class="endpoint" data-volume="${b}" data-across="${v}">${num(b)}　${catalog[b][v].title}<span>↗</span></button>`;
  }).join('');
  return links?'<h3>跨板对读</h3>'+links:'';
}
const endpoint=i=>`<button class="endpoint" data-open="${i}">${art(i)}${records[i].title}<span>↗</span></button>`;
function openPanel(el){
  if(drawer.classList.contains('editing'))closePanel();
  if(!el)return;
  lastFocus=el;
  selected=el;
  const guide=el===$('#guide');
  $('#panel-title').innerHTML=guide?'图集导览<small>Ideenkonstellation</small>':'间隔批注<small>Zwischenraum</small>';
  if(guide){
    article.innerHTML=`<h2>${titles[volume]}</h2>
    <p>瓦尔堡将图像钉在黑布上，让相隔几个世纪的作品互相照亮。借用洛夫乔伊的“单元观念”，这张展板把思想片段和形式母题编进同一份索引。</p>
    <h3>从一个原子开始</h3>
    <p>${time?'试选“同时性”，从克孜尔券顶的菱格走到特德·姜笔下的文字。再点击两张卡片之间的菱形，读一读眼睛与脚步各自的速度。':culture?'试选“神圣王权”，沿着三角形的三条边，读一读病人、法学家和小说家如何辨认国王。':'试选“目的论复归”，看看哪些档案同时亮起。点选连线或菱形，阅读它们的相似与分歧。'}</p>
    <div class="tags">${time?tag(27)+tag(24):culture?tag(19)+tag(17):tag(0)+tag(7)}${tag(12)}</div>
    <h3>跨板对读</h3><p>选择“历史时间”后，切换上方三张展板，即可对照黑格尔、马克思、本雅明与洛维特等人对历史进程的不同理解。</p>
    <h3>本板目录</h3>${records.map((r,i)=>`<button class="endpoint" data-open="${i}">${r.title}<span>${r.author}</span></button>`).join('')}
    <h3>关系图例</h3>
    ${Object.entries(types).map(([t,[name,alias,,desc]])=>`<p>${sample(t)}${name} / ${alias}<br>${desc}</p>`).join('')}
    <h3>共同策展</h3><p>打开任一档案或关联，点“编辑”即可修改。可视编辑和 Markdown 共用一份草稿。修改原子名称只影响当前卡片，上传的插图会裁成横幅。请勿上传私人或无权公开的内容。</p>
    <p>点击“发布修改”预览，再确认公开。网站接受后立即生效，其他读者可刷新查看。GitHub 每五分钟检查一次新版本，实际写入时间取决于任务排队。可从版本记录载入旧稿并重新发布。</p>
    <h3>操作展板</h3>
    <p>点击卡片打开档案，拖动卡片改变排列。拖动空白处平移，用滚轮或双指缩放。点击顶部图例可单独隐藏或显示一类连线。</p>
    <p>选择“全部”取消筛选。底部取景框可找回全部卡片，回转箭头恢复初始展板。按 Esc 退出批注或筛选。</p>
    <h3>编目说明</h3><p>原子归类和连线是策展解读。第二板的题记沿用编者提供的中文表述，转译线表示母题的跨媒介对读，不据此推断托尔金读过相连的两本史著。卡片插图为 AI 生成的仿版画，几何图式为形式示意。第三板据编者读书笔记整理，摘句来自札记与随笔。跨板对读是策展联想，不主张历史影响关系。</p>`;
  }else if(el.dataset.card!=null){
    const i=+el.dataset.card,r=records[i];
    article.innerHTML=`${meta(i)}<h2>${r.title}</h2><em>${r.author}${r.latin?" · "+r.latin:""}</em>
      ${volume?`${r.excerpt?`<h3>${time?'笔记摘句':'题记'}</h3><blockquote>${r.excerpt}</blockquote>`:''}<p>${r.note}</p><h3>阅读线索</h3>`:`<h3>原典切片</h3><blockquote>${r.excerpt}</blockquote>`}${link(r.url,r.source)}
      ${r.figure&& figures[volume][i]?`<figure><svg viewBox="-80 -46 160 92">${figures[volume][i]}</svg><figcaption>FIG. ${cardNumber(i)}<br>${r.figure}</figcaption></figure>`:(r.image?art(i):'')}
      ${volume?'':`<p>${r.note}</p>`}<h3>单元原子</h3><div class="tags">${r.ids.map(tag).join('')}</div>
      <h3>关联批注</h3>${relations.map(([a,b,t,heading],j)=>a===i||b===i?`<button class="endpoint" data-relation="${j}">${sample(t)}${heading}<span>↗</span></button>` :'').join('')}${bridge(i)}`;
  }else{
    const i=+el.dataset.line,[a,b,t,title,note,url]=relations[i];
    const common=records[a].ids.filter(n=>records[b].ids.includes(n));
    article.innerHTML=`<div class="meta">REL. ${num(i+[0,7,17][volume])}<i></i>${types[t][0]} / ${types[t][1]}${sample(t)}</div>
    <h2>${title}</h2><em>${types[t][2]}</em>
    ${endpoint(a)}${endpoint(b)}<h3>策展短评</h3><p>${note}</p>
    ${url?link(url,'马克思《资本论》第一卷第二版跋'):''}
    ${common.length?`<h3>共振原子</h3><div class="tags">${common.map(tag).join('')}</div>`:''}`;
  }
  const edit=document.createElement('button');
  edit.className='editThis';edit.textContent=guide?'打开策展模式':el.dataset.card!=null?'编辑这张档案':'编辑这条关联';
  edit.onclick=()=>openCurator(el.dataset.line!=null?'line':'card',Number(el.dataset.line??el.dataset.card??0));
  article.prepend(edit);
  drawer.inert=false;drawer.classList.add('open');article.scrollTop=0;
  $('#close').focus({preventScroll:true});highlight();
}
function closePanel(){
  if(drawer.inert)return;
  drawer.classList.remove('editing');
  article.oninput=null;article.onchange=null;article.onclick=readClick;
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
const readClick=$('#atoms').onclick=article.onclick=e=>{
  const target=e.target.closest('button');if(!target)return;
  const {atom,open,relation,across}=target.dataset;
  if(across!=null){
    const next=Number(target.dataset.volume);
    location.hash=routes[next];
    mount(next,-1);
    openPanel(cards[+across]);
    return;
  }
  if(atom!=null)choose(+atom);
  if(open!=null)openPanel(cards[+open]);
  if(relation!=null)openPanel(lines[+relation]);
};
document.addEventListener('keydown',e=>{
  if(e.key==='Tab'&&!drawer.inert){
    const controls=drawer.querySelectorAll('button:not(:disabled),a,input:not([hidden]),select,textarea');
    const first=controls[0],last=controls[controls.length-1];
    if(!drawer.contains(document.activeElement)||(e.shiftKey?document.activeElement===first:document.activeElement===last)){
      e.preventDefault();
      (e.shiftKey?last:first).focus();
    }
  }
  if(e.key==='Escape'&&!article.inert){
    if(!drawer.inert)closePanel();
    else if(active>=0)choose(-1);
  }
});
