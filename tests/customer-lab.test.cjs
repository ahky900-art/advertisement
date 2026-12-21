const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
class E {
 constructor(tag='div'){this.tag=tag;this.children=[];this.attrs={};this.style={};this.dataset={};this.value='';this.textContent='';this.disabled=false;}
 append(...a){this.children.push(...a);}
 after(e){if(this===board)sections.customerLab=e;else if(this===nav)sections.navLab=e;}
 replaceChildren(...a){this.children=a;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 set innerHTML(s){this.html=s;for(const [,id] of s.matchAll(/id="([^"]+)"/g))els[id]??=new E();}
 get innerHTML(){return this.html;}
 focus(){}
 dispatchEvent(){}
 click(){this.onclick?.();}
 querySelector(sel){const m=sel.match(/data-node="([^"]+)"/);return m&&this.children.find(e=>e.attrs?.['data-node']===m[1]);}
}
const els={},sections={},board=els.boardroom=new E(),nav=new E(),main=new E(),topic=els.brTopic=new E(),run=els.brRun=new E();let active='';
const document={head:new E(),createElement:t=>new E(t),createElementNS:(n,t)=>new E(t),createTextNode:s=>s,getElementById:id=>els[id],querySelector:s=>s==='main'?main:nav,readyState:'complete'};
const snapshot={salesUnits:8,updatedAt:'2026-12-20 실적 마감',grossPayments:8,refunds:2,ads:{period:'p',impressions:101132,clicks:93,conversions:0}};
vm.runInNewContext(fs.readFileSync('customer-lab.js','utf8'),{document,window:{GR1FinalReport:snapshot},location:{hash:''},go:p=>{active=p;},Option:function(text,value){this.text=text;this.value=value;},Event:class{}});
assert.equal(els.clNH.textContent,'12 / 12');
assert.equal(els.clSales.textContent,'8개');
assert.equal(sections.navLab.dataset.page,'customerLab');
sections.navLab.click();assert.equal(active,'customerLab');
const graph=els.clSvg;
function listNodes(){return graph.children.filter(x=>x.tag==='g').map(x=>x.attrs['data-node']);}
assert.equal(listNodes().length,32);
graph.querySelector('[data-node="p_solo"]').onclick();assert.equal(els.clNH.textContent,'2 / 12');assert(!listNodes().includes('p_food'));
els.clRouteSelect.value='h05';els.clRouteSelect.onchange({target:els.clRouteSelect});
for(const [key,v] of Object.entries({Ai:100,Ac:10,Ao:1,Bi:100,Bc:20,Bo:4}))els['cl'+key].value=String(v);
els.clCalc.click();assert.match(els.clResult.textContent,/CTR \+10\.00%p · CVR \+10\.00%p/);
els.clBoard.click();assert.equal(active,'boardroom');assert(topic.value.includes('미검증 가설'));assert(topic.value.includes('입력 실측'));
els.clReset.click();assert.equal(els.clNH.textContent,'12 / 12');
els.clPersona.value='p_solo';els.clProduct.value='coffee';els.clPersona.onchange();assert.equal(els.clNH.textContent,'0 / 12');assert.equal(els.clBoard.disabled,true);assert.equal(listNodes().length,0);
els.clReset.click();els.clProfit.click();assert.equal(active,'profitSim');
console.log('PASS: 32 nodes / 12 paths, snapshot, filter, empty state, CTR/CVR, Boardroom handoff, profit link');
