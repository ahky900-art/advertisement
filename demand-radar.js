/* Demand Radar — planning heuristics, not a trained demand forecast. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = n => Math.round(n).toLocaleString('ko-KR');
  const number = v => v === null || v === undefined || String(v).trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v);
  const limit = (n,lo,hi) => Math.min(hi,Math.max(lo,n));
  const dateKST = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const distance = (a,b) => Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000);
  const opportunities = [
    {id:'season',name:'제철 미식 수요',routes:[8,9],keys:['제철','햇과메기','풍미','꽁치과메기','청어과메기','구룡포','해풍','건조','꽁치는'],ad:['제철 과메기','햇과메기','청어과메기','꽁치과메기','구룡포'],keyword:'구룡포 과메기, 햇과메기, 청어 과메기, 꽁치 과메기',content:'구룡포 과메기의 제철 풍미와 쌈 조합을 비교하는 릴스',group:'과메기',timing:'11~2월 제철 캠페인',when:(m,d,w)=>m===11||m===12||m<=2?30:8,weather:t=>t<=5?10:t<=12?5:0},
    {id:'party',name:'연말·가족 모임',routes:[5,4],keys:['가족','모임','홈파티','연말','야채세트','20미','한상'],ad:['야채세트','20미','모임','가족','홈파티','연말'],keyword:'과메기 야채세트, 과메기 20미, 연말 안주',content:'인원별 과메기 구성과 연말 한상 차림을 소개하는 캐러셀',group:'과메기 야채세트',timing:'12월 연말, 주말 가족 식사',when:(m,d,w)=>m===12&&d>=15?30:m===1&&d<=7?26:w===0||w>=5?23:12,weather:t=>t<=5?7:3},
    {id:'solo',name:'1인 혼술·소량식',routes:[0,1],keys:['혼술','1인','도시락','소량','혼밥','미니'],ad:['혼술','1인','도시락','소량','미니'],keyword:'과메기 혼술, 과메기 도시락, 과메기 소량',content:'혼자 먹기 부담 없는 과메기 도시락 구성 비교',group:'과메기 도시락',timing:'상시, 금~일 저녁 식사 가설',when:(m,d,w)=>w===0||w>=5?26:18,weather:t=>t<=5?7:3},
    {id:'first',name:'첫 구매·입문 수요',routes:[2,3],keys:['처음','입문','먹는법','먹는 법','체험','가이드','쌈','어떤 조합','먹어야'],ad:['체험','입문','먹는법','먹는 법','소량팩'],keyword:'과메기 먹는 법, 과메기 처음, 과메기 체험팩',content:'과메기 처음 먹는 사람이 궁금한 쌈 순서와 분량 안내',group:'과메기',timing:'11~2월 신규 입문 콘텐츠 가설',when:(m,d,w)=>m===11||m===12||m<=2?25:15,weather:t=>t<=5?6:2},
    {id:'camp',name:'캠핑·야외 활동',routes:[6,7],keys:['캠핑','야외','진공포장','휴대','분할포장'],ad:['캠핑','야외','진공','휴대'],keyword:'캠핑 과메기, 진공포장 과메기, 캠핑 안주',content:'야외 식사에 필요한 구성·포장 조건과 보관 안내',group:'과메기 도시락',timing:'봄·가을 및 주말 캠핑 가설',when:(m,d,w)=>[3,4,5,9,10,11].includes(m)?(w===0||w>=5?30:24):(w===0||w>=5?16:8),weather:t=>t>=10&&t<=24?10:t<0?0:3},
    {id:'snack',name:'간식·커피 교차 수요',routes:[10,11],keys:['커피','스낵','간식','크리스피','견과','후식'],ad:['커피','스낵','간식','크리스피','견과'],keyword:'과메기 외 간식, 스낵 커피 세트, 커피 소량팩',content:'커피와 간식을 조합한 휴식 시간 콘텐츠',group:'스낵류',timing:'상시, 평일 간식 가설',when:(m,d,w)=>w>=1&&w<=5?24:18,weather:t=>t<=5?6:3}
  ];
  const matches=(v,keys)=>keys.some(k=>String(v||'').toLowerCase().replace(/\s/g,'').includes(k.toLowerCase().replace(/\s/g,'')));
  const markup = `
  <style>
  #demandRadar{color:#18364a;line-height:1.55}
  #demandRadar *{box-sizing:border-box}
  #demandRadar h1{font-size:29px;margin:0 0 6px}#demandRadar h2{font-size:17px;margin:0 0 9px}#demandRadar h3{font-size:14px;margin:0 0 5px}
  #demandRadar p{margin:6px 0 10px}#demandRadar small,#demandRadar .dr-note{font-size:12px;color:#536879}
  #demandRadar .dr-hero{background:linear-gradient(120deg,#102d3d,#0d5f60);color:white;padding:25px;border-radius:15px;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}
  #demandRadar .dr-hero p,#demandRadar .dr-hero small{color:#d7eeed}
  #demandRadar .dr-rings{width:116px;height:116px;flex:none;display:grid;place-items:center;border:1px solid #b6e5da70;border-radius:99px;box-shadow:inset 0 0 0 18px #ffffff0a,inset 0 0 0 38px #ffffff0e;font-size:26px;font-weight:800}
  #demandRadar .dr-rings span{font-size:11px;display:block;text-align:center;font-weight:500;color:#d7eeed}
  #demandRadar .dr-card{background:white;border:1px solid #dae5ea;border-radius:13px;padding:16px;min-width:0;margin-top:12px}
  #demandRadar .dr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr));gap:12px}
  #demandRadar .dr-metric{padding:15px 14px;background:white;border:1px solid #dae5ea;border-radius:12px;min-width:0}
  #demandRadar .dr-metric strong{display:block;font-size:21px;line-height:1.3;margin-top:4px;overflow-wrap:anywhere;color:#105e60}
  #demandRadar .dr-two{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:12px}
  #demandRadar label{display:block;font-size:12px;font-weight:700;min-width:0}
  #demandRadar input,#demandRadar select,#demandRadar textarea{font:inherit;color:#18364a;background:#fff;border:1px solid #bfd0d8;border-radius:7px;padding:9px;margin-top:5px;width:100%;max-width:100%;min-width:0}
  #demandRadar button{font:inherit;font-weight:650;background:#086d69;border:1px solid #086d69;border-radius:7px;color:white;padding:8px 12px;cursor:pointer}
  #demandRadar button.dr-secondary{background:white;color:#086d69}
  #demandRadar button:disabled{opacity:.55;cursor:not-allowed}
  #demandRadar button:focus-visible,#demandRadar input:focus-visible,#demandRadar select:focus-visible{outline:3px solid #b6d9fd;outline-offset:2px}
  #demandRadar .dr-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 4px}
  #demandRadar .dr-list{display:grid;gap:8px}
  #demandRadar .dr-option{display:grid;grid-template-columns:minmax(120px,1fr) minmax(90px,1.2fr) 70px;gap:10px;align-items:center;text-align:left;width:100%;color:#18364a;padding:11px;background:#fff;border:1px solid #dbe5e9;border-radius:9px;cursor:pointer;font-weight:400}
  #demandRadar .dr-option[aria-pressed=true]{background:#e9f7f3;border-color:#0c8276;box-shadow:inset 3px 0 #0c8276}
  #demandRadar .dr-option b{display:block;font-size:13px}#demandRadar .dr-option small{display:block;font-size:11px}
  #demandRadar .dr-bar{display:flex;overflow:hidden;background:#e9eff1;height:10px;border-radius:5px}
  #demandRadar .dr-bar i{height:100%;display:block;flex:none}
  #demandRadar .dr-score{text-align:right;font-weight:800;font-size:18px;color:#105e60;font-variant-numeric:tabular-nums}
  #demandRadar .dr-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:11px;margin:10px 0}
  #demandRadar .dr-legend i{width:9px;height:9px;display:inline-block;border-radius:2px;margin-right:4px}
  #demandRadar .dr-path{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:12px 0}
  #demandRadar .dr-path span{background:#edf3f5;border-radius:6px;padding:6px 9px;font-size:12px;font-weight:700}
  #demandRadar .dr-path span:nth-of-type(4){background:#ffebd7;color:#914d0a}
  #demandRadar .dr-source{border-top:1px solid #e5edf1;padding:9px 0;overflow-wrap:anywhere}
  #demandRadar .dr-source:first-child{border-top:0}
  #demandRadar .dr-source b{display:block}#demandRadar .dr-source small{display:block}
  #demandRadar .dr-result{background:#edf8f4;border-left:4px solid #0c8276;border-radius:6px;padding:12px;color:#0e615a;font-size:16px;font-weight:800}
  #demandRadar .dr-notice{background:#fffaec;color:#735219;border:1px solid #e9dcb9;padding:10px;border-radius:8px;font-size:12px}
  #demandRadar summary{cursor:pointer;font-weight:700}
  @media(max-width:950px){#demandRadar .dr-two{grid-template-columns:1fr}#demandRadar .dr-hero{padding:18px}}
  @media(max-width:450px){#demandRadar .dr-rings{display:none}#demandRadar .dr-option{grid-template-columns:minmax(100px,1fr) minmax(60px,.7fr) 46px;gap:5px}#demandRadar .dr-score{font-size:15px}}
  </style>
  <header class="dr-hero"><div><h1>Demand Radar · 수요 레이더</h1><p>수요가 생길 상황을 먼저 찾고, 실제 채널 반응으로 상품 개선 가설을 검증합니다.</p><small>시장 타이밍 → 검색광고·SNS 신호 → Customer Lab → Mystery Shopper → 실험·콘텐츠</small></div><div class="dr-rings"><div id="drHeroScore">—<span>최고 우선순위</span></div></div></header>
  <div class="dr-card">
    <h2>시장 상황 설정</h2>
    <div class="dr-grid">
      <label>판매 목표 지역<select id="drRegion"><option>전국</option><option>서울·수도권</option><option selected>포항·경북</option><option>부산·경남</option><option>대구</option><option>기타 지역</option></select></label>
      <label>캠페인 예정일<input type="date" id="drDate"></label>
      <label>예정일 예상 기온 (°C · 자동)<input id="drTemp" type="number" readonly placeholder="조회 중 / 미확인"></label>
    </div>
    <p class="dr-note">캘린더·기온은 사전 정의한 타이밍 가설입니다. 지역과 기온은 캠페인 계획용이며 광고/Instagram 전체 계정 데이터를 지역별 수요로 해석하지 않습니다. 기온은 <a href="https://www.met.no/en" target="_blank" rel="noopener noreferrer">MET Norway</a> 예보(대표도시의 정오 또는 가까운 예보 시각, CC BY 4.0)를 자동 조회합니다. 전국·기타 지역은 기온 점수 제외. <span id="drWeatherStatus" aria-live="polite"></span></p>
    <div class="dr-actions"><button type="button" id="drRefresh">광고·기온·검색 추세 새로고침</button><button type="button" class="dr-secondary" id="drToday">오늘 기준</button></div>
    <p id="drSources" class="dr-note" aria-live="polite"></p>
  </div>
  <div class="dr-grid" id="drKpis" style="margin-top:12px"></div>
  <div class="dr-two">
    <div class="dr-card"><h2>잠재 수요 우선순위</h2><p class="dr-note">점수는 검증 순서용 휴리스틱입니다. 시장 규모나 구매 확률이 아닙니다. 클릭으로 대응 경로를 선택합니다.</p>
      <div class="dr-legend"><span><i style="background:#116b69"></i>타이밍 40점</span><span><i style="background:#347bcc"></i>광고 25점</span><span><i style="background:#9a6bba"></i>Instagram 조회수 20점</span><span><i style="background:#d39b31"></i>검색 추세 15점</span></div>
      <div id="drList" class="dr-list" aria-label="잠재 수요 순위"></div>
      <p class="dr-note">회색은 확인되지 않았거나 점수를 얻지 못한 영역입니다. 미확인을 관측 0으로 표시하지 않습니다.</p>
    </div>
    <div class="dr-card"><h2>선택 수요의 근거</h2><h3 id="drName"></h3><div id="drEvidence"></div>
      <label>네이버 검색 추세 변화율 (% · 자동)<input type="number" id="drTrend" readonly placeholder="조회 중 / 미확인"></label>
      <p class="dr-note"><a href="https://datalab.naver.com/" target="_blank" rel="noopener noreferrer">네이버 데이터랩</a>의 동일 키워드 직전 7일 대비 최근 7일 평균 상대 검색지수 변화율. 최신 집계 지연을 고려해 이틀 전까지 비교합니다. <span id="drTrendStatus" aria-live="polite"></span></p>
      <div id="drKeywords" class="dr-notice"></div>
    </div>
  </div>
  <div class="dr-card"><h2>수요 → 상품 다변화 → 검증</h2>
    <label>Customer Lab 대응 경로<select id="drRoute"></select></label>
    <div class="dr-path" id="drPath"></div><p id="drReview" class="dr-note"></p><p id="drTest"></p>
    <div class="dr-grid">
      <label>대상 방문 수 (가정)<input id="drN" type="number" min="0" step="1"></label>
      <label>기존 구매율 (%)<input id="drA" type="number" min="0" max="100" step="0.01"></label>
      <label>시험 구매율 (%)<input id="drB" type="number" min="0" max="100" step="0.01"></label>
      <label>시험 객단가 (원)<input id="drP" type="number" min="0" step="1"></label>
    </div>
    <p class="dr-result" id="drResult" aria-live="polite"></p>
    <p class="dr-note">Mystery Shopper와 Customer Lab에 연결되는 실험 가정값입니다. 초기값은 가상 예시이며 실제 수요·매출이 아닙니다. 방문 수 × (시험 구매율 − 기존 구매율) ÷ 100 × 객단가. 상품 대체·비용은 제외합니다. 중복 고객/경로 매출은 합산하지 않습니다.</p>
    <div class="dr-actions">
      <button id="drOntology">온톨로지 열기 →</button><button id="drMystery" class="dr-secondary">Mystery Shopper 평가 →</button>
      <button id="drBoard" class="dr-secondary">Boardroom 검토 안건 →</button><button id="drProfit" class="dr-secondary">광고 손익 시험 →</button><button id="drContent" class="dr-secondary">콘텐츠 제작 초안 →</button><button id="drMechanism" class="dr-secondary">상품 메뉴 설계 →</button>
      <button type="button" class="dr-secondary" id="drAds">광고 분석 원본 →</button>
    </div>
    <p id="drActionNotice" class="dr-note" aria-live="polite"></p>
  </div>
  <div class="dr-card"><details><summary>점수 산정 기준 및 한계</summary><p>타이밍 = 시장 캘린더 0~30점 + 자동 예보 기온 적합도 0~10점. 광고 = 이름에 수요 키워드가 포함된 광고그룹의 최근 30일 클릭수에 대해 min(25, round(5 × log₂(1+클릭수))). 기간 종료일이 조회 기준 7일 이내인 경우만 반영합니다. 광고 예산에 영향을 받으므로 자연검색 수요로 해석할 수 없습니다.</p><p>Instagram = 최근 30일 게시물 중 키워드가 매칭되는 조회수 합계 V: min(20, round(20 × ln(1+V) / ln(1001))). 1,000회에서 만점; 최근 조회 스냅샷(14일 이내)만 반영. 게시물별 누적 조회수이며 순수 사용자 수가 아닙니다. 동일 게시물이 여러 수요에 매칭될 수 있습니다. 검색 추세 = 네이버 자동 조회 증가율의 양수 부분 × 0.3, 최대 15점(50% 증가 시 만점). 음수 및 0은 0점이며 미확인은 배점 제외입니다.</p><p>가산 방식은 시장 타이밍 및 최근 반응이 모두 뒷받침되는 수요를 우선 검증하기 위한 규칙입니다. 학습·교정된 예측 모델이 아니며 계정 데이터 빈도, 키워드 오분류, 소수 표본, 오래된 스냅샷의 영향을 받습니다. 지역별 실구매·검색 데이터가 없으면 지역별 매출은 추정하지 않습니다. 자동 입찰·게시·발주는 없습니다.</p></details></div>`;
  function init(bridge) {
    const root=$('demandRadar'); if(!root||!bridge||root.dataset.ready)return;
    root.dataset.ready='1'; root.setAttribute('data-lang-skip',''); root.innerHTML=markup;
    let selected=0, selection=opportunities.map(o=>o.routes[0]), ranked=[];
    let weatherState={status:"idle"}, trendsState={status:"idle"}, weatherSeq=0, trendSeq=0, started=false, lastRefresh=0;
    const regions={"서울·수도권":"seoul","포항·경북":"pohang","부산·경남":"busan","대구":"daegu"};
    const weatherCache=new Map();
    const apiBase=typeof LOCAL_AGENT_API==="string"?LOCAL_AGENT_API:"https://guamegi-ai-sales-agent-api.onrender.com";
    $("drRegion").value="포항·경북";
    const today=dateKST(); $("drDate").value=today;
    const inputs=['drN','drA','drB','drP'].map($);
    const o=()=>opportunities[selected], route=()=>selection[selected];
    const adData=()=>window.__demandRadarAds||{status:'loading'};
    const igRows=()=>Array.isArray(window.INSTAGRAM_MEDIA)?window.INSTAGRAM_MEDIA:[];
    function igSnapshotDate(){return String(window.INSTAGRAM_SNAPSHOT_DATE||'').slice(0,10);}
    async function getSignal(path) {
      const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),75000);
      try {
        const res=await fetch(apiBase+"/data/demand-radar/"+path,{signal:controller.signal,cache:"no-store"});
        if(!res.ok) return {status:"upstream_error",http_status:res.status};
        return await res.json();
      } catch(e) {return {status:"upstream_error"};} finally {clearTimeout(timer);}
    }
    function statusText(s) {return ({idle:"조회 대기",loading:"자동 조회 중",ok:"자동 조회 완료",not_configured:"API 인증 미설정",upstream_error:"API 응답 실패",unsupported_region:"대표도시 선택 필요",insufficient_data:"14일 관측값 부족",zero_baseline:"직전 7일 지수 0 · 증가율 계산 불가"})[s]||"미확인";}
    function weatherValue() {
      const day=$("drDate").value||today;
      return weatherState.status==="ok"?weatherState.days?.[day]:null;
    }
    function syncWeather() {
      const p=weatherValue();$("drTemp").value=p?.temperature??"";
      $("drWeatherStatus").textContent=p?weatherState.city+" "+p.local_time+" KST 예보 · "+(weatherState.updated_at||weatherState.fetched_at||"").slice(0,10):statusText(weatherState.status)+(weatherState.status==="ok"?" · 선택일 예보 없음":"");
    }
    async function refreshWeather(force=false) {
      const seq=++weatherSeq, region=regions[$("drRegion").value];
      if(!region){weatherState={status:"unsupported_region"};syncWeather();renderRanking();return;}
      const cached=weatherCache.get(region);
      if(!force&&cached&&Date.now()-cached.at<3600000){weatherState=cached.data;syncWeather();renderRanking();return;}
      weatherState={status:"loading"};syncWeather();renderRanking();
      const result=await getSignal("weather?region="+encodeURIComponent(region));
      if(result.status==="ok")weatherCache.set(region,{data:result,at:Date.now()});
      if(seq!==weatherSeq)return;
      weatherState=result;syncWeather();renderRanking();
    }
    async function refreshTrends() {
      const seq=++trendSeq;trendsState={status:"loading"};renderRanking();
      const result=await getSignal("trends");
      if(seq!==trendSeq)return;
      trendsState=result;renderRanking();
    }
    function refreshSignals(force=false) {
      if(!force&&started&&Date.now()-lastRefresh<3600000)return;
      started=true;lastRefresh=Date.now();
      refreshWeather(force);refreshTrends();
    }
    function evidence(op) {
      const day=$('drDate').value||today, dt=new Date(day+'T12:00:00Z'),m=dt.getUTCMonth()+1,d=dt.getUTCDate(),w=dt.getUTCDay();
      const temp=number(weatherValue()?.temperature), season=op.when(m,d,w), weather=temp===null?null:op.weather(temp);
      const ad=adData(), groupMap=new Map((ad.groups||[]).map(g=>[String(g.id),g]));
      const adMatches=(ad.status==='ok'?(ad.stats||[]):[]).filter(s=>matches(groupMap.get(String(s.id))?.name||s.name,op.ad)&&number(s.clkCnt)!==null&&Number(s.clkCnt)>=0);
      const adTotal=adMatches.length?adMatches.reduce((n,s)=>n+Number(s.clkCnt),0):null;
      const daysAd=distance(today,ad.until||''), adFresh=Number.isFinite(daysAd)&&daysAd>=0&&daysAd<=7;
      const ads=adTotal!==null&&adFresh?limit(Math.round(5*Math.log2(1+adTotal)),0,25):null;
      const ig=Array.from(new Map(igRows().filter(p=>{const age=distance(today,String(p.date||'').slice(0,10));return age>=0&&age<30&&matches(p.caption,op.keys)&&number(p.views)!==null&&Number(p.views)>=0;}).map(p=>[p.id||p.url,p])).values());
      const igTotal=ig.length?ig.reduce((n,p)=>n+Number(p.views),0):null;
      const snap=igSnapshotDate(), igAge=distance(today,snap), igFresh=Number.isFinite(igAge)&&igAge>=0&&igAge<=14;
      const social=igTotal!==null&&igFresh?limit(Math.round(20*Math.log1p(igTotal)/Math.log1p(1000)),0,20):null;
      const t=trendsState.groups?.[op.id]||{}, tv=t.status==='ok'?number(t.change_pct):null, age=distance(today,String(trendsState.fetched_at||'').slice(0,10)), search=tv!==null&&tv>=-100&&Number.isFinite(age)&&age>=0&&age<=14?limit(Math.round(tv*.3),0,15):null;
      const parts=[season+(weather??0),ads,social,search], score=parts.reduce((n,x)=>n+(x??0),0);
      return {op,score,parts,season,weather,temp,ad,adMatches,adTotal,adFresh,ig,igTotal,snap,igFresh,t,tv,search,coverage:[ads,social,search].filter(v=>v!==null).length};
    }
    const colors=['#116b69','#347bcc','#9a6bba','#d39b31'];
    function renderRanking() {
      ranked=opportunities.map((p,i)=>({...evidence(p),i})).sort((a,b)=>b.score-a.score||b.coverage-a.coverage||a.i-b.i);
      const best=ranked[0], confirmed=ranked.filter(r=>r.coverage>0).length, rev=ranked.map(r=>bridge.scenario(selection[r.i])).filter(v=>bridge.valid(v)).map(v=>Number(v[0])*(Number(v[2])-Number(v[1]))/100*Number(v[3]));
      $('drHeroScore').innerHTML=best.score+'<span>최고 우선순위</span>';
      $('drKpis').innerHTML=[['우선 검증 수요',best.op.name],['최근 채널 근거 있음',confirmed+' / '+opportunities.length+'건'],['최대 개별 매출 변화 가정',rev.length?fmt(Math.max(...rev))+'원':'—'],['연결된 온톨로지',bridge.rows.length+'개 경로']].map(([k,v])=>'<div class="dr-metric"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('');
      const ad=adData(), snap=igSnapshotDate();
      const days=(ad.daily||[]).filter(x=>number(x.clkCnt)!==null&&Number(x.clkCnt)>=0);
      const paidClicks=days.length?days.reduce((n,x)=>n+Number(x.clkCnt),0):null;
      $('drSources').textContent='네이버 검색광고: '+(ad.status==='ok'?(ad.since+' ~ '+ad.until+' · 광고그룹 통계 '+ad.stats.length+'개 · 계정 집계 클릭 '+(paidClicks===null?'미확인':fmt(paidClicks)+'회 (수요별·지역별 클릭 아님)')):ad.status==='error'?'조회 실패 · 미확인':'조회 대기/진행 중')+'  |  Instagram 스냅샷: '+(snap||'조회일 미확인')+' · 게시물 '+igRows().length+'개 · 조회수 '+fmt(igRows().reduce((n,p)=>n+(number(p.views)??0),0))+'회 (Windsor 캐시)  |  검색 추세: '+statusText(trendsState.status)+'  |  채널 데이터는 지역별 실측 아님';
      // No hover or live animation; update only on selection, input or new data.
      const focusKey=document.activeElement?.closest?.('#drList button')?.dataset.op;
      $('drList').replaceChildren(...ranked.map(r=>{
        const btn=document.createElement('button');btn.type='button';btn.className='dr-option';btn.dataset.op=r.op.id;btn.setAttribute('aria-pressed',String(r.i===selected));
        btn.innerHTML='<div><b>'+esc(r.op.name)+'</b><small>'+esc(bridge.rows[selection[r.i]][4])+' · 근거 '+r.coverage+'/3</small></div><div><div class="dr-bar">'+r.parts.map((n,i)=>'<i style="width:'+(n??0)+'%;background:'+colors[i]+'"></i>').join('')+'</div><small>타이밍 '+r.parts[0]+' · 채널 '+(r.coverage?r.parts.slice(1).reduce((n,v)=>n+(v??0),0)+'점':'미확인')+'</small></div><div class="dr-score">'+r.score+'<small>/ 100</small></div>';
        btn.onclick=()=>setSelected(r.i);
        return btn;
      }));
      if(focusKey)$('drList').querySelector('[data-op='+focusKey+']')?.focus({preventScroll:true});
      renderEvidence();
    }
    function renderEvidence() {
      const r=evidence(o());
      $('drName').textContent=r.op.name+' · '+r.score+'점';
      const adText=r.adTotal===null?'키워드와 매칭되는 클릭 통계 없음 / 미확인':fmt(r.adTotal)+'클릭 · '+r.adMatches.length+'개 광고그룹 · '+(r.adFresh?'최근 집계':'기간이 오래되어 점수 제외');
      const socialText=r.igTotal===null?'키워드 매칭 게시물 조회수 미확인':r.ig.length+'개 게시물 · 조회수 '+fmt(r.igTotal)+'회 · '+(r.igFresh?'최근 스냅샷':'오래되었거나 조회일 미확인 · 점수 제외');
      const trendText=r.search===null?statusText(r.t.status||trendsState.status)+(r.t.http_status?' (HTTP '+r.t.http_status+')':''):(r.tv>0?'+':'')+r.tv+'% · '+trendsState.start+' ~ '+trendsState.end+' · 평균 지수 '+r.t.previous_mean+' → '+r.t.recent_mean;
      $('drTrend').value=r.tv??'';$('drTrendStatus').textContent=trendText;
      const rows=[
        ['캘린더 가설',r.op.timing+' · '+r.season+'/30점'],
        ['기온 가설',r.temp===null?'미확인 · 점수 보류':weatherState.city+' '+r.temp+'°C · '+weatherValue()?.local_time+' KST 예보 · '+r.weather+'/10점'],
        ['네이버 검색광고',adText+' · '+(r.parts[1]===null?'점수 미확인':r.parts[1]+'/25점')],
        ['Instagram 조회수',socialText+' · '+(r.parts[2]===null?'점수 미확인':r.parts[2]+'/20점')],
        ['검색 추세',trendText+' · '+(r.search===null?'점수 미확인':r.search+'/15점')]
      ];
      $('drEvidence').innerHTML=rows.map(([name,desc])=>'<div class="dr-source"><b>'+esc(name)+'</b><small>'+esc(desc)+'</small></div>').join('');
      $('drKeywords').textContent='검증 키워드 · '+r.op.keyword+' / 광고 매칭 그룹: '+(r.adMatches.map(s=>(r.ad.groups||[]).find(g=>String(g.id)===String(s.id))?.name||s.name||s.id).join(', ')||'미확인');
    }
    function readScenario(){return inputs.map(input=>input.value);}
    function renderScenario(){
      const i=route(), p=bridge.rows[i], rv=bridge.review(i);
      $('drRoute').replaceChildren(...o().routes.map(id=>new Option(bridge.rows[id][0]+' · '+bridge.rows[id][3]+' → '+bridge.rows[id][4],String(id))));
      $('drRoute').value=String(i);
      $('drPath').innerHTML=p.slice(0,6).map(v=>'<span>'+esc(v)+'</span>').join(' → ');
      $('drReview').textContent='Mystery Shopper 최근 가상 평가 · '+rv.status+' · '+rv.reason+' (실제 고객 아님)';
      $('drTest').textContent='검증 방법 · '+p[6];
      const v=bridge.scenario(i);inputs.forEach((input,j)=>input.value=v[j]??'');
      updateResult(false);
    }
    function updateResult(save){
      const v=readScenario(),valid=inputs.every(x=>x.validity.valid)&&bridge.valid(v);
      if(save&&valid)bridge.save(route(),v);
      const delta=valid?Number(v[0])*(Number(v[2])-Number(v[1]))/100:null;
      $('drResult').textContent=valid?'주문 변화 '+Number(delta.toFixed(2))+'건 · 추가 주문 매출 변화 '+fmt(delta*Number(v[3]))+'원 (가정)':'유효한 방문 수·0~100% 구매율·객단가를 입력하세요.';
      ['drOntology','drMystery','drBoard','drProfit','drContent'].forEach(id=>$(id).disabled=!valid);
      $('drProfit').disabled=!valid||Number(v[2])>10;
      $('drActionNotice').textContent=valid&&Number(v[2])>10?'광고 손익 시뮬레이터는 시험 CVR 0~10% 범위만 지원합니다.':'';
      return valid?v:null;
    }
    function setSelected(i){
      selected=i;
      renderRanking();renderScenario();
    }
    
    function move(page){go(page);document.querySelector('main').scrollTop=0;}
    $('drRegion').onchange=()=>refreshWeather();$('drDate').onchange=()=>{syncWeather();renderRanking()};
    $('drToday').onclick=()=>{$('drDate').value=dateKST();syncWeather();renderRanking()};
    $('drRefresh').onclick=()=>{loadNaverData();refreshSignals(true);renderRanking()};
    $('drRoute').onchange=()=>{selection[selected]=Number($('drRoute').value);renderScenario();renderRanking()};
    inputs.forEach(input=>{input.oninput=()=>{if(updateResult(true))renderRanking()}});
    $('drOntology').onclick=()=>{const v=updateResult(true);if(v)bridge.openOntology(route(),v)};
    $('drMystery').onclick=()=>{const v=updateResult(true);if(v)bridge.openMystery(route(),v)};
    $('drBoard').onclick=()=>{
      const v=updateResult(true);if(!v)return;const r=evidence(o()),p=bridge.rows[route()];
      $('brTopic').value=('수요 레이더 가설: '+r.op.name+' / '+$('drRegion').value+' '+$('drDate').value+' / '+r.score+'점, 최근 채널 근거 '+r.coverage+'/3. '+p[0]+' '+p[3]+' → '+p[4]+'. '+v[0]+'명, '+v[1]+'→'+v[2]+'%, '+v[3]+'원 가정. '+$('drResult').textContent+'. 대체매출·비용·공급 가능성 검토.').slice(0,220);
      move('boardroom');
    };
    $('drProfit').onclick=()=>{
      const v=updateResult(true);if(!v||Number(v[2])>10)return;const frame=document.querySelector('#profitSim iframe');
      const url=new URL(frame.getAttribute('src'),location.href);url.searchParams.set('radarCVR',v[2]);url.searchParams.set('v','20261221-radar');frame.src=url.href;move('profitSim');
    };
    $('drContent').onclick=()=>{
      const v=updateResult(true);if(!v)return;const p=bridge.rows[route()];
      if(['publishProductDescription','publishProductFacts','publishSelectedCaption','publishSocialFacts','publishMediaUrl','publishRepresentativeImageUrl','publishDetailImageUrls'].some(id=>$(id)?.value.trim())&&!confirm('콘텐츠 제작 화면의 기존 상품 설명·확인된 사실·최종 캡션을 새 기회 초안으로 교체할까요? 기존 게시 대기열은 바뀌지 않습니다.'))return;
      const group=o().id==='snack'&&route()===11?'커피류':o().group;
      $('publishProductGroup').value=group;
      $('publishProductDescription').value='[검증 전 상품 기획] '+p[4]+' / '+p[0]+' / '+p[3]+' 해결. 현재 상품: '+p[2]+'. 캠페인 상황: '+o().name+' '+$('drRegion').value+' '+$('drDate').value+'.';
      $('publishTargetCustomer').value=p[0];$('publishSocialBrief').value=o().content+' · 핵심 니즈: '+p[1]+' · '+p[4]+' 검증용 콘텐츠';
      ['publishProductFacts','publishSocialFacts','publishSelectedCaption','publishSalePrice','publishStockQuantity','publishMediaUrl','publishRepresentativeImageUrl','publishDetailImageUrls'].forEach(id=>{if($(id))$(id).value=''});
      ['publishBatchResults','publishProductCopyResult','publishImagePromptList'].forEach(id=>{if($(id))$(id).replaceChildren()});
      $('publishIntegrationStatus').textContent='수요 레이더 기획 초안 전달 완료 · 실제 상품 사실 및 가격·재고 확인 후 생성하세요. 자동 게시되지 않습니다.';
      move('publishing');
    };
    $('drMechanism').onclick=()=>bridge.openMechanism?.(route());
    window.DemandRadar.getSelection=()=>{const r=evidence(o());return {name:r.op.name,score:r.score,coverage:r.coverage,route:route(),region:$('drRegion').value,date:$('drDate').value,keyword:r.op.keyword};};
    $('drAds').onclick=()=>move('ads');
    window.addEventListener('demand-radar-ads',renderRanking);
    window.DemandRadar.openRoute=function(id){const i=opportunities.findIndex(op=>op.routes.includes(Number(id)));if(i<0)return;selection[i]=Number(id);setSelected(i);move('demandRadar')};
    window.DemandRadar.refresh=function(){renderRanking();renderScenario();refreshSignals()};
    setSelected(0);setSelected(ranked[0].i);
    if(location.hash==='#demandRadar'){setSelected(ranked[0].i);move('demandRadar')}
  }
  window.DemandRadar={init};
})();

