// ─────────────────────────────────────────────────────────────────────────────
// hooks/useDebounce.ts
//
// Generic debounce hook. Returns a debounced copy of `value` that only
// updates after `delay` ms of no changes. Works with any type T.
//
// Usage:
//   const debouncedQuery = useDebounce(searchQuery, 300)
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect } from 'react'

/**
 * Returns a debounced copy of `value` that only updates after `delay` ms
 * of stability. The returned value matches `value` immediately on the
 * first render (no initial delay).
 *
 * @param value - The reactive value to debounce.
 * @param delay - Debounce delay in milliseconds. Defaults to 300ms.
 */
export function useDebounce<T>(value: T, delay: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    return () => {
      clearTimeout(timer)
    }
  }, [value, delay])

  return debouncedValue
}

