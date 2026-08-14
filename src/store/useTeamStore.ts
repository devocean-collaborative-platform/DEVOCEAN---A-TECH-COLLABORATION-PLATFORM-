import { create } from 'zustand';
import type { 
  Workspace,
  DecryptedMessage,
  TypingUser,
  MessageReaction,
  DiscussionThread,
  SharedLink, 
  LegalDocument,
  ThreadReply,
  Poll,
  PollOption,
  PollResponse,
  MeetingEvent,
  EventResponse,
  MemberWithUser
} from '@/types';

interface TeamState {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  members: Record<string, MemberWithUser[]>;
  messages: Record<string, DecryptedMessage[]>;
  typingUsers: Record<string, TypingUser[]>;
  reactions: Record<string, MessageReaction[]>;
  threads: Record<string, DiscussionThread[]>;
  sharedLinks: Record<string, SharedLink[]>;
  legalDocs: Record<string, LegalDocument[]>;
  threadReplies: Record<string, ThreadReply[]>;
  polls: Record<string, Poll[]>;
  pollOptions: Record<string, PollOption[]>;
  pollResponses: Record<string, PollResponse[]>;
  events: Record<string, MeetingEvent[]>;
  eventResponses: Record<string, EventResponse[]>;
  /** Tracks oldest-message cursor (UUID) per workspace for scroll-up pagination */
  messageCursors: Record<string, { nextCursor: string | null; hasMore: boolean }>;

  onlineUsers: Record<string, string[]>;
  setOnlineUsers: (workspaceId: string, userIds: string[]) => void;

  setWorkspaces: (workspaces: Workspace[]) => void;
  addWorkspace: (workspace: Workspace) => void;
  updateWorkspace: (id: string, updates: Partial<Workspace>) => void;
  setActiveWorkspace: (id: string | null) => void;

  setMembers: (workspaceId: string, members: MemberWithUser[]) => void;
  addMember: (workspaceId: string, member: MemberWithUser) => void;
  updateMember: (workspaceId: string, memberId: string, updates: Partial<MemberWithUser>) => void;
  removeMember: (workspaceId: string, memberId: string) => void;

  setMessages: (workspaceId: string, messages: DecryptedMessage[]) => void;
  appendMessage: (workspaceId: string, message: DecryptedMessage) => void;
  prependMessages: (workspaceId: string, messages: DecryptedMessage[]) => void;
  replaceMessageId: (workspaceId: string, tempId: string, realId: string) => void;
  updateMessage: (workspaceId: string, messageId: string, updates: Partial<DecryptedMessage>) => void;
  deleteMessage: (workspaceId: string, messageId: string) => void;
  setMessageCursor: (workspaceId: string, nextCursor: string | null, hasMore: boolean) => void;

  setTypingUsers: (workspaceId: string, users: TypingUser[]) => void;
  addTypingUser: (workspaceId: string, user: TypingUser) => void;
  removeTypingUser: (workspaceId: string, userId: string) => void;

  setReactions: (messageId: string, reactions: MessageReaction[]) => void;
  addReaction: (messageId: string, reaction: MessageReaction) => void;
  removeReaction: (messageId: string, reactionId: string) => void;
  removeReactionById: (reactionId: string) => void;

  setThreads: (workspaceId: string, threads: DiscussionThread[]) => void;
  addThread: (workspaceId: string, thread: DiscussionThread) => void;
  appendThreads: (workspaceId: string, threads: DiscussionThread[]) => void;
  updateThread: (workspaceId: string, threadId: string, updates: Partial<DiscussionThread>) => void;

  setThreadReplies: (threadId: string, replies: ThreadReply[]) => void;
  addThreadReply: (threadId: string, reply: ThreadReply) => void;
  deleteThreadReply: (threadId: string, replyId: string) => void;

  setSharedLinks: (workspaceId: string, links: SharedLink[]) => void;
  addSharedLink: (workspaceId: string, link: SharedLink) => void;

  setLegalDocs: (workspaceId: string, docs: LegalDocument[]) => void;
  addLegalDoc: (workspaceId: string, doc: LegalDocument) => void;

  // Polls & Events
  setPolls: (workspaceId: string, polls: Poll[]) => void;
  addPoll: (workspaceId: string, poll: Poll) => void;
  setPollOptions: (pollId: string, options: PollOption[]) => void;
  setPollResponses: (pollId: string, responses: PollResponse[]) => void;
  addPollResponse: (pollId: string, response: PollResponse) => void;
  setEvents: (workspaceId: string, events: MeetingEvent[]) => void;
  addEvent: (workspaceId: string, event: MeetingEvent) => void;
  setEventResponses: (eventId: string, responses: EventResponse[]) => void;
  updateEventResponse: (eventId: string, response: EventResponse) => void;
  
}

export const useTeamStore = create<TeamState>((set, get) => ({
  workspaces: [],
  activeWorkspaceId: null,
  members: {},
  messages: {},
  typingUsers: {},
  reactions: {},
  threads: {},
  sharedLinks: {},
  legalDocs: {},
  threadReplies: {},
  polls: {},
  pollOptions: {},
  pollResponses: {},
  events: {},
  eventResponses: {},
  messageCursors: {},
  onlineUsers: {},

  setOnlineUsers: (workspaceId, userIds) => set((state) => ({
    onlineUsers: { ...state.onlineUsers, [workspaceId]: userIds }
  })),

  setWorkspaces: (workspaces) => set({ workspaces }),
  addWorkspace: (workspace) => set((state) => ({ workspaces: [...state.workspaces, workspace] })),
  updateWorkspace: (id, updates) => set((state) => ({
    workspaces: state.workspaces.map(w => w.id === id ? { ...w, ...updates } : w)
  })),
  setActiveWorkspace: (id) => set({ activeWorkspaceId: id }),

  setMembers: (workspaceId, members) => set((state) => ({
    members: { ...state.members, [workspaceId]: members }
  })),
  addMember: (workspaceId, member) => set((state) => {
    const current = state.members[workspaceId] || [];
    if (current.some(m => m.id === member.id)) return state;
    return { members: { ...state.members, [workspaceId]: [...current, member] } };
  }),
  updateMember: (workspaceId, memberId, updates) => set((state) => ({
    members: {
      ...state.members,
      [workspaceId]: (state.members[workspaceId] || []).map(m => m.id === memberId ? { ...m, ...updates } : m)
    }
  })),
  removeMember: (workspaceId, memberId) => set((state) => ({
    members: {
      ...state.members,
      [workspaceId]: (state.members[workspaceId] || []).filter(m => m.id !== memberId)
    }
  })),

  setMessages: (workspaceId, messages) => set((state) => ({
    messages: { ...state.messages, [workspaceId]: messages }
  })),
  appendMessage: (workspaceId, message) => set((state) => {
    const current = state.messages[workspaceId] || [];
    if (current.some(m => m.id === message.id)) return state;

    // Race condition heuristic: Replace optimistic 'temp-' messages with incoming realtime messages
    const tempIndex = current.findIndex(m => 
      m.id.startsWith('temp-') && 
      m.sender_id === message.sender_id && 
      m.decryptedContent === message.decryptedContent
    );

    if (tempIndex !== -1) {
      const next = [...current];
      next[tempIndex] = message;
      return { messages: { ...state.messages, [workspaceId]: next } };
    }

    return { messages: { ...state.messages, [workspaceId]: [...current, message] } };
  }),
  // Prepend older messages at the top (for scroll-up pagination)
  prependMessages: (workspaceId, newMessages) => set((state) => {
    const current = state.messages[workspaceId] || [];
    // Deduplicate: only add messages not already in the store
    const existingIds = new Set(current.map(m => m.id));
    const unique = newMessages.filter(m => !existingIds.has(m.id));
    if (unique.length === 0) return state;
    return { messages: { ...state.messages, [workspaceId]: [...unique, ...current] } };
  }),
  setMessageCursor: (workspaceId, nextCursor, hasMore) => set((state) => ({
    messageCursors: { ...state.messageCursors, [workspaceId]: { nextCursor, hasMore } }
  })),
  replaceMessageId: (workspaceId, tempId, realId) => set((state) => {
    const current = state.messages[workspaceId] || [];

    // ── CASE 1: IDs are identical (server echoed the client-generated UUID back).
    // Nothing to do — the optimistic message is already correct. Do NOT filter anything.
    if (tempId === realId) return state;

    // ── CASE 2: Realtime broadcast arrived before the HTTP response.
    // The real message is already in the store → just remove the leftover temp copy.
    if (current.some(m => m.id === realId)) {
      return { messages: { ...state.messages, [workspaceId]: current.filter(m => m.id !== tempId) } };
    }

    // ── CASE 3: Normal path — swap the temp ID for the real one in-place.
    return {
      messages: {
        ...state.messages,
        [workspaceId]: current.map(m => m.id === tempId ? { ...m, id: realId } : m)
      }
    };
  }),
  updateMessage: (workspaceId, messageId, updates) => set((state) => ({
    messages: {
      ...state.messages,
      [workspaceId]: (state.messages[workspaceId] || []).map(m => m.id === messageId ? { ...m, ...updates } : m)
    }
  })),
  deleteMessage: (workspaceId, messageId) => set((state) => ({
    messages: {
      ...state.messages,
      [workspaceId]: (state.messages[workspaceId] || []).filter(m => m.id !== messageId)
    }
  })),

  setTypingUsers: (workspaceId, users) => set((state) => ({
    typingUsers: { ...state.typingUsers, [workspaceId]: users }
  })),
  addTypingUser: (workspaceId, user) => {
    set((state) => {
      const current = state.typingUsers[workspaceId] || [];
      if (current.some(u => u.user_id === user.user_id)) return state;
      return { typingUsers: { ...state.typingUsers, [workspaceId]: [...current, user] } };
    });
    
    // Auto remove after 2000ms
    setTimeout(() => {
      get().removeTypingUser(workspaceId, user.user_id);
    }, 2000);
  },
  removeTypingUser: (workspaceId, userId) => set((state) => ({
    typingUsers: {
      ...state.typingUsers,
      [workspaceId]: (state.typingUsers[workspaceId] || []).filter(u => u.user_id !== userId)
    }
  })),

  setReactions: (messageId, reactions) => set((state) => ({
    reactions: { ...state.reactions, [messageId]: reactions }
  })),
  addReaction: (messageId, reaction) => set((state) => ({
    reactions: { ...state.reactions, [messageId]: [...(state.reactions[messageId] || []), reaction] }
  })),
  removeReaction: (messageId, reactionId) => set((state) => ({
    reactions: {
      ...state.reactions,
      [messageId]: (state.reactions[messageId] || []).filter(r => r.id !== reactionId)
    }
  })),
  removeReactionById: (reactionId) => set((state) => {
    const newReactions = { ...state.reactions };
    let changed = false;
    for (const [msgId, rxns] of Object.entries(newReactions)) {
      const filtered = rxns.filter(r => r.id !== reactionId);
      if (filtered.length !== rxns.length) {
        newReactions[msgId] = filtered;
        changed = true;
      }
    }
    return changed ? { reactions: newReactions } : state;
  }),

  setThreads: (workspaceId, threads) => set((state) => ({
    threads: { ...state.threads, [workspaceId]: threads }
  })),
  addThread: (workspaceId, thread) => set((state) => {
    const current = state.threads[workspaceId] || [];
    if (current.some(t => t.id === thread.id)) return state;
    return { threads: { ...state.threads, [workspaceId]: [...current, thread] } };
  }),
  appendThreads: (workspaceId, newThreads) => set((state) => {
    const current = state.threads[workspaceId] || [];
    const filteredNew = newThreads.filter(nt => !current.some(ct => ct.id === nt.id));
    return { threads: { ...state.threads, [workspaceId]: [...filteredNew, ...current] } };
  }),
  updateThread: (workspaceId, threadId, updates) => set((state) => ({
    threads: {
      ...state.threads,
      [workspaceId]: (state.threads[workspaceId] || []).map(t => t.id === threadId ? { ...t, ...updates } : t)
    }
  })),

  setThreadReplies: (threadId, replies) => set((state) => ({
    threadReplies: { ...state.threadReplies, [threadId]: replies }
  })),

  addThreadReply: (threadId, reply) => set((state) => {
    const currentReplies = state.threadReplies[threadId] || [];
    if (currentReplies.some(r => r.id === reply.id)) return state;

    return { 
      threadReplies: { ...state.threadReplies, [threadId]: [...currentReplies, reply] }
    };
  }),

  deleteThreadReply: (threadId, replyId) => set((state) => {
    const currentReplies = state.threadReplies[threadId] || [];
    if (!currentReplies.some(r => r.id === replyId)) return state;

    return { 
      threadReplies: { ...state.threadReplies, [threadId]: currentReplies.filter(r => r.id !== replyId) }
    };
  }),

  setSharedLinks: (workspaceId, links) => set((state) => ({
    sharedLinks: { ...state.sharedLinks, [workspaceId]: links }
  })),
  addSharedLink: (workspaceId, link) => set((state) => {
    const current = state.sharedLinks[workspaceId] || [];
    if (current.some(l => l.id === link.id)) return state;
    return { sharedLinks: { ...state.sharedLinks, [workspaceId]: [...current, link] } };
  }),

  setLegalDocs: (workspaceId, docs) => set((state) => ({
    legalDocs: { ...state.legalDocs, [workspaceId]: docs }
  })),
  addLegalDoc: (workspaceId, doc) => set((state) => {
    const current = state.legalDocs[workspaceId] || [];
    if (current.some(d => d.id === doc.id)) return state;
    return { legalDocs: { ...state.legalDocs, [workspaceId]: [...current, doc] } };
  }),

  setPolls: (workspaceId, polls) => set((state) => ({
    polls: { ...state.polls, [workspaceId]: polls }
  })),
  addPoll: (workspaceId, poll) => set((state) => {
    const current = state.polls[workspaceId] || [];
    if (current.some(p => p.id === poll.id)) return state;
    return { polls: { ...state.polls, [workspaceId]: [...current, poll] } };
  }),
  setPollOptions: (pollId, options) => set((state) => ({
    pollOptions: { ...state.pollOptions, [pollId]: options }
  })),
  setPollResponses: (pollId, responses) => set((state) => ({
    pollResponses: { ...state.pollResponses, [pollId]: responses }
  })),
  addPollResponse: (pollId, response) => set((state) => {
    const current = state.pollResponses[pollId] || [];
    const filtered = current.filter(r => r.user_id !== response.user_id);
    return { pollResponses: { ...state.pollResponses, [pollId]: [...filtered, response] } };
  }),
  setEvents: (workspaceId, events) => set((state) => ({
    events: { ...state.events, [workspaceId]: events }
  })),
  addEvent: (workspaceId, event) => set((state) => {
    const current = state.events[workspaceId] || [];
    if (current.some(e => e.id === event.id)) return state;
    return { events: { ...state.events, [workspaceId]: [...current, event] } };
  }),
  setEventResponses: (eventId, responses) => set((state) => ({
    eventResponses: { ...state.eventResponses, [eventId]: responses }
  })),
  updateEventResponse: (eventId, response) => set((state) => {
    const current = state.eventResponses[eventId] || [];
    const filtered = current.filter(r => r.user_id !== response.user_id);
    return { eventResponses: { ...state.eventResponses, [eventId]: [...filtered, response] } };
  }),
}));

