(()=>{
const el=id=>document.getElementById('br'+id), frame=document.querySelector('#profitSim iframe')
el('Key')?.closest('label')?.remove()
el('Run').textContent='전략회의 시작'
el('Run').closest('article').querySelector('small').textContent='주문자 정보 없이 집계값과 가정, 안건만 GPT에 전달합니다. 개인정보는 입력하지 마세요. 회의당 8개 발언 · 일시 제한 시 대체 GPT로 1회 재시도 · 서버당 시간당 48개 발언 한도 · 주문 집계 1분 캐시. 실제 광고와 발주는 변경되지 않습니다.'
const roles=['Muse · 마케팅','Pickle · 광고운영','Critic · 잠재고객 가설','Source · 구매','Ledger · 재무','Muse · 수정 제안','Pickle · 재반론','Judge · CEO']
const status=t=>el('Status').textContent=t
const money=x=>Math.round(x).toLocaleString('ko')+'원'
let sim='',controller
frame.loading='eager'
window.addEventListener('message',e=>{
 if(e.source!==frame.contentWindow||e.data?.kind!=='board-sim')return
 const {b,c,q,m,n,s,z,cl,k}=e.data
 sim=[b,c,q,m,n,s,z,cl,k].every(Number.isFinite)&&n>0?
 '예산 '+money(b)+' · CPC '+money(c)+' · CVR '+(100*q).toFixed(3)+'%\n건당 공헌이익 '+money(m)+' · '+n+'클릭 · 지출 '+money(s)+'\n예상 손익 '+money(z)+' · 본전 CVR '+(100*c/m).toFixed(2)+'%\n시뮬레이터 기준 입력 '+cl+'클릭 / '+k+'전환 (스토어 실적과 별개)':''
 el('Sim').textContent=sim||'유효한 예산과 전환 조건을 입력하세요.'
})
const ping=()=>frame.contentWindow.postMessage('board-read','*')
frame.addEventListener('load',ping);ping()
el('Edit').onclick=()=>go('profitSim')
el('Notify').onclick=async()=>status(window.Notification&&await Notification.requestPermission()==='granted'?'브라우저 알림 허용됨':'화면 알림만 사용합니다.')
el('Mode').onchange=()=>el('Store').textContent='실적 새로고침 또는 회의 시작을 눌러주세요.'
async function call(path,body){
 const r=await fetch(LOCAL_AGENT_API+'/boardroom/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(95000)])})
 const d=await r.json().catch(()=>({}))
 if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'회의 서버 오류 '+r.status)
 return d
}
async function storeData(){
 el('Store').textContent='조회 중…'
 const snap=el('Mode').selectedIndex===1
 const d=snap?window.GR1FinalReport:await call('store')
 if(!Number.isFinite(d?.orders)||!Number.isFinite(snap?d.netRevenue:d.payments))throw Error('실적 자료 없음')
 return el('Store').textContent=snap?'보고서 저장값 · '+d.salesPeriod+'\n순주문 '+d.orders+'건 · 순매출 '+money(d.netRevenue):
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
 for(const id of ['Mode','Sync','Run','Topic','Edit'])el(id).disabled=v
 el('Stop').disabled=!v
}
async function run(meeting){
 if(controller)return
 controller=new AbortController();lock(true)
 try{
 el("CEO").hidden=toast.hidden=true;toast.style.display="none";el("Log").replaceChildren()
 const topic=el('Topic').value.trim(),scenario=sim
 if(meeting&&(!topic||!scenario))throw Error('안건과 시뮬레이션 입력을 확인하세요.')
 status('실적 확인 중')
 const store=await storeData()
 if(!meeting)return status('실적 확인 완료')
 const context=topic+'\n스토어 전체 · 개별 상품 성과 아님\n'+store+'\n가정\n'+scenario
 const log=el('Log'),ceo=el('CEO'),history=[]
 log.replaceChildren();ceo.hidden=toast.hidden=true
 const info=document.createElement('article');info.style.whiteSpace='pre-line';info.textContent='회의 시작 기준 · '+new Date().toLocaleString('ko')+'\n'+context;log.append(info)
 for(const [step,role] of roles.entries()){
 status((step+1)+'/8　'+role+' 발언 작성 중…')
 const d=await call('turn',{step,context,history})
 controller.signal.throwIfAborted()
 if(!d.text?.trim())throw Error('빈 발언')
 history.push(d.text)
 const card=document.createElement('article'),title=document.createElement('b'),body=document.createElement('p')
 title.textContent=role+'　/　'+d.model;body.textContent=d.text;card.append(title,body);log.append(card);log.scrollTop=log.scrollHeight
 if(step===7){ceo.replaceChildren(title.cloneNode(true),body.cloneNode(true));ceo.hidden=false;show(d.text)}
 }
 status('회의 완료 · CEO 권고안 확인 필요')
 }catch(e){
 if(el('Store').textContent==='조회 중…')el('Store').textContent='조회 미완료'
 status(controller.signal.aborted?'중단됨':e.message)
 }finally{controller=null;lock(false)}
}
el('Run').onclick=()=>run(true);el('Sync').onclick=()=>run(false);el('Stop').onclick=()=>controller?.abort()
status('독립 의견 5건 → 상호 반론 2건 → CEO 결정')
if(location.hash==='#boardroom')go('boardroom')
})()