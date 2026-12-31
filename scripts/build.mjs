import {url,read,has,save,esc,groups,categories,entries} from './catalog.mjs';
import {library,frame} from './library.mjs';

function guide(entry,offline=false){
  const {path,title,subtitle,summary,body}=entry;
  const base=offline?url:'../../../';
  const asset=file=>{
    const p=path+'/'+file;
    if(!has(p))return '';
    if(p.endsWith('.js'))return offline?`<script>\n${read(p)}</script>`:`<script src="./${file}"></script>`;
    return offline?`<style>\n${read(p)}</style>`:`<link rel="stylesheet" href="./${file}">`;
  };
  const plain=`<main class="frame article"><a href="${base+entry.category.path}/">${esc(entry.category.name)}</a><h1>${esc(title)}</h1><p>${esc(summary)}</p>${body}</main>`;
  return frame({base,path:path+'/',summary,entry,offline,title:[title,subtitle].filter(Boolean).join(' · '),
    content:entry.layout==='explorer'?body:plain,extra:asset('style.css'),js:asset('script.js')});
}
const files=new Map([['index.html',library()]]);
for(const g of groups)files.set(g.id+'/index.html',library(g));
for(const c of categories)files.set(c.path+'/index.html',library(c.group,c));
for(const e of entries){
  files.set(e.path+'/index.html',guide(e));
  if(e.offline)files.set('downloads/'+e.offline,guide(e,true));
}
for(const [path,html] of files){
  if(path.startsWith('downloads/')&&/src="(?!data:)|rel="stylesheet"/.test(html))throw Error('Offline dependency in '+path);
  save(path,html);
}
const table=['<!-- catalog:start -->','| 分组 | 系列 | 专题 | 离线版 |','| --- | --- | --- | --- |',
 ...entries.map(e=>`| [${e.category.group.name}](${url+e.category.group.id}/) | [${e.category.name}](${url+e.category.path}/) | [${e.title}](${url+e.path}/) | ${e.offline?'[下载]('+url+'downloads/'+e.offline+')':'—'} |`),
 '<!-- catalog:end -->'].join('\n');
save('README.md',read('README.md').replace(/<!-- catalog:start -->[\s\S]*?<!-- catalog:end -->/,()=>table));
console.log('Built '+files.size+' pages for '+entries.length+' model(s).');
