"use client";

import React, { useState, useEffect } from "react";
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
    is_hiring: false,
    avatar_url: "",
  });

  // Fetch Profile
  const { data: profile, isLoading } = useQuery({
    queryKey: ["client-profile"],
    queryFn: async () => {
      const res = await fetch("/api/users/client-profile");
      const data = await res.json();
      return data.data;
    },
    enabled: !!clerkUser,
  });

  // Initialize form when data arrives
  useEffect(() => {
    if (profile) {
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
        company_description: profile.about || "", // Assuming description is same as about for now or separate field
        is_hiring: profile.is_hiring || false,
        avatar_url: profile.avatar_url || clerkUser?.imageUrl || "",
      });
      setBioCharCount((profile.about || "").length);
    }
  }, [profile, clerkUser]);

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
    // Skip the first render or if nothing changed from the initial load
    if (!profile) return;

    const timer = setTimeout(() => {
      // Only save if the data is different from what we last fetched/saved
      // A simple way is to check if the mutation is currently idle
      updateMutation.mutate(formData);
    }, 1500); // 1.5 second debounce

    return () => clearTimeout(timer);
  }, [formData]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setFormData(prev => ({ ...prev, [name]: val }));
    if (name === "about") setBioCharCount(value.length);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    updateMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-brand-purple animate-spin" />
      </div>
    );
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
      fixed inset-y-0 left-0 z-40 w-[260px] bg-[#0A0A0A] border-r border-white/10 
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
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                      <Upload className="w-6 h-6 text-white" />
                    </div>
                    <User className="w-12 h-12 text-[#555555]" />
                  </div>
                  <button type="button" className="font-mona text-sm text-brand-cyan hover:underline">
                    Upload Photo
                  </button>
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
                      name="about"
                      value={formData.about}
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
                        <AlertCircle className="w-5 h-5 text-brand-amber" />
                      </div>
                      <div>
                        <div className="font-lexend font-bold text-white text-sm">Not Verified</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Verification builds trust with top developers.</div>
                      </div>
                    </div>
                    <button type="button" className="px-4 py-2 rounded bg-brand-cyan/20 border border-brand-cyan/50 text-brand-cyan font-mona font-medium text-sm hover:bg-brand-cyan/30 transition-colors shadow-glow-cyan">
                      Request Verification
                    </button>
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
                    <label className="flex items-start gap-3 p-3 bg-[#111111] rounded-lg border border-brand-purple bg-brand-purple/5 cursor-pointer">
                      <input type="radio" name="visibility" value="public" defaultChecked className="mt-1 accent-brand-purple" />
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Public</div>
                        <div className="font-mona text-[11px] text-[#A0A0A0]">Anyone can view</div>
                      </div>
                    </label>
                    <label className="flex items-start gap-3 p-3 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <input type="radio" name="visibility" value="developers_only" className="mt-1 accent-brand-purple" />
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Developers Only</div>
                        <div className="font-mona text-[11px] text-[#A0A0A0]">Registered devs only</div>
                      </div>
                    </label>
                    <label className="flex items-start gap-3 p-3 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <input type="radio" name="visibility" value="private" className="mt-1 accent-brand-purple" />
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
                      <button key={type} type="button" className={`px-3 py-1.5 rounded-full font-mona text-xs border transition-colors ${type === "Contract" || type === "Startup" ? "bg-brand-cyan/10 border-brand-cyan text-brand-cyan" : "bg-transparent border-white/20 text-[#A0A0A0] hover:border-white/50 hover:text-white"}`}>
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
                      <button key={domain} type="button" className="px-3 py-1.5 rounded-full font-mona text-xs border bg-transparent border-white/20 text-[#A0A0A0] hover:border-white/50 hover:text-white transition-colors">
                        {domain}
                      </button>
                    ))}
                    <button type="button" className="px-3 py-1.5 rounded-full font-mona text-xs border border-dashed border-white/20 text-[#555555] hover:text-white hover:border-white/50 transition-colors">
                      + View all 27 domains
                    </button>
                  </div>
                </div>

                {/* Budget Range */}
                <div className="space-y-3">
                  <h3 className="font-lexend font-bold text-white text-sm">Typical Budget Range</h3>
                  <div className="flex items-center gap-4">
                    <input type="text" className="w-1/3 bg-[#111111] border border-white/10 rounded-lg px-4 py-2 text-white font-mona min-h-[44px]" placeholder="$ Min" />
                    <span className="text-[#555555]">-</span>
                    <input type="text" className="w-1/3 bg-[#111111] border border-white/10 rounded-lg px-4 py-2 text-white font-mona min-h-[44px]" placeholder="$ Max" />
                  </div>
                </div>

                {/* Auto Archive */}
                <div className="space-y-3">
                  <h3 className="font-lexend font-bold text-white text-sm">Auto-archive Posts</h3>
                  <select className="w-full sm:w-1/2 bg-[#111111] border border-white/10 rounded-lg px-4 py-2.5 text-white font-mona min-h-[44px] appearance-none focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple">
                    <option value="15">After 15 days</option>
                    <option value="30" defaultValue="30">After 30 days (Default)</option>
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
                <h2 className="font-lexend font-bold text-xl text-white">Current Plan</h2>
                <span className="px-3 py-1 rounded bg-brand-cyan/20 text-brand-cyan font-mono text-xs border border-brand-cyan/50">PRO TIER</span>
              </div>
              <p className="font-mona text-sm text-[#A0A0A0] mb-6">
                You are currently on the Professional Client Tier. This allows unlimited hiring posts and AI proposal analysis.
              </p>
              <button className="px-4 py-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm text-white transition-colors">
                Manage Subscription
              </button>
            </div>

            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <h2 className="font-lexend font-bold text-xl text-white mb-6">Saved Payment Methods</h2>
              <div className="flex items-center justify-between p-4 bg-[#111111] border border-white/10 rounded-lg mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-8 bg-white/10 rounded flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-white/50" />
                  </div>
                  <div>
                    <div className="font-mona text-sm font-bold text-white">•••• •••• •••• 4242</div>
                    <div className="font-mona text-xs text-[#555555]">Expires 12/26</div>
                  </div>
                </div>
                <button className="p-2 text-[#A0A0A0] hover:text-brand-red transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <button className="font-mona text-sm text-brand-cyan hover:underline flex items-center gap-1.5">
                + Add new payment method
              </button>
            </div>

            <div className="bg-shiny-card border border-white/10 rounded-xl p-6 shadow-shiny-card">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-lexend font-bold text-xl text-white">Payment History</h2>
                <button className="text-[#A0A0A0] hover:text-white"><Download className="w-4 h-4" /></button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="py-3 px-2 font-mona text-xs text-[#555555] uppercase">Date</th>
                      <th className="py-3 px-2 font-mona text-xs text-[#555555] uppercase">Description</th>
                      <th className="py-3 px-2 font-mona text-xs text-[#555555] uppercase">Amount</th>
                      <th className="py-3 px-2 font-mona text-xs text-[#555555] uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-white/5">
                      <td className="py-4 px-2 font-mona text-sm text-[#A0A0A0]">Oct 01, 2025</td>
                      <td className="py-4 px-2 font-mona text-sm text-white">Pro Tier Subscription</td>
                      <td className="py-4 px-2 font-mona text-sm text-white">$49.00</td>
                      <td className="py-4 px-2"><span className="px-2 py-0.5 rounded text-[10px] bg-brand-green/10 text-brand-green border border-brand-green/20">PAID</span></td>
                    </tr>
                  </tbody>
                </table>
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
                  <div className="font-lexend font-bold text-3xl text-brand-cyan mb-1">3</div>
                  <div className="font-mona text-xs text-[#A0A0A0]">Active Posts</div>
                </div>
                <div className="bg-[#111111] border border-white/10 rounded-lg p-4">
                  <div className="font-lexend font-bold text-3xl text-white mb-1">142</div>
                  <div className="font-mona text-xs text-[#A0A0A0]">Proposals Received</div>
                </div>
                <div className="bg-[#111111] border border-white/10 rounded-lg p-4">
                  <div className="font-lexend font-bold text-3xl text-brand-purple mb-1">12</div>
                  <div className="font-mona text-xs text-[#A0A0A0]">Approved Developers</div>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <h3 className="font-lexend font-bold text-lg text-white">Manage Posts</h3>
                <div className="relative w-48 hidden sm:block">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#555555]" />
                  <input type="text" placeholder="Search..." className="w-full bg-[#111111] border border-white/10 rounded px-9 py-1.5 text-sm text-white focus:outline-none" />
                </div>
              </div>

              <div className="space-y-3">
                {[1, 2, 3].map((post) => (
                  <div key={post} className="bg-[#111111] border border-white/10 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-lexend font-bold text-white text-sm">Senior Frontend Engineer</h4>
                        <span className="px-2 py-0.5 rounded bg-brand-cyan/10 text-brand-cyan text-[10px] font-mono border border-brand-cyan/20">OPEN</span>
                      </div>
                      <div className="font-mona text-xs text-[#A0A0A0]">Posted 2 days ago • 24 Proposals</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 text-white text-xs font-mona transition-colors">Edit</button>
                      <button className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 text-white text-xs font-mona transition-colors">Close</button>
                      <button className="p-1.5 text-[#555555] hover:text-brand-red transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-6 border-t border-white/5 flex justify-end">
                <button className="flex items-center gap-2 font-mona text-sm text-brand-purple hover:underline">
                  <Download className="w-4 h-4" /> Download Proposal Data (CSV)
                </button>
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
                  <h3 className="font-lexend font-bold text-white text-sm mb-4">Push Notifications</h3>
                  <div className="space-y-4">
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">New proposal received</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Get notified when a developer applies</div>
                      </div>
                      <input type="checkbox" defaultChecked className="accent-brand-purple w-4 h-4" />
                    </label>
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Proposal limit reached (100)</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Alert when a post hits max capacity</div>
                      </div>
                      <input type="checkbox" defaultChecked className="accent-brand-purple w-4 h-4" />
                    </label>
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Post expires in 3 days</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Reminder before auto-archive</div>
                      </div>
                      <input type="checkbox" defaultChecked className="accent-brand-purple w-4 h-4" />
                    </label>
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Developer review</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">When a hired dev leaves a review</div>
                      </div>
                      <input type="checkbox" defaultChecked className="accent-brand-purple w-4 h-4" />
                    </label>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/5">
                  <h3 className="font-lexend font-bold text-white text-sm mb-4">Email Notifications</h3>
                  <div className="space-y-4">
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Daily Digest</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Summary of new proposals and activity</div>
                      </div>
                      <input type="checkbox" defaultChecked className="accent-brand-purple w-4 h-4" />
                    </label>
                    <label className="flex items-center justify-between p-4 bg-[#111111] rounded-lg border border-white/10 cursor-pointer">
                      <div>
                        <div className="font-mona text-sm font-bold text-white">Critical Alerts</div>
                        <div className="font-mona text-xs text-[#A0A0A0]">Billing issues, security alerts</div>
                      </div>
                      <input type="checkbox" defaultChecked disabled className="accent-brand-purple w-4 h-4 opacity-50 cursor-not-allowed" />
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
                  <button className="px-4 py-2 rounded bg-brand-red/10 hover:bg-brand-red/20 border border-brand-red/30 font-mona text-sm text-brand-red transition-colors flex items-center gap-2">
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
    <div className="min-h-[calc(100vh-64px)] bg-black flex relative">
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
