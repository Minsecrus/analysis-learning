(() => {
'use strict';
const {createApp, nextTick, markRaw} = Vue;
const catalog = window.CATALOG, byId = new Map(catalog.map(r=>[r.id,r]));
const chapters = catalog.filter(r=>r.id.startsWith('C')), lessons = catalog.filter(r=>r.id.includes('.'));
const lessonIds = new Set(lessons.map(r=>r.id));
const store = (name,value) => { try {localStorage.setItem('analysis-reader-1:'+name,JSON.stringify(value))}catch{} };
const get = (name,other) => {try {return JSON.parse(localStorage.getItem('analysis-reader-1:'+name))??other}catch{return other}};
function readBookmarks(){
  const ids=get('saved',[]);
  return Array.isArray(ids)?ids.filter(id=>lessonIds.has(id)):[];
}
const $ = (node,sel)=>node.querySelector(sel), $$ = (node,sel)=>Array.from(node.querySelectorAll(sel));
const mapSize=new ResizeObserver(([{target,contentRect}])=>{
  const page=$(target,'.page');
  if(page?.offsetWidth)target.style.setProperty('--scale',contentRect.width/page.offsetWidth);
});
const path = (id,anchor='')=>'#/'+id+(anchor?'/'+anchor:'');
const icons = {
 menu:'M3 5h18 M3 12h18 M3 19h18',search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 0-15 0 7.5 7.5 0 1 0 15 0',
 bookmark:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
 print:'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6Z M17 11.5h1',
 copy:'M9 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z M16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2',
 grid:'M8 3h8v5H8Z M2 16h8v5H2Z M14 16h8v5h-8Z M12 8v4M6 16v-4h12v4',
 down:'M6 9l6 6 6-6',close:'M5 5l14 14M19 5 5 19',
 read:'M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
 check:'M4 12l5 5L20 6'
};
const ico = {props:['name'],data:()=>({icons}),template:'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="icons[name]"/></svg>'};
const cache = new Map(),pending = new Map();
window.loadLesson=(id,data)=>{
  cache.set(id,markRaw(data));
  if(cache.size>7)cache.delete(cache.keys().next().value);
  pending.get(id)?.resolve(data);
};
function readScript(src){
  return new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.onload=()=>{s.remove();resolve()};s.onerror=()=>{s.remove();reject(Error(src))};
    s.src=src;document.head.appendChild(s);
  });
}
function requestLesson(id){
  if(cache.has(id))return Promise.resolve(cache.get(id));
  if(pending.has(id))return pending.get(id).promise;
  let resolve,reject;
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no}).finally(()=>pending.delete(id));
  pending.set(id,{promise,resolve});
  readScript('units/'+id+'.js').then(()=>{if(!cache.has(id))reject(Error(id))}).catch(reject);
  return promise;
}
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const typeset=new Map();
function math(s){
  if(!typeset.has(s)){
    const out=s.split('$').map((x,i)=>i%2?'<span class="k-formula" data-tex="'+escape(x)+'">'+katex.renderToString(x,{throwOnError:true,strict:"ignore",trust:false})+'</span>':escape(x).replace(/\n/g,'<br>')).join('');
    if(typeset.size>380)typeset.clear();
    typeset.set(s,out);
  }
  return typeset.get(s);
}
function normalizeTex(s){
  return s.replace(/\\([RCNQZ])\b/g,"\\mathbb{$1}").replace(/\\(dd|ee|ii)\b/g,(_,x)=>"\\mathrm{"+x[0]+"}").replace(/\\(arccot|sgn|osc|diam|dist|rank|grad|rot)\b/g,"\\operatorname{$1}");
}
function textOf(n) {
  if(n.nodeType===3)return n.textContent;
  if(n.dataset?.tex)return '$'+normalizeTex(n.dataset.tex)+'$';
  if(n.matches?.('svg'))return '';
  return [...n.childNodes].map(textOf).join('')+(/^(DIV|P|H2|ARTICLE)$/.test(n.tagName)?'\n':'');
}
const norm=s=>s.normalize('NFKD').replace(/[\s$§\u0300-\u036f]/g,'').toLowerCase();
const label=r=>r.id==='B'?'全书':r.id==='CA'?'附录':r.id.startsWith('C')?'第 '+r.group+' 章':r.id;
// Prefer direct continuations within the next two wide rows. Never move a
// result above a premise, and keep the two branches from crossing on phones.
function compactLayers(graph,columns){
  const pending=graph.flat(),done=new Set(),rows=[];
  while(pending.length){
    const prev=rows.at(-1)||[];
    const follows=n=>prev.some(p=>n.parents.includes(p.key));
    const row=pending.slice(0,6).filter(n=>n.parents.every(k=>done.has(k)))
      .sort((a,b)=>follows(b)-follows(a)).slice(0,columns);
    if(prev.length===2&&row.length===2&&row[0].parents.includes(prev[1].key)&&row[1].parents.includes(prev[0].key))row.reverse();
    for(const n of row){
      done.add(n.key);
      pending.splice(pending.indexOf(n),1);
    }
    rows.push(row);
  }
  return rows;
}
function connector({start,end},edges,gap){
  // The last few pixels are covered by the arrowhead on the receiving card.
  const tip=gap-6;
  if(start===end)return `M${start} 0 V${tip}`;
  const dir=Math.sign(end-start),r=4,mid=Math.round((gap-8)/2);
  // Separate the stems where two turns meet, or where a shared start
  // and a shared end would otherwise make an ambiguous H-shaped link.
  const split=edges.some(e=>e.start===start&&e.end!==end);
  const joins=x=>edges.some(e=>e.end===x&&e.start!==start);
  if(joins(start)||(split&&joins(end)))start+=dir*14;
  return `M${start} 0 V${mid-r} Q${start} ${mid} ${start+dir*r} ${mid} H${end-dir*r} Q${end} ${mid} ${end} ${mid+r} V${tip}`;
}
// Draw immediate dependencies across the gap. Longer edges get a named link
// instead of cutting through a card.
function layoutGraph(graph,columns,width,gap){
  const rows=[],placed=new Map();
  for(const cells of columns===3?graph:compactLayers(graph,columns)){
    const edges=[];
    const nodes=cells.map((cell,j)=>{
      const x=width*(j+.5)/cells.length,remote=[];
      for(const key of cell.parents){
        const p=placed.get(key);
        if(p.row===rows.length-1){
          edges.push({from:key,to:cell.key,start:p.x,end:x});
        }else remote.push(p);
      }
      placed.set(cell.key,{row:rows.length,x,key:cell.key,title:cell.title});
      return {...cell,refs:cell.refs.map(id=>byId.get(id)),local:!cell.key.includes('/'),
        incoming:cell.parents.length>remote.length,remote};
    });
    for(const edge of edges)edge.path=connector(edge,edges,gap);
    rows.push({nodes,edges});
  }
  return rows;
}
let fullText, searchLoader, serial=0;
function buildIndex(){
  if(!searchLoader)searchLoader=readScript('search-data.js').then(()=>{
    fullText=window.SEARCH_DATA.map(([id,node,title,body,excerpt,caption])=>({id,node,title,excerpt,caption,head:norm(title),text:norm(excerpt+' '+body)}));
  });
  return searchLoader;
}
const initial=byId.has(get('last',''))?get('last'):'1.1';
const route=()=>{
  let [,id,anchor='']=location.hash.split('/');
  if(!byId.has(id))id=initial;
  return {id,anchor};
};
const app=createApp({
  components:{ico,ExtraLab:window.ExtraLab},
  data(){return {
    chapters,lessons,id:route().id,unit:null,drawer:false,openGroup:'1',settings:false,
    map:false,viewportWidth:innerWidth,flowWidth:innerWidth,flowGap:38,pinned:'',answer:false,allOpen:false,digits:2,
    done:get('done',[]),saved:readBookmarks(),size:get('size',18),autoProof:get('autoProof',false),
    percent:0,position:'start',q:'',cursor:0,bookmarkMode:false,indexReady:false,indexFailed:false,
    error:'',tex:'',copied:null,copyTimer:null
  }},
  computed:{
    upright(){return this.map&&this.viewportWidth<700},
    item(){return byId.get(this.id)},
    chapter(){return byId.get('C'+this.item.group)},
    before(){return this.neighbor(-1)},after(){return this.neighbor(1)},
    layers(){return layoutGraph(this.unit.graph,this.viewportWidth<360?1:this.upright?2:3,this.flowWidth,this.flowGap)},
    traceKeys(){
      if(!this.pinned||!this.unit.graph)return null;
      const nodes=this.unit.graph.flat(),prior=new Set([this.pinned]),later=new Set([this.pinned]);
      // Build validation guarantees every parent occurs in an earlier layer.
      for(const n of nodes)if(n.parents.some(k=>later.has(k)))later.add(n.key);
      for(const n of nodes.reverse())if(prior.has(n.key))for(const k of n.parents)prior.add(k);
      return new Set([...prior,...later]);
    },
    pinData(){
      if(this.unit.graph){
        const n=this.unit.graph.flat().find(n=>n.key===this.pinned);
        return {proof:n.proof,caption:escape(n.title),note:n.note};
      }
      const [key,,note,caption]=this.unit.nodes.find(([k])=>k===this.pinned);
      return {proof:this.id+'/'+key,note,caption};
    },
    outline(){return this.unit.guide?[['start','问题与概念'],['example','例子'],['proof','推导'],['check','自测']]:[['start',this.id==='B'?'全书概览':'本章概览'],['proof','推导']]},
    step(){return 10**this.digits},
    base(){return Math.floor(Math.SQRT2*this.step/10)*10},
    rootDigit(){return Math.floor(Math.SQRT2*this.step)-this.base},
    rootX(){return (Math.SQRT2*this.step-this.base)*35},
    leftTick(){return (this.base/this.step).toFixed(this.digits-1)},
    rightTick(){return ((this.base+10)/this.step).toFixed(this.digits-1)},
    rootBounds(){let a=Math.floor(Math.SQRT2*this.step);return (a/this.step).toFixed(this.digits)+' < √2 < '+((a+1)/this.step).toFixed(this.digits)},
    matches(){
      if(!this.q.trim()){
        const ids=this.bookmarkMode?this.saved:['1.1','1.2','3.4','7.3','9.6','14.6','15.2'];
        return ids.filter(k=>byId.has(k)).map(k=>({tag:label(byId.get(k)),title:byId.get(k).title,link:path(k)}));
      }
      if(!this.indexReady)return [];
      let found=new Map(),raw=this.q.trim(),tokens=raw.split(/\s+/).map(norm).filter(Boolean),query=norm(raw);
      if(!query)return [];
      for(const r of fullText){
        const tag=label(byId.get(r.id)),tagNorm=norm(tag);
        let score=0;
        if(!r.node && tagNorm===query)score=130;
        else if(r.head===query)score=115;
        else if(r.node && r.head.replace(/^(?:(?:定理|引理|例|推论|定义|命题|练习|问题|式|补证)[\d.()、·]+)+/,'')===query)score=112;
        else if(r.head.includes(query))score=r.node?85:100;
        else if(r.text.includes(query))score=r.node?60:55;
        else if(tokens.length>1 && tokens.every(k=>r.text.includes(k)||r.head.includes(k)||tagNorm.includes(k)))score=40;
        if(!score)continue;
        if(r.id.includes('.'))score+=2;
        const key=r.id;
        if(found.has(key)&&found.get(key).score>=score)continue;
        found.set(key,{score,tag,title:r.title,caption:r.caption,excerpt:r.excerpt,link:path(r.id,r.node)});
      }
      return [...found.values()].sort((a,b)=>b.score-a.score);
    },
    searchLabel(){
      if(!this.q.trim())return this.bookmarkMode?(this.saved.length?'我的收藏':'还没有收藏。点击小节标题旁的书签即可保存。'):'选读小节';
      return this.indexFailed?'检索文件加载失败，请检查文件夹是否完整':this.indexReady?'找到 '+this.matches.length+' 页':'正在读取全文索引…';
    }
  },
  watch:{
    size(v){store('size',v)},autoProof(v){store('autoProof',v)},q(){this.cursor=0;this.$refs.results.scrollTop=0},
    upright(v){document.documentElement.classList.toggle('upright',v)},
    drawer(open){if(open)nextTick(this.revealCurrent)},
  },
  mounted(){
    this.flowSize=new ResizeObserver(([{target,contentRect}])=>{
      this.flowWidth=contentRect.width;
      this.flowGap=parseFloat(getComputedStyle(target).getPropertyValue('--gap'));
    });
    window.addEventListener('hashchange',()=>this.navigate());
    window.addEventListener('resize',()=>{
      this.viewportWidth=innerWidth;
      this.scrollInfo();
    });
    window.addEventListener('scroll',this.scrollInfo,{passive:true});
    window.addEventListener('keydown',this.keys);
    document.addEventListener('click',e=>{
      if(this.settings&&!e.target.closest('.settings-menu'))this.settings=false;
      const m=e.target.closest('main [data-tex]');
      if(m && getSelection().isCollapsed && !e.target.closest('a,.trace-btn'))this.inspect(m);
      const a=e.target.closest('a[href^="#/"]');
      if(a && a.hash===location.hash && !e.ctrlKey&&!e.metaKey){e.preventDefault();this.navigate()}
    });
    document.addEventListener('copy',e=>{
      const s=getSelection();if(s.isCollapsed||!s.rangeCount||!e.clipboardData)return;
      const fragment=s.getRangeAt(0).cloneContents();
      if(!fragment.querySelector('[data-tex]'))return;
      e.preventDefault();e.clipboardData.setData('text/plain',textOf(fragment).trim());
    });
    if('scrollRestoration'in history)history.scrollRestoration='manual';
    this.navigate();
  },
  methods:{
    math,
    refLabel(r){return lessonIds.has(r.id)?'§'+r.id:label(r)},
    path(r){return path(r.id,this.map?'map':'')},
    name(r){return label(r)+'　'+r.title},
    neighbor(dir){const list=this.map||!this.unit.guide?catalog:lessons;return list[list.indexOf(this.item)+dir]},
    onNav(e){if(e.target.closest('a'))this.drawer=false},
    revealCurrent(){
      this.$refs.nav.querySelector('.here')?.scrollIntoView({block:'nearest'});
    },
    async toggleGroup(k,button){
      const top=button?.getBoundingClientRect().top;
      this.openGroup=this.openGroup===k?'':k;
      await nextTick();
      if(!button)return this.revealCurrent();
      // Collapsing the preceding chapter can move the clicked header.
      this.$refs.nav.scrollTop+=button.getBoundingClientRect().top-top;
    },
    async navigate(){
      const token=++serial,{id,anchor}=route(),map=anchor==='map';
      this.drawer=false;this.settings=false;this.error='';
      let data;
      try{data=await requestLesson(id)}catch{if(token===serial){this.unit=null;this.error='无法读取第 '+id+' 页，请先完整解压读本并保留 units 文件夹。'}return}
      if(token!==serial)return;
      const change=id!==this.id||this.unit!==data;
      if(change){this.answer=false;this.digits=2}
      mapSize.disconnect();
      this.flowSize.disconnect();
      this.clearPin();this.id=id;this.unit=data;this.map=map;
      this.openGroup=this.item.group;
      document.title=label(this.item)+' '+this.item.title+' · 数学分析自学读本';
      if(data.guide)store('last',id);
      await nextTick();
      if(token!==serial)return;
      if(change||!this.$refs.original.querySelector('.card-note'))this.prepare();
      // The same board stays mounted when switching between reading and map views.
      for(const link of $$(this.$refs.original,'a.mapref')){
        const target=link.hash.split('/')[1];
        link.setAttribute('href',path(target,map?'map':link.dataset.node));
      }
      for(const article of $$(this.$refs.original,'.card')){
        this.setTrigger(article);
        const lead=$(article,'.lead');
        if(lead){
          if(this.map)$(article,'.cap').append(lead);
          else $(article,'.prose').prepend(lead);
        }
      }
      this.revealCurrent();
      if(map){
        if(data.graph)this.flowSize.observe(this.$refs.flow);
        else mapSize.observe($(this.$refs.wrap,'.board-size'));
        this.$refs.wrap.scrollTo(0,0);
      }
      const target=data.nodes.find(n=>n[0]===anchor);
      if(target){
        const card=$(this.$refs.original,'.card[data-node="'+target[0]+'"]');
        this.fold(card,true);this.updateOpen();
        card.classList.remove('flash');void card.offsetWidth;card.classList.add('flash');
        card.scrollIntoView({block:'start'});
      }else window.scrollTo(0,0);
      this.scrollInfo();
    },
    prepare(){
      const original=this.$refs.original;
      for(const article of $$(original,'.card')){
        const n=article.dataset.node;
        const [,,note]=this.unit.nodes.find(row=>row[0]===n);
        const cap=$(article,'.cap');
        const explanation=document.createElement('p');
        explanation.className='card-note';
        explanation.innerHTML=math(note);
        cap.after(explanation);
        const trigger=$(article,'.trace-btn');
        trigger.tabIndex=0;
        this.fold(article,this.autoProof);
      }
      // Shrink display equations only as far as their readable size on a phone.
      for(const mx of $$(original,'.equation>.mx,.result>.mx:only-child,.lead.pure>.mx')){
        if(mx.style.width.endsWith('em'))mx.style.setProperty('--min-formula',parseFloat(mx.style.width)*13.7+'px');
      }
      this.updateOpen();
      window.bindGeometry();
    },
    fold(article,open){
      article.classList.toggle('expanded',open);
      this.setTrigger(article);
    },
    setTrigger(article){
      const trigger=$(article,'.trace-btn');
      const open=this.map?article.dataset.node===this.pinned:article.classList.contains('expanded');
      trigger.setAttribute('aria-expanded',String(open));
      trigger.title=this.map?(open?'关闭说明':'查看说明和推导关系'):(open?'收起推导':'展开推导');
    },
    updateOpen(){this.allOpen=!$(this.$refs.original,'.card:not(.expanded)')},
    toggleAll(){for(const c of $$(this.$refs.original,'.card'))this.fold(c,!this.allOpen);this.updateOpen()},
    boardClick(e){
      if(e.target.closest('a,.diagram-live')||!getSelection().isCollapsed)return;
      if(e.target.closest('[data-tex]')&&!e.target.closest('.trace-btn'))return;
      const card=e.target.closest('.card');
      if(this.map){if(card)this.pin(card.dataset.node);else this.clearPin();return}
      if(card&&e.target.closest('.cap')&&!e.target.closest('.lead')){
        this.fold(card,!card.classList.contains('expanded'));this.updateOpen();
      }
    },
    boardKey(e){if(e.target.matches('.trace-btn')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}},
    selectStep(e,key){
      if(e.target.closest('a,[data-tex]')||!getSelection().isCollapsed)return;
      this.pinned=this.pinned===key?'':key;
    },
    locateStep(key){
      const node=$(this.$refs.wrap,'.flow-node[data-node="'+key+'"]');
      this.pinned=key;
      $(node,'h2 button').focus({preventScroll:true});
      node.scrollIntoView({block:'center'});
    },
    clearPin(){
      this.pinned='';
      const root=this.$refs.original;if(!root)return;
      const current=$(root,'.card.pin');if(current)this.setTrigger(current);
      for(const a of $$(root,'.related,.pin,.trace'))a.classList.remove('related','pin','trace');
    },
    pin(node){
      const was=this.pinned===node;this.clearPin();if(was)return;
      this.pinned=node;
      const board=$(this.$refs.original,'.board'),cards=$$(board,'.card'),edges=$$(board,'[data-edge],[data-arrow]');
      const prior=new Set([node]),later=new Set([node]);
      for(let i=0;i<cards.length;i++)for(const edge of edges){
        const [from,to]=edge.dataset.edge||edge.dataset.arrow;
        if(prior.has(to)){prior.add(from);edge.classList.add('related')}
        if(later.has(from)){later.add(to);edge.classList.add('related')}
      }
      for(const el of cards){
        const k=el.dataset.node;
        el.classList.toggle('related',prior.has(k)||later.has(k));
        el.classList.toggle('pin',k===node);
        if(k===node)this.setTrigger(el);
      }
      board.classList.add('trace');
    },
    showMap(map){
      if(this.map===map)return;
      location.hash=path(this.id,map?'map':this.pinned.includes('/')?'':this.pinned);
    },
    jump(k){document.getElementById(k)?.scrollIntoView({block:'start'})},
    scrollInfo(){
      const bottom=document.documentElement.scrollHeight-innerHeight;
      this.percent=bottom>0?Math.min(100,100*window.scrollY/bottom):100;
      if(!this.unit||this.map)return;
      const current=this.outline.filter(([k])=>document.getElementById(k)?.getBoundingClientRect()?.top<140);
      this.position=this.percent>99?this.outline.at(-1)[0]:current.at(-1)?.[0]||'start';
    },
    toggleDone(){this.done=this.done.includes(this.id)?this.done.filter(k=>k!==this.id):[...this.done,this.id];store('done',this.done)},
    toggleSaved(){
      if(!lessonIds.has(this.id))return;
      this.saved=this.saved.includes(this.id)?this.saved.filter(k=>k!==this.id):[this.id,...this.saved];
      store('saved',this.saved);
    },
    closeSettings(){this.settings=false;this.$refs.settingsButton.focus()},
    onSettingsFocusOut(e){
      if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))this.settings=false;
    },
    openSearch(){
      this.q='';this.cursor=0;this.bookmarkMode=false;
      this.$refs.finder.showModal();this.$refs.query.focus();
      buildIndex().then(()=>this.indexReady=true).catch(()=>this.indexFailed=true);
    },
    bookmarks(){this.openSearch();this.bookmarkMode=true},
    visitResult(){this.$refs.finder.close()},
    selectResult(e){
      if(e.isComposing||!this.matches.length)return;
      if(e.key==='Enter'){e.preventDefault();this.$refs.results.children[this.cursor]?.click();return}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();this.cursor=(this.cursor+(e.key==='ArrowUp'?-1:1)+this.matches.length)%this.matches.length;
      this.$refs.results.children[this.cursor]?.scrollIntoView({block:'nearest'});
    },
    keys(e){
      if(e.isComposing||e.defaultPrevented||document.querySelector('dialog[open]'))return;
      if(e.key==='Escape'&&this.settings){this.closeSettings();return}
      if(e.key==='Escape'){this.drawer=false;this.clearPin();return}
      if(e.target.matches('input,textarea,[role="slider"]')||this.settings)return;
      if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();this.openSearch();return}
      if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||this.drawer||!this.unit)return;
      if(e.key==='ArrowRight'&&this.after)location.hash=this.path(this.after);
      if(e.key==='ArrowLeft'&&this.before)location.hash=this.path(this.before);
    },
    inspect(m){
      this.tex=normalizeTex(m.dataset.tex);this.copied=null;
      this.$refs.zoomed.replaceChildren(m.cloneNode(true));this.$refs.formula.showModal();
    },
    async copy(){
      let ok=false;
      try{await navigator.clipboard.writeText(this.tex);ok=true}catch{this.$refs.code.select();ok=document.execCommand('copy')}
      clearTimeout(this.copyTimer);
      this.copied=ok;
      if(ok)this.copyTimer=setTimeout(()=>{this.copied=null},1500);
    },
    print(){window.print()}
  }
});
app.mount('#app');
})();
