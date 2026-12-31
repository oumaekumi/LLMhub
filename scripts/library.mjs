import {url,github,read,esc,entries,groups,categories} from './catalog.mjs';

const shapes={
  down:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',arrow:'M4 12h16m-6-6 6 6-6 6',
  next:'M9 5l7 7-7 7',folder:'M3 5h7l2 3h9v11H3z',chev:'M6 9l6 6 6-6',
  search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2.5 5.5L21 21',
  moon:'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  cross:'M5 5l14 14M5 19 19 5',book:'M12 6C8 3 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  git:'M9 21v-3c0-1 .2-1.7.9-2.1-4.1-.5-6.4-2-6.4-6.1 0-1.3.5-2.5 1.4-3.4C4.6 5.6 4.6 4.2 5 3q1.6-.1 3.7 1.4a13 13 0 0 1 6.6 0Q17.5 2.9 19 3q.6 1.7.1 3.4a4.6 4.6 0 0 1 1.4 3.4q0 5.6-6.4 6.1.9.6.9 2.2V21M9 19c-4 .9-4-1.9-6-2.4'
};
export const icon=k=>`<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[k]}"/></svg>`;
export const data=p=>'data:image/svg+xml;base64,'+Buffer.from(read(p)).toString('base64');
const routes=e=>[...new Set([...e.shortcuts,...e.topics,...e.links].map(l=>l[1]).concat(e.routes||[]))];
const legacy=entries.find(e=>e.legacyRoot);
export function frame({base,title,summary,path,content,extra='',js='',offline=false,entry}){
  const asset=p=>offline?data(p):base+p;
  const self=entry?.layout==='explorer';
  const prefix=e=>entry===e?'':base+e.path+'/';
  const list=entries.map(e=>{
    const sections=new Map([...e.shortcuts,...e.links,...e.topics].map(item=>[item[1],item]));
    const result=(label,hash,keywords)=>`<a href="${prefix(e)}${hash}" data-keys="${esc(keywords)}">${icon('book')}<b>${esc(label)}</b><span>${esc(hash?e.title:e.category.name)}</span>${icon('next')}</a>`;
    return result(e.title,'',[e.title,...e.tags,e.vendor].join(' '))+[...sections.values()].map(([name,id,...rest])=>result(name,'#'+id,[e.title,name,...rest].join(' '))).join('');
  }).join('');
  const navigation=self?`<nav class="atlas-nav" aria-label="专题章节">${entry.shortcuts.map(([name,id])=>`<a href="#${id}" aria-label="${esc(name)}" data-short="${esc(entry.compact?.[id]||name)}">${esc(name)}</a>`).join('')}</nav>`:'';
  const family=entry?entry.title:'模型目录';
  const directories=groups.map(g=>`<a href="${base+g.id}/">${esc(g.name)}目录${icon('arrow')}</a>${g.categories.map(c=>`<a href="${base+c.path}/">${esc(c.name)}${icon('next')}</a>`).join('')}`).join('');
  const redirect=!path&&legacy?`<script>function openLegacy(){if(${JSON.stringify(routes(legacy))}.includes(location.hash.slice(1)))location.replace('${legacy.path}/'+location.search+location.hash)}addEventListener('hashchange',openLegacy);openLegacy()</script>`:'';
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)} · LLMhub</title>
<meta name="description" content="${esc(summary)}">
<link rel="canonical" href="${url+path}">
<link rel="icon" href="${asset('assets/mark.svg')}">
${redirect}
<script>try{if(localStorage.getItem('hy4-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>
${offline?'<style>'+read('assets/site.css')+'</style>':'<link rel="stylesheet" href="'+base+'assets/site.css">'}
${extra}
</head>
<body class="${entry?'reading':'library'}">
<header class="mast"><div class="bar frame">
<a href="${base}" class="logo"><img width="37" height="37" alt="" src="${asset('assets/mark.svg')}">LLMhub</a>
<div class="directory">
<button aria-expanded="false" aria-controls="directories">${esc(family)} ${icon('chev')}</button>
<div id="directories" hidden>${directories}</div>
</div>
${navigation}
<div class="utility">
<button class="find" aria-label="搜索模型或机制" title="搜索 (/)">${icon('search')}<span>搜索模型或机制</span><kbd>/</kbd></button>
${self?`<button data-source aria-label="参考资料" title="参考资料">${icon('book')}</button>${!offline&&entry.offline?`<a download title="下载离线版" aria-label="下载离线版" href="${base}downloads/${entry.offline}">${icon('down')}</a>`:''}`:`<a href="${github}" aria-label="GitHub" title="GitHub 仓库" target="_blank" rel="noopener">${icon('git')}</a>`}
<button id="theme" aria-label="切换主题">${icon('moon')}${icon('sun')}</button>
</div></div></header>
<dialog class="finder" aria-label="站内搜索">
<form method="dialog">${icon('search')}<input type="search" placeholder="搜索模型、章节或机制" autofocus aria-label="搜索词"><button aria-label="关闭搜索">${icon('cross')}</button></form>
<div class="results">${list}</div>
<p hidden>没有找到匹配的条目，试试模型名或机制名称。</p>
</dialog>
${content}
${offline?'<script>'+read('assets/site.js')+'</script>':'<script src="'+base+'assets/site.js"></script>'}
${js}
</body>
</html>`;
}

const loop=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function diagram(key){
  const cell=(x,y,s,color,r=2)=>`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="${color}"/>`;
  const blocks=(color)=>loop(3,i=>`<g transform="translate(58 ${61-i*16})"><path d="M-43 0v5L0 27l43-22V0Z" fill="${color}" opacity=".85"/><path d="M0-22 43 0 0 22-43 0Z" stroke="#fff" fill="${color}" fill-opacity="${.38+.23*i}"/><path d="M-43 0 0 22 43 0" stroke="#fff" fill="none"/></g>`);
  const sparse=key==='index';
  const hue=sparse?'#099e8e':'#7d5ae4';
  let art=blocks('#3377f5');
  if(sparse||key==='window')art=loop(8,y=>loop(10,x=>{
    const active=x<=y+2&&(sparse?x===y+2||[0,2,5].includes((x+y*3)%8):x>=y);
    return cell(8+x*10,8+y*10,8,active?hue:sparse?'#ccefe9':'#e1dbfd');
  }));
  if(key==='memory')art=loop(4,i=>`<g transform="translate(12 ${9+i*21})"><rect width="94" height="15" rx="4" fill="${i===1?'#ef8e32':'#ffe2bb'}"/>${loop(6,j=>cell(8+j*14,4,7,i===1?'white':'#ffb057',1))}</g>`);
  if(key==='latent')art=loop(9,i=>`<path d="M13 ${8+i*10} 51 ${38+i*2.5}H65L103 ${8+i*10}" stroke="#3c88f0" stroke-width="1.6" fill="none" opacity=".52"/>`)+[9,98].map(x=>loop(8,y=>cell(x,5+y*11,9,'#60a5fa'))).join('')+loop(3,y=>cell(52,31+y*12,11,'#2563eb'));
  if(key==='route')art=loop(5,i=>`<path d="M15 47 58 ${9+19*i} 101 47" fill="none" stroke="${i%2?'#03adba':'#b6e2e5'}" stroke-width="2"/>${cell(51,2+19*i,14,i%2?'#0696ad':'#b6e2e5',4)}`)+[7,93].map(x=>cell(x,39,16,'#00aec2',8)).join('');
  if(key==='tensor')art=loop(3,i=>`<g transform="translate(${15+i*14} ${29-10*i})"><rect width="56" height="56" rx="5" fill="#d0c3ff" stroke="#7358eb" stroke-width="2"/>${loop(4,k=>loop(4,j=>cell(k*13+3,j*13+3,11,'#9175f3')))}</g>`);
  if(key==='graph')art='<path d="M58 12V28H24V56M58 28H92V56M24 55V70H92V55M58 70V84" stroke="#81b4ff" stroke-width="2.4" fill="none"/>'+[[39,4],[5,40],[73,40],[39,76]].map(([x,y],i)=>`<rect x="${x}" y="${y}" width="38" height="16" rx="5" fill="${i===1||i===2?'#8bbfff':'#3775ee'}"/>`).join('');
  if(key==='weights')art=loop(5,i=>`<rect x="${12+i*19}" y="${62-i*13}" width="14" height="${20+i*13}" rx="3" fill="#16ad88" opacity="${.25+i*.18}"/>`);
  return `<svg class="mini" viewBox="0 0 116 96" aria-hidden="true">${art}</svg>`;
}
function spotlight(e,base){
  const link=base+e.path+'/';
  return `<section class="splash">
  <div class="frame spotlight">
    <div class="copy"><div class="by"><a href="${base+e.category.path}/">${esc(e.category.name)}</a><i></i>${esc(e.subtitle||e.category.subtitle)}</div>
    <h1>${esc(e.title)}</h1><p>${esc(e.summary)}</p>
    <dl>${e.metrics.map(([value,label])=>`<div><dt>${esc(value)}</dt><dd>${esc(label)}</dd></div>`).join('')}</dl>
    <div class="cta"><a href="${link}">探索模型架构 ${icon('arrow')}</a>${e.offline?`<a href="${base}downloads/${e.offline}" download>${icon('down')} 下载离线版</a>`:''}</div></div>
    ${e.cover?`<a class="illustration" href="${link}" aria-label="打开${esc(e.title)}架构总览"><img src="${base+e.cover}" width="680" height="432" alt="多层注意力与数据流示意"></a>`:''}
  </div></section>
  ${e.topics.length?`<section class="frame topics"><div class="topic-title"><h2>专题导览</h2>
    <div class="switches" aria-label="筛选专题">${['全部',...new Set(e.topics.map(t=>t[2]))].map((name,i)=>`<button data-filter="${esc(name)}" aria-pressed="${!i}">${esc(name)}</button>`).join('')}</div></div>
    <div class="tiles">${e.topics.map(([name,id,tag,desc,k])=>`<a data-tag="${esc(tag)}" href="${link}#${id}"><div><h3>${esc(name)}</h3><p>${esc(desc)}</p></div>${diagram(k)}</a>`).join('\n')}</div></section>`:''}`;
}

export function library(g,c){
  const path=c?c.path+'/':g?g.id+'/':'',base=c?'../../':g?'../':'./';
  const filtered=entries.filter(e=>c?e.category===c:g?e.category.group===g:true);
  const title=c?c.name:g?g.name+'目录':'大模型架构图解';
  const summary=(c||g||groups[0]).summary;
  const content=`<main>${!g&&entries.length?spotlight(entries[0],base):''}
    ${g||entries.length>1?`<section class="frame catalog">
    ${g?`<div class="crumbs"><a href="${base}">首页</a>${c?` / <a href="../">${esc(g.name)}目录</a>`:''} / ${esc(title)}</div><h1>${esc(title)}</h1><p>${esc(summary)}</p>`:'<h2>所有模型</h2>'}
    ${!c?`<div class="families">${categories.filter(t=>!g||t.group===g).map(t=>`<a href="${base+t.path}/">${esc(t.name)} ${icon('next')}</a>`).join('')}</div>`:''}
    ${filtered.map(e=>`<article><div>${e.cover?`<a href="${base+e.path}/" aria-label="查看${esc(e.title)}"><img width="230" height="146" src="${base+e.cover}" alt=""></a>`:''}</div><div><small>${esc(e.category.name)}　·　${esc(e.subtitle||'')}</small><h2><a href="${base+e.path}/">${esc(e.title)} ${icon('arrow')}</a></h2><p>${esc(e.summary)}</p>
    <div class="families">${e.shortcuts.map(([label,id])=>`<a href="${base+e.path}/#${id}">${esc(label)}</a>`).join('')}${e.offline?`<a href="${base}downloads/${e.offline}" download>${icon('down')} 离线版</a>`:''}</div></div></article>`).join('')||'<p>暂无已发布的专题。</p>'}</section>`:''}
  </main>
  <footer class="frame foot"><span>LLMhub　/　大模型架构图解</span><a href="${github}">GitHub ${icon('arrow')}</a></footer>`;
  return frame({base,title,path,summary,content:content.replace(/ +$/gm,'')});
}
