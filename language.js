'use strict';
const languageNames=['zh','de'];
const languageStorage='ideenkonstellation:language';
const languageIndex=code=>languageNames.indexOf((code||'').toLowerCase().split('-')[0]);
function initialLanguage(){
  const url=new URL(location.href);
  const code=url.searchParams.get('lang');
  if(/^en(?:-|$)/i.test(code||'')){
    url.searchParams.set('lang','zh');
    try{history.replaceState(history.state,'',url)}catch{}
    return 0;
  }
  const param=languageIndex(code);
  if(param>=0)return param;
  try{return Math.max(0,languageIndex(localStorage.getItem(languageStorage)))}catch{return 0}
}
let lang=initialLanguage();
const say=(zh,de)=>lang?de:zh;
const uiWords=new Map(interfaceWords.map(row=>[row[0],row]));
const readings=new Map();
for(const row of readingWords){
  readings.set(row[0],row);
  // Visitor values are already escaped by the editor's rendering boundary.
  readings.set(row[0].replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll("'",'&#39;').replaceAll('<','&lt;').replaceAll('>','&gt;'),row);
}
const tr=s=>lang?uiWords.get(s)?.[lang]??s:s;
const readText=s=>lang?readings.get(s)?.[lang]??s:s;
function displayCard(source){
  if(!lang)return source;
  const r={...source};
  for(const k of ['title','author','field','figure','note','source','excerpt'])r[k]=readText(source[k]);
  if(readings.has(source.author))r.latin='';
  return r;
}
function displayLine(line){
  if(!lang)return line;
  const result=line.slice();
  result[3]=readText(line[3]);result[4]=readText(line[4]);
  return result;
}
function uiText(s){
  if(!lang||!s||!/[\u4e00-\u9fff]/.test(s))return s;
  const str=s.trim();
  if(uiWords.has(str))return s.replace(str,tr(str));
  if(str.includes(' · '))return str.split(' · ').map(uiText).join(' · ');
  if(str.includes(' / ')&&!str.startsWith('已选'))return str.split(' / ').map(uiText).join(' / ');
  if(/^[＋‹] /.test(str))return str.slice(0,2)+uiText(str.slice(2));
  if(str.endsWith(' ↗'))return uiText(str.slice(0,-2))+' ↗';
  if(str.includes('。')&&str.indexOf('。')<str.length-1){
    const pieces=str.match(/[^。]+。?/g);
    if(pieces?.every(p=>uiWords.has(p)||p.startsWith('第 ')))return pieces.map(uiText).join(' ');
    return s;
  }
  return str.replace(/^关联回收站（(\d+)）$/,tr('关联回收站')+' ($1)')
    .replace(/^(?:第 |版本 )(\d+)(?: 版)?$/, 'Version $1')
    .replace(/^第 (\d+) 版已公开。$/,'Version $1 veröffentlicht.')
    .replace(/^已保存第 (\d+) 版，请刷新查看。$/,'Version $1 gespeichert. Bitte neu laden.')
    .replace(/^已选 (\d+) \/ (\d+) 张$/,'$1 von $2 gewählt')
    .replace(/^(\d+) 张$/,'$1 Karten')
    .replace(/^无法识别属性「(.+)」。$/,'Unbekanntes Feld „$1“.');
}
// Only interface text and labels. Input values and Markdown are the shared original.
function localizeUI(root){
  if(!lang)return;
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walk.nextNode())){
    if(!node.parentElement.closest('textarea,script,style,[data-original]'))node.nodeValue=uiText(node.nodeValue);
  }
  for(const el of root.querySelectorAll('[placeholder],[aria-label],[title],[alt]')){
    for(const key of ['placeholder','aria-label','title','alt'])if(el.hasAttribute(key))el.setAttribute(key,uiText(el.getAttribute(key)));
  }
}
// Capture only the initial shell, before mounting any cards.
const shellLabels=[];
for(const root of document.querySelectorAll('header, main, footer, aside')){
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walk.nextNode()))if(/[\u4e00-\u9fff]/.test(node.nodeValue)&&!node.parentElement.closest('option'))shellLabels.push([node,null,node.nodeValue]);
  for(const el of [root,...root.querySelectorAll('[aria-label],[title]')]){
    for(const key of ['title','aria-label'])if(el.hasAttribute(key))shellLabels.push([el,key,el.getAttribute(key)]);
  }
}
function renderLanguage(){
  document.documentElement.lang=say('zh-CN','de');
  for(const [el,attr,original] of shellLabels){
    if(attr)el.setAttribute(attr,uiText(original));
    else el.nodeValue=uiText(original);
  }
  for(const el of document.querySelectorAll('.language')){
    el.value=languageNames[lang];
    el.setAttribute('aria-label',say('切换语言','Sprache'));
  }
}
renderLanguage();
