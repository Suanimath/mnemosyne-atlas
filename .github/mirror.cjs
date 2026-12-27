const fs=require('node:fs');
const {execFileSync:exec}=require('node:child_process');
const validate=require('../rules.js');
const file='content.json';
const latest=JSON.parse(fs.readFileSync(file,'utf8'));
let cursor=latest.at(-1)?.rev||0;
async function synchronize(){
  for(let batch=0;batch<5;batch++){
    const res=await fetch('https://ideenkonstellation-sync.t1328768252.chatgpt.site/changes?after='+cursor,{redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw new Error('Read failed '+res.status);
    const rows=await res.json();
    if(!Array.isArray(rows)||rows.length>15)throw new Error('Invalid response');
    for(const {rev,key,value,time} of rows){
      if(rev!==cursor+1||!Number.isSafeInteger(time))throw new Error('Invalid revision');
      validate(key,value);
      const i=latest.findIndex(r=>r.key===key);
      if(i>=0)latest.splice(i,1);
      latest.push({key,value,time,rev});
      fs.writeFileSync(file,JSON.stringify(latest,null,2)+'\n');
      exec('git',['add','--',file]);
      exec('git',['commit','-m','Atlas revision '+rev+' ('+key+')','--',file]);
      cursor=rev;
    }
    if(rows.length<15)break;
  }
}
synchronize().catch(e=>{ console.error('Sync failed',e.name);process.exitCode=1; });
