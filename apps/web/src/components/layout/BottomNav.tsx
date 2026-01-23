"use client";

import { Briefcase, Store, TrendingUp, Trophy, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", icon: TrendingUp, label: "지수" },
  { href: "/stocks", icon: Store, label: "종목" },
  { href: "/portfolio", icon: Briefcase, label: "내 투자" },
  { href: "/leaderboard", icon: Trophy, label: "랭킹" },
  { href: "/profile", icon: User, label: "프로필" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="bottom-nav">
      <div className="flex items-center justify-around">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              className={`flex flex-col items-center gap-1 px-4 py-1 transition-colors ${
                isActive
                  ? "text-white"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
              }`}
              href={item.href}
              key={item.href}
            >
              <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
              <span className="font-medium text-[10px]">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
