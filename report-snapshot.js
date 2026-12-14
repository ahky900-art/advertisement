/* GR1 report evidence snapshot. No credentials or API writes. */
window.GR1FinalReport = {
  "reportDate": "2026-12-14",
  "salesPeriod": "2026-11-14 ~ 2026-12-13",
  "baselineVisits": 266,
  "visits": 586,
  "grossPayments": 8,
  "refunds": 2,
  "orders": 6,
  "target": 100,
  "grossRevenue": 172200,
  "refundAmount": 37000,
  "netRevenue": 135200,
  "profit": null,
  "margin": null,
  "ads": {
    "period": "2026-11-15 ~ 2026-12-14",
    "impressions": 101132,
    "clicks": 93,
    "conversions": 0
  },
  "weeks": [
    {
      "label": "W10",
      "orders": 2,
      "visits": 50,
      "netRevenue": 59000
    },
    {
      "label": "W11",
      "orders": 2,
      "visits": 12,
      "netRevenue": 59000
    },
    {
      "label": "W12",
      "orders": 2,
      "visits": 350,
      "netRevenue": 59000
    },
    {
      "label": "W13",
      "orders": 5,
      "visits": 96,
      "netRevenue": 130200
    },
    {
      "label": "마감",
      "orders": 6,
      "visits": 78,
      "netRevenue": 135200
    }
  ],
  "iterations": [
    "프라이팬·공구 → 캠핑의자",
    "캠핑의자 → 과메기",
    "도매 목록 → 공급사 직접 접촉",
    "야채세트 → 도시락·진공포장",
    "과메기 → 스낵·커피 확대"
  ],
  "rubric": [
    {
      "id": 1,
      "title": "KPI · 재무 성과",
      "weight": 20,
      "features": [
        3,
        4
      ],
      "evidence": [
        3,
        4
      ],
      "data": "방문 586건 · 결제 8건 · 환불 2건 · 순매출 135,200원",
      "done": [
        "이전·이번 30일 비교",
        "결제·환불 및 순매출 대조",
        "CTR·CVR 산정"
      ],
      "pending": [
        "원가·광고비 확정, 실제 순이익·ROAS"
      ]
    },
    {
      "id": 2,
      "title": "4주 운영 기록",
      "weight": 15,
      "features": [
        3,
        4
      ],
      "evidence": [
        3,
        4
      ],
      "data": "W10~W13 4주 통합 · 누적 유효 2→2→2→5건, 마감 6건",
      "done": [
        "4주 보고서 통합",
        "주차별 방문·누적 주문·순매출",
        "병목과 다음 전략 연결"
      ],
      "pending": [
        "주별 원가·광고비 및 순이익"
      ]
    },
    {
      "id": 3,
      "title": "시장 발견·소싱",
      "weight": 10,
      "features": [
        3,
        4
      ],
      "evidence": [
        3,
        4
      ],
      "data": "공급사 직접 접촉 · 검색량·경쟁가 · 7개 판매가 및 원가표",
      "done": [
        "상품 선정 기준",
        "검색량·경쟁가격 근거",
        "공급사 협의 및 판매가"
      ],
      "pending": [
        "상품별 확정 매입가·출고 조건 증빙"
      ]
    },
    {
      "id": 4,
      "title": "Funnel 개선 실험",
      "weight": 20,
      "features": [
        3,
        5
      ],
      "evidence": [
        3,
        4
      ],
      "data": "5단계 AS-IS → TO-BE · 전후 관찰 로그 · 유입경로 분석",
      "done": [
        "5단계 개선 순서",
        "유입·구매·환불 퍼널",
        "전후 기간 비교"
      ],
      "pending": [
        "실험별 동기간 노출·클릭·전환 및 광고 귀속 확인"
      ]
    },
    {
      "id": 5,
      "title": "AI Agent·승인 자동화",
      "weight": 15,
      "features": [
        6,
        7
      ],
      "evidence": [
        3,
        4
      ],
      "data": "아키텍처 · 승인 경계 · 실서버 SNS 초안 10개 생성 및 게시 준비",
      "done": [
        "시스템 구조",
        "판매자 승인·손실 통제",
        "실시간 생성 10개 및 캡션 전달 녹화"
      ],
      "pending": [
        "승인 후 실제 외부 게시·상품 등록 성공 ID"
      ]
    },
    {
      "id": 6,
      "title": "광고·AI 비용 최적화",
      "weight": 10,
      "features": [
        3,
        4
      ],
      "evidence": [
        2,
        4
      ],
      "data": "BE ROAS·최대 CPC 산식 · Plus 월 29,000원 회피 추정",
      "done": [
        "입찰·마진·손절 기준",
        "대체 AI 도구 및 비용 비교"
      ],
      "pending": [
        "실제 원가·광고비와 순이익",
        "실제 토큰 청구·절약 시간"
      ]
    },
    {
      "id": 7,
      "title": "재현성·시연 제출",
      "weight": 10,
      "features": [
        4,
        5
      ],
      "evidence": [
        5,
        6
      ],
      "data": "GitHub 구성·가이드·샘플 SQL · 테스트 6/6 · 3분 9초 녹화",
      "done": [
        "Docker·의존성 명세",
        "환경변수 예제",
        "스키마·시드",
        "운영 가이드 및 캡처",
        "3–5분 영상 생성·테스트"
      ],
      "pending": [
        "독립 Docker 구동·승인 실행 및 평가자용 영상 공유 URL"
      ]
    }
  ],
  "sprint": {
    "remaining": 94,
    "daily": 13.4285714286,
    "period": "2026-12-15 ~ 2026-12-21",
    "planned": 94
  },
  "method": "평가 배점별 자체 체크리스트 충족률의 가중합. 교수 채점 아님. 판매 100건 목표는 진척도 계산에서 제외. 서버 기록·외부 실행 검증과 별도."
};
