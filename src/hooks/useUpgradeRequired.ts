'use client'

import { useState, useEffect, useCallback } from 'react'

export type UpgradeTriggerType = '24h_cycle' | 'collab_limit' | 'project_limit' | 'save_profile_attempt' | 'home_page_cta'

export function useUpgradeRequired() {
  const [showUpgradePopup, setShowUpgradePopup] = useState(false)
  const [upgradeTrigger, setUpgradeTrigger] = useState<UpgradeTriggerType | null>(null)

  useEffect(() => {
    // Listener for custom events dispatched by TanStack Query error handler
    // (configured in src/providers/QueryProvider.tsx)
    const handleUpgradeTrigger = (event: Event) => {
      const customEvent = event as CustomEvent<UpgradeTriggerType>
      setUpgradeTrigger(customEvent.detail)
      setShowUpgradePopup(true)
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('DEVOCEAN-upgrade-trigger', handleUpgradeTrigger)
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('DEVOCEAN-upgrade-trigger', handleUpgradeTrigger)
      }
    }
  }, [])

  // Programmatic method to trigger the popup from any component/hook manually
  const triggerUpgrade = useCallback((triggerType: UpgradeTriggerType) => {
    setUpgradeTrigger(triggerType)
    setShowUpgradePopup(true)
  }, [])

  return {
    showUpgradePopup,
    setShowUpgradePopup,
    upgradeTrigger,
    setUpgradeTrigger,
    triggerUpgrade,
  }
}

