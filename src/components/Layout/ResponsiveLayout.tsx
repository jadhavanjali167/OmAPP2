import React, { useState, useEffect } from 'react';
import { Layout } from './Layout';
import { MobileLayout } from './MobileLayout';

interface ResponsiveLayoutProps {
  children: React.ReactNode;
  onCreateNew?: () => void;
}

export function ResponsiveLayout({ children, onCreateNew }: ResponsiveLayoutProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  if (isMobile) {
    return <MobileLayout onCreateNew={onCreateNew}>{children}</MobileLayout>;
  }

  return <Layout>{children}</Layout>;
}