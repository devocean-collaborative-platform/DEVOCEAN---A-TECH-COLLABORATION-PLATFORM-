
import React from 'react';
import { cn } from '@/lib/utils/cn';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Logo: React.FC<LogoProps> = ({ className, size = 'md' }) => {
  const dimensions = {
    sm: { w: 22, h: 22 },
    md: { w: 32, h: 32 },
    lg: { w: 42, h: 42 },
    xl: { w: 72, h: 72 },
  };

  const sizeClasses = {
    sm: 'text-[14px]',
    md: 'text-[18px]',
    lg: 'text-[20px]',
    xl: 'text-[42px]',
  };

  const { w, h } = dimensions[size];

  return (
    <div className={cn("flex items-center gap-2", className)}>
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
        <span className="text-white font-black italic">DEV</span>
        <span className="text-cyan-400 font-light opacity-80 ml-0.5">OCEAN</span>
      </div>
    </div>
  );
};
