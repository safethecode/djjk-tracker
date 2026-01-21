'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TrendingUp, Store, Briefcase, Trophy, User } from 'lucide-react';

const navItems = [
  { href: '/', icon: TrendingUp, label: '지수' },
  { href: '/stocks', icon: Store, label: '종목' },
  { href: '/portfolio', icon: Briefcase, label: '내 투자' },
  { href: '/leaderboard', icon: Trophy, label: '랭킹' },
  { href: '/profile', icon: User, label: '프로필' },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="bottom-nav">
      <div className="flex justify-around items-center">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-1 px-4 transition-colors ${
                isActive
                  ? 'text-white'
                  : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
