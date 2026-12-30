'use strict';
const API='https://ideenkonstellation-sync.t1328768252.chatgpt.site';
const gitSource='https://raw.githubusercontent.com/Suanimath/mnemosyne-atlas/main/content.json';
const gitLog='https://github.com/Suanimath/mnemosyne-atlas/commits/main/content.json';
const isHosted=location.origin==='https://suanimath.github.io';
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const baseAtoms=atoms.slice(),baseCards=structuredClone(catalog),baseLinks=structuredClone(edges);
const typesCN=Object.fromEntries(Object.entries(types).flatMap(([k,v])=>[...uiWords.get(v[0]),v[2]].map(name=>[name,k])));
// Accept metadata in Markdown drafts exported before the English UI was retired.
const legacyFields={'作者':'Author','外文名':'Other name','分类':'Category','单元原子':'Unit-ideas','出处':'Source','图式':'Diagram','类型':'Type','起点':'From','终点':'To'};
const fieldMatches=(key,label)=>uiWords.get(key)?.includes(label)||key===label||legacyFields[key]===label;
const revisions=new Map(),draftCache=new Map();
const keyOf=(kind,i)=>kind==='card'&&state.slots[volume][i]||itemKey(volume,kind,i);
const rowsOf=kind=>kind==='card'?records:relations;
let online=false, editState, busy=false, githubRev=0, pendingDraw=false;
window.atlasLayout=catalog.map(()=>[]);
function original(key){
  const [b,k,i]=key.split(':');
  if(k==='layout')return {points:[]};
  if(k==='line'){
    const [a,end,type,title,note]=baseLinks[b]?.[i]||[0,1,'isomorphism','',''];
    return {a,b:end,type,title,note};
  }
  const {title='',author='',latin='',field='',note='',excerpt='',ids=[],source='',figure=''}=baseCards[b]?.[i]||{};
  return {title,author,latin,field,note,excerpt,tags:ids.map(n=>baseAtoms[n]),source,figure,image:''};
}
const getData=key=>structuredClone(revisions.get(key)?.value??original(key));
const revOf=key=>revisions.get(key)?.rev||0;
function applyRows(rows,force=false){
  let redraw=force;
  for(const row of rows){
    if(row.key==='1:card:0'&&row.rev===1)row.key='0:card:6';
    validateEdit(row.key,row.value);
    if(!Number.isSafeInteger(row.rev)||row.rev<=revOf(row.key))continue;
    revisions.set(row.key,row);
    redraw=true;
  }
  if(!redraw)return;
  if(!drawer.inert||drag){
    pendingDraw=true;
    return;
  }
  pendingDraw=false;
  const latest=[...revisions.values()].sort((a,b)=>a.rev-b.rev);
  state=atlasState(latest);
  atoms.splice(0,atoms.length,...baseAtoms);
  window.atlasLayout=state.names.map(()=>[]);
  edges.splice(0,edges.length,...state.names.map((_,b)=>structuredClone(baseLinks[b]||[])));
  // A board stores references, never a copy of another board's text or image.
  const library=new Map(baseCards[0].map((r,i)=>[itemKey(0,'card',i),r]));
  for(const {key,value:v} of latest){
    const [side,k,i]=key.split(':'), b=boardNo(side);
    if(k==='layout'){window.atlasLayout[b][i]=v.points;continue;}
    if(k==='line'){
      edges[b][i]=[v.a,v.b,v.type,html(v.title),html(v.note),baseLinks[b]?.[i]?.[5]];
      continue;
    }
    if(k!=='card')continue;
    const ids=v.tags.map(t=>{
      const safe=html(t);
      if(!atoms.includes(safe))atoms.push(safe);
      return atoms.indexOf(safe);
    });
    const clean={url:baseCards[b]?.[i]?.url,ids,image:v.image};
    for(const prop of ['title','author','latin','field','note','excerpt','figure','source'])clean[prop]=html(v[prop]);
    library.set(key,clean);
  }
  catalog.splice(0,catalog.length,...state.slots.map(refs=>refs.map(ref=>library.get(ref))));
  savedViews.clear();cards=null;
  mount(currentBoard(),-1);
}
const offlineKey='ideenkonstellation:boards:v2';
function localRows(){
  try{return JSON.parse(localStorage.getItem(offlineKey)||'[]')}catch{return []}
}
async function submitChange(key,base,value){
  validateChange(state,key,value);
  if(!isHosted){
    const rows=localRows();
    const latest=rows.find(r=>r.key===key);
    if((latest?.rev||0)!==base)throw Error('本地版本已更新，请刷新后重试');
    validateChange(atlasState(rows),key,value);
    const data={key,rev:(rows.at(-1)?.rev||0)+1,value,time:Date.now()};
    localStorage.setItem(offlineKey,JSON.stringify([...rows.filter(r=>r.key!==key),data]));
    return {data,ok:true,status:201};
  }
  const res=await requestJSON(API+'/atlas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,base,value})},20000);
  if(res.ok){
    if(res.data?.key!==key||!Number.isSafeInteger(res.data.rev)||res.data.rev<=base||!sameEdit(res.data.value,value))throw new NoReceipt();
    validateEdit(key,res.data.value);
  }
  return res;
}
// Keep the timeout active while reading the body. Older browsers may lack AbortSignal.timeout.
class NoReceipt extends Error{
  constructor(){super('没有收到完整的发布回执')}
}
async function requestJSON(url,options={},ms=12000){
  const controller=new AbortController();
  const stop=setTimeout(()=>controller.abort(),ms);
  try{
    const res=await fetch(url,{...options,cache:'no-store',credentials:'omit',signal:controller.signal});
    if(res.status>=500)throw new NoReceipt();
    const data=await res.json();
    if(data==null)throw new NoReceipt();
    return {data,ok:res.ok,status:res.status};
  }catch{throw new NoReceipt()}
  finally{clearTimeout(stop)}
}
async function readJSON(url){
  try{
    const {data,ok}=await requestJSON(url);
    if(ok&&Array.isArray(data))return data;
  }catch{}
  throw Error('无法读取线上版本，请检查网络后重试。');
}
function sameEdit(a,b){
  return a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
}
const historyURL=key=>API+'/history?key='+encodeURIComponent(key);
async function readMirror(){
  try{return await readJSON(gitSource)}
  catch{return readJSON('./content.json')}
}
async function refresh(){
  if(!isHosted){applyRows(localRows());return}
  const fromAPI=readJSON(API+'/atlas').then(rows=>{online=true;return rows});
  const fromGit=readMirror().then(rows=>{githubRev=rows.at(-1)?.rev||0;return rows});
  await Promise.allSettled([fromAPI,fromGit].map(p=>p.then(rows=>applyRows(rows))));
}
const loaded=refresh();
// Avoid replacing the panel under a reader or a draft while fetching revisions.
function finishDrawing(){
  if(pendingDraw&&drawer.inert&&!drag)applyRows([],true);
}
new MutationObserver(finishDrawing).observe(drawer,{attributes:true,attributeFilter:['inert']});
board.addEventListener('lostpointercapture',finishDrawing);
if(isHosted)setInterval(async()=>{
  if(document.hidden||!drawer.inert||drag||busy||document.body.classList.contains('rearranged'))return;
  try{
    const cursor=Math.max(0,...Array.from(revisions.values(),r=>r.rev));
    const changes=await readJSON(API+'/changes?after='+cursor);
    if(changes.length)await refresh();
    else if(githubRev<cursor)githubRev=(await readMirror()).at(-1)?.rev||0;
  }catch{/* Keep reading the last confirmed version while offline. */}
},60000);
function listTags(s){return [...new Set(s.split(/[,，、]/).map(x=>x.trim()).filter(Boolean))]}
const fields={title:'标题',author:'作者',latin:'外文名',field:'分类',tags:'单元原子',excerpt:'题记',source:'出处',figure:'图式',note:'正文'};
const cardProps=['author','latin','field','tags','source','figure'];
const valueText=(v,f)=>f==='tags'?v.tags.join(lang?', ':'、'):v[f];
function toMarkdown(kind,v){
  if(kind==='line'){
    return `# ${v.title}\n${tr('类型')}${lang?': ':'：'}${tr(types[v.type][0])}\n${tr('起点')}${lang?': ':'：'}[[${v.a+1}]]\n${tr('终点')}${lang?': ':'：'}[[${v.b+1}]]\n\n${v.note}`;
  }
  const head=cardProps.map(f=>tr(fields[f])+(lang?': ':'：')+valueText(v,f)).join('\n');
  const quote=v.excerpt?v.excerpt.split('\n').map(s=>'> '+s).join('\n')+'\n\n':'';
  return '# '+v.title+'\n'+head+'\n\n'+quote+v.note;
}
function fromMarkdown(kind,s,prev){
  const parts=s.replace(/\r/g,'').split('\n');
  const heading=parts.shift();
  if(!heading.startsWith('# '))throw new Error('第一行请使用「# 标题」。');
  const v={...prev,title:heading.slice(2).trim()};
  while(parts.length&&parts[0].trim()){
    const m=parts.shift().match(/^([^：:]+)[：:]\s*(.*)$/);
    if(!m)throw new Error('属性行请用「名称：值」，正文前空一行。');
    const [,label,t]=m;
    if(kind==='card'){
      const name=cardProps.find(f=>fieldMatches(fields[f],label));
      if(!name)throw new Error('无法识别属性「'+label+'」。');
      v[name]=name==='tags'?listTags(t):t;
    }else if(fieldMatches('类型',label)&&Object.hasOwn(typesCN,t))v.type=typesCN[t];
    else if(['起点','终点'].some(k=>fieldMatches(k,label))){
      const id=t.match(/^\[\[(.+)\]\]$/)?.[1];
      const n=/^\d+$/.test(id)?Number(id)-1:records.findIndex((_,j)=>getData(keyOf('card',j)).title===id||records[j].title===html(id));
      if(n<0||n>=records.length)throw new Error('请用 [[本板序号]] 或 [[作品名]] 指定端点。');
      v[fieldMatches('起点',label)?'a':'b']=n;
    }else throw new Error('请检查类型（同构、转译、倒置）及关联端点。');
  }
  if(parts[0]==='')parts.shift();
  if(kind==='card'){
    const quote=[];
    while(parts[0]?.startsWith('>'))quote.push(parts.shift().replace(/^> ?/,''));
    v.excerpt=quote.join('\n');
    if(quote.length&&parts[0]==='')parts.shift();
  }
  v.note=parts.join('\n');
  return v;
}
const prefix='ideenkonstellation:v1:';
function localDraft(key){
  try{return draftCache.get(key)||JSON.parse(localStorage.getItem(prefix+key))}catch{return null}
}
function remember(){
  const {key,base,v,md}=editState, data={base,v,md};
  draftCache.set(key,data);
  try{localStorage.setItem(prefix+key,JSON.stringify(data));return true}catch{return false}
}
function clearDraft(key){
  draftCache.delete(key);
  try{localStorage.removeItem(prefix+key)}catch{}
}
function message(str,error=false){
  const out=$('#editMessage');
  if(!out)return;
  out.textContent=uiText(str);out.classList.toggle('warn',error);
}
function saveDraft(){message(remember()?'草稿已保存在此浏览器':'草稿只在本次打开期间保留')}
const eligible=(k,i)=>k==='card'?visible(i):lineVisible(i);
const entryLabel=(r,i,k)=>`${num(i)}　${k==='card'?r.title:r[3]}`;
function selectOptions(k,idx){
  return rowsOf(k).map((r,i)=>!eligible(k,i)?'':`<option value="${i}" ${idx===i?'selected':''}>${entryLabel(r,i,k)}</option>`).join('');
}
function fieldControl(f,v,label=fields[f]){
  const val=html(valueText(v,f));
  return `<label class="prop prop-${f}">${label}${['note','excerpt'].includes(f)?
    `<textarea name="${f}" rows="${f==='note'?6:3}">${val}</textarea>`:
    `<input name="${f}" value="${val}" autocomplete="off">`}</label>`;
}
function visualForm(kind,v,i){
  if(kind==='line')return `<label class="prop">关系类型<select name="type">${Object.entries(types).map(([t,d])=>`<option value="${t}" ${v.type===t?'selected':''}>${d[0]} · ${d[1]}</option>`).join('')}</select></label>
    <label class="prop">起点<select name="a">${selectOptions('card',v.a)}</select></label>
    <label class="prop">终点<select name="b">${selectOptions('card',v.b)}</select></label>
    ${fieldControl('title',v,'关联标题')}${fieldControl('note',v,'策展短评')}`;
  return `${fieldControl('title',v,'作品名')}<div class="pair">${fieldControl('author',v)}${fieldControl('field',v)}</div>
    ${fieldControl('latin',v)}${fieldControl('tags',v,'单元原子 · 用顿号分隔，可增删或改名')}
    ${fieldControl('excerpt',v,'题记')}${fieldControl('note',v)}
    ${fieldControl('source',v,'出处说明')}${fieldControl('figure',v,'图式标题')}
    <div class="photo"><span id="thumb">${v.image?`<img alt="插图" src="${html(v.image)}">`:art(i)}</span>
    <label class="pick">上传插图<input hidden type="file" name="picture" accept="image/png,image/jpeg,image/webp"></label>
    <button data-do="unphoto">恢复原图</button></div>`;
}
function preview(kind,v){
  if(kind==='layout')return `<h2>${html(tr(state.names[volume]))}</h2>
    <p>${lang?v.points.filter((_,j)=>visible(j)).length+' Positionen für das '+(portrait?'Hochformat':'Querformat')+' speichern. Das andere Format bleibt unverändert.':`发布当前${portrait?'竖屏':'横屏'}的 ${v.points.filter((_,j)=>visible(j)).length} 张卡片位置。只记录相对位置，不影响另一种屏幕方向。`}</p>
    <button class="subtle" data-do="back">回到展板拖动卡片</button>`;
  if(kind==='line')return `<h2>${html(v.title)}</h2><p>${sample(v.type)}${tr(types[v.type][0])}</p>
    <p>${records[v.a].title} × ${records[v.b].title}</p><h3>${tr('策展短评')}</h3><p>${html(v.note)}</p>`;
  return `${v.image?`<img class="wide" src="${html(v.image)}" alt="插图">`:art(editState.i)}
    <h2>${html(v.title)}</h2><em>${html(v.author)} · ${html(v.latin)}</em><p>${html(v.field)}</p>
    ${v.excerpt?`<blockquote>${html(v.excerpt)}</blockquote>`:''}<p>${html(v.note)}</p>
    <p>${html(v.source)}</p><div class="tags">${v.tags.map(t=>`<span class="tag">${html(t)}</span>`).join('')}</div>`;
}
function getDraft(){
  const s=editState;
  if(s.md!=null){s.v=fromMarkdown(s.kind,s.md,s.v);s.md=null;remember()}
  return s.v;
}
function syncLabel(key){
  if(!isHosted)return '本地模式 · 仅保存在此浏览器';
  const rev=revOf(key);
  return rev?('版本 '+rev+(rev<=githubRev?' · 已写入 GitHub':' · 网站已更新，等待 GitHub 同步')):(online?'公开协作 · 无需登录':'发布前将检查在线版本');
}
const editorTabs=kind=>`<div class="editNav">${[['card','档案'],['line','关联'],['layout','布局'],['boards','图板']].map(([k,t])=>`<button data-do="${k}" aria-pressed="${kind===k}">${t}</button>`).join('')}</div>`;
function paintEditor(mode='visual',notice=''){
  const s=editState,{kind,key,i,v}=s;
  s.mode=mode;
  const layout=kind==='layout',isNew=!layout&&i===rowsOf(kind).length;
  article.innerHTML=`${editorTabs(kind)}
    ${layout?'':`<div class="selectEntry"><select aria-label="选择编辑条目" id="entry">${selectOptions(kind,i)}${isNew?'<option selected value="'+i+'">新增条目</option>':''}</select><button data-do="new">＋ 新增</button></div>
    ${kind==='card'&&!isNew?`<div class="cardTools"><button data-do="reuse">放入新图板</button><button data-do="remove">移出本板</button><button class="danger" data-do="delete">删除档案</button></div>
    ${state.slots.filter(refs=>refs.includes(key)).length>1?'<p class="sharing">此档案由多张图板共用，修改内容会同步到各板。</p>':''}`:''}
    ${kind==='line'?`<div class="cardTools"><button data-do="lineBin">关联回收站（${relations.filter((_,j)=>lineRemoved(j)).length}）</button>
      ${isNew?'':'<button class="danger" data-do="deleteLine">删除关联</button>'}</div>`:''}
    <div class="editNav modes">${[['visual','可视编辑'],['md','Markdown'],['preview','预览']].map(([id,name])=>`<button data-do="${id}" aria-pressed="${mode===id}">${name}</button>`).join('')}</div>`}
    ${lang&&!layout?'<p class="sharing">'+tr('OrigEdit')+'</p>':''}
    <div id="editBody" ${mode==='preview'&&!layout?'data-original':''}>${layout||mode==='preview'?preview(kind,v):mode==='md'?
      `<textarea id="markdown" aria-label="Markdown" spellcheck="false">${html(s.md??toMarkdown(kind,v))}</textarea>
      <div class="row"><label class="pick">导入 .md<input name="markdownFile" type="file" hidden accept=".md,.txt"></label><button data-do="export">导出 .md</button></div>
      <p class="hint">${kind==='card'?'用 # 标明标题，属性下方空一行。用 > 引用题记，再空一行写正文。插图单独保留。':'端点可填 [[作品名]] 或 [[本板序号]]。类型可填同构、转译或倒置。'}</p>`:visualForm(kind,v,i)}</div>
    <div id="versions"></div>
    <div class="row"><button data-do="history">版本记录</button><button data-do="discard">放弃草稿</button><a href="${gitLog}" target="_blank" rel="noopener">GitHub 历史</a></div>
    <div class="editFoot"><div id="editMessage" role="status"></div><button id="sendEdit" data-do="review" >${isHosted?'发布修改':'保存到本机'}</button></div>`;
  localizeUI($('#panel-title'));localizeUI(article);
  message(notice||syncLabel(key));
  article.scrollTop=0;
}
function openCurator(kind='card',i,notice=''){
  if(busy)return;
  if(kind==='line'&&records.filter((_,j)=>visible(j)).length<2)return manage('boards',null,'至少需要两张可见卡片才能添加关联。');
  if(kind!=='layout'&&(i==null||i<rowsOf(kind).length&&!eligible(kind,i))){
    i=rowsOf(kind).findIndex((_,j)=>eligible(kind,j));
    if(i<0)i=rowsOf(kind).length;
  }
  if(!drawer.classList.contains('editing'))lastFocus=selected||$('#curate');
  if(kind==='layout')i=Number(portrait);
  const key=keyOf(kind,i), saved=kind!=='layout'&&localDraft(key);
  const v=kind==='layout'?{points:pos.map(pair=>pair.map(Math.round))}:saved?.v||getData(key);
  if(kind==='line'&&!saved&&i===relations.length){
    [v.a,v.b]=records.map((_,j)=>j).filter(visible);
  }
  editState={key,kind,i,v,base:saved?.base??revOf(key),md:saved?.md??null};
  drawer.inert=false;drawer.classList.add('open','editing');
  $('#panel-title').innerHTML='策展模式<small>Curator</small>';
  article.onclick=editorClick;article.oninput=editorInput;article.onchange=editorChange;
  paintEditor(saved?.md!=null?'md':'visual',notice||(saved?'已恢复此浏览器的草稿':''));
  $('#close').focus({preventScroll:true});
}
function editorInput(e){
  if(busy)return;
  const s=editState,t=e.target,f=t.name;
  if(t.id==='markdown')s.md=t.value;
  else if(Object.hasOwn(s.v,f)){
    s.v[f]=f==='tags'?listTags(t.value):['a','b'].includes(f)?Number(t.value):t.value;
  }else return;
  saveDraft();
}
async function editorChange(e){
  const t=e.target,s=editState;
  if(t.id==='entry'){openCurator(s.kind,Number(t.value));return}
  const file=t.files?.[0];if(!file)return;
  try{
    if(t.name==='markdownFile'){
      if(file.size>40000)throw Error('Markdown 文件过大');
      const text=await file.text();if(s!==editState)return;
      $('#markdown').value=s.md=text;
    }else{
      if(file.size>12000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('请用 12 MB 以内的 PNG、JPEG 或 WebP 插图');
      const bitmap=await createImageBitmap(file);
      const c=document.createElement('canvas');c.width=560;c.height=248;
      const r=Math.max(c.width/bitmap.width,c.height/bitmap.height);
      c.getContext('2d').drawImage(bitmap,(c.width-bitmap.width*r)/2,(c.height-bitmap.height*r)/2,bitmap.width*r,bitmap.height*r);
      bitmap.close();
      if(s!==editState)return;
      let image=c.toDataURL('image/jpeg',.82);
      if(image.length>75000)image=c.toDataURL('image/jpeg',.5);
      if(image.length>75000)throw Error('请换一张较小的插图');
      s.v.image=image;$('#thumb').innerHTML=`<img alt="插图" src="${image}">`;
    }
    saveDraft();
  }catch(err){message(err.message,true)}
}
function checkDraft(){
  const {kind,key,i}=editState;
  const v=getDraft();
  validateEdit(key,v);
  if(kind==='line'&&(!visible(v.a)||!visible(v.b)))throw Error('请选择本板已有的单元。');
  if(kind!=='layout'&&i<rowsOf(kind).length&&Object.entries(getData(key)).every(([k,t])=>JSON.stringify(t)===JSON.stringify(v[k])))throw Error('内容还没有改动。');
  return v;
}
async function historyView(s){
  const box=$('#versions');
  box.textContent=tr('读取历史版本…');
  let rows;
  try{rows=isHosted?await readJSON(historyURL(s.key)):localRows().filter(row=>row.key===s.key)}
  catch(err){box.textContent=tr('读取版本失败。当前草稿没有改动。');throw err}
  if(s!==editState)return;
  if(s.kind==='layout'||original(s.key).title)rows.push({rev:0,value:original(s.key)});
  s.history=rows;
  box.innerHTML='<h3>选取版本作为草稿</h3>'+rows.map((row,j)=>{
    validateEdit(s.key,row.value);
    const when=row.rev?'第 '+row.rev+' 版 · '+new Date(row.time).toLocaleString(say('zh-CN','de-DE')):'初版';
    return `<button class="endpoint" data-do="restore" data-version="${j}">${when}<span>载入</span></button>`;
  }).join('')+(rows.length?'':'<p>暂时没有公开修改。</p>');
  localizeUI(box);box.scrollIntoView({block:'center'});
}
function recoveryActions(s,unknown){
  const durable=s.kind!=='layout'&&remember();
  const tip=s.kind==='layout'?'此布局仍在当前页。':durable?'草稿已保存在本浏览器。':'草稿只在本页，请先导出。';
  const info=unknown?'暂时连不上发布服务。请检查网络，再核实结果。':'线上还没有这次修改。可以重试，仍会检查版本。';
  $('#versions').innerHTML=`<p class="warning">${info}${tip}</p>
    ${s.kind==='layout'?'':'<div class="row"><button data-do="export">导出草稿 .md</button><button data-do="visual">继续编辑</button></div>'}`;
  const btn=$('#sendEdit');
  btn.dataset.do=unknown?'verify':'send';
  btn.textContent=unknown?'核实发布结果':'重新发布';
  message(unknown?'尚未确认发布，请先核实。':'未查到新版本。',true);
  localizeUI($('#versions'));localizeUI($('#sendEdit'));article.scrollTop=article.scrollHeight;
}
// A failed response can mean the write succeeded. Read before offering a retry.
// Never send a second POST automatically or silently rebase the draft.
async function reconcile(s){
  message('正在核对线上版本…');
  let top;
  try{
    const {data,ok}=await requestJSON(historyURL(s.key),{},8000);
    if(!ok||!Array.isArray(data))throw new NoReceipt();
    top=data[0];
    if(top){
      validateEdit(s.key,top.value);
      if(top.key!==s.key||!Number.isSafeInteger(top.rev))throw new NoReceipt();
    }
    online=true;
  }catch{recoveryActions(s,true);return}
  if(top&&sameEdit(top.value,s.v))return top;
  if((top?.rev||0)<=s.base){recoveryActions(s,false);return}
  s.conflict=top;
  $('#versions').innerHTML=`<h3>当前公开版本 · ${top.rev}</h3>${preview(s.kind,top.value)}
    <button class="subtle" data-do="merge">保留草稿并以此版本为基准</button><button class="subtle" data-do="latest">改用公开版本</button>`;
  $('#sendEdit').dataset.do='visual';$('#sendEdit').textContent='返回草稿';
  localizeUI($('#versions'));localizeUI($('#sendEdit'));$('#versions').scrollIntoView({block:'center'});
  message('线上有不同的新版本，请对照后再发布。',true);
}
async function publishEdit(s,verifyOnly=false){
  const {key,base}=s;
  validateEdit(key,s.v);
  busy=true;
  article.inert=true;$('#close').disabled=true;
  let data;
  try{
    if(!verifyOnly){
      message(isHosted?'正在提交公开修改…':'正在保存…');
      let res;
      try{res=await submitChange(key,base,s.v)}
      catch(err){if(!(err instanceof NoReceipt))throw err}
      if(res?.ok)data=res.data;
      else if(res&&res.status!==409)throw Error(res.data.error||'发布失败，请稍后重试');
    }
    if(!data)data=await reconcile(s);
    if(!data)return;
    clearDraft(key);
    closePanel();
    applyRows([data],true);
    busy=false;
    const notice=isHosted?'第 '+data.rev+' 版已公开。'+(data.rev<=githubRev?'已同步至 GitHub。':'等待 GitHub 自动同步。'):'已保存在此浏览器。';
    openCurator(s.kind,s.i,notice);
    if(s.kind!=='layout')paintEditor('preview',notice);
    refresh();
  }catch(e){
    if(data)message('已保存第 '+data.rev+' 版，请刷新查看。');
    else message(e.message,true);
  }finally{busy=false;article.inert=false;$('#close').disabled=false}
}
async function editorClick(e){
  const btn=e.target.closest('[data-do]');if(!btn||busy)return;
  const a=btn.dataset.do,s=editState,{kind,key,i}=s;
  try{
    if(a==='boards')return manage();
    if(a==='lineBin')return manage('lineBin');
    if(a==='deleteLine'&&kind==='line'&&i<relations.length)return confirmLine(i,true);
    if(a==='reuse')return manage('create',key);
    if(a==='remove'||a==='delete')return confirmRemoval(a==='delete'?key.replace(':card:',':trash:'):itemKey(volume,'hide',i),true);
    if(['card','line','layout'].includes(a))return openCurator(a);
    if(a==='new'){
      if(rowsOf(kind).length>=(kind==='card'?32:80))throw Error('本板条目数已到上限');
      return openCurator(kind,rowsOf(kind).length);
    }
    if(a==='back')return closePanel();
    if(a==='discard'){
      if(localDraft(key)&&!confirm(tr('放弃当前条目的本地草稿？')))return;
      clearDraft(key);return openCurator(kind,i,'已恢复公开内容');
    }
    if(a==='export'){
      const url=URL.createObjectURL(new Blob([$('#markdown')?.value??s.md??toMarkdown(kind,s.v)],{type:'text/markdown;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='atlas-'+kind+'-'+(i+1)+'.md';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),3000);return;
    }
    if(a==='unphoto'){s.v.image='';paintEditor();return saveDraft()}
    if(a==='history')return await historyView(s);
    if(['restore','latest','merge'].includes(a)){
      const row=a==='restore'?s.history[Number(btn.dataset.version)]:s.conflict;
      if(a!=='merge')s.v=structuredClone(row.value);
      s.base=a==='restore'?Math.max(revOf(key),s.history[0]?.rev||0):row.rev;s.md=null;
      paintEditor(a==='merge'?'visual':'preview');return saveDraft();
    }
    if(a==='review'){
      const v=checkDraft();
      paintEditor('preview');
      $('#sendEdit').dataset.do='send';$('#sendEdit').textContent=isHosted?'确认公开发布':'确认本地保存';
      $('#versions').innerHTML='<p class="warning">所有人都能看到这次修改。内容会保存在公开的 GitHub 提交历史里，请勿填写个人隐私。仅上传有权公开的图片。</p>';
      if(!isHosted)$('#versions').textContent='这些变更只保存在本浏览器，不会同步到网站。';
      message(isHosted?'网站立即更新，GitHub 会自动收录。':'本地模式');
      localizeUI($('#versions'));localizeUI($('#sendEdit'));article.scrollTop=article.scrollHeight;
      return;
    }
    if(a==='send'||a==='verify')return await publishEdit(s,a==='verify');
    if(['visual','md','preview'].includes(a)){
      if(a!=='md')getDraft();
      if(a==='preview')validateEdit(key,s.v);
      paintEditor(a,localDraft(key)?'草稿尚未发布':'');
    }
  }catch(err){message(err.message,true)}
}
$('#curate').onclick=()=>openCurator();
const savePositions=document.createElement('button');
savePositions.id='positions';savePositions.textContent=tr('保存布局');savePositions.onclick=()=>openCurator('layout');
$('#controls').prepend(savePositions);
if(location.hash==='#curate')loaded.finally(()=>{if(location.hash==='#curate'&&drawer.inert)openCurator()});
