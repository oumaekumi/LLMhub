import {categories,valid,has,save,esc} from './catalog.mjs';

const [, ,target='',name='']=process.argv;
const parts=target.split('/');
if(parts.length!==3||!parts.every(valid)||!name.trim()){
  throw Error('Usage: node scripts/new.mjs models/hunyuan/example "Model name"');
}
if(!categories.some(c=>c.path===parts.slice(0,2).join('/')))throw Error('Register this category in catalog.json first.');
if(has(target))throw Error('Directory already exists: '+target);
const meta={
  title:name,subtitle:'',published:false,date:new Date().toISOString().slice(0,10),
  summary:'',tags:[],shortcuts:[['架构总览','structure'],['资料来源','sources']],offline:parts[2]+'.html'
};
save(target+'/module.json',JSON.stringify(meta,null,2));
save(target+'/article.html','<section id="structure"><h2>'+esc(name)+' 的模型架构</h2></section>\n<section id="sources"><h2>资料来源</h2></section>');
console.log('Draft: '+target);
