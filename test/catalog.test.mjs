import test from 'node:test';
import assert from 'node:assert/strict';
import {entries,groups,categories,read,has,valid} from '../scripts/catalog.mjs';
import {library} from '../scripts/library.mjs';

test('generated library and category pages are current',()=>{
  assert.equal(read('index.html').trim(),library().trim());
  for(const g of groups)assert.equal(read(g.id+'/index.html').trim(),library(g).trim());
  for(const c of categories)assert.equal(read(c.path+'/index.html').trim(),library(c.group,c).trim());
  assert.doesNotMatch(read('index.html'),/rx="#/);
  assert.match(read('index.html'),/models\/hunyuan\/hy4-flash\//);
  for(const key of ['../','..','hi/there','UPPER',''])assert.equal(valid(key),false);
});

test('all generated internal paths resolve from a project subdirectory',()=>{
  const pages=['',...groups.map(g=>g.id+'/'),...categories.map(c=>c.path+'/'),...entries.map(e=>e.path+'/')];
  for(const dir of pages){
    const body=read(dir+'index.html');
    const ids=[...body.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,new Set(ids).size,dir);
    for(const [,link] of body.matchAll(/(?:href|src)="([^"]+)"/g)){
      if(/^(#|https:|data:)/.test(link)) continue;
      const resolved=new URL(link,'https://example.org/LLMhub/'+dir);
      assert.ok(resolved.pathname.startsWith('/LLMhub/'),link);
      const path=resolved.pathname.slice(8);
      assert.ok(has(path+(path.endsWith('/')||!path?'index.html':'')),dir+link);
      const e=entries.find(e=>e.path+'/'===path);
      if(resolved.hash&&e)assert.ok(e.ids.has(resolved.hash.slice(1)),link);
    }
  }
});

test('offline edition embeds the same article and scripts',()=>{
  for(const e of entries.filter(e=>e.offline)){
    const file=read('downloads/'+e.offline);
    assert.doesNotMatch(file,/<(?:script|img)\b[^>]*\bsrc="(?!data:)|rel="stylesheet"/);
    assert.ok(file.includes(e.body));
    for(const p of ['assets/site.js','assets/site.css',e.path+'/script.js',e.path+'/style.css']){
      if(has(p)) assert.ok(file.includes(read(p)),p);
    }
  }
});
