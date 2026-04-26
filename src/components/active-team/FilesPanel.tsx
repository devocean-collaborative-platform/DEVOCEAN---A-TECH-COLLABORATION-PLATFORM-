"use client"

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  FileText, Search, Download, ExternalLink, 
  Image as ImageIcon, FileCode, Film, 
  FileBox, Filter, SortAsc, SortDesc 
} from 'lucide-react'
import { DecryptedMessage } from '@/types/message.types'
import { ShinyButton } from '@/components/ui/ShinyButton'

interface FilesPanelProps {
  messages: DecryptedMessage[]
  members: any[]
}

export function FilesPanel({ messages, members }: FilesPanelProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'image' | 'other'>('all')
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')

  // Extract all messages that are of type 'file' or 'image' OR have an attachment_url
  const allFiles = messages.filter(m => 
    (m.message_type === 'file' || m.message_type === 'image' || m.attachment_url) && 
    !m.is_deleted
  ).map(m => ({
    id: m.id,
    name: m.attachment_name || 'Unnamed File',
    url: m.attachment_url!,
    size: m.attachment_size,
    type: m.attachment_mime_type,
    category: m.message_type === 'image' || (m.attachment_mime_type?.startsWith('image/')) ? 'image' : 'other',
    uploadedAt: m.created_at,
    uploaderId: m.sender_id,
    uploaderName: m.sender.full_name,
    uploaderAvatar: m.sender.avatar_url
  }))

  const filteredFiles = allFiles.filter(f => {
    const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          f.uploaderName.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesFilter = filterType === 'all' || f.category === filterType
    return matchesSearch && matchesFilter
  }).sort((a, b) => {
    const timeA = new Date(a.uploadedAt).getTime()
    const timeB = new Date(b.uploadedAt).getTime()
    return sortOrder === 'desc' ? timeB - timeA : timeA - timeB
  })

  const formatSize = (bytes?: number | null) => {
    if (!bytes) return 'Unknown size'
    const units = ['B', 'KB', 'MB', 'GB']
    let size = bytes
    let unitIndex = 0
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024
      unitIndex++
    }
    return `${size.toFixed(1)} ${units[unitIndex]}`
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'image': return <ImageIcon className="w-5 h-5 text-purple-400" />
      default: return <FileBox className="w-5 h-5 text-emerald-400" />
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#000000] p-6 lg:p-8 overflow-hidden">
      <div className="max-w-7xl mx-auto w-full flex flex-col h-full gap-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-[#7B2FFF]/10 border border-[#7B2FFF]/20 flex items-center justify-center text-[#7B2FFF]">
                <FileBox className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-lexend font-bold text-lg md:text-2xl text-white tracking-tight">Team Gallery</h1>
                <p className="font-mona text-[11px] md:text-[13px] text-[#555] uppercase tracking-wider">All shared files and media</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
             {/* Search */}
            <div className="relative group w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 group-focus-within:text-brand-purple transition-colors" />
              <input 
                type="text"
                placeholder="Search files..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 bg-white/[0.03] border border-white/[0.08] rounded-xl pl-10 pr-4 font-mona text-[13px] text-white focus:outline-none focus:border-brand-purple/40 focus:bg-white/[0.05] transition-all placeholder:text-white/10"
              />
            </div>
            
            <button 
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="h-10 w-10 flex items-center justify-center bg-white/[0.03] border border-white/[0.08] rounded-xl text-white/40 hover:text-white transition-colors"
              title="Sort by date"
            >
              {sortOrder === 'desc' ? <SortDesc className="w-4 h-4" /> : <SortAsc className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {[
            { id: 'all', label: 'All Files', icon: Filter },
            { id: 'image', label: 'Images', icon: ImageIcon },
            { id: 'other', label: 'Other', icon: FileBox }
          ].map(type => (
            <button
              key={type.id}
              onClick={() => setFilterType(type.id as any)}
              className={`
                flex items-center gap-2 px-4 py-2 rounded-full font-mona text-[13px] whitespace-nowrap transition-all border
                ${filterType === type.id 
                  ? 'bg-[#7B2FFF]/10 border-[#7B2FFF]/30 text-white shadow-[0_0_15px_rgba(123,47,255,0.15)]' 
                  : 'bg-white/[0.02] border-white/5 text-[#555] hover:text-white/70 hover:border-white/10'}
              `}
            >
              <type.icon className="w-3.5 h-3.5 md:w-4 md:h-4" />
              <span className="text-[11px] md:text-[13px]">{type.label}</span>
            </button>
          ))}
        </div>

        {/* Files Grid */}
        <div className="flex-1 overflow-y-auto custom-scrollbar -mr-2 pr-2">
          {filteredFiles.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              <AnimatePresence mode='popLayout'>
                {filteredFiles.map((file, idx) => (
                  <motion.div
                    layout
                    key={file.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.3, delay: idx * 0.02 }}
                    className="group bg-[#0D0D0D] border border-white/[0.06] rounded-2xl overflow-hidden hover:border-brand-purple/40 transition-all duration-300"
                  >
                    {/* Preview Area */}
                    <div className="aspect-video relative bg-black/40 flex items-center justify-center overflow-hidden">
                      {file.category === 'image' ? (
                        <img 
                          src={file.url} 
                          alt={file.name}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-white/[0.03] flex items-center justify-center border border-white/[0.06]">
                            {getCategoryIcon(file.category)}
                          </div>
                          <span className="font-jetbrains text-[9px] text-[#444] uppercase tracking-tighter">
                            {file.type?.split('/')[1] || 'FILE'}
                          </span>
                        </div>
                      )}
                      
                      {/* Hover Actions */}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                        <button 
                          onClick={() => window.open(file.url, '_blank')}
                          className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:scale-110 transition-transform shadow-xl"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => window.open(file.url, '_blank')}
                          className="w-10 h-10 rounded-full bg-brand-purple text-white flex items-center justify-center hover:scale-110 transition-transform shadow-xl shadow-brand-purple/20"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Meta */}
                    <div className="p-3 md:p-4 border-t border-white/[0.04]">
                      <h3 className="font-mona font-bold text-[12px] md:text-[14px] text-white truncate mb-1" title={file.name}>
                        {file.name}
                      </h3>
                      <div className="flex items-center justify-between">
                         <p className="font-jetbrains text-[9px] md:text-[10px] text-[#555] uppercase">{formatSize(file.size)}</p>
                         <p className="font-jetbrains text-[9px] md:text-[10px] text-[#444]">{new Date(file.uploadedAt).toLocaleDateString()}</p>
                      </div>
                      
                      <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center gap-2">
                        <img 
                          src={file.uploaderAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${file.uploaderName}`} 
                          className="w-5 h-5 rounded-full border border-white/10" 
                        />
                        <span className="font-mona text-[10px] md:text-[11px] text-white/40 truncate flex-1">
                          {file.uploaderName}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-32 text-center opacity-50">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                <FileBox className="w-8 h-8 text-[#333]" />
              </div>
              <p className="font-lexend text-white text-lg">No files found</p>
              <p className="font-mona text-[#777] text-sm">Shared chat attachments will appear here automatically.</p>
            </div>
          )}
        </div>

        {/* Footer Info */}
        <div className="py-4 border-t border-white/[0.04] flex items-center justify-between px-2">
          <p className="font-mona text-[11px] text-white/30 italic">
            Tip: Files are automatically organized from the chat messages.
          </p>
          <div className="flex items-center gap-4 text-[11px] font-jetbrains uppercase tracking-widest text-[#555]">
            <span>{filteredFiles.length} Shared Items</span>
          </div>
        </div>

      </div>
    </div>
  )
}

