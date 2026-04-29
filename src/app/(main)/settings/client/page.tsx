"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  User, Building2, Target, CreditCard, FolderKanban, Bell, Shield,
  Upload, CheckCircle2, ChevronRight, X, AlertCircle, Menu, ExternalLink,
  MapPin, Globe, Linkedin, Twitter, Github, Lock, Trash2, Download, Search,
  Loader2
} from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { UploadButton } from "@/utils/uploadthing";
import Image from "next/image";

import { useUserStore } from "@/store/useUserStore";

// Types
type SettingsSection = 
  | "identity" 
  | "company" 
  | "hiring" 
  | "payment" 
  | "projects" 
  | "notifications" 
  | "security";

export default function ClientSettingsPage() {
  const { user: clerkUser } = useUser();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<SettingsSection>("identity");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [bioCharCount, setBioCharCount] = useState(0);

  // Form State
  const [formData, setFormData] = useState({
    full_name: "",
    display_name: "",
    position_in_company: "",
    about: "",
    location: "",
    timezone: "",
    linkedin_url: "",
    twitter_url: "",
    github_url: "",
    company_name: "",
    company_website: "",
    industry: "",
    company_size: "",
    company_description: "",
    tagline: "",
    is_hiring: false,
    visibility: "public",
    project_types: [] as string[],
    tech_domains: [] as string[],
    budget_min: 0,
    budget_max: 0,
    auto_archive_days: 30,
    email_notif: true,
    collab_notif: true,
    message_notif: true,
    show_status: true,
    show_email: false,
    avatar_url: "",
    billing_email: "",
    billing_currency: "USD",
  });

  // Fetch Hiring Posts for the "Projects" section
  const { data: hiringPosts } = useQuery({
    queryKey: ["client-hiring-posts"],
    queryFn: async () => {
      const res = await fetch("/api/users/client-hiring-posts"); // I'll need to create this or use existing
      const data = await res.json();
      return data.data || [];
    },
    enabled: !!clerkUser,
  });

  // Fetch Profile and Settings
  const { data: profileResponse, isLoading } = useQuery({
    queryKey: ["client-profile"],
    queryFn: async () => {
      const res = await fetch("/api/users/client-profile");
      const data = await res.json();
      return data; // Returns { data: profile, settings: settings }
    },
    enabled: !!clerkUser,
  });

  const profile = profileResponse?.data;
  const settings = profileResponse?.settings;

  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize form when data arrives
  useEffect(() => {
    if (profile && !isInitialized) {
      setFormData({
        full_name: clerkUser?.fullName || "",
        display_name: profile.display_name || "",
        position_in_company: profile.position_in_company || "",
        about: profile.about || "",
        location: profile.location || "",
        timezone: profile.timezone || "",
        linkedin_url: profile.linkedin_url || "",
        twitter_url: profile.twitter_url || "",
        github_url: profile.github_url || "",
        company_name: profile.company_name || "",
        company_website: profile.company_website || "",
        industry: profile.industry || "",
        company_size: profile.company_size || "",
        company_description: profile.company_description || profile.about || "",
        tagline: profile.tagline || "",
        is_hiring: profile.is_hiring || false,
        visibility: profile.profile_visibility || "public",
        project_types: profile.project_types || [],
        tech_domains: profile.tech_domains || [],
        budget_min: profile.budget_min || 0,
        budget_max: profile.budget_max || 0,
        auto_archive_days: profile.auto_archive_days || 30,
        email_notif: settings?.email_notif ?? true,
        collab_notif: settings?.collab_notif ?? true,
        message_notif: settings?.message_notif ?? true,
        show_status: settings?.show_status ?? true,
        show_email: settings?.show_email ?? false,
        avatar_url: profile.avatar_url || clerkUser?.imageUrl || "",
        billing_email: profile.billing_email || clerkUser?.emailAddresses[0]?.emailAddress || "",
        billing_currency: profile.billing_currency || "USD",
      });
      setBioCharCount((profile.tagline || "").length);
      setIsInitialized(true);
    }
  }, [profile, settings, clerkUser, isInitialized]);

  // Update Profile Mutation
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
      toast.success("Profile updated successfully");
      queryClient.invalidateQueries({ queryKey: ["client-profile"] });
      
      // Update global user store if role changed or data updated
      if (data.success) {
        // We might want to re-fetch the full user profile or just update partially
        // For now, let's just trigger a store refresh if we had a setProfile method
        // Or better, since we know the role might have changed to client:
        const { profile, updateProfile } = useUserStore.getState();
        if (profile) {
          updateProfile({ user_role: "client" });
        }
      }
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Auto-save logic (Real-time)
  useEffect(() => {
    // Skip if profile not loaded or still loading initial data
    if (!profile || isLoading) return;

    // Check if formData is actually different from profile/settings
    // This prevents the loop: fetch -> setFormData -> useEffect -> mutate -> fetch
    const isDirty = 
      formData.display_name !== (profile.display_name || "") ||
      formData.about !== (profile.about || "") ||
      formData.tagline !== (profile.tagline || "") ||
      formData.company_name !== (profile.company_name || "") ||
      formData.company_website !== (profile.company_website || "") ||
      formData.industry !== (profile.industry || "") ||
      formData.company_size !== (profile.company_size || "") ||
      formData.location !== (profile.location || "") ||
      formData.timezone !== (profile.timezone || "") ||
      formData.position_in_company !== (profile.position_in_company || "") ||
      formData.is_hiring !== (profile.is_hiring || false) ||
      formData.visibility !== (profile.profile_visibility || "public") ||
      formData.budget_min !== (profile.budget_min || 0) ||
      formData.budget_max !== (profile.budget_max || 0) ||
      formData.auto_archive_days !== (profile.auto_archive_days || 30) ||
      formData.email_notif !== (settings?.email_notif ?? true) ||
      formData.collab_notif !== (settings?.collab_notif ?? true) ||
      formData.message_notif !== (settings?.message_notif ?? true) ||
      formData.show_status !== (settings?.show_status ?? true) ||
      formData.show_email !== (settings?.show_email ?? false) ||
      formData.billing_email !== (profile.billing_email || "") ||
      formData.billing_currency !== (profile.billing_currency || "USD") ||
      JSON.stringify(formData.project_types) !== JSON.stringify(profile.project_types || []) ||
      JSON.stringify(formData.tech_domains) !== JSON.stringify(profile.tech_domains || []);

    if (!isDirty) return;

    const timer = setTimeout(() => {
      const updates = { ...formData };
      if (updates.company_size === "") (updates as any).company_size = null;
      if (updates.industry === "") (updates as any).industry = null;
      updateMutation.mutate(updates);
    }, 1500); // Slightly faster debounce for better UX

    return () => clearTimeout(timer);
  }, [formData, profile, settings, isLoading]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setFormData(prev => ({ ...prev, [name]: val }));
    if (name === "tagline") setBioCharCount(value.length);
  };

  const toggleArrayField = (field: 'project_types' | 'tech_domains', value: string) => {
    setFormData(prev => {
      const current = prev[field] as string[];
      const updated = current.includes(value)
        ? current.filter(t => t !== value)
        : [...current, value];
      return { ...prev, [field]: updated };
    });
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    updateMutation.mutate(formData);
  };

  const handleRequestVerification = async () => {
    try {
      const res = await fetch("/api/users/client-verification", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to request verification");
      toast.success("Verification request sent to admin portal");
      queryClient.invalidateQueries({ queryKey: ["client-profile"] });
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleDeleteAccount = async () => {
    if (hiringPosts && hiringPosts.length > 0) {
      toast.error("Cannot delete account while you have active hiring posts. Please archive or delete them first.");
      return;
    }

    if (window.confirm("ARE YOU SURE? This action is permanent and will delete all your data, including company history and projects.")) {
      try {
        const res = await fetch("/api/users/client-delete", { method: "DELETE" });
        if (res.ok) {
          toast.success("Account deleted. Redirecting...");
          router.push("/");
        } else {
          const data = await res.json();
          throw new Error(data.error || "Failed to delete account");
        }
      } catch (error: any) {
        toast.error(error.message);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 text-brand-purple animate-spin mx-auto" />
          <p className="font-lexend text-[#A0A0A0] text-sm animate-pulse">Initializing settings portal...</p>
        </div>
      </div>
    )
  }

  const navItems = [
    { id: "identity", label: "Identity", icon: User },
    { id: "company", label: "Company Details", icon: Building2 },
    { id: "hiring", label: "Hiring Preferences", icon: Target },
    { id: "payment", label: "Payment & Billing", icon: CreditCard },
    { id: "projects", label: "Projects & Hiring", icon: FolderKanban },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security", icon: Shield },
  ] as const;

  // Render Sidebar
  const renderSidebar = () => (
    <div className={`
      fixed inset-y-0 left-0 z-40 w-[260px] bg-[#0A0A0A] border-r border-white/10 pt-24
      transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static
      flex flex-col
      ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
    `}>
      <div className="flex items-center justify-between p-6 border-b border-white/5 lg:hidden">
        <span className="font-lexend font-bold text-lg text-white">Settings</span>
        <button onClick={() => setIsSidebarOpen(false)} className="text-[#A0A0A0] hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6">
        <h3 className="font-mono text-[11px] text-brand-purple font-bold tracking-wider mb-6">
          CLIENT SETTINGS
        </h3>
        
        <nav className="space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActiveSection(item.id);
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-mona text-sm transition-all duration-200 ${
                activeSection === item.id 
                  ? "bg-brand-purple/10 text-brand-purple border border-brand-purple/20 font-medium shadow-glow-purple"
                  : "text-[#A0A0A0] hover:bg-white/5 hover:text-white border border-transparent"
              }`}
            >
              <item.icon className={`w-4 h-4 ${activeSection === item.id ? "text-brand-purple" : ""}`} />
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );

  // Render Section Content
  const renderContent = () => {
    switch (activeSection) {
      case "identity":
        return (
          <form onSubmit={handleSave} className="space-y-8 animate-fade-up">
            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Identity</h2>
              
              <div className="flex flex-col md:flex-row gap-8 items-start mb-8">
                <div className="flex flex-col items-center gap-4">
                  <div className="w-[120px] h-[120px] rounded-full bg-surface-dark border-2 border-dashed border-white/20 flex items-center justify-center overflow-hidden relative group">
                    {formData.avatar_url ? (
                      <Image src={formData.avatar_url} alt="Profile" fill className="object-cover" />
                    ) : (
                      <User className="w-12 h-12 text-[#555555]" />
                    )}
                  </div>
                  <UploadButton
                    endpoint="avatarUploader"
                    onClientUploadComplete={(res) => {
                      if (res?.[0]) {
                        setFormData((prev) => ({ ...prev, avatar_url: res[0].url }));
                        updateMutation.mutate({ ...formData, avatar_url: res[0].url });
                      }
                    }}
                    onUploadError={(error: Error) => {
                      toast.error(`Error uploading: ${error.message}`);
                    }}
                    appearance={{
                      button: "bg-brand-cyan/20 border border-brand-cyan/50 text-brand-cyan text-sm font-mona hover:bg-brand-cyan/30 px-4 py-2",
                      allowedContent: "hidden",
                    }}
                    content={{
                      button({ ready }) {
                        if (ready) return "Upload Photo";
                        return "Loading...";
                      },
                    }}
                  />
                </div>

                <div className="flex-1 w-full space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="font-mona text-sm text-[#A0A0A0]">Full Name</label>
                      <input 
                        type="text" 
                        name="full_name"
                        value={formData.full_name}
                        onChange={handleInputChange}
                        className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px]" 
                        placeholder="John Doe" 
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-mona text-sm text-[#A0A0A0]">Display Name <span className="text-[#555555]">(Public)</span></label>
                      <input 
                        type="text" 
                        name="display_name"
                        value={formData.display_name}
                        onChange={handleInputChange}
                        className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px]" 
                        placeholder="johndoe" 
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-mona text-sm text-[#A0A0A0]">Position in Company</label>
                    <input 
                      type="text" 
                      name="position_in_company"
                      value={formData.position_in_company}
                      onChange={handleInputChange}
                      className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px]" 
                      placeholder="CTO, Founder, HR Manager..." 
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <label className="font-mona text-sm text-[#A0A0A0]">Bio / Tagline</label>
                      <span className="font-mono text-xs text-[#555555]">{bioCharCount}/120</span>
                    </div>
                    <input 
                      type="text" 
                      name="tagline"
                      value={formData.tagline}
                      maxLength={120}
                      onChange={handleInputChange}
                      className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px]" 
                      placeholder="Briefly describe your role and goals..." 
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                <div className="space-y-1.5">
                  <label className="font-mona text-sm text-[#A0A0A0] flex items-center gap-1.5"><MapPin className="w-4 h-4"/> Location</label>
                  <input 
                    type="text" 
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px]" 
                    placeholder="San Francisco, CA" 
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-mona text-sm text-[#A0A0A0] flex items-center gap-1.5"><Globe className="w-4 h-4"/> Timezone</label>
                  <select 
                    name="timezone"
                    value={formData.timezone}
                    onChange={handleInputChange}
                    className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px] appearance-none"
                  >
                    <option value="">Select timezone...</option>
                    <option value="utc-8">Pacific Time (UTC-8)</option>
                    <option value="utc-5">Eastern Time (UTC-5)</option>
                    <option value="utc">UTC</option>
                  </select>
                </div>
              </div>

              <div className="space-y-4 pt-6 border-t border-white/5">
                <h3 className="font-lexend font-bold text-white mb-2">Social Links</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center bg-[#111111] border border-white/10 rounded-lg overflow-hidden min-h-[44px]">
                    <div className="px-3 border-r border-white/10"><Linkedin className="w-4 h-4 text-[#A0A0A0]"/></div>
                    <input 
                      type="text" 
                      name="linkedin_url"
                      value={formData.linkedin_url}
                      onChange={handleInputChange}
                      className="flex-1 bg-transparent px-3 py-2 text-white font-mona text-sm focus:outline-none" 
                      placeholder="linkedin.com/in/username" 
                    />
                  </div>
                  <div className="flex items-center bg-[#111111] border border-white/10 rounded-lg overflow-hidden min-h-[44px]">
                    <div className="px-3 border-r border-white/10"><Twitter className="w-4 h-4 text-[#A0A0A0]"/></div>
                    <input 
                      type="text" 
                      name="twitter_url"
                      value={formData.twitter_url}
                      onChange={handleInputChange}
                      className="flex-1 bg-transparent px-3 py-2 text-white font-mona text-sm focus:outline-none" 
                      placeholder="twitter.com/username" 
                    />
                  </div>
                  <div className="flex items-center bg-[#111111] border border-white/10 rounded-lg overflow-hidden min-h-[44px]">
                    <div className="px-3 border-r border-white/10"><Github className="w-4 h-4 text-[#A0A0A0]"/></div>
                    <input 
                      type="text" 
                      name="github_url"
                      value={formData.github_url}
                      onChange={handleInputChange}
                      className="flex-1 bg-transparent px-3 py-2 text-white font-mona text-sm focus:outline-none" 
                      placeholder="github.com/username (Optional)" 
                    />
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex justify-end">
              <button 
                type="submit" 
                disabled={updateMutation.isPending} 
                className="px-6 py-3 rounded-lg bg-brand-purple hover:bg-brand-purple/80 text-white font-lexend font-medium transition-colors shadow-glow-purple disabled:opacity-50 flex items-center gap-2"
              >
                {updateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        );

      case "company":
        return (
          <form onSubmit={handleSave} className="space-y-8 animate-fade-up">
            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Company Details</h2>
              
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-mona text-sm text-[#A0A0A0]">Company Name <span className="text-brand-cyan">*</span></label>
                    <input 
                      type="text" 
                      name="company_name"
                      value={formData.company_name}
                      onChange={handleInputChange}
                      required 
                      className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px]" 
                      placeholder="Acme Corp" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-mona text-sm text-[#A0A0A0]">Company Website</label>
                    <input 
                      type="url" 
                      name="company_website"
                      value={formData.company_website}
                      onChange={handleInputChange}
                      className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px]" 
                      placeholder="https://acme.com" 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-mona text-sm text-[#A0A0A0]">Industry</label>
                    <select 
                      name="industry"
                      value={formData.industry}
                      onChange={handleInputChange}
                      className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px] appearance-none"
                    >
                      <option value="">Select industry...</option>
                      <option value="fintech">FinTech</option>
                      <option value="healthtech">HealthTech</option>
                      <option value="ecommerce">E-commerce</option>
                      <option value="web3">Web3 & Crypto</option>
                      <option value="saas">SaaS</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-mona text-sm text-[#A0A0A0]">Company Size</label>
                    <select 
                      name="company_size"
                      value={formData.company_size}
                      onChange={handleInputChange}
                      className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple min-h-[44px] appearance-none"
                    >
                      <option value="">Select size...</option>
                      <option value="1-10">1-10 employees</option>
                      <option value="11-50">11-50 employees</option>
                      <option value="51-200">51-200 employees</option>
                      <option value="201-500">201-500 employees</option>
                      <option value="500+">500+ employees</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-mona text-sm text-[#A0A0A0]">Company Description</label>
                  <textarea 
                    name="company_description"
                    value={formData.company_description}
                    onChange={handleInputChange}
                    rows={4} 
                    className="w-full bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple resize-none" 
                    placeholder="What does your company do?" 
                  />
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-white/5">
                <h3 className="font-lexend font-bold text-white mb-4">Verification Status</h3>
                
                <div className="bg-[#111111] border border-white/10 rounded-lg p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-surface-dark border border-white/10 flex items-center justify-center">
                        {profile?.is_verified ? (
                          <div className="w-10 h-10 rounded-full bg-brand-green/10 flex items-center justify-center border border-brand-green/30">
                            <CheckCircle2 className="w-5 h-5 text-brand-green" />
                          </div>
                        ) : profile?.verification_status === 'pending' ? (
                          <div className="w-10 h-10 rounded-full bg-brand-cyan/10 flex items-center justify-center border border-brand-cyan/30">
                            <Loader2 className="w-5 h-5 text-brand-cyan animate-spin" />
                          </div>
                        ) : (
                          <AlertCircle className="w-5 h-5 text-brand-amber" />
                        )}
                      </div>
                      <div>
                        <div className="font-lexend font-bold text-white text-sm">
                          {profile?.is_verified ? "Fully Verified" : 
                           profile?.verification_status === 'pending' ? "Verification Pending" : 
                           "Not Verified"}
                        </div>
                        <div className="font-mona text-xs text-[#A0A0A0]">
                          {profile?.is_verified ? "Your profile is verified and trusted." : 
                           profile?.verification_status === 'pending' ? "Admin is reviewing your details." : 
                           "Verification builds trust with top developers."}
                        </div>
                      </div>
                    </div>
                    {!profile?.is_verified && profile?.verification_status !== 'pending' && (
                      <button 
                        type="button" 
                        onClick={handleRequestVerification}
                        className="px-4 py-2 rounded bg-brand-cyan/20 border border-brand-cyan/50 text-brand-cyan font-mona font-medium text-sm hover:bg-brand-cyan/30 transition-colors shadow-glow-cyan"
                      >
                        Request Verification
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-white/5 rounded border border-white/5">
                      <div className="font-mona text-xs font-bold text-white mb-1">Email</div>
                      <div className="font-mona text-[11px] text-[#A0A0A0]">Verify work email @yourcompany.com</div>
                    </div>
                    <div className="p-3 bg-white/5 rounded border border-white/5">
                      <div className="font-mona text-xs font-bold text-white mb-1">LinkedIn</div>
                      <div className="font-mona text-[11px] text-[#A0A0A0]">Connect company LinkedIn profile</div>
                    </div>
                    <div className="p-3 bg-white/5 rounded border border-white/5">
                      <div className="font-mona text-xs font-bold text-white mb-1">Manual</div>
                      <div className="font-mona text-[11px] text-[#A0A0A0]">Submit company registration docs</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button 
                type="submit" 
                disabled={updateMutation.isPending} 
                className="px-6 py-3 rounded-lg bg-brand-purple hover:bg-brand-purple/80 text-white font-lexend font-medium transition-colors shadow-glow-purple disabled:opacity-50 flex items-center gap-2"
              >
                {updateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        );

      case "hiring":
        return (
          <form onSubmit={handleSave} className="space-y-8 animate-fade-up">
            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Hiring Preferences</h2>
              
              <div className="space-y-8">
                {/* Active Hiring Toggle */}
                <div className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10">
                  <div>
                    <h3 className="font-lexend font-bold text-white text-sm mb-1">Actively Hiring</h3>
                    <p className="font-mona text-xs text-[#A0A0A0]">Show an "Actively Hiring" badge on your profile</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      name="is_hiring"
                      checked={formData.is_hiring}
                      onChange={handleInputChange}
                      className="sr-only peer" 
                    />
                    <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-green"></div>
                  </label>
                </div>

                {/* Profile Visibility */}
                <div className="space-y-3">
                  <h3 className="font-lexend font-bold text-white text-sm">Profile Visibility</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className={`flex items-start gap-3 p-3 bg-[#111111] rounded-lg border cursor-pointer transition-colors ${formData.visibility === "public" ? "border-brand-purple bg-brand-purple/5" : "border-white/10 hover:border-white/20"}`}>
                      <input 
                        type="radio" 
                        name="visibility" 
                        value="public" 
                        checked={formData.visibility === "public"} 
                        onChange={handleInputChange}
                        className="mt-1 accent-brand-purple" 
                      />
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Public</div>
                        <div className="font-mona text-[11px] text-[#A0A0A0]">Anyone can view</div>
                      </div>
                    </label>
                    <label className={`flex items-start gap-3 p-3 bg-[#111111] rounded-lg border cursor-pointer transition-colors ${formData.visibility === "developers_only" ? "border-brand-purple bg-brand-purple/5" : "border-white/10 hover:border-white/20"}`}>
                      <input 
                        type="radio" 
                        name="visibility" 
                        value="developers_only" 
                        checked={formData.visibility === "developers_only"} 
                        onChange={handleInputChange}
                        className="mt-1 accent-brand-purple" 
                      />
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Developers Only</div>
                        <div className="font-mona text-[11px] text-[#A0A0A0]">Registered devs only</div>
                      </div>
                    </label>
                    <label className={`flex items-start gap-3 p-3 bg-[#111111] rounded-lg border cursor-pointer transition-colors ${formData.visibility === "private" ? "border-brand-purple bg-brand-purple/5" : "border-white/10 hover:border-white/20"}`}>
                      <input 
                        type="radio" 
                        name="visibility" 
                        value="private" 
                        checked={formData.visibility === "private"} 
                        onChange={handleInputChange}
                        className="mt-1 accent-brand-purple" 
                      />
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Private</div>
                        <div className="font-mona text-[11px] text-[#A0A0A0]">Hidden from search</div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Preferred Project Types */}
                <div className="space-y-3">
                  <h3 className="font-lexend font-bold text-white text-sm">Preferred Project Types</h3>
                  <div className="flex flex-wrap gap-2">
                    {["Startup", "Freelance", "Long-term", "Short-term", "Contract"].map(type => (
                      <button 
                        key={type} 
                        type="button" 
                        onClick={() => toggleArrayField('project_types', type)}
                        className={`px-3 py-1.5 rounded-full font-mona text-xs border transition-all ${
                          formData.project_types.includes(type) 
                            ? "bg-brand-purple/20 border-brand-purple text-brand-purple shadow-glow-purple/20 scale-105" 
                            : "bg-transparent border-white/20 text-[#A0A0A0] hover:border-white/50 hover:text-white"
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Domains */}
                <div className="space-y-3">
                  <h3 className="font-lexend font-bold text-white text-sm">Preferred Tech Domains</h3>
                  <p className="font-mona text-xs text-[#A0A0A0] mb-2">Select areas you frequently hire for</p>
                  <div className="flex flex-wrap gap-2">
                    {["Frontend", "Backend", "Fullstack", "UI/UX", "Mobile", "Cloud", "DevOps", "AI", "Blockchain"].map(domain => (
                      <button 
                        key={domain} 
                        type="button" 
                        onClick={() => toggleArrayField('tech_domains', domain)}
                        className={`px-3 py-1.5 rounded-full font-mona text-xs border transition-all ${
                          formData.tech_domains.includes(domain)
                            ? "bg-brand-cyan/20 border-brand-cyan text-brand-cyan shadow-glow-cyan/20 scale-105"
                            : "bg-transparent border-white/20 text-[#A0A0A0] hover:border-white/50 hover:text-white"
                        }`}
                      >
                        {domain}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Budget Range */}
                <div className="space-y-3">
                  <h3 className="font-lexend font-bold text-white text-sm">Typical Budget Range</h3>
                  <div className="flex items-center gap-4">
                    <input 
                      type="number" 
                      name="budget_min"
                      value={formData.budget_min}
                      onChange={handleInputChange}
                      className="w-1/3 bg-[#111111] border border-white/10 rounded-lg px-4 py-2 text-white font-mona min-h-[44px]" 
                      placeholder="$ Min" 
                    />
                    <span className="text-[#555555]">-</span>
                    <input 
                      type="number" 
                      name="budget_max"
                      value={formData.budget_max}
                      onChange={handleInputChange}
                      className="w-1/3 bg-[#111111] border border-white/10 rounded-lg px-4 py-2 text-white font-mona min-h-[44px]" 
                      placeholder="$ Max" 
                    />
                  </div>
                </div>

                {/* Auto Archive */}
                <div className="space-y-3">
                  <h3 className="font-lexend font-bold text-white text-sm">Auto-archive Posts</h3>
                  <select 
                    name="auto_archive_days"
                    value={formData.auto_archive_days}
                    onChange={handleInputChange}
                    className="w-full sm:w-1/2 bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona min-h-[44px] appearance-none focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple"
                  >
                    <option value="15">After 15 days</option>
                    <option value="30">After 30 days (Default)</option>
                    <option value="60">After 60 days</option>
                    <option value="90">After 90 days</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button 
                type="submit" 
                disabled={updateMutation.isPending} 
                className="px-6 py-3 rounded-lg bg-brand-purple hover:bg-brand-purple/80 text-white font-lexend font-medium transition-colors shadow-glow-purple disabled:opacity-50 flex items-center gap-2"
              >
                {updateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        );
      case "payment":
        return (
          <div className="space-y-8 animate-fade-up">
            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-lexend font-bold text-xl text-white">Billing Information</h2>
                <span className="px-3 py-1 rounded bg-brand-cyan/20 text-brand-cyan font-mono text-xs border border-brand-cyan/50 uppercase">{profile?.verification_type || "Standard"} Client</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-2">
                  <label className="font-lexend font-medium text-white text-sm">Billing Email</label>
                  <div className="w-full bg-[#111111]/50 border border-white/5 rounded-lg px-4 py-2.5 text-[#A0A0A0] font-mona">
                    {clerkUser?.emailAddresses[0]?.emailAddress}
                  </div>
                  <p className="text-[10px] text-[#555555]">Primary account email used for invoices.</p>
                </div>
                <div className="space-y-2">
                  <label className="font-lexend font-medium text-white text-sm">Currency</label>
                  <div className="w-full bg-[#111111]/50 border border-white/5 rounded-lg px-4 py-2.5 text-[#A0A0A0] font-mona">
                    USD - US Dollar
                  </div>
                </div>
              </div>

              <div className="p-4 bg-brand-purple/5 border border-brand-purple/20 rounded-lg flex items-center justify-between">
                <div>
                  <h4 className="font-lexend font-bold text-white text-sm">Subscription Management</h4>
                  <p className="font-mona text-xs text-[#A0A0A0]">Manage your plan and payment methods via Stripe portal.</p>
                </div>
                <button className="px-4 py-2 rounded bg-brand-purple hover:bg-brand-purple/80 text-white font-lexend text-xs transition-colors shadow-glow-purple">
                  Open Portal
                </button>
              </div>
            </div>

            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Invoices</h2>
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-3">
                  <Download className="w-5 h-5 text-[#333333]" />
                </div>
                <p className="font-mona text-xs text-[#555555]">No recent invoices to display.</p>
              </div>
            </div>
          </div>
        );
      case "projects":
        return (
          <div className="space-y-8 animate-fade-up">
            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Projects & Hiring</h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="bg-[#111111] border border-white/10 rounded-lg p-4">
                  <div className="font-lexend font-bold text-3xl text-brand-cyan mb-1">{hiringPosts?.length || 0}</div>
                  <div className="font-mona text-xs text-[#A0A0A0]">Active Posts</div>
                </div>
                <div className="bg-[#111111] border border-white/10 rounded-lg p-4">
                  <div className="font-lexend font-bold text-3xl text-white mb-1">
                    {hiringPosts?.reduce((acc: number, post: any) => acc + (post.proposal_count || 0), 0) || 0}
                  </div>
                  <div className="font-mona text-xs text-[#A0A0A0]">Proposals Received</div>
                </div>
                <div className="bg-[#111111] border border-white/10 rounded-lg p-4">
                  <div className="font-lexend font-bold text-3xl text-brand-purple mb-1">{profile?.total_completed || 0}</div>
                  <div className="font-mona text-xs text-[#A0A0A0]">Approved Developers</div>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <h3 className="font-lexend font-bold text-lg text-white">Manage Posts</h3>
                <Link href="/client-portal" className="text-brand-purple font-lexend text-sm font-bold hover:underline">
                  View Portal
                </Link>
              </div>

              <div className="space-y-3">
                {hiringPosts?.length > 0 ? (
                  hiringPosts.map((post: any) => (
                    <div key={post.id} className="bg-[#111111] border border-white/10 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-lexend font-bold text-white text-sm">{post.title}</h4>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono border uppercase ${post.status === 'active' ? 'bg-brand-cyan/10 text-brand-cyan border-brand-cyan/20' : 'bg-white/5 text-[#555555] border-white/10'}`}>
                            {post.status}
                          </span>
                        </div>
                        <div className="font-mona text-xs text-[#A0A0A0]">
                          Budget: ${post.budget_min} - ${post.budget_max} • {post.proposal_count || 0} Proposals
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/client-portal/edit/${post.id}`} className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 text-white text-xs font-mona transition-colors">Edit</Link>
                        <Link href={`/client-portal/post/${post.id}`} className="px-3 py-1.5 rounded bg-brand-purple/10 text-brand-purple text-xs font-mona border border-brand-purple/20 transition-colors">View</Link>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 border border-dashed border-white/10 rounded-xl">
                    <FolderKanban className="w-10 h-10 text-[#333333] mx-auto mb-3" />
                    <p className="font-lexend text-white text-sm font-bold">No active hiring posts</p>
                    <p className="font-mona text-xs text-[#A0A0A0] mt-1">Start by creating your first project post.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case "notifications":
        return (
          <form onSubmit={handleSave} className="space-y-8 animate-fade-up">
            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Notification Preferences</h2>
              
              <div className="space-y-8">
                <div>
                  <h3 className="font-lexend font-bold text-white text-sm mb-4">Platform Notifications</h3>
                  <div className="space-y-4">
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer hover:bg-white/5 transition-colors">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Collaboration Alerts</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Get notified about new proposals and team updates</div>
                      </div>
                      <input 
                        type="checkbox" 
                        name="collab_notif"
                        checked={formData.collab_notif}
                        onChange={handleInputChange}
                        className="accent-brand-purple w-4 h-4" 
                      />
                    </label>
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer hover:bg-white/5 transition-colors">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Direct Messages</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Real-time alerts for new messages from developers</div>
                      </div>
                      <input 
                        type="checkbox" 
                        name="message_notif"
                        checked={formData.message_notif}
                        onChange={handleInputChange}
                        className="accent-brand-purple w-4 h-4" 
                      />
                    </label>
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer hover:bg-white/5 transition-colors">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Online Status</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Show your active status to developers</div>
                      </div>
                      <input 
                        type="checkbox" 
                        name="show_status"
                        checked={formData.show_status}
                        onChange={handleInputChange}
                        className="accent-brand-purple w-4 h-4" 
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/5">
                  <h3 className="font-lexend font-bold text-white text-sm mb-4">Email Communications</h3>
                  <div className="space-y-4">
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer hover:bg-white/5 transition-colors">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Daily Summary</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">A digest of all activity sent to your email</div>
                      </div>
                      <input 
                        type="checkbox" 
                        name="email_notif"
                        checked={formData.email_notif}
                        onChange={handleInputChange}
                        className="accent-brand-purple w-4 h-4" 
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button 
                type="submit" 
                disabled={updateMutation.isPending} 
                className="px-6 py-3 rounded-lg bg-brand-purple hover:bg-brand-purple/80 text-white font-lexend font-medium transition-colors shadow-glow-purple disabled:opacity-50 flex items-center gap-2"
              >
                {updateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        );

      case "security":
        return (
          <div className="space-y-8 animate-fade-up">
            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Security Settings</h2>
              
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#111111] border border-white/10 rounded-lg">
                  <div>
                    <h3 className="font-lexend font-bold text-white text-sm">Password</h3>
                    <p className="font-mona text-xs text-[#A0A0A0]">Last changed 3 months ago</p>
                  </div>
                  <button className="px-4 py-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm text-white transition-colors">
                    Change Password
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#111111] border border-white/10 rounded-lg">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-lexend font-bold text-white text-sm">Two-Factor Authentication</h3>
                      <span className="px-2 py-0.5 rounded text-[10px] bg-brand-green/10 text-brand-green border border-brand-green/20">ENABLED</span>
                    </div>
                    <p className="font-mona text-xs text-[#A0A0A0]">Adds an extra layer of security to your account</p>
                  </div>
                  <button className="px-4 py-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm text-white transition-colors">
                    Configure 2FA
                  </button>
                </div>

                <div className="pt-6 border-t border-white/5">
                  <h3 className="font-lexend font-bold text-white text-sm mb-4">Active Sessions</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-white/5 rounded border border-brand-cyan/20">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Mac OS • Chrome</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">San Francisco, US • Current Session</div>
                      </div>
                      <span className="w-2 h-2 rounded-full bg-brand-cyan animate-pulse" />
                    </div>
                  </div>
                </div>

                <div className="pt-8 mt-8 border-t border-brand-red/20">
                  <h3 className="font-lexend font-bold text-brand-red text-sm mb-2">Danger Zone</h3>
                  <p className="font-mona text-xs text-[#A0A0A0] mb-4">
                    Permanently delete your account and all data. You must close all active posts before deleting your account.
                  </p>
                  <button 
                    onClick={handleDeleteAccount}
                    className="px-4 py-2 rounded bg-brand-red/10 hover:bg-brand-red/20 border border-brand-red/30 font-mona text-sm text-brand-red transition-colors flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" /> Delete Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-black flex relative pt-20">
      {/* Mobile Menu Toggle (Visible only on mobile/tablet) */}
      <button 
        onClick={() => setIsSidebarOpen(true)}
        className="lg:hidden fixed bottom-6 left-6 z-50 w-12 h-12 bg-brand-purple rounded-full shadow-glow-purple flex items-center justify-center text-white"
      >
        <Menu className="w-6 h-6" />
      </button>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-30 lg:hidden backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {renderSidebar()}

      <div className="flex-1 w-full max-w-[800px] mx-auto p-4 sm:p-6 md:p-8 lg:p-10 pb-24 overflow-x-hidden">
        {renderContent()}
      </div>
    </div>
  );
}
