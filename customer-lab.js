/* Customer Lab · hypothetical marketing ontology, no personal data and no paid API. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const ns='http://www.w3.org/2000/svg';
const types=[
 {key:'persona',name:'Persona',ko:'가상 소비자',color:'#6d57bd',fill:'#f3efff'},
 {key:'trait',name:'Trait',ko:'구매 성향',color:'#3068bd',fill:'#edf5ff'},
 {key:'need',name:'Need / Barrier',ko:'욕구 · 구매 장벽',color:'#a6701b',fill:'#fff6e5'},
 {key:'product',name:'Product',ko:'판매 상품군',color:'#087f72',fill:'#e8f7f2'},
 {key:'strategy',name:'Strategy',ko:'광고 검증 전략',color:'#b54f6f',fill:'#fff0f3'}
];
const nodes={};
function group(type, items){for(const [id,label,description] of items)nodes[id]={id,type,label,description};}
group('persona',[
 ['p_food','제철 미식 탐색형','겨울 별미와 지역 특산물을 찾아보는 상황을 가정합니다.'],
 ['p_meal','가족 식탁 준비형','가정에서 함께 먹을 한 끼를 준비하는 상황을 가정합니다.'],
 ['p_solo','소량 구매 선호형','한 번에 많이 구매하지 않으려는 상황을 가정합니다.'],
 ['p_trip','야외 간편식 탐색형','여행 또는 캠핑용 간편 구성을 찾는 상황을 가정합니다.'],
 ['p_gift','선물 고려형','선물용 포장과 받는 사람의 취향을 고려하는 상황을 가정합니다.'],
 ['p_snack','간식·커피 탐색형','일상 간식이나 커피를 구매하려는 상황을 가정합니다.']
]);
group('trait',[
 ['t_origin','산지·제철 중시','산지와 제조·보관 정보의 명확성을 중시한다고 가정합니다.'],
 ['t_convenient','편의성 우선','준비 및 섭취 편의성을 중시한다고 가정합니다.'],
 ['t_value','가격·용량 비교','총 결제액과 실제 용량을 비교한다고 가정합니다.'],
 ['t_portable','휴대·보관 중시','포장 방식과 보관 조건을 확인한다고 가정합니다.'],
 ['t_trust','신뢰·후기 확인','구매 후기와 사실에 기반한 상품 정보를 확인한다고 가정합니다.'],
 ['t_routine','반복 소비·기호','일상에서 소비할 간식·커피의 맛과 구성을 중시한다고 가정합니다.']
]);
group('need',[
 ['n_auth','산지·품질 확인','욕구: 산지와 원재료의 신뢰성. 입증 가능한 정보만 사용합니다.'],
 ['n_ready','차림 준비 부담','장벽: 야채·소스 등 준비에 드는 시간과 노력.'],
 ['n_small','양·가격 부담','장벽: 한 번에 구매할 양과 총 비용이 부담될 수 있음.'],
 ['n_keep','보관·휴대 조건','장벽: 냉장·냉동 보관 및 개봉 후 관리가 어려울 수 있음.'],
 ['n_gift','선물 구성 확인','욕구: 선물로 전달하기 좋은 구성과 정보 확인.'],
 ['n_taste','맛·섭취 방식 불확실','장벽: 처음 먹는 상품의 맛과 섭취법이 불확실함.'],
 ['n_daily','일상 소비 적합성','욕구: 간편한 간식 또는 커피를 찾음.']
]);
group('product',[
 ['g10','과메기 10미 야채세트','기존 과메기 판매 상품군. 실제 판매가·재고·구성은 상품 분석 탭에서 확인합니다.'],
 ['g20','과메기 20미 야채세트','기존 과메기 판매 상품군. 구매 전 정량·실제 구성을 확인합니다.'],
 ['lunch','과메기 도시락','보고서의 확장 상품군. 실제 구성 및 판매 가능 여부를 확인합니다.'],
 ['vac','과메기 진공포장','보고서의 확장 상품군. 포장과 보관 조건은 실제 상품 표시사항 기준입니다.'],
 ['snack','스낵','보고서의 확장 상품군. 개별 SKU와 성분·가격을 확인합니다.'],
 ['coffee','커피','보고서의 확장 상품군. 개별 SKU와 원두·가격을 확인합니다.']
]);
group('strategy',[
 ['s_origin','산지·제철 정보','A: 기존 문구 / B: 확인된 산지·제철 정보 강조. 실제 상품의 산지·제조 정보를 먼저 검증.'],
 ['s_set','구성·차림 시연','A: 기존 대표 이미지 / B: 실제 포함 구성과 차림 방법을 보여주는 이미지.'],
 ['s_value','가격·용량 비교','A: 기존 문구 / B: 실제 가격·용량·구성 비교를 명시한 문구.'],
 ['s_storage','포장·보관 안내','A: 기존 이미지 / B: 실제 포장 사진과 표시사항에 맞는 보관 안내.'],
 ['s_review','실제 리뷰·구성','A: 기존 문구 / B: 공개 가능하고 실제 존재하는 리뷰 및 구성 정보 강조.'],
 ['s_recipe','먹는 방법 콘텐츠','A: 일반 상품 이미지 / B: 먹는 방법을 보여주는 콘텐츠.'],
 ['s_daily','일상 소비 콘텐츠','A: 기존 제품 이미지 / B: 일상 소비 상황을 보여주는 콘텐츠.']
]);
// Each row is one explicitly authored hypothesis; never infer a purchase from shared adjacency.
const paths=[
 ['h01','p_food','t_origin','n_auth','g10','s_origin'],
 ['h02','p_food','t_trust','n_taste','g10','s_recipe'],
 ['h03','p_meal','t_convenient','n_ready','g20','s_set'],
 ['h04','p_meal','t_value','n_small','g10','s_value'],
 ['h05','p_solo','t_value','n_small','lunch','s_value'],
 ['h06','p_solo','t_portable','n_keep','vac','s_storage'],
 ['h07','p_trip','t_portable','n_keep','vac','s_storage'],
 ['h08','p_trip','t_convenient','n_ready','lunch','s_set'],
 ['h09','p_gift','t_trust','n_gift','g20','s_review'],
 ['h10','p_gift','t_origin','n_auth','g10','s_origin'],
 ['h11','p_snack','t_routine','n_daily','snack','s_daily'],
 ['h12','p_snack','t_routine','n_daily','coffee','s_daily']
].map(([id,...ids])=>({id,ids}));
const byType=Object.fromEntries(types.map((t,i)=>[t.key,i]));
const style=document.createElement('style');
style.textContent=`
#customerLab{color:#172b43;line-height:1.55;min-width:0}
#customerLab *{box-sizing:border-box}
#customerLab .cl-head{background:#13354a;color:white;border-radius:15px;padding:22px;display:flex;align-items:center;justify-content:space-between;gap:15px;flex-wrap:wrap}
#customerLab .cl-head h1{font-size:27px;margin:0 0 3px;color:white;line-height:1.2}
#customerLab .cl-head p{margin:8px 0 0;color:#d3e9ef;font-size:14px}
#customerLab .cl-chip{display:inline-block;border-radius:20px;padding:5px 10px;background:#edf4f7;color:#31536b;font-size:12px;font-weight:700}
#customerLab .cl-head .cl-chip{color:#b7f5de;background:#244b58}
#customerLab .cl-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:12px 0}
#customerLab .cl-kpi{background:white;border:1px solid #dce6ef;border-radius:11px;padding:12px 14px;min-width:0}
#customerLab .cl-kpi small{display:block;color:#63768b}
#customerLab .cl-kpi strong{display:block;font-size:24px;font-variant-numeric:tabular-nums;line-height:1.3;margin:2px 0}
#customerLab .cl-card{border:1px solid #dce6ef;background:#fff;border-radius:14px;padding:17px;margin:12px 0;min-width:0}
#customerLab h2{font-size:18px;margin:0 0 8px;color:inherit}
#customerLab h3{font-size:15px;margin:5px 0;color:inherit}
#customerLab p{margin:7px 0}
#customerLab .cl-muted{color:#63768b;font-size:12px}
#customerLab .cl-alert{background:#fff7e8;border:1px solid #f0ddb6;border-radius:9px;color:#73541e;font-size:12px;padding:10px 12px;margin:10px 0}
#customerLab .cl-controls{display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap;margin:12px 0}
#customerLab label{display:grid;gap:4px;font-size:12px;color:#435d72;font-weight:700}
#customerLab select,#customerLab input,#customerLab textarea{font:inherit;color:#172b43;border:1px solid #bfcfdd;border-radius:8px;padding:8px 10px;min-width:0;background:white}
#customerLab .cl-controls label{flex:1;min-width:150px}
#customerLab button{cursor:pointer;border:1px solid #cad8e5;border-radius:8px;background:white;color:#28485e;padding:9px 13px;font:inherit;font-weight:650}
#customerLab button.cl-primary{background:#087568;border-color:#087568;color:white}
#customerLab button:hover{border-color:#087568}
#customerLab button:focus-visible,#customerLab select:focus-visible,#customerLab input:focus-visible,#customerLab textarea:focus-visible{outline:3px solid #84c8ef;outline-offset:2px}
#customerLab .cl-legend{display:flex;gap:9px 16px;flex-wrap:wrap;font-size:12px;color:#435d72;margin-top:6px}
#customerLab .cl-legend span{display:flex;align-items:center;gap:6px}
#customerLab .cl-legend i{display:block;width:9px;height:9px;border-radius:50%}
#customerLab .cl-graph{overflow-x:auto;border:1px solid #e0e8ef;border-radius:10px;background:radial-gradient(#dbe5ec 0.8px,transparent 0.8px) 0 0/15px 15px #f9fbfd;min-width:0;margin-top:12px}
#customerLab .cl-graph svg{display:block;width:100%;min-width:950px;max-height:560px}
#customerLab svg g[role=button]{cursor:pointer;outline:none}
#customerLab svg g[role=button]:hover rect,#customerLab svg g[role=button]:focus-visible rect{stroke-width:3}
#customerLab .cl-selection{border-left:4px solid #087568;background:#f2f8f7;padding:11px 14px;border-radius:8px;margin-top:12px}
#customerLab .cl-route{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:9px 0}
#customerLab .cl-route button{font-size:12px;padding:6px 9px}
#customerLab .cl-route span{color:#8295a7;font-size:13px}
#customerLab .cl-bottom{display:grid;grid-template-columns:1.15fr 1fr;gap:12px}
#customerLab .cl-bottom .cl-card{margin-top:0}
#customerLab .cl-trial{display:grid;grid-template-columns:1fr 1fr;gap:9px}
#customerLab .cl-trial>div{background:#f6f8fb;border:1px solid #e1eaf1;border-radius:10px;padding:10px;min-width:0}
#customerLab .cl-trial input{width:100%;margin-bottom:7px}
#customerLab .cl-trial label{margin:6px 0}
#customerLab .cl-result{background:#eaf7f3;padding:10px;border-radius:8px;min-height:42px;white-space:pre-line;font-size:13px}
#customerLab #clRouteSelect{width:100%;margin:5px 0 10px}
#customerLab .cl-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
#customerLab .cl-status{font-size:12px;color:#435d72;min-height:18px;margin-top:8px}
#customerLab .cl-source{font-size:12px;color:#63768b;margin:5px 0 0}
@media(max-width:800px){#customerLab .cl-bottom{grid-template-columns:1fr}#customerLab .cl-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#customerLab .cl-head{padding:16px}#customerLab .cl-card{padding:12px}}
`;
document.head.append(style);
const section=document.createElement('section');
section.className='page';section.id='customerLab';
section.innerHTML=`
<header class="cl-head"><div><h1>AI Customer Lab</h1><p>소비자 페르소나 온톨로지 · 구매 장벽에서 광고 검증까지</p></div><span class="cl-chip">가설 탐색 · 토큰 불필요</span></header>
<div class="cl-kpis">
 <div class="cl-kpi"><small>가상 페르소나</small><strong id="clNP">—</strong><small>구매 상황 기반 유형</small></div>
 <div class="cl-kpi"><small>연결된 상품군</small><strong id="clNG">—</strong><small>기존 판매·확장 상품군</small></div>
 <div class="cl-kpi"><small>현재 표시 경로</small><strong id="clNH">—</strong><small>검증 전 관계 가설</small></div>
 <div class="cl-kpi"><small>최종 보고서 판매량</small><strong id="clSales">—</strong><small id="clSaleMeta">보고서 조회 대기</small></div>
</div>
<div class="cl-card">
 <h2>Customer Ontology Graph</h2>
 <div class="cl-muted">가상 소비자 → 구매 성향 → 욕구 또는 장벽 → 상품 → 광고 전략. 노드를 클릭하면 그 노드를 포함하는 실제 정의된 가설 경로만 표시합니다.</div>
 <div class="cl-alert">그래프는 마케팅 실험을 위한 가설입니다. 100만 건 페르소나 연구의 구매 데이터 분석 결과나 실제 개인별 구매확률이 아닙니다. 전체 실적을 페르소나별로 임의 배분하지 않습니다.</div>
 <div class="cl-controls"><label>소비자 유형<select id="clPersona"></select></label><label>상품군<select id="clProduct"></select></label><button id="clReset" type="button">전체 연결 보기</button></div>
 <div id="clLegend" class="cl-legend"></div>
 <div class="cl-graph" tabindex="0" aria-label="온톨로지 그래프. 좁은 화면에서는 좌우 스크롤 가능합니다."><svg id="clSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 475" aria-label="소비자 온톨로지 네트워크"></svg></div>
 <div class="cl-selection" id="clSelection" aria-live="polite"></div>
 <p class="cl-muted">연결선은 가설 경로의 관계만 표현합니다. 선의 굵기·노드 크기는 구매 확률, 판매량이나 통계적 강도가 아닙니다.</p>
</div>
<div class="cl-bottom">
 <div class="cl-card"><h2>선택 경로 · 실험 설계</h2><label>검토할 가설<select id="clRouteSelect"></select></label>
 <div id="clPath" class="cl-route"></div><div id="clPlan"></div>
 <div class="cl-actions"><button type="button" class="cl-primary" id="clBoard">Boardroom 안건으로 전달 →</button><button type="button" id="clProfit">광고 손익 시뮬레이션 →</button></div>
 <div class="cl-status" id="clActionStatus" role="status">실제 광고나 상품은 변경하지 않습니다.</div>
 <h3>실측 근거 · 스토어/광고 전체</h3><div id="clEvidence" class="cl-source">보고서 저장 데이터 조회 대기</div>
 </div>
 <div class="cl-card"><h2>A/B 광고 반응 검증</h2><p class="cl-muted">선택한 가설의 A/B 광고 실측값을 직접 입력합니다. 비용·기간·대상·노출 조건은 비교 가능하도록 맞추세요. 입력은 현재 브라우저 화면 내 계산용입니다.</p>
 <div class="cl-trial">
 <div><h3>A · 기존 광고</h3><label>노출<input type="number" min="0" step="1" id="clAi" placeholder="0"></label><label>클릭<input type="number" min="0" step="1" id="clAc" placeholder="0"></label><label>전환<input type="number" min="0" step="1" id="clAo" placeholder="0"></label></div>
 <div><h3>B · 변경 광고</h3><label>노출<input type="number" min="0" step="1" id="clBi" placeholder="0"></label><label>클릭<input type="number" min="0" step="1" id="clBc" placeholder="0"></label><label>전환<input type="number" min="0" step="1" id="clBo" placeholder="0"></label></div>
 </div>
 <div class="cl-actions"><button type="button" class="cl-primary" id="clCalc">실측 CTR · CVR 비교</button><button type="button" id="clClear">초기화</button></div>
 <p id="clResult" class="cl-result" role="status">입력 후 비교하세요. 가상의 구매 점수는 산출하지 않습니다.</p>
 </div>
</div>`;
const board=$('boardroom');
if(!board)return;
board.after(section);
const nav=document.querySelector('.nav button[data-page="boardroom"]');
if(!nav)return;
const tab=document.createElement('button');
tab.type='button';tab.dataset.page='customerLab';
tab.innerHTML='<span class="navicon"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2.5"/><circle cx="12" cy="5" r="2.5"/><circle cx="12" cy="19" r="2.5"/><circle cx="20" cy="12" r="2.5"/><path d="m7 10 3-3m-3 7 3 3m4-10 4 3m-4 7 4-3"/></svg></span><span>AI Customer Lab</span>';
nav.after(tab);tab.onclick=()=>{go('customerLab');document.querySelector('main').scrollTop=0;syncReport();};
const option=(v,t)=>new Option(t,v);
function fillSelect(id,type,empty){const s=$(id);s.replaceChildren(option('',empty),...Object.values(nodes).filter(n=>n.type===type).map(n=>option(n.id,n.label)));}
fillSelect('clPersona','persona','전체 페르소나');
fillSelect('clProduct','product','전체 상품군');
for(const t of types){const span=document.createElement('span'),i=document.createElement('i');i.style.background=t.color;span.append(i,document.createTextNode(t.ko));$('clLegend').append(span);}
let focus='',routeId='',current=[],selectedResult='';
function svg(tag,attrs,parent,text){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;if(parent)parent.append(e);return e;}
function visiblePaths(){return paths.filter(p=>(!$('clPersona').value||p.ids.includes($('clPersona').value))&&(!$('clProduct').value||p.ids.includes($('clProduct').value))&&(!focus||p.ids.includes(focus)));}
function selectNode(id){focus=focus===id?'':id;render();}
function draw(ps){
 const root=$('clSvg');root.replaceChildren();
 const cols=types.map(t=>Object.values(nodes).filter(n=>n.type===t.key&&ps.some(p=>p.ids.includes(n.id))));
 const maxRows=Math.max(1,...cols.map(c=>c.length)),H=Math.max(180,70+maxRows*52),W=1060,cw=212,bw=176,bh=34;
 root.setAttribute('viewBox','0 0 '+W+' '+H);root.style.height='auto';
 const pos={};
 for(let i=0;i<types.length;i++){
  const t=types[i],x=i*cw+18;
  svg('text',{x:x+bw/2,y:24,'text-anchor':'middle',fill:t.color,'font-size':13,'font-weight':800},root,t.name);
  svg('text',{x:x+bw/2,y:42,'text-anchor':'middle',fill:'#60758c','font-size':11},root,t.ko);
  const c=cols[i],gap=(H-66)/Math.max(c.length,1);
  c.forEach((n,j)=>pos[n.id]={x,y:54+gap*(j+.5)-bh/2});
 }
 const seen=new Set();
 for(const p of ps)for(let i=0;i<p.ids.length-1;i++){
  const a=p.ids[i],b=p.ids[i+1],k=a+'>'+b;if(seen.has(k))continue;seen.add(k);
  const m=pos[a],n=pos[b],x1=m.x+bw,x2=n.x,y1=m.y+bh/2,y2=n.y+bh/2,mid=(x1+x2)/2;
  const edge=svg('path',{d:'M'+x1+' '+y1+' C'+mid+' '+y1+' '+mid+' '+y2+' '+x2+' '+y2,fill:'none',stroke:focus?'#6b91a9':'#9cb0c2','stroke-width':1.6,opacity:focus?.9:.55},root);
  svg('title',{},edge,nodes[a].label+' → '+nodes[b].label+' · 가설');
 }
 for(const c of cols)for(const n of c){
  const t=types[byType[n.type]],p=pos[n.id],isFocus=focus===n.id;
  const g=svg('g',{transform:'translate('+p.x+' '+p.y+')',role:'button',tabindex:'0','aria-label':n.label,'aria-pressed':isFocus?'true':'false','data-node':n.id},root);
  svg('rect',{width:bw,height:bh,rx:9,fill:isFocus?t.color:t.fill,stroke:t.color,'stroke-width':isFocus?2.5:1.15},g);
  svg('text',{x:bw/2,y:bh/2+4.5,'text-anchor':'middle',fill:isFocus?'#ffffff':'#20374d','font-size':12.5,'font-weight':isFocus?750:600,'pointer-events':'none'},g,n.label);
  svg('title',{},g,n.description);g.onclick=()=>selectNode(n.id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectNode(n.id);root.querySelector('[data-node="'+n.id+'"]')?.focus();}};
 }
 if(!ps.length)svg('text',{x:W/2,y:108,'text-anchor':'middle',fill:'#935a22','font-size':17,'font-weight':700},root,'선택 조건을 만족하는 가설 경로가 없습니다.');
}
function clearTrial(){for(const k of ['Ai','Ac','Ao','Bi','Bc','Bo'])$('cl'+k).value='';selectedResult='';$('clResult').textContent='입력 후 비교하세요. 가상의 구매 점수는 산출하지 않습니다.';}
function chooseRoute(id){
 if(routeId!==id)clearTrial();
 routeId=id;
 const p=current.find(x=>x.id===id),path=$('clPath'),plan=$('clPlan');
 path.replaceChildren();plan.replaceChildren();
 $('clBoard').disabled=!p;
 if(!p){plan.textContent='전체 연결 보기 또는 다른 조건을 선택하세요.';return;}
 p.ids.forEach((id,i)=>{
  if(i){const s=document.createElement('span');s.textContent='→';path.append(s);}
  const n=nodes[id],t=types[byType[n.type]],b=document.createElement('button');b.type='button';b.textContent=n.label;b.style.background=t.fill;b.style.color=t.color;b.onclick=()=>selectNode(id);path.append(b);
 });
 const h=document.createElement('h3');h.textContent='검증할 광고 변경';
 const body=document.createElement('p');body.textContent=nodes[p.ids[4]].description;
 const k=document.createElement('p');k.className='cl-muted';k.textContent='한 번에 한 가지 요소를 변경하고, 동일 조건에서 CTR(클릭/노출), CVR(전환/클릭)을 비교합니다. 실제 고객 유형은 추가 조사 필요.';
 plan.append(h,body,k);
 $('clActionStatus').textContent='실제 광고나 상품은 변경하지 않습니다.';
}
function render(){
 current=visiblePaths();
 $('clNP').textContent=String(Object.values(nodes).filter(n=>n.type==='persona').length)+'종';
 $('clNG').textContent=String(Object.values(nodes).filter(n=>n.type==='product').length)+'종';
 $('clNH').textContent=current.length+' / '+paths.length;
 draw(current);
 const selection=$('clSelection');selection.replaceChildren();
 const b=document.createElement('b');b.textContent=focus?nodes[focus].label:'전체 연결 가설';
 const p=document.createElement('p');p.textContent=focus?nodes[focus].description+' · 연결 경로 '+current.length+'개. 다시 클릭하면 노드 선택을 해제합니다.':current.length+'개 경로를 표시합니다. 관심 노드를 클릭하거나 소비자·상품 필터로 탐색하세요.';
 selection.append(b,p);
 const r=$('clRouteSelect');const old=routeId;
 r.replaceChildren(...current.map(p=>option(p.id,p.id.toUpperCase()+' · '+nodes[p.ids[0]].label+' → '+nodes[p.ids[3]].label+' / '+nodes[p.ids[4]].label)));
 if(!current.length)r.append(option('','해당 경로 없음'));
 r.value=current.some(p=>p.id===old)?old:current[0]?.id||'';
 chooseRoute(r.value);
}
$('clPersona').onchange=$('clProduct').onchange=()=>{focus='';render();};
$('clReset').onclick=()=>{focus='';$('clPersona').value='';$('clProduct').value='';render();};
$('clRouteSelect').onchange=e=>chooseRoute(e.target.value);
function syncReport(){
 const R=window.GR1FinalReport;
 if(!R){$('clEvidence').textContent='최종보고서 데이터가 불러와지지 않았습니다. 페르소나별 실측 데이터도 없습니다.';return;}
 if(Number.isFinite(R.salesUnits))$('clSales').textContent=R.salesUnits+'개';
 $('clSaleMeta').textContent=R.updatedAt||'최종보고서 스냅샷';
 const a=R.ads;
 $('clEvidence').textContent='보고서 저장값 · '+(R.updatedAt||'')+' · 기준 결제 '+R.grossPayments+'건 / 환불 '+R.refunds+'건 / 최종 판매 '+R.salesUnits+'개'+(a?' · 검색광고 '+a.period+' '+a.impressions.toLocaleString('ko-KR')+'노출 / '+a.clicks+'클릭 / '+a.conversions+'전환':'')+' · 페르소나별 전환, 유입 기여 및 구매 원인은 미측정.';
}
$('clBoard').onclick=()=>{
 const p=current.find(x=>x.id===routeId),topic=$('brTopic');if(!p||!topic)return;
 const n=p.ids.map(id=>nodes[id].label);
 if($('brRun')?.disabled){$('clActionStatus').textContent='현재 Boardroom 회의가 진행 중입니다. 종료 후 다시 전달하세요.';return;}
 const prefix='[Customer Lab · 미검증 가설] '+n.join(' → ')+' | 실험 타당성·예산·중단 KPI 검토';
 topic.value=(prefix+(selectedResult?' | '+selectedResult:'')).slice(0,220);
 topic.dispatchEvent(new Event('input',{bubbles:true}));
 $('clActionStatus').textContent='선택 경로를 회의 안건으로 전달했습니다. 회의 시작은 직접 승인하세요.';
 go('boardroom');document.querySelector('main').scrollTop=0;topic.focus();
};
$('clProfit').onclick=()=>{go('profitSim');document.querySelector('main').scrollTop=0;};
$('clClear').onclick=clearTrial;
$('clCalc').onclick=()=>{
 const read=prefix=>['i','c','o'].map(k=>{const v=$('cl'+prefix+k).value;return v===''?NaN:Number(v);});
 const A=read('A'),B=read('B'),valid=a=>a.every(v=>Number.isSafeInteger(v)&&v>=0)&&a[0]>=a[1]&&a[1]>=a[2];
 if(!routeId||!valid(A)||!valid(B)){selectedResult='';$('clResult').textContent='가설을 선택하고 A/B 모두 음이 아닌 정수로 입력하세요. 노출 ≥ 클릭 ≥ 전환이어야 합니다.';return;}
 const rates=a=>[a[0]?100*a[1]/a[0]:null,a[1]?100*a[2]/a[1]:null],a=rates(A),b=rates(B),fmt=v=>v===null?'산출 불가':v.toFixed(2)+'%',delta=(x,y)=>x===null||y===null?'산출 불가':(y-x>=0?'+':'')+(y-x).toFixed(2)+'%p';
 selectedResult='입력 실측 CTR '+fmt(a[0])+'→'+fmt(b[0])+', CVR '+fmt(a[1])+'→'+fmt(b[1])+' (유의성 미검증)';
 $('clResult').textContent='A: CTR '+fmt(a[0])+' · CVR '+fmt(a[1])+'\nB: CTR '+fmt(b[0])+' · CVR '+fmt(b[1])+'\n차이: CTR '+delta(a[0],b[0])+' · CVR '+delta(a[1],b[1])+'\n입력값에 한한 기술 통계이며, 인과효과·통계적 유의성은 검증되지 않았습니다.';
};
for(const k of ['Ai','Ac','Ao','Bi','Bc','Bo'])$('cl'+k).oninput=()=>{selectedResult='';$('clResult').textContent='입력값이 변경되었습니다. 다시 비교하세요.';};
render();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',syncReport,{once:true});else syncReport();
if(location.hash==='#customerLab')tab.click();
})();
