"use client";

interface FOMOGaugeProps {
  value: number;
  level: string;
  description: string;
}

export function FOMOGauge({ value, level, description }: FOMOGaugeProps) {
  const getColor = (val: number) => {
    if (val < 25) {
      return "#3182f6";
    }
    if (val < 45) {
      return "#5c9cf5";
    }
    if (val < 55) {
      return "#8b95a1";
    }
    if (val < 75) {
      return "#f5a05c";
    }
    return "#f04452";
  };

  const color = getColor(value);

  const radius = 80;
  const strokeWidth = 12;
  const circumference = Math.PI * radius;
  const progress = (value / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg height="120" viewBox="0 0 200 120" width="200">
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="var(--card-border)"
            strokeLinecap="round"
            strokeWidth={strokeWidth}
          />
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke={color}
            strokeDasharray={`${progress} ${circumference}`}
            strokeLinecap="round"
            strokeWidth={strokeWidth}
            style={{ transition: "stroke-dasharray 0.5s ease-out" }}
          />
          <text
            fill="white"
            fontSize="32"
            fontWeight="700"
            textAnchor="middle"
            x="100"
            y="85"
          >
            {value.toFixed(1)}
          </text>
        </svg>
        <div className="absolute right-0 -bottom-2 left-0 flex justify-between px-2 text-[10px] text-[var(--text-tertiary)]">
          <span>공포</span>
          <span>탐욕</span>
        </div>
      </div>
      <div className="mt-4 text-center">
        <div
          className="inline-block rounded-full px-3 py-1 font-medium text-sm"
          style={{ backgroundColor: `${color}20`, color }}
        >
          {level}
        </div>
        <p className="mt-2 text-[var(--text-secondary)] text-sm">
          {description}
        </p>
      </div>
    </div>
  );
}
