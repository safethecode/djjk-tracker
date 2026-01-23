import type {
  DJJKIndex,
  FOMOIndex,
  MarketNews,
  Prediction,
  Stock,
} from "@/types";

export const STOCKS: Stock[] = [
  {
    id: "mont",
    name: "몬트쿠키",
    ticker: "MONT",
    category: "bluechip",
    description: "두바이 쫀득 쿠키의 원조. 대형 우량주",
    currentPrice: 42_500,
    previousPrice: 38_200,
    changePercent: 11.26,
    volume: 128_453,
    buyVotes: 8742,
    sellVotes: 1253,
    priceHistory: generatePriceHistory(38_000, 42_500, 30),
    reviews: [],
    avgRating: 4.7,
  },
  {
    id: "cu",
    name: "CU 두쫀쿠",
    ticker: "CU",
    category: "etf",
    description: "가성비 ETF. 편의점 쉽게 구매 가능",
    currentPrice: 3900,
    previousPrice: 4200,
    changePercent: -7.14,
    volume: 245_621,
    buyVotes: 3241,
    sellVotes: 5823,
    priceHistory: generatePriceHistory(4200, 3900, 30),
    reviews: [],
    avgRating: 3.2,
  },
  {
    id: "gs25",
    name: "GS25 쫀득볼",
    ticker: "GS25",
    category: "etf",
    description: "편의점 섹터 2위. 가격 경쟁 중",
    currentPrice: 3500,
    previousPrice: 3300,
    changePercent: 6.06,
    volume: 189_234,
    buyVotes: 4521,
    sellVotes: 2134,
    priceHistory: generatePriceHistory(3300, 3500, 30),
    reviews: [],
    avgRating: 3.5,
  },
  {
    id: "hyundai",
    name: "더현대 팝업",
    ticker: "HYUN",
    category: "theme",
    description: "팝업스토어 테마주. 한정판 프리미엄",
    currentPrice: 89_000,
    previousPrice: 72_000,
    changePercent: 23.61,
    volume: 45_678,
    buyVotes: 6234,
    sellVotes: 892,
    priceHistory: generatePriceHistory(72_000, 89_000, 30),
    reviews: [],
    avgRating: 4.9,
  },
  {
    id: "icheon",
    name: "이천 무명카페",
    ticker: "ICHN",
    category: "small",
    description: "급등주! SNS 입소문으로 상한가",
    currentPrice: 15_800,
    previousPrice: 8500,
    changePercent: 85.88,
    volume: 12_453,
    buyVotes: 2891,
    sellVotes: 234,
    priceHistory: generatePriceHistory(8500, 15_800, 30),
    reviews: [],
    avgRating: 4.8,
  },
  {
    id: "seongsu",
    name: "성수동 디저트",
    ticker: "SSDS",
    category: "mid",
    description: "성수동 핫플. MZ세대 집결지",
    currentPrice: 28_900,
    previousPrice: 31_200,
    changePercent: -7.37,
    volume: 67_892,
    buyVotes: 2341,
    sellVotes: 4567,
    priceHistory: generatePriceHistory(31_200, 28_900, 30),
    reviews: [],
    avgRating: 4.1,
  },
  {
    id: "gangnam",
    name: "강남역 베이커리",
    ticker: "GNGN",
    category: "mid",
    description: "직장인 수요 탄탄. 안정적 흐름",
    currentPrice: 35_200,
    previousPrice: 34_800,
    changePercent: 1.15,
    volume: 89_234,
    buyVotes: 4123,
    sellVotes: 3987,
    priceHistory: generatePriceHistory(34_800, 35_200, 30),
    reviews: [],
    avgRating: 4.0,
  },
  {
    id: "homeplus",
    name: "홈플러스 두쫀",
    ticker: "HOME",
    category: "etf",
    description: "대형마트 섹터. 가족 단위 수요",
    currentPrice: 4800,
    previousPrice: 5100,
    changePercent: -5.88,
    volume: 156_432,
    buyVotes: 2876,
    sellVotes: 4231,
    priceHistory: generatePriceHistory(5100, 4800, 30),
    reviews: [],
    avgRating: 3.4,
  },
];

export const PREDICTIONS: Prediction[] = [
  {
    id: "pred1",
    question: "이번 주 DJJK 종합지수가 9,000 돌파할까?",
    description: "현재 8,742.31. 장원영 효과가 지속될지 주목",
    options: [
      { id: "yes", text: "돌파한다", odds: 1.8, participants: 1234 },
      { id: "no", text: "못한다", odds: 2.1, participants: 876 },
    ],
    endDate: Date.now() + 7 * 24 * 60 * 60 * 1000,
    status: "active",
    totalParticipants: 2110,
    category: "trend",
  },
  {
    id: "pred2",
    question: "편의점 신제품 출시 시 검색량 20% 상승?",
    description: "CU, GS25 신제품 동시 출시 예정",
    options: [
      { id: "up20", text: "20% 이상 상승", odds: 2.5, participants: 523 },
      { id: "up10", text: "10-20% 상승", odds: 1.9, participants: 892 },
      { id: "flat", text: "10% 미만", odds: 3.2, participants: 234 },
    ],
    endDate: Date.now() + 5 * 24 * 60 * 60 * 1000,
    status: "active",
    totalParticipants: 1649,
    category: "product",
  },
  {
    id: "pred3",
    question: "안성재 셰프 두쫀쿠 재도전 시 반응은?",
    description: "안성재 셰프가 두쫀쿠 레시피 재도전 예고",
    options: [
      { id: "boom", text: "대박 (상한가)", odds: 1.6, participants: 2341 },
      { id: "good", text: "좋음 (10% 상승)", odds: 2.2, participants: 1234 },
      { id: "meh", text: "그저 그럼", odds: 4.5, participants: 345 },
    ],
    endDate: Date.now() + 3 * 24 * 60 * 60 * 1000,
    status: "active",
    totalParticipants: 3920,
    category: "celeb",
  },
  {
    id: "pred4",
    question: "다음 주 가장 핫할 섹터는?",
    description: "투자 섹터 예측 베팅",
    options: [
      { id: "popup", text: "팝업스토어", odds: 2.1, participants: 876 },
      { id: "conv", text: "편의점", odds: 2.8, participants: 543 },
      { id: "local", text: "지역 카페", odds: 3.5, participants: 321 },
      { id: "online", text: "온라인 판매", odds: 4.2, participants: 198 },
    ],
    endDate: Date.now() + 10 * 24 * 60 * 60 * 1000,
    status: "active",
    totalParticipants: 1938,
    category: "trend",
  },
];

export const MARKET_NEWS: MarketNews[] = [
  {
    id: "news1",
    title: "장원영 인스타 효과로 DJJK 지수 상한가 돌파",
    content:
      "아이브 장원영이 인스타그램에 두바이 쫀득 쿠키 인증샷을 올리면서 DJJK 종합지수가 전일 대비 12.4% 급등했습니다. 외국인 매수세도 유입되며 사상 최고치를 경신했습니다.",
    timestamp: Date.now() - 2 * 60 * 60 * 1000,
    sentiment: "bullish",
    tags: ["장원영", "아이브", "상한가"],
  },
  {
    id: "news2",
    title: "더현대 팝업 오픈, 오픈런 행렬 100m",
    content:
      "더현대 서울에서 오픈한 두쫀쿠 팝업스토어에 100m 이상의 오픈런 행렬이 형성됐습니다. 1인당 구매 수량 제한에도 불구하고 오전 중 완판됐습니다.",
    timestamp: Date.now() - 5 * 60 * 60 * 1000,
    sentiment: "bullish",
    tags: ["더현대", "팝업", "완판"],
  },
  {
    id: "news3",
    title: "편의점 섹터 약보합... 신제품 부재 영향",
    content:
      "편의점 두쫀쿠 섹터가 신제품 부재로 약보합세를 보였습니다. CU와 GS25 모두 소폭 하락하며 투자자들의 관망세가 이어지고 있습니다.",
    timestamp: Date.now() - 8 * 60 * 60 * 1000,
    sentiment: "bearish",
    tags: ["편의점", "CU", "GS25"],
  },
  {
    id: "news4",
    title: "이천 무명카페, SNS 입소문으로 급등",
    content:
      '경기도 이천의 작은 카페가 SNS 입소문을 타고 급등세를 보이고 있습니다. "숨은 맛집 발굴" 테마가 인기를 끌며 지역 카페 섹터 전반이 상승했습니다.',
    timestamp: Date.now() - 12 * 60 * 60 * 1000,
    sentiment: "bullish",
    tags: ["이천", "급등", "SNS"],
  },
];

export const FOMO_INDEX: FOMOIndex = {
  value: 87.4,
  level: "extreme_greed",
  description: "지금 안 사면 후회합니다",
  factors: [
    { name: "인스타 게시물 증가율", value: 156, trend: "up" },
    { name: '"나만 안 먹어봤어?" 멘션', value: 89, trend: "up" },
    { name: "카톡 공유 횟수", value: 234, trend: "up" },
    { name: "품절률", value: 78, trend: "up" },
    { name: "웨이팅 평균 시간", value: 45, trend: "neutral" },
  ],
  timestamp: Date.now(),
};

export const DJJK_INDEX: DJJKIndex = {
  value: 8742.31,
  previousValue: 7776.89,
  changePercent: 12.41,
  timestamp: Date.now(),
  components: [
    { name: "검색량 지수", value: 2341, weight: 0.3, change: 15.2 },
    { name: "웨이팅 지수", value: 1823, weight: 0.2, change: 8.7 },
    { name: "품절률", value: 2156, weight: 0.2, change: 12.3 },
    { name: "셀럽 언급 지수", value: 2422, weight: 0.3, change: 14.1 },
  ],
  headline: "장원영 인스타 효과로 상한가 돌파",
};

function generatePriceHistory(
  startPrice: number,
  endPrice: number,
  days: number
): { timestamp: number; price: number }[] {
  const history: { timestamp: number; price: number }[] = [];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  for (let i = days; i >= 0; i--) {
    const progress = (days - i) / days;
    const basePrice = startPrice + (endPrice - startPrice) * progress;
    const noise = (Math.random() - 0.5) * (endPrice - startPrice) * 0.1;
    history.push({
      timestamp: now - i * dayMs,
      price: Math.round(basePrice + noise),
    });
  }

  return history;
}

export const FOMO_LEVEL_DESCRIPTIONS: Record<
  string,
  { label: string; color: string; description: string }
> = {
  extreme_fear: {
    label: "극도의 공포",
    color: "#3182f6",
    description: "지금이 매수 타이밍?",
  },
  fear: { label: "공포", color: "#5c9cf5", description: "시장이 침체 중" },
  neutral: { label: "중립", color: "#8b95a1", description: "관망세 지속" },
  greed: { label: "탐욕", color: "#f5a05c", description: "과열 주의" },
  extreme_greed: {
    label: "극도의 탐욕",
    color: "#f04452",
    description: "지금 안 사면 후회",
  },
};

export const CATEGORY_LABELS: Record<string, string> = {
  bluechip: "대형 우량주",
  mid: "중형주",
  small: "소형주",
  theme: "테마주",
  etf: "가성비 ETF",
};

export const STORAGE_KEYS = {
  USER: "djjk_user",
  VOTES: "djjk_votes",
  PREDICTIONS: "djjk_predictions",
  PORTFOLIO: "djjk_portfolio",
} as const;
