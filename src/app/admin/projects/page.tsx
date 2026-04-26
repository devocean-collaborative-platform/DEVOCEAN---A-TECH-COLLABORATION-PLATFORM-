'use client'

import React, { useState, useEffect } from 'react'
import { FolderGit2, Search, Trash2, ChevronLeft, ChevronRight, Eye, Heart, Terminal } from 'lucide-react'
import { format } from 'date-fns'

interface Project {
  id: string
  title: string
  tech_domain: string
  thumbnail_url: string | null
  view_count: number
  like_count: number
  created_at: string
  users: {
    full_name: string
    avatar_url: string
  }[] | {
    full_name: string
    avatar_url: string
  }
}

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleteReason, setDeleteReason] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchProjects = async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        sort: 'created_at',
        order: 'desc'
      })
      if (search.trim()) qs.set('domain', search.toLowerCase())

      const res = await fetch(`/api/admin/projects?${qs.toString()}`)
      const json = await res.json()
      
      if (json.projects) {
        setProjects(json.projects)
        setTotalItems(json.total)
        setTotalPages(Math.ceil(json.total / 20))
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [page, search])

  const handleDeleteClick = (project: Project) => {
    setProjectToDelete(project)
    setDeleteConfirmText('')
    setDeleteReason('')
    setDeleteModalOpen(true)
  }

  const confirmDelete = async () => {
    if (!projectToDelete || deleteConfirmText !== 'DELETE') return
    
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/admin/projects`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectToDelete.id,
          reason: deleteReason.trim() || 'No reason provided'
        })
      })
      
      if (!res.ok) {
        const err = await res.json()
        alert(`Failed: ${err.error}`)
      } else {
        fetchProjects()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setIsDeleting(false)
      setDeleteModalOpen(false)
      setProjectToDelete(null)
    }
  }

  return (
    <div className="flex flex-col gap-8 pb-20">
      <div className="flex flex-col gap-2">
        <h1 className="font-lexend font-bold text-[32px] text-white">Project Management</h1>
        <p className="font-mona text-[#A0A0A0] text-[14px]">Monitor and manage all user-submitted portfolios.</p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-4 bg-[#111] border border-white/[0.05] p-4 rounded-xl">
        <div className="relative flex-1 max-w-[400px]">
          <Search className="w-4 h-4 text-[#888] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            type="text"
            placeholder="Search by tech domain (e.g. AI, Web)..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg pl-9 pr-4 py-2 font-mona text-[13px] text-white focus:border-[#7B2FFF] outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="w-full bg-[#111] border border-white/[0.05] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A0A0A] border-b border-white/[0.05]">
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Project</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Creator</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Domain</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Metrics</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Date</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center py-12 text-[#888] font-mono text-[13px]">Loading projects...</td></tr>
              ) : projects.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-[#888] font-mono text-[13px]">No projects found.</td></tr>
              ) : (
                projects.map(project => {
                  const user = Array.isArray(project.users) ? project.users[0] : project.users
                  return (
                    <tr key={project.id} className="border-b border-white/[0.02] hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          {project.thumbnail_url ? (
                            <img src={project.thumbnail_url} className="w-10 h-10 rounded-md border border-white/10 object-cover" />
                          ) : (
                            <div className="w-10 h-10 rounded-md bg-white/[0.05] border border-white/10 flex items-center justify-center">
                              <Terminal className="w-4 h-4 text-[#888]" />
                            </div>
                          )}
                          <span className="text-[14px] font-lexend font-medium text-white line-clamp-1 max-w-[200px]">{project.title}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <img src={user?.avatar_url || 'https://www.gravatar.com/avatar/000?d=mp&f=y'} className="w-6 h-6 rounded-full" />
                          <span className="text-[13px] font-mona text-[#D0D0D0]">{user?.full_name || 'Unknown'}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="px-2 py-1 rounded bg-[#7B2FFF]/10 text-[#7B2FFF] text-[11px] font-mono uppercase tracking-wider">{project.tech_domain || 'Uncategorized'}</span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-4 text-[#A0A0A0] text-[13px] font-mono">
                          <span className="flex items-center gap-1"><Heart className="w-3.5 h-3.5 text-pink-500/70" /> {project.like_count || 0}</span>
                          <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5 text-blue-400/70" /> {project.view_count || 0}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-[13px] font-mona text-[#888]">
                        {format(new Date(project.created_at), 'MMM d, yyyy')}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <button 
                          onClick={() => handleDeleteClick(project)}
                          className="p-1.5 rounded-md hover:bg-red-500/20 text-[#888] hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
            Showing {(page - 1) * 20 + 1}-{Math.min(page * 20, totalItems)} of {totalItems} projects
          </span>
          <div className="flex items-center gap-2">
            <button 
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
              className="p-1.5 rounded-md border border-white/10 text-[#888] hover:text-white disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-[13px] text-white px-2">Page {page} of {Math.max(1, totalPages)}</span>
            <button 
              disabled={page === totalPages || totalPages === 0}
              onClick={() => setPage(p => p + 1)}
              className="p-1.5 rounded-md border border-white/10 text-[#888] hover:text-white disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && projectToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#111] border border-red-500/30 rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <h3 className="font-lexend font-bold text-[20px] text-red-500">Confirm Deletion</h3>
              <p className="font-mona text-[14px] text-[#A0A0A0] leading-relaxed">
                You are about to irreversibly delete the project <strong className="text-white">"{projectToDelete.title}"</strong>. 
                This action is logged for accountability.
              </p>
            </div>
            <div className="flex flex-col gap-2 mt-2">
              <span className="font-mono text-[11px] text-[#888] uppercase tracking-wider">Type DELETE to confirm:</span>
              <input 
                type="text"
                placeholder="DELETE"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-full bg-[#0A0A0A] border border-red-500/20 rounded-lg px-4 py-2 font-mono text-[14px] text-white focus:border-red-500 outline-none"
              />
            </div>
            <div className="flex flex-col gap-2 mt-2">
              <span className="font-mono text-[11px] text-[#888] uppercase tracking-wider">Deletion Reason (optional):</span>
              <textarea 
                placeholder="e.g. Violates community guidelines"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-4 py-2 font-mona text-[13px] text-white focus:border-[#7B2FFF] outline-none resize-none h-20"
              />
            </div>
            <div className="flex gap-3 justify-end mt-4">
              <button 
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-lg font-mona text-[14px] text-white hover:bg-white/[0.05] transition-colors"
              >
                Cancel
              </button>
              <button 
                disabled={deleteConfirmText !== 'DELETE' || isDeleting}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg font-mona text-[14px] font-bold bg-red-500 text-white hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isDeleting ? 'Deleting...' : 'Delete Project'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

