import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {read} from '../scripts/catalog.mjs';

const code=read('models/hunyuan/hy4-flash/script.js');
const data=code.slice(code.indexOf('const sparse='),code.indexOf('let layer='));
const count=code.slice(code.indexOf('function selectedCount('),code.indexOf('const scoresBuffer'));
const f=runInNewContext(data+count+';({sparse,memory,selectedCount,targets,range})');

test('layer profile and cache reuse',()=>{
  const all=f.range(42);
  assert.equal(all.filter(f.sparse).length,12);
  assert.equal(all.filter(i=>!f.sparse(i)).length,30);
  assert.deepEqual([...all.filter(f.memory)],[1,11,21,31]);
  assert.deepEqual([...f.targets],[25,29,33,37,41]);
  assert.ok(f.targets.every(f.sparse));
});

test('IndexPool keeps the causal part of the current group',()=>{
  for(let q=0;q<8192;q++){
    const total=f.selectedCount(q);
    assert.ok(total<=q+1&&total<=2048);
    assert.equal(total,q<2048?q+1:2045+q%4);
  }
});

test('canonical and old URLs both have entry points',()=>{
  const home=read('index.html');
  for(const id of ['decoder','indexpool','engram','swa','mla','qkv','trace','distribution','vision','dfly','map-panel','tensor','home']){
    assert.ok(home.split('location.replace')[0].includes('"'+id+'"'),id);
  }
  new Function(code);
});
