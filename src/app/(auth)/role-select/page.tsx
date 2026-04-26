"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Code2, Briefcase, Check, Lock, ChevronRight } from "lucide-react";

type RoleType = "developer" | "client" | null;

export default function RoleSelectPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<RoleType>(null);

  const handleContinue = () => {
    if (!selectedRole) return;
    router.push(`/sign-up?role=${selectedRole}`);
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 300, damping: 24 } as any,
    },
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center py-12 px-4 sm:px-6 relative overflow-hidden bg-transparent">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="w-full max-w-[900px] flex flex-col items-center z-10"
      >
        {/* LOGO */}
        <motion.div variants={itemVariants} className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-brand-cyan/20 border border-brand-cyan/40 flex items-center justify-center shadow-glow-cyan">
            <span className="text-brand-cyan font-orbitron font-bold text-xl">N</span>
          </div>
          <span className="text-brand-cyan font-lexend font-bold text-2xl tracking-wide">
            NEBULA
          </span>
        </motion.div>

        {/* HEADINGS */}
        <motion.div variants={itemVariants} className="text-center mb-10 sm:mb-12">
          <h1 className="font-lexend font-bold text-white text-[32px] sm:text-[40px] lg:text-[48px] leading-tight mb-3">
            Welcome to NEBULA
          </h1>
          <p className="font-mona text-[#A0A0A0] text-[15px] sm:text-[18px]">
            Tell us how you&apos;ll use NEBULA
          </p>
        </motion.div>

        {/* ROLE CARDS */}
        <motion.div
          variants={itemVariants}
          className="flex flex-col lg:flex-row items-center lg:justify-center gap-4 sm:gap-5 md:gap-8 lg:gap-12 w-full mb-12"
        >
          {/* DEVELOPER CARD */}
          <div
            onClick={() => setSelectedRole("developer")}
            className={`relative w-full lg:w-[420px] rounded-2xl p-6 sm:p-8 cursor-pointer transition-all duration-300 ${
              selectedRole === "developer"
                ? "border-2 border-brand-cyan shadow-[0_0_60px_rgba(0,212,255,0.20)]"
                : "border border-brand-cyan/25 hover:border-brand-cyan/60 hover:shadow-[0_0_40px_rgba(0,212,255,0.12)] hover:-translate-y-1 bg-shiny-card"
            }`}
            style={
              selectedRole === "developer"
                ? {
                    background: "linear-gradient(145deg, #0A1A20, #000, #0A1515)",
                  }
                : {}
            }
          >
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-brand-cyan/10 flex items-center justify-center mb-6 shadow-glow-cyan border border-brand-cyan/30">
                <Code2 className="w-8 h-8 text-brand-cyan" />
              </div>
              <h2 className="font-lexend font-bold text-2xl text-white mb-6">I am a Developer</h2>

              <ul className="w-full space-y-3 mb-8">
                {[
                  "Upload projects & showcase work",
                  "Send & receive collaboration requests",
                  "Build teams and workspaces",
                  "Browse & apply to client jobs",
                  "Post opinions & engage community",
                  "Encrypted team chat",
                ].map((feature, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className="mt-1">
                      <Check className="w-3.5 h-3.5 text-brand-cyan" strokeWidth={3} />
                    </div>
                    <span className="font-mona text-sm text-white">{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-4 border-t border-white/5 w-full text-center">
                <span className="font-mono text-[11px] text-[#555555]">
                  Best for: Developers, Designers, Engineers
                </span>
              </div>
            </div>
          </div>

          {/* CLIENT CARD */}
          <div
            onClick={() => setSelectedRole("client")}
            className={`relative w-full lg:w-[420px] rounded-2xl p-6 sm:p-8 cursor-pointer transition-all duration-300 ${
              selectedRole === "client"
                ? "border-2 border-brand-purple shadow-[0_0_60px_rgba(123,47,255,0.20)]"
                : "border border-brand-purple/25 hover:border-brand-purple/60 hover:shadow-[0_0_40px_rgba(123,47,255,0.12)] hover:-translate-y-1 bg-shiny-card"
            }`}
            style={
              selectedRole === "client"
                ? {
                    background: "linear-gradient(145deg, #150A20, #000, #100A15)",
                  }
                : {}
            }
          >
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-brand-purple/10 flex items-center justify-center mb-6 shadow-glow-purple border border-brand-purple/30">
                <Briefcase className="w-8 h-8 text-brand-purple" />
              </div>
              <h2 className="font-lexend font-bold text-2xl text-white mb-6">I am a Client</h2>

              <ul className="w-full space-y-3 mb-8">
                {[
                  "Post hiring opportunities",
                  "Receive & filter proposals with AI",
                  "Build dedicated project teams",
                  "View developer profiles & projects",
                  "Manage active projects",
                  "Secure collaboration workspace",
                ].map((feature, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <div className="mt-1">
                      <Check className="w-3.5 h-3.5 text-brand-purple" strokeWidth={3} />
                    </div>
                    <span className="font-mona text-sm text-white">{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-4 border-t border-white/5 w-full text-center">
                <span className="font-mono text-[11px] text-[#555555]">
                  Best for: Companies, Startups, Founders, Product Managers
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* CONTINUE BUTTON */}
        <motion.div variants={itemVariants} className="w-full flex flex-col items-center">
          <motion.button
            whileHover={selectedRole ? { scale: 1.02 } : {}}
            whileTap={selectedRole ? { scale: 0.98 } : {}}
            onClick={handleContinue}
            disabled={!selectedRole}
            className={`w-full sm:w-[320px] h-[52px] rounded-lg font-lexend font-medium text-base text-white flex items-center justify-center gap-2 transition-all duration-300 ${
              selectedRole
                ? "bg-brand-purple/20 border border-brand-purple shadow-glow-purple hover:bg-brand-purple/30"
                : "bg-white/5 border border-white/10 opacity-40 cursor-not-allowed"
            }`}
          >
            {selectedRole === "developer"
              ? "Continue as Developer"
              : selectedRole === "client"
              ? "Continue as Client"
              : "Select a Role"}
            <ChevronRight className="w-4 h-4" />
          </motion.button>

          {/* WARNING NOTE */}
          <div className="flex items-center gap-1.5 mt-4 text-[#444444]">
            <Lock className="w-3 h-3" />
            <span className="font-mona text-[12px]">
              Your role cannot be changed after registration
            </span>
          </div>

          {/* SIGN IN LINK */}
          <div className="mt-8 flex items-center gap-2 font-mona text-sm">
            <span className="text-[#555555]">Already have an account?</span>
            <Link
              href="/sign-in"
              className="text-brand-cyan hover:text-brand-cyan/80 transition-colors flex items-center gap-1"
            >
              Sign In <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
