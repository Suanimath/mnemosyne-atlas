// Public API, browser and the repository mirror share this validation contract.
function validateEdit(key, value) {
  function check(valid,msg='档案格式不正确'){if(!valid)throw new Error(msg)}
  check(typeof key==='string' && /^[012]:(card|line|layout):\d{1,2}$/.test(key));
  const [side,kind,n]=key.split(':'), i=Number(n);
  check(String(i)===n&&value&&typeof value==='object'&&!Array.isArray(value));
  function shape(names){check(Object.keys(value).sort().join(' ')==names.split(' ').sort().join(' '))}
  function text(s,max,required=true,paragraph=false){
    check(typeof s==='string'&&s.length<=max&&(!required||s.trim()),'请填写必填项并检查字数');
    check(!/[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s)&&(paragraph||!s.includes('\n')),'文字含不支持的控制字符');
  }
  if(kind==='card'){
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
if(typeof module!=='undefined')module.exports=validateEdit;
