"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, LogOut, AlertTriangle, ChevronDown, CheckCircle, XCircle, Shield } from "lucide-react";
import { toast } from "react-hot-toast";

// ── Types ────────────────────────────────────────────────────────

interface WorkspaceMember {
  id:             string;  // workspace_members.id
  user_id:        string;
  full_name:      string;
  avatar_url:     string | null;
  role:           "owner" | "team_admin" | "lead" | "member";
}

interface LeaveRequest {
  id:           string;
  request_type: "admin_leave" | "member_leave";
  member_role:  "team_admin" | "member";
  message:      string | null;
  created_at:   string;
  requester: {
    id:             string;
    full_name:      string;
    avatar_url:     string | null;
    primary_domain: string | null;
  };
}

interface LeaveRequestModalProps {
  isOpen:          boolean;
  onClose:         () => void;
  workspaceId:     string;
  workspaceName:   string;

  // The current user's membership details — determines which view to show
  myRole:          "owner" | "team_admin" | "lead" | "member";

  // For the owner/admin RESPOND view — pending requests to display
  pendingRequests?: LeaveRequest[];

  // All active members (used in replacement admin dropdown)
  activeMembers:   WorkspaceMember[];

  // Callbacks
  onRequestSubmitted?:  () => void;
  onRequestResponded?:  () => void;
}

// ── Avatar Helper ────────────────────────────────────────────────

function Avatar({
  url,
  name,
  size = 40,
}: {
  url: string | null;
  name: string;
  size?: number;
}) {
  return url ? (
    <img
      src={url}
      alt={name}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="rounded-full object-cover border border-white/10 shrink-0"
    />
  ) : (
    <div
      style={{ width: size, height: size }}
      className="rounded-full bg-white/10 border border-white/10 flex items-center justify-center shrink-0 text-white font-bold text-sm"
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

// ── SUBMIT VIEW — for member / admin requesting to leave ─────────

function SubmitLeaveView({
  workspaceName,
  workspaceId,
  myRole,
  onClose,
  onSuccess,
}: {
  workspaceName: string;
  workspaceId:   string;
  myRole:        "team_admin" | "lead" | "member";
  onClose:       () => void;
  onSuccess:     () => void;
}) {
  const [message,   setMessage]   = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isAdmin = myRole === "team_admin";

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/leave-request`,
        {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ message: message.trim() || undefined }),
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to submit leave request.");

      toast.success("Leave request submitted. Awaiting approval.");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Admin Warning */}
      {isAdmin && (
        <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-lexend font-semibold text-sm text-amber-300">
              Admin Role Requires Replacement
            </p>
            <p className="font-mona text-xs text-amber-400/80 mt-1 leading-relaxed">
              As a Team Admin, the workspace owner must assign a replacement admin before your leave request can be approved. Your request will be held until then.
            </p>
          </div>
        </div>
      )}

      {/* Info */}
      <div className="flex items-start gap-3 p-4 bg-white/[0.04] border border-white/10 rounded-xl">
        <Shield className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
        <p className="font-mona text-xs text-gray-400 leading-relaxed">
          Submitting this request does <strong className="text-white">not</strong> remove you from the workspace immediately.
          {isAdmin
            ? " The owner will review and assign a replacement admin before approving."
            : " The owner or a team admin will review and approve your request."}
        </p>
      </div>

      {/* Optional message */}
      <div>
        <label className="block font-mona text-xs text-gray-400 mb-2">
          Reason for leaving <span className="text-gray-600">(optional, max 300 chars)</span>
        </label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 300))}
          rows={3}
          placeholder="e.g. I've completed my part of the project and need to move on..."
          className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 font-mona resize-none focus:outline-none focus:border-amber-500/40 transition-colors"
        />
        <p className={`text-right text-[10px] font-mono mt-1 ${message.length >= 290 ? "text-red-400" : "text-gray-600"}`}>
          {message.length}/300
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-end">
        <button
          onClick={onClose}
          className="px-5 py-2.5 rounded-xl border border-white/10 text-sm font-mona text-gray-400 hover:bg-white/5 hover:text-white transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={isLoading}
          className="px-5 py-2.5 rounded-xl bg-amber-500/90 hover:bg-amber-500 text-black text-sm font-lexend font-semibold flex items-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <span className="animate-spin w-4 h-4 border-2 border-black/40 border-t-black rounded-full" />
          ) : (
            <LogOut className="w-4 h-4" />
          )}
          Submit Leave Request
        </button>
      </div>
    </div>
  );
}

// ── RESPOND VIEW — for owner/team_admin managing requests ────────

function RespondLeaveView({
  workspaceId,
  pendingRequests,
  activeMembers,
  myRole,
  onClose,
  onSuccess,
}: {
  workspaceId:     string;
  pendingRequests: LeaveRequest[];
  activeMembers:   WorkspaceMember[];
  myRole:          "owner" | "team_admin";
  onClose:         () => void;
  onSuccess:       () => void;
}) {
  const [selectedRequestId,    setSelectedRequestId]    = useState<string | null>(
    pendingRequests[0]?.id ?? null
  );
  const [replacementAdminId,   setReplacementAdminId]   = useState<string>("");
  const [responseNote,         setResponseNote]         = useState("");
  const [isLoading,            setIsLoading]            = useState(false);
  const [actionType,           setActionType]           = useState<"approve" | "deny" | null>(null);

  const selectedReq = pendingRequests.find((r) => r.id === selectedRequestId);

  // Eligible replacements: active members who are NOT the requester and NOT already team_admin/owner
  const eligibleReplacements = activeMembers.filter(
    (m) =>
      m.user_id !== selectedReq?.requester.id &&
      m.role !== "owner"
  );

  const handleRespond = async (action: "approve" | "deny") => {
    if (!selectedReq) return;

    if (action === "approve" && selectedReq.request_type === "admin_leave" && !replacementAdminId) {
      toast.error("Please select a replacement team admin before approving.");
      return;
    }

    setIsLoading(true);
    setActionType(action);

    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/leave-request`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          request_id:           selectedReq.id,
          action,
          response_note:        responseNote.trim() || undefined,
          replacement_admin_id: action === "approve" && selectedReq.request_type === "admin_leave"
            ? replacementAdminId
            : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to respond to leave request.");

      toast.success(
        action === "approve"
          ? "Leave request approved."
          : "Leave request denied."
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong.");
    } finally {
      setIsLoading(false);
      setActionType(null);
    }
  };

  if (pendingRequests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3">
        <CheckCircle className="w-10 h-10 text-green-500/40" />
        <p className="font-lexend text-sm text-gray-400">No pending leave requests.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 p-6">
      {/* Request Selector (if multiple) */}
      {pendingRequests.length > 1 && (
        <div>
          <label className="block font-mono text-[11px] text-gray-500 uppercase mb-2">
            Pending Requests ({pendingRequests.length})
          </label>
          <div className="flex flex-col gap-2">
            {pendingRequests.map((req) => (
              <button
                key={req.id}
                onClick={() => {
                  setSelectedRequestId(req.id);
                  setReplacementAdminId("");
                  setResponseNote("");
                }}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                  selectedRequestId === req.id
                    ? "border-cyan-500/40 bg-cyan-500/10"
                    : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                }`}
              >
                <Avatar url={req.requester.avatar_url} name={req.requester.full_name} size={32} />
                <div>
                  <p className="font-lexend text-sm text-white">{req.requester.full_name}</p>
                  <p className="font-mona text-[11px] text-gray-500">
                    {req.request_type === "admin_leave" ? "Admin Leave" : "Member Leave"} ·{" "}
                    {new Date(req.created_at).toLocaleDateString()}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected Request Detail */}
      {selectedReq && (
        <>
          <div className="p-4 bg-white/[0.04] border border-white/10 rounded-xl flex items-start gap-3">
            <Avatar url={selectedReq.requester.avatar_url} name={selectedReq.requester.full_name} size={44} />
            <div className="flex-1 min-w-0">
              <p className="font-lexend font-semibold text-white">{selectedReq.requester.full_name}</p>
              <p className="font-mona text-xs text-gray-500">
                {selectedReq.requester.primary_domain ?? "Developer"} ·{" "}
                <span className={`font-semibold ${selectedReq.request_type === "admin_leave" ? "text-amber-400" : "text-cyan-400"}`}>
                  {selectedReq.request_type === "admin_leave" ? "Team Admin Leave" : "Member Leave"}
                </span>
              </p>
              {selectedReq.message && (
                <p className="font-mona text-xs text-gray-400 mt-2 leading-relaxed italic">
                  "{selectedReq.message}"
                </p>
              )}
            </div>
          </div>

          {/* Admin-leave replacement dropdown — only shown to owner */}
          {selectedReq.request_type === "admin_leave" && myRole === "owner" && (
            <div>
              <label className="block font-mona text-xs text-gray-400 mb-2">
                <span className="text-amber-400">*</span> Assign Replacement Team Admin{" "}
                <span className="text-gray-600">(required to approve)</span>
              </label>
              <div className="relative">
                <select
                  value={replacementAdminId}
                  onChange={(e) => setReplacementAdminId(e.target.value)}
                  className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl px-4 py-3 text-sm text-white font-mona appearance-none focus:outline-none focus:border-amber-500/40 transition-colors pr-10"
                >
                  <option value="" disabled>Select a replacement admin...</option>
                  {eligibleReplacements.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.full_name} ({m.role})
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
              </div>
              <p className="font-mona text-[10px] text-gray-600 mt-1">
                This member will be promoted to Team Admin when you approve the request.
              </p>
            </div>
          )}

          {/* Response Note */}
          <div>
            <label className="block font-mona text-xs text-gray-400 mb-2">
              Response note <span className="text-gray-600">(optional)</span>
            </label>
            <textarea
              value={responseNote}
              onChange={(e) => setResponseNote(e.target.value.slice(0, 300))}
              rows={2}
              placeholder="e.g. Approved. Thank you for your contributions!"
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 font-mona resize-none focus:outline-none focus:border-white/20 transition-colors"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 justify-end pt-1">
            <button
              onClick={() => handleRespond("deny")}
              disabled={isLoading}
              className="px-5 py-2.5 rounded-xl border border-white/10 text-sm font-lexend font-medium text-gray-300 hover:bg-white/5 flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {isLoading && actionType === "deny" ? (
                <span className="w-4 h-4 border-2 border-gray-500/40 border-t-gray-300 rounded-full animate-spin" />
              ) : (
                <XCircle className="w-4 h-4 text-red-400" />
              )}
              Deny
            </button>
            <button
              onClick={() => handleRespond("approve")}
              disabled={isLoading || (selectedReq.request_type === "admin_leave" && !replacementAdminId)}
              className="px-5 py-2.5 rounded-xl bg-[#7B2FFF] hover:bg-[#8B3FFF] text-white text-sm font-lexend font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading && actionType === "approve" ? (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4" />
              )}
              Approve Leave
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ── Main Modal ───────────────────────────────────────────────────

export default function LeaveRequestModal({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  myRole,
  pendingRequests = [],
  activeMembers,
  onRequestSubmitted,
  onRequestResponded,
}: LeaveRequestModalProps) {
  // Determine which view to show
  const isOwnerOrAdmin = myRole === "owner" || myRole === "team_admin";

  // Owner only sees the respond view. Members/Admins see the submit view.
  // If owner wants to see pending requests, show the respond view.
  const showRespondView = myRole === "owner";
  const showSubmitView  = !showRespondView;

  const title = showRespondView
    ? `Leave Requests — ${workspaceName}`
    : `Request to Leave ${workspaceName}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 22, stiffness: 200 } as any}
            className="fixed z-50 inset-x-4 bottom-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[560px] bg-gradient-to-b from-[#161616] via-[#0E0E0E] to-[#111111] border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <div className="flex items-center gap-2">
                <LogOut className={`w-4 h-4 ${showRespondView ? "text-cyan-400" : "text-amber-400"}`} />
                <h2 className="font-lexend font-bold text-[15px] text-white">{title}</h2>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            {showRespondView ? (
              <RespondLeaveView
                workspaceId={workspaceId}
                pendingRequests={pendingRequests}
                activeMembers={activeMembers}
                myRole="owner"
                onClose={onClose}
                onSuccess={onRequestResponded ?? (() => {})}
              />
            ) : showSubmitView ? (
              <SubmitLeaveView
                workspaceName={workspaceName}
                workspaceId={workspaceId}
                myRole={myRole as "team_admin" | "lead" | "member"}
                onClose={onClose}
                onSuccess={onRequestSubmitted ?? (() => {})}
              />
            ) : null}

            {/* team_admin can ALSO see pending requests if any (dual view) */}
            {myRole === "team_admin" && pendingRequests.length > 0 && (
              <div className="border-t border-white/5">
                <div className="px-6 py-3 bg-black/30">
                  <p className="font-mono text-[11px] text-purple-400 uppercase tracking-wider">
                    Pending Member Requests ({pendingRequests.length})
                  </p>
                </div>
                <RespondLeaveView
                  workspaceId={workspaceId}
                  pendingRequests={pendingRequests}
                  activeMembers={activeMembers}
                  myRole="team_admin"
                  onClose={onClose}
                  onSuccess={onRequestResponded ?? (() => {})}
                />
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
