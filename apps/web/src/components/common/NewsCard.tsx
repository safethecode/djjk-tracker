"use client";

import type { NewsItem } from "@/types";

interface NewsCardProps {
  news: NewsItem;
}

export function NewsCard({ news }: NewsCardProps) {
  const sentimentConfig = {
    bullish: {
      label: "호재",
      color: "var(--stock-up)",
      bg: "rgba(240, 68, 82, 0.15)",
    },
    bearish: {
      label: "악재",
      color: "var(--stock-down)",
      bg: "rgba(49, 130, 246, 0.15)",
    },
    neutral: {
      label: "중립",
      color: "var(--text-secondary)",
      bg: "rgba(139, 149, 161, 0.15)",
    },
  };

  const sentiment = sentimentConfig[news.sentiment];
  const timeAgo = getTimeAgo(news.timestamp);

  const handleClick = () => {
    if (news.link && news.link !== "#") {
      window.open(news.link, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div
      className="card cursor-pointer transition-colors hover:bg-[var(--card-border)]"
      onClick={handleClick}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 flex-1 font-semibold text-white leading-tight">
          {news.title}
        </h3>
        <span
          className="shrink-0 rounded px-2 py-0.5 font-medium text-xs"
          style={{ backgroundColor: sentiment.bg, color: sentiment.color }}
        >
          {sentiment.label}
        </span>
      </div>
      <p className="mb-3 line-clamp-2 text-[var(--text-secondary)] text-sm">
        {news.description}
      </p>
      <div className="flex items-center justify-between">
        <span className="text-[var(--accent-primary)] text-xs">
          {news.link !== "#" ? "기사 보기 →" : ""}
        </span>
        <span className="text-[var(--text-tertiary)] text-xs">{timeAgo}</span>
      </div>
    </div>
  );
}

function getTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) {
    return "방금 전";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}분 전`;
  }
  if (seconds < 86_400) {
    return `${Math.floor(seconds / 3600)}시간 전`;
  }
  return `${Math.floor(seconds / 86_400)}일 전`;
}
