'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useInfiniteQuery } from '@tanstack/react-query'
import { OpinionFeedItem } from '@/types/opinion.types'
import { OpinionCard } from '@/components/opinions/OpinionCard'
import dynamic from 'next/dynamic'

const CreateOpinionModal = dynamic(
  () => import('@/components/opinions/CreateOpinionModal').then(m => m.CreateOpinionModal),
  { ssr: false }
)
import { useAuth } from '@/hooks/useAuth'
import { useUser } from '@clerk/nextjs'
import { Image as ImageIcon, Clock, Flame, Lock } from 'lucide-react'
import { cn } from "@/lib/utils/cn"
import BorderGlow from '@/components/ui/BorderGlow'
import { SignInButton } from '@clerk/nextjs'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { OpinionSkeleton } from './OpinionSkeleton'
import { useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'

interface OpinionsFeedProps {
  sortOption: 'latest' | 'liked' | 'discussed' | 'saved'
  category: string
  searchQuery?: string
  isDayMode?: boolean
}

export function OpinionsFeed({ sortOption, category, searchQuery, isDayMode }: OpinionsFeedProps) {
  const { user, isLoaded: isUserLoaded } = useUser()
  const { userId, authStatus } = useAuth()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const queryClient = useQueryClient()

  // Explicitly check for unauthenticated state to avoid the raw fetch error
  const isUnauthenticated = (isUserLoaded && authStatus !== 'loading') && !userId;

  useEffect(() => {
    async function checkAdmin() {
      try {
        const res = await fetch('/api/admin/check')
        const data = await res.json()
        setIsAdmin(data.isAdmin)
      } catch (err) {
        console.error('Failed to check admin status', err)
      }
    }
    if (user) checkAdmin()
  }, [user])

  // Infinite Query Setup
  const fetchOpinions = async ({ pageParam = 0 }) => {
    const url = new URL(`/api/opinions`, window.location.origin)
    url.searchParams.append('limit', '10')
    url.searchParams.append('pageParam', pageParam.toString())
    url.searchParams.append('sort', sortOption)
    if (category && category !== 'All') {
      url.searchParams.append('category', category)
    }
    if (searchQuery) {
      url.searchParams.append('search', searchQuery)
    }
    
    const res = await fetch(url.toString())
    if (!res.ok) {
      if (res.status === 401) throw new Error('AUTH_REQUIRED')
      throw new Error('Failed to fetch')
    }
    return res.json()
  }

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    status
  } = useInfiniteQuery({
    queryKey: ['opinions', sortOption, category, searchQuery],
    queryFn: fetchOpinions,
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!userId, // Disable query if not logged in to avoid the flash of error
  })

  // Intersection Observer for Infinite Scroll
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage()
      }
    }, { threshold: 1.0 })

    const sentinel = document.getElementById('feed-sentinel')
    if (sentinel) observer.observe(sentinel)

    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  // ── Real-time Comment Counts ──────────────────────────────────────────────
  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel('opinion_metrics_realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'opinions' },
        (payload: any) => {
          // Manually update the infinite query cache
          queryClient.setQueryData(['opinions', sortOption, category, searchQuery], (oldData: any) => {
            if (!oldData) return oldData
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                items: page.items.map((item: any) => 
                  item.id === payload.new.id 
                    ? { ...item, comment_count: payload.new.comment_count, like_count: payload.new.like_count } 
                    : item
                )
              }))
            }
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [queryClient, sortOption, category, searchQuery])

  const opinions = data?.pages.flatMap((page) => page.items) as OpinionFeedItem[] || []

  // Reusable Login Required UI
  const LoginRequiredCard = () => (
    <div className="w-full max-w-md mx-auto py-10 px-4">
      <BorderGlow 
        glowColor="180 100 50" 
        backgroundColor="#050505"
        borderRadius={24}
        glowIntensity={0.6}
        animated={true}
        colors={['#00F5FF', '#7B2FFF', '#00F5FF']}
      >
        <div className="p-8 flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-xl bg-[#00F5FF]/10 border border-[#00F5FF]/20 flex items-center justify-center mb-6">
            <Lock className="w-6 h-6 text-[#00F5FF]" />
          </div>

          <h2 className="font-lexend font-medium text-xl text-white mb-3 tracking-tight uppercase leading-snug">
            TO EXPLORE USERS OPINIONS AND <br /> TO SHARE OPINIONS
          </h2>
          
          <p className="font-lexend text-white/50 text-[13px] font-medium mb-8 tracking-widest uppercase">
            YOU NEED TO LOGIN FIRST
          </p>

          <SignInButton mode="modal">
            <ShinyButton
              variant="primary"
              className="px-8 py-3.5 text-[12px] font-bold tracking-widest uppercase rounded-xl"
            >
              Join DEVOCEAN
            </ShinyButton>
          </SignInButton>
        </div>
      </BorderGlow>
    </div>
  )

  return (
    <div className={cn("w-full mx-auto flex flex-col gap-6 transition-colors duration-500")}>
      
      {/* ── Share Modal & Trigger ──────────────────────────────────────────────── */}
      <CreateOpinionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />


      {/* ── Feed List ──────────────────────────────────────────────────────── */}
      {(status === 'pending' && userId) ? (
        <div className="flex flex-col sm:gap-4">
           {[1, 2, 3].map(i => (
             <OpinionSkeleton key={i} isDayMode={isDayMode} />
           ))}
        </div>
      ) : (status === 'error' || isUnauthenticated) ? (
        <LoginRequiredCard />
      ) : (
        <div className={cn("flex flex-col", isDayMode ? "gap-3" : "gap-4")}>
          {opinions.map((opinion) => (
            <OpinionCard key={opinion.id} opinion={opinion} isDayMode={isDayMode} isAdmin={isAdmin} />
          ))}
          
          <div id="feed-sentinel" className={cn("h-10 w-full mb-10 text-center flex items-center justify-center mt-4 text-[11px] font-bold tracking-wider uppercase", isDayMode ? "text-gray-400" : "text-white/20")}>
            {isFetchingNextPage ? (
              <span className="w-6 h-6 border-2 border-brand-purple/20 border-t-brand-purple rounded-full animate-spin" />
            ) : hasNextPage ? (
              <span>Scroll for more</span>
            ) : opinions.length > 0 ? (
              <span>You've reached the end</span>
            ) : (
              <span className="text-muted-foreground normal-case font-medium">No opinions found. Be the first to share one!</span>
            )}
          </div>
        </div>
      )}
      
    </div>
  )
}

