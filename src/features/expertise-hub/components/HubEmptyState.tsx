"use client";
import React from 'react';
import { Telescope } from 'lucide-react';
import { motion } from 'framer-motion';

interface HubEmptyStateProps {
  message?: string;
}

export const HubEmptyState: React.FC<HubEmptyStateProps> = ({ 
  message = "No projects found matching your criteria." 
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center p-16 text-center"
    >
      <div 
        className="w-16 h-16 rounded-full flex items-center justify-center mb-6"
        style={{
          background: 'rgba(0,212,255,0.05)',
          border: '1px solid rgba(0,212,255,0.2)'
        }}
      >
        <Telescope size={32} color="#00D4FF" />
      </div>
      <h3 
        className="text-white mb-2"
        style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 600, fontSize: '20px' }}
      >
        No builds found
      </h3>
      <p 
        className="text-[#A0A0A0] max-w-sm"
        style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '14px' }}
      >
        {message} Try adjusting your filters or search terms to find what you're looking for.
      </p>
    </motion.div>
  );
};

