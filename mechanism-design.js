/* Mechanism Design: two fixed product menus, explicit evidence and scenario inputs. */
(function(){
'use strict';
const $=id=>document.getElementById(id), root=$('mechanismDesign');
if(!root)return;
root.setAttribute('data-lang-skip','');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Math.round(n).toLocaleString('ko-KR')+'원';
const catalog=[{name:'과메기 도시락',group:'과메기 도시락',price:19000,customer:'가격·소량 부담 고객'}, {name:'과메기 10미 야채세트',group:'과메기 야채세트',price:30000,customer:'편의성·구성 중시 고객'}, {name:'과메기 20미 야채세트',group:'과메기 야채세트',price:44000,customer:'가족·대용량 고객'}];
const m=(tag,s)=>'<'+tag+'>'+s+'</'+tag+'>', mi=s=>m('mi',s), mo=s=>m('mo',s), mn=s=>m('mn',s), mt=s=>m('mtext',esc(s)), row=s=>m('mrow',s);
const ub=(s,label)=>'<munder>'+row('<munder accentunder="true">'+row(s)+'<mo stretchy="true">&#x23DF;</mo></munder>')+mt(label)+'</munder>';
const sub=(a,b)=>m('msub',mi(a)+mi(b));
const val=(t,p)=>sub('V',t)+mo('(')+sub('q',p)+mo(')');
const util=(t,p)=>val(t,p)+mo('−')+sub('p',p);
const math=body=>'<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">'+body+'</math>';
const tex=String.raw;
function formula(id,title,body,latex,meaning){return '<article class="md-formula"><h3>'+title+'</h3><div class="md-equation">'+(Array.isArray(body)?body.map(math).join(''):math(body))+'</div><p>'+meaning+'</p><div id="'+id+'" class="md-substitution"></div><details><summary>LaTeX 원문</summary><code>'+esc(latex)+'</code></details></article>'}
const ir=formula('mdIR','IR · 구매할 이유가 있는가?',ub(val('t','t'),'고객의 체감 가치')+mo('−')+ub(sub('p','t'),'판매가격')+mo('≥')+ub(mn('0'),'구매하지 않을 때 효용'),tex`\underbrace{V_t(q_t)}_{\text{고객의 체감 가치}}-\underbrace{p_t}_{\text{판매가격}}\geq\underbrace{0}_{\text{구매하지 않을 때 효용}}`,'체감 가치에서 판매가격을 뺀 효용이 0 이상이어야 합니다. 0이면 구매/미구매가 무차별입니다.');
const ic=formula('mdIC','IC · 의도한 상품을 선택하는가?',[ub(util('H','H'),'상위 상품 구매 효용')+mo('≥')+ub(util('H','L'),'기본 상품 구매 효용'),ub(util('L','L'),'기본 상품 구매 효용')+mo('≥')+ub(util('L','H'),'상위 상품 구매 효용')],tex`\underbrace{V_H(q_H)-p_H}_{\text{상위 상품 효용}}\geq\underbrace{V_H(q_L)-p_L}_{\text{기본 상품 효용}},\quad\underbrace{V_L(q_L)-p_L}_{\text{기본 상품 효용}}\geq\underbrace{V_L(q_H)-p_H}_{\text{상위 상품 효용}}`,'H 고객은 상위 상품, L 고객은 기본 상품을 선택해야 합니다. 이익 최적화는 무차별 상태에서의 선택을 보장하지 않으므로 양쪽 조건을 엄격하게(차이 ≥ 1원) 적용합니다.');
const margin=formula('mdMargin','수익성 · 판매 후 이익이 남는가?',ub(sub('p','i'),'판매가격')+mo('−')+ub(sub('C','i'),'상품·포장 원가')+mo('−')+ub(sub('F','i'),'판매 수수료')+mo('−')+ub(sub('D','i'),'배송·기타 변동비')+mo('≥')+ub(sub('π','min'),'최소 공헌이익'),tex`\underbrace{p_i}_{\text{판매가격}}-\underbrace{C_i}_{\text{상품·포장 원가}}-\underbrace{F_i}_{\text{판매 수수료}}-\underbrace{D_i}_{\text{배송·기타 변동비}}\geq\underbrace{\pi_{\min}}_{\text{최소 공헌이익}}`,'수수료는 판매가격 × 입력 수수료율입니다. 고정비·세금 등은 별도이며, 공헌이익은 순이익이 아닙니다.');
const objective=formula('mdObjective','목적함수 · 이익 최대화',m('munder',mi('max')+row(sub('p','L')+mo(',')+sub('p','H')))+ub(sub('α','L'),'L 고객 비중')+mo('×')+ub(sub('m','L'),'기본 상품 공헌이익')+mo('+')+ub(sub('α','H'),'H 고객 비중')+mo('×')+ub(sub('m','H'),'상위 상품 공헌이익'),tex`\max_{p_L,p_H}\underbrace{\alpha_L}_{\text{L 고객 비중}}\underbrace{m_L}_{\text{기본 상품 공헌이익}}+\underbrace{\alpha_H}_{\text{H 고객 비중}}\underbrace{m_H}_{\text{상위 상품 공헌이익}}`,'두 유형 모두 자신의 상품을 구매한다는 엄격한 IR·IC 제약 하에서 잠재고객 1명당 기대 공헌이익을 최대화합니다. 상품 구성은 선택한 두 후보로 고정하고 500원 단위 가격 조합을 탐색합니다.');
const field=(id,label,value='',max=1000000,step=1)=>'<label>'+label+'<input id="'+id+'" type="number" min="0" max="'+max+'" step="'+step+'" value="'+value+'"></label>';
root.innerHTML=`
<style>
#mechanismDesign{color:#18364a;line-height:1.55}#mechanismDesign h1{font-size:27px;margin:0 0 5px}#mechanismDesign h2{font-size:17px;margin:0 0 8px}#mechanismDesign h3{font-size:15px;margin:0 0 6px}#mechanismDesign p{margin:6px 0}#mechanismDesign .md-hero{background:linear-gradient(115deg,#18364a,#086d69);color:#fff;padding:22px;border-radius:13px}#mechanismDesign .md-card,#mechanismDesign .md-formula{background:#fff;border:1px solid #d8e4ea;border-radius:12px;padding:15px;margin-top:12px;min-width:0}#mechanismDesign .md-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(185px,100%),1fr));gap:10px}#mechanismDesign .md-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#mechanismDesign label{display:block;font-size:12px;font-weight:650}#mechanismDesign input,#mechanismDesign select{display:block;width:100%;max-width:100%;min-width:0;padding:8px;margin:4px 0 8px;border:1px solid #bdcfd8;border-radius:7px;color:#18364a;background:white;font:inherit}#mechanismDesign button{padding:8px 12px;border:1px solid #086d69;background:#086d69;color:white;border-radius:7px;cursor:pointer;font-weight:650}#mechanismDesign button.md-light{background:white;color:#086d69}#mechanismDesign button:disabled{opacity:.5;cursor:not-allowed}#mechanismDesign .md-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#mechanismDesign .md-muted{color:#536879;font-size:12px}#mechanismDesign .md-note{background:#f0f7f7;border-left:3px solid #086d69;padding:10px;margin:8px 0;overflow-wrap:anywhere}#mechanismDesign .md-equation{overflow:auto;padding:8px 4px 12px;font-size:17px}#mechanismDesign math{font-size:1em;min-width:max-content}#mechanismDesign math mtext{font-size:.8em}#mechanismDesign .md-substitution{background:#f5f8fb;padding:10px;border-radius:7px;font-variant-numeric:tabular-nums;margin:8px 0;line-height:1.8}#mechanismDesign code{display:block;white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px}#mechanismDesign .md-pass{color:#08744e;font-weight:700}#mechanismDesign .md-fail{color:#aa3e2d;font-weight:700}#mechanismDesign .md-warn{color:#9a6a13;font-weight:700}#mechanismDesign .md-overflow{overflow-x:auto}#mechanismDesign table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#mechanismDesign th,#mechanismDesign td{padding:8px;border-bottom:1px solid #e1e8ed;text-align:left;white-space:nowrap}#mechanismDesign .md-result{font-size:22px;font-weight:750;color:#086d69}#mechanismDesign input:focus-visible,#mechanismDesign button:focus-visible,#mechanismDesign select:focus-visible{outline:3px solid #b6d9fd;outline-offset:2px}@media(max-width:800px){#mechanismDesign .md-two{grid-template-columns:1fr}#mechanismDesign .md-equation{font-size:15px}}

/* Primary interaction follows the earlier price-slider prototype; detailed model is progressive disclosure. */
#mechanismDesign{color:#182c3d}
#mechanismDesign .md-hero{background:none;color:#182c3d;padding:5px 0 12px;border-radius:0}
#mechanismDesign .md-hero h1{font-size:28px;font-weight:800;letter-spacing:-.6px}
#mechanismDesign .md-hero p{color:#596b78;font-size:14px;margin:4px 0}
#mechanismDesign .md-quick{padding:24px 26px;border:1px solid #dce5e9;border-radius:18px;background:#fff;box-shadow:0 2px 8px #132b3b08}
#mechanismDesign .md-quick h2{font-size:22px;letter-spacing:-.4px;margin:0 0 4px}
#mechanismDesign .md-quick h3{font-size:16px;font-weight:700;margin:0}
#mechanismDesign .md-quick .md-muted{font-size:13px}
#mechanismDesign .md-compare{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:18px 0}
#mechanismDesign .md-product{background:#f6f8f9;border:1px solid #e2e7ea;padding:13px 16px;border-radius:12px;min-width:0}
#mechanismDesign .md-product-active{background:#f0f8f6;border-color:#a5d4c7}
#mechanismDesign .md-product-name{font-size:15px;font-weight:700;overflow-wrap:anywhere}
#mechanismDesign .md-product-price{font-size:23px;font-weight:800;margin-top:2px;letter-spacing:-.5px;font-variant-numeric:tabular-nums}
#mechanismDesign .md-quick-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
#mechanismDesign .md-quick-row label{font-size:14px;color:#4b5c66}
#mechanismDesign .md-slider-wrap{padding:15px 0 20px;border-bottom:1px solid #e7ebee}
#mechanismDesign .md-slider-wrap input[type=range]{margin:10px 0 6px;padding:0;height:28px;border:0;background:transparent;accent-color:#087c64;cursor:pointer}
#mechanismDesign .md-slider-limits{display:flex;justify-content:space-between;font-size:12px;color:#62717b}
#mechanismDesign .md-focus{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0 8px}
#mechanismDesign .md-focus button{border:1px solid #d6e2e4;background:#fff;color:#4a6170;padding:8px 13px;border-radius:999px;font-size:13px;font-weight:600}
#mechanismDesign .md-focus button[aria-pressed=true]{color:#076c55;background:#e9f6ef;border-color:#86c9ad}
#mechanismDesign .md-check{padding:18px 0;border-bottom:1px solid #e9eff0}
#mechanismDesign .md-check:last-of-type{border-bottom:0}
#mechanismDesign .md-badge{font-weight:750;font-size:12px;white-space:nowrap;border-radius:999px;padding:4px 10px}
#mechanismDesign .md-badge.pass{color:#08744e;background:#e6f5ed}#mechanismDesign .md-badge.fail{color:#a83d31;background:#fdeeee}#mechanismDesign .md-badge.warn{color:#8c6207;background:#fff2d1}
#mechanismDesign .md-quickmath{padding:14px 0 8px;overflow-x:auto;overflow-y:hidden;text-align:center}
#mechanismDesign .md-quickmath math{font-size:clamp(19px,2.2vw,25px);font-weight:500;min-width:0}
#mechanismDesign .md-quickmath math mtext{font-size:.49em;color:#4e6570}
#mechanismDesign .md-why{text-align:center;font-size:13px;color:#52616d;margin:4px 0}
#mechanismDesign .md-outcome{margin:14px 0 0;padding:18px 20px;border-radius:12px;background:#edf7f0;border:1px solid #d4eadb}
#mechanismDesign .md-outcome.fail{background:#fff2ec;border-color:#f4d6c6}#mechanismDesign .md-outcome.warn{background:#fff7e6;border-color:#f2e0b4}
#mechanismDesign .md-outcome h3{color:#08744e;font-size:22px;margin:3px 0;font-weight:800;letter-spacing:-.4px}
#mechanismDesign .md-outcome.fail h3{color:#a83d31}#mechanismDesign .md-outcome.warn h3{color:#8c6207}
#mechanismDesign .md-outcome p{font-size:14px;color:#3c5260}
#mechanismDesign .md-overview{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:12px;font-size:12px;color:#536879}
#mechanismDesign .md-overview span{padding:5px 9px;border:1px solid #dae6e8;border-radius:7px;background:#fafcfc}
#mechanismDesign details.md-disclosure{background:#fff;border:1px solid #dce5e9;border-radius:12px;margin-top:15px;padding:0 18px;min-width:0}
#mechanismDesign details.md-disclosure>summary{cursor:pointer;padding:17px 0;font-size:16px;color:#244050;font-weight:750}
#mechanismDesign details.md-disclosure[open]>summary{border-bottom:1px solid #e8edef;margin-bottom:12px}
#mechanismDesign .md-advanced>.md-card{box-shadow:none;border-radius:10px}
#mechanismDesign .md-equation{font-size:21px;padding:12px 4px;text-align:center}
#mechanismDesign .md-equation math+math{margin-top:15px}
@media(max-width:650px){#mechanismDesign .md-quick{padding:16px}#mechanismDesign .md-compare{gap:7px}#mechanismDesign .md-product{padding:10px}#mechanismDesign .md-product-price{font-size:20px}#mechanismDesign .md-quick h2{font-size:19px}#mechanismDesign .md-equation{font-size:16px}}
</style>

<div class="md-hero"><h1>Mechanism Design · 상품 메뉴 설계</h1><p>고객이 원하는 상품을 스스로 선택하도록 가격과 구성을 설계합니다.</p></div>
<section class="md-quick" aria-label="가격 변경에 따른 IR·IC 실시간 검증">
 <h2>가격 변경에 따른 IR·IC 실시간 검증</h2>
 <p class="md-muted">두 상품의 비교 · 설명용 가상 지불의사와 고객 유형으로 계산합니다. 실제 판매가에는 반영되지 않습니다.</p>
 <div class="md-compare">
  <div class="md-product"><div class="md-muted">기본 상품 (L)</div><div class="md-product-name" id="mdQuickNameL">과메기 도시락</div><div class="md-product-price" id="mdQuickPriceL">19,000원</div></div>
  <div class="md-product md-product-active"><div class="md-muted">상위 상품 (H) · 가격 조정 대상</div><div class="md-product-name" id="mdQuickNameH">과메기 10미 야채세트</div><div class="md-product-price" id="mdQuickPriceH">30,000원</div></div>
 </div>
 <div class="md-slider-wrap">
  <div class="md-quick-row"><label for="mdQuickSlider" id="mdSliderLabel">야채세트 검토 판매가격</label><strong class="md-product-price" id="mdSliderValue">30,000원</strong></div>
  <input id="mdQuickSlider" type="range" min="25000" max="40000" step="500" value="30000" aria-labelledby="mdSliderLabel">
  <div class="md-slider-limits"><span id="mdSliderMin">25,000원</span><span id="mdSliderMax">40,000원</span></div>
 </div>
 <div class="md-focus" role="group" aria-label="분석할 고객 유형"><button type="button" id="mdFocusH" aria-pressed="true">편의성 중시형 H</button><button type="button" id="mdFocusL" aria-pressed="false">가격 민감형 L</button></div>
 <div class="md-check">
  <div class="md-quick-row"><h3>IR · 구매할 유인이 있는가?</h3><span id="mdQuickIRStatus" class="md-badge"></span></div>
  <div class="md-quickmath" id="mdQuickIRMath"></div><p class="md-why" id="mdQuickIRWhy"></p>
 </div>
 <div class="md-check">
  <div class="md-quick-row"><h3 id="mdQuickICTitle">IC · 야채세트를 선택하는가?</h3><span id="mdQuickICStatus" class="md-badge"></span></div>
  <div class="md-quickmath" id="mdQuickICMath"></div><p class="md-why" id="mdQuickICWhy"></p>
 </div>
 <div class="md-outcome" id="mdQuickOutcome" aria-live="polite"><div class="md-muted">예상 고객 선택 · 가정 내 최대 효용</div><h3 id="mdQuickChoice"></h3><p id="mdQuickAdvice"></p></div>
 <div class="md-overview"><span id="mdQuickOtherL"></span><span id="mdQuickOtherH"></span></div>
</section>
<details class="md-disclosure" id="mdFormulaDetails"><summary>수식 해설 · Underbrace 및 변수별 의미</summary><div class="md-card"><p class="md-muted">모든 항의 뜻과 현재 수치 대입을 확인할 수 있습니다.</p>${ir}${ic}${margin}${objective}</div></details>
<details class="md-disclosure md-advanced" id="mdAdvanced"><summary>상세 설정 및 최적 가격 계산 · 상품·지불의사·원가 입력</summary>

<div class="md-card"><h2>상품 후보 및 지불의사 (WTP)</h2><p class="md-muted">기준 판매가는 기존 판매자 상품 기준값입니다. 지불의사·고객 비중은 실측값이 없어 수정 가능한 설명용 가정으로 시작합니다. 실제 원가·수수료는 입력 전까지 계산하지 않습니다. 입력값은 현재 브라우저 화면에서만 계산됩니다.</p>
<div class="md-two"><div><label>기본 상품 L<select id="mdMenuL"></select></label><div id="mdRefL" class="md-muted"></div>${field('mdPL','검토 판매가 L (원)',19000,200000)}</div><div><label>상위 상품 H<select id="mdMenuH"></select></label><div id="mdRefH" class="md-muted"></div>${field('mdPH','검토 판매가 H (원)',30000,200000)}</div></div>
<div class="md-grid">${field('mdLL','L 고객의 기본 상품 가치 (원)',23000,200000)}${field('mdLH','L 고객의 상위 상품 가치 (원)',28000,200000)}${field('mdHL','H 고객의 기본 상품 가치 (원)',24000,200000)}${field('mdHH','H 고객의 상위 상품 가치 (원)',37000,200000)}${field('mdShare','L 고객 비중 (%) · H는 나머지',50,100,.1)}</div><p id="mdWtpNote" class="md-muted">가격 민감형 L · 편의성 중시형 H · 고객 가치 가정(설명용).</p></div>
<div class="md-card"><h2>원가 · 수수료 · 배송비</h2><p class="md-muted">원가에는 상품 매입·손질·구성품·포장재를, 배송·기타에는 실제 택배비 및 주문당 추가 가변비(반품·광고 등 포함 시)를 입력합니다. 동일 비용을 중복 반영하지 마세요. 비공개 비용을 외부 게시하지 않습니다.</p>
<div class="md-grid">${field('mdCL','L 상품·포장 원가 (원)')}${field('mdCH','H 상품·포장 원가 (원)')}${field('mdDL','L 배송·기타 변동비 (원)')}${field('mdDH','H 배송·기타 변동비 (원)')}${field('mdFL','L 판매 수수료율 (%)','',99.9,.1)}${field('mdFH','H 판매 수수료율 (%)','',99.9,.1)}${field('mdMin','주문당 최소 공헌이익 (원)',1000)}</div><div class="md-actions"><button id="mdExample" class="md-light">가상 원가 예시 입력</button><button id="mdClearCosts" class="md-light">원가 초기화</button></div><p id="mdCostNote" class="md-muted">실제 원가 미입력</p></div>
<div class="md-card"><h2>고객 선택 · 제약조건 진단</h2><div id="mdErrors" role="status"></div><div id="mdChoice" class="md-overflow"></div><div id="mdAdvice" class="md-note" aria-live="polite"></div></div>
<div class="md-card"><h2>최적 가격 조합 탐색</h2><p class="md-muted">상품 후보 고정 · 500원 단위 · 가격은 0원 초과 및 WTP 이하. 두 유형의 효용이 모두 1원 이상이고 상대 상품보다 1원 이상 높으며 주문별 최소 공헌이익을 만족해야 합니다. 모든 고객이 사는 가정이므로 방문→구매 전환율 예측은 아닙니다.</p><div class="md-actions"><button id="mdOptimize">최적 가격 계산</button><button id="mdApply" class="md-light" disabled>추천 가격을 검토값에 적용</button></div><div id="mdResult" class="md-note" aria-live="polite">비용을 입력한 뒤 가격 조합을 계산하세요.</div></div>
</details>
<div class="md-card"><h2>검토안 전달</h2><div class="md-actions"><button id="mdBoard" class="md-light">AI Boardroom 검토안 전달</button><button id="mdContentL" class="md-light">기본 상품 콘텐츠 기획 전달</button><button id="mdContentH" class="md-light">상위 상품 콘텐츠 기획 전달</button></div><p class="md-muted">검토 초안만 전달하며, 실제 가격·광고·발주·게시를 변경하지 않습니다. 비용 자료는 Boardroom·콘텐츠로 전달하지 않습니다.</p></div><div class="md-card"><h2>기존 데이터와 연결</h2><div id="mdContext" class="md-note"></div><div id="mdSources" class="md-muted"></div><div class="md-actions"><button id="mdRadar" class="md-light">수요 레이더</button><button id="mdOntology" class="md-light">Customer Lab</button><button id="mdMystery" class="md-light">Mystery Shopper</button><button id="mdProducts" class="md-light">상품·BOM 원가 확인</button><button id="mdCompetitors" class="md-light">경쟁사 분석</button><button id="mdInstagram" class="md-light">Instagram 성과</button><button id="mdRefresh" class="md-light">기존 데이터 새로 반영</button></div></div>
`;
let context=null,bridge=null,optimum=null,costSource='미입력',quickFocus='H';
const inputs=['PL','PH','LL','LH','HL','HH','Share','CL','CH','DL','DH','FL','FH','Min'];
const costIds=['CL','CH','DL','DH','FL','FH'];
const menu=(key)=>catalog[Number($('mdMenu'+key).value)];
const num=k=>{const e=$('md'+k);return e.value.trim()!==''&&e.validity.valid&&Number.isFinite(+e.value)?+e.value:null};
const read=()=>Object.fromEntries(inputs.map(k=>[k,num(k)]));
const valid=x=>['PL','PH','LL','LH','HL','HH','Share','Min'].every(k=>x[k]!==null)&&x.PL>0&&x.PH>0&&menu('L')!==menu('H');
const hasCost=x=>costIds.every(k=>x[k]!==null);
function evaluate(x,pL=x.PL,pH=x.PH){
 const u={LL:x.LL-pL,LH:x.LH-pH,HL:x.HL-pL,HH:x.HH-pH};
 const gaps={irL:u.LL,irH:u.HH,icL:u.LL-u.LH,icH:u.HH-u.HL};
 const mL=hasCost(x)?pL-x.CL-x.DL-pL*x.FL/100:null,mH=hasCost(x)?pH-x.CH-x.DH-pH*x.FH/100:null;
 const costOK=mL!==null&&mL>=x.Min-1e-8&&mH>=x.Min-1e-8;
 const strict=Object.values(gaps).every(v=>v>=1);
 return {u,gaps,mL,mH,costOK,strict,feasible:strict&&costOK&&pL<=pH,profit:mL===null?null:x.Share/100*mL+(1-x.Share/100)*mH,pL,pH};
}
function findBest(x){
 let best=null,count=0;
 for(let pL=500;pL<=Math.min(x.LL-1,200000);pL+=500){
  for(let pH=Math.max(pL,500);pH<=Math.min(x.HH-1,200000);pH+=500){
   const r=evaluate(x,pL,pH);if(!r.feasible)continue;count++;
   if(!best||r.profit>best.profit+1e-8||Math.abs(r.profit-best.profit)<1e-8&&(pL+pH<best.pL+best.pH))best=r;
  }
 }
 return {best,count};
}
function status(v){return v>0?'<span class="md-pass">충족</span>':v===0?'<span class="md-warn">약충족 · 무차별</span>':'<span class="md-fail">위반</span>'}
function choice(a,b){const max=Math.max(0,a,b);const labels=[...(max===0?['미구매']:[]),...(a===max?['기본 상품']:[]),...(b===max?['상위 상품']:[])];return labels.join(' / ')+(labels.length>1?' (무차별)':'')}
function sources(){
 const live=Array.isArray(window.SMARTSTORE_PRODUCTS)?window.SMARTSTORE_PRODUCTS:[];
 const ref=key=>{const p=menu(key);const hits=live.filter(v=>keyMatch(v?.name,p));const price=hits.length===1?hits[0].effectivePrice??hits[0].salePrice:null;return '기준 결제 가격 '+fmt(p.price)+(price!=null&&Number.isFinite(+price)?' · API 상품가격 '+fmt(+price)+' (자동 덮어쓰지 않음)':' · 동일 상품 API 가격 미확인');};
 $('mdRefL').textContent=ref('L');$('mdRefH').textContent=ref('H');
 const ad=window.__demandRadarAds||{},ig=window.INSTAGRAM_MEDIA||[];
 const signals=window.DemandRadar?.getSelection?.();
 $('mdSources').textContent='수요 레이더: '+(signals?signals.name+' '+signals.score+'/100 (휴리스틱, 구매 확률 아님)':'선택 근거 미확인')+' | 네이버 광고: '+(ad.status==='ok'?ad.since+' ~ '+ad.until+' · 조회 확인':ad.status==='error'?'조회 실패':'미확인')+' | Instagram: '+(window.INSTAGRAM_SNAPSHOT_DATE||'미확인')+' · '+ig.length+'개 게시물 스냅샷 | 타사 가격: 상품·BOM의 공개 판매가 참고 사례(원가·지불의사 아님).';
 $('mdContext').textContent=context?context.origin+' · '+context.row.slice(0,6).join(' → ')+' | 검증: '+context.row[6]+(context.review?' | 가상 고객 평가: '+context.review.status+' · '+context.review.reason:'')+(context.scenario?' | 기존 실험 가정: 방문 '+context.scenario[0]+'명, CVR '+context.scenario[1]+'→'+context.scenario[2]+'%, 객단가 '+fmt(+context.scenario[3])+' (WTP·고객 비중으로 변환하지 않음)':'')+(context.id>=10?' | 스낵·커피 경로는 현재 과메기 2상품 모델 적용 대상이 아닙니다.':''):'선택한 고객 경로 없음 · 수요 레이더/Customer Lab/Mystery Shopper에서 검증 경로를 전달할 수 있습니다.';
}
function keyMatch(name,p){const s=String(name||'').replace(/\s/g,'');return p===catalog[0]?/과메기.*도시락|도시락.*과메기/.test(s):/과메기/.test(s)&&/야채|채소/.test(s)&&s.includes(p===catalog[1]?'10미':'20미')&&!s.includes(p===catalog[1]?'20미':'10미')}
const compact=n=>Number(n).toLocaleString('ko-KR');
function badge(id,gap){const e=$(id);e.className='md-badge '+(gap>0?'pass':gap===0?'warn':'fail');e.textContent=gap>0?'충족':gap===0?'무차별':'위반'}
function quickSelection(a,b){const best=Math.max(0,a,b),labels=[];if(a===best)labels.push(menu('L').name);if(b===best)labels.push(menu('H').name);if(best===0)labels.push('구매하지 않음');return {labels,best}}
function quickNumber(n,label){return ub(mn(n<0?'('+compact(n)+')':compact(n)),label)}
function quickRender(x,ok){
 const slider=$('mdQuickSlider'),low=menu('L'),high=menu('H'),price=x.PH;
 $('mdQuickNameL').textContent=low.name;$('mdQuickNameH').textContent=high.name;
 $('mdQuickPriceL').textContent=x.PL===null?'—':fmt(x.PL);
 $('mdQuickPriceH').textContent=price===null?'—':fmt(price);
 $('mdSliderLabel').textContent=high.name+' 검토 판매가격';$('mdSliderValue').textContent=price===null?'—':fmt(price);
 // Keep the prototype's 25k–40k range for the default 30k product; adapt for different products or explicit prices.
 const min=Math.max(500,Math.floor(Math.min(high.price-5000,price??high.price)/500)*500);
 const max=Math.min(200000,Math.max(min+500,Math.ceil(Math.max(high.price+10000,price??high.price)/500)*500));
 slider.min=String(min);slider.max=String(max);slider.value=String(price??high.price);
 slider.setAttribute('aria-valuetext',price===null?'입력 필요':fmt(price));slider.disabled=false;
 $('mdSliderMin').textContent=fmt(min);$('mdSliderMax').textContent=fmt(max);
 ['H','L'].forEach(k=>$('mdFocus'+k).setAttribute('aria-pressed',String(quickFocus===k)));
 if(!ok){
  ['mdQuickIRStatus','mdQuickICStatus'].forEach(id=>{$(id).className='md-badge warn';$(id).textContent='입력 확인'});
  ['mdQuickIRMath','mdQuickICMath','mdQuickIRWhy','mdQuickICWhy','mdQuickOtherL','mdQuickOtherH'].forEach(id=>$(id).textContent='—');
  $('mdQuickChoice').textContent='상세 설정을 확인하세요';$('mdQuickAdvice').textContent='서로 다른 상품과 유효한 가격·지불의사 값이 필요합니다.';$('mdQuickOutcome').className='md-outcome warn';return;
 }
 const r=evaluate(x),u=r.u,k=quickFocus,isH=k==='H',intended=isH?high:low,alternative=isH?low:high;
 const value=isH?x.HH:x.LL,p=isH?x.PH:x.PL,a=isH?u.HH:u.LL,b=isH?u.HL:u.LH,ic=a-b;
 $('mdQuickICTitle').textContent='IC · '+intended.name+'을(를) 선택하는가?';
 badge('mdQuickIRStatus',a);badge('mdQuickICStatus',ic);
 const check=n=>mo(n>0?'✓':n===0?'≈':'✗');
 $('mdQuickIRMath').innerHTML=math(quickNumber(value,'체감 가치')+mo('−')+quickNumber(p,'판매가격')+mo('=')+quickNumber(a,'구매 효용')+mo('≥')+mn('0')+check(a));
 $('mdQuickICMath').innerHTML=math(quickNumber(a,'의도 상품 효용')+mo('≥')+quickNumber(b,'대안 상품 효용')+check(ic));
 $('mdQuickIRWhy').textContent=a>0?'상품 가치를 가격보다 '+fmt(a)+' 더 높게 평가합니다.':a===0?'상품 구매와 미구매의 효용이 같습니다.':'상품 가격이 체감 가치를 '+fmt(-a)+' 초과합니다.';
 $('mdQuickICWhy').textContent=ic>0?intended.name+'의 효용이 '+alternative.name+'보다 '+fmt(ic)+' 높습니다.':ic===0?'두 상품의 효용이 같습니다. 특정 상품의 선택을 보장할 수 없습니다.':alternative.name+'의 효용이 '+intended.name+'보다 '+fmt(-ic)+' 높습니다.';
 const selected=quickSelection(isH?u.HL:u.LL,isH?u.HH:u.LH);
 $('mdQuickChoice').textContent=selected.labels.length>1?selected.labels.join(' / ')+' (무차별)':selected.labels[0]==='구매하지 않음'?'구매 포기':selected.labels[0]+' 구매';
 const positive=a>0&&ic>0, tie=selected.labels.length>1;
 $('mdQuickOutcome').className='md-outcome '+(positive?'':tie?'warn':'fail');
 $('mdQuickAdvice').textContent=positive?'현재 가정에서는 의도한 상품 선택이 유도됩니다.':tie?'효용이 같으므로 선택을 보장할 수 없습니다. 가격 또는 상품 가치를 조정해 주세요.':selected.best===0?'현재 두 상품 모두 구매 유인이 부족합니다. 가격이나 상품 가치를 재검토하세요.':'고객이 의도하지 않은 상품을 더 선호합니다. 가격 차이 또는 제공 가치를 조정하세요.';
 $('mdQuickOtherL').textContent='L 고객: '+quickSelection(u.LL,u.LH).labels.join(' / ');
 $('mdQuickOtherH').textContent='H 고객: '+quickSelection(u.HL,u.HH).labels.join(' / ');
}
$('mdQuickSlider').addEventListener('input',()=>{$('mdPH').value=$('mdQuickSlider').value;render()});
['H','L'].forEach(k=>$('mdFocus'+k).onclick=()=>{quickFocus=k;const x=read();quickRender(x,valid(x))});
function clearResult(){optimum=null;$('mdApply').disabled=true;$('mdResult').textContent='입력 변경 · 최적 가격을 다시 계산하세요.'}
function render(invalidate=true){
 if(invalidate)clearResult();sources();
 const x=read(), ok=valid(x), costs=hasCost(x);quickRender(x,ok);
 $('mdCostNote').textContent=costs?'원가 구분: '+costSource:'실제 원가·수수료 미입력 또는 일부 누락 · 이익 최적화 불가';
 $('mdErrors').textContent=ok?'':'서로 다른 상품을 선택하고 판매가·고객 가치·비중·최소 이익을 올바르게 입력하세요.';
 $('mdOptimize').disabled=!(ok&&costs);
 ['mdContentL','mdContentH','mdBoard'].forEach(id=>$(id).disabled=!ok);
 if(!ok){['mdChoice','mdIR','mdIC','mdMargin','mdObjective','mdAdvice'].forEach(id=>$(id).textContent='입력 확인 필요');return;}
 const r=evaluate(x),u=r.u;
 $('mdChoice').innerHTML='<table><thead><tr><th>고객 유형</th><th>기본 상품 효용</th><th>상위 상품 효용</th><th>선택</th></tr></thead><tbody><tr><td>L · 가격·소량</td><td>'+fmt(u.LL)+'</td><td>'+fmt(u.LH)+'</td><td>'+choice(u.LL,u.LH)+'</td></tr><tr><td>H · 구성·편의</td><td>'+fmt(u.HL)+'</td><td>'+fmt(u.HH)+'</td><td>'+choice(u.HL,u.HH)+'</td></tr></tbody></table>';
 const line=(name,a,b,right)=>name+' · '+fmt(a)+' − '+fmt(b)+' = '+fmt(a-b)+' '+right+' · '+status(a-b);
 $('mdIR').innerHTML=line('L',x.LL,x.PL,'≥ 0')+'<br>'+line('H',x.HH,x.PH,'≥ 0');
 $('mdIC').innerHTML=line('L: 기본 효용 − 상위 효용',u.LL,u.LH,'≥ 0')+'<br>'+line('H: 상위 효용 − 기본 효용',u.HH,u.HL,'≥ 0');
 $('mdMargin').innerHTML=costs?['L','H'].map(k=>k+' · '+fmt(x['P'+k])+' − '+fmt(x['C'+k])+' − '+fmt(x['P'+k]*x['F'+k]/100)+' − '+fmt(x['D'+k])+' = '+fmt(k==='L'?r.mL:r.mH)+' (목표 '+fmt(x.Min)+') · '+((k==='L'?r.mL:r.mH)>=x.Min-1e-8?'<span class="md-pass">충족</span>':'<span class="md-fail">위반</span>')).join('<br>'):'비용 입력 필요';
 $('mdObjective').textContent=costs&&r.strict?x.Share+'% × '+fmt(r.mL)+' + '+(100-x.Share)+'% × '+fmt(r.mH)+' = '+fmt(r.profit)+'/잠재고객 (모두 구매하는 가정)':'엄격한 IR·IC와 비용 입력이 있어야 의도한 고객 배분 기준으로 계산 가능합니다.';
 const advice=[];
 if(r.gaps.irL<=0)advice.push('L 구매 유인 부족: 기본 상품 가격·양·가치 개선');
 if(r.gaps.irH<=0)advice.push('H 구매 유인 부족: 상위 상품 가격·구성 개선');
 if(r.gaps.icL<=0)advice.push('L이 상위 상품으로 이동/무차별: 기본 상품 가치 또는 가격 차등 검토');
 if(r.gaps.icH<=0)advice.push('H가 기본 상품으로 이동/무차별: 상위 상품 차별 가치 강화 또는 가격 조정');
 if(x.PL>x.PH)advice.push('기본 상품 가격이 상위 상품보다 높음: 메뉴 가격 순서 확인');
 if(costs&&!r.costOK)advice.push('목표 공헌이익 미달: 원가·배송비·수수료 또는 가격 재검토');
 if(!costs)advice.push('실제 비용 확인 전 이익 판단 보류');
 $('mdAdvice').textContent=advice.length?advice.join(' | '):'현재 가정 내 엄격한 IR·IC와 공헌이익 조건 충족 · 실제 구매 반응으로 검증 필요';
}
function move(id){if(typeof window.go==='function')window.go(id);const main=document.querySelector('main');if(main)main.scrollTop=0}
function openContext(origin,row,review,id,scenario){context={origin,row,review,id,scenario};if(origin==='수요 레이더'&&window.DemandRadar?.getSelection)context.signal=window.DemandRadar.getSelection();sources();move('mechanismDesign')}
['L','H'].forEach((k,i)=>{const sel=$('mdMenu'+k);catalog.forEach((p,j)=>sel.add(new Option(p.name,String(j))));sel.value=String(i);sel.onchange=()=>{$('mdP'+k).value=menu(k).price;['C','D','F'].forEach(v=>$('md'+v+k).value='');costSource='직접 입력 필요 · 상품 변경';$('mdWtpNote').textContent='상품 변경됨 · 지불의사 가정을 새 상품에 맞게 수정하세요.';render()};});
inputs.forEach(k=>$('md'+k).addEventListener('input',()=>{if(costIds.includes(k))costSource=costSource.includes('가상')?'가상 예시 일부 수정 · 실제 여부 미검증':'사용자 직접 입력 / 검증 여부 별도 확인';render()}));
$('mdExample').onclick=()=>{if(costIds.some(k=>$('md'+k).value!=='')&&!confirm('현재 비용 입력을 가상 예시값으로 교체할까요?'))return;const a=[10000,18000,3000,3000,6,6];costIds.forEach((k,i)=>$('md'+k).value=a[i]);costSource='가상 예시 · 실제 원가 아님';render()};
$('mdClearCosts').onclick=()=>{costIds.forEach(k=>$('md'+k).value='');costSource='미입력';render()};
$('mdOptimize').onclick=()=>{const x=read();if(!valid(x)||!hasCost(x))return;const {best,count}=findBest(x);optimum=best;$('mdApply').disabled=!best;$('mdResult').textContent=best?'가능한 조합 '+count.toLocaleString('ko-KR')+'개 중 최대: '+menu('L').name+' '+fmt(best.pL)+' / '+menu('H').name+' '+fmt(best.pH)+' · 기대 공헌이익 '+fmt(best.profit)+'/잠재고객 · '+costSource+' · 가상 WTP/비중 기반, 실제 매출 예측 아님':'설정 범위에서 엄격한 IR·IC·가격 순서·최소 공헌이익을 동시에 만족하는 500원 단위 가격 조합이 없습니다. WTP, 원가, 목표 이익 또는 상품 구성을 재검토하세요.'};
$('mdApply').onclick=()=>{if(!optimum)return;const b=optimum;$('mdPL').value=b.pL;$('mdPH').value=b.pH;render(false);$('mdApply').disabled=true;$('mdResult').textContent+=' · 검토값 적용 완료 (실제 가격 변경 없음)'};
$('mdRefresh').onclick=sources;
$('mdRadar').onclick=()=>{if(context?.id!=null&&window.DemandRadar?.openRoute)window.DemandRadar.openRoute(context.id);else move('demandRadar')};
$('mdOntology').onclick=()=>{if(context?.id!=null&&bridge)bridge.openOntology(context.id);else move('customerLab')};
$('mdMystery').onclick=()=>{if(context?.id!=null&&bridge)bridge.openMystery(context.id);else move('mysteryShopper')};
$('mdProducts').onclick=()=>move('products');$('mdCompetitors').onclick=()=>move('competitors');$('mdInstagram').onclick=()=>move('instagram');
$('mdBoard').onclick=()=>{const el=$('brTopic');if(!el)return;if(el.value.trim()&&!confirm('Boardroom 기존 안건을 새 검토안으로 교체할까요?'))return;const x=read();el.value=('Mechanism Design 시나리오: '+menu('L').name+' '+fmt(x.PL)+' / '+menu('H').name+' '+fmt(x.PH)+' · IR/IC '+(evaluate(x).strict?'엄격 충족':'재검토 필요')+' · '+(context?context.row[0]+' '+context.row[3]:'')+' · WTP 가정. 가격 및 구성 실험과 실측 전환 검증.').slice(0,220);move('boardroom')};
function content(k){const x=read(),p=menu(k), ids=['publishProductDescription','publishProductFacts','publishSocialBrief','publishSocialFacts','publishSelectedCaption','publishMediaUrl','publishRepresentativeImageUrl','publishDetailImageUrls','publishSalePrice','publishStockQuantity'];if(ids.some(id=>$(id)?.value.trim())&&!confirm('기존 콘텐츠 입력을 새 검토 초안으로 교체할까요? 저장된 게시 대기열은 변경되지 않습니다.'))return;const set=(id,value)=>{if($(id))$(id).value=value};ids.forEach(id=>set(id,''));set('publishProductGroup',p.group);set('publishProductDescription','[검증 전 상품·가격 기획] '+p.name+' · 검토 가격 '+fmt(x['P'+k])+' (확정 판매가 아님)');set('publishTargetCustomer',p.customer);set('publishSocialBrief',p.name+' · 고객 유형별 상품 가치와 가격 차이를 명확하게 설명하는 검증 콘텐츠'+(context?' · 고객 경로 참고: '+context.row[1]+' / '+context.row[3]:''));if($('publishIntegrationStatus'))$('publishIntegrationStatus').textContent='Mechanism Design 검토 초안 전달 · 가격·상품 사실 검증 필요, 자동 게시 없음';['publishBatchResults','publishProductCopyResult','publishImagePromptList'].forEach(id=>$(id)?.replaceChildren());move('publishing')}
$('mdContentL').onclick=()=>content('L');$('mdContentH').onclick=()=>content('H');
window.MechanismDesign={openContext,refresh:sources,init:b=>{bridge=b},evaluate,findBest};
window.addEventListener('demand-radar-ads',sources);
render(false);if(location.hash==='#mechanismDesign')move('mechanismDesign');
})();
