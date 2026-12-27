window.bindGeometry = (()=>{
"use strict";
const cm=72.27/2.54;
function bind(section,options,paint){
  const pic=document.querySelector('main [data-sec="'+section+'"] [data-seg="handle"]')?.closest('.fig');
  if(!pic)return;
  const seg=Object.fromEntries([...pic.querySelectorAll('[data-seg]')].map(g=>[g.dataset.seg,g]));
  const knob=seg.handle,parent=knob.parentElement;
  const {vertical,low,high,start,unit,read}=options;
  let value=start,capture=null;
  const path=(s,d)=>seg[s].querySelector('path').setAttribute('d',d);
  function move(x,y){
    const shift='translate('+x+','+y+')';
    knob.setAttribute('transform',shift);
    seg['corner-label'].setAttribute('transform',shift);
  }
  function change(v){
    value=Math.max(low,Math.min(high,v));
    if(Math.abs(1-value)<1e-9)value=1;
    paint(value,path,move);
    pic.setAttribute('aria-valuenow',Number(value.toFixed(5)));
    pic.setAttribute('aria-valuetext',read(value));
  }
  const local=e=>{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(parent.getScreenCTM().inverse());
    return (vertical?p.y:p.x)/unit;
  };
  // A small exact-equality region with a continuous exit on both sides.
  const align=v=>{
    const dist=Math.abs(v-1);
    if(dist>=.14)return v;
    const w=vertical ? .027 : .043;
    return 1+Math.sign(v-1)*.14*Math.max(0,dist-w)/(.14-w);
  };
  const unalign=v=>{
    const d=Math.abs(v-1),w=vertical ? .027 : .043;
    return d===0||d>=.14?v:1+Math.sign(v-1)*(w+d*(.14-w)/.14);
  };
  pic.classList.add('diagram-live');
  pic.setAttribute('role','slider');pic.tabIndex=0;
  pic.setAttribute('aria-orientation',vertical?'vertical':'horizontal');
  pic.setAttribute('aria-valuemin',low);pic.setAttribute('aria-valuemax',high);
  knob.addEventListener('touchstart',e=>{
    if(e.touches.length===1&&e.cancelable)e.preventDefault();
  },{passive:false});
  knob.addEventListener('pointerdown',e=>{
    if(capture||!e.isPrimary||e.button!==0)return;
    e.preventDefault();e.stopPropagation();
    capture={id:e.pointerId,offset:unalign(value)-local(e)};
    knob.setPointerCapture(e.pointerId);
    pic.focus({preventScroll:true});
    knob.classList.add('held');
  });
  knob.addEventListener('pointermove',e=>{
    if(capture?.id!==e.pointerId)return;
    e.preventDefault();change(align(local(e)+capture.offset));
  });
  function finish(e){
    if(capture?.id!==e.pointerId)return;
    capture=null;knob.classList.remove('held');
    if(knob.hasPointerCapture(e.pointerId))knob.releasePointerCapture(e.pointerId);
  }
  for(const action of ['pointerup','pointercancel','lostpointercapture'])knob.addEventListener(action,finish);
  pic.addEventListener('click',e=>e.stopPropagation());
  pic.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    let next=value;
    const step=e.shiftKey ? .005 : .04;
    if(e.key==='Home')next=low;
    else if(e.key==='End')next=high;
    else if(e.key==='Enter'||e.key===' '||e.key==='0')next=1;
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const direction=(e.key==='ArrowUp'||e.key===(vertical?'ArrowRight':'ArrowLeft'))?1:-1;
      next=value+step*direction;
      if((next-1)*(value-1)<0)next=1;
    }else return;
    e.preventDefault();e.stopPropagation();change(next);
  });
  change(start);
}
const X=3.6*cm,Y=2*cm;
bind('7.3',{vertical:true,low:.29,high:1.92,start:1.5625,unit:Y,
  read:t=>t===1?'b 等于 φ(a)，两块面积恰巧拼成矩形':t>1?'b 大于 φ(a)，多余的面积在右侧':'b 小于 φ(a)，多余的面积在上方'},
  (t,path,move)=>{
    const r=Math.sqrt(t),u=X*r,v=Y*t;
    path('inverse','M0 0V'+v+'H'+u+'Q'+u/2+' 0 0 0Z');
    path('excess',t===1?'M0 0Z':'M'+X+' '+Y+'V'+v+'H'+u+'Q'+(u+X)/2+' '+Y*r+' '+X+' '+Y+'Z');
    path('rect','M0 '+v+'H'+X+'V0');
    path('span','M'+X+' '+v+'H'+u);
    move(0,v-1.5625*Y);
  });
const W=3.5*cm,H=.51*cm,eta=.36;
function strip(a,b){
  if(a===b)return 'M0 0Z';
  let d='M'+W*a+' 0';
  // On the hyperbola each chord spans the same ratio of abscissae.
  const log=Math.log(b/a);
  for(let i=0;i<=80;i++){
    const x=a*Math.exp(log*i/80);
    d+='L'+(W*x).toFixed(4)+' '+(H/x).toFixed(4);
  }
  return d+'V0Z';
}
bind('16.3',{vertical:false,low:.5,high:2.04,start:1,unit:-W*eta,
  read:t=>t===1?'两侧等长，积分之和为零':'λ 约为 '+Number(t.toFixed(3))+'，积分之和约为 '+Number(Math.log(t).toFixed(3))},
  (t,path,move)=>{
    const a=eta*t;
    path('left-fill',strip(-1,-a));
    path('remainder',t>1?strip(eta,a):strip(-eta,-a));
    path('edge','M'+(-W*a)+' 0V'+(-H/a));
    move(W*(eta-a),0);
  });
})
