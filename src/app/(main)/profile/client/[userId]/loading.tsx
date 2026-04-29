import React from "react";

export default function Loading() {
  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-24">
      {/* Banner Skeleton */}
      <div className="w-full h-[140px] md:h-[200px] bg-white/5 animate-pulse" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Profile Header Skeleton */}
        <div className="flex flex-col md:flex-row md:items-end justify-between -mt-12 md:-mt-16 mb-12 gap-6">
          <div className="flex flex-col md:flex-row gap-6 items-center md:items-end text-center md:text-left">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-black bg-white/10 animate-pulse" />
            <div className="space-y-3 pb-2">
              <div className="h-8 w-48 bg-white/10 rounded-lg animate-pulse" />
              <div className="h-4 w-64 bg-white/5 rounded-lg animate-pulse" />
              <div className="h-4 w-40 bg-white/5 rounded-lg animate-pulse mx-auto md:mx-0" />
            </div>
          </div>
          <div className="flex gap-3 pb-2">
            <div className="h-10 w-10 bg-white/5 rounded-lg animate-pulse" />
            <div className="h-10 w-10 bg-white/5 rounded-lg animate-pulse" />
            <div className="h-10 w-32 bg-white/5 rounded-lg animate-pulse" />
          </div>
        </div>

        {/* Content Skeleton */}
        <div className="space-y-8">
          <div className="h-48 bg-white/5 border border-white/10 rounded-xl animate-pulse" />
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-white/5 border border-white/10 rounded-xl animate-pulse" />
            ))}
          </div>

          <div className="h-64 bg-white/5 border border-white/10 rounded-xl animate-pulse" />
        </div>
      </div>
    </div>
  );
}
