// Offline browser regression check. Requires Playwright and Chrome.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path');
const file=pathToFileURL(path.resolve(__dirname,'../reader/index.html')).href;
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const reports=await Promise.all([390,1440].map(async width=>{
 const page=await browser.newPage({viewport:{width,height:890},offline:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,130))});
 await page.goto(file+'#/1.1');
 await page.waitForSelector('.card-note');
 if(width===1440){
   const link=page.locator('.library a[href="#/1.7"]');
   await page.evaluate(()=>document.fonts.ready);
   await link.evaluate(el=>el.scrollIntoView({block:'center'}));
   const before=await link.boundingBox();
   await link.click();
   await page.locator('.page[data-sec="1.7"] .card-note').first().waitFor({state:'attached'});
   if(Math.abs((await link.boundingBox()).y-before.y)>1)errors.push('Visible section moved after selection');
 }
 const result=await page.evaluate(async width=>{
  const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const problems=[],stats={width,pages:0,cards:0,visible:0,figures:0,details:0,answer:0,maps:0,steps:0},timeouts=[];
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  async function loaded(id,mode){
    location.hash='#/'+id+(mode?'/map':'');
    for(let i=0;i<250;i++){
      if(q(mode?'.is-map':'.is-reading')&&q('.page')?.dataset.sec===id&&q('.card-note'))return true;
      await wait(8);
    }
    timeouts.push([id,mode]);return false;
  }
  for(const {id,group} of CATALOG){
    if(!await loaded(id,false))continue;
    stats.pages++;
    await document.fonts.ready;
    if(!!q('.chapter-heading button')!==id.includes('.'))problems.push([id,'section bookmark']);
    const refs=all('.original a.mapref').map(a=>a.hash.split('/')[1]);
    const sections=CATALOG.filter(r=>r.group===group&&r.id.includes('.'));
    if(id.startsWith('C')){
      for(const s of sections)if(!refs.includes(s.id))problems.push([id,'missing section link',s.id]);
    }
    function checkLinks(map){
      const links=all('.original a.mapref');
      if(links.length!==refs.length)problems.push([id,'map link count']);
      links.forEach((a,i)=>{
        const expected='#/'+refs[i]+'/'+(map?'map':a.dataset.node);
        if(a.hash!==expected)problems.push([id,'board link',a.hash,expected]);
      });
      const nav=all('.chapter.current .chapter-links a').slice(1);
      for(const [i,s] of sections.entries()){
        const expected='#/'+s.id+(map?'/map':'');
        if(nav[i]?.hash!==expected)problems.push([id,'section navigation',nav[i]?.hash,expected]);
      }
    }
    checkLinks(false);
    const cards=all('article.card');stats.cards+=cards.length;
    stats.visible+=all('article.card .card-note').filter(n=>n.clientHeight>0&&n.innerText.length>15).length;
    for(const card of cards){
      const trigger=card.querySelector('.trace-btn');
      if(!card.querySelector('.cap + .card-note') || card.querySelector('.note-label,.card-switch,.cap .lead'))problems.push([id,'card layout',card.dataset.node]);
      if(trigger.getAttribute('aria-expanded')!=='false')problems.push([id,'initial disclosure',card.dataset.node]);
      trigger.click();
      if(trigger.getAttribute('aria-expanded')!=='true'||!card.classList.contains('expanded'))problems.push([id,'open by title',card.dataset.node]);
      trigger.click();
      if(card.querySelector('.prose').offsetHeight)problems.push([id,'collapsed prose still visible',card.dataset.node]);
    }
    if(q('.quiz')){
      q('.answer-btn').click();await Vue.nextTick();
      if(q('.quiz .answer')?.offsetHeight)stats.answer++;
    }
    q('.proof-head button').click();await Vue.nextTick();
    stats.figures+=all('.fig').filter(n=>n.clientHeight>0&&n.querySelector('svg').getBoundingClientRect().width>0).length;
    stats.details+=all('.card.expanded .prose').filter(n=>n.clientHeight>0).length;
    let extent=document.documentElement.scrollWidth-width;
    if(extent>1)problems.push([id,'page-width',extent]);
    for(const c of all('.card,.card-note,.intro,.quiz,.key-idea,.page-heading,.k-formula')){
      if(c.scrollWidth>c.clientWidth+3)problems.push([id,c.className,c.scrollWidth-c.clientWidth,c.closest('.card')?.dataset.node]);
    }
    {
      if(!await loaded(id,true))continue;
      checkLinks(true);
      if(document.documentElement.classList.contains('upright')!==(width<700))problems.push([id,'map orientation']);
      await document.fonts.ready;await wait(5);
      stats.maps++;
      if(!id.includes('.')){
        const steps=all('.flow-node'),wrap=q('.map-wrap');
        stats.steps+=steps.length;
        if(steps.length<=cards.length||!q('.flow-lines path')||wrap.scrollWidth>wrap.clientWidth+1||
           q('.flow').offsetHeight>wrap.scrollHeight)problems.push([id,'overview layout']);
        for(const line of all('.flow-lines path')){
          const len=line.getTotalLength(),matrix=line.getScreenCTM();
          const end=line.getPointAtLength(len).matrixTransform(matrix);
          const stem=line.getPointAtLength(len-5).matrixTransform(matrix);
          const targets=line.closest('.flow-row').querySelectorAll('.incoming');
          if(Math.abs(stem.x-end.x)>.1||stem.y>=end.y||![...targets].some(node=>{
            const rect=node.getBoundingClientRect();
            return Math.abs(rect.left+rect.width/2-end.x)<1&&Math.abs(rect.top-end.y-6)<2;
          }))problems.push([id,'misaligned arrow',line.getAttribute('d')]);
        }
        for(const r of id==='B'?CATALOG.filter(s=>s.id.startsWith('C')):sections){
          if(!q('.flow .mapref[href="#/'+r.id+'/map"]')?.offsetWidth)problems.push([id,'missing diagram link',r.id]);
        }
        for(const box of all('.flow-node,.flow-node p,.flow-node .k-formula,.page-heading')){
          if(box.scrollWidth>box.clientWidth+3)problems.push([id,'diagram width',box.closest('.flow-node')?.dataset.node]);
        }
        for(const box of steps){
          const k=box.dataset.node,btn=box.querySelector('h2 button');
          btn.click();await Vue.nextTick();
          const proof=q('.note-pop a'),target=k.includes('/')?k:id+'/'+k;
          if(!box.classList.contains('pin')||btn.getAttribute('aria-expanded')!=='true'||
             proof?.hash!=='#/'+target||proof.textContent!==btn.textContent)problems.push([id,'proof target',k]);
        }
        const jump=q('.flow-sources button');
        if(jump){
          jump.click();await Vue.nextTick();
          const selected=q('.flow-node.pin h2 button');
          if(!selected||!jump.textContent.endsWith(selected.textContent)||selected!==document.activeElement)problems.push([id,'premise link']);
        }
        q('.note-pop button')?.click();await Vue.nextTick();
        if(q('.flow .pin,.flow .dim,.note-pop'))problems.push([id,'clear diagram selection']);
        continue;
      }
      for(const a of all('article.card')){
        const ins=a.querySelector('.ins');
        if(ins.clientHeight>a.clientHeight+1)problems.push([id,'map-height',a.dataset.node,ins.clientHeight-a.clientHeight]);
        if(a.querySelector('.prose .lead'))problems.push([id,'map lead out of place']);
        if(a.querySelector('.card-note').offsetHeight)problems.push([id,'leaked note']);
      }
    }
  }
  return {stats,problems,timeouts};
 },width);
 if(width===390){
   for(const [w,h] of [[844,390],[390,844]]){
     await page.setViewportSize({width:w,height:h});
     await page.waitForFunction(()=>{
       const map=document.querySelector('.map-wrap'),board=map.querySelector('.page');
       return board.offsetWidth===(innerWidth<700?1728:1800)
         && Math.abs(board.getBoundingClientRect().width-map.clientWidth)<3;
     },null,{timeout:3000});
   }
 }
 return {...result,errors};
}));
console.log(JSON.stringify(reports));
if(reports.some(r=>r.errors.length||r.timeouts.length||r.problems.length||r.stats.pages!==159||r.stats.maps!==159||r.stats.visible!==1033||r.stats.answer!==139||r.stats.figures!==43||r.stats.details!==1033))process.exitCode=1;
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
