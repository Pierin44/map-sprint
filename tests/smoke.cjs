// Run with: node tests/smoke.cjs
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const root=path.join(__dirname,"..");
const source=name=>fs.readFileSync(path.join(root,name),"utf8");
const map=vm.runInNewContext(source("map.js")+";WorldMap",{});
assert.equal(map.norm("Åland Islands"),"alandislands");
const fixture={
  transform:{scale:[1,1],translate:[0,0]},
  arcs:[[[0,0],[2,0],[0,2],[-2,0],[0,-2]]],
  objects:{countries:{geometries:[{type:"Polygon",id:"756",properties:{name:"Switzerland"},arcs:[[0]]}]}}
};
const decoded=map.decode(fixture);
assert.equal(decoded[0].name,"Switzerland");
assert.equal(decoded[0].polys[0][0].length,5);
assert.equal(decoded[0].territory,false);
assert(decoded.some(p=>p.aliases.some(a=>map.norm(a)==="aland")));

class Element {
  constructor(){this.hidden=false;this.value="";this.textContent="";this.style={};this.children=[];this.checked=true;this.button={disabled:false};}
  setAttribute(){}
  replaceChildren(){this.children=[];}
  append(x){this.children.push(x);}
  querySelector(){return this.button;}
  focus(){}
  select(){}
}
const elements=new Map();
const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
get("rounds").value="10";get("seconds").value="20";get("nickname").value="Test";
let now=0,intervals=[],timeouts=[];
const fakeMap={norm:map.norm,load:async()=>[{id:"ch",name:"Switzerland",aliases:["Switzerland"],point:[8,47],territory:false}],globe:()=>({setPlaces(){},setTarget(){},reset(){}})};
const sandbox={
  document:{getElementById:get,createElement:()=>new Element()},
  WorldMap:fakeMap,performance:{now:()=>now},
  setInterval:f=>{intervals.push(f);return intervals.length;},
  clearInterval(){},setTimeout:f=>{timeouts.push(f);return timeouts.length;},clearTimeout(){},
  console,Math,Map
};
vm.runInNewContext(source("game.js"),sandbox);
(async()=>{
  await Promise.resolve();await Promise.resolve();
  assert.equal(get("solo").disabled,false);
  get("solo").onclick();
  assert.equal(get("game").hidden,false);
  get("answer").value="wrong";get("answerForm").onsubmit({preventDefault(){}});
  assert.equal(get("feedback").textContent,"Try again.");
  now=5000;get("answer").value="Switzerland";get("answerForm").onsubmit({preventDefault(){}});
  assert.equal(get("score").textContent,"800");
  assert.equal(get("streak").textContent,1);
  assert.match(get("feedback").textContent,/Switzerland/);
  timeouts.at(-1)();
  assert.equal(get("round").textContent,"2 / 10");
  now=26000;intervals.at(-1)();
  assert.equal(get("streak").textContent,0);
  console.log("Map decoding, solo scoring, progression and timeout checks passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
