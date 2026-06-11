"use client";
import React, { useCallback, useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';
import { HubFilters as HubFiltersType, PostStatus } from '../types';

interface HubFiltersProps {
  filters: HubFiltersType;
  onFilterChange: (filters: Partial<HubFiltersType>) => void;
}

const FILTER_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'open_roles', label: 'Open Roles Only' },
  { id: 'new', label: 'New This Week' },
  { id: 'most_proposals', label: 'Most Proposals' },
  { id: 'AI/ML', label: 'AI/ML' },
  { id: 'Mobile', label: 'Mobile' },
  { id: 'Web3', label: 'Web3' },
  { id: 'Fullstack', label: 'Fullstack' },
  { id: 'Backend', label: 'Backend' },
  { id: 'Frontend', label: 'Frontend' },
  { id: 'Research', label: 'Research' }
];

export const HubFilters: React.FC<HubFiltersProps> = ({ filters, onFilterChange }) => {
  const [searchInput, setSearchInput] = useState(filters.searchTerm);
  const [activePill, setActivePill] = useState<string>('all');

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      onFilterChange({ searchTerm: searchInput });
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput, onFilterChange]);

  const handlePillClick = (id: string) => {
    setActivePill(id);
    
    // Convert generic pill clicks into actual filter logic
    if (id === 'all') {
      onFilterChange({ techDomain: null });
    } else if (['AI/ML', 'Mobile', 'Web3', 'Fullstack', 'Backend', 'Frontend', 'Research'].includes(id)) {
      onFilterChange({ techDomain: id });
    } else {
      // In a real app, map the other pills to sort/filter params
      onFilterChange({ techDomain: null });
    }
  };

  return (
    <div className="sticky top-[60px] z-30 bg-black/95 backdrop-blur-[16px] border-b border-white/[0.06] h-[56px] flex items-center overflow-hidden">
      <div className="w-full max-w-full px-4 md:px-8 flex flex-row gap-4 items-center justify-between overflow-hidden">
        
        {/* Filter Pills — scrollable, constrained to left side */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide shrink-1 min-w-0 sm:pl-0 order-1">
          {FILTER_PILLS.map((pill) => {
            const isActive = activePill === pill.id;
            return (
              <button
                suppressHydrationWarning
                key={pill.id}
                onClick={() => handlePillClick(pill.id)}
                className={`whitespace-nowrap px-[14px] py-[5px] rounded-[20px] transition-colors shrink-0`}
                style={{ 
                  fontFamily: '"JetBrains Mono", monospace', 
                  fontSize: '11px',
                  backgroundColor: isActive ? 'rgba(123,47,255,0.20)' : 'transparent',
                  border: isActive ? '1px solid rgba(123,47,255,0.50)' : '1px solid rgba(255,255,255,0.08)',
                  color: isActive ? 'white' : '#A0A0A0'
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Search Input — right side, fixed width */}
        <div className="relative shrink-0 w-[200px] md:w-[280px] order-2">
          <Search 
            size={14} 
            color="#555555" 
            className="absolute left-3 top-1/2 -translate-y-1/2" 
          />
          <input
            suppressHydrationWarning
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search..."
            className="w-full h-[34px] pl-9 pr-8 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white placeholder-[#555555] outline-none focus:border-white/[0.2] transition-colors"
            style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555] hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>
        
      </div>
    </div>
  );
};

