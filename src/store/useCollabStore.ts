import { create } from 'zustand';
import type { CollaborationRequest, User, Project } from '@/types';

interface CollabState {
  sentRequests: CollaborationRequest[];
  pendingReceived: CollaborationRequest[];
  isModalOpen: boolean;
  modalReceiver: User | null;
  modalPrefilledProject: Project | null;

  setSentRequests: (requests: CollaborationRequest[]) => void;
  addSentRequest: (request: CollaborationRequest) => void;
  updateRequestStatus: (requestId: string, status: CollaborationRequest['status']) => void;
  
  setPendingReceived: (requests: CollaborationRequest[]) => void;
  removePendingReceived: (requestId: string) => void;
  
  openModal: (receiver: User | null, prefilledProject?: Project | null) => void;
  closeModal: () => void;
}

export const useCollabStore = create<CollabState>((set) => ({
  sentRequests: [],
  pendingReceived: [],
  isModalOpen: false,
  modalReceiver: null,
  modalPrefilledProject: null,

  setSentRequests: (sentRequests) => set({ sentRequests }),
  
  addSentRequest: (request) => set((state) => ({
    sentRequests: [request, ...state.sentRequests]
  })),
  
  updateRequestStatus: (requestId, status) => set((state) => ({
    sentRequests: state.sentRequests.map(req => 
      req.id === requestId ? { ...req, status } : req
    ),
    pendingReceived: state.pendingReceived.map(req => 
      req.id === requestId ? { ...req, status } : req
    )
  })),

  setPendingReceived: (pendingReceived) => set({ pendingReceived }),
  
  removePendingReceived: (requestId) => set((state) => ({
    pendingReceived: state.pendingReceived.filter(req => req.id !== requestId)
  })),

  openModal: (receiver, prefilledProject = null) => set({
    isModalOpen: true,
    modalReceiver: receiver,
    modalPrefilledProject: prefilledProject
  }),
  
  closeModal: () => set({
    isModalOpen: false,
    modalReceiver: null,
    modalPrefilledProject: null
  })
}));

