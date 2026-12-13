/* AI product recommendation panel. Seller-confirmed records and live SmartStore read-only data. */
(function(){
'use strict';
const root=document.getElementById('recommendationApp');if(!root)return;
const API=(location.hostname==='localhost'||location.hostname==='127.0.0.1')?'http://localhost:8001':'https://guamegi-ai-sales-agent-api.onrender.com';
const STORE='guamegi-recommended-products-v1';
const base=[
{id:'seller-10',name:'과메기 10미 야채세트',price:30000,stock:null,group:'과메기 야채세트',source:'seller_catalog'},
{id:'seller-20',name:'과메기 20미',price:44000,stock:null,group:'과메기',source:'seller_catalog'},
{id:'seller-box',name:'과메기 도시락',price:19000,stock:null,group:'과메기 도시락',source:'seller_catalog'}
];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v!=null&&Number.isFinite(Number(v))?Number(v).toLocaleString('ko-KR')+'원':'가격 확인 필요';
const group=name=>/도시락/.test(name)?'과메기 도시락':/야채|채소/.test(name)?'과메기 야채세트':/과메기/.test(name)?'과메기':/커피/.test(name)?'커피류':/견과/.test(name)?'견과류':'건어물·건조수산물';
let catalog=base.slice(),selected=null,generated=null,history=[];
try{const x=JSON.parse(localStorage.getItem(STORE)||'[]');if(Array.isArray(x))history=x.filter(y=>y&&y.generated&&y.product).slice(0,12)}catch(_){}
function info(message,error=false){$('recMessage').textContent=message;$('recMessage').style.borderLeftColor=error?'#e36d7b':'#19a681'}
function saveLocal(){try{localStorage.setItem(STORE,JSON.stringify(history.slice(0,12)))}catch(_){info('브라우저 저장 제한: 생성 결과를 복사해 보관하세요.',true)}}
function rank(p){
let score=45,reasons=['기존 상품에 대한 판매 문구 작성 가능'];
if(p.source==='smartstore_api'){score+=20;reasons.push('스마트스토어 API 상품 조회 확인')}
if(p.price!=null){score+=10;reasons.push('판매가 확인')}
if(p.stock!=null){if(p.stock>0){score+=15;reasons.push('API 재고 '+p.stock+'개')}else{score-=30;reasons.push('재고 부족 확인 필요')}}
if(/야채|도시락/.test(p.name)){score+=5;reasons.push('구성·섭취 장면 콘텐츠 소재')}
return {score:Math.max(0,Math.min(100,score)),reason:reasons.join(' · ')};
}
const css='<style>'+
'#recommendationApp .rc-layout{display:grid;grid-template-columns:minmax(240px,.85fr) minmax(330px,1.3fr);gap:12px}'+
'#recommendationApp .rc-card{background:#fff;border:1px solid #dee8f4;border-radius:11px;padding:15px;margin-bottom:12px}'+
'#recommendationApp .rc-card h2{font-size:15px;margin:0 0 9px;color:#203c65}'+
'#recommendationApp .rc-desc{font-size:12px;line-height:1.75;color:#677a96;margin:6px 0 10px}'+
'#recommendationApp .rc-options{display:grid;gap:9px;max-height:620px;overflow:auto}'+
'#recommendationApp .rc-option{background:#f7faff;border:1px solid #dbe7f5;border-radius:9px;padding:11px;text-align:left;cursor:pointer;width:100%;color:#243a5e}'+
'#recommendationApp .rc-option.sel{border-color:#2679ef;background:#edf5ff}'+
'#recommendationApp .rc-option small{display:block;color:#6a7c96;margin-top:5px;font-size:11px;line-height:1.6}'+
'#recommendationApp .rc-score{font-size:10px;color:#136b50;background:#dff4e9;border-radius:10px;padding:3px 6px;margin-left:6px}'+
'#recommendationApp label{display:flex;flex-direction:column;gap:5px;color:#62758e;font-size:12px;margin:10px 0}'+
'#recommendationApp input,#recommendationApp textarea{width:100%;padding:9px;border:1px solid #dce6f2;border-radius:8px;font-size:12px;color:#213653}'+
'#recommendationApp textarea{resize:vertical;line-height:1.6}'+
'#recommendationApp .rc-actions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}'+
'#recommendationApp .rc-note{border-left:3px solid #19a681;background:#f0f6fd;border-radius:7px;color:#506783;font-size:12px;padding:11px;line-height:1.65}'+
'#recommendationApp .rc-generated{background:#f9fbff;border:1px solid #e2e9f3;padding:12px;border-radius:9px;margin:9px 0}'+
'#recommendationApp .rc-generated p{font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7}'+
'#recommendationApp .rc-history{display:flex;flex-wrap:wrap;gap:8px}'+
'@media(max-width:900px){#recommendationApp .rc-layout{grid-template-columns:1fr}}'+
'</style>';
root.innerHTML=css+
'<div class="rc-card"><div class="card-head"><h2>AI 상품추천 · 상품내용·이미지 프롬프트 자동화</h2><span class="pill">생성 후 판매자 검토</span></div>'+
'<p class="rc-desc">스마트스토어 상품을 조회해 콘텐츠 제작 후보를 제안합니다. 추천 점수는 가격·재고·정보 확보 기준의 <b>규칙 점수</b>이며 실제 판매 가능성이나 전환율 예측이 아닙니다.</p>'+
'<div class="rc-actions"><button class="action" id="recRefresh">스마트스토어 상품 새로고침</button><button class="chip" id="recReset">판매자 기준 후보</button></div><div id="recMessage" role="status" class="rc-note">상품 후보를 준비하고 있습니다.</div></div>'+
'<div class="rc-layout"><div class="rc-card"><h2>① 추천 상품 선택</h2><div id="recOptions" class="rc-options"></div><p class="rc-desc">확인하지 못한 원가·검색량·경쟁사 판매량은 추천 근거로 사용하지 않습니다.</p></div>'+
'<div class="rc-card"><h2>② AI 상품 콘텐츠 생성</h2><div id="recSelection" class="rc-note">상품을 선택해 주세요.</div>'+
'<label>상품 설명<textarea id="recDescription" rows="3"></textarea></label>'+
'<label>검증된 상품 사실 (원산지·구성·중량·배송 조건)<textarea id="recFacts" rows="3" placeholder="확인된 정보만 입력하세요. 미확인 정보는 생략합니다."></textarea></label>'+
'<div class="two-col"><label>판매가 (원)<input id="recPrice" type="number" min="1"></label><label>재고 (선택)<input id="recStock" type="number" min="0"></label></div>'+
'<label>타깃 고객<input id="recCustomer" value="과메기 및 제철 수산물을 찾는 온라인 고객"></label>'+
'<div class="rc-actions"><button class="action" id="recGenerate">상품명·상세문구·이미지 프롬프트 4개 자동 생성</button><button class="chip" id="recTransfer" disabled>상품등록 탭으로 전달</button></div><div id="recOutput"></div></div></div>'+
'<div class="rc-card"><h2>③ AI 초안 검토함</h2><p class="rc-desc">AI 결과는 브라우저에 임시 저장합니다. 판매자 토큰을 입력하면 서버 PostgreSQL에 <b>검토대기</b>로 저장되며, 이 단계에서는 네이버·Instagram에 자동 게시하지 않습니다.</p>'+
'<label style="max-width:440px">판매자 승인 토큰 (브라우저 저장 안 함)<input type="password" autocomplete="off" id="recToken" placeholder="AGENT_ACTION_TOKEN"></label>'+
'<div class="rc-actions"><button class="action" id="recServerSave" disabled>생성된 초안을 서버에 저장</button><button class="chip" id="recServerLoad">서버 검토함 조회</button></div>'+
'<div class="rc-note" id="recStoreState">외부 게시와 상품 등록에는 별도 판매자 검수·승인 및 채널 필수정보가 필요합니다.</div><div id="recHistory" class="rc-history" style="margin-top:12px"></div></div>';
function renderOptions(){
const sorted=catalog.slice().sort((a,b)=>rank(b).score-rank(a).score);
$('recOptions').innerHTML=sorted.map(p=>'<button class="rc-option'+(selected?.id===p.id?' sel':'')+'" type="button" data-pid="'+esc(p.id)+'"><b>'+esc(p.name)+'</b><span class="rc-score">'+rank(p).score+'/100 준비지수</span>'+
'<small>'+money(p.price)+' · 재고 '+(p.stock==null?'미확인':p.stock+'개')+' · '+(p.source==='smartstore_api'?'네이버 API':'판매자 기준')+'</small><small>'+esc(rank(p).reason)+'</small></button>').join('');
$('recOptions').querySelectorAll('[data-pid]').forEach(b=>b.addEventListener('click',()=>choose(catalog.find(p=>p.id===b.dataset.pid))));
}
function choose(p){
if(!p)return;selected=p;generated=null;
$('recDescription').value=p.name+' 판매용 상품. 검증된 구성과 보관법은 별도로 확인해야 함.';
$('recFacts').value='';$('recPrice').value=p.price??'';$('recStock').value=p.stock??'';
$('recSelection').textContent=p.name+' · '+rank(p).reason;
$('recOutput').innerHTML='';$('recTransfer').disabled=true;$('recServerSave').disabled=true;
renderOptions();
}
async function copy(text){try{await navigator.clipboard.writeText(String(text||''));info('클립보드에 복사했습니다.')}catch(_){info('브라우저 클립보드 권한을 확인해 주세요.',true)}}
function showOutput(){
if(!generated)return;
const d=generated;
const prompts=Array.isArray(d.image_prompts)?d.image_prompts:[];
$('recOutput').innerHTML='<div class="rc-generated"><b>AI 상품명</b><p>'+esc(d.product_name)+'</p><b>짧은 판매 문구</b><p>'+esc(d.short_description||'')+'</p><b>검색 키워드</b><p>'+esc((d.seo_keywords||[]).join(', '))+'</p>'+
'<button class="chip" id="recCopyHtml">상세페이지 HTML 복사</button></div>'+
'<div class="rc-generated"><b>상세페이지 소개</b><p>'+esc(String(d.detail_html||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' '))+'</p></div>'+
prompts.map((p,i)=>'<div class="rc-generated"><b>'+esc(p.type||'이미지 '+(i+1))+'</b><p>'+esc(p.prompt||'')+'</p><p class="rc-desc">'+(p.reference_photo_needed?'실제 상품 사진을 참조 이미지로 함께 첨부하세요.':'글자·로고는 이미지 생성 후 별도로 조판하세요.')+'</p><button class="chip" data-recprompt="'+i+'">프롬프트 복사</button></div>').join('')+
'<div class="rc-generated"><b>판매자 검증 사항</b><p>'+esc((d.seller_verification_checklist||[]).join(' · '))+'</p></div>';
$('recCopyHtml').addEventListener('click',()=>copy(d.detail_html));
$('recOutput').querySelectorAll('[data-recprompt]').forEach(b=>b.addEventListener('click',()=>copy(prompts[Number(b.dataset.recprompt)].prompt)));
$('recTransfer').disabled=false;$('recServerSave').disabled=false;
}
function renderHistory(){
$('recHistory').innerHTML=history.length?history.map((x,i)=>'<button class="chip" data-restore="'+i+'">'+esc(x.generated.product_name||x.product.name)+' · '+esc((x.saved_at||'').slice(0,10))+'</button>').join(''):'<span class="rc-desc">생성된 초안이 아직 없습니다.</span>';
$('recHistory').querySelectorAll('[data-restore]').forEach(b=>b.addEventListener('click',()=>{
const x=history[Number(b.dataset.restore)];selected=x.product;generated=x.generated;
if(!catalog.find(p=>p.id===selected.id))catalog.unshift(selected);
$('recDescription').value=x.description;$('recFacts').value=x.facts||'';
$('recPrice').value=x.price??'';$('recStock').value=x.stock??'';
$('recSelection').textContent='저장된 상품 추천: '+selected.name;
renderOptions();showOutput();
}));
}
async function refresh(){
const b=$('recRefresh');b.disabled=true;info('네이버 상품목록을 읽기 전용으로 조회하고 있습니다.');
try{
const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),35000);
let r;try{r=await fetch(API+'/data/products?size=10',{cache:'no-store',signal:ctl.signal})}finally{clearTimeout(timer)}
const d=await r.json().catch(()=>({}));
if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'HTTP '+r.status);
if(!d.configured)throw Error('네이버 커머스 인증 정보 미설정');
const items=(d.items||[]).map((p,i)=>{
const price=p.effectivePrice??p.effective_price??p.discountedPrice??p.discounted_price??p.salePrice??p.sale_price;
const stock=p.stockQuantity??p.stock_quantity;
return {id:String(p.channelProductNo||p.originProductNo||'api-'+i),name:String(p.name||'').trim(),price:price!=null&&Number(price)>0?Number(price):null,
stock:stock!=null&&Number.isFinite(Number(stock))?Number(stock):null,group:group(p.name||''),source:'smartstore_api'};
}).filter(p=>p.name);
if(!items.length)throw Error('조회된 과메기 상품이 없습니다');
catalog=items;choose(items[0]);info('스마트스토어 상품 '+items.length+'건을 조회했습니다. 실제 상품 사실은 별도 검수하세요.');
}catch(e){info('상품조회 실패: '+e.message+'. 판매자 기준 후보로 계속 생성할 수 있습니다.',true)}
finally{b.disabled=false}
}
async function generate(){
if(!selected){info('먼저 추천 상품을 선택하세요.',true);return}
const description=$('recDescription').value.trim();
if(description.length<5){info('상품 설명을 5자 이상 입력하세요.',true);return}
const b=$('recGenerate');b.disabled=true;info('AI가 상품명·설명·이미지 프롬프트를 생성 중입니다.');
try{
const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),90000);
let r;try{r=await fetch(API+'/agent/publishing/product-copy',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl.signal,body:JSON.stringify({
product_group:selected.group,product_description:description,verified_facts:$('recFacts').value.trim(),
sale_price:$('recPrice').value.trim()?Number($('recPrice').value):null,
stock_quantity:$('recStock').value.trim()?Number($('recStock').value):null,
target_customer:$('recCustomer').value.trim()||'온라인 고객'
})})}finally{clearTimeout(timer)}
const d=await r.json().catch(()=>({}));
if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'AI 상품 생성 HTTP '+r.status);
if(!d.product_name||!Array.isArray(d.image_prompts)||d.image_prompts.length<3)throw Error('생성 결과 필수값이 누락되었습니다');
generated=d;history.unshift({product:selected,generated:d,description,facts:$('recFacts').value.trim(),price:$('recPrice').value||null,stock:$('recStock').value||null,saved_at:new Date().toISOString()});
history=history.slice(0,12);try{localStorage.setItem(STORE,JSON.stringify(history))}catch(_){}
showOutput();renderHistory();info('상품 콘텐츠 및 이미지 프롬프트 '+d.image_prompts.length+'개 생성 완료 · 판매자 확인 후 사용하세요.');
}catch(e){info('AI 생성 오류: '+e.message,true)}
finally{b.disabled=false}
}
function transfer(){
if(!selected||!generated)return;
window.dispatchEvent(new CustomEvent('productRecommendationReady',{detail:{
product:selected,generated,description:$('recDescription').value.trim(),facts:$('recFacts').value.trim(),
price:$('recPrice').value.trim(),stock:$('recStock').value.trim(),customer:$('recCustomer').value.trim()
}}));
if(typeof window.go==='function')window.go('publishing');
info('기존 상품등록 탭으로 내용을 전달했습니다. 판매자 승인 및 네이버 필수정보 확인이 남았습니다.');
}
async function saveServer(){
const token=$('recToken').value.trim();
if(!token){info('검토함 서버 저장은 판매자 토큰이 필요합니다.',true);return}
if(!generated||!selected)return;
const b=$('recServerSave');b.disabled=true;
try{
const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);
let r;try{r=await fetch(API+'/agent/recommendations/drafts',{method:'POST',signal:ctl.signal,
headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
body:JSON.stringify({product_id:selected.id,product_name:selected.name,description:$('recDescription').value.trim(),
sale_price:$('recPrice').value.trim()?Number($('recPrice').value):null,source:selected.source,
selection_reason:rank(selected).reason,verified_facts:$('recFacts').value.trim(),generated_copy:generated})
})}finally{clearTimeout(timer)}
const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'HTTP '+r.status);
$('recStoreState').textContent='서버에 상품추천 검토 초안 #'+d.id+' 저장 · 네이버 상품등록 미실행';
info('판매자 검토 초안 저장 완료 (실제 상품 등록은 별도 승인 필요).');
}catch(e){info('서버 저장 실패: '+e.message,true)}
finally{b.disabled=false}
}
async function loadServer(){
const token=$('recToken').value.trim();if(!token){info('판매자 토큰이 필요합니다.',true);return}
const b=$('recServerLoad');b.disabled=true;
try{
const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);
let r;try{r=await fetch(API+'/agent/recommendations/drafts?limit=12',{headers:{Authorization:'Bearer '+token},signal:ctl.signal})}finally{clearTimeout(timer)}
const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'HTTP '+r.status);
for(const item of (d.items||[]).reverse()){
if(!item.generated_copy?.product_name)continue;
const product={id:item.product_id,name:item.product_name,price:item.sale_price,stock:null,group:group(item.product_name),source:item.source};
if(!history.find(x=>x.saved_at===item.created_at&&x.product.id===product.id))
history.unshift({product,generated:item.generated_copy,description:item.description,facts:item.verified_facts,price:item.sale_price,stock:null,saved_at:item.created_at});
}
history=history.slice(0,12);try{localStorage.setItem(STORE,JSON.stringify(history))}catch(_){}
renderHistory();$('recStoreState').textContent='서버 보관된 검토 초안 '+d.count+'건';info('서버 추천 초안 '+d.count+'건 조회 완료');
}catch(e){info('검토함 조회 실패: '+e.message,true)}
finally{b.disabled=false}
}
$('recRefresh').addEventListener('click',refresh);
$('recReset').addEventListener('click',()=>{catalog=base.slice();choose(catalog[0]);info('판매자 기준 상품으로 전환했습니다.')});
$('recGenerate').addEventListener('click',generate);
$('recTransfer').addEventListener('click',transfer);
$('recServerSave').addEventListener('click',saveServer);
$('recServerLoad').addEventListener('click',loadServer);
choose(catalog[0]);renderHistory();refresh();
})();