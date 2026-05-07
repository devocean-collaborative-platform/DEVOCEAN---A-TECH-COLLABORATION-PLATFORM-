'use client'

import React from 'react'
import { useTheme } from 'next-themes'
import { Moon, Sun, Monitor, Check } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

const SettingsAppearanceForm = () => {
  const { theme, setTheme } = useTheme()

  const THEMES = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ]

  return (
    <div className="neumorphic-container p-4 md:p-6 lg:p-8 space-y-8">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-1">Appearance</h2>
        <p className="text-muted-foreground text-sm">Customize how DEVOCEAN looks on your device.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {THEMES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTheme(id)}
            className={cn(
              "relative flex flex-col items-center gap-4 p-6 rounded-2xl transition-all border group",
              theme === id
                ? "bg-[var(--card-bg)] border-brand-purple shadow-[4px_4px_12px_rgba(0,0,0,0.1)] dark:shadow-[4px_4px_12px_rgba(0,0,0,0.5)]"
                : "bg-transparent border-[var(--card-border)] hover:bg-[var(--card-bg)]"
            )}
          >
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center transition-colors",
              theme === id ? "bg-brand-purple text-white" : "bg-[var(--sidebar-bg)] text-muted-foreground group-hover:text-foreground"
            )}>
              <Icon className="w-6 h-6" />
            </div>
            
            <div className="text-center">
              <span className={cn(
                "text-sm font-bold block",
                theme === id ? "text-foreground" : "text-muted-foreground"
              )}>
                {label}
              </span>
            </div>

            {theme === id && (
              <div className="absolute top-3 right-3 w-5 h-5 bg-brand-purple rounded-full flex items-center justify-center border-2 border-[var(--card-bg)]">
                <Check className="w-3 h-3 text-white" />
              </div>
            )}
          </button>
        ))}
      </div>

      <div className="p-4 rounded-xl bg-[var(--sidebar-bg)] border border-[var(--card-border)]">
        <p className="text-xs text-muted-foreground leading-relaxed">
          <strong className="text-foreground">Note:</strong> Selecting "System" will automatically switch between light and dark modes based on your operating system settings.
        </p>
      </div>
    </div>
  )
}

export default SettingsAppearanceForm

