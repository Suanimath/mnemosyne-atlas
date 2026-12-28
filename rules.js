// Public API, browser and the repository mirror share this validation contract.
function validateEdit(key, value) {
  function check(valid,msg='档案格式不正确'){if(!valid)throw new Error(msg)}
  check(typeof key==='string' && /^(?:0|[3-9]|[1-9]\d):(card|line|layout|board|hide|trash|unlink):\d{1,2}$/.test(key));
  const [side,kind,n]=key.split(':'), i=Number(n);
  check(String(i)===n&&value&&typeof value==='object'&&!Array.isArray(value));
  function shape(names){check(Object.keys(value).sort().join(' ')==names.split(' ').sort().join(' '))}
  function text(s,max,required=true,paragraph=false){
    check(typeof s==='string'&&s.length<=max&&(!required||s.trim()),'请填写必填项并检查字数');
    check(!/[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s)&&(paragraph||!s.includes('\n')),'文字含不支持的控制字符');
  }
  if(kind==='board'){
    shape('title refs');check(i===0);
    text(value.title,36);check(value.title===value.title.trim());
    const refs=value.refs;
    check(Array.isArray(refs)&&refs.length<=32&&new Set(refs).size===refs.length,'每板最多 32 张不同的档案');
    for(const ref of refs)check(typeof ref==='string'&&/^(?:0|[3-9]|[1-9]\d):card:(?:0|[1-9]|[12]\d|3[01])$/.test(ref));
  }else if(kind==='unlink'){
    shape('removed lineRev');
    check(i<80&&typeof value.removed==='boolean'&&Number.isSafeInteger(value.lineRev)&&value.lineRev>=0);
  }else if(kind==='hide'||kind==='trash'){
    shape('removed');check(i<32&&typeof value.removed==='boolean');
  }else if(kind==='card'){
    shape('title author latin field note excerpt tags source figure image');
    check(i<32);text(value.title,50);text(value.author,42);text(value.latin,65,false);
    text(value.field,24);text(value.excerpt,1200,false,true);text(value.note,5000,true,true);
    text(value.source,140,false);text(value.figure,40,false);
    check(Array.isArray(value.tags)&&value.tags.length<=12&&new Set(value.tags).size===value.tags.length,'最多 12 个不重复的原子');
    for(const tag of value.tags){text(tag,16);check(tag===tag.trim()&&!/[、,，]/.test(tag),'请检查原子名称')}
    check(typeof value.image==='string'&&(!value.image||(value.image.length<=75000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(value.image))),'插图格式或大小不合适');
  }else if(kind==='line'){
    shape('a b type title note');
    check(i<80&&[value.a,value.b].every(k=>Number.isInteger(k)&&k>=0&&k<32)&&value.a!==value.b,'请选择两个不同的单元');
    check(['isomorphism','transposition','inversion'].includes(value.type));
    text(value.title,60);text(value.note,5000,true,true);
  }else{
    shape('points');check(i<2&&Array.isArray(value.points)&&value.points.length<=32);
    for(const pair of value.points)check(Array.isArray(pair)&&pair.length===2&&pair.every(x=>Number.isInteger(x)&&Math.abs(x)<=6000),'请将卡片移近展板中心');
  }
}

// Board ids 1 and 2 belong to the previous three-board edition.
// Positions and line endpoints always refer to immutable slots, even after removal.
const boardId=b=>b===0?0:b+2;
const boardNo=id=>Number(id)===0?0:Number(id)-2;
const itemKey=(b,kind,i)=>boardId(b)+':'+kind+':'+i;
function atlasState(rows){
  const slots=[Array.from({length:23},(_,i)=>itemKey(0,'card',i))];
  const removedLines=new Set(),lineRevs=new Map();
  const names=['观念星丛'],lineCount=[24],hidden=new Set(),trash=new Set();
  for(const {key,value} of rows){
    const [side,kind,n]=key.split(':'),b=boardNo(side);
    if(kind==='board'){
      slots[b]=value.refs.slice();
      names[b]=value.title;
      lineCount[b]=0;
    }
  }
  for(const {key,value,rev} of rows){
    const [side,kind,n]=key.split(':'),b=boardNo(side);
    if(kind==='unlink'&&value.removed)removedLines.add(itemKey(b,'line',+n));
    if(kind==='line')lineRevs.set(key,rev);
    if(kind==='card')slots[b][+n]=key;
    if(kind==='line')lineCount[b]=Math.max(lineCount[b],+n+1);
    if(kind==='hide'&&value.removed)hidden.add(key);
    if(kind==='trash'&&value.removed)trash.add(itemKey(b,'card',+n));
  }
  const sources=new Set(slots.flat());
  const shown=(b,i)=>!!slots[b]?.[i]&&!hidden.has(itemKey(b,'hide',i))&&!trash.has(slots[b][i]);
  return {slots,names,lineCount,hidden,trash,sources,shown,removedLines,lineRevs};
}
function validateChange(state,key,value){
  validateEdit(key,value);
  const [side,kind,n]=key.split(':'),b=boardNo(side),i=Number(n);
  const {slots,names,sources,trash,lineCount,shown}=state;
  const refs=slots[b];
  function check(ok,msg='图板已更新，请刷新后重试'){if(!ok)throw Error(msg)}
  if(kind==='board'){
    check(b<=slots.length);
    check(!names.some((title,j)=>j!==b&&title===value.title),'已有同名图板，请换一个名字');
    if(refs){
      check(value.title===names[b]&&refs.every((ref,k)=>value.refs[k]===ref));
      check(value.refs.length>refs.length,'请至少选择一张新卡片');
    }
    for(const ref of value.refs.slice(refs?.length||0))check(sources.has(ref)&&!trash.has(ref),'档案已删除或不存在');
    return;
  }
  check(refs);
  if(kind==='card')check(i===refs.length||refs[i]===key&&!trash.has(key));
  if(kind==='unlink'){
    const ref=itemKey(b,'line',i);
    check(i<lineCount[b],'找不到这条关联。');
    check((state.lineRevs.get(ref)||0)===value.lineRev,'关联内容已更新，请刷新后重新核对。');
    check(state.removedLines.has(ref)!==value.removed,'关联状态已改变，请刷新查看。');
  }
  if(kind==='line')check(!state.removedLines.has(key),'关联已删除，请先从回收站恢复。');
  if(kind==='line')check(i<=lineCount[b]&&shown(b,value.a)&&shown(b,value.b),'请检查本板的关联端点及编号');
  if(kind==='layout')check(value.points.length===0||value.points.length===refs.length);
  if(kind==='hide')check(refs[i]&&!trash.has(refs[i]));
  if(kind==='trash')check(refs[i]===itemKey(b,'card',i));
}
if(typeof module!=='undefined')module.exports=validateEdit;
