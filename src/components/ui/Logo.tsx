
import React from 'react';
import { cn } from '@/lib/utils/cn';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Logo: React.FC<LogoProps> = ({ className, size = 'md' }) => {
  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl',
    xl: 'text-6xl',
  };

  return (
    <div className={cn(
      "font-orbitron font-black tracking-tighter flex items-center select-none",
      sizeClasses[size],
      className
    )}>
      <span className="text-white">DEV</span>
      <span className="text-cyan-400 drop-shadow-[0_0_15px_rgba(34,211,238,0.4)]">OCEAN</span>
    </div>
  );
};
