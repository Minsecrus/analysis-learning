// Run in Node without a server. The bundled KaTeX version is also used in the reader.
const fs=require('fs'),path=require('path'),katex=require('../vendor/katex.js');
const read=name=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'../content',name+'.json'),'utf8').replace(/^\uFEFF/,''));
const groups=[...Array(18)].map((_,i)=>String(i+1)).concat('A');
let count=0,bad=0,total=0,notes=new Map();
function check(text,key){
 if(!text||text.split('$').length%2===0||/[\x00-\x09\x0b-\x1f]/.test(text))throw Error(key);
 for(const m of text.matchAll(/\$([^$]+)\$/g)){
   try{katex.renderToString(m[1],{throwOnError:true,strict:'error',trust:false});count++}
   catch(e){console.error(key,m[1],e.message);bad++}
 }
}
for(const group of groups.concat('B')){
 if(group!=='B'){
  for(const [key,row] of Object.entries(read(group))){
    for(const [k,v] of Object.entries(row))check(v,key+' '+k);
  }
 }
 for(const [key,page] of Object.entries(read('notes/'+group))){
  for(const [k,v] of Object.entries(page)){
    total++;check(v,key+' '+k);
    if(notes.has(v))throw Error('Repeated note '+key+' '+k+' '+notes.get(v));
    notes.set(v,key+'/'+k);
  }
 }
}
for(const [key,rows] of Object.entries(read('maps'))){
 for(const [node,,title,step] of rows.flat()){
   check(title,key+' '+node);check(step,key+' '+node);
 }
}
console.log({count,bad,total,unique:notes.size});
if(bad||total!==1033)process.exitCode=1;
