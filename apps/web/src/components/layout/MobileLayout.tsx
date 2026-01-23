"use client";

import type { ReactNode } from "react";

interface MobileLayoutProps {
  children: ReactNode;
}

export function MobileLayout({ children }: MobileLayoutProps) {
  return (
    <div className="mobile-container bg-[var(--background)] pb-20">
      {children}
    </div>
  );
}
