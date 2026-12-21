(()=>{
const el=id=>document.getElementById('br'+id), frame=document.querySelector('#profitSim iframe')
el('Key')?.closest('label')?.remove()
el('Run').textContent='전략회의 시작'
const select=document.createElement('select')
select.id='brProvider';select.setAttribute('aria-label','회의 실행 방식')
select.innerHTML='<option value="gemini">Gemini 자동 회의 (무료 할당량 내)</option><option value="plus">ChatGPT Plus 반자동 회의</option>'
const providerLabel=document.createElement('label');providerLabel.textContent='회의 실행 방식';providerLabel.append(select)
el('Topic').closest('label').before(providerLabel)
const panel=document.createElement('article');panel.hidden=true;panel.id='brManual';panel.style.display='none'
panel.innerHTML='<b>ChatGPT Plus 회의 요청</b><p>① 아래 요청문을 복사 → ChatGPT Plus에서 실행 → JSON 답변을 복사해 붙여넣기 → CEO 결정 표시</p><textarea id="brPrompt" readonly rows="7" aria-label="ChatGPT 회의 요청문"></textarea><p><button id="brCopy">요청문 복사</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT 열기 ↗</a></p><textarea id="brPaste" rows="8" aria-label="ChatGPT 회의 결과 붙여넣기" placeholder="응답 JSON 전체 붙여넣기"></textarea><button id="brImport">회의 결과 반영 및 CEO 알림</button>'
el('Log').before(panel)
const style=document.createElement('style');style.textContent='#brManual textarea{width:100%;padding:10px;border:1px solid #bfcfd8;border-radius:8px;resize:vertical;font:inherit}#brManual a{color:#006e68;font-weight:700}.main:has(#profitSim.active){max-width:none;padding:12px;min-width:0}#profitSim iframe{width:100%;max-width:none}#profitSim{min-width:0}#boardroom #brCEO[hidden]{display:none!important}';document.head.append(style)
el('Run').closest('article').querySelector('small').textContent='주문자 정보 없이 집계값과 가정만 전달합니다. Gemini는 1회 요청으로 6개 역할·8개 발언을 작성하며 무료 할당량 및 계정 설정에 따릅니다. Plus는 요청문 복사·응답 반영이 필요합니다. 실제 광고·발주는 변경되지 않습니다.'
const roles=['Muse · 마케팅','Pickle · 광고운영','Critic · 잠재고객 가설','Source · 구매','Ledger · 재무','Muse · 수정 제안','Pickle · 재반론','Judge · CEO']
const status=t=>el('Status').textContent=t
const fallback=document.createElement('div');fallback.id='brRecovery';fallback.hidden=true
fallback.style.cssText='margin-top:8px;display:none'
const reportButton=document.createElement('button'),plusButton=document.createElement('button')
reportButton.type=plusButton.type='button'
reportButton.textContent='최종보고서 기준으로 다시 실행'
plusButton.textContent='최종보고서 기반 Plus 요청문 생성'
fallback.append(reportButton,plusButton);el('Status').after(fallback)
function hideFallback(){fallback.hidden=true;fallback.style.display='none'}
function showFallback(){fallback.hidden=false;fallback.style.display='block'}
reportButton.onclick=()=>{el('Mode').selectedIndex=1;run(true)}
plusButton.onclick=()=>{el('Mode').selectedIndex=1;select.value='plus';select.onchange();run(true)}

const money=x=>Math.round(x).toLocaleString('ko')+'원'
let sim='',controller
frame.loading='eager'
frame.src='ad-profit.html?v=20261223-wide'
window.addEventListener('message',e=>{
 if(e.source!==frame.contentWindow)return
 if(e.data?.kind==='profit-height'&&Number.isFinite(e.data.height)){frame.style.height=Math.max(650,Math.min(6500,e.data.height))+'px';return}
 if(e.data?.kind!=='board-sim')return
 const {b,c,q,m,n,s,z,cl,k}=e.data
 sim=[b,c,q,m,n,s,z,cl,k].every(Number.isFinite)&&n>0?
 '예산 '+money(b)+' · CPC '+money(c)+' · CVR '+(100*q).toFixed(3)+'%\n건당 공헌이익 '+money(m)+' · '+n+'클릭 · 지출 '+money(s)+'\n예상 손익 '+money(z)+' · 본전 CVR '+(100*c/m).toFixed(2)+'%\n시뮬레이터 기준 입력 '+cl+'클릭 / '+k+'전환 (스토어 실적과 별개)':''
 el('Sim').textContent=sim||'유효한 예산과 전환 조건을 입력하세요.'
})
const ping=()=>frame.contentWindow.postMessage('board-read','*')
frame.addEventListener('load',ping);ping()
el('Edit').onclick=()=>go('profitSim')
el('Notify').onclick=async()=>status(window.Notification&&await Notification.requestPermission()==='granted'?'브라우저 알림 허용됨':'화면 알림만 사용합니다.')
el('Mode').onchange=()=>{hideFallback();el('Store').textContent='실적 새로고침 또는 회의 시작을 눌러주세요.'}
async function call(path,body){
 const isRead=path==='store'&&!body
 const attempts=isRead?2:1
 for(let attempt=0;attempt<attempts;attempt++){
   if(controller.signal.aborted)throw Error('중단됨')
   const local=new AbortController()
   const abort=()=>local.abort()
   controller.signal.addEventListener('abort',abort,{once:true})
   const timeout=setTimeout(abort,isRead?70000:95000)
   const warmup=setTimeout(()=>status(isRead?'스토어 서버 응답 대기 중 · Render 무료 서버는 시작에 시간이 걸릴 수 있습니다.':'Gemini 응답 대기 중'),8000)
   let r
   try{
     const options={method:body?'POST':'GET',signal:local.signal,cache:'no-store'}
     if(body){options.headers={'Content-Type':'application/json'};options.body=JSON.stringify(body)}
     r=await fetch(LOCAL_AGENT_API+'/boardroom/'+path,options)
     if(isRead&&[502,503,504].includes(r.status)&&attempt+1<attempts){
       status('스토어 응답 지연 · 읽기 전용 조회 한 번 재시도 중…');continue
     }
     const d=await r.json().catch(()=>({}))
     if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'회의 서버 오류 '+r.status)
     return d
   }catch(e){
     if(controller.signal.aborted)throw Error('중단됨')
     if(r&&!local.signal.aborted)throw e
     if(isRead&&attempt+1<attempts){
        status('스토어 서버 연결 지연 · 읽기 전용 조회 한 번 재시도 중…')
        continue
     }
     throw Error((isRead?'스토어':'Gemini')+(local.signal.aborted?' 응답 시간 초과':' 서버에 연결하지 못했습니다')+' · '+(isRead?'최종보고서 기준으로 진행할 수 있습니다.':'중복 API 호출 방지를 위해 자동 재시도하지 않습니다. Plus 모드로 계속할 수 있습니다.'))
   }finally{
      clearTimeout(timeout);clearTimeout(warmup);controller.signal.removeEventListener('abort',abort)
   }
 }
}
async function storeData(){
 el('Store').textContent='조회 중…'
 const snap=el('Mode').selectedIndex===1
 const d=snap?window.GR1FinalReport:await call('store')
 if(!Number.isFinite(d?.orders)||!Number.isFinite(snap?d.finalNetRevenue:d.payments))throw Error('실적 자료 없음')
 return el('Store').textContent=snap?'최종보고서 저장값 · 12.20 마감\n기준 결제 '+d.grossPayments+'건 / 환불 '+d.refunds+'건 · 기준 판매 '+(d.orders+d.bundleExtraUnits)+'개 + Sprint '+d.sprintSales+'개 = 최종 '+d.salesUnits+'개 · 순매출 '+money(d.finalNetRevenue):
 '네이버 · '+d.period+'\n유효 주문 '+d.orders+'건 · 상품 결제액 '+money(d.payments)+' (취소·반품 완료 제외)'
}
const toast=document.createElement('aside')
toast.id='brAlert';toast.hidden=true;toast.style.display='none';toast.setAttribute('role','alert');document.body.append(toast)
function show(text){
 toast.replaceChildren()
 const p=document.createElement('p');p.textContent='CEO 최종 결정 · 실행 전 검토\n'+text;toast.append(p)
 for(const name of ['회의 보기','닫기']){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{toast.hidden=true;toast.style.display='none';if(name==='회의 보기'){go('boardroom');el('CEO').scrollIntoView()}};toast.append(b)}
 toast.hidden=false;toast.style.display='block'
 try{if(window.Notification&&Notification.permission==='granted')new Notification('AI Boardroom · CEO 결정',{body:text.split('\n')[0].slice(0,90)})}catch{}
}
function lock(v){
 select.disabled=v
 for(const id of ['Mode','Sync','Run','Topic','Edit'])el(id).disabled=v
 el('Stop').disabled=!v
}
let manualContext=''
function validTurns(turns){return Array.isArray(turns)&&turns.length===8&&turns.every(t=>typeof t==='string'&&t.trim()&&t.length<=1800)}
function renderTurns(turns,model){
 if(!validTurns(turns))throw Error('8개 발언 문자열이 담긴 turns JSON을 확인하세요.')
 const log=el('Log'),ceo=el('CEO')
 for(const [step,role] of roles.entries()){
 const card=document.createElement('article'),title=document.createElement('b'),body=document.createElement('p')
 title.textContent=role+'　/　'+model;body.textContent=turns[step];card.append(title,body);log.append(card)
 if(step===7){ceo.replaceChildren(title.cloneNode(true),body.cloneNode(true));ceo.hidden=false;show(turns[step])}
 }
 status('회의 완료 · CEO 권고안 확인 필요')
}
function clearMeeting(){el('CEO').hidden=toast.hidden=true;toast.style.display='none';el('Log').replaceChildren()}
select.onchange=()=>{hideFallback();panel.hidden=true;panel.style.display='none';manualContext='';el('Run').textContent=select.value==='plus'?'Plus 회의 요청문 생성':'Gemini 전략회의 시작';status('회의 방식을 선택했습니다.')}
el('Run').textContent='Gemini 전략회의 시작'
el('Copy').onclick=async()=>{try{await navigator.clipboard.writeText(el('Prompt').value);status('요청문 복사 완료 · ChatGPT에서 붙여넣으세요.')}catch{el('Prompt').select();status('선택된 요청문을 Ctrl+C로 복사하세요.')}}
el('Import').onclick=()=>{try{
 if(!manualContext||select.value!=='plus')throw Error('회의 요청문을 먼저 생성하세요.')
 let raw=el('Paste').value.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')
 const turns=JSON.parse(raw).turns
 if(!validTurns(turns))throw Error('8개 발언 문자열이 담긴 turns JSON이 필요합니다.')
 clearMeeting();const info=document.createElement('article');info.style.whiteSpace='pre-line';info.textContent=manualContext;el('Log').append(info)
 renderTurns(turns,'ChatGPT Plus · 사용자 반영')
 }catch(e){status('결과 반영 실패 · '+e.message)}}
async function run(meeting){
 if(controller)return
 controller=new AbortController();lock(true);hideFallback()
 try{
 if(meeting){clearMeeting();panel.hidden=true;panel.style.display="none";manualContext=""}
 const topic=el('Topic').value.trim(),scenario=sim
 if(meeting&&(!topic||!scenario))throw Error('안건과 시뮬레이션 입력을 확인하세요.')
 status('실적 확인 중')
 const store=await storeData()
 if(!meeting)return status('실적 확인 완료')
 const R=window.GR1FinalReport
 const final=R?'\n최종보고서(12.20 마감): 판매 '+R.salesUnits+'개 · 기준 결제 '+R.grossPayments+'건/환불 '+R.refunds+'건 · Sprint +'+R.sprintSales+'개 · 순매출 '+money(R.finalNetRevenue)+' · 보고서 검색광고 '+R.ads.clicks+'클릭/'+R.ads.conversions+'전환 ('+R.ads.period+')':''
 const context=topic+'\n스토어 전체 · 개별 상품 성과 아님\n'+store+final+'\n시뮬레이션 가정\n'+scenario
 const log=el('Log'),ceo=el('CEO'),history=[]
 log.replaceChildren();ceo.hidden=toast.hidden=true
 const info=document.createElement('article');info.style.whiteSpace='pre-line';info.textContent='회의 시작 기준 · '+new Date().toLocaleString('ko')+'\n'+context;log.append(info)
 if(select.value==='plus'){
 manualContext=context
 el('Prompt').value='다음 실제 집계 및 가정으로 GPT 역할별 회의를 실시해줘. 가능하면 6개 에이전트를 생성해 독립 의견과 반론을 반영해. 역할 순서: '+roles.join(' → ')+'. 각 발언 한국어 2~3문장 300자 이내, 실제 실적과 광고 전환·가정을 구분. CEO는 최종 결정, 근거, 담당·기한, 재심 KPI를 작성. 외부 변경 금지. 대시보드 반영용으로 다른 문장 없이 다음 형태의 JSON 객체만 출력: {"turns":["발언1","발언2","발언3","발언4","발언5","발언6","발언7","CEO 결정"]}.\n\n'+context
 el('Paste').value='';panel.hidden=false;panel.style.display='block';status('Plus 요청문 준비 완료 · ChatGPT 응답을 붙여넣으세요.');return
 }
 status('Gemini 회의 생성 중 · 1회 요청으로 8개 발언 작성')
 const d=await call('gemini',{context});if(controller.signal.aborted)throw Error('중단됨')
 renderTurns(d.turns,d.model+' · Gemini 역할별 회의')
 }catch(e){
 if(el('Store').textContent==='조회 중…')el('Store').textContent='조회 미완료'
 status(controller.signal.aborted?'중단됨':e.message)
 if(!controller.signal.aborted)showFallback()
 }finally{controller=null;lock(false)}
}
el('Run').onclick=()=>run(true);el('Sync').onclick=()=>run(false);el('Stop').onclick=()=>controller?.abort()
status('Gemini 자동 또는 ChatGPT Plus 반자동 회의 선택')
if(location.hash==='#boardroom')go('boardroom')
})()