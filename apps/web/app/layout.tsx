import { defaultMetadata } from '../lib/metadata/default-metadata';
import { pretendard } from '@/styles/fonts';
import { Analytics } from '@vercel/analytics/react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/styles/globals.css';
import { MobileLayout } from '@/components/layout/MobileLayout';
import { BottomNav } from '@/components/layout/BottomNav';
import { Header } from '@/components/common/Header';
import { Providers } from '@/components/providers/Providers';

export const metadata: Metadata = {
  ...defaultMetadata,
  title: 'DJJK - 두쫀쿠 지수',
  description: '두바이 쫀득 쿠키 시장 종합 지수. 실시간 트렌드, 종목 투표, 예측 시장',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className={`${pretendard.variable} antialiased`}>
        <Providers>
          <MobileLayout>
            <Header />
            <main className="min-h-screen">
              {children}
            </main>
            <BottomNav />
          </MobileLayout>
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
