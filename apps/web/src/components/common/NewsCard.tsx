'use client';

import type { NewsItem } from '@/types';

interface NewsCardProps {
  news: NewsItem;
}

export function NewsCard({ news }: NewsCardProps) {
  const sentimentConfig = {
    bullish: { label: '호재', color: 'var(--stock-up)', bg: 'rgba(240, 68, 82, 0.15)' },
    bearish: { label: '악재', color: 'var(--stock-down)', bg: 'rgba(49, 130, 246, 0.15)' },
    neutral: { label: '중립', color: 'var(--text-secondary)', bg: 'rgba(139, 149, 161, 0.15)' },
  };

  const sentiment = sentimentConfig[news.sentiment];
  const timeAgo = getTimeAgo(news.timestamp);

  const handleClick = () => {
    if (news.link && news.link !== '#') {
      window.open(news.link, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      className="card cursor-pointer hover:bg-[var(--card-border)] transition-colors"
      onClick={handleClick}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="font-semibold text-white leading-tight flex-1 line-clamp-2">
          {news.title}
        </h3>
        <span
          className="px-2 py-0.5 rounded text-xs font-medium shrink-0"
          style={{ backgroundColor: sentiment.bg, color: sentiment.color }}
        >
          {sentiment.label}
        </span>
      </div>
      <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-3">
        {news.description}
      </p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--accent-primary)]">
          {news.link !== '#' ? '기사 보기 →' : ''}
        </span>
        <span className="text-xs text-[var(--text-tertiary)]">{timeAgo}</span>
      </div>
    </div>
  );
}

function getTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) return '방금 전';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 전`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}시간 전`;
  return `${Math.floor(seconds / 86400)}일 전`;
}
