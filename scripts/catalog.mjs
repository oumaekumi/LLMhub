import {readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
export const root=fileURLToPath(new URL('../',import.meta.url));
export const url='https://oumaekumi.github.io/LLMhub/';
export const github='https://github.com/oumaekumi/LLMhub';
export const read=p=>readFileSync(resolve(root,p),'utf8').replaceAll('\r\n','\n');
export const has=p=>existsSync(resolve(root,p));
export const save=(p,text)=>{
  const file=resolve(root,p);
  mkdirSync(dirname(file),{recursive:true});
  writeFileSync(file,text.trimEnd()+'\n');
};
export const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const valid=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
export const {groups}=JSON.parse(read('catalog.json'));
export const categories=[], entries=[];
const seen=new Set(), downloads=new Set();
function register(id,path){
  assert(valid(id)&&!seen.has(path),'Invalid or duplicate path '+path);
  seen.add(path);
}
for(const g of groups){
  register(g.id,g.id);
  for(const c of g.categories){
    c.path=g.id+'/'+c.id;
    c.group=g;
    register(c.id,c.path);
    categories.push(c);
    if(!has(c.path)) continue;
    for(const dir of readdirSync(resolve(root,c.path),{withFileTypes:true})){
      const path=c.path+'/'+dir.name;
      if(!dir.isDirectory()||!has(path+'/module.json'))continue;
      register(dir.name,path);
      const m=JSON.parse(read(path+'/module.json'));
      if(m.published!==true) continue;
      assert(m.title?.trim()&&m.summary?.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(m.date),path);
      if(m.cover)assert(/^assets\/[a-z0-9/-]+\.svg$/.test(m.cover)&&has(m.cover),m.cover);
      if(m.offline){
        assert(/^[A-Za-z0-9-]+\.html$/.test(m.offline)&&!downloads.has(m.offline.toLowerCase()),m.offline);
        downloads.add(m.offline.toLowerCase());
      }
      const body=read(path+'/article.html');
      const ids=new Set(Array.from(body.matchAll(/\bid="([\w-]+)"/g),m=>m[1]));
      for(const alias of m.routes||[])ids.add(alias);
      for(const [name,id] of [...m.shortcuts||[],...m.topics||[],...m.links||[]]){
        assert(name&&ids.has(id),'Missing section '+path+'#'+id);
      }
      entries.push({topics:[],links:[],tags:[],shortcuts:[],metrics:[],...m,path,category:c,body,ids});
    }
  }
}
entries.sort((a,b)=>b.date.localeCompare(a.date)||a.path.localeCompare(b.path));
assert(entries.filter(e=>e.legacyRoot).length<=1,'Only one entry may redirect old URLs');
