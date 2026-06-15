"use client";
import React, { useEffect, useRef } from 'react';
import { motion, Variants } from 'framer-motion';
import { HubPost, HubRole } from '../types';
import { HubPostCard } from './HubPostCard';
import { HubEmptyState } from './HubEmptyState';

interface HubPostGridProps {
  posts: HubPost[];
  isLoading: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => void;
  isFetchingNextPage: boolean;
  currentUserId?: string;
  onApply: (post: HubPost, role: HubRole) => void;
  onViewOwnerPanel: (post: HubPost) => void;
  onViewFullBuild: (post: HubPost) => void;
  onToggleInterest: (post: HubPost) => void;
  onDelete?: (post: HubPost) => void;
  onEdit?: (post: HubPost) => void;
  onAddRole?: (post: HubPost) => void;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07
    }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } }
};

export const HubPostGrid: React.FC<HubPostGridProps> = React.memo(({
  posts,
  isLoading,
  hasNextPage,
  fetchNextPage,
  isFetchingNextPage,
  currentUserId,
  onApply,
  onViewOwnerPanel,
  onViewFullBuild,
  onToggleInterest,
  onDelete,
  onEdit,
  onAddRole,
}) => {
  const loaderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading && posts.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 grid grid-cols-1 md:grid-cols-2 gap-[16px] md:gap-[20px]">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-96 bg-white/[0.02] border border-white/[0.06] animate-pulse rounded-[14px]"></div>
        ))}
      </div>
    );
  }

  if (posts.length === 0) {
    return <HubEmptyState />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
      <motion.div 
        className="grid grid-cols-1 md:grid-cols-2 gap-[16px] md:gap-[20px]"
        variants={containerVariants}
        initial="hidden"
        animate="show"
      >
        {posts.map(post => (
          <motion.div key={post.id} variants={itemVariants}>
            <HubPostCard
              post={post}
              currentUserId={currentUserId}
              onApply={onApply}
              onViewOwnerPanel={onViewOwnerPanel}
              onViewFullBuild={onViewFullBuild}
              onToggleInterest={onToggleInterest}
              onDelete={onDelete}
              onEdit={onEdit}
              onAddRole={onAddRole}
            />
          </motion.div>
        ))}
      </motion.div>
      
      {/* Infinite scroll trigger */}
      <div ref={loaderRef} className="py-8 flex justify-center">
        {isFetchingNextPage && (
          <div className="w-8 h-8 border-4 border-[#7B2FFF]/30 border-t-[#7B2FFF] rounded-full animate-spin"></div>
        )}
      </div>
    </div>
  );
});

HubPostGrid.displayName = 'HubPostGrid';

