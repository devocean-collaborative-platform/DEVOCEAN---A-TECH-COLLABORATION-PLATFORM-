"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  User, Building2, Target, CreditCard, FolderKanban, Bell, Shield,
  X, AlertCircle, Menu, ExternalLink, Bookmark,
  MapPin, Globe, Linkedin, Twitter, Github, Lock, Trash2, Download, Search,
  Loader2, CheckCircle2, ChevronRight, Upload, Save
} from "lucide-react";
import { useUser, useClerk } from "@clerk/nextjs";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { UploadButton } from "@/utils/uploadthing";
import Image from "next/image";
import { useUserStore } from "@/store/useUserStore";
import SettingsFollowing from "./SettingsFollowing";
import ClientSavedDevelopers from "./ClientSavedDevelopers";

type SettingsSection = 
  | "identity" 
  | "company" 
  | "hiring" 
  | "payment" 
  | "projects" 
  | "notifications" 
  | "security"
  | "following"
  | "saved";

interface ClientSettingsClientProps {
  initialProfile: any;
  initialSettings: any;
}

export default function ClientSettingsClient({ initialProfile, initialSettings }: ClientSettingsClientProps) {
  const { user: clerkUser } = useUser();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<SettingsSection>("identity");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [bioCharCount, setBioCharCount] = useState(initialProfile?.tagline?.length || 0);
  const [imgError, setImgError] = useState(false);

  // Delete Account States
  const { signOut } = useClerk();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  // Form State initialized from Server Data
  const [formData, setFormData] = useState({
    full_name: initialProfile?.full_name || clerkUser?.fullName || "",
    display_name: initialProfile?.display_name || "",
    position_in_company: initialProfile?.position_in_company || "",
    about: initialProfile?.about || "",
    location: initialProfile?.location || "",
    timezone: initialProfile?.timezone || "",
    linkedin_url: initialProfile?.linkedin_url || "",
    twitter_url: initialProfile?.twitter_url || "",
    github_url: initialProfile?.github_url || "",
    company_name: initialProfile?.company_name || "",
    company_website: initialProfile?.company_website || "",
    industry: initialProfile?.industry || "",
    company_size: initialProfile?.company_size || "",
    company_description: initialProfile?.company_description || "",
    tagline: initialProfile?.tagline || "",
    is_hiring: initialProfile?.is_hiring || false,
    profile_visibility: initialProfile?.profile_visibility || "public",
    project_types: initialProfile?.project_types || [],
    tech_domains: initialProfile?.tech_domains || [],
    budget_min: initialProfile?.budget_min || 0,
    budget_max: initialProfile?.budget_max || 0,
    auto_archive_days: initialProfile?.auto_archive_days || 30,
    email_notif: initialSettings?.email_notif ?? true,
    collab_notif: initialSettings?.collab_notif ?? true,
    message_notif: initialSettings?.message_notif ?? true,
    show_status: initialSettings?.show_status ?? true,
    show_email: initialSettings?.show_email ?? false,
    avatar_url: initialProfile?.avatar_url || clerkUser?.imageUrl || "",
    portfolio_url: initialProfile?.portfolio_url || initialProfile?.users?.portfolio_url || "",
    billing_email: initialProfile?.billing_email || clerkUser?.primaryEmailAddress?.emailAddress || "",
    billing_currency: initialProfile?.billing_currency || "USD",
  });

  const justSavedRef = React.useRef(false);

  // Update Mutation
  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<typeof formData>) => {
      const res = await fetch("/api/users/client-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Failed to update profile");
      return data;
    },
    onSuccess: (data) => {
      toast.success("Profile updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["client-profile"] });
      router.refresh(); // Force server components to re-fetch data
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleManualUpdate = () => {
    const updates = { ...formData };
    if (updates.company_size === "") (updates as any).company_size = null;
    if (updates.industry === "") (updates as any).industry = null;
    updateMutation.mutate(updates);
  };

  // Auto-save logic removed as requested

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") return;
    setIsDeleting(true);
    try {
      const { deleteAccountAction } = await import("@/app/actions/delete-account");
      const result = await deleteAccountAction();
      if (result.success) {
        toast.success("Account deleted successfully.");
        await signOut(); // Force client logout
        window.location.href = "/";
      } else {
        throw new Error(result.error || "Failed to delete account");
      }
    } catch (e: any) {
      toast.error("Failed to delete account: " + e.message);
      setIsDeleting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setFormData(prev => ({ ...prev, [name]: val }));
    if (name === "about") setBioCharCount(value.length);
    
    // Auto-save for toggles so they reflect immediately on profile
    if (type === "checkbox") {
      const updates = { ...formData, [name]: val };
      if (updates.company_size === "") (updates as any).company_size = null;
      if (updates.industry === "") (updates as any).industry = null;
      updateMutation.mutate(updates);
    }
  };

  const navItems = [
    { id: "identity", label: "Identity", icon: User },
    { id: "company", label: "Company Details", icon: Building2 },
    { id: "hiring", label: "Hiring Preferences", icon: Target },
    { id: "payment", label: "Payment & Billing", icon: CreditCard },
    { id: "projects", label: "Projects & Hiring", icon: FolderKanban },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security", icon: Shield },
    { id: "saved", label: "Saved Developers", icon: Bookmark },
    { id: "following", label: "Following", icon: Search },
  ] as const;

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      {/* Sidebar Navigation */}
      <aside className="w-full lg:w-64 shrink-0">
        <nav className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-4 lg:pb-0 scrollbar-hide">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${
                activeSection === item.id 
                  ? "bg-white/10 text-white shadow-lg border border-white/10" 
                  : "text-muted-foreground hover:bg-white/5 hover:text-white"
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Content Area */}
      <main className="flex-1 min-w-0">
        <div className="bg-[#0A0A0A] border border-white/5 rounded-2xl p-6 md:p-8 shadow-2xl relative overflow-hidden group/card">
          {/* Banner Area */}
          <div className="relative h-32 md:h-48 w-full rounded-xl overflow-hidden mb-8 border border-white/10 group/banner">
            <Image 
              src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200" 
              alt="Client Banner" 
              fill 
              className="object-cover opacity-60 group-hover/banner:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] to-transparent" />
            <div className="absolute bottom-4 left-6">
              <h1 className="text-2xl font-black text-white tracking-tighter uppercase italic">
                Client <span className="text-brand-purple">Portal</span>
              </h1>
            </div>
          </div>

          <div className="absolute top-0 right-0 p-4 opacity-20 pointer-events-none">
            {activeSection === 'identity' && <User className="w-24 h-24 text-white" />}
            {activeSection === 'company' && <Building2 className="w-24 h-24 text-white" />}
          </div>

          {activeSection === "identity" && (
            <div className="space-y-10 animate-in fade-in slide-in-from-bottom-2 duration-500">
              <div>
                <h2 className="text-xl font-bold text-white">Personal Identity</h2>
                <p className="text-sm text-muted-foreground mt-1">Manage how you appear to tech talent and partners.</p>
              </div>

              {/* Profile Photo & Basic Info */}
              <div className="flex flex-col md:flex-row gap-8 items-start">
                <div className="flex flex-col items-center gap-4 group">
                  <div className="w-24 h-24 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden relative shadow-2xl">
                    {(formData.avatar_url && !imgError) ? (
                      <Image 
                        src={formData.avatar_url} 
                        alt="Avatar" 
                        fill 
                        className="object-cover"
                        onError={() => setImgError(true)}
                      />
                    ) : (
                      <User className="w-10 h-10 text-white/20" />
                    )}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                       <Upload className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <UploadButton
                    endpoint="avatarUploader"
                    onClientUploadComplete={(res: any) => {
                      if (res?.[0]) {
                        setFormData(p => ({ ...p, avatar_url: res[0].url }));
                        setImgError(false);
                      }
                    }}
                    appearance={{
                      button: "bg-white/5 hover:bg-white/10 text-white text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-lg border border-white/10 transition-all",
                      allowedContent: "hidden"
                    }}
                    content={{ button: () => "Update" }}
                  />
                </div>

                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                      Full Name <Lock className="w-2 h-2" />
                    </label>
                    <input 
                      name="full_name"
                      value={formData.full_name}
                      onChange={handleInputChange}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Display Name</label>
                    <input 
                      name="display_name"
                      value={formData.display_name}
                      onChange={handleInputChange}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Professional Headline</label>
                    <input 
                      name="position_in_company"
                      value={formData.position_in_company}
                      onChange={handleInputChange}
                      placeholder="e.g. Founder & CEO at TechNova"
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Bio / About Section */}
              <div className="space-y-3">
                <div className="flex justify-between items-end">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">About Me / Personal Bio</label>
                  <span className={`text-[10px] font-mono ${bioCharCount > 800 ? 'text-red-500' : 'text-muted-foreground'}`}>
                    {bioCharCount}/1000
                  </span>
                </div>
                <textarea 
                  name="about"
                  value={formData.about}
                  onChange={handleInputChange}
                  rows={5}
                  placeholder="Share your professional journey, vision, and how you like to collaborate..."
                  className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all resize-none text-sm leading-relaxed"
                />
              </div>

              {/* Social Links Section */}
              <div className="pt-4 border-t border-white/5">
                <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6">Social Presence</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2">
                      <Linkedin className="w-3 h-3 text-[#0077b5]" /> LinkedIn
                    </label>
                    <input 
                      name="linkedin_url"
                      value={formData.linkedin_url}
                      onChange={handleInputChange}
                      placeholder="linkedin.com/in/..."
                      className="w-full bg-white/[0.02] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-brand-purple/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2">
                      <Github className="w-3 h-3 text-white" /> GitHub
                    </label>
                    <input 
                      name="github_url"
                      value={formData.github_url}
                      onChange={handleInputChange}
                      placeholder="github.com/..."
                      className="w-full bg-white/[0.02] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-brand-purple/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2">
                      <Twitter className="w-3 h-3 text-[#1DA1F2]" /> Twitter / X
                    </label>
                    <input 
                      name="twitter_url"
                      value={formData.twitter_url}
                      onChange={handleInputChange}
                      placeholder="twitter.com/..."
                      className="w-full bg-white/[0.02] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-brand-purple/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2">
                      <Globe className="w-3 h-3 text-[#00e5ff]" /> Portfolio / Website
                    </label>
                    <input 
                      name="portfolio_url"
                      value={formData.portfolio_url}
                      onChange={handleInputChange}
                      placeholder="https://..."
                      className="w-full bg-white/[0.02] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:ring-1 focus:ring-brand-purple/30"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === "company" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
               <div>
                  <h2 className="text-xl font-bold text-white">Company Profile</h2>
                  <p className="text-sm text-muted-foreground mt-1">Provide details about your organization.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Company Name</label>
                    <input 
                      name="company_name"
                      value={formData.company_name}
                      onChange={handleInputChange}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Website URL</label>
                    <input 
                      name="company_website"
                      value={formData.company_website}
                      onChange={handleInputChange}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Industry</label>
                    <select 
                      name="industry"
                      value={formData.industry}
                      onChange={handleInputChange}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all appearance-none"
                    >
                      <option value="">Select...</option>
                      <option value="fintech">FinTech</option>
                      <option value="saas">SaaS</option>
                      <option value="web3">Web3</option>
                      <option value="healthtech">HealthTech</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Company Size</label>
                    <select 
                      name="company_size"
                      value={formData.company_size}
                      onChange={handleInputChange}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all appearance-none"
                    >
                      <option value="">Select...</option>
                      <option value="1-10">1-10</option>
                      <option value="11-50">11-50</option>
                      <option value="51-200">51-200</option>
                      <option value="200+">200+</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Company Bio / Description</label>
                  <textarea 
                    name="company_description"
                    value={formData.company_description}
                    onChange={handleInputChange}
                    rows={4}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all resize-none"
                    placeholder="Tell us about your organization..."
                  />
                </div>
            </div>
          )}

          {activeSection === "hiring" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
               <div>
                  <h2 className="text-xl font-bold text-white">Hiring Preferences</h2>
                  <p className="text-sm text-muted-foreground mt-1">Configure how you find and work with developers.</p>
                </div>

                <div className="space-y-6">
                  <div className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/10 rounded-2xl">
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-white uppercase tracking-tight">Active Hiring Status</div>
                      <div className="text-xs text-muted-foreground">Show "Hiring" badge on your company profile</div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        name="is_hiring"
                        checked={formData.is_hiring}
                        onChange={handleInputChange}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-purple"></div>
                    </label>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Typical Budget Range (USD)</label>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 text-xs">$</span>
                        <input 
                          type="number"
                          name="budget_min"
                          value={formData.budget_min}
                          onChange={handleInputChange}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all text-sm"
                          placeholder="Min"
                        />
                      </div>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 text-xs">$</span>
                        <input 
                          type="number"
                          name="budget_max"
                          value={formData.budget_max}
                          onChange={handleInputChange}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all text-sm"
                          placeholder="Max"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Auto-Archive Requests (Days)</label>
                    <input 
                      type="range"
                      name="auto_archive_days"
                      min="1"
                      max="90"
                      value={formData.auto_archive_days}
                      onChange={handleInputChange}
                      className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-brand-purple"
                    />
                    <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                      <span>1 DAY</span>
                      <span className="text-brand-purple font-bold">{formData.auto_archive_days} DAYS</span>
                      <span>90 DAYS</span>
                    </div>
                  </div>
                </div>
            </div>
          )}

          {activeSection === "projects" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
               <div>
                  <h2 className="text-xl font-bold text-white">Project Archetypes</h2>
                  <p className="text-sm text-muted-foreground mt-1">Specify the types of projects your organization typically handles.</p>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Core Tech Domains</label>
                    <div className="flex flex-wrap gap-2">
                      {['Web App', 'Mobile App', 'AI/ML', 'Blockchain', 'DevOps', 'Cybersecurity'].map(domain => (
                        <button
                          key={domain}
                          type="button"
                          onClick={() => {
                            const current = [...formData.tech_domains];
                            const next = current.includes(domain) ? current.filter(d => d !== domain) : [...current, domain];
                            setFormData(prev => ({ ...prev, tech_domains: next }));
                          }}
                          className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                            formData.tech_domains.includes(domain)
                              ? "bg-brand-purple/20 border-brand-purple text-brand-purple shadow-[0_0_15px_rgba(163,82,255,0.2)]"
                              : "bg-white/[0.03] border-white/10 text-muted-foreground hover:border-white/20"
                          }`}
                        >
                          {domain}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Project Types</label>
                    <div className="flex flex-wrap gap-2">
                      {['MVP', 'Scaling', 'Maintenance', 'Architecture', 'Audit'].map(type => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            const current = [...formData.project_types];
                            const next = current.includes(type) ? current.filter(t => t !== type) : [...current, type];
                            setFormData(prev => ({ ...prev, project_types: next }));
                          }}
                          className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                            formData.project_types.includes(type)
                              ? "bg-brand-purple/20 border-brand-purple text-brand-purple shadow-[0_0_15px_rgba(163,82,255,0.2)]"
                              : "bg-white/[0.03] border-white/10 text-muted-foreground hover:border-white/20"
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
            </div>
          )}

          {activeSection === "notifications" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
              <div>
                <h2 className="text-xl font-bold text-white">Notifications</h2>
                <p className="text-sm text-muted-foreground mt-1">Configure how and when you want to be notified.</p>
              </div>

              <div className="space-y-4">
                {[
                  { id: 'show_email', label: 'Public Email', desc: 'Make your billing email visible on your profile' },
                ].map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/10 rounded-2xl">
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-white uppercase tracking-tight">{item.label}</div>
                      <div className="text-[10px] text-muted-foreground">{item.desc}</div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        name={item.id}
                        checked={(formData as any)[item.id]}
                        onChange={handleInputChange}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-purple"></div>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(activeSection === "security" || activeSection === "payment") && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
              <div>
                <h2 className="text-xl font-bold text-white">Billing & Security</h2>
                <p className="text-sm text-muted-foreground mt-1">Manage your financial preferences and account security.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Billing Email</label>
                  <input 
                    name="billing_email"
                    value={formData.billing_email}
                    onChange={handleInputChange}
                    placeholder="billing@company.com"
                    className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Preferred Currency</label>
                  <select 
                    name="billing_currency"
                    value={formData.billing_currency}
                    onChange={handleInputChange}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-1 focus:ring-brand-purple/50 transition-all appearance-none"
                  >
                    <option className="bg-[#0A0A0A] text-white" value="USD">USD ($)</option>
                    <option className="bg-[#0A0A0A] text-white" value="INR">INR (₹)</option>
                    <option className="bg-[#0A0A0A] text-white" value="EUR">EUR (€)</option>
                    <option className="bg-[#0A0A0A] text-white" value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>

              {activeSection === "security" && (
                <div className="space-y-6 pt-6 border-t border-white/5">
                  <div className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/10 rounded-2xl">
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-white uppercase tracking-tight">Private Profile</div>
                      <div className="text-[10px] text-muted-foreground">Hide your client profile from public view</div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        name="profile_visibility"
                        checked={formData.profile_visibility === "private"}
                        onChange={(e) => {
                          setFormData(prev => ({ 
                            ...prev, 
                            profile_visibility: e.target.checked ? "private" : "public" 
                          }));
                        }}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-purple"></div>
                    </label>
                  </div>
                </div>
              )}

              <div className="pt-6 border-t border-white/5">
                <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/10 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-red-500 uppercase tracking-tight">Danger Zone</h4>
                    <p className="text-[10px] text-muted-foreground mt-1">Permanently delete your client profile and all associated data.</p>
                  </div>
                  <button 
                    onClick={() => setShowDeleteModal(true)}
                    className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest rounded-lg border border-red-500/20 transition-all"
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeSection === "saved" && (
            <ClientSavedDevelopers clientId={initialProfile?.id || ""} />
          )}

          {activeSection === "following" && (
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
              <SettingsFollowing 
                clerkId={clerkUser?.id || ""} 
                supabaseId={initialProfile?.id || ""} 
              />
            </div>
          )}

          {/* Manual Update Button (All editable form sections) */}
          {['identity', 'company', 'hiring', 'payment', 'projects', 'notifications', 'security'].includes(activeSection) && (
            <div className="mt-12 pt-8 border-t border-white/5 flex items-center justify-end">
              <button
                onClick={handleManualUpdate}
                disabled={updateMutation.isPending}
                className={`
                  flex items-center gap-2 px-8 py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-2xl
                  ${updateMutation.isPending 
                    ? "bg-white/5 text-white/20 cursor-not-allowed" 
                    : "bg-brand-purple text-white hover:bg-brand-purple/80 hover:scale-[1.02] active:scale-[0.98] shadow-brand-purple/20"}
                `}
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    UPDATING...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Update Profile
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Delete Confirmation Modal */}
        {showDeleteModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="w-full max-w-md bg-[#0A0A0A] border border-red-500/30 rounded-2xl shadow-2xl p-6 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-rose-500" />
              
              <div className="flex items-center gap-3 mb-4 text-red-500">
                <AlertCircle className="w-6 h-6" />
                <h3 className="text-xl font-bold">Delete Account?</h3>
              </div>
              
              <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
                This will strictly delete your personal data, profile, options, and projects. 
                Your account on Clerk will be permanently removed.
                <br /><br />
                <strong>Note:</strong> Your contributions, chats, and work in Team Workspaces will be preserved as <span className="text-foreground">"Former Member"</span> so your team doesn't lose data.
              </p>

              <div className="mb-6">
                <label className="text-sm text-white font-medium mb-2 block">
                  Type <span className="font-bold text-red-500 select-none">DELETE</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-red-500 transition-colors"
                  disabled={isDeleting}
                />
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => {
                    setShowDeleteModal(false)
                    setDeleteConfirmText("")
                  }}
                  disabled={isDeleting}
                  className="px-5 py-2 rounded-xl text-sm font-medium text-white hover:bg-white/5 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirmText !== 'DELETE' || isDeleting}
                  className="px-5 py-2 rounded-xl bg-red-500 text-white text-sm font-bold hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Yes, Delete My Account'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
