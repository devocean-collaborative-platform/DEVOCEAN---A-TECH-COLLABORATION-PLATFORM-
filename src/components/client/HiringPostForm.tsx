"use client";

import React, { useState } from "react";
import { Plus, X, Loader2 } from "lucide-react";
import { createHiringPost, updateHiringPost } from "@/app/actions/hiring-posts";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface HiringPostFormProps {
  onSuccess?: () => void;
  isPage?: boolean;
  initialData?: any;
}

export function HiringPostForm({ onSuccess, isPage = false, initialData }: HiringPostFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialData?.title || "");
  const [summary, setSummary] = useState(initialData?.short_summary || "");
  const [description, setDescription] = useState(initialData?.full_description || "");
  const [techInput, setTechInput] = useState("");
  const [skills, setSkills] = useState<string[]>(initialData?.required_skills || []);
  const [deadline, setDeadline] = useState(initialData?.project_deadline ? new Date(initialData.project_deadline).toISOString().split('T')[0] : "");
  const [budgetType, setBudgetType] = useState(initialData?.budget_type || "");
  const [budgetMin, setBudgetMin] = useState(initialData?.budget_min?.toString() || "");
  const [budgetMax, setBudgetMax] = useState(initialData?.budget_max?.toString() || "");

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddTech = (e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const cleanTech = techInput.trim();
    if (cleanTech && !skills.includes(cleanTech)) {
      setSkills([...skills, cleanTech]);
    }
    setTechInput("");
  };

  const removeTech = (techToRemove: string) => {
    setSkills(skills.filter(t => t !== techToRemove));
  };

  const isFormValid = title.length >= 5 && summary.length >= 20;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    setIsSubmitting(true);
    
    const payload = {
      title,
      short_summary: summary,
      full_description: description,
      required_skills: skills,
      project_deadline: deadline || undefined,
      budget_type: budgetType || undefined,
      budget_min: budgetMin ? parseFloat(budgetMin) : undefined,
      budget_max: budgetMax ? parseFloat(budgetMax) : undefined,
    };

    let res;
    if (initialData?.id) {
      res = await updateHiringPost(initialData.id, payload);
    } else {
      res = await createHiringPost(payload);
    }

    setIsSubmitting(false);
    
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(initialData?.id ? "Hiring post updated successfully!" : "Hiring post created successfully!");
      if (onSuccess) {
        onSuccess();
      } else if (isPage) {
        router.push("/client-portal");
      }
      
      if (!initialData) {
        // Reset
        setTitle("");
        setSummary("");
        setDescription("");
        setSkills([]);
        setDeadline("");
        setBudgetType("");
        setBudgetMin("");
        setBudgetMax("");
      }
    }
  };

  return (
    <form id="hiring-post-form" onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* 1. Title */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-end">
          <label className="font-lexend font-bold text-[13px] text-white">Hiring Post Title <span className="text-brand-red">*</span></label>
          <span className={`font-lexend text-[10px] ${title.length > 150 ? 'text-brand-red' : 'text-[#555]'}`}>{title.length}/150</span>
        </div>
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="e.g. Senior React Native Engineer for FinTech Migration"
          className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white placeholder-[#555] focus:outline-none focus:border-brand-cyan"
          maxLength={150}
        />
      </div>

      {/* 2. Short Summary */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-end">
          <label className="font-lexend font-bold text-[13px] text-white">Short Project Summary <span className="text-brand-red">*</span></label>
          <span className={`font-lexend text-[10px] ${summary.length > 300 ? 'text-brand-red' : 'text-[#555]'}`}>{summary.length}/300</span>
        </div>
        <textarea
          value={summary}
          onChange={e => setSummary(e.target.value)}
          placeholder="Briefly describe what you need built and the core objective..."
          className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white placeholder-[#555] min-h-[80px] focus:outline-none focus:border-brand-cyan"
          maxLength={300}
        />
      </div>

      {/* 3. Full Description */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-end">
          <label className="font-lexend font-bold text-[13px] text-white">Full Project Description <span className="font-lexend font-normal text-[11px] text-[#A0A0A0]">(optional)</span></label>
          <span className={`font-lexend text-[10px] ${description.length > 5000 ? 'text-brand-red' : 'text-[#555]'}`}>{description.length}/5000</span>
        </div>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Provide full details, responsibilities, architectural needs, etc."
          className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white placeholder-[#555] min-h-[150px] focus:outline-none focus:border-brand-cyan"
          maxLength={5000}
        />
      </div>

      {/* 4. Required Skills */}
      <div className="flex flex-col gap-2">
        <label className="font-lexend font-bold text-[13px] text-white">Required Skills <span className="font-lexend font-normal text-[11px] text-[#A0A0A0]">(optional)</span></label>
        <div className="flex gap-2">
          <input
            type="text"
            value={techInput}
            onChange={(e) => setTechInput(e.target.value)}
            onKeyDown={handleAddTech}
            placeholder="e.g. Next.js, PostgreSQL"
            className="flex-1 bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white placeholder-[#555] focus:outline-none focus:border-brand-cyan"
          />
          <button
            type="button"
            onClick={handleAddTech}
            className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors text-white"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {skills.map(tech => (
              <div key={tech} className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-cyan/10 border border-brand-cyan/20 rounded-lg">
                <span className="font-mono text-[12px] text-brand-cyan">{tech}</span>
                <button type="button" onClick={() => removeTech(tech)} className="text-brand-cyan/60 hover:text-brand-cyan">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Project Deadline */}
      <div className="flex flex-col gap-2">
        <label className="font-lexend font-bold text-[13px] text-white">Project Deadline <span className="font-lexend font-normal text-[11px] text-[#A0A0A0]">(optional)</span></label>
        <input
          type="date"
          value={deadline}
          onChange={e => setDeadline(e.target.value)}
          className="w-full sm:w-1/2 bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white focus:outline-none focus:border-brand-cyan"
        />
      </div>

      {/* 6 & 7. Budget */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <label className="font-lexend font-bold text-[13px] text-white">Budget Type <span className="font-lexend font-normal text-[11px] text-[#A0A0A0]">(optional)</span></label>
          <select
            value={budgetType}
            onChange={e => setBudgetType(e.target.value)}
            className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white focus:outline-none focus:border-brand-cyan"
          >
            <option value="">Select type...</option>
            <option value="hourly">Hourly Rate</option>
            <option value="fixed">Fixed Price</option>
          </select>
        </div>
        
        {budgetType && (
          <div className="flex flex-col gap-2">
            <label className="font-lexend font-bold text-[13px] text-white">Budget Range <span className="font-lexend font-normal text-[11px] text-[#A0A0A0]">(optional)</span></label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={budgetMin}
                onChange={e => setBudgetMin(e.target.value)}
                placeholder="Min"
                className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white focus:outline-none focus:border-brand-cyan"
              />
              <span className="text-[#555]">-</span>
              <input
                type="number"
                value={budgetMax}
                onChange={e => setBudgetMax(e.target.value)}
                placeholder="Max"
                className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-lexend text-[13px] text-white focus:outline-none focus:border-brand-cyan"
              />
            </div>
          </div>
        )}
      </div>

      <div className="pt-6">
        <button
          type="submit"
          disabled={!isFormValid || isSubmitting}
          className={`w-full h-[52px] rounded-xl font-lexend font-medium text-[15px] flex items-center justify-center gap-2 transition-all
            ${isFormValid && !isSubmitting
              ? "bg-brand-cyan hover:bg-brand-cyan/90 text-black shadow-glow-cyan"
              : "bg-white/5 text-[#555555] cursor-not-allowed border border-white/5"
            }
          `}
        >
          {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Posting...</> : "Submit Hiring Post"}
        </button>
      </div>
    </form>
  );
}
