'use strict';
// Management uses the same versioned edits as the curator, with a separate
// confirmation for removal. No array is spliced when an archive is withdrawn.
const getRecord=ref=>{
  const [side,,n]=ref.split(':');
  return displayCard(catalog[boardNo(side)][n]);
};
const liveCount=b=>state.slots[b].filter((_,i)=>state.shown(b,i)).length;
const scopeText=()=>isHosted?'所有访客可见 · 自动同步至 GitHub':'仅保存在此浏览器';
function boardPanel(content,foot='',notice='',tab='boards'){
  if(!drawer.classList.contains('editing'))lastFocus=selected||document.activeElement;
  drawer.inert=false;
  drawer.classList.add('open','editing');
  $('#panel-title').innerHTML='策展模式<small>Curator</small>';
  article.oninput=article.onchange=null;
  article.innerHTML=editorTabs(tab)+content+
    '<div class="editFoot"><div id="editMessage" role="status"></div>'+foot+'</div>';
  article.onclick=e=>{
    const a=e.target.closest('[data-do]')?.dataset.do;
    if(!a||busy)return;
    if(['line','layout','card'].includes(a))openCurator(a);
    else manage(a);
  };
  article.scrollTop=0;
  localizeUI($('#panel-title'));localizeUI(article);
  message(notice||scopeText());
  $('#close').focus({preventScroll:true});
}
function manage(mode='boards',preselect=null,notice=''){
  if(busy)return;
  if(mode==='create'||mode==='add')return picker(mode==='create',preselect);
  const entry=(key,ref)=>`<button class="endpoint" data-restore-key="${key}">${plate(ref,getRecord(ref))}${getRecord(ref).title}<span>恢复 ↗</span></button>`;
  const withdrawn=state.slots[volume].map((ref,i)=>{
    const key=itemKey(volume,'hide',i);
    return state.hidden.has(key)&&!state.trash.has(ref)?entry(key,ref):'';
  }).join('');
  const removedLinks=relations.map(([a,b,type,title],i)=>!lineRemoved(i)?'':
    `<button class="endpoint" data-restore-line="${i}">${sample(type)}<b class="removedTitle">${title}<small>${records[a].title} × ${records[b].title}</small></b><span>恢复</span></button>`).join('');
  const deleted=[...state.trash].map(ref=>entry(ref.replace(':card:',':trash:'),ref)).join('');
  boardPanel(`<div class="row"><button data-do="create">＋ 新增图板</button><button data-do="add">＋ 选用已有卡片</button></div>
    <h3>图板目录</h3>
    ${state.names.map((name,b)=>`<button class="endpoint boardRow" data-to="${b}" aria-current="${volume===b}"><small>${num(b)}</small>${html(name)}<span>${liveCount(b)}${say(' 张',' cards',' Karten')} ${volume===b?'· '+tr('当前'):'↗'}</span></button>`).join('')}
    <h3>从本板移出</h3>${withdrawn||'<p class="muted">本板暂无移出的卡片。</p>'}
    <h3 id="lineBin">关联回收站 · 本板</h3>${removedLinks||'<p class="muted">本板暂无已删除关联。</p>'}
    <h3>档案回收站 · 所有图板</h3>${deleted||'<p class="muted">暂无已删除档案。</p>'}`,'',notice);
  article.querySelectorAll('[data-to]').forEach(btn=>btn.onclick=()=>{
    const b=+btn.dataset.to;
    closePanel();location.hash=route(b);
  });
  if(mode==='lineBin')$('#lineBin').scrollIntoView({block:'start'});
  article.querySelectorAll('[data-restore-line]').forEach(btn=>btn.onclick=()=>confirmLine(+btn.dataset.restoreLine,false));
  article.querySelectorAll('[data-restore-key]').forEach(btn=>btn.onclick=()=>confirmRemoval(btn.dataset.restoreKey,false));
}
function picker(create,preselect){
  const b=create?state.names.length:volume;
  if(b>97)return manage('boards',null,'已达到图板数量上限。');
  const existing=state.slots[b]||[],capacity=32-existing.length;
  if(!capacity)return manage('boards',null,'本板的 32 个位置已用完，可恢复移出的卡片或新增图板。');
  const refs=[...state.sources].filter(ref=>!state.trash.has(ref)&&!existing.includes(ref));
  const picked=new Set(preselect?[preselect]:[]);
  const key=itemKey(b,'board',0),base=revOf(key);
  boardPanel(`<div class="row"><button data-do="boards">‹ 图板目录</button></div>
    ${create?'<label class="prop">新图板名称<input id="boardTitle" maxlength="36" autocomplete="off" placeholder="给这张图板取个名字"></label>':'<h2>'+html(state.names[b])+'</h2>'}
    <h3>选用已有卡片</h3>
    <p class="muted">卡片正文和插图共享，连线和布局独立。${create?'不选卡片也可以创建空板。':'已在本板的卡片不重复列出。'}</p>
    <input type="search" id="findCard" placeholder="搜索作品、作者或单元原子" aria-label="搜索档案">
    <div id="pickList">${refs.map(ref=>{
      const r=getRecord(ref);
      return `<label class="pickCard"><input type="checkbox" value="${ref}" ${picked.has(ref)?'checked':''}>${plate(ref,r)}<span>${r.title}<small>${r.author} · ${r.field}</small></span></label>`;
    }).join('')}</div><p id="noMatches" class="muted" hidden>没有匹配的档案。</p>
    ${!refs.length?'<p class="muted">暂无其他卡片。可在图板目录中恢复移出的卡片，或在「档案」中新建。</p>':''}`,
    `<button id="sendEdit">${create?'创建图板':'加入本板'}</button>`);
  const inputs=[...article.querySelectorAll('.pickCard input')];
  function update(){
    const q=$('#findCard').value.trim().toLowerCase();
    let results=0;
    for(const input of inputs){
      const r=getRecord(input.value);
      input.parentElement.hidden=![r.title,r.latin,r.author,r.field,...r.ids.flatMap(i=>[atoms[i],readText(atoms[i])]),getData(input.value).title,getData(input.value).author].join(' ').toLowerCase().includes(q);
      if(!input.parentElement.hidden)results++;
      input.disabled=!input.checked&&picked.size>=capacity;
    }
    $('#noMatches').hidden=!refs.length||!!results;
    $('#sendEdit').disabled=!create&&!picked.size;
    message('已选 '+picked.size+' / '+capacity+' 张 · '+(isHosted?'公开发布':'本地保存'));
  }
  $('#findCard').oninput=update;
  inputs.forEach(input=>input.onchange=()=>{
    if(input.checked)picked.add(input.value);else picked.delete(input.value);
    update();
  });
  update();
  if(create)$('#boardTitle').focus({preventScroll:true});
  $('#sendEdit').onclick=()=>{
    const title=create?$('#boardTitle').value.trim():state.names[b];
    if(!title)return message('请填写图板名称',true);
    const value={title,refs:[...existing,...picked]};
    commitBoard(key,base,value,b);
  };
}
function confirmLine(i,removed){
  const [a,b,type,title,note]=relations[i],boardIndex=volume;
  const action=removed?'删除关联':'恢复关联';
  const key=itemKey(boardIndex,'unlink',i),base=revOf(key);
  const lineRev=state.lineRevs.get(itemKey(boardIndex,'line',i))||0;
  const effect=removed?'只删除本板的这条关联。两张档案及其他连线都会保留，可在本板的关联回收站恢复。':
    visible(a)&&visible(b)?'恢复这条关联和原有批注。':'可以先恢复关联。两端档案都回到本板后，连线才会显示。';
  boardPanel(`<h3>${action} · ${html(state.names[boardIndex])}</h3>
    <h2>${title}</h2><p>${sample(type)} ${tr(types[type][0])} · ${records[a].title} × ${records[b].title}</p>
    <p class="${removed?'warning':'muted'}">${effect}</p>
    <button class="subtle" id="cancelChange">取消，返回上一步</button>
    <h3>已保存的批注</h3><p>${note}</p>`,
    `<button id="sendEdit" class="${removed?'redButton':''}">确认${action}</button>`,'','line');
  $('#cancelChange').onclick=()=>removed?openCurator('line',i):manage('lineBin');
  $('#sendEdit').onclick=()=>commitBoard(key,base,{removed,lineRev},boardIndex);
}
function confirmRemoval(key,removed){
  const [side,kind,n]=key.split(':'),b=boardNo(side),i=Number(n);
  const ref=state.slots[b][i],r=getRecord(ref),global=kind==='trash';
  const affected=state.slots.flatMap((refs,j)=>{
    const k=refs.indexOf(ref);
    if(k<0||(!global&&j!==b)||global&&state.hidden.has(itemKey(j,'hide',k)))return [];
    return [html(state.names[j])];
  });
  const action=removed?(global?'删除档案':'移出本板'):(global?'恢复档案':'放回本板');
  const explain=global?'这份档案将'+(removed?'从所有图板撤下，关联一起隐藏。可在「图板 → 回收站」恢复。':'回到原先展示它的图板。'):(removed?'只从当前图板撤下，其他图板不受影响。可在图板目录恢复。':'卡片将回到当前图板。');
  const base=revOf(key);
  boardPanel(`<h3>${action}</h3><h2>${r.title}</h2>
    <p class="${removed?'warning':''}">${explain}</p>
    <h3>涉及图板 · ${affected.length}</h3><p>${affected.join('、')||'此卡片已从各板移出。'}</p>
    <p class="muted">恢复后，两端都在板上且未单独删除的关联会重新显示。${isHosted?'此操作对所有人有效，GitHub 历史记录仍然保留。':''}</p>
    <button id="cancelChange" class="subtle">取消，返回上一步</button>`,
    `<button id="sendEdit" class="${removed?'redButton':''}">确认${action}</button>`);
  $('#cancelChange').onclick=()=>removed?openCurator('card',state.slots[volume].indexOf(ref)):manage();
  $('#sendEdit').onclick=()=>commitBoard(key,base,{removed},volume);
}
async function commitBoard(key,base,value,b){
  if(busy)return;
  busy=true;article.inert=true;$('#close').disabled=true;
  message('正在保存…');
  try{
    let result;
    try{result=await submitChange(key,base,value)}
    catch(err){
      if(!(err instanceof NoReceipt))throw err;
      message('正在核对线上版本…');
      const [top]=await readJSON(historyURL(key));
      if(!top||top.rev<=base||!sameEdit(top.value,value))throw Error('未查到本次更新，请刷新核对。');
      result={ok:true,data:top};
    }
    const {ok,data}=result;
    if(!ok)throw Error(data.error||'保存失败，请重试');
    closePanel();
    if(b!==volume)location.hash=route(b);
    applyRows([data],true);
    refresh();
  }catch(e){
    message(e instanceof TypeError||e.name==='TimeoutError'?'未确认保存结果，请刷新查看。':e.message,true);
  }finally{busy=false;article.inert=false;$('#close').disabled=false}
}
$('#newBoard').onclick=()=>manage('create');
$('#emptyAdd').onclick=()=>manage('add');
$('#emptyNew').onclick=()=>openCurator('card',records.length);
