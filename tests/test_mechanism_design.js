// Run with node --test tests/test_mechanism_design.js; no browser dependency.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function mount(){
 const els=new Map(), handlers={};
 function el(id){if(!els.has(id))els.set(id,{id,_value:'',get value(){return this._value},set value(v){this._value=String(v)},validity:{valid:true},disabled:false,innerHTML:'',textContent:'',setAttribute(){},add(){},addEventListener(event,fn){this[event]=fn},replaceChildren(){},dataset:{}});return els.get(id)}
 const root=el('mechanismDesign');
 Object.defineProperty(root,'innerHTML',{set(v){this.markup=v;for(const x of v.matchAll(/<input id="([^"]+)"[^>]*value="([^"]*)"/g))el(x[1]).value=x[2];for(const x of v.matchAll(/id="([^"]+)"/g))el(x[1]);},get(){return this.markup}});
 const w={addEventListener:(event,fn)=>handlers[event]=fn,go:id=>w.page=id};
 vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'..','mechanism-design.js'),'utf8'),{window:w,document:{getElementById:el,querySelector(){return {scrollTop:0}}},Option:class{},location:{hash:''},confirm:()=>true,Number,Math,Object,Array,String,console});
 return {w,el,root,api:w.MechanismDesign};
}
const vals={PL:19000,PH:30000,LL:23000,LH:28000,HL:24000,HH:37000,Share:50,CL:10000,CH:18000,DL:3000,DH:3000,FL:6,FH:6,Min:1000};
test('IR/IC, margins, expected contribution',()=>{
 const {api}=mount(),r=api.evaluate(vals);
 assert.equal(r.gaps.irL,4000);assert.equal(r.gaps.irH,7000);assert.equal(r.gaps.icL,6000);assert.equal(r.gaps.icH,2000);
 assert.equal(r.mL,4860);assert.equal(r.mH,7200);assert.equal(r.profit,6030);assert.equal(r.feasible,true);
});
test('IC violation, tie, insufficient costs and infeasible margin are not feasible',()=>{
 const {api}=mount();
 assert.equal(api.evaluate({...vals,PH:34000}).gaps.icH,-2000);
 assert.equal(api.evaluate({...vals,PH:32000}).strict,false);
 assert.equal(api.evaluate({...vals,CL:null}).profit,null);
 assert.equal(api.evaluate({...vals,Min:20000}).feasible,false);
 assert.equal(api.findBest({...vals,Min:100000}).best,null);
});
test('optimizer respects constraints and beats default price on this grid',()=>{
 const {api}=mount(),r=api.findBest(vals);
 assert.ok(r.best&&r.count>0);assert.ok(r.best.feasible);
 assert.ok(r.best.profit>=api.evaluate(vals).profit);
 assert.equal(r.best.pL%500,0);assert.equal(r.best.pH%500,0);
 assert.equal(r.best.pL,22500);assert.equal(r.best.pH,35000);
});
test('module mount, missing costs, controls and linked context',()=>{
 const {w,el,root,api}=mount();
 assert.match(root.markup,/munder/);assert.match(root.markup,/underbrace/);
 assert.equal(el('mdOptimize').disabled,true);
 el('mdExample').onclick();assert.equal(el('mdOptimize').disabled,false);
 el('mdOptimize').onclick();assert.match(el('mdResult').textContent,/최대:/);
 el('mdApply').onclick();assert.equal(el('mdPL').value,'22500');
 api.openContext('Customer Lab',['1인 가구','소량','10미','남음','도시락','판매','비교'],{status:'보류',reason:'양 부담'},0,[200,1,2,19000]);
 assert.match(el('mdContext').textContent,/Customer Lab.*1인 가구/);assert.match(el('mdContext').textContent,/방문 200명/);assert.equal(w.page,'mechanismDesign');
 el('mdClearCosts').onclick();assert.equal(el('mdOptimize').disabled,true);
});
test('quick slider shows IR/IC, switches customer type, handles ties, and syncs the advanced price',()=>{
 const {el}=mount();
 assert.equal(el('mdQuickChoice').textContent,'과메기 10미 야채세트 구매');
 assert.equal(el('mdQuickIRStatus').textContent,'충족');
 assert.equal(el('mdQuickICStatus').textContent,'충족');
 el('mdQuickSlider').value='34000';el('mdQuickSlider').input();
 assert.equal(el('mdPH').value,'34000');
 assert.equal(el('mdQuickICStatus').textContent,'위반');
 assert.equal(el('mdQuickChoice').textContent,'과메기 도시락 구매');
 el('mdQuickSlider').value='32000';el('mdQuickSlider').input();
 assert.equal(el('mdQuickICStatus').textContent,'무차별');
 assert.match(el('mdQuickChoice').textContent,/무차별/);
 el('mdFocusL').onclick();
 assert.equal(el('mdQuickChoice').textContent,'과메기 도시락 구매');
 el('mdPH').value='30000';el('mdPH').input();
 assert.equal(el('mdQuickSlider').value,'30000');
 el('mdFocusH').onclick();
 assert.equal(el('mdQuickChoice').textContent,'과메기 10미 야채세트 구매');
});
