// Windsor.ai Instagram organic cache: 2026-12-21 16:38 KST; 2026-11-22–2026-12-21.
window.INSTAGRAM_SNAPSHOT_DATE = "2026-12-21";
window.INSTAGRAM_SNAPSHOT_TIMESTAMP = "2026-12-21T07:38:18Z";
window.INSTAGRAM_MEDIA = [
  {
    "id": "17952704718362781",
    "date": "2026-12-18",
    "type": "REELS",
    "caption": "꽁치는 한국 일본 대만에서 어떻게 소비될까?\n알수록 신기한 과메기 이야기",
    "views": 207,
    "reach": 189,
    "watch": 7199,
    "skip": 0.61,
    "saves": 0,
    "shares": 0,
    "interactions": 0,
    "url": "https://www.instagram.com/reel/DhFTDOtxU-o/"
  },
  {
    "id": "18114132731226293",
    "date": "2026-12-07",
    "type": "REELS",
    "caption": "과메기먹고 후식까지 챙겨\n오늘 한상 거하게 차리자 😄😄",
    "views": 150,
    "reach": 137,
    "watch": 2582,
    "skip": 0.787,
    "saves": 0,
    "shares": 0,
    "interactions": 1,
    "url": "https://www.instagram.com/reel/DgoRiVts4u1/"
  },
  {
    "id": "18026203217931631",
    "date": "2026-12-01",
    "type": "REELS",
    "caption": "포항의 해풍으로 건조한 과메기가 제일 맛있네!",
    "views": 167,
    "reach": 149,
    "watch": 3698,
    "skip": 0.733,
    "saves": 0,
    "shares": 0,
    "interactions": 2,
    "url": "https://www.instagram.com/reel/DgYyxX0yk9u/"
  },
  {
    "id": "18137837224810494",
    "date": "2026-11-24",
    "type": "REELS",
    "caption": "과메기 어떤 조합으로 먹어야 맛있을까\n포항 바람 어린이와 같이 찾아보아요😃😃\n(* 점수는 주관적 평가입니다!)",
    "views": 179,
    "reach": 156,
    "watch": 4507,
    "skip": 0.821,
    "saves": 0,
    "shares": 0,
    "interactions": 1,
    "url": "https://www.instagram.com/reel/DgGxQk0oGkY/"
  },
  {
    "id": "17906296704367990",
    "date": "2026-11-23",
    "type": "REELS",
    "caption": "오늘 과메기 가즈아!",
    "views": 122,
    "reach": 110,
    "watch": 3241,
    "skip": 0.917,
    "saves": 0,
    "shares": 0,
    "interactions": 2,
    "url": "https://www.instagram.com/reel/DgER0zVSqjC/"
  }
];
// A recent-post panel was removed from the markup during the final-report update.
// Restore the optional display anchors before the dashboard's Instagram initializer runs.
(function(){
 const section=document.getElementById('instagram');
 if(!section||document.getElementById('igLatestTitle'))return;
 const card=document.createElement('div');card.className='card';card.style.marginTop='12px';
 const heading=document.createElement('h2');heading.textContent='최근 게시물 요약';card.appendChild(heading);
 for(const [id,tag] of [['igLatestTitle','h3'],['igLatestDate','p'],['igLatestMetrics','p']]){
   const el=document.createElement(tag);el.id=id;if(tag==='p')el.className='sub';card.appendChild(el);
 }
 section.appendChild(card);
})();