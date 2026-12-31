'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const pad=n=>String(n).padStart(2,'0'), fmt=n=>n.toLocaleString('en-US');
const icons={
cube:'M12 2 2.7 7.2v9.6L12 22l9.3-5.2V7.2L12 2ZM3 7.3l9 5.2 9-5.2M12 12.5V22M7.3 4.7l9.4 5.1',
book:'M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14',
moon:'M20.9 13.3A9.1 9.1 0 1 1 10.7 3.1 7.1 7.1 0 0 0 20.9 13.3Z',
sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
layers:'M12 2 2 7.5 12 13l10-5.5L12 2ZM2 12l10 5.5L22 12M2 16.5 12 22l10-5.5',
flow:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
expand:'M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5',
shrink:'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5',
cursor:'M4 3l16 7-7 2 7 7-2 2-7-7-2 7Z',
arrow:'M4 12h16m-6-6 6 6-6 6',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',play:'M6 4v16l13-8Z',pause:'M7 5h3v14H7zM15 5h3v14h-3z',
grid:'M3 3h7v7H3zM3 14h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7z',
branch:'M4 9h6v6H4zM16 3h5v5h-5zM16 16h5v5h-5zM10 12h3V5.5h3M13 12v6.5h3',
tensor:'M3 8l9-5 9 5v9l-9 5-9-5ZM3 8l9 5 9-5M12 13v9M7.5 5.5l9 5v9M7.5 19.5v-9l9-5',
download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',link:'M15 3h6v6M10 14 21 3M10 5H4v15h15v-6',
close:'M6 6l12 12M18 6 6 18',text:'M5 7V4h14v3m-7-3v16m-4 0h8',
image:'M3 4h18v16H3zM3 17l5-5 5 5 3-3 5 5M15 9a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0Z',
output:'M4 20V4h10M4 20h10m-3-8h10m-5-5 5 5-5 5',
flash:'m14 2-11 12h8l-1 8 11-12h-8Z'};
const ico=name=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}" ${['play','pause'].includes(name)?'fill="currentColor"':''}/></svg>`;
$$('[data-icon]').forEach(e=>e.outerHTML=ico(e.dataset.icon));
const tabs=(root,attr,key)=>$$(root+' [data-'+attr+']').forEach(b=>{let on=b.dataset[attr]===key;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)});
const listen=(root,key,fn)=>$(root).addEventListener('click',e=>{const el=e.target.closest('[data-'+key+']');if(el&&!el.disabled)fn(el.dataset[key],el)});
const pairs=items=>`<dl>${items.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const sparse=n=>n===0||n%4===1, memory=n=>[1,11,21,31].includes(n), targets=[25,29,33,37,41];
const type=n=>sparse(n)?'IndexPool':'SWA', range=n=>Array.from({length:n},(_,i)=>i);
let layer=1, filter='all', mode='pre', path='main', at=0, lab='moe', token=3;
const modules=[
{title:'文本嵌入',en:'Token Embedding',icon:'text',desc:'分词器将文本转换成 token ID。嵌入表为每个 ID 取出一个 3,072 维向量，作为主干的文本输入。',params:[['词表大小','120,832'],['嵌入维度','3,072'],['输入形状','[B, S]'],['输出形状','[B, S, 3072]']],action:'追踪输入张量'},
{title:'视觉编码器',en:'Vision Encoder',icon:'image',desc:'由 SigLIP2 训练而来的 ViT 提取图像特征。每 2 × 2 个相邻特征合并后，经过 MLP 投影到语言模型的隐藏空间。',params:[['编码器深度','27 层'],['图像分块','16 × 16 px'],['隐藏维度','1,152'],['注意力头','16']],action:'查看图像形状变化'},
{title:'语言模型主干',en:'Transformer',icon:'layers',desc:'42 层 Transformer 交替使用稀疏注意力和滑动窗口注意力。每层通过 iHC 的 4 路残差流传递信息。',params:[['隐藏维度','3,072'],['稀疏注意力','12 层 · 32 头'],['滑动窗口','30 层 · 64 头'],['前馈网络','1 Dense + 41 MoE']],action:'探索层分布'},
{title:'输出投影',en:'LM Head',icon:'output',desc:'将 4 路残差合并并归一化，再投影到整个词表。最后一个位置的 logits 用于选择下一个 token。',params:[['输入维度','3,072'],['输出维度','120,832'],['与嵌入共享权重','否'],['单步输出','[B, 1, 120832]']],action:'追踪输出张量'},
{title:'投机解码',en:'DFly2',icon:'flash',desc:'草稿网络复用主模型的 KV 缓存和稀疏索引，先提出候选 token，再由主模型验证。此分支在部署支持时启用。',params:[['草稿网络','5 层'],['参数量','0.85B'],['单次读取','≤ 2,048 个位置'],['独立 KV 缓存','无需']],action:'查看复用层映射'}
];
// Geometry in the overview is illustrative. Every backbone slice is drawn in layer order.
let mod=2, view='3d', playing=null, builtView='';
const palettes={
  aqua:['#a4fbec','#4edbc9','#11afa3','#057f7e','#086360'],
  sky:['#c4e1ff','#83b5ff','#528df0','#326bcf','#244fa5'],
  violet:['#ebdfff','#bca5fc','#9377eb','#7154cc','#5542a0'],
  gold:['#ffe7ac','#ffca70','#f4a94e','#dc7b26','#b96119'],
  cyan:['#baf4ff','#60d7ee','#1baace','#1380ab','#115d8d']
};
const grad=(id,cols,vertical=false)=>`<linearGradient id="${id}" x1="0" y1="0" x2="${vertical?0:1}" y2="${vertical?1:0}">${cols.map((c,i)=>`<stop offset="${i/(cols.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const defs=`<defs>
${Object.entries(palettes).map(([p,[a,b,c,d,e]])=>grad(p+'Top',[a,b,c],true)+grad(p+'L',[d,c,b,c])+grad(p+'R',[d,e,d,c])+grad(p+'Chip',[b,c,d],true)).join('')}
<filter id="blur" x="-40%" y="-80%" width="180%" height="280%"><feGaussianBlur stdDeviation="8"/></filter>
<marker id="arrow" markerWidth="7" markerHeight="7" orient="auto" refX="6" refY="3.5"><path d="M0 0 7 3.5 0 7Z" fill="#89a5b9"/></marker>
<marker id="share" markerWidth="7" markerHeight="7" orient="auto" refX="6" refY="3.5"><path d="M0 0 7 3.5 0 7Z" fill="#d99a47"/></marker>
</defs>`;
function rhomb(w,h,y=0){
 return `M${-w+4} ${y-2} L-5 ${y-h+2} Q0 ${y-h} 5 ${y-h+2}L${w-4} ${y-2}Q${w+2} ${y} ${w-4} ${y+2}L5 ${y+h-2}Q0 ${y+h} -5 ${y+h-2}L${-w+4} ${y+2}Q${-w-2} ${y} ${-w+4} ${y-2}Z`
}
function plate(w,h,d,y,p,edge=false){
 const left=`M${1-w} ${y}q0 1 3 2L-5 ${y+h-2}q2.5 1 5 1v${d}q-2.5 0-5-1L${4-w} ${y+2+d}q-3-1-3-2Z`;
 return `<path d="${left}" fill="url(#${p}L)"/><path d="${left}" transform="scale(-1 1)" fill="url(#${p}R)"/><path d="${rhomb(w,h,y)}" fill="url(#${p}Top)" stroke="${edge?'#ebffff':palettes[p][0]}" stroke-width="${edge?1:.6}"/>`
}
const floor=(w,h,y)=>`<path d="${rhomb(w,h,y)}" fill="#15386b" opacity=".2" filter="url(#blur)"/>`;
function backbone(){
 let a=floor(137,60,96);
 for(let i=0;i<42;i++){
   const y=82-i*3.35-Math.floor((i+2)/4)*3.3, p=sparse(i)?'aqua':'sky';
   a+=plate(133,58,sparse(i)?4.6:2.65,y,p);
   if(memory(i)) a+=`<path d="M-114 ${y+6}l6 3 0 6-6-3Z" fill="#ffbd54" stroke="#fff4d9" stroke-width=".7"/>`;
   if(sparse(i)){
    for(let k=0;k<5;k++)a+=`<circle cx="${103-k*6}" cy="${y+15.8+k*2.6}" r="1.05" fill="#d0fff4" opacity="${k<3?.96:.45}"/>`;
   }
 }
 // Top surface of L41
 a+=`<g transform="translate(0 -92.35)">
 <path d="${rhomb(124,54)}" fill="none" stroke="#eefffc" stroke-width="1.1" opacity=".85"/>
 <g transform="matrix(1 .432 -1 .432 0 0)" fill="none" stroke="#e5fffb">`;
 for(let i=-4;i<=4;i++){
   a+=`<path d="M-55 ${i*12}H55M${i*12} -55V55" opacity=".34" stroke-width=".8"/>`;
 }
 for(let rot=0;rot<360;rot+=90){
  a+=`<g transform="rotate(${rot})">`;
  for(let j=-2;j<=2;j++)a+=`<path d="M${j*9} 26v10l${j*3} 6v8" opacity=".85" stroke-width="1.3"/><circle cx="${j*12}" cy="50" r="1.7" fill="#fff"/>`
  a+='</g>';
 }
 a+=`</g>${plate(64,28,4,-4,'aqua',true)}<g transform="matrix(1 .432 -1 .432 0 -4)">`;
 for(let j=0;j<16;j++)a+=`<rect x="${(j%4)*13-25}" y="${Math.floor(j/4)*13-25}" width="11" height="11" rx="1.8" fill="${j%3?'#f4fffe':'#c6fff8'}" opacity="${.76+(j%4)*.06}"/>`;
 return a+'</g></g>';
}
function smallBlock(i){
 const p=['sky','violet','','cyan','gold'][i],count=[3,5,0,2,5][i];
 let a=floor(60,28,27);
 for(let j=0;j<count;j++) a+=plate(62,28.5,5.7,18-j*7.4,p,true);
 let y=18-(count-1)*7.4;
 a+=`<path d="${rhomb(53,24,y)}" stroke="#fff" stroke-opacity=".77" fill="none"/>`;
 if(i===3){
  for(let j=0;j<4;j++){
   const h=[17,31,47,24][j];
   const x=(j-1.5)*14,base=y+x*.38;
   a+=`<g transform="translate(${x} ${base})"><path d="M-7 -${h}l7 3v${h}l-7-3z" fill="#51d3ec"/><path d="M7 -${h}l-7 3v${h}l7-3z" fill="#1486ad"/><path d="M-7 -${h}l7-3 7 3-7 3z" fill="#b0f9fd"/></g>`;
  }
 }else{
  const art=['<path d="M-17 -16h34v8H5v25H-5V-8h-12Z"/>','<rect x="-22" y="-17" width="44" height="34" rx="5" fill="none" stroke="#fff" stroke-width="4"/><circle cx="-10" cy="-5" r="4"/><path d="M-21 14 -7 2 0 8 9-4 21 10 21 15 -21 15Z"/>','','','<path d="M5 -22 -18 4H-3L-7 22 20-6H5Z"/>'][i];
  a+=`<g transform="translate(0 ${y}) matrix(1 .43 -1 .43 0 0)" fill="#fff">${art}</g>`;
 }
 return a;
}
const tower=backbone(), blocks=[smallBlock(0),smallBlock(1),tower,smallBlock(3),smallBlock(4)];
function wire(d,share=false){
 return `<path d="${d}" class="wire ${share?'share':''}" marker-end="url(#${share?'share':'arrow'})"/>${playing&&!matchMedia('(prefers-reduced-motion:reduce)').matches?`<circle class="pulse" r="4"><animateMotion dur="1.9s" repeatCount="indefinite" path="${d}"/></circle>`:''}`;
}
function corners(x,y,w,h,r=13){
 return `<path transform="translate(${x} ${y})" d="M0 ${r}V0H${r} M${w-r} 0H${w}V${r} M0 ${h-r}V${h}H${r} M${w-r} ${h}H${w}V${h-r}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" opacity=".68"/>`;
}
const shortNames=['文本嵌入','视觉编码器','语言模型主干','输出投影','投机解码'];
const captions=['Token Embedding','ViT × 27 + MLP','Transformer × 42','LM Head','DFly2 × 5'];
function isoNode(i,x,y,scale){
 const main=i===2,w=main?151:91,h=main?159:57,ly=main?169:75;
 return `<g class="node ${mod===i?'chosen':''}" data-node="${i}" role="button" tabindex="0" aria-label="${modules[i].title}" aria-pressed="${mod===i}" transform="translate(${x} ${y}) scale(${scale})"><rect class="hit" x="${-w}" y="${-h}" width="${2*w}" height="${h+ly+32}" rx="13"/>
 <g class="corners">${corners(-w,-h,2*w,h+(main?151:54))}</g><g class="drawing">${blocks[i]}</g>
 <text y="${ly}" class="mainlabel" text-anchor="middle">${shortNames[i]}</text>
 <text y="${ly+21}" class="sublabel" text-anchor="middle">${captions[i]}</text></g>`;
}
function drawArt(){
 const key=view+matchMedia('(max-width:620px)').matches+Boolean(playing);
 if(builtView===key){
  $$('#art .node').forEach(el=>{
   const on=Number(el.dataset.node)===mod;
   el.classList.toggle('chosen',on);el.setAttribute('aria-pressed',on)
  });
  return
 }
 builtView=key;
 const mobile=matchMedia('(max-width:620px)').matches;
 const pos=mobile?[[98,56,.9],[332,56,.9],[215,274,.74],[98,469,.94],[332,469,.94]]:[[133,85,1.05],[133,267,1.05],[460,190,1],[787,85,1.05],[787,267,1.05]];
 const lines=mobile?['M98 149V165Q98 174 107 174H132Q141 174 141 183V191','M332 149V165Q332 174 323 174H298Q289 174 289 183V191','M141 343V391Q141 400 131 400H98V414','M289 343V391Q289 400 299 400H332V414']:['M207 94H245Q263 94 263 112V140Q263 158 281 158H321','M207 280H245Q263 280 263 262V238Q263 220 281 220H321','M599 158H640Q658 158 658 140V112Q658 94 676 94H713','M599 220H640Q658 220 658 238V262Q658 280 676 280H713'];
 let body=lines.map((d,i)=>wire(d,i===3)).join('')+pos.map(([x,y,s],i)=>isoNode(i,x,y,s)).join('');
 if(view==='flow')body=flowArt(mobile);
 $('#art').innerHTML=`<svg viewBox="0 0 ${mobile?'430 570':'920 392'}" xmlns="http://www.w3.org/2000/svg" aria-label="文本与图像进入语言主干，输出词表分数，DFly2 复用主干缓存">${defs}${body}</svg>`;
}
function flowArt(mobile){
 const positions=mobile?[[104,65],[326,65],[215,270],[104,505],[326,505]]:[[133,103],[133,282],[460,196],[787,103],[787,282]];
 const lines=mobile?['M104 108V151H168V176','M326 108V151H262V176','M168 364V403H104V458','M262 364V403H326V458']:['M230 103H276V144H327','M230 282H276V248H327','M593 144H642V103H687','M593 248H642V282H687'];
 const sub=['[B, S, 3072]','2 × 2 → 3072','[B, S, 4, 3072]','[B, S, 120832]','KV & Index × 5'];
 return lines.map((d,i)=>wire(d,i===3)).join('')+positions.map(([x,y],i)=>{
  const main=i===2,w=main?130:96,h=main?90:43,col=['var(--blue)','var(--purple)','var(--accent)','var(--blue)','var(--orange)'][i];
  return `<g transform="translate(${x} ${y})" data-node="${i}" tabindex="0" role="button" class="node" aria-label="${modules[i].title}" aria-pressed="${mod===i}"><rect x="${-w}" y="${-h}" width="${2*w}" height="${2*h}" rx="12" fill="var(--paper)" stroke="${col}" class="flow-box"/><rect class="hit" x="${-w}" y="${-h}" width="${2*w}" height="${2*h}" rx="12"/><text text-anchor="middle" y="${main?-57:-6}" class="mainlabel">${shortNames[i]}${main?' × 42':''}</text>
  ${main?['iHC → MLA → 残差','iHC → FFN → 残差'].map((s,j)=>`<rect x="-110" y="${-38+45*j}" width="220" height="35" fill="var(--pale)" rx="6"/><text x="0" y="${-15+45*j}" text-anchor="middle" font-size="15" fill="var(--accent)">${s}</text>`).join(''):''}
  <text text-anchor="middle" y="${main?70:20}" class="sublabel">${sub[i]}</text></g>`;
 }).join('');
}
function showModule(n){
 mod=(n+5)%5;let m=modules[mod];
 $('#slideNo').textContent=pad(mod+1)+' / 05';
 $('#module').innerHTML=`<div class="row"><span class="module-icon">${ico(m.icon)}</span><h3>${m.title}</h3></div><p>${m.desc}</p>${pairs(m.params)}${mod===2?'<button class="learnlink" id="entry">'+ico('book')+'从一个 token 读懂注意力'+ico('right')+'</button>':''}<button class="btn primary" id="jump">${m.action}${ico('arrow')}</button>`;
 if($('#entry'))$('#entry').onclick=async()=>{stopTour();await exitFull();showLesson(0,false,false);go('attention')};
 $('#jump').onclick=async()=>{
   stopTour();await exitFull();
   if(mod===2)go('distribution');
   else if(mod===4){$('#draft').open=true;go('draft')}
   else traceTo(mod===1?'vision':'main',mod===3?-1:0);
 };
 drawArt();
}
const go=id=>navigate(id);
function stopTour(){
 if(!playing&&$('#tour').textContent)return;
 clearInterval(playing);playing=null;
 $('#tour').innerHTML=ico('play')+'播放流程';
 drawArt();
}
$('#tour').onclick=()=>{
 if(playing){stopTour();return}
 let step=0;playing=setInterval(()=>{
 if(++step>=modules.length){stopTour();return}
 showModule(step);
 },3600);
 $('#tour').innerHTML=ico('pause')+'停止播放';showModule(0)
};
listen('#views','view',key=>{view=key;tabs('#views','view',view);drawArt()});
listen('#art','node',key=>{stopTour();showModule(+key)});
$('#art').addEventListener('keydown',e=>{
 if(e.target.dataset.node&&['Enter',' '].includes(e.key)){
  e.preventDefault();stopTour();showModule(+e.target.dataset.node);$('#art [data-node="'+mod+'"]').focus({preventScroll:true})
 }
});
$$('[data-modstep]').forEach(b=>b.onclick=()=>{stopTour();showModule(mod+Number(b.dataset.modstep))});
matchMedia('(max-width:620px)').onchange=()=>{if(!$('#overview').hidden)drawArt();else builtView=''};
function updateFull(){
 const full=document.fullscreenElement||$('#overview').classList.contains('enlarged');
 $('#expand').innerHTML=ico(full?'shrink':'expand');
 $('#expand').title=full?'退出全屏':'放大架构图';$('#expand').setAttribute('aria-label',$('#expand').title)
}
async function exitFull(){
 if(document.fullscreenElement) await document.exitFullscreen();
 $('#overview').classList.remove('enlarged');document.body.style.overflow='';updateFull()
}
$('#expand').onclick=async()=>{
 if(document.fullscreenElement||$('#overview').classList.contains('enlarged'))return exitFull();
 try{await $('#overview').requestFullscreen()}catch{$('#overview').classList.add('enlarged');document.body.style.overflow='hidden';updateFull()}
};
document.addEventListener('fullscreenchange',updateFull);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#overview').classList.contains('enlarged'))exitFull()});
function matches(n,f=filter){
 return f==='all'||(f==='sparse'&&sparse(n))||(f==='swa'&&!sparse(n))||(f==='dense'&&n===0)||(f==='mem'&&memory(n))
}
const layerName=n=>`L${pad(n)} · ${type(n)} · ${n?'LatentMoE':'Dense'}${memory(n)?' · Engram':''}`;
$('#layers').innerHTML=range(42).map(n=>`<button class="cell ${sparse(n)?'sparse':'swa'} ${n===0?'dense':''}" data-idx="${n}" title="${layerName(n)}" aria-label="${layerName(n)}"><i>${memory(n)?'<span class="diamond"></span>':''}</i>${pad(n)}</button>`).join('');
$('#layer-select').innerHTML=range(42).map(n=>`<option value="${n}">L${pad(n)} · ${type(n)}</option>`).join('');
$('#draft-map').innerHTML=targets.map((n,i)=>`<button class="btn soft" data-target="${n}">草稿层 ${i} ← L${n}</button>`).join('');
function selectLayer(n,update=true){
 if(!matches(n))filter='all';
 layer=n;$('#layer-select').value=n;lessonLinks(n);
 tabs('#filters','filter',filter);
 $$('.cell').forEach((b,i)=>{b.classList.toggle('dim',!matches(i));b.classList.toggle('active',i===n);b.setAttribute('aria-pressed',n===i)});
 const sp=sparse(n),mem=memory(n),df=targets.indexOf(n);
 $('#layer-summary').innerHTML=`<strong class="mono">L${pad(n)}</strong><div class="layer-meta"><span class="tag ${sp?'':'blue'}">${sp?'IndexPool 稀疏注意力':'SWA 滑动窗口'}</span><span>${sp?'32 头 · 最多 2,048 个位置':'64 头 · 窗口 512'}</span><span>${n?'LatentMoE · 16 + 1 专家':'Dense · 13,824 维'}</span>${mem?'<span class="tag amber">Engram</span>':''}${df>=0?`<span class="tag amber">DFly2 → 草稿层 ${df}</span>`:''}</div>`;
 const parts=[['4 路残差输入','[B,S,4,3072]'],...(mem?[['Engram 注入','2-gram + 3-gram','mem']]:[]),['iHC 读取','[B,S,3072]'],[type(n)+' · MLA',sp?'32 × 256':'64 × 256','em'],['写回并再读取','iHC → RMSNorm'],[n?'LatentMoE':'Dense FFN',n?'3072 → 1536 → 3072':'3072 → 13824 → 3072','em'],['4 路残差输出','[B,S,4,3072]']];
 $('#layer-flow').innerHTML=parts.map(([name,shape,c])=>`<div class="${c||''}"><b>${name}</b><span class="shape">${shape}</span></div>`).join(ico('arrow'));
 $('#layer-note').innerHTML=`<b>排列规律</b>　L0、L1 均为稀疏层，随后重复 10 组「3 层 SWA → 1 层 IndexPool」。${n===0?'L0 是唯一的稠密前馈层，它的注意力依然是稀疏的。':mem?'此层在注意力之前加入 Engram，另外三个注入点为 '+[1,11,21,31].filter(i=>i!==n).map(i=>'L'+i).join('、')+'。':df>=0?'此层同时为 DFly2 草稿层 '+df+' 提供 KV 与索引。':'除 L0 外，所有层都使用 LatentMoE 前馈网络。'}`;
 $$('[data-layerstep]').forEach(b=>b.disabled=range(42).filter(i=>matches(i)).length<2);
 if(update){
  if(path==='eng'&&!mem)path='main';
  at=0;renderTrace()
 }
}
listen('#layers','idx',n=>selectLayer(+n));
$('#layers').onkeydown=e=>{
 const k=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key);
 if(k<0||!e.target.matches('.cell'))return;
 let cols=getComputedStyle($('#layers')).gridTemplateColumns.split(' ').length;
 e.preventDefault();let n=+e.target.dataset.idx+[-1,1,-cols,cols][k];
 if(n>=0&&n<42){selectLayer(n);$$('.cell')[n].focus()}
};
listen('#filters','filter',key=>{filter=filter===key?'all':key;selectLayer(matches(layer)?layer:range(42).find(i=>matches(i)))});
$$('[data-layerstep]').forEach(b=>b.onclick=()=>{
 const arr=range(42).filter(i=>matches(i));selectLayer(arr[(arr.indexOf(layer)+Number(b.dataset.layerstep)+arr.length)%arr.length]);
});
listen('#draft-map','target',n=>{selectLayer(+n);go('distribution')});
$('#follow').onclick=()=>traceTo('att');
$('#attTrace').onclick=()=>{
 $('#length').value=$('#sequence').value;
 traceTo('att',2);
};
// The seed only creates example index and router scores. Counts are determined by the configuration.
function rand(k){let x=Math.sin(78.233*k+13.54)*43758.5453;return x-Math.floor(x)}
function selectedCount(q){return Math.min(511,Math.floor(q/4))*4+q%4+1}
// Linear-time histogram selection for synthetic group scores. Break ties by group number.
const scoresBuffer=new Uint16Array(2048),histogram=new Uint16Array(4096);
const nearBias=Float32Array.from(range(2049),i=>.35*Math.exp(-i/100));
const wave=Float32Array.from(range(4096),i=>.24*Math.cos(2*Math.PI*i/4096));
function noise(i){
 i=Math.imul(i^i>>>16,0x7feb352d);i=Math.imul(i^i>>>15,0x846ca68b);return ((i^i>>>16)>>>0)/4294967296
}
function chooseGroups(group,row,paint){
 histogram.fill(0);
 const cluster=103*Math.floor(row/6),offset=row*85;
 for(let g=0;g<group;g++){
  const val=.58*noise((g/5|0)+cluster)+.26*noise(g+17*row)+wave[(g*42-offset)&4095]+nearBias[group-g];
  const bin=((val+.25)*2200)|0;
  scoresBuffer[g]=bin;histogram[bin]++
 }
 let needed=511,t=4095;
 while(t>0&&histogram[t]<needed)needed-=histogram[t--];
 for(let g=0;g<group;g++){
  if(scoresBuffer[g]>t)paint(g);
  else if(scoresBuffer[g]===t&&needed>0){needed--;paint(g)}
 }
}
const maskCache=new Map(),rowBuffers={},colors={sparse:0xff98ad11,swa:0xfff08d54};
function drawQueryRow(q,N){
 const group=q>>2;
 for(const kind of ['sparse','swa']){
  const c=$('#'+kind+'-row');
  if(!rowBuffers[kind]||c.width!==N){
   c.width=N;c.height=1;
   const ctx=c.getContext('2d'),image=ctx.createImageData(N,1);
   rowBuffers[kind]={ctx,image,data:new Uint32Array(image.data.buffer)}
  }
  const {data,ctx,image}=rowBuffers[kind],color=colors[kind];
  data.fill(0);
  if(kind==='swa')data.fill(color,Math.max(0,q-511),q+1);
  else if(group<512)data.fill(color,0,q+1);
  else{
   chooseGroups(group,Math.floor(q*144/N),g=>data.fill(color,g*4,g*4+4));
   data.fill(color,group*4,q+1)
  }
  ctx.putImageData(image,0,0)
 }
}
function plotAttention(){
 const length=+$('#sequence').value,rows=144,w=length/4;
 for(const kind of ['sparse','swa']){
  const c=$('#'+kind+'map'),ctx=c.getContext('2d'),color=colors[kind],key=kind+length;
  if(c.width!==w||c.height!==rows){c.width=w;c.height=rows}
  if(!maskCache.has(key)){
   const image=ctx.createImageData(w,rows),pixels=new Uint32Array(image.data.buffer);
   for(let i=0;i<rows;i++){
    const q=Math.floor((i+1)*length/rows)-1,group=q>>2,base=w*i;
    if(kind==='swa')pixels.fill(color,base+Math.max(0,group-127),base+group+1);
    else if(group<512)pixels.fill(color,base,base+group+1);
    else{
     chooseGroups(group,i,g=>pixels[base+g]=color);
     pixels[base+group]=color
    }
   }
   maskCache.set(key,image)
  }
  ctx.putImageData(maskCache.get(key),0,0);
  const locate=e=>{
   const b=c.getBoundingClientRect();$('#query').value=Math.floor((e.clientY-b.top)/b.height*length);
   scheduleQuery()
  };
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);locate(e)};
  c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))locate(e)};
 }
 $$('.endpos').forEach(e=>e.textContent=fmt(length-1));
 updateQuery()
}
let queryFrame=0;
function scheduleQuery(){
 if(!queryFrame)queryFrame=requestAnimationFrame(()=>{queryFrame=0;updateQuery()})
}
function updateQuery(){
 const q=+$('#query').value,N=+$('#sequence').value;
 drawQueryRow(q,N);
 $('#qnum').textContent=fmt(q);
 $('#spnum').textContent=fmt(selectedCount(q))+' / '+fmt(q+1);
 $('#swnum').textContent=fmt(Math.min(q+1,512))+' / '+fmt(q+1);
 $('#index-count').textContent=`${Math.min(511,Math.floor(q/4))} 组 × 4 + 当前组 ${q%4+1} = ${fmt(selectedCount(q))} 个位置`;
 $('#window-count').textContent=`k ∈ [${fmt(Math.max(0,q-511))}, ${fmt(q)}] · ${Math.min(q+1,512)} 个位置`;
 $$('.heat .indicator').forEach(e=>e.style.transform='translateY('+(q/(N-1)*184)+'px)');
}
$('#query').oninput=scheduleQuery;
$('#query').onchange=updateQuery;
$('#last').onclick=()=>{$('#query').value=$('#query').max;updateQuery()};
$('#sequence').onchange=()=>{const q=$('#query');q.max=+$('#sequence').value-1;q.value=q.max;plotAttention()};

let lesson=0, demoHeads=32;
const lessonNames=['注意力权重','Engram 记忆','MLA 压缩','IndexPool 索引','SWA 滑窗'];
const lessonHashes=['#qkv','#engram','#mla','#indexpool','#swa'];
function showLesson(n,scroll=false,updateURL=true){
 if(updateURL&&location.hash!==lessonHashes[n]){
  try{history.pushState(null,'',lessonHashes[n])}catch{}
 }
 lesson=n;
 tabs('#lesson-tabs','lesson',String(n));
 $$('.lesson').forEach((item,i)=>item.hidden=n!==i);
 $('#prevLesson').disabled=n===0;
 $('#lesson-status').textContent=(n+1)+' / 5';
 $('#nextLesson').innerHTML=(n===4?'对比完整掩码':lessonNames[n+1])+ico('right');
 if(scroll)go('learn')
}
listen('main','lesson',(n,b)=>showLesson(+n,!b.closest('#lesson-tabs')));
function jumpMap(){
 const N=+$('#sequence').value;
 if(lesson===4){
   const q=+$('#slideq').value;
   if(q>=N){$('#sequence').value=4096;$('#sequence').onchange()}
   $('#query').value=q;updateQuery()
 }
 go('map-panel')
}
$$('[data-jumpmap]').forEach(b=>b.onclick=jumpMap);
$('#tryDemo').onclick=()=>$('#lesson'+lesson+' .demo').scrollIntoView({block:'start'});
$('#nextLesson').onclick=()=>lesson===4?jumpMap():showLesson(lesson+1,true);
$('#prevLesson').onclick=()=>showLesson(lesson-1,true);
listen('#learn','walk',key=>{
 if(key==='eng'){selectLayer(1);traceTo('eng');return}
 const needSparse=key==='idx'||key==='att'&&demoHeads===32;
 if(sparse(layer)!==needSparse)selectLayer(needSparse?1:2);
 traceTo('att',key==='idx'?8:2)
});
function initWeights(){
 const words=['青竹','代号','是','sink'];
 $('#scores').innerHTML=words.map((w,i)=>`<div><span>${w}</span><span class="muted"></span><div class="track"><i class="${i===3?'sink':''}"></i></div><span></span></div>`).join('');
 function render(){
  const s=+$('#logit').value,masked=$('#maskword').checked;
  const values=[masked?-Infinity:s,1,.5,0], exps=values.map(Math.exp),sum=exps.reduce((a,b)=>a+b), weights=exps.map(v=>v/sum);
  $('#logitVal').textContent=s.toFixed(1);
  $$('#scores>div').forEach((row,i)=>{
   row.children[1].textContent=Number.isFinite(values[i])?values[i].toFixed(1):'−∞';
   row.querySelector('i').style.transform='scaleX('+weights[i]+')';
   row.lastElementChild.textContent=(weights[i]*100).toFixed(1)+'%'
  });
  $('#weighted').innerHTML=`设三个 V 的同一分量为 4、1、−2，sink 不传值。<br>汇聚结果约为 ${weights[0].toFixed(3)} × 4 + ${weights[1].toFixed(3)} × 1 − ${weights[2].toFixed(3)} × 2 ≈ <b>${(weights[0]*4+weights[1]-2*weights[2]).toFixed(3)}</b>。`
 }
 $('#logit').oninput=render;$('#maskword').onchange=render;render()
}
function prefixDemo(word){
 tabs('#prefix','prefix',word);
 $('#ngrams').innerHTML=['代号｜是',word+'｜代号｜是'].map((s,i)=>`<div class="lookup"><div><small>${2+i}-gram · ${i&&word!=='项目'?'输入改变':'基准片段'}</small><h4>${s}</h4></div><div class="heads ${i&&word!=='项目'?'changed':''}">${'<i></i>'.repeat(8)}</div><b>768 维</b></div>`).join('')+`<div class="readout">两阶拼接 → 1,536 维 → 共享值投影 → 4 路分别写入</div>`;
}
listen('#prefix','prefix',prefixDemo);
function latentDemo(heads){
 demoHeads=+heads;tabs('#head-switch','head',String(heads));
 const width=demoHeads*512;
 $('#latent').innerHTML=`<div class="latent-view"><div class="row spread"><b>展开的 K 和 V</b><span>${fmt(width)} 个数</span></div><div class="heads-mini">${'<i></i>'.repeat(demoHeads)}</div><p>每块代表一个头。${demoHeads} × (256 + 256) × 2 字节 = ${bytes(width*2)}</p></div>
 <div class="latent-view"><div class="row spread"><b>跨头共享的缓存</b><span>576 个数</span></div><div class="shared-mini"><i></i><i></i></div><p>512 维潜向量 + 64 维位置键，合计 1,152 字节</p></div><div class="readout">压缩表示占展开容量的 <b>${(576/width*100).toFixed(2)}%</b>。切换头数后，共享缓存的宽度保持不变。</div>`
}
listen('#head-switch','head',latentDemo);
function groupDemo(){
 const q=+$('#groupPos').value,scores=[+$('#groupScore').value,46,82,35,71],order=range(5).sort((a,b)=>scores[b]-scores[a]||a-b).slice(0,2);
 $('#groupVal').textContent=scores[0];$('#posVal').textContent=q;
 $('#group-grid').innerHTML=range(6).map(g=>`<div class="group ${g===5?'own':order.includes(g)?'picked':''}"><div class="spread"><b>G${g}</b><span>${g===5?'当前组':scores[g]+' 分'}</span></div><section>${range(4).map(i=>`<i class="${g*4+i>q?'future':''}">${g*4+i}</i>`).join('')}</section></div>`).join('');
 $('#group-result').innerHTML=`选中 G${order[0]}、G${order[1]} 和当前组 G5。历史 8 个位置 + 当前组 ${q-19} 个位置，合计 <b>${q-11} / 12</b>。${order.includes(0)?'「青竹」进入主注意力候选。':'「青竹」未入选。'}${[82,71].includes(scores[0])?' 同分时本例优先取编号小的组。':''}`
}
$('#groupScore').oninput=$('#groupPos').oninput=groupDemo;
function windowDemo(){
 const q=+$('#slideq').value,start=Math.max(0,q-511);
 tabs('#positions','pos',String(q));$('#slideVal').textContent=fmt(q);
 const keys=[...new Set([0,start-1,start,start+1,q-1,q,q+1])].filter(n=>n>=0&&n<=4095).sort((a,b)=>a-b);
 $('#window-demo').innerHTML=`<div class="cellrow">${keys.map((k,i)=>`${i&&k-keys[i-1]>1?'…':''}<i class="${k>q?'future':k>=start?'inside':''}">${k}</i>`).join('')}</div><div class="readout">当前位置 ${fmt(q)}，可见范围 <b>[${fmt(start)}, ${fmt(q)}]</b>，共 ${q-start+1} 个位置。${start?'位置 0 已移出窗口。':q===511?'窗口刚好填满，下一步位置 0 将移出。':'位置 0 仍然可见。'}</div>`
}
listen('#positions','pos',n=>{$('#slideq').value=n;windowDemo()});
$('#slideq').oninput=windowDemo;
function lessonLinks(n){
 const info=$('#shortcuts');
 info.innerHTML=`<button data-lesson="${sparse(n)?3:4}">${type(n)} 怎么选位置？ ${ico('right')}</button><button data-lesson="2">MLA 如何压缩 KV？ ${ico('right')}</button>${memory(n)?`<button data-lesson="1">Engram 在哪里注入？ ${ico('right')}</button>`:''}`
}

const words=['模型','如何','找到','相关','的','信息','？'];
function renderLab(){
 const mem=lab==='mem';
 tabs('#labs','lab',lab);
 $('#tokens').innerHTML=words.map((word,i)=>`<button data-token="${i}" aria-pressed="${token===i}" class="${token===i?'selected':mem&&token-i>0&&token-i<3?'near':''}">${word}</button>`).join('');
 const container=$('#lab-content');
 if(!mem){
  const strength=range(512).map(i=>{const logit=rand(123*(token+7)+i)*7-5.2,score=1/(1+Math.exp(-logit));return{i,score,key:score+.09*(rand(i+830)-.5)}}).sort((a,b)=>b.key-a.key).slice(0,16);
  const total=strength.reduce((s,v)=>s+v.score,0);
  const hit=new Set(strength.map(e=>e.i));
  container.innerHTML=`<div class="box"><div class="spread"><h3>512 个路由专家</h3><span class="tag">激活 16 个 · 3.125%</span></div><div id="expert-grid" aria-label="高亮被选中的 16 个路由专家">${range(512).map(i=>`<span class="${hit.has(i)?'lit':''}" title="专家 E${i}"></span>`).join('')}</div>
  <div class="spread"><small>按编号排列 · E0 – E511</small><span class="tag amber">另有 1 个共享专家</span></div></div>
  <div class="info"><h3>「${words[token]}」会交给哪些专家？</h3><p>路由器读取 3,072 维向量，将 sigmoid 分数加上校正偏置后选出 16 个专家。路由分支降到 1,536 维计算，按权重合并后再升回 3,072 维，与读取原始输入的共享专家相加。</p>
  <div id="ranks">${strength.map(({i},j)=>`<button data-rank="${j}">E${i}</button>`).join('')}</div>
  <p id="score" aria-live="polite"></p>
  <button class="btn soft" id="labtrace">追踪专家张量 ${ico('arrow')}</button></div>`;
  const show=j=>{
   tabs('#ranks','rank',String(j));const v=strength[j];
   $('#score').textContent=`E${v.i} 的示例权重为 ${(v.score/total*3.998).toFixed(4)}。选中后按原始分数归一化，再乘以 3.998。`;
   $$('#expert-grid span.lit').forEach(el=>el.style.outline='');
   $('#expert-grid').children[v.i].style.outline='2px solid var(--accent)';
  };
  listen('#ranks','rank',j=>show(+j));show(0);
 }else{
  const seq=n=>Array.from({length:n},(_,i)=>words[token-n+1+i]||'PAD').join(' · ');
  container.innerHTML=`<div class="box"><div class="spread"><h3>按相邻 token 查表</h3><span class="tag amber">8 头 × 96 维 / 阶</span></div>
  ${[2,3].map(n=>`<div class="lookup"><div><small>${n}-gram</small><h4>${seq(n)}</h4></div><div class="heads">${'<i></i>'.repeat(8)}</div><b>768 维</b></div>`).join('')}
  <div class="dataline">768 + 768 → 1,536 → 3,072</div><small>序列起点缺少的历史用 PAD 补齐。</small></div>
  <div class="info"><h3>把局部片段写入 4 路残差</h3><p>以「${words[token]}」结尾的二元、三元片段各自经 8 个哈希头查表。16 个向量归一化后拼接，再经共享的值投影变为 3,072 维。每路根据自己的隐藏状态计算门控系数，在注意力之前加入记忆。</p>
  <div class="row wrap">${[1,11,21,31].map(n=>`<button class="btn" data-memory="${n}">L${pad(n)} ${ico('arrow')}</button>`).join('')}</div><p>点击上方层号可在主干中定位。Engram 分项约 63.5B 参数，其中查找表约 63.4B。</p>
  <button class="btn soft" id="labtrace">追踪记忆张量 ${ico('arrow')}</button></div>`;
 }
 $('#labtrace').onclick=()=>{if(!layer&&!mem)selectLayer(1);traceTo(mem?'eng':'ff')};
}
listen('#labs','lab',key=>{lab=key;renderLab()});
listen('#tokens','token',n=>{token=+n;renderLab();$('[data-token="'+token+'"]').focus({preventScroll:true})});
listen('#lab-content','memory',n=>{selectLayer(+n);go('distribution')});
function bytes(n){
 const u=['B','KiB','MiB','GiB','TiB','PiB'],k=Math.max(0,Math.min(u.length-1,Math.floor(Math.log2(n)/10)));
 return (n/1024**k).toLocaleString('en-US',{maximumFractionDigits:2})+' '+u[k]
}
function bounded(id){
 const e=$(id);return Math.max(+e.min,Math.min(+e.max,Math.floor(Number(e.value)||1)))
}
let points=[],imageSize=512;
function buildTrace(){
 const B=bounded('#batch'),T=bounded('#length'),pre=mode==='pre',S=pre?T:1,sp=sparse(layer),H=sp?32:64,N=B*S;
 const K=sp||pre?T:Math.min(T,512),G=Math.ceil(T/4);
 const data=[];
 const add=(title,axes,dims,explain,unit='BF16')=>data.push({title,axes:axes.split(' '),dims,explain,unit});
 const hidden=(title,explain)=>add(title,'批量 本次长度 隐藏宽度',[B,S,3072],explain);
 const residual=(title,explain)=>add(title,'批量 本次长度 残差流 隐藏宽度',[B,S,4,3072],explain);
 if(path==='main'){
  add('Token ID','批量 本次长度',[B,S],'文本分词后的整数编号。图文混合时，图像占位符在嵌入后被等宽的图像向量替换。','INT64');
  hidden('输入嵌入','每个 token 从 120,832 行的嵌入表里查得一行 3,072 维向量。');
  residual('iHC 展开','沿新增轴扩展为 4 路残差，最初各路内容相同。');
  residual('L'+pad(layer)+' · 入口',layer?'前一层输出沿 4 路传入，主干每层都保持这个接口。':'L0 直接接收展开后的嵌入。');
  if(memory(layer))residual('Engram 注入','从当前及相邻历史 token 查得记忆，门控后加入 4 路，在注意力之前执行。');
  hidden('iHC 读取','按 pre 系数汇聚 4 路，执行 RMSNorm。');
  hidden(type(layer)+' · 输出','MLA 聚合可见位置的 V，经门控和输出投影返回 3,072 维。');
  residual('注意力写回','输出归一化后，按 post 系数分发给 4 路，并与各路原值相加。');
  hidden(layer?'LatentMoE':'Dense FFN','再做一次 iHC 读取与归一化。'+(layer?'专家结果与共享专家相加并归一化。':'稠密前馈层先升至 13,824 维，再投影回 3,072 维并归一化。'));
  residual('L'+pad(layer)+' · 出口','将前馈结果按 4 路权重写回。'+(layer===41?'接下来由 HC Head 汇聚。':'以同一形状继续经过余下 '+(41-layer)+' 层。'));
  hidden('HC Head + Norm','经过 L41 后，将 4 路残差加权合并，执行最终的 RMSNorm。');
  add('LM Head · logits','批量 输出位置 词表',[B,S,120832],'此处按本次所有位置投影。若只需要下一个 token，可只取末位，形状为 [B, 1, 120832]。下方仅按 BF16 折算，FP32 需双倍容量。');
 }else if(path==='att'){
  hidden('归一化输入 X','取自当前层注意力子层之前的 iHC 读出。以下 Q 与 KV 为并行分支。');
  add('Q 低秩投影','批量 本次长度 查询秩',[B,S,1024],'q_a_proj 将 3,072 维压至 1,024 维再归一化。稀疏层的索引器也读取这一结果。');
  add('Q · 展开分头','批量 主头数 本次长度 头维度',[B,H,S,256],`投影至 ${fmt(H*256)} 维后拆成 ${H} 个头并交换轴。每头 192 维保留内容，尾部 64 维应用旋转位置编码。`);
  add('KV 联合投影','批量 本次长度 联合维度',[B,S,576],'从 X 独立生成 512 维 KV 潜向量和 64 维共享位置键。后续只对前者做低秩扩展。');
  add('KV 潜向量','批量 共享头 键长度 潜在宽度',[B,1,K,512],pre?'一次完整预填充的逻辑键序列。滑窗层计算所有查询时涉及全部输入，结束后可仅保留近期缓存。':'拼接历史缓存与本次输入后，稀疏层可检索完整历史，滑窗层只读最近至多 512 个位置。');
  add('共享位置键','批量 共享头 键长度 旋转维度',[B,1,K,64],'位置编码施加于这一份共享的旋转键，供所有主注意力头使用。');
  add('K · 展开视图','批量 主头数 键长度 头维度',[B,H,K,256],'由潜向量投影出每头 192 维内容键，再拼接共享的 64 维位置键。此处为逻辑展开，优化内核可避免物化全部 K。');
  add('V · 展开视图','批量 主头数 键长度 头维度',[B,H,K,256],'同一 512 维潜向量还原出每个头 256 维的 V。这是等价展开形状，不计为常驻缓存。');
  if(sp){
   add('索引查询','批量 本次长度 索引头 头维度',[B,S,16,128],'索引器从 1,024 维查询中间量生成 16 个 128 维头。这里的头数与主注意力的 32 头分开。');
   add('分组键视图','批量 组槽位 组键维度',[B,G,128],'把每 4 个索引键做门控池化。按 ⌈T / 4⌉ 个组槽位示意，末尾未满组在流式实现中可保留为待拼接的尾部。');
   add('索引分数','批量 本次长度 组槽位',[B,S,G],'每个索引头对组键做内积，经过 ReLU，再用查询相关的头权重加总。此为未分块的逻辑形状。','FP32');
   add('候选下标','批量 本次长度 索引槽位',[B,S,2048],`最多选取 511 个之前的完整组并追加当前组。末位实际可见 ${fmt(selectedCount(T-1))} 个位置。固定宽度实现用 −1 填补无效槽位，下标按 32 位估算。`,'INT32');
  }
  add('QKᵀ · 逻辑分数','批量 主头数 本次长度 键长度',[B,H,S,K],'主查询与键做点积再除以 16。这里显示等价的全矩阵形状，推理内核可只计算所选位置，通常不会分配整个矩阵。');
  add('Mask + Softmax','批量 主头数 本次长度 键长度',[B,H,S,K],(sp?'索引位置以外':'滑动窗口以外')+'的键被遮蔽。每头的 sink 参与归一化，之后去掉 sink 一列，得到各个键的位置权重。这里仍按逻辑全矩阵展示。');
  add('注意力结果','批量 本次长度 主头数 头维度',[B,S,H,256],`按可见性计算 QKᵀ / 16，加入每头的 sink 分数参与归一化，再对 V 加权。末位可见 ${fmt(sp?selectedCount(T-1):Math.min(T,512))} 个位置。`);
  add('门控与拼接','批量 本次长度 拼接宽度',[B,S,H*256],`用 X 生成逐元素 sigmoid 门控，乘到各头输出上。合并后两轴得到 ${H} × 256 = ${fmt(H*256)}。`);
  hidden('输出投影','o_proj 映回 3,072 维，再经归一化和 iHC 写回各路。');
 }else if(path==='ff'){
  hidden('前馈输入','当前层的第二次 iHC 读取，并在前馈网络前归一化。');
  if(!layer){
   add('Gate / Up 各支','批量 本次长度 中间维度',[B,S,13824],'L0 使用单个稠密 FFN。gate_proj 与 up_proj 并行，每支形状相同。');
   add('SwiGLU','批量 本次长度 中间维度',[B,S,13824],'对 gate 分支应用 SiLU，再与 up 分支逐元素相乘。');
   hidden('Down 投影','down_proj 将 13,824 维投影回 3,072 维，随后做 RMSNorm。');
  }else{
   add('展平输入','B×S 隐藏宽度',[N,3072],'将批量和本次序列长度合并。路由器与共享专家都读取全宽输入。');
   add('Router logits','B×S 路由专家',[N,512],'路由器用 FP32 计算每个 token 对 512 个专家的分数。','FP32');
   add('Top-16 权重','B×S 入选专家',[N,16],'加偏置后的分数决定选谁。取被选中的原始 sigmoid 分数，归一化再乘 3.998。','FP32');
   add('路由分支降维','B×S 潜在宽度',[N,1536],'pre_expert_proj 从 3,072 维压到 1,536 维，路由专家全部在低维空间工作。');
   add('单专家 · Gate/Up','每条分派 融合宽度',[1,3072],'按一条 token 到专家的分派展示。融合门控和上投影生成 2 × 1,536 维，分拆后做带截断的 SwiGLU。各专家收到的 token 数由路由结果决定。');
   add('路由结果合并','B×S 潜在宽度',[N,1536],'每个专家输出 1,536 维，按路由权重累加回对应 token。');
   add('路由分支升维','B×S 隐藏宽度',[N,3072],'post_expert_proj 将低维结果投影回模型宽度。');
   add('共享专家输出','B×S 隐藏宽度',[N,3072],'独立的共享专家处理全部输入，经过 3,072 → 1,536 → 3,072 的前馈计算。');
   hidden('合并 + RMSNorm','两路相加后归一化，还原 B 和 S 两轴。');
  }
  residual('iHC 残差写回','按各路系数写回原残差，作为下一层的输入。');
 }else if(path==='eng'){
  add('相邻 token ID','批量 本次长度 历史跨度',[B,S,3],'取当前、前一及前二个 token 的编号，用于构建二元组和三元组。此处假设均为文本位置。','INT64');
  add('多头查表地址','批量 本次长度 哈希头',[B,S,16],'每种 n-gram 阶数使用 8 个哈希头，共产生 16 个地址。','INT64');
  add('查表结果','批量 本次长度 哈希头 每头维度',[B,S,16,96],'每个哈希头查得 96 维向量，每头分别归一化。');
  add('展平拼接','批量 本次长度 记忆宽度',[B,S,1536],'二元组和三元组各提供 8 × 96 = 768 维。');
  hidden('共享值投影','将拼接后的 1,536 维记忆映射到隐藏宽度，供各残差流共享。');
  add('分支门控','批量 本次长度 残差流',[B,S,4],'各路根据隐藏状态与投影键的相关性得到门控系数，决定写入强度。');
  residual('注意力前注入','将投影值按各路系数缩放后加入残差流。');
 }else{
  const r=imageSize,p=r/16,m=p/2;
  add('RGB 图像','图像数 通道 高度 宽度',[B,3,r,r],'假定每个样本提供一张已预处理的正方形图像。这里只追踪视觉分支，与文本 T 独立。');
  add('16 × 16 分块','图像数 图块数 展平维度',[B,p*p,768],`每边 ${p} 个 patch，每个图块 16 × 16 × 3 = 768 个数。按等尺寸批次展示逻辑形状。`);
  add('Patch 投影','图像数 图块数 视觉宽度',[B,p*p,1152],'将每个 patch 映射到 1,152 维。实际实现可把多个样本打包为一条序列。');
  add('ViT × 27','图像数 图块数 视觉宽度',[B,p*p,1152],'经过 27 层视觉编码器，每层 16 个注意力头，前馈中间维度为 4,304。');
  add('2 × 2 合并视图','图像数 合并块数 拼接宽度',[B,m*m,4608],'把相邻 4 个特征视为一个 4 × 1,152 维向量。空间位置数缩减为四分之一。');
  add('视觉投影视图','图像数 内容位置 隐藏宽度',[B,m*m,3072],'经适配器将视觉特征投影到语言隐藏维度。这里只列出图像内容位置。');
  add('加入行末标记','图像数 图像位置 隐藏宽度',[B,m*(m+1),3072],`参考实现每行追加一个换行位置，共 ${m} × (${m} + 1) = ${fmt(m*(m+1))} 个视觉位置，不含外围起止标记。`);
 }
 return data;
}
function renderTrace(){
 const B=bounded('#batch'),T=bounded('#length'),vision=path==='vision';
 const sp=sparse(layer);
 tabs('#modes','mode',mode);tabs('#paths','path',path);
 $('[data-path="eng"]').textContent=memory(layer)?'Engram':'Engram · L01';
 $('#shape-note').innerHTML=vision?`<label>预处理后边长 <select id="resolution">${[512,768,1024,1536,2048].map(n=>`<option ${imageSize===n?'selected':''} value="${n}">${n} px</option>`).join('')}</select></label>　每个样本 1 张图，独立于文本长度和解码阶段。`:`<b>L${pad(layer)} · ${type(layer)} · ${sp?32:64} 头</b>　B = ${B}，T = ${fmt(T)}（含本次输入），本次长度 S = ${fmt(mode==='pre'?T:1)}。${mode==='pre'?'从空缓存一次性处理全序列。':'已有 '+fmt(T-1)+' 个历史位置，只处理 1 个新 token。'} 选择步骤可查看各轴及计算依据。`;
 if(vision)$('#resolution').onchange=e=>{imageSize=+e.target.value;renderTrace()};
 points=buildTrace();
 at=at<0?points.length-1:Math.min(points.length-1,at);
 $('#steps').innerHTML=points.map(({title,dims},i)=>`<button data-point="${i}"><span class="num">${pad(i+1)}</span>${title}<span class="mono">[${dims.join(', ')}]</span></button>`).join('');
 renderPoint();
 const long=12*B*T*576*2,local=30*B*Math.min(T,512)*576*2;
 $('#cache').innerHTML=`<div><small>12 层稀疏 · 全历史</small><b>${bytes(long)}</b></div><div><small>30 层滑窗 · 近期位置</small><b>${bytes(local)}</b></div><div><small>主干 KV 合计</small><br><strong>${bytes(long+local)}</strong></div><span class="small mono">B × (12 × T + 30 × min(T, 512)) × 576 × 2 B</span>`;
}
function renderPoint(){
 tabs('#steps','point',String(at));
 const {title,dims,explain,axes,unit}=points[at],size=dims.reduce((p,n)=>p*n,1);
 $('#tensor').innerHTML=`<div class="spread"><h3>${title}</h3><div class="stepper"><button class="iconbtn" data-move="-1" aria-label="上一步" ${at===0?'disabled':''}>${ico('left')}</button><button class="iconbtn" data-move="1" aria-label="下一步" ${at===points.length-1?'disabled':''}>${ico('right')}</button></div></div>
 <div class="dims">${dims.map((d,i)=>`<div class="axis"><b>${fmt(d)}</b><small>${axes[i]}</small></div>`).join('<span class="muted">×</span>')}</div>
 <p>${explain}</p>${pairs([['元素数量',fmt(size)],[unit+' 折算',bytes(size*({BF16:2,INT64:8,INT32:4,FP32:4})[unit])]])}
 <small>单个逻辑张量的理论容量。融合、分块和数据类型会影响实际分配。</small>`;
}
function choosePath(key,step=0){
 if(key==='eng'&&!memory(layer))selectLayer(1,false);
 path=key;at=step;renderTrace()
}
function traceTo(key,step=0){choosePath(key,step);go('trace')}
listen('#paths','path',key=>choosePath(key));
listen('#modes','mode',key=>{mode=key;renderTrace()});
listen('#steps','point',i=>{
 at=+i;renderPoint();
 if(matchMedia('(max-width:760px)').matches)go('tensor')
});
listen('#tensor','move',n=>{at+=+n;renderPoint();$('#tensor [data-move="'+n+'"]:not(:disabled)')?.focus({preventScroll:true})});
$('#layer-select').onchange=e=>{
 const current=points[at].title;
 selectLayer(+e.target.value);
 const equivalent=points.findIndex(p=>p.title===current);
 if(equivalent>0){at=equivalent;renderPoint()}
};
for(const id of ['#batch','#length']){
 $(id).oninput=()=>{if($(id).validity.valid&&$(id).value)renderTrace()};
 $(id).onchange=()=>{$(id).value=bounded(id);renderTrace()};
}
$('#million').onclick=()=>{$('#length').value=1048576;renderTrace()};
$('#export').onclick=()=>{
 const rows=[['分支','层号','模式','批量','总长度','步骤','形状','轴含义','元素数','折算类型','计算说明'],...points.map(p=>[path,path==='vision'?'—':layer,path==='vision'?imageSize+'px':mode,bounded('#batch'),path==='vision'?'—':bounded('#length'),p.title,'['+p.dims.join(', ')+']',p.axes.join(' × '),p.dims.reduce((a,b)=>a*b),p.unit,p.explain])];
 const csv=rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.download='Hy4-flash-'+path+'-'+(path==='vision'?imageSize:'L'+layer+'-'+mode)+'.csv';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
};
$$('[data-source]').forEach(b=>b.onclick=()=>$('#sources').showModal());
$('#close').onclick=()=>$('#sources').close();
$('#sources').onclick=e=>{if(e.target===$('#sources'))$('#sources').close()};

const rawCode='https://raw.githubusercontent.com/huggingface/transformers/refs/pull/50903/head/src/transformers/models/hy_v4_flash/modeling_hy_v4_flash.py';
const configLink='https://huggingface.co/tencent/Hy4-flash/blob/main/config.json';
const repoDoc='https://github.com/Tencent-Hunyuan/Hy4-flash/blob/main/README_CN.md';
const evidence={
 decoder:['HYV4FlashDecoderLayer.forward','901–960'],ihc:['HYV4FlashHyperConnection.forward','864–899'],att:['HYV4FlashAttention.forward','589–731'],kv:['HYV4FlashAttention.expand_kv','653–669'],prob:['eager_attention_forward','557–586'],idx:['HYV4FlashIndexer.forward','483–544'],pool:['HYV4FlashKeyCompressor.forward','262–280'],score:['HYV4FlashIndexerSelector.forward','346–381'],top:['select_compression_indices','292–343'],eng:['HYV4FlashEngramLayer','774–854'],moe:['HYV4FlashMoE.forward','232–260'],expert:['HYV4FlashExperts','155–191'],router:['HYV4FlashTopkRouter.forward','193–230'],dense:['HYV4FlashMLP.forward','140–152'],embed:['HYV4FlashTextModel.forward','1112–1169'],head:['HYV4FlashForConditionalGeneration.forward','1678–1680'],vision:['HYV4FlashModel.get_image_features','1370–1381'],fuse:['HYV4FlashModel.forward','1503–1523'],vconfig:['vision_config','692–734',configLink],swa:['text_config.sliding_window','623–624',configLink],draft:['dfly_target_kv_layers / dfly_target_index_layer','736–756',configLink],spec:['DFly2 投机解码','模型说明',repoDoc]
};
let pageId='',subgraph='',pinned='',detailTab='cn',chart,scale=1,manualZoom=false,hoverTimer,peek='';
const mobileSheet=()=>matchMedia('(max-width:960px)').matches;
const graphPages=['decoder','vision','dfly'];
const opTags={tensor:'TENSOR',external:'EXTERNAL',weight:'WEIGHT',stagebox:'点击展开  ↗',norm:'OP · NORM',linear:'OP · LINEAR',activation:'OP · GATE',route:'OP · ROUTE',cache:'OP · CACHE',split:'OP · SPLIT',matmul:'OP · MATMUL',mask:'OP · MASK',softmax:'OP · SOFTMAX',rope:'OP · ROPE',merge:'OP · MERGE',lookup:'OP · LOOKUP',add:'OP · ADD',sample:'OP · SAMPLE'};
function makeGraph(){
 const sp=sparse(layer),mem=memory(layer),N=sp?32:64,P=N*256,ff=layer?'LatentMoE':'Dense FFN';
 const H='[B,S,3072]',R='[B,S,4,3072]',A='[B,'+N+',S,256]',KV='[B,'+N+',K,256]',L='L'+layer;
 const nodes={},edges=[],lanes=[],base=pageId==='decoder'?subgraph||'block':pageId;
 let W=820,headline='',upper='',summary='',params=[],explanation='',jump='att',ymax=0;
 function node(id,x,y,w,kind,name,out,desc,expr,code,weight='',src='decoder',h=62){
  nodes[id]={id,x,y,w,kind,name,out,desc,expr,code,weight,src,h};ymax=Math.max(ymax,y+h/2)
 }
 function tensor(id,x,y,w,name,out,desc,src='decoder'){node(id,x,y,w,'tensor',name,out,desc,'','', '',src)}
 function weight(id,x,y,w,name,out,desc,src='decoder'){node(id,x,y,w,'weight',name,out,desc,'','','',src)}
 function external(id,x,y,w,name,out,desc,src='decoder'){node(id,x,y,w,'external',name,out,desc,'','','',src)}
 function link(a,b,k='',via=0){edges.push({a,b,k:k||({weight:'weight',external:'external'}[nodes[a].kind]||'data'),via})}
 function chain(...ids){ids.forEach((id,i)=>{if(i)link(ids[i-1],id)})}
 function lane(x,y,w,h,title){lanes.push({x,y,w,h,title})}
 function stage(id,y,name,desc,src){node(id,410,y,id==='eng'?302:356,'stagebox',name,'',desc,'','','',src,68)}
 function plus(id,x,y,name,desc,expr,src='decoder'){node(id,x,y,32,'add',name,R,desc,expr,'residual = residual + post[..., None] * update.unsqueeze(2)','',src,32)}
 const read='4 路残差分别乘以由当前状态生成的读取系数，沿残差流轴求和，再做均方根归一化。每个 token 最终只送出一个 3,072 维向量。写回用的 post 系数在此处一并生成。';
 const readExpr='x = RMSNorm(Σᵢ preᵢ · hᵢ)';
 const readCode='post, x = hc(residual)\nx = rms_norm(x)';
 const back='子层输出经归一化后，乘上各路不同的写回系数，加到原来的 4 路上。虚线保留各路原始状态。';
 const xHidden='此处的 S 是本次输入长度。预填充时一次处理整个提示，逐词解码时只为新位置做一次投影。';
 const attDesc=sp?'索引器按四个 token 一组评估相关度，保留最多 511 个历史组和当前组。32 个主注意力头再在候选位置上计算权重。':'64 个头都只读取当前位置和最多 511 个历史位置。远处线索可由前层间接传来，或在后面的稀疏层中重新读取。';
 const fDesc=layer?'全宽输入一边交给路由器和共享专家，另一边降到 1,536 维。每个 token 从 512 个专家中选取 16 个，合并输出再升维，与共享专家结果相加。':'L0 的注意力仍为 IndexPool。只有本层的前馈使用稠密 SwiGLU，经过 13,824 维中间表示后映回隐藏宽度。';
 const mDesc='当前 token 与相邻的 1 或 2 个历史 token 组成词片段。查表结果按残差流门控，先加回隐藏状态，再进入注意力。';
 const group=sp?'IndexPool 稀疏注意力':'SWA 滑动窗口';
 if(base==='block'){
  headline=type(layer)+' MLA + '+ff+(mem?' + Engram':'');upper='DECODER LAYER '+layer+' · '+(sp?'SPARSE':'SLIDING WINDOW');
  summary=attDesc;explanation=(mem?mDesc+' ':'')+fDesc;params=[['主注意力头',N],['每头维度','192 + 64'],['KV 潜向量','512 + 64'],['残差流','4 × 3,072']];
  tensor('r',247,54,278,'Xₗ · hidden_states',R,'每层接收并返回 4 路残差，每路各有 3,072 个数。首层由输入嵌入复制得到，其余层继承前一层的输出。');
  let d=mem?96:0;
  if(mem){
   external('ids',586,54,244,'n-gram token IDs','[B,S,3]','只看当前 token 与前两位。图像占位等无效位置由掩码处理。','eng');
   stage('eng',153,'Engram · N-gram Memory',mDesc,'eng');link('r','eng');link('ids','eng')
  }
  weight('wn',mem?684:585,mem?159:54,mem?186:242,'input_layernorm.weight','[3072]','可学习的逐通道缩放，每个隐藏维度对应一个数。');
  node('read',410,153+d,215,'norm','iHC Read + RMSNorm',H,read,readExpr,readCode,'input_layernorm.weight [3072]','ihc');
  link(mem?'eng':'r','read');link('wn','read');
  stage('att',249+d,group+' · '+N+' heads',attDesc,'att');
  node('post',410,345+d,216,'norm','Post-attn RMSNorm',H,'将注意力输出做归一化后再写回，配合子层之前的归一化控制数值尺度。','RMSNorm(y) = γ ⊙ y / √(mean(y²) + ε)','y = post_self_attn_layernorm(attn_output)','post_self_attn_layernorm.weight [3072]');
  plus('addA',410,419+d,'Attention Residual Merge',back,'Uᵢ = X′ᵢ + postᵢ · Norm(Attn(x))');
  chain('read','att','post','addA');link(mem?'eng':'r','addA','residual',55);
  tensor('mid',250,502+d,258,'U · residual stream',R,'注意力只计算一次，经系数分发回 4 路。这里的 U 是下一个子层的新残差。');
  link('addA','mid');
  weight('wf',580,502+d,276,'post_attention_layernorm.weight','[3072]','这是前馈计算前的归一化参数。它与注意力输出后归一化使用不同权重。');
  node('read2',410,598+d,220,'norm','iHC Read + RMSNorm',H,read,readExpr,readCode,'post_attention_layernorm.weight [3072]','ihc');
  link('mid','read2');link('wf','read2');
  stage('ff',695+d,layer?'LatentMoE · Top-16 + Shared':'Dense FFN · SwiGLU',fDesc,layer?'moe':'dense');
  plus('addF',410,778+d,'FFN Residual Merge',back,'Xₗ₊₁,ᵢ = Uᵢ + postᵢ · Norm(FFN(u))');
  link('mid','addF','residual',55);
  tensor('end',410,860+d,270,layer===41?'X₄₂ · to HC Head':'Xₗ₊₁ · to layer '+(layer+1),R,layer===41?'主干在此结束。HC Head 汇合 4 路，再由 LM Head 映射到词表。':'本层输出保持相同形状。用上方层号选择器查看下一层的注意力与前馈类型。');
  chain('read2','ff','addF','end');
 }else if(base==='att'){
  W=930;upper=L+' · MULTI-HEAD LATENT ATTENTION';headline=group+' · '+N+' heads';summary=attDesc;
  explanation='K 与 V 的展开表示由同一个 512 维潜向量生成，另有 64 维位置键在各头间共享。图中沿不同分支查看投影、可见性和权重计算。';
  params=[['主头数',N],['Q 低秩维度','1,024'],['键值缓存','576 / 位置'],['可见位置上限',sp?'2,048':'512']];
  tensor('x',465,52,278,'X · normalized input',H,xHidden,'att');
  lane(14,129,288,646,'Q PATH · 查询');lane(321,129,288,646,'KV PATH · 缓存');lane(628,129,288,646,sp?'INDEX PATH · 索引':'MASK PATH · 滑窗');
  node('qa',158,204,230,'linear','Q A Projection + Norm','[B,S,1024]','先压缩查询再归一化。这个中间量同时供主查询展开'+(sp?'和索引查询投影。':'。'),'cᵠ = RMSNorm(x Wᵀqa)','q_low = norm(q_a_proj(x))','q_a_proj.weight [1024,3072]','att');
  node('qb',158,317,230,'linear','Q B Projection',A,'投影到 '+fmt(P)+' 维，再分成 '+N+' 个头。每头前 192 维为内容，尾部 64 维用于位置。','Q = reshape(cᵠ Wᵀqb)','q = q_b_proj(q_low).view(B,S,N,256)\nq = q.transpose(1,2)','q_b_proj.weight ['+P+',1024]','att');
  external('pos',158,424,214,'MRoPE · positions','[3,B,S]','文本使用顺序位置。图像特征可编码不同空间坐标。本层旋转基数为 '+(sp?'10,000,000。':'10,000。'),'att');
  node('rot',158,534,228,'rope','Interleaved MRoPE',A,'只对尾部 64 维施加旋转，让点积对相对位置敏感。K 的旋转键与 Q 使用匹配的位置编码。','Qʳ = [Q₁₉₂ ∥ Rₜ(Q₆₄)]','q = cat(content, rope(pos_part, pos))','','att');
  tensor('q',158,718,226,'Q · query states',A,'已经完成位置编码的主查询。它决定可见位置中哪些内容最重要。','att');
  chain('x','qa','qb');link('qb','rot','data',25);link('pos','rot');link('rot','q');
  node('kv',465,204,242,'linear','KV A Projection','[B,S,576]','一次投影同时得到 512 维 KV 潜向量和 64 维共享旋转键。','[c, kʳ] = split(x Wᵀkv, 512, 64)','c, kr = kv_a_proj_with_mqa(x).split([512,64],-1)','kv_a_proj_with_mqa.weight [576,3072]','att');
  node('ks',465,317,234,'split','Split · Norm + RoPE','512 + 64','对潜向量做 RMSNorm，对位置键施加旋转。后者会在所有头之间共享。','c′ = Norm(c) ; k′ = Rₜ(kʳ)','c = rms_norm(c)\nkr = rope(kr, pos)','','att');
  node('cache',465,424,236,'cache','MLA KV Cache','[B,1,K,576]','缓存每位置 576 个值。'+(sp?'历史 KV 必须保留，索引仅限制每次读取哪些位置。':'逐词解码只需最近 512 个位置参与此层注意力。整段预填充仍涉及所有输入位置。'),'BF16 bytes = B × K × 576 × 2','cache.update(c, kr, layer_idx)','','att');
  node('expandkv',465,534,244,'linear','KV B Projection','[B,'+N+',K,448]','对 512 维潜向量投影。每头的 448 个数由 192 维内容键和 256 维 V 组成。优化内核无需物化完整展开。','[Kᶜ, V] = split(c′ Wᵀb, 192, 256)','kc, v = kv_b_proj(c).view(B,K,N,448).split([192,256],-1)','kv_b_proj.weight ['+(N*448)+',512]','kv');
  tensor('k',394,718,135,'K · keys',KV,'每头内容键拼接共享的 64 维位置键，得到与 Q 同宽的 256 维 K。','kv');
  tensor('v',541,718,135,'V · values',KV,'V 不再附加位置键。可见位置的 V 按注意力权重加权求和。','kv');
  chain('x','kv','ks','cache','expandkv','k');link('expandkv','v');
  if(sp){
   node('iq',772,204,226,'linear','Indexer Q','[B,S,16,128]','从主查询的低秩中间量另行投影出 16 个索引头。这些头参与筛选，不负责最终的值聚合。','Qⁱ = reshape(cᵠ Wᵀi)','qi = wq_b(q_low).view(B,S,16,128)','indexer.wq_b.weight [2048,1024]','idx');
   node('ik',772,317,226,'linear','Indexer K','[B,S,128]','对输入单独生成索引键。后续每四个键池化成一个组代表。','Kⁱ = Norm(x Wᵀk)','ki = k_norm(wk(x))','indexer.wk.weight [128,3072]','idx');
   node('pool',772,424,226,'route','Gated Pool · 4 → 1','[B,G,128]','每四个有效位置构成一组。投影得到门控和值，叠加组内偏置，按位置做 softmax 并累加，再以组首位置编码。','kᵍ = Norm(Σᵢ softmaxᵢ(gᵢ + bᵢ) ⊙ vᵢ)','weights = softmax(gate_proj(keys) + bias, dim=2)\npooled = norm(sum(weights * value_proj(keys), dim=2))','gate_proj / value_proj [128,128] · position_bias [4,128]','pool');
   node('rank',772,534,226,'matmul','Index Q × Group Kᵀ','[B,S,G]','16 头先分别做内积并剔除负响应，再按当前输入生成的头权重求和。分数用于确定历史组顺序。','s(g) = Σₕ wₕ · ReLU(qₕ · kᵍ)','scores = relu(qi @ group_keys.T)\ns = weighted_sum(scores, dim="head")','weights_proj.weight [16,3072]','score');
   node('top',772,628,226,'route','Top-511 + Own Group','[B,S,2048]','保留至多 511 个更早的完整组，再追加当前组内可见的 1～4 个位置。展开的是原始 token 下标，无效槽位补 −1。','4 × 511 + (q mod 4) + 1 ≤ 2048','groups = topk(earlier_groups, 511)\nids = expand(groups) + causal_part(own_group)','','top');
   tensor('allow',772,718,221,'Selected positions','[B,S,2048]','主注意力读取被选中的原始键值。索引得分不会替代主注意力概率。','top');
   link('qa','iq','data',-115);link('x','ik','data',921);chain('ik','pool','rank','top','allow');link('iq','rank','data',645);
  }else{
   external('idx',772,205,222,'Query positions','[B,S]','计算每条序列中查询所在的绝对位置。','swa');
   node('win',772,427,225,'mask','Causal Window · 512','[B,S,≤512]','只需要位置，无需学习组分数。保留自己和最多 511 个历史位置，过早的位置和未来位置都被屏蔽。','max(0,q−511) ≤ k ≤ q','visible = (key <= q) & (key >= q-511)','','swa');
   tensor('allow',772,718,224,'Window mask','[B,S,≤512]','q = 512 时保留 1～512。每个头在相同的因果窗口里进行独立匹配。','swa');chain('idx','win','allow')
  }
  node('qk',280,850,238,'matmul','Q × Kᵀ · scale 1/16','[B,'+N+',S,K]','主头维度为 256，缩放因子等于 1/√256。图示为等价的逻辑分数，稀疏内核可以直接在候选上计算。','sᵢⱼ = qᵢ · kⱼ / 16','score = q @ k.transpose(-1,-2) / 16','','prob');
  link('q','qk');link('k','qk');
  node('mask',280,949,238,'mask',sp?'Apply Sparse Mask':'Apply Window Mask','[B,'+N+',S,K]','在做 softmax 前遮蔽不可见位置，防止它们占用概率。','s′ⱼ = sⱼ if visible else −∞','score.masked_fill_(~visible, -inf)','','att');
  link('qk','mask');link('allow','mask','external',897);
  node('soft',280,1048,237,'softmax','Softmax + Sink','[B,'+N+',S,K]','每头一个可学习的 sink 分数参与归一化，不读取任何 V。实际 token 的注意力权重之和可能小于 1。','pⱼ = exp(s′ⱼ) / (exp(sink) + Σᵢ exp(s′ᵢ))','p = softmax(cat(scores, sink), dim=-1)[..., :-1]','sinks ['+N+']','prob');
  node('pv',465,1152,260,'matmul','P × V','[B,S,'+N+',256]','把可见位置的 V 按对应权重汇总，并交换头和查询维。','Zᵢ = Σⱼ pᵢⱼ Vⱼ','z = (p @ v).transpose(1,2)','','prob');
  chain('mask','soft','pv');link('v','pv');
  weight('gw',750,1152,222,'gate_proj.weight','['+P+',3072]','门控来自归一化输入 x。每个输出通道有独立的门控值。','att');
  node('gate',465,1252,244,'activation','Sigmoid Gate + Concat','[B,S,'+P+']','先逐元素调节各头输出，再合并头维度和每头通道。','u = concat(Z ⊙ σ(x Wᵀg))','u = (z * sigmoid(gate_proj(x).view_as(z))).flatten(2)','gate_proj.weight ['+P+',3072]','att');link('gw','gate');link('x','gate','data',6);
  node('out',465,1350,244,'linear','O Projection',H,'从 '+fmt(P)+' 维拼接结果投影回 3,072 维，交给输出归一化和残差写回。','Y = u Wᵀo','y = o_proj(u)','o_proj.weight [3072,'+P+']','att');chain('pv','gate','out');

 }else if(base==='ff'){
  headline=layer?'LatentMoE · Top-16 + Shared Expert':'Dense FFN · SwiGLU';upper=L+' · FEED-FORWARD NETWORK';summary=fDesc;jump='ff';
  explanation=layer?'校正偏置只影响挑选顺序。归一化使用被选专家的原始 sigmoid 分数，随后乘以 3.998。共享专家始终处理当前 token。':'上投影和门控投影使用不同矩阵，经过激活与逐元素乘法合并。';
  params=layer?[['路由专家',512],['选中数',16],['共享专家',1],['潜在宽度',1536]]:[['输入维度',3072],['中间维度',13824],['激活函数','SiLU'],['输出维度',3072]];
  tensor('x',410,52,276,'U · normalized input',H,'前馈之前再次计算 iHC 读取系数，子层输入宽度因此为 3,072。');
  if(!layer){
   for(const [id,x,name] of [['up',585,'up_proj'],['gate',235,'gate_proj']]){
    node(id,x,166,236,'linear',name,'[B,S,13824]','分别将输入映射到 13,824 维。gate 分支控制 up 分支中哪些信息能通过。','z = x Wᵀ','z = '+name+'(x)',name+'.weight [13824,3072]','dense');link('x',id)
   }
   node('glu',410,286,245,'activation','SwiGLU','[B,S,13824]','SiLU 作用于门控分支。两支逐元素相乘，保留中间宽度。','a = SiLU(g) ⊙ u','a = silu(gate) * up','','dense');
   link('up','glu');link('gate','glu');
   node('out',410,390,238,'linear','Down Projection',H,'将激活后的中间表示投影回隐藏宽度。','y = a Wᵀdown','y = down_proj(a)','down_proj.weight [3072,13824]','dense');link('glu','out')
  }else{
   lane(18,124,239,410,'ROUTER · 路由');lane(275,124,262,412,'LATENT · 路由专家');lane(555,124,247,412,'SHARED · 共享专家');
   node('logits',137,203,203,'linear','Router · 512','[B×S,512]','每个 token 与 512 个路由向量做内积。路由计算使用 FP32，之后使用 sigmoid 产生独立分数。','s = σ(x Wᵀr)','scores = sigmoid(linear(x.float(), w))','gate.weight [512,3072]','router');
   node('sel',137,333,203,'route','Bias + Top-16','[B×S,16]','给专家分数加上各自的校正偏置，选出排名最高的 16 个下标。','I = Top16(s + b)','idx = topk(scores + correction, 16).indices','e_score_correction_bias [512]','router');
   node('rw',137,463,203,'route','Normalize × 3.998','[B×S,16]','取入选专家原始分数，按 token 归一化并缩放。','wᵢ = 3.998 · sᵢ / Σⱼ∈I sⱼ','p = gather(scores, idx)\nw = p / p.sum(-1, keepdim=True) * 3.998','','router');chain('x','logits','sel','rw');
   node('low',406,203,226,'linear','Pre-expert Projection','[B×S,1536]','同一 token 的 16 个路由专家共用这次降维结果。','z = x Wᵀpre','z = pre_expert_proj(x)','pre_expert_proj.weight [1536,3072]','moe');
   node('each',406,333,224,'linear','Expert · Gate / Up','[Mₑ,3072]','Mₑ 代表分给专家 e 的 token 数。每个入选专家分别做门控和上投影，合并输出宽度为 2 × 1,536。','[gₑ ∥ uₑ] = z Wᵀₑ','gate, up = linear(z_e, w_e).chunk(2, -1)','单专家融合矩阵 [3072,1536]','expert');
   node('glu',406,463,224,'activation','Clamp + SwiGLU + Down','[Mₑ,1536]','gate 只限制上界 10，up 限制在 −10 到 10。随后做 SwiGLU，再降投影得到专家输出。','yₑ = Wdown · (SiLU(min(g,10)) ⊙ clip(u,−10,10))','a = silu(gate.clamp(max=10)) * up.clamp(-10,10)\ny = down_proj(a)','单专家 down_proj [1536,1536]','expert');
   chain('x','low','each','glu');link('sel','each','external');
   node('sum',326,594,222,'merge','Weighted Sum · 16','[B×S,1536]','收集同一 token 入选的 16 个专家输出，按权重累加到同一位置。','r = Σₑ wₑ yₑ','r = scatter_sum(y * w, token_idx)','','expert');link('rw','sum');link('glu','sum');
   node('up',326,697,222,'linear','Post-expert Projection','[B×S,3072]','把合并结果从潜在空间升回主干宽度，以便与共享分支相加。','r′ = r Wᵀpost','r_out = post_expert_proj(r)','post_expert_proj.weight [3072,1536]','moe');link('sum','up');
   node('shared',679,203,204,'linear','Shared Gate / Up','各 [B×S,1536]','共享专家直接读取全宽输入，所有 token 都经过此处。','g = x Wᵀg, u = x Wᵀu','g, u = gate_proj(x), up_proj(x)','gate_proj 与 up_proj 各 [1536,3072]','dense');
   node('act',679,333,204,'activation','Shared SwiGLU','[B×S,1536]','共享分支执行常规 SwiGLU。','a = SiLU(g) ⊙ u','a = silu(g) * u','','dense');
   node('shout',679,463,204,'linear','Shared Down','[B×S,3072]','直接输出全宽结果，不参与 16 个路由权重的归一化。','s = a Wᵀd','s = down_proj(a)','down_proj.weight [3072,1536]','dense');chain('x','shared','act','shout');
   node('out',410,808,255,'merge','Shared + Routed',H,'按对应 token 将两条分支的输出相加，恢复批量和序列轴。','y = reshape(r′ + s)','y = (r_out + s).view(B,S,3072)','','moe');link('up','out');link('shout','out','data',793)
  }
  node('post',410,layer?912:497,224,'norm','Output RMSNorm',H,'前馈结果再做一次归一化，随后按 iHC 系数写回各路残差。','y′ = RMSNorm(y)','y = rms_norm(y)','γ [3072]',layer?'moe':'decoder');link('out','post');
 }else if(base==='eng'){
  upper=L+' · CONDITIONAL MEMORY';headline='Engram · N-gram Memory';summary=mDesc;jump='eng';
  params=[['注入层','1 / 11 / 21 / 31'],['片段阶数','2 和 3'],['每阶哈希头',8],['每头宽度',96]];explanation='两种长度的片段共得到 16 个表向量。不同残差流用各自的隐藏状态决定注入强度。选择一个节点查看输入输出。';
  external('ids',410,51,266,'Shifted token IDs','[B,S,3]','排列当前 token、前一个和前两个 token；序列开头缺失的历史用 PAD 填充。','eng');
  for(const [id,x,order] of [['bi',228,2],['tri',592,3]]){
   node(id,x,164,225,'lookup',order+'-gram · 8 hash heads','[B,S,8]','对长度为 '+order+' 的片段组合编号，映射到 8 个头各自的表地址。','i = hashₕ(t₁,…,tₙ)','indices = hash_ngram(ids, order='+order+')','','eng');
   node(id+'v',x,265,230,'lookup','Lookup + RMSNorm','[B,S,8,96]','每个哈希头取出 96 维向量，各头分别做归一化。每阶拼接后为 768 维。','Eₕ = Norm(tableₕ[iₕ])','v = per_head_norm(embedding(idx))','每头约 10.3M 行 × 96 维','eng');chain('ids',id,id+'v')
  }
  node('cat',410,378,248,'merge','Concatenate · 16 heads','[B,S,1536]','二元片段和三元片段提供互补的局部信息，拼接 16 个查表结果。','16 × 96 = 1536','e = embeddings.flatten(-2)','','eng');link('biv','cat');link('triv','cat');
  tensor('res',668,377,194,'Residual streams',R,'注入强度还要取决于当前 4 路隐藏状态。','eng');
  node('val',225,502,233,'linear','Shared Value Projection',H,'同一个值向量被分配给 4 路隐藏状态。','v = e Wᵀv + b','v = value_proj(e)','value_proj.weight [3072,1536]','eng');
  node('cond',531,502,244,'activation','Per-stream Gate','[B,S,4]','每一路将投影键与自己的隐藏向量归一化后做点积。缩放后取带符号平方根，再通过 sigmoid。','gᵢ ≈ σ(sign(sᵢ) √|sᵢ|)','s = dot(norm(key_i(e)), norm(h_i)) / sqrt(H)\ng = sigmoid(signed_sqrt(s))','4 × key_projs [3072,1536]','eng');
  link('cat','val');link('cat','cond');link('res','cond');
  node('inject',410,640,250,'merge','Scale + Residual Add',R,'由共享值、各路缩放参数和门控构造增量。无效位置受到掩码约束。结果作为注意力前的 4 路输入。','h′ᵢ = hᵢ + gᵢ · scaleᵢ(v)','h = h + gated_memory(v, gates, mask)','每路通道缩放 [3072]','eng');
  link('val','inject');link('cond','inject');link('res','inject','residual',792);
 }else if(base==='vision'){
  const p=imageSize/16,m=p/2,d=p*p,f=m*(m+1);
  upper='VISION → LANGUAGE · '+imageSize+' × '+imageSize;headline='ViT ×27 · 2×2 Merge · MLP Adapter';jump='vision';
  summary='每个样本按一张已预处理的正方形图像计算。图像转换为 '+fmt(f)+' 个视觉位置后，替换输入序列内对应的占位嵌入。';
  params=[['Patch','16 × 16'],['ViT 宽度',1152],['图块数',fmt(d)],['视觉位置',fmt(f)]];explanation='每行合并后的特征额外带一个换行位置。计算 S 时还需计入文本和外围标记。';
  external('img',286,56,240,'RGB Image','[B,3,'+imageSize+','+imageSize+']','图像分支按等尺寸批次给出逻辑形状。实际输入可打包。','vconfig');
  node('patch',286,157,244,'linear','Patch Embed · 16×16','[B,'+d+',1152]','每个 patch 包含 16 × 16 × 3 个值，映射到 1,152 维。','P = (side / 16)²','x = patch_embed(image)','每块 768 → 1152','vconfig');
  node('vit',286,261,244,'matmul','Vision Transformer ×27','[B,'+d+',1152]','视觉编码器使用 16 个注意力头，前馈中间维度 4,304。输出保留图块网格。','head_dim = 1152 / 16 = 72','x = vision_encoder(x, grid_thw)','','vconfig');
  node('merge',286,366,244,'merge','Spatial Merge · 2×2','[B,'+m*m+',4608]','将相邻 4 个视觉特征作为一组，按拼接视图展示，位置数量降为原来的四分之一。','4 × 1152 = 4608','x = group_adjacent(x, 2, 2)','','vconfig');
  node('adapter',286,473,244,'linear','MLP Adapter + Newline','[B,'+f+',3072]','将内容特征对齐到语言模型的隐藏宽度，计入每行的换行位置。','视觉位置 = '+m+' × ('+m+' + 1) = '+f,'count = merged_h * (merged_w + 1)','','vision');
  chain('img','patch','vit','merge','adapter');
  external('ids',634,56,222,'Text + placeholders','[B,S]','序列包含文本编号和图像占位编号。','fuse');
  node('embed',634,157,222,'lookup','Token Embedding',H,'每个编号查得一个 3,072 维向量。嵌入表不与词表输出层共享权重。','X = E[ids]','x = embed_tokens(ids)','embed_tokens.weight [120832,3072]','embed');link('ids','embed');
  node('fusion',456,590,247,'merge','Embedding Fusion',H,'将视觉编码器输出写入占位符对应的位置，原序列长度保持不变。','X[image_mask] = image_embeds','x = x.masked_scatter(mask, image_embeds)','','fuse');link('adapter','fusion');link('embed','fusion','data',790);
  node('layers',456,696,250,'merge','iHC → Decoder ×42',R,'文本和图像向量走同一条解码路径。输入复制为 4 路残差，依次通过 42 个主干层。','X₀ = repeat(X,4)','h = x.unsqueeze(2).expand(-1,-1,4,-1)\nh = decoder(h)','','embed');link('fusion','layers');
  node('final',456,801,246,'norm','HC Head + RMSNorm',H,'最终通过学习到的读取系数加权合并 4 路残差，执行归一化。','y = Norm(Σᵢ aᵢ · hᵢ)','y = norm(hc_head(h))','norm.weight [3072]','embed');
  node('vocab',456,905,246,'linear','LM Head','[B,S,120832]','每个输出位置投影到词表。生成时可仅保留最后一个位置。','logits = y Wᵀlm','logits = lm_head(y)','lm_head.weight [120832,3072]','head');chain('layers','final','vocab');
 }else{
  upper='SPECULATIVE DECODING · DFLY2';headline='5 层草稿网络 · KV Share + Index Share';jump='draft';
  params=[['草稿层',5],['额外参数','≈0.85B'],['候选位置','≤ 2,048'],['独立 KV','无需']];summary='草稿层复用主模型后五个稀疏层的键值缓存和索引结果。主模型仍负责验证候选。';explanation='连线展示层间对应与草稿数据流，不假设每次都能接受固定数量的候选。该路径依赖部署后端支持。';
  tensor('x',548,52,260,'Draft input · hidden state','主干隐藏状态','DFly2 是主干之外的辅助网络，生成候选供目标模型检查。','spec');
  targets.forEach((n,i)=>{
   external('kv'+i,205,166+i*108,260,'L'+n+' · KV + Sparse Indices','最多 2,048 个位置','该主干层保留自己的历史 KV。草稿层 '+i+' 同时读取这些 KV 和主干索引器选出的位置。','draft');
   node('d'+i,548,166+i*108,245,'cache','DFly2 · Draft Layer '+i,'复用主干 L'+n,'第 '+(i+1)+' 个草稿层直接利用主干对应层的缓存与稀疏索引。两份配置列表在这个位置都是 '+n+'。','KVᵈ['+i+'] ← KV['+n+']\\nIᵈ['+i+'] ← I['+n+']','source = dfly_target_kv_layers['+i+']\nindices = dfly_target_index_layer['+i+']','','draft');
   link('kv'+i,'d'+i);link(i?'d'+(i-1):'x','d'+i)
  });
  node('verify',548,714,255,'sample','Target Verification','验证候选 token','草稿网络提出候选 token，由主模型验证并推进序列。实际接受长度取决于推理过程。','候选 → 主模型验证 → 更新上下文','accepted = verify_with_target(candidates)','','spec');link('d4','verify')
 }
 const narrow=matchMedia('(max-width:620px)').matches;
 if(narrow&&base==='block'){
  W=414;
  const cfg={r:[116,176],ids:[314,177],eng:[116,176],wn:[314,177],read:[215,205],att:[215,292],post:[215,216],addA:[215,32],mid:[116,176],wf:[314,177],read2:[215,214],ff:[215,290],addF:[215,32],end:[215,225]};
  Object.values(nodes).forEach(n=>{
   const [x,w]=cfg[n.id];n.x=x;n.w=w;
   if(n.id==='r')n.name='Xₗ · residual';
   if(n.id==='mid')n.name='U · residual';
   if(n.id==='wf')n.name='post_attn_norm.weight';
   if(n.id==='wn')n.name='input_norm.weight';
   if(n.id==='eng')n.name='Engram · 片段记忆'
  });
  edges.filter(e=>e.k==='residual').forEach(e=>e.via=10)
 }
 return {nodes,edges,lanes,base,W,height:ymax+48,headline,upper,summary,params,explanation,jump,narrow}
}

const attr=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function graphLines(){
 const kinds=['data','weight','external','residual'],colors=['var(--data)','var(--wline)','var(--extline)','var(--bypass)'];
 const markers=kinds.map((k,i)=>`<marker id="arr-${k}" markerWidth="6" markerHeight="6" orient="auto" refX="5" refY="3"><path d="M0 0 6 3 0 6Z" fill="${colors[i]}"/></marker>`).join('');
 function path(pts){
  pts=pts.filter(([a,b],i)=>!i||a!==pts[i-1][0]||b!==pts[i-1][1]);
  const v=(x,y,r)=>Math.sign(x-y)*Math.min(Math.abs(x-y)*.48,r);
  return pts.map(([x,y],i)=>{
    if(!i)return 'M'+x+' '+y;
    if(i===pts.length-1)return 'L'+x+' '+y;
    const [a,b]=pts[i-1],[c,d]=pts[i+1];
    return `L${x+v(a,x,11)} ${y+v(b,y,11)}Q${x} ${y} ${x+v(c,x,11)} ${y+v(d,y,11)}`
  }).join(' ')
 }
 const lines=chart.edges.map(e=>{
  const a=chart.nodes[e.a],b=chart.nodes[e.b],k=e.k,via=e.via;
  const aBottom=a.y+a.h/2,bTop=b.y-b.h/2;
  const side=(o,s)=>o.x+Math.sign(s-o.x)*o.w/2;
  let pts;
  if(via<0)pts=[[a.x+75,a.y-a.h/2],[a.x+75,-via],[b.x,-via],[b.x,bTop]];
  else if(via>0)pts=[[side(a,via),a.y],[via,a.y],[via,b.y],[side(b,via),b.y]];
  else if(a.y===b.y)pts=[[side(a,b.x),a.y],[side(b,a.x),b.y]];
  else{
   const sibling=chart.edges.filter(f=>f.b===e.b&&!f.via&&chart.nodes[f.a].y!==b.y).sort((m,n)=>chart.nodes[m.a].x-chart.nodes[n.a].x);
   const offset=sibling.length<=1?0:(sibling.indexOf(e)-(sibling.length-1)/2)*Math.min(b.w/3,60);
   const x=b.x+offset,mid=(aBottom+bTop)/2;
   pts=a.x===x?[[a.x,aBottom],[x,bTop]]:[[a.x,aBottom],[a.x,mid],[x,mid],[x,bTop]];
  }
  const d=path(pts);
  return `<path d="${d}" stroke="var(--board)" stroke-width="5"/><path d="${d}" stroke="${colors[kinds.indexOf(k)]}" stroke-width="1.75" marker-end="url(#arr-${k})" stroke-dasharray="${({weight:'5 4',residual:'8 5',external:'3 4'})[k]||'none'}"/>`
 });
 return `<svg width="${chart.W}" height="${chart.height}" aria-hidden="true" fill="none" stroke-linecap="round"><defs>${markers}</defs>${lines.join('')}</svg>`
}
function drawChart(reset=true){
 clearTimeout(hoverTimer);peek='';pinned='';detailTab='cn';
 if(reset)manualZoom=false;
 chart=makeGraph();
 const el=$('#drawing');
 $('#inspect').classList.remove('sheet');
 $('#kicker').textContent=chart.upper;$('#gTitle').textContent=chart.headline;
 $('#collapse').hidden=!subgraph;

 $('#layerCtrl').hidden=pageId!=='decoder';
 $('#modeCtrl').hidden=$('#actx').hidden=pageId!=='decoder';
 $('#picCtrl').hidden=pageId!=='vision';$('#aSize').value=imageSize;
 const breaks=chart.base==='att'?[['Q','qa'],['KV','kv'],[sparse(layer)?'Index':'SWA',sparse(layer)?'iq':'idx'],['汇聚','qk']]:chart.base==='ff'&&layer?[['路由','logits'],['专家','low'],['共享','shared'],['合并','sum']]:chart.base==='vision'?[['图像','img'],['文本','ids'],['融合','fusion']]:chart.base==='dfly'?[['主干','kv0'],['草稿','d0']]:chart.base==='eng'?[['2-gram','bi'],['3-gram','tri'],['写入','inject']]:[];
 $('#branchNav').innerHTML=breaks.map(([t,id])=>'<button data-locate="'+id+'">'+t+'</button>').join('');
 $('#aLayer').value=layer;
 const t=bounded('#length');
 if(![...$('#aLength').options].some(o=>+o.value===t))$('#aLength').add(new Option(fmt(t),String(t)));
 $('#aLength').value=t;
 $('#prevLayer').disabled=layer===0;$('#nextLayer').disabled=layer===41;
 tabs('#modeCtrl','phase',mode);
 $('#control-label').textContent=pageId==='dfly'?'复用主干 KV 与索引':pageId==='vision'?'每张图含行末标记 · 按预填充展示':`B=${bounded('#batch')} · S=${fmt(mode==='pre'?t:1)}${pageId==='decoder'&&memory(layer)?' · Engram':''}`;
 el.style.width=chart.W+'px';el.style.height=chart.height+'px';
 const lanes=chart.lanes.map(o=>`<div class="glane" style="left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px">${o.title}</div>`).join('');
 el.innerHTML=lanes+graphLines()+Object.values(chart.nodes).map(n=>{
  const extra=n.kind==='stagebox'?n.id+'box':'';
  return `<button data-op="${n.id}" class="gn ${n.kind} ${extra}" style="left:${n.x-n.w/2}px;top:${n.y-n.h/2}px;width:${n.w}px;height:${n.h}px" aria-label="${attr(n.name)}" aria-pressed="false">${n.kind==='add'?'<b>+</b>':`<span>${opTags[n.kind]}</span><b>${attr(n.name)}</b>${n.out?`<small>${attr(n.out)}</small>`:''}`}</button>`
 }).join('');
 setZoom(manualZoom?scale:null,reset);
 renderPanel();
}
function setZoom(value,reset=false,anchor){
 if(!chart||$('#atlas').hidden)return;
 const vp=$('#viewport'),w=vp.clientWidth,h=vp.clientHeight;
 const x=anchor?.x??w/2,y=anchor?.y??h/2,old=scale;
 const cx=(vp.scrollLeft+x-Math.max(0,(w-old*chart.W)/2))/old;
 const cy=(vp.scrollTop+y)/old;
 scale=value==null?Math.min(1.16,Math.max(chart.narrow&&chart.base==='block'?.68:.94,(w-6)/chart.W)):Math.min(2.2,Math.max(.38,value));
 $('#drawing').style.transform='scale('+scale+')';
 $('#stage-inner').style.width=Math.ceil(scale*chart.W)+'px';$('#stage-inner').style.height=Math.ceil(scale*chart.height)+'px';
 $('#zoomFit').textContent=Math.round(scale*100)+'%';
 vp.scrollLeft=reset?(chart.W*scale-w)/2:cx*scale-x;
 vp.scrollTop=reset?0:cy*scale-y
}
function numeric(str){
 const B=bounded('#batch'),T=bounded('#length'),S=pageId==='vision'?Math.max(T,imageSize/32*(imageSize/32+1)+2):mode==='pre'?T:1;
 return str.replace(/\b[BSTKG]\b/g,k=>({B,T,S,K:mode==='pre'||sparse(layer)?T:Math.min(T,512),G:Math.ceil(T/4)})[k])
}
const dblock=(name,body)=>`<section class="dblock"><h4>${name}</h4>${body}</section>`;
const linkTo=(url,title)=>`<a class="op-jump" href="${url}" target="_blank" rel="noopener">${title} ↗</a>`;
function contextualLink(){
 const m=chart.base;
 return m==='dfly'?'#draft':m==='vision'?'#trace':m==='eng'?'#engram':m==='ff'?(layer?'#experts':'#trace'):sparse(layer)?'#indexpool':'#swa'
}
function related(n){
 if(!n)return contextualLink();
 const part=n.src;
 if(['pool','score','idx','top'].includes(part))return '#indexpool';
 return ({kv:'#mla',att:'#mla',prob:'#qkv',eng:'#engram',swa:'#swa',moe:'#experts',router:'#experts',expert:'#experts',ihc:'#ihc',decoder:'#distribution',vision:'#trace',vconfig:'#trace',fuse:'#trace',spec:'#draft',draft:'#draft'})[part]||contextualLink()
}
function renderPanel(id=''){
 if(!chart)return;
 const screen=$('#inspect'),n=chart.nodes[id];
 const close=`<button class="right-close" data-unpin aria-label="取消固定或关闭详情">${ico('close')}</button>`;
 const trail=`<button data-track>追踪张量 →</button>`;
 if(!n){
  const overview=chart.base==='block';
  const actions=overview?`<div class="quicklinks"><button data-expand="att">展开注意力 ↗</button><button data-expand="ff">展开 FFN ↗</button>${memory(layer)?'<button data-expand="eng">展开 Engram ↗</button>':''}</div>`:'';
  const info=overview?`${memory(layer)?'Engram → ':''}iHC + RMSNorm → ${type(layer)} MLA → 残差写回 → iHC + RMSNorm → ${layer?'LatentMoE':'Dense FFN'} → 残差写回`:({att:'Q / KV 分支 → '+(sparse(layer)?'索引选组':'因果滑窗')+' → QKᵀ → Softmax → PV → 输出门控',ff:layer?'路由与降维 → 16 个专家 → 加权合并 → 升维 + 共享分支':'Gate / Up → SwiGLU → Down → RMSNorm',eng:'相邻 token → 多头哈希 → 查表 → 拼接 → 分支门控',vision:'图像分块 → 视觉编码 → 空间合并 → 图文融合 → 词表',dfly:'历史 KV 与稀疏索引 → 5 个草稿层 → 主模型验证'})[chart.base];
  screen.innerHTML=`<div class="op-header"><div class="right-title"><span class="over-tag">模块解读 · ${pageId==='decoder'?'L'+layer:pageId}</span>${mobileSheet()?close:''}</div>
  <h2>${chart.headline}</h2><p>${chart.summary}</p></div>
  <div class="dcontent">${dblock('数据流','<div class="eq">'+info+'</div>'+actions)}
  ${dblock('关键参数','<div class="dparams">'+chart.params.map(([a,b])=>`<span><small>${a}</small><b>${b}</b></span>`).join('')+'</div>')}
  ${dblock('如何理解这一层','<p>'+chart.explanation+'</p>')}
  <p>悬停预览，点击算子固定详情。带「点击展开」的模块可继续拆解。</p></div>
  <div class="dlinks"><a href="${contextualLink()}">${chart.base==='dfly'?'草稿层映射':chart.base==='ff'?'前馈计算':chart.base==='vision'?'形状计算':'原理详解'} ↗</a>${chart.base==='dfly'?linkTo(repoDoc,'模型卡'):trail}<button data-source-open>资料来源</button></div>`;
  return
 }
 const input=chart.edges.filter(e=>e.b===id).map(e=>chart.nodes[e.a]);
 const next=chart.edges.filter(e=>e.a===id).map(e=>chart.nodes[e.b]);
 const shapes=input.map(o=>`<small>${attr(o.name)}</small><b>${attr(o.out?numeric(o.out):o.id==='eng'?'[B,S,4,3072]':'[B,S,3072]')}</b>`).join('');
 const [src,lines,url]=evidence[n.src]||evidence.decoder;
 const srcLink=url||rawCode;
 const actual=n.out|| (id==='eng'?'[B,S,4,3072]':'[B,S,3072]');
 const io=`<div class="io-set">${shapes?'<small>输入与依赖</small>'+shapes:''}<small>${n.kind==='weight'?'参数形状':'输出'} · ${attr(actual)}</small><b>${attr(numeric(actual))}</b></div>`;
 const form=n.expr|| (n.kind==='stagebox'?({eng:'X′ = X + Engram(ids, X)',att:'Y = Projection(σ(g) ⊙ (softmax(s) V))',ff:layer?'Y = Norm(Shared(x) + Wpost Σᵢ wᵢ Expertᵢ(Wpre x))':'Y = Norm(Wdown (SiLU(g) ⊙ u))'})[n.id]:actual+' → '+numeric(actual));
 const weights=n.weight|| (n.kind==='weight'?n.name+' '+actual:input.filter(i=>i.kind==='weight').map(i=>i.name+' '+i.out).join(' · '));
 const links=next.map(o=>`<button class="op-jump" data-follow="${o.id}">${attr(o.name)} →</button>`).join(' ');
 let body='';
 if(detailTab==='cn')body=`<h3>${n.kind==='weight'?'参数的作用':'这一步做什么？'}</h3><p>${n.desc}</p><h3>本节点的数据流</h3>${io}${links?'<h3>下游节点</h3><div class="quicklinks">'+links+'</div>':''}`;
 if(detailTab==='io')body=`<h3>输入与输出</h3><p>${pageId==='vision'?'图文融合按预填充举例，S 至少容纳图像位置及起止标记。':`B = ${bounded('#batch')} · T = ${fmt(bounded('#length'))} · S = ${fmt(mode==='pre'?bounded('#length'):1)}`}</p>${io}
 ${weights?`<div class="io-set w"><small>逻辑权重</small><b>${attr(weights)}</b></div>`:'<p>未单独列出权重。张量节点描述数据本身，模块内部的投影可展开查看。</p>'}
 <p>按单模型逻辑形状列出。线性矩阵按 [输出宽度, 输入宽度] 书写，未计入量化、设备分片和物理缓存布局。</p>`;
 if(detailTab==='math')body=`<h3>${n.expr?'计算公式':'形状与含义'}</h3><div class="equation">${attr(form).replaceAll('\\n','<br>')}</div><p>${n.desc}</p>${io}<button class="op-jump" data-showhelp>查看符号说明</button>`;
 if(detailTab==='code')body=`<h3>${url?'配置与说明':'Transformers 参考实现'}</h3><div class="io-set"><small>${url?'参考位置':'modeling_hy_v4_flash.py'}</small><b>${src}</b><small>${lines==='模型说明'?lines:'参考行号 '+lines}</small></div>
 ${n.code?'<p>以下伪代码用于说明计算关系。</p><pre>'+attr(n.code)+'</pre>':'<p>'+n.desc+'</p>'}
 <div class="quicklinks">${linkTo(srcLink,url?'查看原始资料':'查看实现')}${srcLink!==configLink?linkTo(configLink,'模型配置'):''}</div><p>实现链接指向开发分支。若行号变化，可在文件中搜索上方名称。</p>`;
 screen.innerHTML=`<div class="op-header"><div class="right-title"><span class="over-tag">${pinned?'已固定':'预览'} · ${pageId==='decoder'?'L'+layer:pageId} · ${opTags[n.kind]}</span>${close}</div><h2>${attr(n.name)}</h2><p>${src}</p></div>
 <div class="dtabs">${Object.entries({cn:'中文详解',io:'I/O + 权重',math:'公式',code:'代码'}).map(([k,v])=>`<button data-dtab="${k}" class="${detailTab===k?'active':''}" aria-pressed="${detailTab===k}">${v}</button>`).join('')}</div>
 <div class="dcontent">${body}</div><div class="dlinks">${n.kind==='stagebox'?`<button data-expand="${id}">展开模块 →</button>`:''}<a href="${related(n)}">关联讲解 ↗</a>${pageId==='dfly'?linkTo(repoDoc,'模型卡'):trail}</div>`
}

function pin(id,bring=false){
 clearTimeout(hoverTimer);pinned=id;peek='';detailTab='cn';
 $$('#drawing .gn').forEach(b=>{const chosen=b.dataset.op===id;b.classList.toggle('selected',chosen);b.setAttribute('aria-pressed',chosen)});
 $('#inspect').classList.toggle('sheet',!!id);
 renderPanel(id);
 if(bring&&id){
  const vp=$('#viewport'),n=chart.nodes[id];
  vp.scrollTop=n.y*scale-vp.clientHeight*(mobileSheet()?.18:.5);
  vp.scrollLeft=n.x*scale-vp.clientWidth/2
 }
}
function expandChart(key){
 subgraph=key;document.body.classList.toggle('focused',!!key);
 $('#focusStage').innerHTML=ico(key?'shrink':'expand');drawChart()
}
function changeLayer(n){
 if(n<0||n>41)return;
 selectLayer(n);
 if(subgraph==='eng'&&!memory(n))expandChart('');else drawChart()
}
function changeRun(){
 const p=pinned,d=detailTab;renderTrace();drawChart(false);
 if(p&&chart.nodes[p]){pin(p);detailTab=d;renderPanel(p)}
}
function bindGraph(){
 $('#aLayer').innerHTML=range(42).map(n=>'<option value="'+n+'">L'+n+' · '+type(n)+(n?'':' · Dense')+'</option>').join('');
 listen('#branchNav','locate',id=>{
  const n=chart.nodes[id],vp=$('#viewport');pin('');
  vp.scrollLeft=n.x*scale-vp.clientWidth/2;
  vp.scrollTop=Math.max(0,(n.y-136)*scale)
 });
 $('#aLayer').onchange=e=>changeLayer(+e.target.value);
 $('#prevLayer').onclick=()=>changeLayer(layer-1);$('#nextLayer').onclick=()=>changeLayer(layer+1);
 listen('#modeCtrl','phase',key=>{mode=key;changeRun()});
 $('#aLength').onchange=e=>{$('#length').value=e.target.value;changeRun()};
 $('#aSize').onchange=e=>{imageSize=+e.target.value;changeRun()};
 $('#collapse').onclick=()=>{const prev=subgraph;expandChart('');pin(prev,true)};
 $('#focusStage').onclick=()=>{
  const on=document.body.classList.toggle('focused');
  $('#focusStage').innerHTML=ico(on?'shrink':'expand');setZoom(null,true);manualZoom=false
 };
 const vp=$('#viewport');
 const zoom=(d,anchor)=>{manualZoom=true;setZoom(scale*d,false,anchor)};
 $('#zoomDown').onclick=()=>zoom(1/1.15);$('#zoomUp').onclick=()=>zoom(1.15);
 $('#zoomFit').onclick=()=>{manualZoom=true;setZoom(Math.min(1.16,($('#viewport').clientWidth-6)/chart.W),true)};
 vp.onwheel=e=>{
  if(!e.ctrlKey&&!e.metaKey)return;
  e.preventDefault();const b=vp.getBoundingClientRect();zoom(e.deltaY>0?1/1.1:1.1,{x:e.clientX-b.left,y:e.clientY-b.top})
 };
 let drag;
 vp.onpointerdown=e=>{
  if(e.pointerType==='touch'||e.target.closest('button')||e.button!==0)return;
  drag=[e.clientX,e.clientY,vp.scrollLeft,vp.scrollTop];vp.classList.add('dragging');vp.setPointerCapture(e.pointerId)
 };
 vp.onpointermove=e=>{if(drag){vp.scrollLeft=drag[2]-e.clientX+drag[0];vp.scrollTop=drag[3]-e.clientY+drag[1]}};
 vp.onlostpointercapture=vp.onpointercancel=vp.onpointerup=()=>{drag=null;vp.classList.remove('dragging')};
 vp.onkeydown=e=>{if(e.key==='+'||e.key==='=')zoom(1.15);if(e.key==='-')zoom(1/1.15);if(e.key==='0')$('#zoomFit').click()};
 const el=$('#drawing');
 el.onpointerover=e=>{
  if(pinned||drag||mobileSheet()||e.pointerType==='touch')return;
  const b=e.target.closest('[data-op]');if(!b||b.contains(e.relatedTarget))return;
  clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{peek=b.dataset.op;renderPanel(peek)},320)
 };
 el.onpointerout=e=>{
  if(pinned||mobileSheet())return;
  const b=e.target.closest('[data-op]');if(!b||b.contains(e.relatedTarget))return;
  clearTimeout(hoverTimer);if(peek)hoverTimer=setTimeout(()=>{peek='';renderPanel()},130)
 };
 listen('#drawing','op',id=>{
  if(chart.nodes[id].kind==='stagebox'){expandChart(id);return}
  pin(pinned===id?'':id)
 });
 $('#inspect').addEventListener('click',e=>{
  if(e.target.closest('[data-unpin]'))pin('');
  if(e.target.closest('[data-source-open]'))$('#sources').showModal();
  if(e.target.closest('[data-showhelp]'))$('#atlasHelp').showModal();
  if(e.target.closest('[data-track]')){
   let key=chart.jump;
   if(chart.base==='vision'&&['ids','final','vocab','embed','fusion','layers'].includes(pinned)){
    key='main';mode='pre';
    $('#length').value=Math.max(bounded('#length'),imageSize/32*(imageSize/32+1)+2)
   }
   if(chart.base==='block'&&['r','mid','read','read2','post','addA','addF','end'].includes(pinned))key='main';
   if(chart.base==='block'&&['ff','eng'].includes(pinned))key=pinned;
   const extra=Number(memory(layer)),beforeScores=sparse(layer)?12:8;
   const target={
    main:{ids:0,embed:1,fusion:1,layers:2,r:3,read:4+extra,post:5+extra,mid:6+extra,addA:6+extra,read2:7+extra,addF:8+extra,end:8+extra,final:9+extra,vocab:-1},
    att:{qa:1,qb:2,rot:2,q:2,kv:3,ks:4,cache:4,expandkv:6,k:6,v:7,iq:8,ik:9,pool:9,rank:10,top:11,allow:sparse(layer)?11:9,idx:9,win:9,qk:beforeScores,soft:beforeScores+1,mask:beforeScores+1,pv:beforeScores+2,gate:beforeScores+3,out:-1},
    eng:{ids:0,bi:1,tri:1,biv:2,triv:2,cat:3,val:4,cond:5,inject:6,res:6},
    ff:layer?{logits:2,sel:3,rw:3,low:4,each:5,glu:5,sum:6,up:7,shared:8,act:8,shout:8,out:9,post:9}:{gate:1,up:1,glu:2,out:3,post:3},
    vision:{img:0,patch:2,vit:3,merge:4,adapter:6}
   };
   const step=target[key]?.[pinned]??0;
   traceTo(key,step)
  }
 });
 listen('#inspect','dtab',k=>{detailTab=k;renderPanel(pinned||peek)});
 listen('#inspect','expand',k=>expandChart(k));
 listen('#inspect','follow',k=>pin(k,true));
 $('#help').onclick=()=>$('#atlasHelp').showModal();
 $('[data-dismiss]').onclick=()=>$('#atlasHelp').close();
 $('#fromHelp').onclick=()=>{$('#atlasHelp').close();$('#sources').showModal()};
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||$('#atlas').hidden||$('dialog[open]'))return;
  if(pinned)pin('');
  else if(subgraph)expandChart('');
  else if(document.body.classList.contains('focused'))$('#focusStage').click()
 });
 let resizeFrame;
 window.addEventListener('resize',()=>{
  if(resizeFrame||$('#atlas').hidden)return;
  resizeFrame=requestAnimationFrame(()=>{
   resizeFrame=0;if($('#atlas').hidden)return;
   if(chart.narrow!==matchMedia('(max-width:620px)').matches){const id=pinned;drawChart();if(id)pin(id,true)}
   else {setZoom(manualZoom?scale:null,false);renderPanel(pinned)}
  })
 });
}
const pages=['home','distribution','attention','experts','trace','weights'];
function showPage(target){
 const key=graphPages.includes(target)||pages.includes(target)?target:'home';
 const wasGraph=graphPages.includes(pageId),isGraph=graphPages.includes(key);
 pageId=key;clearTimeout(hoverTimer);
 if(key!=='home'&&playing)stopTour();
 document.body.classList.toggle('graph-on',isGraph);
 document.body.classList.remove('focused');$('#focusStage').innerHTML=ico('expand');
 $('#atlas').hidden=!isGraph;$('#home').hidden=isGraph;
 $('#inspect').classList.remove('sheet');
 for(const a of $$('.atlas-nav a, .chart-nav a')){
  const graphLink=a.closest('.chart-nav');
  const active=a.hash==='#'+(isGraph&&!graphLink?'decoder':key);
  a.classList.toggle('current',active);
  if(active){
   a.setAttribute('aria-current','page');
   const menu=a.parentElement;
   if(a.offsetLeft<menu.scrollLeft||a.offsetLeft+a.offsetWidth>menu.scrollLeft+menu.clientWidth)
    menu.scrollLeft=a.offsetLeft-(menu.clientWidth-a.offsetWidth)/2;
  }else a.removeAttribute('aria-current');
 }
 $('#study').hidden=key!=='home';
 if(key==='home'&&!builtView)showModule(mod);
 if(key==='attention'&&!maskCache.size)plotAttention();

 for(const id of ['overview','distribution','attention','map-panel','experts','trace','weights'])$('#'+id).hidden=key!==({overview:'home','map-panel':'attention'}[id]||id);
 $('.intro').hidden=key!=='home';
 document.title='Hy4 flash · '+$('.atlas-nav .current').textContent+' · LLMhub';
 if(isGraph){subgraph='';drawChart()}
 if(!wasGraph||!isGraph)window.scrollTo({top:0,behavior:'instant'})
}
function navigate(id){
 const section=({draft:'distribution',ihc:'distribution',learn:'attention','map-panel':'attention',tensor:'trace',overview:'home'})[id]||id;
 const hash=id==='learn'?lessonHashes[lesson]:'#'+id;
 if(location.hash!==hash)try{history.pushState(null,'',hash)}catch{}
 if(pageId!==section||graphPages.includes(section))showPage(section);
 if(id==='draft'||id==='ihc')$('#'+id).open=true;
 if(!graphPages.includes(section)){
  const dest=document.getElementById(id);
  if(dest)dest.scrollIntoView({block:'start',behavior:'instant'})
 }
}
function route(){
 const hash=location.hash.slice(1);
 const l=lessonHashes.indexOf(location.hash);
 if(l>=0){
  showPage('attention');showLesson(l,false,false);
  if(matchMedia('(max-width:710px)').matches)$('#learn').scrollIntoView({behavior:'instant'});
  return
 }
 if(hash==='attention')showLesson(0,false,false);
 if(['draft','ihc','map-panel','tensor','overview'].includes(hash)){navigate(hash);return}
 showPage(hash)
}
window.addEventListener('hashchange',route);
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();
 if(location.hash!==a.hash)history.pushState(null,'',a.hash);
 route();
});

function calcStorage(){
 const size=+$('#storage').value;
 $('#totalStorage').textContent='纯权重合计约 '+(size*220.28).toFixed(2)+' GB';
 $('.weight-list').innerHTML=[['语言主干等（不含以下三项）',155.5],['Engram · 片段记忆',63.5],['ViT · 视觉编码器',.43],['DFly2 · 草稿网络',.85]].map(([key,n],i)=>`<div><div class="spread wrap"><b>${key}</b><span class="mono">${n}B · ${(100*n/220.28).toFixed(2)}% · ≈${(size*n).toFixed(2)} GB</span></div><div class="track"><i style="width:${n/220.28*100}%;background:${['var(--cta)','var(--purple)','var(--blue)','var(--orange)'][i]}"></i></div></div>`).join('')
}
$('#storage').onchange=calcStorage;calcStorage();
$('#wcache').onclick=()=>{navigate('trace');$('#cache').parentElement.open=true;$('#cache').parentElement.scrollIntoView({block:'center'})};
initWeights();prefixDemo('项目');latentDemo(32);groupDemo();windowDemo();showLesson(0,false,false);
$('#tour').innerHTML=ico('play')+'播放流程';tabs('#views','view',view);selectLayer(1);renderLab();
bindGraph();route();
