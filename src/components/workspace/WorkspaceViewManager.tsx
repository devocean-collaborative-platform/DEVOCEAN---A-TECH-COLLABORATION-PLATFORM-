'use client'

import React, { useState, useEffect } from 'react'
import { WorkspaceHeader } from './WorkspaceHeader'
import { WorkspaceChat } from './WorkspaceChat'
import { GitHubActivity } from './github/GitHubActivity'
import { MessageSquare, Layers, Github } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import type { WorkspaceHeaderProps, WorkspaceChatProps } from './types'

interface WorkspaceViewManagerProps {
  workspace: any
  members: any[]
  myRole: string
  currentUserId: string
}

export function WorkspaceViewManager({ workspace, members, myRole, currentUserId }: WorkspaceViewManagerProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'tasks' | 'github'>('chat')

  return (
    <div className="flex-1 flex flex-col min-w-0 border-l border-white/5 relative z-0 bg-[#060606]">
      <WorkspaceHeader 
        workspace={workspace} 
        members={members} 
        myRole={myRole} 
      />

      {/* Main Navigation Sub-header */}
      <div className="px-6 py-4 border-b border-white/5 flex items-center gap-4 bg-[#0A0A0A]">
        {(['chat', 'tasks', 'github'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-lexend font-bold transition-all border",
              activeTab === tab 
                ? "bg-[#625DF5]/10 border-[#625DF5]/30 text-[#625DF5] shadow-[0_0_20px_rgba(98,93,245,0.1)]" 
                : "bg-white/5 border-transparent text-white/40 hover:text-white/60 hover:bg-white/10"
            )}
          >
            {tab === 'chat' && <MessageSquare className="w-4 h-4" />}
            {tab === 'tasks' && <Layers className="w-4 h-4" />}
            {tab === 'github' && <Github className="w-4 h-4" />}
            <span className="capitalize">{tab}</span>
          </button>
        ))}
      </div>
      
      <div className="flex-1 overflow-hidden relative">
        {activeTab === 'chat' && (
          <WorkspaceChat 
            workspace={workspace} 
            currentUserId={currentUserId} 
            members={members} 
          />
        )}

        {activeTab === 'github' && (
          <GitHubActivity workspaceId={workspace.id} />
        )}

        {activeTab === 'tasks' && (
          <div className="flex-1 h-full flex items-center justify-center text-white/20 font-mona uppercase tracking-widest">
            Tasks view coming soon...
          </div>
        )}
      </div>
    </div>
  )
}
