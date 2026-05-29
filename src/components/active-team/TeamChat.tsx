"use client"

import React, { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Popover from '@radix-ui/react-popover'
import * as Dialog from '@radix-ui/react-dialog'
import {
  Paperclip, Smile, AtSign, Send, Lock,
  FileText, Download, Video, Play, X, MoreHorizontal, Settings, Archive, Trash, Edit2, MessageSquare, Share2, Plus,
  ExternalLink, Link2, Github, Film, Hash, Reply, Youtube, Search, Filter,
  BarChart3, CalendarDays, ShieldAlert, Vote, Calendar, MoreVertical, Clock, GitPullRequest
} from 'lucide-react'
import { ActivityLogModal } from '../workspace/ActivityLogModal'
import { CodeReviewRequestCard } from '../workspace/CodeReviewRequestCard'
import { CreateCodeReviewModal } from '../workspace/CreateCodeReviewModal'

import { toast } from 'sonner'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { encryptMessage } from '@/lib/encryption/crypto'
import * as keyCache from '@/lib/encryption/keyCache'
import { deriveTeamKey } from '@/lib/encryption/keyDerive'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import type { Workspace, WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import type { DecryptedMessage, DiscussionThread, SharedLink, TypingUser } from '@/types/message.types'
import { useTeamStore } from '@/store/useTeamStore'
import { createClient } from '@/lib/supabase/client'
import { toggleReactionAction, sendMessageAction } from '@/app/actions/chat'
import { useThreadReplies } from '@/lib/realtime/useThreadReplies'
import { usePollsEvents } from '@/lib/realtime/usePollsEvents'
import type { Poll, PollOption, PollResponse, MeetingEvent } from '@/types/polls_events.types'
import { PollCard } from './PollCard'
import { MeetingEventCard } from './MeetingEventCard'
import { CreatePollModal } from './CreatePollModal'
import { CreateEventModal } from './CreateEventModal'

// ─── Link type detection ────────────────────────────────────────────────────

type ValidLinkType =
  | 'github_pr' | 'github_repo' | 'github' | 'figma'
  | 'youtube'
  | 'zoom' | 'meet' | 'teams' | 'whereby' | 'video_call'
  | 'loom' | 'vercel' | 'meeting' | 'other' | 'generic'

function classifyUrl(url: string): ValidLinkType {
  if (/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+/i.test(url)) return 'github_pr'
  if (/github\.com\/[^/\s]+\/[^/\s]+/i.test(url)) return 'github_repo'
  if (/github\.com/i.test(url)) return 'github'
  if (/(youtube\.com|youtu\.be)/i.test(url)) return 'youtube'
  if (/figma\.com/i.test(url)) return 'figma'
  if (/zoom\.us/i.test(url)) return 'zoom'
  if (/meet\.google\.com/i.test(url)) return 'meet'
  if (/teams\.microsoft\.com/i.test(url)) return 'teams'
  if (/whereby\.com/i.test(url)) return 'whereby'
  if (/loom\.com\/share/i.test(url)) return 'loom'
  if (/vercel\.app/i.test(url)) return 'vercel'
  if (/(zoom\.us|meet\.google\.com|teams\.microsoft\.com|whereby\.com|video|call)/i.test(url)) return 'video_call'
  return 'generic'
}

// ─── Offline queue ───────────────────────────────────────────────────────────
// Messages sent while offline are persisted to localStorage and replayed
// automatically when the browser regains connectivity.

const OFFLINE_QUEUE_KEY = 'devocean:offline_msg_queue'

type QueuedMessage = {
  payload: Parameters<typeof postMessageApi>[0]
  queuedAt: number
}

function enqueueOfflineMessage(payload: Parameters<typeof postMessageApi>[0]) {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY)
    const queue: QueuedMessage[] = raw ? JSON.parse(raw) : []
    queue.push({ payload, queuedAt: Date.now() })
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue))
  } catch {
    // localStorage unavailable (SSR / private mode) — silently skip
  }
}

async function flushOfflineQueue() {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY)
    if (!raw) return
    const queue: QueuedMessage[] = JSON.parse(raw)
    if (!queue.length) return
    localStorage.removeItem(OFFLINE_QUEUE_KEY)
    for (const item of queue) {
      // Discard messages older than 24 h to avoid ghost messages
      if (Date.now() - item.queuedAt < 86_400_000) {
        await postMessageApi(item.payload).catch(() => {})
      }
    }
  } catch {
    // Corrupt queue — clear it
    localStorage.removeItem(OFFLINE_QUEUE_KEY)
  }
}

// Replay queued messages whenever the tab comes back online
if (typeof window !== 'undefined') {
  window.addEventListener('online', flushOfflineQueue)
}

const EMOJI_CATEGORIES = [
  { id: 'all', name: 'All' },
  { id: 'smileys', name: 'Smileys' },
  { id: 'gestures', name: 'Gestures' },
  { id: 'tech', name: 'Tech' },
  { id: 'symbols', name: 'Symbols' }
]

const EMOJIS_DATA = [
  // Smileys & Emotion
  { char: '😀', category: 'smileys', name: 'grinning smile happy laugh joy' },
  { char: '😃', category: 'smileys', name: 'smile happy laugh joy' },
  { char: '😄', category: 'smileys', name: 'smile happy laugh joy' },
  { char: '😁', category: 'smileys', name: 'grin happy laugh joy' },
  { char: '😆', category: 'smileys', name: 'laugh happy joy' },
  { char: '😅', category: 'smileys', name: 'sweat smile happy' },
  { char: '😂', category: 'smileys', name: 'joy tears laugh lol cry' },
  { char: '🤣', category: 'smileys', name: 'rofl lol laugh' },
  { char: '😊', category: 'smileys', name: 'blush smile happy' },
  { char: '😇', category: 'smileys', name: 'angel innocent halo' },
  { char: '🙂', category: 'smileys', name: 'slight smile' },
  { char: '🙃', category: 'smileys', name: 'upside down' },
  { char: '😉', category: 'smileys', name: 'wink' },
  { char: '😌', category: 'smileys', name: 'relieved calm' },
  { char: '😍', category: 'smileys', name: 'heart eyes love admire' },
  { char: '🥰', category: 'smileys', name: 'hearts love warm' },
  { char: '😘', category: 'smileys', name: 'kiss blow' },
  { char: '😗', category: 'smileys', name: 'kiss' },
  { char: '😙', category: 'smileys', name: 'kiss' },
  { char: '😚', category: 'smileys', name: 'kiss closed eyes' },
  { char: '😋', category: 'smileys', name: 'yum delicious food' },
  { char: '😛', category: 'smileys', name: 'tongue' },
  { char: '😝', category: 'smileys', name: 'tongue squint' },
  { char: '😜', category: 'smileys', name: 'tongue wink crazy' },
  { char: '🤪', category: 'smileys', name: 'crazy goofy zany' },
  { char: '🤨', category: 'smileys', name: 'raised eyebrow skeptical' },
  { char: '🧐', category: 'smileys', name: 'monocle smart investigate' },
  { char: '🤓', category: 'smileys', name: 'nerd geek smart' },
  { char: '😎', category: 'smileys', name: 'cool sunglasses' },
  { char: '🤩', category: 'smileys', name: 'star struck amazed' },
  { char: '🥳', category: 'smileys', name: 'party celebrate' },
  { char: '😏', category: 'smileys', name: 'smirk' },
  { char: '😒', category: 'smileys', name: 'unamused unhappy' },
  { char: '😞', category: 'smileys', name: 'disappointed sad' },
  { char: '😔', category: 'smileys', name: 'pensive sad thoughtful' },
  { char: '😟', category: 'smileys', name: 'worried concern' },
  { char: '😕', category: 'smileys', name: 'confused puzzle' },
  { char: '🙁', category: 'smileys', name: 'slight frown' },
  { char: '☹️', category: 'smileys', name: 'frown sad' },
  { char: '😣', category: 'smileys', name: 'persevere struggle' },
  { char: '😖', category: 'smileys', name: 'confounded' },
  { char: '😫', category: 'smileys', name: 'tired weary' },
  { char: '😩', category: 'smileys', name: 'weary tired' },
  { char: '🥺', category: 'smileys', name: 'pleading beg cute eyes' },
  { char: '😢', category: 'smileys', name: 'cry sad tear' },
  { char: '😭', category: 'smileys', name: 'sob cry sad tears heavy' },
  { char: '😤', category: 'smileys', name: 'triumph angry steam' },
  { char: '😠', category: 'smileys', name: 'angry mad' },
  { char: '😡', category: 'smileys', name: 'rage angry mad red' },
  { char: '🤬', category: 'smileys', name: 'cursing swearing angry' },
  { char: '🤯', category: 'smileys', name: 'mind blown explode shock' },
  { char: '😳', category: 'smileys', name: 'flushed embarrassed shock' },
  { char: '🥵', category: 'smileys', name: 'hot red sweat' },
  { char: '🥶', category: 'smileys', name: 'cold blue freeze' },
  { char: '😱', category: 'smileys', name: 'scream fear shock gasp' },
  { char: '😨', category: 'smileys', name: 'fear scared' },
  { char: '😰', category: 'smileys', name: 'anxious sweat blue' },
  { char: '😥', category: 'smileys', name: 'sad relieved tear' },
  { char: '😓', category: 'smileys', name: 'sweat worry stress' },
  { char: '🤗', category: 'smileys', name: 'hugs warm' },
  { char: '🤔', category: 'smileys', name: 'think wonder analyze' },
  { char: '🤭', category: 'smileys', name: 'hand over mouth giggle' },
  { char: '🤫', category: 'smileys', name: 'shh quiet silence' },
  { char: '🤥', category: 'smileys', name: 'liar lie nose' },
  { char: '😶', category: 'smileys', name: 'no mouth silent' },
  { char: '😐', category: 'smileys', name: 'neutral blank face' },
  { char: '😑', category: 'smileys', name: 'expressionless blank' },
  { char: '😬', category: 'smileys', name: 'grimace awkward' },
  { char: 'roll eyes meh', category: 'smileys', name: 'roll eyes meh' },
  { char: '🙄', category: 'smileys', name: 'roll eyes meh' },
  { char: '😯', category: 'smileys', name: 'hushed surprise' },
  { char: '😦', category: 'smileys', name: 'frowning open mouth' },
  { char: '😧', category: 'smileys', name: 'anguished' },
  { char: '😮', category: 'smileys', name: 'gasp open mouth' },
  { char: '😲', category: 'smileys', name: 'astonished amaze' },
  { char: '🥱', category: 'smileys', name: 'yawn tired' },
  { char: '😴', category: 'smileys', name: 'sleep tired zzz' },
  { char: '🤤', category: 'smileys', name: 'drool delicious' },
  { char: '😪', category: 'smileys', name: 'sleepy tear' },
  { char: '😵', category: 'smileys', name: 'dizzy dead' },
  { char: '🤐', category: 'smileys', name: 'zipper mouth secret silent' },
  { char: '🥴', category: 'smileys', name: 'woozy drunk' },
  { char: '🤢', category: 'smileys', name: 'nausea sick green' },
  { char: '🤮', category: 'smileys', name: 'puke vomit sick' },
  { char: '🤧', category: 'smileys', name: 'sneeze sick' },
  { char: '😷', category: 'smileys', name: 'mask sick hospital' },
  { char: '🤒', category: 'smileys', name: 'thermometer sick fever' },
  { char: '🤕', category: 'smileys', name: 'bandage hurt head' },
  { char: '🤑', category: 'smileys', name: 'money rich green' },
  { char: '🤠', category: 'smileys', name: 'cowboy hat' },
  { char: '😈', category: 'smileys', name: 'devil horn purple happy' },
  { char: '👿', category: 'smileys', name: 'devil horn purple angry' },
  { char: '👹', category: 'smileys', name: 'ogre monster red' },
  { char: '👺', category: 'smileys', name: 'goblin red nose' },
  { char: '🤡', category: 'smileys', name: 'clown party' },
  { char: '💩', category: 'smileys', name: 'poop turd smile' },
  { char: '👻', category: 'smileys', name: 'ghost spooky' },
  { char: '💀', category: 'smileys', name: 'skull dead bones' },
  { char: '☠️', category: 'smileys', name: 'danger poison skull' },
  { char: '👽', category: 'smileys', name: 'alien space ufo' },
  { char: '👾', category: 'smileys', name: 'space invader retro game' },
  { char: '🤖', category: 'smileys', name: 'robot tech code AI' },
  { char: '🎃', category: 'smileys', name: 'halloween pumpkin' },
  { char: '😺', category: 'smileys', name: 'cat smile' },
  { char: '😸', category: 'smileys', name: 'cat grin' },
  { char: '😹', category: 'smileys', name: 'cat joy lol' },
  { char: '😻', category: 'smileys', name: 'cat love' },
  { char: '😼', category: 'smileys', name: 'cat smirk' },
  { char: '😽', category: 'smileys', name: 'cat kiss' },
  { char: '🙀', category: 'smileys', name: 'cat scream' },
  { char: '😿', category: 'smileys', name: 'cat cry' },
  { char: '😾', category: 'smileys', name: 'cat pout angry' },

  // Gestures & People
  { char: '👋', category: 'gestures', name: 'wave hello hi goodbye' },
  { char: '🤚', category: 'gestures', name: 'raised back hand' },
  { char: '🖐️', category: 'gestures', name: 'hand fingers spread' },
  { char: '✋', category: 'gestures', name: 'stop hand high five' },
  { char: '🖖', category: 'gestures', name: 'vulcan spock live long' },
  { char: '👌', category: 'gestures', name: 'ok perfect fine good' },
  { char: '🤌', category: 'gestures', name: 'italian hand chef request' },
  { char: '🤏', category: 'gestures', name: 'pinch small little' },
  { char: '✌️', category: 'gestures', name: 'victory peace two' },
  { char: '🤞', category: 'gestures', name: 'fingers crossed luck' },
  { char: '🤟', category: 'gestures', name: 'love you hand gesture' },
  { char: '🤘', category: 'gestures', name: 'rock on metal heavy' },
  { char: '🤙', category: 'gestures', name: 'call me phone' },
  { char: '👈', category: 'gestures', name: 'point left' },
  { char: '👉', category: 'gestures', name: 'point right' },
  { char: '👆', category: 'gestures', name: 'point up' },
  { char: '🖕', category: 'gestures', name: 'middle finger rude' },
  { char: '👇', category: 'gestures', name: 'point down' },
  { char: '☝️', category: 'gestures', name: 'point up index' },
  { char: '👍', category: 'gestures', name: 'thumbs up like approve agree yes ok' },
  { char: '👎', category: 'gestures', name: 'thumbs down dislike disapprove no' },
  { char: '✊', category: 'gestures', name: 'fist power raise' },
  { char: '👊', category: 'gestures', name: 'fist bump punch hit' },
  { char: '🤛', category: 'gestures', name: 'fist left' },
  { char: '🤜', category: 'gestures', name: 'fist right' },
  { char: '👏', category: 'gestures', name: 'clap applaud praise' },
  { char: '🙌', category: 'gestures', name: 'hooray celebrate hands' },
  { char: '👐', category: 'gestures', name: 'open hands' },
  { char: '🤲', category: 'gestures', name: 'palms together prayer' },
  { char: '🤝', category: 'gestures', name: 'handshake deal agree partner' },
  { char: '🙏', category: 'gestures', name: 'pray please thank you respect' },
  { char: '✍️', category: 'gestures', name: 'write pen sign documentation' },
  { char: '💅', category: 'gestures', name: 'nails polish manicure sassy' },
  { char: '🤳', category: 'gestures', name: 'selfie camera photo' },
  { char: '💪', category: 'gestures', name: 'muscle strong power gym work' },
  { char: '🦾', category: 'gestures', name: 'bionic arm robot tech' },
  { char: '🧠', category: 'gestures', name: 'brain smart intellectual think' },
  { char: '🧡', category: 'gestures', name: 'heart orange' },
  { char: '❤️', category: 'gestures', name: 'heart red love' },
  { char: '🔥', category: 'gestures', name: 'fire hot lit awesome peak' },

  // Tech & Work
  { char: '💻', category: 'tech', name: 'laptop computer dev code programming' },
  { char: '🖥️', category: 'tech', name: 'desktop screen monitor tech workspace' },
  { char: '🖨️', category: 'tech', name: 'printer office paper' },
  { char: '⌨️', category: 'tech', name: 'keyboard typing write' },
  { char: '🖱️', category: 'tech', name: 'mouse click navigate' },
  { char: '🖲️', category: 'tech', name: 'trackball mouse' },
  { char: '💾', category: 'tech', name: 'floppy save disk retro' },
  { char: '💿', category: 'tech', name: 'cd disc dvd' },
  { char: '📀', category: 'tech', name: 'dvd gold disc' },
  { char: '💡', category: 'tech', name: 'lightbulb idea bright smart solution' },
  { char: '🚀', category: 'tech', name: 'rocket launch fast boost deploy' },
  { char: '⚙️', category: 'tech', name: 'gear settings engine workspace configuration' },
  { char: '🔨', category: 'tech', name: 'hammer build construct fix dev' },
  { char: '🛠️', category: 'tech', name: 'tools hammer wrench repair dev' },
  { char: '🔧', category: 'tech', name: 'wrench repair fix construct' },
  { char: '🧱', category: 'tech', name: 'brick wall construct solid' },
  { char: '⛓️', category: 'tech', name: 'chains link connection secure' },
  { char: '🧲', category: 'tech', name: 'magnet attract pull force' },
  { char: '🔌', category: 'tech', name: 'plug electric power connect' },
  { char: '🔋', category: 'tech', name: 'battery power energy full charges' },
  { char: '⚡', category: 'tech', name: 'lightning bolt electricity fast spark' },
  { char: '📝', category: 'tech', name: 'memo notepad write text notes' },
  { char: '📅', category: 'tech', name: 'calendar date schedule event' },
  { char: '📊', category: 'tech', name: 'chart analytics graph growth data' },
  { char: '📈', category: 'tech', name: 'chart up growth trend success' },
  { char: '📉', category: 'tech', name: 'chart down loss trend' },
  { char: '📋', category: 'tech', name: 'clipboard task checklist list' },
  { char: '📁', category: 'tech', name: 'folder file document archive' },
  { char: '📂', category: 'tech', name: 'folder open file archive' },
  { char: '🔒', category: 'tech', name: 'lock secure safe key encrypt e2ee' },
  { char: '🔓', category: 'tech', name: 'unlock open access secure decryption' },
  { char: '🔑', category: 'tech', name: 'key access password decrypt' },
  { char: '🛡️', category: 'tech', name: 'shield security protect safe admin owner' },
  { char: '🔔', category: 'tech', name: 'bell notification alert sound' },
  { char: '📢', category: 'tech', name: 'megaphone broadcast announce' },
  { char: '🔍', category: 'tech', name: 'search find magnifying glass' },
  { char: '🔎', category: 'tech', name: 'search find look' },
  { char: '🎨', category: 'tech', name: 'art paint palette design ui custom' },
  { char: '🎯', category: 'tech', name: 'bullseye target goal focus hit' },

  // Symbols & Indicators
  { char: '⭐', category: 'symbols', name: 'star gold rate favorite review' },
  { char: '✨', category: 'symbols', name: 'sparkles shine glow clean premium magic' },
  { char: '🎉', category: 'symbols', name: 'tada celebration party congrats' },
  { char: '✅', category: 'symbols', name: 'checkmark green correct done completed success check' },
  { char: '❌', category: 'symbols', name: 'cross red wrong incorrect close delete fail' },
  { char: '💯', category: 'symbols', name: '100 perfect absolute best' },
  { char: '⚠️', category: 'symbols', name: 'warning hazard alert caution danger' },
  { char: '🚫', category: 'symbols', name: 'prohibited no stop forbidden' },
  { char: '🏁', category: 'symbols', name: 'checkered flag finish start race' },
  { char: '🚩', category: 'symbols', name: 'triangular flag milestone' },
  { char: '🎈', category: 'symbols', name: 'balloon celebrate party' },
  { char: '🔮', category: 'symbols', name: 'crystal ball magic future' },
  { char: '🧿', category: 'symbols', name: 'nazar amulet evil eye' },
  { char: '💔', category: 'symbols', name: 'broken heart sad' },
  { char: '💘', category: 'symbols', name: 'heart arrow love' },
  { char: '💖', category: 'symbols', name: 'sparkle heart love' },
  { char: '💗', category: 'symbols', name: 'growing heart love' },
  { char: '💓', category: 'symbols', name: 'beating heart love' },
  { char: '💞', category: 'symbols', name: 'revolving hearts love' },
  { char: '➡️', category: 'symbols', name: 'arrow right' },
  { char: '⬅️', category: 'symbols', name: 'arrow left' },
  { char: '⬆️', category: 'symbols', name: 'arrow up' },
  { char: '⬇️', category: 'symbols', name: 'arrow down' },
  { char: '↗️', category: 'symbols', name: 'arrow up right' },
  { char: '↘️', category: 'symbols', name: 'arrow down right' },
  { char: '🔄', category: 'symbols', name: 'arrows reload sync' },
  { char: '🔁', category: 'symbols', name: 'arrows repeat loop' },
  { char: '➕', category: 'symbols', name: 'plus add math' },
  { char: '➖', category: 'symbols', name: 'minus subtract math' },
  { char: '✖️', category: 'symbols', name: 'multiply math' },
  { char: '➗', category: 'symbols', name: 'divide math' },
  { char: '❓', category: 'symbols', name: 'question mark help query' },
  { char: '❗', category: 'symbols', name: 'exclamation alert mark' },
  { char: '⭕', category: 'symbols', name: 'circle red' },
  { char: '🔴', category: 'symbols', name: 'red circle' },
  { char: '🟢', category: 'symbols', name: 'green circle' },
  { char: '🔵', category: 'symbols', name: 'blue circle' }
]

// ─── API helper (hardened) ───────────────────────────────────────────────────
// ✅ AbortSignal timeout   → 10 s hard cap; prevents hanging requests
// ✅ Exponential backoff   → 3 retries (400 ms / 800 ms / 1 600 ms)
// ✅ Safe JSON parsing     → never throws on empty / malformed body
// ✅ Offline queue         → persists to localStorage; replayed on reconnect

type PostMessagePayload = {
  workspace_id: string
  content: string
  link_url?: string
  link_type?: ValidLinkType
  message_type?: 'text' | 'link' | 'image' | 'file'
  attachment_url?: string
  attachment_name?: string
  attachment_mime_type?: string
  attachment_size?: number
  reply_to_id?: string
}

async function postMessageApi(
  payload: PostMessagePayload,
  { maxRetries = 3, timeoutMs = 10_000 }: { maxRetries?: number; timeoutMs?: number } = {}
): Promise<any> {
  // If we are already offline, queue immediately and bail out
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueOfflineMessage(payload)
    throw new Error('You appear to be offline. Your message will be sent when you reconnect.')
  }

  let lastError: Error = new Error('Unknown error')

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      // Safe JSON parse — body may be empty on some error codes
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        // 4xx errors are client mistakes — do NOT retry
        if (response.status >= 400 && response.status < 500) {
          const msg = data.message || data.error || `Request failed (${response.status})`
          console.error('[postMessageApi] 4xx — not retrying:', msg)
          throw new Error(msg)
        }
        // 5xx — mark as retryable
        throw new Error(data.message || data.error || `Server error (${response.status})`)
      }

      return data
    } catch (err: any) {
      clearTimeout(timeoutId)

      const isAborted = err?.name === 'AbortError'
      const isOffline = typeof navigator !== 'undefined' && !navigator.onLine

      lastError = isAborted
        ? new Error(`Request timed out after ${timeoutMs / 1000}s`)
        : err

      // Stop retrying for non-retryable client errors (already thrown above)
      if (err.message?.match(/Request failed \(4\d\d\)/)) throw err

      // If we went offline mid-request, queue and stop retrying
      if (isOffline) {
        enqueueOfflineMessage(payload)
        throw new Error('Connection lost. Your message has been queued and will be sent when you reconnect.')
      }

      const isLastAttempt = attempt === maxRetries - 1
      if (isLastAttempt) break

      // Exponential backoff: 400 ms → 800 ms → 1 600 ms …
      const delay = 400 * Math.pow(2, attempt)
      console.warn(`[postMessageApi] Attempt ${attempt + 1} failed — retrying in ${delay}ms`, lastError.message)
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }

  console.error('[postMessageApi] All retries exhausted:', lastError)
  throw lastError
}

// ─── Props ──────────────────────────────────────────────────────────────────

interface TeamChatProps {
  workspace: Workspace
  currentUserId: string
  currentUserRole?: WorkspaceMember['role']
  members: MemberWithUser[]
  messages: DecryptedMessage[]
  threads: DiscussionThread[]
  typingUsers?: TypingUser[]
  sendTypingIndicator?: (name: string) => void
  broadcastMessage?: (message: any) => void
}

// ─── Link icon helper ────────────────────────────────────────────────────────

function LinkIcon({ type, url }: { type: string | null; url?: string }) {
  let activeType = type
  if ((!activeType || activeType === 'generic') && url) {
    activeType = classifyUrl(url)
  }

  if (!activeType) return <Link2 className="w-4 h-4 text-white/40" />
  const t = activeType.toLowerCase()
  if (t.startsWith('github')) return <Github className="w-4 h-4 text-white/70" />
  if (t === 'youtube') return <Youtube className="w-4 h-4 text-[#FF0000]" />
  if (['zoom', 'meet', 'teams', 'whereby', 'meeting'].includes(t)) return <Video className="w-4 h-4 text-[#2D8CFF]" />
  if (t === 'loom') return <Film className="w-4 h-4 text-[#625df5]" />
  if (t === 'figma') return <span className="text-[#F24E1E] font-bold text-sm">F</span>
  return <Link2 className="w-4 h-4 text-white/40" />
}

// ─── Date Formatting ───────────────────────────────────────────────────────

function formatChatHeaderDate(dateStr: string) {
  const date = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  if (date.toDateString() === today.toDateString()) {
    return 'TODAY'
  } else if (date.toDateString() === yesterday.toDateString()) {
    return 'YESTERDAY'
  } else {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).toUpperCase()
  }
}

// ─── Component ──────────────────────────────────────────────────────────────

export function TeamChat({
  workspace,
  currentUserId,
  currentUserRole,
  members,
  messages,
  threads,
  typingUsers = [],
  sendTypingIndicator,
  broadcastMessage
}: TeamChatProps) {
  const isOwner = currentUserRole === 'owner'
  const isAdmin = currentUserRole === 'admin'
  const canManageEventsAndPolls = isOwner || isAdmin
  const router = useRouter()
  const workspaceId = workspace.id
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [lightboxImg, setLightboxImg] = useState<string | null>(null)
  const [activeInnerTab, setActiveInnerTab] = useState<'chat' | 'threads' | 'links' | 'polls' | 'events' | 'reviews'>('chat')
  const [isCreateCodeReviewOpen, setIsCreateCodeReviewOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isNewThreadOpen, setIsNewThreadOpen] = useState(false)
  const [newThreadTitle, setNewThreadTitle] = useState('')
  const [newThreadBody, setNewThreadBody] = useState('')
  const [isCreatingThread, setIsCreatingThread] = useState(false)
  const [isArchiving, setIsArchiving] = useState(false)
  const [isActivityLogOpen, setIsActivityLogOpen] = useState(false)
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editInputText, setEditInputText] = useState('')
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [replyingToMessage, setReplyingToMessage] = useState<DecryptedMessage | null>(null)
  const [mobileReactionMsgId, setMobileReactionMsgId] = useState<string | null>(null)
  const [expandedEmojisMsgId, setExpandedEmojisMsgId] = useState<string | null>(null)
  const [mobileMenuPosition, setMobileMenuPosition] = useState<'above' | 'below'>('above')
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [emojiSearch, setEmojiSearch] = useState('')
  const [activeEmojiTab, setActiveEmojiTab] = useState<string>('all')
  const chatInputRef = useRef<HTMLTextAreaElement>(null)

  // --- Threads & Links State ---
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null)
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({})
  const [threadMessage, setThreadMessage] = useState('')
  const [threadIsSending, setThreadIsSending] = useState(false)

  const [isShareLinkOpen, setIsShareLinkOpen] = useState(false)
  const [shareLinkUrl, setShareLinkUrl] = useState('')
  const [shareLinkDescription, setShareLinkDescription] = useState('')
  const [isSharingLink, setIsSharingLink] = useState(false)
  const [shareLinkType, setShareLinkType] = useState<ValidLinkType>('generic')

  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false)
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false)
  // teamKey is derived by WorkspaceClient and cached — we just read from cache here.
  // Do NOT call useTeamChat or deriveTeamKey again here (causes duplicate channel teardown).
  const [teamKey, setTeamKey] = useState<CryptoKey | null>(() => keyCache.getKey(workspaceId) ?? null)

  useEffect(() => {
    const cached = keyCache.getKey(workspaceId)
    if (cached) setTeamKey(cached)
  }, [workspaceId])

  const filteredEmojis = EMOJIS_DATA.filter(emoji => {
    const matchesSearch = emojiSearch ? emoji.name.toLowerCase().includes(emojiSearch.toLowerCase()) : true
    const matchesCategory = activeEmojiTab === 'all' ? true : emoji.category === activeEmojiTab
    return matchesSearch && matchesCategory
  })

  const {
    messages: storeMessages,
    deleteMessage: deleteFromStore,
    updateMessage: updateInStore,
    sharedLinks: storeLinks,
    threads: storeThreads,
    threadReplies,
    appendThreads,
    polls: storePolls,
    pollOptions,
    pollResponses,
    events: storeEvents,
    reactions: storeReactions,
  } = useTeamStore()

  // Messages come from the store (hydrated by WorkspaceClient) — fall back to props only if store is empty
  const currentMessages = storeMessages[workspaceId] ?? messages

  const repliesByParent = currentMessages.filter((m: any) => m.reply_to_id).reduce((acc: any, m: any) => {
    const pid = m.reply_to_id
    if (!acc[pid]) acc[pid] = []
    acc[pid].push(m)
    return acc
  }, {})

  // --- Realtime Hooks (thread replies + polls) ---
  // NOTE: useTeamChat is intentionally NOT called here.
  // WorkspaceClient.tsx owns the single Supabase channel for this workspace.
  // Calling it again here would create a duplicate channel with the same name,
  // causing both subscriptions to tear each other down in a loop.
  useThreadReplies({ threadId: selectedThreadId })
  usePollsEvents({ workspaceId, teamKey })

  // --- User Role is derived from props (currentUserRole) ---

  const rawSharedLinks: SharedLink[] = storeLinks[workspaceId] ?? []
  const currentSharedLinks = rawSharedLinks.filter(link => {
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return link.url.toLowerCase().includes(q) ||
      (link.title?.toLowerCase().includes(q)) ||
      (link.description?.toLowerCase().includes(q))
  })

  const rawThreads: DiscussionThread[] = (storeThreads[workspaceId] ?? threads)
  const currentThreads = rawThreads.filter(t => {
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return t.title.toLowerCase().includes(q) || (t.body?.toLowerCase().includes(q))
  })

  const currentPolls = storePolls[workspaceId] ?? []
  const currentEvents = storeEvents[workspaceId] ?? []
  const currentReviews = currentMessages.filter(msg => 
    msg.message_type === 'code_review' || 
    msg.decryptedContent?.includes('"type":"code_review_request"') ||
    msg.content?.includes('"type":"code_review_request"')
  )

  const pinnedThread = currentThreads.find(t => !t.is_resolved)

  // Scroll to bottom
  useEffect(() => {
    if (activeInnerTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [currentMessages, activeInnerTab])

  // ── Send message ──────────────────────────────────────────────────────────

  const handleSend = async () => {
    const rawText = inputText.trim()
    if (!rawText && !attachedFile) return
    if (isSending) return

    const currentFile = attachedFile
    const currentReply = replyingToMessage

    // 1. Optimistic Setup
    const tempId = `temp-${Date.now()}`
    setIsSending(true)
    setInputText('')
    setAttachedFile(null)
    setReplyingToMessage(null)

    if (currentFile) {
      // Send file asynchronously
      uploadAndSendFile(currentFile, currentReply).catch(console.error)
    }

    if (!rawText) {
      setIsSending(false)
      return
    }

    try {
      // 2. Encryption Key
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        key = await deriveTeamKey(workspaceId)
        keyCache.setKey(workspaceId, key)
      }

      // 3. Link Detection
      const urlMatch = rawText.match(/(https?:\/\/[^\s]+)/)
      let linkUrl: string | undefined = undefined
      let linkType: ValidLinkType | undefined = undefined
      if (urlMatch) {
        linkUrl = urlMatch[0]
        if (linkUrl && !/^https?:\/\//i.test(linkUrl)) {
          linkUrl = 'https://' + linkUrl
        }
        linkType = classifyUrl(linkUrl)
      }

      // 4. Encrypt
      const encryptedBase64 = await encryptMessage(rawText, key)

      // 5. Optimistic Push
      const optimisticMsg = {
        id: tempId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: encryptedBase64,
        decryptedContent: rawText,
        is_encrypted: true,
        created_at: new Date().toISOString(),
        sender: {
          id: currentUserId,
          full_name: 'You',
          avatar_url: null
        }
      } as any;

      useTeamStore.getState().appendMessage(workspaceId, optimisticMsg)

      // 6. Robust Server Action
      const result = await sendMessageAction(workspaceId, encryptedBase64, {
        link_url: linkUrl,
        link_type: linkType,
        reply_to_id: currentReply?.id,
        message_type: linkUrl ? 'link' : 'text'
      })

      if (!result.success) {
        throw new Error(result.error || 'The server rejected your message.')
      }

      // 7. FIX: Replace tempId with real ID to prevent duplicates when Realtime event arrives
      if (result.messageId) {
        // We update the message in the store. 
        // When the real-time event arrives with the SAME real ID, 
        // the useTeamChat hook will skip it because it's already in workspaceMessageIds.
        useTeamStore.getState().updateMessage(workspaceId, tempId, { id: result.messageId });
        
        // Also broadcast for instant delivery to others (optional speedup)
        if (broadcastMessage && result.message) {
          broadcastMessage(result.message);
        }
      }

    } catch (err: any) {
      console.error("[TeamChat] handleSend error:", err)
      toast.error(err.message || "Failed to send message. Please try again.")
      setInputText(rawText) // restore text
      setAttachedFile(currentFile) // restore file
      setReplyingToMessage(currentReply) // restore reply
      // Remove optimistic message on failure
      const currentMsgs = useTeamStore.getState().messages[workspaceId] || []
      useTeamStore.getState().setMessages(workspaceId, currentMsgs.filter(m => m.id !== tempId))
    } finally {
      setIsSending(false)
    }
  }


  // ── Edit / Delete Message ────────────────────────────────────────────────

  const handleDeleteMessage = async (messageId: string) => {
    if (!confirm('Are you sure you want to delete this message?')) return
    try {
      const res = await fetch(`/api/messages/${workspaceId}/${messageId}`, {
        method: 'DELETE'
      })

      if (res.status === 404) {
        // Message is already gone from server, just remove from local store
        deleteFromStore(workspaceId, messageId)
        return
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || 'Failed to delete')
      }

      deleteFromStore(workspaceId, messageId)
      toast.success('Message deleted')
    } catch (err: any) {
      console.error('[TeamChat] delete error:', err)
      toast.error(err.message || 'Failed to delete message')
    }
  }

  const handleToggleReaction = async (msgId: string, emoji: string) => {
    // Optimistic update
    const currentReactions = useTeamStore.getState().reactions[msgId] || [];
    const existing = currentReactions.find(r => r.emoji === emoji && r.user_id === currentUserId);
    
    if (existing) {
      useTeamStore.getState().removeReaction(msgId, existing.id);
    } else {
      const tempReaction = {
        id: `temp-${Date.now()}`,
        message_id: msgId,
        user_id: currentUserId,
        emoji: emoji,
        created_at: new Date().toISOString()
      };
      useTeamStore.getState().addReaction(msgId, tempReaction as any);
    }

    try {
      await toggleReactionAction(msgId, emoji);
    } catch (err) {
      console.error("Failed to toggle reaction", err);
      // We could revert the store here, but for simple emoji toggles it's okay not to
    }
  };

  const handleStartEdit = (msg: DecryptedMessage) => {
    setEditingMessageId(msg.id)
    setEditInputText(msg.decryptedContent || msg.content)
  }

  const handleCancelEdit = () => {
    setEditingMessageId(null)
    setEditInputText('')
  }

  const handleSaveEdit = async (msgId: string) => {
    if (!editInputText.trim() || isSavingEdit) return
    setIsSavingEdit(true)
    try {
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        key = await deriveTeamKey(workspaceId)
        keyCache.setKey(workspaceId, key)
      }

      const newEncrypted = await encryptMessage(editInputText.trim(), key)
      const res = await fetch(`/api/messages/${workspaceId}/${msgId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newEncrypted })
      })

      if (res.status === 404) {
        // Message is gone from server, remove from local store instead of updating
        useTeamStore.getState().deleteMessage(workspaceId, msgId)
        toast.info('Message no longer exists.')
        setEditingMessageId(null)
        return
      }

      if (!res.ok) throw new Error('Failed to edit')

      useTeamStore.getState().updateMessage(workspaceId, msgId, {
        content: newEncrypted,
        decryptedContent: editInputText.trim(),
        is_edited: true
      })
      toast.success('Message updated')
      setEditingMessageId(null)
    } catch (err) {
      toast.error('Failed to update message')
    } finally {
      setIsSavingEdit(false)
    }
  }


  const uploadAndSendFile = async (file: File, replyToMsg?: DecryptedMessage | null) => {
    const isImage = file.type.startsWith('image/');
    const maxSize = isImage ? 10 * 1024 * 1024 : 25 * 1024 * 1024;

    if (file.size > maxSize) {
      toast.error(`File is too large. Maximum size is ${isImage ? '10MB' : '25MB'}.`);
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading(`Uploading ${file.name}...`);

    // Create a local blob URL for instant/optimistic rendering
    const localUrl = URL.createObjectURL(file);
    const messageType = isImage ? 'image' : 'file';
    const tempId = `temp-upload-${Date.now()}`;

    try {
      // 1. Get or derive encryption key
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        key = await deriveTeamKey(workspaceId)
        keyCache.setKey(workspaceId, key)
      }

      const encryptedBase64 = await encryptMessage(file.name || 'Attached file', key)

      // 2. Optimistic UI: Append to store immediately
      const optimisticMsg = {
        id: tempId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: encryptedBase64,
        decryptedContent: file.name || 'Attached file',
        is_encrypted: true,
        message_type: messageType,
        attachment_url: localUrl,
        attachment_name: file.name,
        attachment_size: file.size,
        attachment_mime_type: file.type,
        created_at: new Date().toISOString(),
        sender: {
          id: currentUserId,
          full_name: 'You',
          avatar_url: null
        }
      } as any;

      useTeamStore.getState().appendMessage(workspaceId, optimisticMsg);

      // 3. Perform server upload
      const formData = new FormData();
      formData.append('workspace_id', workspaceId);
      formData.append('file', file);

      const res = await fetch('/api/upload/message-attachment', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Upload failed');
      }

      const data = await res.json();

      // 4. Send robust Server Action
      const result = await sendMessageAction(workspaceId, encryptedBase64, {
        message_type: data.message_type,
        attachment_url: data.attachment_url,
        attachment_name: data.attachment_name,
        attachment_mime_type: data.attachment_mime_type,
        attachment_size: data.attachment_size,
        reply_to_id: replyToMsg?.id
      })

      if (!result.success) {
        throw new Error(result.error || 'The server rejected your file.')
      }

      // 5. Replace tempId with the real ID and update with actual R2/S3 URL
      if (result.messageId) {
        useTeamStore.getState().updateMessage(workspaceId, tempId, {
          id: result.messageId,
          attachment_url: data.attachment_url,
          attachment_size: data.attachment_size,
          attachment_name: data.attachment_name,
          attachment_mime_type: data.attachment_mime_type
        });

        // Revoke local blob URL to free resources
        URL.revokeObjectURL(localUrl);

        // Broadcast message to other clients
        if (broadcastMessage && result.message) {
          broadcastMessage(result.message);
        }
      }

      toast.success('File sent successfully', { id: toastId });
    } catch (err: any) {
      console.error("Failed to upload/send file", err);
      toast.error(err.message || "Failed to upload file.", { id: toastId });
      
      // Clean up the optimistic message from the store on failure
      const currentMsgs = useTeamStore.getState().messages[workspaceId] || [];
      useTeamStore.getState().setMessages(workspaceId, currentMsgs.filter(m => m.id !== tempId));
      
      // Revoke blob URL
      URL.revokeObjectURL(localUrl);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Auto-name pasted screenshots if they don't have a real name
    if (file.name === 'image.png' || !file.name) {
      const newFile = new File([file], `screenshot-${Date.now()}.png`, { type: file.type });
      setAttachedFile(newFile);
    } else {
      setAttachedFile(file);
    }
  }

  const handlePaste = async (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;

    let file: File | null = null;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image/') !== -1) {
        file = items[i].getAsFile();
        break;
      }
    }

    if (!file) return;

    event.preventDefault();
    
    const newFile = new File([file], `screenshot-${Date.now()}.png`, { type: file.type });
    setAttachedFile(newFile);
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleAtClick = () => {
    setInputText(prev => prev + '@')
    setTimeout(() => {
      chatInputRef.current?.focus()
    }, 0)
  }

  // ── Create Thread ─────────────────────────────────────────────────────────

  const handleCreateThread = async () => {
    if (!newThreadTitle.trim() || isCreatingThread) return
    setIsCreatingThread(true)

    try {
      const response = await fetch('/api/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          title: newThreadTitle.trim(),
          body: newThreadBody.trim() || null
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()

      // Append to store
      if (data) {
        const newThread: DiscussionThread = {
          id: data.id,
          workspace_id: workspaceId,
          title: data.title,
          body: data.body ?? null,
          created_by: data.created_by,
          is_resolved: false,
          reply_count: 0,
          resolved_at: null,
          created_at: data.created_at || new Date().toISOString(),
        }
        appendThreads(workspaceId, [newThread])
      }

      setNewThreadTitle('')
      setNewThreadBody('')
      setIsNewThreadOpen(false)
      toast.success('Thread created!')
    } catch (err: any) {
      console.error('[TeamChat] thread create error details:', {
        message: err.message,
        stack: err.stack,
        raw: err
      })
      toast.error(err.message || 'Failed to create thread')
    } finally {
      setIsCreatingThread(false)
    }
  }

  // ── Archive Workspace ─────────────────────────────────────────────────────

  const handleArchive = async () => {
    setIsArchiving(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from('workspaces')
        .update({ workspace_status: 'archived' } as never)
        .eq('id', workspaceId)

      if (error) throw error
      toast.success('Workspace archived. Redirecting…')
      setTimeout(() => router.push('/active-team'), 1500)
    } catch (err: any) {
      toast.error('Archive failed: ' + (err.message || 'Unknown error'))
    } finally {
      setIsArchiving(false)
    }
  }

  // ── Thread Replies ────────────────────────────────────────────────────────

  const handleOpenThread = (threadId: string) => {
    setSelectedThreadId(threadId)
    setActiveInnerTab('threads')
  }

  const handleSendThreadReply = async () => {
    if (!selectedThreadId || !threadMessage.trim() || threadIsSending) return
    setThreadIsSending(true)

    const content = threadMessage.trim()
    setThreadMessage('')

    try {
      const response = await fetch(`/api/threads/${workspaceId}/${selectedThreadId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to send reply')
      }

      const newReply = await response.json()
      useTeamStore.getState().addThreadReply(selectedThreadId, newReply)

      toast.success('Reply sent')
    } catch (err: any) {
      console.error('[TeamChat] reply error:', err)
      toast.error(err.message || 'Failed to send reply')
      setThreadMessage(content) // restore on error
    } finally {
      setThreadIsSending(false)
    }
  }

  // ── Share Link ────────────────────────────────────────────────────────────

  const handleShareLink = async () => {
    if (!shareLinkUrl.trim() || isSharingLink) return
    setIsSharingLink(true)

    try {
      // 1. Get or derive team key
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        key = await deriveTeamKey(workspaceId)
        keyCache.setKey(workspaceId, key)
      }

      // 2. Classify and prepare
      let url = shareLinkUrl.trim()

      // Normalize URL (ensure it has a protocol)
      if (url && !/^https?:\/\//i.test(url)) {
        url = 'https://' + url
      }

      const type = classifyUrl(url)
      const desc = shareLinkDescription.trim()

      // 3. Encrypt description if present
      const encryptedDesc = desc ? await encryptMessage(desc, key) : null

      // 4. POST to API (using the existing message send API)
      const response = await postMessageApi({
        workspace_id: workspaceId,
        content: desc || `Shared a link: ${url}`, // fallback content
        link_url: url,
        link_type: type,
        message_type: 'link',
        // @ts-ignore - we updated the schema but might need build to propagate
        description: desc || undefined
      })

      // 5. Optimistic: immediately show the link card for the sender.
      //    Other members see it via the real-time postgres_changes INSERT.
      //    The realtime hook de-dupes by message ID so no double-entry occurs.
      const realId = (response as any)?.id || (response as any)?.messageId || `temp-link-${Date.now()}`
      useTeamStore.getState().appendMessage(workspaceId, {
        id: realId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: desc || `Shared a link: ${url}`,
        decryptedContent: desc || `Shared a link: ${url}`,
        is_encrypted: false,
        link_url: url,
        link_type: type as any,
        message_type: 'link',
        is_pinned: false,
        is_deleted: false,
        reply_to_id: null,
        attachment_url: null,
        attachment_name: null,
        attachment_size: null,
        attachment_mime_type: null,
        created_at: new Date().toISOString(),
        sender: { id: currentUserId, full_name: 'You', avatar_url: null },
      } as any)

      setIsShareLinkOpen(false)
      setShareLinkUrl('')
      setShareLinkDescription('')
      toast.success('Link shared with team')
    } catch (err: any) {
      toast.error(err.message || 'Failed to share link')
    } finally {
      setIsSharingLink(false)
    }
  }

  // ── Rich Card Renderer ────────────────────────────────────────────────────

  const renderRichCard = (msg: DecryptedMessage) => {
    let linkUrl = msg.link_url
    let linkType = msg.link_type as string | null

    // Fallback classification if missing
    if ((!linkType || linkType === 'generic') && linkUrl) {
      linkType = classifyUrl(linkUrl)
    }

    if (!linkType || !linkUrl) return null

    const getSafeHostname = (urlStr: string) => {
      try {
        return new URL(urlStr).hostname
      } catch (e) {
        return urlStr.replace(/^https?:\/\//i, '').split('/')[0] || 'link'
      }
    }

    // Meeting / Video Call Cards
    if (['zoom', 'meet', 'teams', 'whereby', 'video_call', 'video'].some(t => linkType!.includes(t))) {
      const labels: Record<string, string> = {
        zoom: 'Zoom Call',
        meet: 'Google Meet',
        teams: 'MS Teams',
        whereby: 'Whereby',
        video_call: 'Video Workspace',
        video: 'Live Video'
      }

      return (
        <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#2D8CFF]/20 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Video className="w-4 h-4 text-[#2D8CFF]" />
            </div>
            <div className="min-w-0">
              <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">{labels[linkType] ?? 'Video Call'}</h4>
              <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
            </div>
          </div>
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2 bg-[#2D8CFF] hover:bg-[#2D8CFF]/90 text-white rounded-lg font-lexend font-bold text-[12px] transition-all"
          >
            Join Now ↗
          </a>
        </div>
      )
    }

    // GitHub Cards
    if (['github_pr', 'github_repo', 'github'].includes(linkType)) {
      const isPR = linkType === 'github_pr'
      return (
        <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 rounded-lg bg-white/10 text-white flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Github className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">
                {isPR ? 'Pull Request' : 'GitHub Resource'}
              </h4>
              <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
            </div>
          </div>
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg font-lexend font-bold text-[12px] transition-all border border-white/5"
          >
            Open Repository <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )
    }

    // YouTube Cards
    if (linkType === 'youtube') {
      return (
        <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#FF0000]/20 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Youtube className="w-4 h-4 text-[#FF0000]" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">YouTube Video</h4>
              <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
            </div>
          </div>
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2 bg-[#FF0000] hover:bg-[#FF0000]/90 text-white rounded-lg font-lexend font-bold text-[12px] transition-all"
          >
            Watch Video <Play className="w-3 h-3 fill-current" />
          </a>
        </div>
      )
    }

    if (linkType === 'loom') {
      return (
        <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#625df5]/20 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Play className="w-4 h-4 text-[#625df5] fill-current" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">Loom Recap</h4>
              <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
            </div>
          </div>
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2 bg-[#625df5] hover:bg-[#625df5]/90 text-white rounded-lg font-lexend font-bold text-[12px] transition-all"
          >
            Watch Space <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )
    }

    const sharedLinkData = rawSharedLinks.find(sl => sl.url === linkUrl)
    const displayTitle = sharedLinkData?.title || null

    // Default Fallback
    return (
      <a href={linkUrl} target="_blank" rel="noopener noreferrer"
        className="mt-2.5 inline-flex items-center gap-2.5 bg-white/3 border border-white/5 hover:border-white/10 rounded-lg px-3 py-2 group transition-all w-[220px] md:w-[260px] max-w-full"
      >
        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
          <LinkIcon type={linkType} url={linkUrl} />
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="font-lexend font-semibold text-[12px] text-white/90 group-hover:text-white truncate">
            {displayTitle || getSafeHostname(linkUrl)}
          </span>
          <span className="font-mona text-[10px] text-white/40 truncate">{linkUrl}</span>
        </div>
        <ExternalLink className="w-3.5 h-3.5 text-white/10 group-hover:text-white transition-colors shrink-0" />
      </a>
    )
  }

  // ──────────────────────────────────────────────────────────────────────────
  // RENDER
  // ──────────────────────────────────────────────────────────────────────────

  return (
    <>
      <div className="flex flex-col h-full bg-[#000000]">


        {/* ── INTERIOR HEADER ── */}
        <div className="px-3 lg:px-8 py-2 lg:py-4 border-b border-white/4 shrink-0">
          <div className="flex items-center justify-between">
            <div className="min-w-0 pr-4">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                <span className="font-mona text-[10px] md:text-[11px] text-[#A0A0A0] truncate">
                  {currentMessages.length} messages
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setIsNewThreadOpen(true)}
                className="h-7 px-2.5 flex items-center gap-1.5 text-[10px] md:text-[12px] font-mona border border-white/10 bg-white/3 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-all active:scale-95"
              >
                <Hash className="w-3 h-3 text-white/40" />
                <span className="hidden sm:inline">Thread</span>
              </button>
              <button
                className="h-7 px-2.5 flex items-center gap-1.5 text-[10px] md:text-[13px] font-mona border border-white/10 bg-white/3 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-all active:scale-95"
                onClick={() => setIsShareLinkOpen(true)}
              >
                <Share2 className="w-3.5 h-3.5 text-white/40" />
                <span className="hidden sm:inline">Share</span>
              </button>
              <button
                className="h-7 px-2.5 flex items-center gap-1.5 text-[10px] md:text-[13px] font-mona border border-white/10 bg-white/3 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-all active:scale-95"
                onClick={() => setIsCreateCodeReviewOpen(true)}
              >
                <GitPullRequest className="w-3.5 h-3.5 text-[#22C55E]" />
                <span className="hidden sm:inline">Review</span>
              </button>

              {currentUserRole === 'owner' && (
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button className="w-7 h-7 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 border border-white/10 rounded-lg transition-all">
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content 
                      className="min-w-[200px] bg-[#111] border border-white/10 rounded-xl p-1.5 shadow-2xl z-[100]" 
                      align="end"
                      sideOffset={8}
                    >
                      <DropdownMenu.Item 
                        onClick={() => setIsSettingsOpen(true)}
                        className="flex items-center gap-3 px-3 py-2 text-[13px] text-white/70 hover:text-white hover:bg-white/5 rounded-lg cursor-pointer outline-none transition-colors"
                      >
                        <Settings className="w-4 h-4" />
                        Workspace Settings
                      </DropdownMenu.Item>
                      <DropdownMenu.Item 
                        onClick={() => setIsActivityLogOpen(true)}
                        className="flex items-center gap-3 px-3 py-2 text-[13px] text-white/70 hover:text-white hover:bg-white/5 rounded-lg cursor-pointer outline-none transition-colors"
                      >
                        <Clock className="w-4 h-4" />
                        Activity Log
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator className="h-px bg-white/5 my-1" />
                      <DropdownMenu.Item 
                        onClick={() => setIsArchiving(true)}
                        className="flex items-center gap-3 px-3 py-2 text-[13px] text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg cursor-pointer outline-none transition-colors"
                      >
                        <Archive className="w-4 h-4" />
                        Archive Team
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              )}
            </div>
          </div>

          {/* Compact Internal Navigation Tabs for mobile */}
          <div className="flex items-center gap-1 lg:gap-6 overflow-x-auto no-scrollbar pt-2">
            {[
              { id: 'chat', label: 'Chat', icon: MessageSquare },
              { id: 'threads', label: 'Threads', icon: Hash, count: currentThreads.length },
              { id: 'links', label: 'Links', icon: Link2, count: rawSharedLinks.length },
              { id: 'polls', label: 'Polls', icon: Vote, count: currentPolls.length },
              { id: 'events', label: 'Events', icon: Calendar, count: currentEvents.length },
              { id: 'reviews', label: 'Reviews', icon: GitPullRequest, count: currentReviews.length }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveInnerTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-all shrink-0 ${
                  activeInnerTab === tab.id
                    ? 'bg-brand-purple/10 text-brand-purple'
                    : 'text-white hover:bg-white/5'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                <span className="font-mona text-[11px] lg:text-[13px] font-medium">{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-white/5 text-[#00FFFF] text-[10px] font-bold">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── CHAT TAB ── */}
        {activeInnerTab === 'chat' && (
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Messages scroll area */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 lg:px-6 py-4 flex flex-col gap-2 lg:gap-6 relative custom-scrollbar">

              {/* Pinned Thread Banner */}
              {pinnedThread && (
                <div className="sticky top-1 z-10 mx-auto w-fit max-w-100 bg-black/40 backdrop-blur-xl mb-4 group">
                  <div className="flex items-center gap-4 p-1.5 px-3 rounded-[14px] border border-indigo-500/30 bg-indigo-500/10 shadow-[0_8px_32px_rgba(0,0,0,0.4),0_0_15px_rgba(99,102,241,0.1)] transition-all hover:bg-indigo-500/20">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-lexend font-bold text-[10px] shadow-inner">#</div>
                      <div className="min-w-0">
                        <h4 className="font-lexend font-bold text-[11px] md:text-[13px] text-white leading-tight truncate max-w-45">{pinnedThread.title}</h4>
                        <div className="flex items-center gap-1.5">
                          <div className="w-1 h-1 rounded-full bg-indigo-500 animate-pulse" />
                          <p className="font-mona font-medium text-[10px] text-indigo-300/60 uppercase tracking-tighter">
                            Active {pinnedThread.reply_count > 0 && `· ${pinnedThread.reply_count} replies`}
                          </p>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveInnerTab('threads')}
                      className="text-[11px] font-lexend font-bold bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1 rounded-lg transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
                    >
                      View
                    </button>
                  </div>
                </div>
              )}

              {/* Messages & Date Separators */}
              {currentMessages.map((msg, i) => {
                const isOwn = msg.sender_id === currentUserId
                const prevMsg = currentMessages[i - 1]

                // Day transition check
                const currentDate = new Date(msg.created_at).toDateString()
                const prevDate = prevMsg ? new Date(prevMsg.created_at).toDateString() : null
                const isNewDay = currentDate !== prevDate

                const showAvatar = !isOwn && (!prevMsg || prevMsg.sender_id !== msg.sender_id || new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime() > 5 * 60000 || isNewDay)

                return (
                  <React.Fragment key={msg.id}>
                    {isNewDay && (
                      <div className="flex items-center justify-center my-6 first:mt-2">
                        <div className="flex-1 h-px bg-white/4" />
                        <span className="shrink-0 mx-4 bg-[#0A0A0A] border border-white/6 px-4 py-1.5 rounded-full font-jetbrains text-[11px] text-white/40 tracking-wider">
                          {formatChatHeaderDate(msg.created_at)}
                        </span>
                        <div className="flex-1 h-px bg-white/4" />
                      </div>
                    )}

                    {false ? (
                      // System message rendering (disabled - property not available on DecryptedMessage)
                      <div className="flex flex-col items-center justify-center my-6 gap-2 w-full px-12">
                        <div className="flex items-center gap-3 w-full">
                          <div className="flex-1 h-px bg-white/6" />
                          <div className="shrink-0 flex items-center gap-2 bg-[#1A1A1A] border border-white/10 px-5 py-2 rounded-2xl shadow-xl">
                            <ShieldAlert className="w-3.5 h-3.5 text-brand-purple animate-pulse" />
                            <span className="font-sans text-[14px] md:text-[15px] text-white/90 leading-tight">
                              {msg.decryptedContent || msg.content}
                            </span>
                          </div>
                          <div className="flex-1 h-px bg-white/6" />
                        </div>
                        <span className="font-sans text-[11px] text-white/20 uppercase tracking-widest">System Notification</span>
                      </div>
                    ) : (
                      <div className={`flex w-full group ${isOwn ? 'justify-end' : 'justify-start'}`}>
                        <div className={`flex items-start w-fit max-w-[85%] lg:max-w-[55%] ${isOwn ? 'flex-row-reverse' : 'flex-row'} gap-2 lg:gap-3`}>

                          {!isOwn && (
                            <div className="w-8 shrink-0 flex justify-center">
                              {showAvatar && (
                                <Avatar
                                  src={msg.sender?.avatar_url}
                                  fallback={msg.sender?.full_name?.[0] || '?'}
                                  size="sm"
                                  className="!w-6 !h-6"
                                />
                              )}
                            </div>
                          )}

                          <div 
                            onContextMenu={(e) => {
                              e.preventDefault()
                              document.getElementById(`dropdown-trigger-${msg.id}`)?.click()
                            }}
                            className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} group/msg relative ${mobileReactionMsgId === msg.id ? 'z-50' : 'z-10 hover:z-20'}`}
                          >
                            {(!isOwn && showAvatar) && (
                              <div className="flex items-baseline gap-2 mb-1 pl-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-lexend font-medium text-[12px] md:text-[14px] text-white">
                                    {msg.sender?.full_name}
                                  </span>
                                  {(msg.sender?.subscription_tier === 'pro' || msg.sender?.is_admin) && (
                                    <VerifiedBadge tier={msg.sender?.subscription_tier} isAdmin={msg.sender?.is_admin} size="sm" />
                                  )}
                                </div>
                                <span className="font-mona text-[10px] md:text-[12px] text-[#555555]">
                                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            )}

                            {/* Action Dropdown */}
                            {editingMessageId !== msg.id && (
                              <div className={`absolute top-2 ${isOwn ? 'right-[105%]' : 'left-[105%]'} opacity-100 z-10 flex ${isOwn ? 'flex-row-reverse' : 'flex-row'} gap-1`}>
                                <Popover.Root>
                                  <Popover.Trigger asChild>
                                    <button className="hidden md:flex p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-md transition-colors" title="Add Reaction">
                                      <Smile className="w-4 h-4" />
                                    </button>
                                  </Popover.Trigger>
                                  <Popover.Portal>
                                    <Popover.Content className="z-50 bg-[#1A1A1A] border border-white/10 p-2 rounded-xl shadow-2xl grid grid-cols-5 gap-1 max-w-[200px]">
                                      {['👍', '👎', '❤️', '😂', '😮', '😢', '👏', '🔥', '🎉', '💯', '🚀', '👀', '🤔', '🙌', '✨'].map(emoji => (
                                        <button key={emoji} onClick={() => handleToggleReaction(msg.id, emoji)} className="text-xl hover:scale-125 transition-transform p-1 flex items-center justify-center">
                                          {emoji}
                                        </button>
                                      ))}
                                    </Popover.Content>
                                  </Popover.Portal>
                                </Popover.Root>

                                <DropdownMenu.Root>
                                  <DropdownMenu.Trigger asChild>
                                    <button id={`dropdown-trigger-${msg.id}`} className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-md transition-colors" title="Message Options">
                                      <MoreHorizontal className="w-4 h-4" />
                                    </button>
                                  </DropdownMenu.Trigger>
                                  <DropdownMenu.Portal>
                                    <DropdownMenu.Content align={isOwn ? "end" : "start"} sideOffset={4} className="bg-[#151515] border border-white/10 rounded-xl shadow-2xl p-1.5 min-w-35 z-50 animate-in fade-in zoom-in duration-200">
                                      <DropdownMenu.Item onClick={() => setReplyingToMessage(msg)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/10 rounded outline-none cursor-pointer">
                                        <Reply className="w-3.5 h-3.5" /> Reply
                                      </DropdownMenu.Item>
                                      {isOwn && (
                                        <DropdownMenu.Item onClick={() => handleStartEdit(msg)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/10 rounded outline-none cursor-pointer group">
                                          <Edit2 className="w-3.5 h-3.5 group-hover:text-white transition-colors" /> Edit
                                        </DropdownMenu.Item>
                                      )}
                                      {(isOwn || isOwner) && (
                                        <>
                                          <DropdownMenu.Separator className="h-px bg-white/10 my-1 mx-1 cursor-default" />
                                          <DropdownMenu.Item onClick={() => handleDeleteMessage(msg.id)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-red-500/80 hover:text-red-400 hover:bg-red-500/10 rounded outline-none cursor-pointer group">
                                            <Trash className="w-3.5 h-3.5 group-hover:text-red-400 transition-colors" /> Delete
                                          </DropdownMenu.Item>
                                        </>
                                      )}
                                      <DropdownMenu.Arrow className="fill-[#151515]" />
                                    </DropdownMenu.Content>
                                  </DropdownMenu.Portal>
                                </DropdownMenu.Root>
                              </div>
                            )}

                            {/* Mobile Long Press Backdrop & Reaction Overlay */}
                            {mobileReactionMsgId === msg.id && (
                              <>
                                {/* Fixed screen backdrop that closes on click anywhere */}
                                <div 
                                  className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity duration-150" 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMobileReactionMsgId(null);
                                    setMobileMenuPosition('above');
                                  }}
                                />
                                
                                {/* Menu popup containing both floating emojis & action items */}
                                <div 
                                  className={`absolute md:hidden z-50 bg-[#151515] border border-white/10 p-3 rounded-2xl shadow-2xl flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-150 w-[270px] max-w-[85vw] ${
                                    mobileMenuPosition === 'below'
                                      ? `top-[calc(100%+10px)] ${isOwn ? 'right-0 origin-top-right' : 'left-0 origin-top-left'}`
                                      : `bottom-[calc(100%+10px)] ${isOwn ? 'right-0 origin-bottom-right' : 'left-0 origin-bottom-left'}`
                                  }`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {/* Emoji Reactions Row (WhatsApp style: 👍, ❤️, 😂, 😮, 😢, 🙏, 😜, +) */}
                                  <div className="flex items-center justify-between w-full border-b border-white/5 pb-2.5">
                                    {expandedEmojisMsgId === msg.id ? (
                                      <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1 w-full snap-x">
                                        <button 
                                          onClick={(e) => { e.stopPropagation(); setExpandedEmojisMsgId(null); }}
                                          className="shrink-0 w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors mr-1"
                                        >
                                          <span className="text-[14px]">←</span>
                                        </button>
                                        {['👍', '❤️', '😂', '😮', '😢', '🙏', '😜', '🔥', '🎉', '💯', '🚀', '👀', '👏', '🥳', '🌟', '💡', '👑', '💔', '💩', '✅', '❌', '🎵'].map(emoji => (
                                          <button 
                                            key={emoji} 
                                            onClick={() => { 
                                              handleToggleReaction(msg.id, emoji); 
                                              setMobileReactionMsgId(null);
                                              setExpandedEmojisMsgId(null);
                                            }} 
                                            className="text-2xl shrink-0 active:scale-135 transition-transform p-1 hover:scale-115 snap-center"
                                          >
                                            {emoji}
                                          </button>
                                        ))}
                                      </div>
                                    ) : (
                                      <>
                                        {['👍', '❤️', '😂', '😮', '😢', '🙏', '😜'].map(emoji => (
                                          <button 
                                            key={emoji} 
                                            onClick={() => { 
                                              handleToggleReaction(msg.id, emoji); 
                                              setMobileReactionMsgId(null); 
                                            }} 
                                            className="text-2.5xl active:scale-135 transition-transform p-0.5 hover:scale-115"
                                          >
                                            {emoji}
                                          </button>
                                        ))}
                                        {/* Quick plus icon */}
                                        <button 
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setExpandedEmojisMsgId(msg.id);
                                          }}
                                          className="shrink-0 w-7 h-7 rounded-full bg-white/10 active:bg-white/20 flex items-center justify-center text-white/80 active:scale-110 transition-transform ml-1"
                                        >
                                          <span className="text-[17px] font-bold">+</span>
                                        </button>
                                      </>
                                    )}
                                  </div>
                                  
                                  {/* Mobile Actions Menu (Reply, Edit, Delete) */}
                                  <div className="flex flex-col gap-1 w-full">
                                    <button 
                                      onClick={() => { 
                                        setReplyingToMessage(msg); 
                                        setMobileReactionMsgId(null); 
                                      }} 
                                      className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-white/85 active:bg-white/10 rounded-xl transition-colors text-left"
                                    >
                                      <Reply className="w-4 h-4 text-[#7B2FFF]" />
                                      <span>Reply</span>
                                    </button>
                                    
                                    {isOwn && (
                                      <button 
                                        onClick={() => { 
                                          handleStartEdit(msg); 
                                          setMobileReactionMsgId(null); 
                                        }} 
                                        className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-white/85 active:bg-white/10 rounded-xl transition-colors text-left"
                                      >
                                        <Edit2 className="w-4 h-4 text-[#7B2FFF]" />
                                        <span>Edit</span>
                                      </button>
                                    )}
                                    
                                    {(isOwn || isOwner || isAdmin) && (
                                      <button 
                                        onClick={() => { 
                                          handleDeleteMessage(msg.id); 
                                          setMobileReactionMsgId(null); 
                                        }} 
                                        className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-red-500 active:bg-red-500/10 rounded-xl transition-colors text-left"
                                      >
                                        <Trash className="w-4 h-4 text-red-500" />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </>
                            )}

                            {/* Chat Bubble or Edit Input */}
                            {editingMessageId === msg.id ? (
                              <div className="w-full min-w-70 max-w-100 mb-2 p-3 bg-[#1A1A1A] border border-white/10 rounded-xl relative z-20 shadow-xl">
                                <textarea
                                  value={editInputText}
                                  onChange={(e) => setEditInputText(e.target.value)}
                                  className="w-full bg-white/5 border border-[#7B2FFF]/50 rounded-lg p-3 text-[14px] text-white focus:outline-none focus:ring-1 focus:ring-[#7B2FFF] resize-none min-h-15]"
                                  autoFocus
                                />
                                <div className="flex justify-end gap-2 mt-3">
                                  <button onClick={handleCancelEdit} className="text-[12px] text-white/50 hover:text-white px-3 py-1 rounded transition-colors bg-white/5 hover:bg-white/10">Cancel</button>
                                  <ShinyButton variant="primary" onClick={() => handleSaveEdit(msg.id)} disabled={isSavingEdit} className="px-4 py-1.5 text-[12px] h-auto min-w-17.5">
                                    {isSavingEdit ? 'Saving...' : 'Save'}
                                  </ShinyButton>
                                </div>
                              </div>
                            ) : (
                              <div className={`flex flex-col gap-1 max-w-full relative ${msg.link_url 
                                ? `p-3 rounded-lg border shadow-md mb-2 ${
                                    isOwn 
                                      ? 'bg-[#7B2FFF]/4 border-[#7B2FFF]/15 shadow-[#7B2FFF]/2' 
                                      : 'bg-[#1A1A1A] border-white/5'
                                  }` 
                                : ''}`}>
                                {/* Reply Context */}
                                {msg.reply_to_id && (() => {
                                  const repliedMsg = currentMessages.find(m => m.id === msg.reply_to_id)
                                  if (!repliedMsg) return null
                                  
                                  const isCodeReview = repliedMsg.message_type === 'code_review' || 
                                    repliedMsg.decryptedContent?.includes('"type":"code_review_request"') || 
                                    repliedMsg.content?.includes('"type":"code_review_request"')
                                    
                                  const previewText = isCodeReview ? 'Requested a code review' : (repliedMsg.decryptedContent || repliedMsg.content || 'Original message...')

                                  return (
                                    <div
                                      className={`flex items-start gap-2 mb-1.5 px-3 py-2 bg-black/25 rounded-lg border-l-[3px] border-l-[#7B2FFF] max-w-full overflow-hidden cursor-pointer hover:bg-black/40 transition-all ${isOwn ? 'mr-0' : 'ml-0'}`}
                                      onClick={() => {
                                        const element = document.getElementById(`msg-${msg.reply_to_id}`)
                                        if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' })
                                      }}
                                    >
                                      <div className="flex flex-col min-w-0 pr-2 w-full gap-0.5">
                                        <span className="text-[10px] font-bold text-[#7B2FFF] uppercase tracking-wide">
                                          {repliedMsg.sender?.full_name || "Someone"}
                                        </span>
                                        <p className="text-[11px] text-white/55 line-clamp-2 break-words leading-tight">
                                          {previewText}
                                        </p>
                                      </div>
                                    </div>
                                  )
                                })()}

                                <motion.div
                                  id={`msg-${msg.id}`}
                                  drag="x"
                                  dragConstraints={{ left: 0, right: 0 }}
                                  dragElastic={0.2}
                                  onDragEnd={(e, info) => {
                                    if (Math.abs(info.offset.x) > 50) {
                                      setReplyingToMessage(msg)
                                    }
                                  }}
                                  onTouchStart={() => {
                                    (window as any)._longPressTimer = setTimeout(() => {
                                      setMobileReactionMsgId(msg.id)
                                      
                                      // Safely scroll message into view so popup isn't clipped
                                      const el = document.getElementById(`msg-${msg.id}`);
                                      if (el) {
                                        const rect = el.getBoundingClientRect();
                                        // If the message bubble is close to the top of the screen, place the menu below it
                                        if (rect.top < 220) {
                                          setMobileMenuPosition('below');
                                        } else {
                                          setMobileMenuPosition('above');
                                        }
                                        
                                        // Scroll to center if it is extreme top or bottom
                                        if (rect.top < 120 || rect.bottom > window.innerHeight - 120) {
                                          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        }
                                      } else {
                                        setMobileMenuPosition('above');
                                      }
                                    }, 500)
                                  }}
                                  onTouchEnd={() => clearTimeout((window as any)._longPressTimer)}
                                  onTouchMove={() => clearTimeout((window as any)._longPressTimer)}
                                  className={`relative ${msg.message_type === 'image' ? 'p-[2px]' : msg.link_url ? 'p-0.5' : 'px-4 py-2'} rounded-2xl w-fit min-w-[60px] max-w-full ${isOwn
                                    ? `bg-[#7B2FFF] bg-opacity-[0.18] ${msg.link_url ? 'bg-transparent border-transparent !p-0.5' : 'border border-[#7B2FFF]/30'} text-white rounded-br-sm`
                                    : `bg-[#1A1A1A] ${msg.link_url ? 'bg-transparent border-transparent !p-0.5' : 'border border-transparent'} text-[#C0C0C0] rounded-bl-sm`
                                    } ${msg.reply_to_id ? 'rounded-t-none' : ''} ${mobileReactionMsgId === msg.id ? 'ring-2 ring-[#7B2FFF]/60 bg-opacity-35 scale-[1.01] z-45' : ''}`}
                                >
                                  {msg.message_type === 'image' && msg.attachment_url ? (
                                    <div className="relative w-full max-w-[240px] md:max-w-full lg:max-w-60 overflow-hidden rounded-[14px] cursor-pointer border border-white/10" onClick={() => !msg.attachment_url!.startsWith('blob:') && setLightboxImg(msg.attachment_url!)}>
                                      <img src={msg.attachment_url} alt={msg.attachment_name || 'Attached image'} className={`w-full h-auto object-cover hover:scale-[1.02] transition-transform ${msg.attachment_url.startsWith('blob:') ? 'blur-[2px] brightness-[0.4]' : ''}`} />
                                      {msg.attachment_url.startsWith('blob:') && (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 backdrop-blur-[3px] gap-2">
                                          <div className="w-8 h-8 rounded-full border-2 border-[#7B2FFF] border-t-transparent animate-spin" />
                                          <span className="font-lexend text-[11px] text-white/90 tracking-wide font-medium bg-black/40 px-2.5 py-1 rounded-full border border-white/5">Uploading...</span>
                                        </div>
                                      )}
                                    </div>
                                  ) : msg.message_type === 'file' && msg.attachment_url ? (
                                    msg.attachment_url.startsWith('blob:') ? (
                                      <div className="relative flex items-center gap-2 lg:gap-3 p-2 lg:p-3 mb-2 rounded-lg bg-black/40 border border-white/10 backdrop-blur-[3px] overflow-hidden select-none">
                                        <div className="w-8 h-8 lg:w-10 lg:h-10 shrink-0 bg-[#7B2FFF]/20 text-[#7B2FFF] rounded-md flex items-center justify-center relative">
                                          <div className="absolute inset-0 rounded-md border-2 border-[#7B2FFF] border-t-transparent animate-spin scale-75" />
                                        </div>
                                        <div className="flex-1 min-w-0 pr-2">
                                          <p className="font-lexend font-medium text-[12px] lg:text-[13px] text-white truncate">{msg.attachment_name || 'Attached document'}</p>
                                          <p className="font-mona text-[10px] lg:text-[11px] text-white/40">Uploading...</p>
                                        </div>
                                      </div>
                                    ) : (
                                      <a href={msg.attachment_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 lg:gap-3 p-2 lg:p-3 mb-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                                        <div className="w-8 h-8 lg:w-10 lg:h-10 shrink-0 bg-[#7B2FFF]/20 text-[#7B2FFF] rounded-md flex items-center justify-center">
                                          <FileText className="w-4 h-4 lg:w-5 lg:h-5" />
                                        </div>
                                        <div className="flex-1 min-w-0 pr-2">
                                          <p className="font-lexend font-medium text-[12px] lg:text-[13px] text-white truncate">{msg.attachment_name || 'Attached document'}</p>
                                          {msg.attachment_size && (
                                            <p className="font-mona text-[10px] lg:text-[11px] text-white/40">{(msg.attachment_size / 1024 / 1024).toFixed(2)} MB</p>
                                          )}
                                        </div>
                                        <Download className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-white/40 shrink-0" />
                                      </a>
                                    )
                                  ) : null}

                                  <p className={`font-sans ${msg.message_type === 'image' ? 'text-[11px] text-white/40 px-2 pb-1 mt-1' : 'text-[12px] md:text-[13px] lg:text-[14px] text-white/95'} whitespace-pre-wrap leading-relaxed break-words overflow-hidden`}>
                                    {msg.message_type === 'poll' ? 'Launched a team poll ↓' :
                                      msg.message_type === 'event' ? 'Scheduled a team event ↓' :
                                        (msg.message_type === 'code_review' || 
                                         msg.decryptedContent?.includes('"type":"code_review_request"') || 
                                         msg.content?.includes('"type":"code_review_request"')) ? 'Requested a code review ↓' :
                                          (msg.decryptedContent || msg.content)}
                                  </p>

                                  {/* Render Reactions */}
                                  {storeReactions?.[msg.id]?.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-1.5">
                                      {Object.entries(
                                        storeReactions[msg.id].reduce((acc, r) => {
                                          if (!acc[r.emoji]) acc[r.emoji] = []
                                          if (!acc[r.emoji].includes(r.user_id)) acc[r.emoji].push(r.user_id)
                                          return acc
                                        }, {} as Record<string, string[]>)
                                      ).map(([emoji, userIds]) => (
                                        <button 
                                          key={emoji} 
                                          onClick={() => handleToggleReaction(msg.id, emoji)}
                                          className={`group relative flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-full border ${userIds.includes(currentUserId) ? 'bg-[#7B2FFF]/20 border-[#7B2FFF]/50 hover:bg-[#EF4444]/20 hover:border-[#EF4444]/50' : 'bg-black/30 border-white/5 hover:bg-black/50'} transition-colors`}
                                          title={userIds.includes(currentUserId) ? "Click to remove reaction" : "Click to react"}
                                        >
                                          {userIds.includes(currentUserId) ? (
                                            <>
                                              <span className="group-hover:hidden">{emoji}</span>
                                              <X className="w-3.5 h-3.5 hidden group-hover:block text-[#EF4444]" />
                                            </>
                                          ) : (
                                            <span>{emoji}</span>
                                          )}
                                          <span className={userIds.includes(currentUserId) ? 'text-[#7B2FFF] group-hover:text-[#EF4444]' : 'text-white/60'}>
                                            {userIds.length}
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </motion.div>

                                {/* Inline Replies */}
                                {repliesByParent[msg.id]?.length > 0 && (
                                  <div className={`mt-1 flex flex-col ${isOwn ? 'items-end' : 'items-start'} w-full`}>
                                    <button 
                                      onClick={() => setExpandedReplies(prev => ({...prev, [msg.id]: !prev[msg.id]}))}
                                      className="flex items-center gap-1.5 text-[11.5px] font-lexend font-semibold text-yellow-500 hover:text-yellow-400 active:scale-95 transition-all py-1"
                                    >
                                      <Reply className="w-3.5 h-3.5 text-yellow-500" />
                                      <span>{repliesByParent[msg.id].length} {repliesByParent[msg.id].length === 1 ? 'reply' : 'replies'}</span>
                                    </button>
                                    
                                    {expandedReplies[msg.id] && (
                                      <div className={`mt-2 flex flex-col gap-2 w-full max-w-[90%] ${isOwn ? 'items-end' : 'items-start'}`}>
                                        {repliesByParent[msg.id].map((reply: any) => (
                                          <div key={reply.id} className={`flex items-start gap-2 ${reply.sender_id === currentUserId ? 'flex-row-reverse' : 'flex-row'}`}>
                                            <div className="w-6 shrink-0">
                                              <Avatar src={reply.sender?.avatar_url} fallback={reply.sender?.full_name?.[0] || '?'} size="sm" className="!w-6 !h-6" />
                                            </div>
                                            <div className={`bg-white/5 border border-white/10 rounded-xl px-3 py-2 max-w-full ${reply.sender_id === currentUserId ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}>
                                              <div className="flex items-center gap-2 mb-0.5">
                                                <span className="font-lexend font-medium text-[10px] text-white/80">{reply.sender?.full_name}</span>
                                                <span className="font-mona text-[9px] text-white/30">{new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                              </div>
                                              <p className="font-sans text-[12px] text-white/90 whitespace-pre-wrap leading-relaxed break-words">{reply.decryptedContent || reply.content}</p>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Specialized Cards */}
                                {msg.message_type === 'poll' && (() => {
                                  const poll = currentPolls.find(p => p.message_id === msg.id)
                                  if (!poll) return null
                                  return (
                                    <div className="mt-3">
                                      <PollCard
                                        id={poll.id}
                                        question={poll.question}
                                        options={pollOptions[poll.id] || []}
                                        responses={pollResponses[poll.id] || []}
                                        currentUserId={currentUserId}
                                        expiresAt={poll.expires_at}
                                        workspaceId={workspace.id}
                                      />
                                    </div>
                                  )
                                })()}

                                {msg.message_type === 'event' && (() => {
                                  const event = currentEvents.find(e => e.message_id === msg.id)
                                  return (
                                    <div className="mt-3">
                                      <MeetingEventCard
                                        title={event?.title || msg.decryptedContent || 'Encrypted Event'}
                                        description={event?.description}
                                        startTime={event?.starts_at || msg.created_at || new Date().toISOString()}
                                        endTime={event?.ends_at}
                                        location={event?.location}
                                        workspaceId={workspace.id}
                                      />
                                    </div>
                                  )
                                })()}
                                {(msg.message_type === 'code_review' || 
                                  (msg.decryptedContent?.includes('"type":"code_review_request"') || 
                                   msg.content?.includes('"type":"code_review_request"'))) && (
                                  <div className="mt-3">
                                    <CodeReviewRequestCard
                                      message={msg}
                                      currentUserId={currentUserId}
                                      members={members}
                                      workspaceId={workspace.id}
                                    />
                                  </div>
                                )}

                                {/* Rich Link Card */}
                                {msg.link_type && msg.message_type !== 'poll' && msg.message_type !== 'event' && msg.message_type !== 'code_review' && renderRichCard(msg)}

                                {/* Own message timestamp + edited tag */}
                                {isOwn && editingMessageId !== msg.id && (
                                  <div className="flex items-center gap-1.5 mt-1">
                                    <span className="font-sans text-[11px] text-white/20">
                                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    {msg.is_edited && (
                                      <span className="font-sans text-[11px] italic text-[#7B2FFF]/60">(edited)</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                )
              })}

              <div ref={messagesEndRef} />
            </div>

            {/* ── BOTTOM INPUT AREA ── */}
            <div className="shrink-0 bg-[#000000]">


              {/* Typing Indicator */}
              {typingUsers.length > 0 && (
                <div className="px-6 pb-2 pt-1 flex items-center gap-1.5 text-[#666666] font-mona text-[13px] italic">
                  <span>{typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing</span>
                  <span className="flex gap-0.5 mt-1">
                    <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.4, repeat: Infinity, delay: 0 }} className="w-1 h-1 rounded-full bg-[#666]" />
                    <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.4, repeat: Infinity, delay: 0.2 }} className="w-1 h-1 rounded-full bg-[#666]" />
                    <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.4, repeat: Infinity, delay: 0.4 }} className="w-1 h-1 rounded-full bg-[#666]" />
                  </span>
                </div>
              )}

              {/* Reply Banner */}
              <AnimatePresence>
                {replyingToMessage && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="px-6 pt-2 pb-0">
                    <div className="flex items-start justify-between px-3 py-2 bg-black/25 border border-white/5 border-l-[3px] border-l-[#7B2FFF] rounded-r-lg max-w-full">
                      <div className="flex flex-col min-w-0 gap-0.5 flex-1 pr-4">
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Reply className="w-3.5 h-3.5 text-[#7B2FFF] shrink-0" />
                          <span className="font-lexend font-bold text-[11px] text-[#7B2FFF] uppercase tracking-wide">Replying to {replyingToMessage.sender?.full_name || 'Someone'}</span>
                        </div>
                        <p className="font-sans text-[12px] text-white/60 line-clamp-2 break-words leading-snug">
                          {replyingToMessage.decryptedContent || replyingToMessage.content}
                        </p>
                      </div>
                      <button onClick={() => setReplyingToMessage(null)} className="p-1 text-white/40 hover:text-white hover:bg-white/10 rounded transition-colors shrink-0" title="Cancel Reply">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Attached File Banner */}
              <AnimatePresence>
                {attachedFile && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="px-6 pt-2 pb-0">
                    <div className="flex items-center justify-between px-3 py-2 bg-[#7B2FFF]/10 border border-[#7B2FFF]/30 rounded-lg shadow-lg">
                      <div className="flex items-center gap-3 overflow-hidden">
                        {attachedFile.type.startsWith('image/') ? (
                          <div className="w-10 h-10 rounded bg-black/50 overflow-hidden shrink-0 border border-white/10 relative">
                            <img src={URL.createObjectURL(attachedFile)} alt="Attachment" className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded bg-white/5 flex items-center justify-center shrink-0 border border-white/10">
                            <Paperclip className="w-5 h-5 text-[#7B2FFF]" />
                          </div>
                        )}
                        <div className="flex flex-col">
                          <span className="font-lexend font-medium text-[12px] text-white truncate max-w-[200px]">{attachedFile.name || 'Pasted Image'}</span>
                          <span className="font-mona text-[10px] text-white/50">{(attachedFile.size / 1024).toFixed(1)} KB</span>
                        </div>
                      </div>
                      <button onClick={() => setAttachedFile(null)} className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-md transition-colors" title="Remove attachment">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Typing indicators */}
              <AnimatePresence>
                {typingUsers.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 5 }}
                    className="px-6 py-1 flex items-center gap-2"
                  >
                    <div className="flex gap-1 items-center">
                      <span className="w-1 h-1 bg-brand-purple rounded-full animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-1 h-1 bg-brand-purple rounded-full animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-1 h-1 bg-brand-purple rounded-full animate-bounce" />
                    </div>
                    <span className="font-mona text-[11px] text-white/40 italic">
                      {typingUsers.length === 1
                        ? `${typingUsers[0].name} is typing...`
                        : `${typingUsers.length} teammates are typing...`}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Input Container */}
              <div className="border-t border-white/8 p-2 lg:p-3 px-2 lg:px-6 flex items-end gap-1.5 lg:gap-3 mt-1 pb-4 lg:pb-3">
                <div className="flex-1 min-h-[44px] lg:min-h-12.5 bg-white/5 lg:bg-[#0A0A0A] border border-white/8 rounded-[20px] px-1 lg:px-2 py-1 flex items-end focus-within:border-white/20 focus-within:bg-[#111111] transition-colors relative">
                  {/* Attachment Popover */}
                  <Popover.Root>
                    <Popover.Trigger asChild>
                      <div className="flex items-center justify-center p-1.5 lg:p-2 text-white/40 hover:text-white cursor-pointer transition-all hover:scale-110 pb-1.5 lg:pb-2.5 relative group">
                        {isUploading ? (
                          <span className="w-4 h-4 lg:w-4.5 lg:h-4.5 border-2 border-white/30 border-t-brand-purple rounded-full animate-spin" />
                        ) : (
                          <Paperclip className="w-5 h-5 lg:w-4.5 lg:h-4.5 max-h-[20px] group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] transition-all" />
                        )}
                      </div>
                    </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      className="z-50 bg-[#0A0A0A]/95 backdrop-blur-xl border border-white/10 rounded-[20px] p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] w-55 animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-200"
                      sideOffset={12}
                      side="top"
                      align="start"
                    >
                        <div className="flex flex-col gap-1.5">
                          <Popover.Close asChild>
                            <button
                              onClick={() => { if (!isUploading) fileInputRef.current?.click() }}
                              className="flex items-center gap-3.5 px-3 py-3 hover:bg-white/8 rounded-xl text-[14px] font-mona text-white/90 transition-all group/item"
                            >
                              <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20 group-hover/item:scale-110 transition-transform">
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></svg>
                              </div>
                              <div className="flex flex-col items-start translate-y-0.5">
                                <span className="font-bold">Gallery</span>
                                <span className="text-[10px] text-white/30 uppercase tracking-wider font-jetbrains">Share files</span>
                              </div>
                            </button>
                          </Popover.Close>

                          <Popover.Close asChild>
                            <button
                              onClick={() => {
                                if (!canManageEventsAndPolls) {
                                  toast.error('Only workspace owners and admins can create polls.')
                                  return
                                }
                                setIsCreatePollOpen(true)
                              }}
                              className="flex items-center gap-3.5 px-3 py-3 hover:bg-white/8 rounded-xl text-[14px] font-mona text-white/90 transition-all group/item"
                            >
                              <div className="w-10 h-10 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20 group-hover/item:scale-110 transition-transform">
                                <BarChart3 className="w-5 h-5" />
                              </div>
                              <div className="flex flex-col items-start translate-y-0.5">
                                <span className="font-bold">Polls</span>
                                {canManageEventsAndPolls ? (
                                  <span className="text-[10px] text-white/30 uppercase tracking-wider font-jetbrains">Real-time vote</span>
                                ) : (
                                  <span className="text-[10px] text-red-500/40 uppercase tracking-wider font-jetbrains">Admin Only</span>
                                )}
                              </div>
                            </button>
                          </Popover.Close>

                          <Popover.Close asChild>
                            <button
                              onClick={() => {
                                if (!canManageEventsAndPolls) {
                                  toast.error('Only workspace owners and admins can schedule events.')
                                  return
                                }
                                setIsCreateEventOpen(true)
                              }}
                              className="flex items-center gap-3.5 px-3 py-3 hover:bg-white/8 rounded-xl text-[14px] font-mona text-white/90 transition-all group/item"
                            >
                              <div className="w-10 h-10 rounded-full bg-pink-500/10 text-pink-400 flex items-center justify-center border border-pink-500/20 group-hover/item:scale-110 transition-transform">
                                <CalendarDays className="w-5 h-5" />
                              </div>
                              <div className="flex flex-col items-start translate-y-0.5">
                                <span className="font-bold">Events</span>
                                {canManageEventsAndPolls ? (
                                  <span className="text-[10px] text-white/30 uppercase tracking-wider font-jetbrains">Live meetings</span>
                                ) : (
                                  <span className="text-[10px] text-red-500/40 uppercase tracking-wider font-jetbrains">Admin Only</span>
                                )}
                              </div>
                            </button>
                          </Popover.Close>
                        </div>
                      </Popover.Content>
                    </Popover.Portal>
                  </Popover.Root>

                  <input
                    type="file"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,text/csv,application/zip,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/javascript,text/typescript,application/json,text/markdown"
                  />
                    <textarea
                      ref={chatInputRef}
                      value={inputText}
                      onChange={e => {
                        setInputText(e.target.value);
                        if (sendTypingIndicator) {
                          const me = members?.find(m => m.user_id === currentUserId);
                          sendTypingIndicator(me?.user?.full_name || 'Someone');
                        }
                      }}
                      onKeyDown={handleKeyDown}
                      onPaste={handlePaste}
                      placeholder="Type a message..."
                      className="flex-1 bg-transparent border-none outline-none font-sans text-[14px] md:text-[16px] lg:text-[17px] resize-none max-h-50 min-h-[30px] lg:min-h-6 py-2 px-1 text-white/90 placeholder-white/40 custom-scrollbar mt-0.5"
                      style={{ height: `${Math.min(Math.max(inputText.split('\n').length * 24, 24), 200)}px` }}
                    />

                  {/* Emoji Popover */}
                  <Popover.Root>
                    <Popover.Trigger asChild>
                      <button className="flex items-center justify-center p-1.5 lg:p-2 text-white/40 hover:text-white cursor-pointer transition-colors pb-1.5 lg:pb-2.5 outline-none">
                        <Smile className="w-5 h-5 lg:w-4.5 lg:h-4.5 max-h-[20px]" />
                      </button>
                    </Popover.Trigger>
                    <Popover.Portal>
                      <Popover.Content
                        className="z-50 bg-[#0A0A0A] border border-white/10 rounded-xl p-3 shadow-2xl w-80 animate-in fade-in slide-in-from-bottom-2 select-none"
                        sideOffset={10}
                      >
                        {/* Emoji Search */}
                        <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white/5 border border-white/10 rounded-lg mb-2">
                          <Search className="w-4 h-4 text-white/40 shrink-0" />
                          <input
                            type="text"
                            placeholder="Search emojis..."
                            value={emojiSearch}
                            onChange={(e) => setEmojiSearch(e.target.value)}
                            className="bg-transparent border-none outline-none text-xs text-white placeholder-white/30 flex-1 w-full"
                          />
                          {emojiSearch && (
                            <button
                              onClick={() => setEmojiSearch('')}
                              className="text-white/40 hover:text-white text-xs font-bold"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {/* Emoji Categories Row */}
                        <div className="flex gap-1 overflow-x-auto pb-2 mb-2 scrollbar-none border-b border-white/5">
                          {EMOJI_CATEGORIES.map(cat => (
                            <button
                              key={cat.id}
                              onClick={() => {
                                setActiveEmojiTab(cat.id);
                                setEmojiSearch('');
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
                                activeEmojiTab === cat.id
                                  ? 'bg-[#7B2FFF] text-white'
                                  : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              {cat.name}
                            </button>
                          ))}
                        </div>

                        {/* Scrollable Emojis Grid */}
                        <div className="overflow-y-auto max-h-48 grid grid-cols-6 gap-1 pr-1 custom-scrollbar scroll-smooth">
                          {filteredEmojis.map(emoji => (
                            <button
                              key={`${emoji.category}-${emoji.char}`}
                              onClick={() => {
                                setInputText(prev => prev + emoji.char);
                                chatInputRef.current?.focus();
                              }}
                              title={emoji.name}
                              className="w-9 h-9 flex items-center justify-center hover:bg-white/10 rounded-lg text-xl transition-all duration-150 hover:scale-110 active:scale-95"
                            >
                              {emoji.char}
                            </button>
                          ))}
                          {filteredEmojis.length === 0 && (
                            <div className="col-span-6 py-6 text-center text-xs text-white/40 font-jetbrains">
                              No emojis found
                            </div>
                          )}
                        </div>
                      </Popover.Content>
                    </Popover.Portal>
                  </Popover.Root>

                  <button
                    onClick={handleAtClick}
                    className="flex items-center justify-center p-1.5 lg:p-2 text-white/40 hover:text-white cursor-pointer transition-colors pb-1.5 lg:pb-2.5 mr-1 outline-none"
                  >
                    <AtSign className="w-5 h-5 lg:w-4.5 lg:h-4.5 max-h-[20px]" />
                  </button>
                </div>

                <button
                  onClick={handleSend}
                  disabled={isSending || !inputText.trim()}
                  className="bg-[#7B2FFF] hover:bg-[#6A25E8] disabled:opacity-50 disabled:hover:bg-[#7B2FFF] w-11 h-11 lg:w-12.5 lg:h-12.5 shrink-0 rounded-full lg:rounded-lg flex items-center justify-center text-white transition-all transform active:scale-95 shadow-lg shadow-brand-purple/20 mb-0.5"
                >
                  {isSending ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Send className="w-4.5 h-4.5 lg:w-5 lg:h-5 -ml-0.5 mt-0.5" />
                  )}
                </button>
              </div>

              {/* E2EE Trust Footer */}
              <div className="border-t border-white/4 py-2 px-6 flex justify-center items-center gap-2 bg-[#050505]">
                <Lock className="w-3 h-3 text-[#333333]" />
                <span className="font-jetbrains text-[11px] text-[#333333]">
                  END-TO-END ENCRYPTED · AES-256-GCM
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ── THREADS TAB ── */}
        {activeInnerTab === 'threads' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar relative">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[18px] md:text-[22px] text-white">Discussion Threads</h3>
                <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0]">Focused conversations on specific topics</p>
              </div>
              <button
                onClick={() => setIsNewThreadOpen(true)}
                className="flex items-center gap-2 px-3 md:px-4 py-1.5 md:py-2 bg-[#7B2FFF]/20 border border-[#7B2FFF]/30 text-[#7B2FFF] hover:bg-[#7B2FFF]/30 rounded-lg font-mona text-[11px] md:text-[13px] transition-colors"
              >
                <Plus className="w-3 h-3 md:w-4 md:h-4" /> New Thread
              </button>
            </div>

            {currentThreads.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                  <Hash className="w-7 h-7 text-white/30" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No threads yet</p>
                <p className="font-mona text-[13px] text-white/30">Start a focused discussion to collaborate better.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {currentThreads.map(thread => (
                  <div
                    key={thread.id}
                    onClick={() => setSelectedThreadId(thread.id)}
                    className="flex items-start gap-3 md:gap-4 p-3 md:p-4 bg-white/2 border border-white/6 rounded-xl hover:border-white/10 hover:bg-white/3 transition-colors cursor-pointer group"
                  >
                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-brand-purple/20 text-brand-purple flex items-center justify-center shrink-0 font-lexend font-bold text-[12px] md:text-[14px] mt-0.5">
                      #
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2 md:gap-3">
                          <h4 className="font-lexend font-semibold text-[13px] md:text-[16px] text-white group-hover:text-brand-purple transition-colors">{thread.title}</h4>
                          {thread.is_resolved && (
                            <span className="text-[9px] md:text-[10px] font-bold font-jetbrains uppercase tracking-wider px-1.5 md:px-2 py-0.5 rounded bg-[#22C55E]/10 border border-[#22C55E]/20 text-[#22C55E]">
                              Resolved
                            </span>
                          )}
                        </div>
                        <span className="font-mona text-[10px] md:text-[12px] text-white/20">{new Date(thread.created_at).toLocaleDateString()}</span>
                      </div>
                      {thread.body && (
                        <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0] line-clamp-2 mb-2">{thread.body}</p>
                      )}
                      <div className="flex items-center gap-4 font-mona text-[10px] md:text-[12px] text-white/30">
                        <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {thread.reply_count} {thread.reply_count === 1 ? 'reply' : 'replies'}</span>
                        <span>·</span>
                        <span>Last active recently</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── LINKS TAB ── */}
        {activeInnerTab === 'links' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 lg:mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[15px] md:text-[22px] text-white tracking-tight">Resource Library</h3>
                <p className="font-mona text-[10px] md:text-[13px] text-[#A0A0A0]">All workspace links</p>
              </div>


              <div className="flex items-center gap-3">
                <div className="relative group min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20 group-focus-within:text-brand-purple transition-colors" />
                  <input
                    type="text"
                    placeholder="Filter links..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-9 bg-white/3 border border-white/8 rounded-lg pl-9 pr-4 font-mona text-[13px] text-white focus:outline-none focus:border-brand-purple/40 focus:bg-white/5 transition-all"
                  />
                </div>

                <button
                  onClick={() => setIsShareLinkOpen(true)}
                  className="h-9 px-4 flex items-center gap-2 text-[13px] font-lexend font-semibold bg-brand-purple hover:bg-brand-purple/80 text-white rounded-lg transition-all shadow-lg shadow-brand-purple/20"
                >
                  <Plus className="w-4 h-4" /> Share Link
                </button>
              </div>
            </div>

            {currentSharedLinks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                  <Share2 className="w-7 h-7 text-white/30" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No links shared yet</p>
                <p className="font-mona text-[13px] text-white/30">Share repositories, docs, or meetings here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentSharedLinks.map(link => (
                  <div
                    key={link.id}
                    className="group bg-white/2 border border-white/6 rounded-xl overflow-hidden hover:border-white/15 hover:bg-white/4 transition-all flex flex-col"
                  >
                    <div className="p-4 flex-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                          <LinkIcon type={link.link_type} url={link.url} />
                        </div>
                        <span className="font-jetbrains text-[10px] text-white/20 uppercase tracking-widest">{link.link_type}</span>
                      </div>
                      <h4 className="font-lexend font-semibold text-[13px] md:text-[15px] text-white line-clamp-1 mb-1">{link.title || 'Shared Resource'}</h4>
                      <p className="font-mona text-[10px] md:text-[12px] text-brand-purple truncate mb-3">{link.url}</p>

                      {link.description && (
                        <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0] line-clamp-2 bg-black/20 p-2 rounded-lg border border-white/2 mb-3 italic">
                          "{link.description}"
                        </p>
                      )}
                    </div>
                    <div className="px-4 py-3 bg-white/2 border-t border-white/4 flex items-center justify-between">
                      <span className="font-mona text-[11px] text-white/20">{new Date(link.created_at).toLocaleDateString()}</span>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[12px] font-mona text-white/60 hover:text-white transition-colors flex items-center gap-1"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── POLLS TAB ── */}
        {activeInnerTab === 'polls' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[18px] md:text-[22px] text-white">Active Polls</h3>
                <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0]">Gather feedback from the team in real-time</p>
              </div>
              <button
                onClick={() => {
                  if (!canManageEventsAndPolls) {
                    toast.error('Only workspace owners and admins can create polls.')
                    return
                  }
                  setIsCreatePollOpen(true)
                }}
                className="flex items-center gap-2 h-9 px-4 bg-amber-500 hover:bg-amber-400 text-black font-lexend font-bold text-[13px] rounded-lg transition-all shadow-lg shadow-amber-500/10"
              >
                <Plus className="w-4 h-4" /> New Poll
              </button>
            </div>

            {currentPolls.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-amber-500/50">
                  <BarChart3 className="w-7 h-7" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No polls yet</p>
                <p className="font-mona text-[13px] text-white/30">Owners and Admins can create polls to get team feedback.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {currentPolls.map(poll => (
                  <PollCard
                    key={poll.id}
                    id={poll.id}
                    question={poll.question}
                    options={pollOptions[poll.id] || []}
                    responses={pollResponses[poll.id] || []}
                    currentUserId={currentUserId}
                    expiresAt={poll.expires_at}
                    workspaceId={workspace.id}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── EVENTS TAB ── */}
        {activeInnerTab === 'events' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <div className="flex items-center justify-between mb-4 lg:mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[15px] md:text-[22px] text-white tracking-tight">Team Schedule</h3>
                <p className="font-mona text-[10px] md:text-[13px] text-[#A0A0A0]">Meetings & deadlines</p>
              </div>

              <button
                onClick={() => {
                  if (!canManageEventsAndPolls) {
                    toast.error('Only workspace owners and admins can schedule events.')
                    return
                  }
                  setIsCreateEventOpen(true)
                }}
                className="flex items-center gap-2 h-9 px-4 bg-indigo-500 hover:bg-indigo-400 text-white font-lexend font-bold text-[13px] rounded-lg transition-all shadow-lg shadow-indigo-500/10"
              >
                <Plus className="w-4 h-4" /> Add Event
              </button>
            </div>

            {currentEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-indigo-400/50">
                  <CalendarDays className="w-7 h-7" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No events scheduled</p>
                <p className="font-mona text-[13px] text-white/30">Plan your team syncs and deadlines here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {currentEvents.map(event => (
                  <MeetingEventCard
                    key={event.id}
                    title={event.title}
                    description={event.description}
                    startTime={event.starts_at}
                    endTime={event.ends_at}
                    location={event.location}
                    workspaceId={workspace.id}
                  />
                ))}
              </div>
            )}
          </div>
        )}
 
        {/* ── REVIEWS TAB ── */}
        {activeInnerTab === 'reviews' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[18px] md:text-[22px] text-white tracking-tight">Code Reviews</h3>
                <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0]">Track and manage team code reviews</p>
              </div>
              <button
                onClick={() => setIsCreateCodeReviewOpen(true)}
                className="flex items-center gap-2 h-9 px-4 bg-[#22C55E] hover:bg-[#1eb054] text-white font-lexend font-bold text-[13px] rounded-lg transition-all shadow-lg shadow-[#22C55E]/10"
              >
                <GitPullRequest className="w-4 h-4" /> Request Review
              </button>
            </div>
 
            {currentReviews.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-[#22C55E]/50">
                  <GitPullRequest className="w-7 h-7" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No active reviews</p>
                <p className="font-mona text-[13px] text-white/30">Submit a pull request or code snippet for the team to review.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {currentReviews.map(msg => (
                  <CodeReviewRequestCard
                    key={msg.id}
                    message={msg}
                    currentUserId={currentUserId}
                    members={members}
                    workspaceId={workspace.id}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Lightbox ── */}
      <AnimatePresence>
        {lightboxImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
            onClick={() => setLightboxImg(null)}
          >
            <button className="absolute top-6 right-6 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
            <motion.img
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              src={lightboxImg}
              alt="Enlarged"
              className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl border border-white/4 shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Thread Detail Overlay ── */}
      <AnimatePresence>
        {selectedThreadId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
            onClick={() => setSelectedThreadId(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="bg-[#0A0A0A] border border-cyan-500/20 w-full max-w-[520px] max-h-[85vh] rounded-3xl shadow-[0_32px_64px_-16px_rgba(6,182,212,0.15)] overflow-hidden flex flex-col relative font-lexend"
              onClick={(e) => e.stopPropagation()}
            >
              {(() => {
                const thread = currentThreads.find(t => t.id === selectedThreadId)
                if (!thread) return null
                const replies = (threadReplies && threadReplies[selectedThreadId]) || []

                return (
                  <>
                    {/* Header/Banner */}
                    <div className="p-4 px-6 bg-cyan-500/5 border-b border-cyan-500/10 relative overflow-hidden shrink-0">
                      <div className="absolute top-0 right-0 p-6 opacity-[0.03] pointer-events-none">
                        <Hash className="w-20 h-20 text-cyan-500" />
                      </div>
                      <div className="flex items-center justify-between mb-2.5 relative z-10">
                        <div className="flex items-center gap-2 text-cyan-500 font-jetbrains text-[9px] uppercase tracking-[0.2em] font-bold">
                          <MessageSquare className="w-3 h-3" />
                          Discussion Thread
                        </div>
                        <button
                          onClick={() => setSelectedThreadId(null)}
                          className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-all transform active:scale-90"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <h3 className="font-lexend font-bold text-[13px] md:text-[16px] text-white leading-tight mb-1.5 relative z-10">{thread.title}</h3>
                      {thread.body && (
                        <p className="font-mona text-[11px] md:text-[12.5px] text-white/40 leading-relaxed line-clamp-2 relative z-10">{thread.body}</p>
                      )}
                    </div>

                    {/* Replies Area */}
                    <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 space-y-px p-4 custom-scrollbar bg-gradient-to-b from-[#0A0A0A] to-[#050505]">
                      {replies.length === 0 ? (
                        <div className="py-20 text-center">
                          <div className="w-12 h-12 rounded-2xl bg-white/3 border border-white/6 flex items-center justify-center mx-auto mb-4">
                            <Reply className="w-5 h-5 text-white/20" />
                          </div>
                          <p className="font-mona text-[13px] text-white/20">No replies yet. Be the first to chime in!</p>
                        </div>
                      ) : (
                        replies.map(reply => (
                          <div key={reply.id} className="flex gap-3.5 group">
                            <div className="shrink-0 transition-transform group-hover:scale-105">
                              <Avatar
                                src={reply.sender?.avatar_url}
                                fallback={reply.sender?.full_name?.[0] || '?'}
                                size="sm"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1.5 px-0.5">
                                <span className="font-lexend font-semibold text-[11.5px] md:text-[13px] text-white/90">{reply.sender?.full_name}</span>
                                <span className="font-mona text-[9px] md:text-[10px] text-white/20">{new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                              <div className="bg-white/3 border border-white/6 rounded-2xl p-3 md:p-3.5 group-hover:bg-white/4 group-hover:border-white/10 transition-all">
                                <p className="font-mona text-[11.5px] md:text-[12.5px] text-white/80 whitespace-pre-wrap leading-relaxed">{reply.content}</p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Input Footer */}
                    <div className="p-4 px-6 bg-[#080808] border-t border-white/5 shrink-0">
                      <div className="bg-white/3 border border-white/8 rounded-2xl p-2.5 flex flex-col gap-2 focus-within:border-cyan-500/30 transition-colors">
                        <textarea
                          value={threadMessage}
                          onChange={e => setThreadMessage(e.target.value)}
                          placeholder="Write a reply..."
                          className="w-full bg-transparent border-none outline-none font-mona text-[13px] text-white px-3 py-1.5 resize-none min-h-[50px] max-h-[120px] custom-scrollbar"
                        />
                        <div className="flex justify-end">
                          <button
                            onClick={handleSendThreadReply}
                            disabled={threadIsSending || !threadMessage.trim()}
                            className="h-8 px-4 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-30 disabled:hover:bg-cyan-600 text-[11px] font-lexend font-bold text-white rounded-lg transition-all shadow-lg shadow-cyan-500/10 active:scale-95"
                          >
                            {threadIsSending ? 'Sending...' : 'Reply'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── New Thread Modal ── */}
      <Dialog.Root open={isNewThreadOpen} onOpenChange={setIsNewThreadOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in" />
          <Dialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[480px] bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <Dialog.Title className="font-lexend font-bold text-[20px] text-white">New Thread</Dialog.Title>
                <p className="font-mona text-[13px] text-[#A0A0A0]">Start a focused discussion</p>
              </div>
              <Dialog.Close asChild>
                <button className="p-2 text-white/30 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">Title *</label>
                <input
                  type="text"
                  value={newThreadTitle}
                  onChange={e => setNewThreadTitle(e.target.value)}
                  placeholder="e.g. API Integration Discussion"
                  maxLength={200}
                  className="w-full bg-white/5 border border-white/8 rounded-lg px-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-white/20 transition-colors"
                />
              </div>
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">Description (optional)</label>
                <textarea
                  value={newThreadBody}
                  onChange={e => setNewThreadBody(e.target.value)}
                  placeholder="Add context or questions for the team..."
                  rows={3}
                  maxLength={1000}
                  className="w-full bg-white/5 border border-white/8 rounded-lg px-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-white/20 transition-colors resize-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 mt-6">
              <Dialog.Close asChild>
                <button className="flex-1 py-3 bg-white/5 border border-white/10 text-white/60 hover:text-white font-mona text-[14px] rounded-xl transition-colors">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                onClick={handleCreateThread}
                disabled={!newThreadTitle.trim() || isCreatingThread}
                className="flex-1 py-3 bg-[#7B2FFF] hover:bg-[#6A25E8] disabled:opacity-50 text-white font-lexend font-semibold text-[14px] rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {isCreatingThread ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Creating…
                  </>
                ) : (
                  <>
                    <Hash className="w-4 h-4" /> Create Thread
                  </>
                )}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ── Workspace Settings Modal ── */}
      <Dialog.Root open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in" />
          <Dialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[480px] bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <Dialog.Title className="font-lexend font-bold text-[20px] text-white">Workspace Settings</Dialog.Title>
                <p className="font-mona text-[13px] text-[#A0A0A0]">{workspace.name}</p>
              </div>
              <Dialog.Close asChild>
                <button className="p-2 text-white/30 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-white/3 border border-white/6 rounded-xl space-y-3">
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Workspace ID</span>
                  <span className="font-jetbrains text-[11px] text-white/50 bg-white/5 px-2 py-0.5 rounded">{workspaceId.slice(0, 8)}…</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Status</span>
                  <span className="font-mona text-[13px] text-[#22C55E] capitalize">{workspace.workspace_status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Tech Domain</span>
                  <span className="font-mona text-[13px] text-white">{workspace.tech_domain}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Project Type</span>
                  <span className="font-mona text-[13px] text-white capitalize">{workspace.project_type.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Messages</span>
                  <span className="font-mona text-[13px] text-white">{workspace.message_count ?? 0}</span>
                </div>
              </div>

              <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl">
                <p className="font-mona text-[13px] text-red-400/80 mb-3">Danger Zone</p>
                <button
                  onClick={() => {
                    setIsSettingsOpen(false)
                    handleArchive()
                  }}
                  disabled={isArchiving}
                  className="w-full py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-mona text-[13px] rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Archive className="w-4 h-4" />
                  {isArchiving ? 'Archiving…' : 'Archive This Workspace'}
                </button>
              </div>
            </div>

            <Dialog.Close asChild>
              <button className="mt-4 w-full py-3 bg-white/5 border border-white/10 text-white/60 hover:text-white font-mona text-[14px] rounded-xl transition-colors">
                Close
              </button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ── Share Link Modal ── */}
      <Dialog.Root open={isShareLinkOpen} onOpenChange={setIsShareLinkOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in" />
          <Dialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[480px] bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <Dialog.Title className="font-lexend font-bold text-[20px] text-white">Share Resource</Dialog.Title>
                <p className="font-mona text-[13px] text-[#A0A0A0]">Drop a link for the team</p>
              </div>
              <Dialog.Close asChild>
                <button className="p-2 text-white/30 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">URL *</label>
                <div className="relative">
                  <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                  <input
                    type="url"
                    value={shareLinkUrl}
                    onChange={e => setShareLinkUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full bg-white/5 border border-white/8 rounded-xl pl-10 pr-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-brand-purple/50 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">Message (Optional)</label>
                <textarea
                  value={shareLinkDescription}
                  onChange={e => setShareLinkDescription(e.target.value)}
                  placeholder="Tell the team why you're sharing this..."
                  rows={3}
                  className="w-full bg-white/5 border border-white/8 rounded-xl px-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-brand-purple/50 transition-colors resize-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 mt-6">
              <Dialog.Close asChild>
                <button className="flex-1 py-3 bg-white/5 border border-white/10 text-white/60 hover:text-white font-mona text-[14px] rounded-xl transition-colors">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                onClick={handleShareLink}
                disabled={!shareLinkUrl.trim() || isSharingLink}
                className="flex-1 py-3 bg-brand-purple hover:bg-brand-purple/80 disabled:opacity-50 text-white font-lexend font-semibold text-[14px] rounded-xl transition-colors flex items-center justify-center gap-2 shadow-lg shadow-brand-purple/20"
              >
                {isSharingLink ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sharing…
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" /> Share Link
                  </>
                )}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {/* ── Poll & Event Modals ── */}
      <CreatePollModal
        isOpen={isCreatePollOpen}
        onClose={() => setIsCreatePollOpen(false)}
        workspaceId={workspaceId}
        teamKey={teamKey}
        currentUserId={currentUserId}
      />
      <CreateEventModal
        isOpen={isCreateEventOpen}
        onClose={() => setIsCreateEventOpen(false)}
        workspaceId={workspaceId}
        teamKey={teamKey}
        currentUserId={currentUserId}
      />
      <CreateCodeReviewModal
        isOpen={isCreateCodeReviewOpen}
        onClose={() => setIsCreateCodeReviewOpen(false)}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        members={members}
      />
      <ActivityLogModal
        isOpen={isActivityLogOpen}
        onClose={() => setIsActivityLogOpen(false)}
        workspaceId={workspaceId}
        workspaceName={workspace.name}
      />
    </>
  )
}

