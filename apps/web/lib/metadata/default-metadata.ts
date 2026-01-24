const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://djjk-web.vercel.app';

export const defaultMetadata = {
  title: 'DJJK - 두쫀쿠 지수',
  description: '두바이 쫀득 쿠키 시장 종합 지수. 실시간 트렌드, 종목 투표, 예측 시장',
  openGraph: {
    title: 'DJJK - 두쫀쿠 지수',
    description: '두바이 쫀득 쿠키 시장 종합 지수. 실시간 트렌드, 종목 투표, 예측 시장',
    url: BASE_URL,
    siteName: 'DJJK',
    images: [
      {
        url: `${BASE_URL}/djjk-og-image.png`,
        width: 1200,
        height: 630,
        alt: 'DJJK - 두쫀쿠 지수',
      },
    ],
    locale: 'ko_KR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DJJK - 두쫀쿠 지수',
    description: '두바이 쫀득 쿠키 시장 종합 지수. 실시간 트렌드, 종목 투표, 예측 시장',
    images: [`${BASE_URL}/djjk-og-image.png`],
  },
};
