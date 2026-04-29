import React from "react";

export default function Loading() {
  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header Skeleton */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-4">
            <div className="h-10 w-64 bg-white/5 rounded-lg animate-pulse" />
            <div className="h-4 w-96 bg-white/5 rounded-lg animate-pulse" />
          </div>
          <div className="h-12 w-48 bg-white/10 rounded-xl animate-pulse" />
        </div>

        {/* Stats Grid Skeleton */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white/5 border border-white/10 rounded-xl animate-pulse" />
          ))}
        </div>

        {/* List Skeleton */}
        <div className="space-y-6">
          <div className="h-8 w-48 bg-white/5 rounded-lg animate-pulse mb-6" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-white/5 border border-white/5 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
