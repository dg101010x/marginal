'use client'

import { useEffect } from 'react'

/**
 * Safety net: if Supabase falls back to the Site URL (a redirect URL missing from the allowlist), the sign-in
 * code lands on "/" and the landing page would ignore it. Hand it to /auth/callback, which finishes sign-in.
 * Client-side so the landing page stays static.
 */
export function AuthCodeForward() {
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    if (query.has('code') || query.has('error_description')) {
      window.location.replace(`/auth/callback${window.location.search}${window.location.hash}`)
    }
  }, [])
  return null
}
