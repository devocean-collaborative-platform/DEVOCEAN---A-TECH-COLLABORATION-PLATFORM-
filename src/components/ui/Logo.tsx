
import React from 'react';
import { cn } from '@/lib/utils/cn';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Logo: React.FC<LogoProps> = ({ className, size = 'md' }) => {
  const dimensions = {
    sm: { w: 28, h: 28 },
    md: { w: 42, h: 42 },
    lg: { w: 48, h: 48 },
    xl: { w: 84, h: 84 },
  };

  const sizeClasses = {
    sm: 'text-[18px]',
    md: 'text-[24px]',
    lg: 'text-[24px]',
    xl: 'text-[48px]',
  };

  const { w, h } = dimensions[size];

  return (
    <div className={cn("flex items-center gap-1.5 -ml-1", className)}>
      <img 
        src="/logo-original.png" 
        alt="DEVOCEAN Logo" 
        width={w} 
        height={h}
        className="object-contain"
      />
      <div className={cn(
        "font-lexend tracking-[-0.05em] select-none flex items-baseline",
        sizeClasses[size]
      )}>
        <span className="text-white font-black">DEV</span>
        <span className="text-cyan-400 font-light opacity-80 ml-0.5">OCEAN</span>
      </div>
    </div>
  );
};
