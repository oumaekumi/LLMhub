(() => {
  const one=q=>document.querySelector(q);
  const menu=one('#directories'), toggle=one('.directory button'), theme=one('#theme');
  function display(open){
    menu.hidden=!open;
    toggle.setAttribute('aria-expanded',open);
  }
  toggle.onclick=()=>display(menu.hidden);
  document.addEventListener('click',e=>{if(!e.target.closest('.directory'))display(false)});
  theme.onclick=()=>{
    const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem('hy4-theme',next)}catch{}
  };
  const search=one('.finder'),input=search.querySelector('input'), results=[...search.querySelectorAll('.results a')];
  const normalize=s=>s.toLowerCase().replace(/[\s_-]/g,'');
  function filter(){
    const words=input.value.trim().split(/\s+/).map(normalize);
    results.forEach(a=>a.hidden=!words.every(w=>normalize(a.dataset.keys).includes(w)));
    search.querySelector('p').hidden=results.some(a=>!a.hidden);
    one('.results').scrollTop=0;
  }
  input.oninput=filter;
  one('.find').onclick=()=>{
    display(false);
    search.showModal();
    input.select();
    filter();
  };
  search.onclick=e=>{if(e.target===search||e.target.closest('a'))search.close()};
  search.onkeydown=e=>{
    if(e.isComposing)return;
    const matched=results.filter(a=>!a.hidden);
    if(e.key==='Enter'&&e.target===input){e.preventDefault();matched[0]?.click()}
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    const i=matched.indexOf(e.target);
    (matched[i+(e.key==='ArrowDown'?1:-1)]||input).focus();
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!menu.hidden){display(false);toggle.focus()}
    if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('select,input,textarea')||one('dialog[open]'))return;
    e.preventDefault();
    one('.find').click();
  });
  const switches=one('.switches');
  if(switches)switches.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    for(const item of switches.children)item.setAttribute('aria-pressed',item===b);
    for(const card of one('.tiles').children)card.hidden=b!==switches.firstElementChild&&card.dataset.tag!==b.dataset.filter;
  };
})();
