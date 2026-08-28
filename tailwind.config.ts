import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        lexend: ["var(--font-lexend)", "sans-serif"],
        mona: ["var(--font-mona)", "sans-serif"],
        manrope: ["var(--font-manrope)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
        orbitron: ["var(--font-orbitron)", "sans-serif"],
        michroma: ["var(--font-michroma)", "sans-serif"],
        openSans: ["var(--font-open-sans)", "sans-serif"],
      },
      colors: {
        background: "#000000",
        foreground: "#FFFFFF",
        brand: {
          cyan: "#00D4FF",
          purple: "#7B2FFF",
          electricBlue: "#3B82F6",
          green: "#22C55E",
          amber: "#F59E0B",
          red: "#EF4444",
        },
        surface: {
          dark: "#0A0A0A",
          darker: "#050505",
          highlight: "rgba(255,255,255,0.06)",
        },
        domain: {
          frontend: "#3B82F6",
          backend: "#22C55E",
          fullstack: "#6366F1",
          uiux: "#8B5CF6",
          mobile: "#F97316",
          cloud: "#0EA5E9",
          devops: "#84CC16",
          cybersec: "#EF4444",
          datascience: "#14B8A6",
          dataeng: "#F59E0B",
          ai: "#7C3AED",
          ml: "#7C3AED",
          genai: "#7B2FFF",
          agentic: "#EC4899",
          sysdesign: "#3B82F6",
          distributed: "#6366F1",
          iot: "#22C55E",
          game: "#10B981",
          appdev: "#8B5CF6",
          webdev: "#3B82F6",
          blockchain: "#F59E0B",
          arvr: "#EC4899",
          robotics: "#EF4444",
          embedded: "#F97316",
          cv: "#0EA5E9",
          nlp: "#7C3AED",
          mlops: "#84CC16",
        },
      },
      backgroundImage: {
        "shiny-btn": "linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 100%)",
        "shiny-card": "linear-gradient(145deg, #1A1A1A, #0A0A0A, #111111)",
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "conic-glow": "conic-gradient(from 0deg at 50% 50%, #00D4FF 0%, transparent 20%, transparent 80%, #00D4FF 100%)",
      },
      boxShadow: {
        "shiny-card": "inset 0 1px 0 0 rgba(255, 255, 255, 0.05), inset 0 0 0 1px rgba(255, 255, 255, 0.05), 0 10px 15px -3px rgba(0, 0, 0, 0.5)",
        "shiny-btn": "inset 0 1px 0 0 rgba(255, 255, 255, 0.15), 0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        "glow-cyan": "0 0 20px -5px rgba(0, 212, 255, 0.4)",
        "glow-cyan-intense": "0 0 40px -10px rgba(0, 212, 255, 0.6)",
        "glow-purple": "0 0 20px -5px rgba(123, 47, 255, 0.4)",
        "glow-accent": "0 0 20px -5px var(--tw-shadow-color)",
      },
      keyframes: {
        blobDrift: {
          "0%, 100%": { transform: "translate(0px, 0px) scale(1)" },
          "33%": { transform: "translate(30px, -50px) scale(1.1)" },
          "66%": { transform: "translate(-20px, 20px) scale(0.9)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "0% 0%" },
          "100%": { backgroundPosition: "200% 0%" },
        },
        shimmerSlide: {
          "100%": { transform: "translateX(100%)" },
        },
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseGlow: {
          "0%, 100%": { opacity: "1", transform: "scale(1)", filter: "brightness(100%)" },
          "50%": { opacity: "0.85", transform: "scale(1.05)", filter: "brightness(130%)" },
        },
        floatBadge: {
          "0%, 100%": { transform: "translateY(0px) rotate(0deg)" },
          "50%": { transform: "translateY(-10px) rotate(2deg)" },
        },
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        marquee2: {
          "0%": { transform: "translateX(-50%)" },
          "100%": { transform: "translateX(0%)" },
        },
        marqueeVertical: {
          "0%": { transform: "translateY(0%)" },
          "100%": { transform: "translateY(-50%)" },
        },
      },
      animation: {
        "blob-drift": "blobDrift 15s ease-in-out infinite",
        "shimmer": "shimmer 3s linear infinite",
        "shimmer-slide": "shimmerSlide 2s infinite",
        "fade-up": "fadeUp 0.8s ease-out forwards",
        "pulse-glow": "pulseGlow 2.5s ease-in-out infinite",
        "float-badge": "floatBadge 6s ease-in-out infinite",
        "spin-slow": "spin 8s linear infinite",
        "marquee": "marquee 40s linear infinite",
        "marquee2": "marquee2 40s linear infinite",
        "marquee-vertical": "marqueeVertical 40s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
