'use client'

import React, { useState, useEffect } from 'react'
import { Star, Check, X, Flag, Search, Filter, ArrowUpDown, ChevronLeft, ChevronRight, Award } from 'lucide-react'
import { format } from 'date-fns'

interface Review {
  id: string
  user_id: string
  review_text: string
  rating: number
  status: string
  is_featured: boolean
  created_at: string
  users: {
    full_name: string
    avatar_url: string
    primary_domain: string
    user_role: string
  }[] | {
    full_name: string
    avatar_url: string
    primary_domain: string
    user_role: string
  }
}

interface Stats {
  total_reviews: number
  approved_reviews: number
  average_rating: number
  five_star_count: number
  four_star_count: number
  three_star_count: number
  two_star_count: number
  one_star_count: number
}

// ─────────────────────────────────────────────────────────────────────────────
// Reviews Management Page
// ─────────────────────────────────────────────────────────────────────────────

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)

  // Filters
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortField, setSortField] = useState('created_at')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [search, setSearch] = useState('')

  const fetchReviews = async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        sort: sortField,
        order: sortOrder,
      })
      if (statusFilter !== 'all') {
        qs.set('status', statusFilter)
      }
      
      const res = await fetch(`/api/admin/reviews?${qs.toString()}`)
      const json = await res.json()
      
      if (json.reviews) {
        let list = json.reviews
        // Optional local search since API doesn't have it natively built in without RPC
        if (search.trim()) {
          const lower = search.toLowerCase()
          list = list.filter((r: any) => {
            const u = Array.isArray(r.users) ? r.users[0] : r.users
            return r.review_text.toLowerCase().includes(lower) || 
                   (u?.full_name || '').toLowerCase().includes(lower)
          })
        }
        setReviews(list)
        setTotalItems(json.total)
        setTotalPages(Math.ceil(json.total / 20))
      }
      if (json.stats) {
        setStats(json.stats)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReviews()
  }, [page, statusFilter, sortField, sortOrder, search]) // NOTE: Real-world often debounces search, here we let it trigger

  const handleModerate = async (reviewId: string, action: 'approve' | 'reject' | 'flag' | 'feature') => {
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ review_id: reviewId, action })
      })
      if (res.ok) {
        fetchReviews()
      } else {
        const err = await res.json()
        alert(`Failed: ${err.error}`)
      }
    } catch (e) {
      console.error(e)
    }
  }

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')
    } else {
      setSortField(field)
      setSortOrder('desc')
    }
  }

  const renderDistribution = () => {
    if (!stats || stats.approved_reviews === 0) return null
    const dist = [
      { label: '5★', count: stats.five_star_count },
      { label: '4★', count: stats.four_star_count },
      { label: '3★', count: stats.three_star_count },
      { label: '2★', count: stats.two_star_count },
      { label: '1★', count: stats.one_star_count },
    ]
    return (
      <div className="flex gap-4 items-center bg-[#111] border border-white/[0.05] p-6 rounded-2xl">
        <div className="flex-shrink-0 text-center mr-4">
          <div className="text-[40px] font-lexend font-bold text-[#F59E0B] leading-none mb-1">
            {Number(stats.average_rating).toFixed(1)}
          </div>
          <div className="text-[12px] font-mona text-[#888]">Avg Rating</div>
        </div>
        <div className="flex flex-col gap-1 w-full max-w-[300px]">
          {dist.map(d => (
            <div key={d.label} className="flex items-center gap-2">
              <span className="text-[12px] font-mono text-[#A0A0A0] w-6">{d.label}</span>
              <div className="flex-1 h-2 bg-[#333] rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#F59E0B]" 
                  style={{ width: `${(d.count / stats.approved_reviews) * 100}%` }}
                />
              </div>
              <span className="text-[12px] font-mono text-[#888] w-8 text-right">{d.count}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 pb-20">
      
      <div className="flex flex-col gap-2">
        <h1 className="font-lexend font-bold text-[32px] text-white">Review Management</h1>
        <p className="font-mona text-[#A0A0A0] text-[14px]">Administer and moderate all platform feedback.</p>
      </div>

      {renderDistribution()}

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-[#111] border border-white/[0.05] p-4 rounded-xl">
        <div className="flex flex-1 items-center gap-4 w-full">
          <div className="relative flex-1 max-w-[300px]">
            <Search className="w-4 h-4 text-[#888] absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text"
              placeholder="Search reviews..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg pl-9 pr-4 py-2 font-mona text-[13px] text-white focus:border-[#7B2FFF] outline-none"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#888]" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              className="bg-[#0A0A0A] border border-white/10 rounded-lg px-3 py-2 font-mona text-[13px] text-white outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="flagged">Flagged</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="w-full bg-[#111] border border-white/[0.05] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A0A0A] border-b border-white/[0.05]">
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('created_at')}>
                  <div className="flex items-center gap-2">Date {sortField === 'created_at' && <ArrowUpDown className="w-3 h-3" />}</div>
                </th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">User</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Role</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('rating')}>
                  <div className="flex items-center gap-2">Rating {sortField === 'rating' && <ArrowUpDown className="w-3 h-3" />}</div>
                </th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Preview</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('status')}>
                  <div className="flex items-center gap-2">Status {sortField === 'status' && <ArrowUpDown className="w-3 h-3" />}</div>
                </th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-[#888] font-mono text-[13px]">Loading reviews...</td>
                </tr>
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-[#888] font-mono text-[13px]">No reviews found.</td>
                </tr>
              ) : (
                reviews.map(review => {
                  const user = Array.isArray(review.users) ? review.users[0] : review.users
                  const RowStatus = () => {
                    if (review.status === 'approved') {
                      return (
                        <span className="flex-col gap-1 items-start inline-flex">
                          <span className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-500 text-[11px] font-mono font-bold uppercase tracking-wider">Approved</span>
                          {review.is_featured && <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 text-[10px] font-mono font-bold uppercase tracking-wider">Featured</span>}
                        </span>
                      )
                    }
                    if (review.status === 'pending') return <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-[11px] font-mono font-bold uppercase tracking-wider">Pending</span>
                    if (review.status === 'rejected') return <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-500 text-[11px] font-mono font-bold uppercase tracking-wider">Rejected</span>
                    if (review.status === 'flagged') return <span className="px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 text-[11px] font-mono font-bold uppercase tracking-wider">Flagged</span>
                    return null
                  }

                  return (
                    <tr key={review.id} className="border-b border-white/[0.02] hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap text-[13px] font-mona text-[#A0A0A0]">
                        {format(new Date(review.created_at), 'MMM d, yyyy')}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <img src={user?.avatar_url || 'https://www.gravatar.com/avatar/000?d=mp&f=y'} className="w-8 h-8 rounded-full border border-white/10" />
                          <div className="flex flex-col">
                            <span className="text-[14px] font-medium text-white">{user?.full_name || 'Unknown'}</span>
                            <span className="text-[12px] text-[#A0A0A0]">{user?.primary_domain || 'N/A'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                          user?.user_role === 'developer' 
                            ? 'bg-purple-500/10 text-purple-400' 
                            : 'bg-blue-500/10 text-blue-400'
                        }`}>
                          {user?.user_role || 'N/A'}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex gap-0.5 text-[#F59E0B]">
                          {[1,2,3,4,5].map(s => <Star key={s} className={`w-3.5 h-3.5 ${s <= review.rating ? 'fill-current' : 'text-white/10'}`} />)}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-[13px] font-mona text-[#D0D0D0] italic line-clamp-2 max-w-[300px]">
                          "{review.review_text}"
                        </p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <RowStatus />
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          {review.status !== 'approved' && (
                            <button onClick={() => handleModerate(review.id, 'approve')} title="Approve" className="p-1.5 rounded-md hover:bg-green-500/20 text-[#888] hover:text-green-500 transition-colors"><Check className="w-4 h-4" /></button>
                          )}
                          {!review.is_featured && review.status === 'approved' && (
                            <button onClick={() => handleModerate(review.id, 'feature')} title="Feature" className="p-1.5 rounded-md hover:bg-cyan-500/20 text-[#888] hover:text-cyan-400 transition-colors"><Award className="w-4 h-4" /></button>
                          )}
                          {review.status !== 'flagged' && (
                            <button onClick={() => handleModerate(review.id, 'flag')} title="Flag" className="p-1.5 rounded-md hover:bg-orange-500/20 text-[#888] hover:text-orange-500 transition-colors"><Flag className="w-4 h-4" /></button>
                          )}
                          {review.status !== 'rejected' && (
                            <button onClick={() => handleModerate(review.id, 'reject')} title="Reject" className="p-1.5 rounded-md hover:bg-red-500/20 text-[#888] hover:text-red-500 transition-colors"><X className="w-4 h-4" /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 bg-[#0A0A0A] border-t border-white/[0.05] flex items-center justify-between">
          <span className="font-mona text-[13px] text-[#888]">
            Showing {(page - 1) * 20 + 1}-{Math.min(page * 20, totalItems)} of {totalItems} reviews
          </span>
          <div className="flex items-center gap-2">
            <button 
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
              className="p-1.5 rounded-md border border-white/10 text-[#888] hover:text-white disabled:opacity-30 disabled:hover:text-[#888] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-[13px] text-white px-2">Page {page} of {Math.max(1, totalPages)}</span>
            <button 
              disabled={page === totalPages || totalPages === 0}
              onClick={() => setPage(p => p + 1)}
              className="p-1.5 rounded-md border border-white/10 text-[#888] hover:text-white disabled:opacity-30 disabled:hover:text-[#888] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

    </div>
  )
}

