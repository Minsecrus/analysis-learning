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
 const result=await page.evaluate(async width=>{
  const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const problems=[],stats={width,pages:0,cards:0,visible:0,figures:0,details:0,answer:0,maps:0},timeouts=[];
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  async function loaded(id,mode){
    location.hash='#/'+id+(mode?'/map':'');
    for(let i=0;i<250;i++){
      if(q(mode?'.is-map':'.is-reading')&&q('.page')?.dataset.sec===id&&q('.card-note'))return true;
      await wait(8);
    }
    timeouts.push([id,mode]);return false;
  }
  for(const {id} of CATALOG){
    if(!await loaded(id,false))continue;
    stats.pages++;
    await document.fonts.ready;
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
      if(width===390 && !document.documentElement.classList.contains('upright'))problems.push([id,'portrait']);
      await document.fonts.ready;await wait(5);
      stats.maps++;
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
 return {...result,errors};
}));
console.log(JSON.stringify(reports));
if(reports.some(r=>r.errors.length||r.timeouts.length||r.problems.length||r.stats.pages!==159||r.stats.maps!==159||r.stats.visible!==1033||r.stats.answer!==139||r.stats.figures!==43||r.stats.details!==1033))process.exitCode=1;
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
