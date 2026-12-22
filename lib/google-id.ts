/**
 * Google Identity Services (GIS) helpers for "Sign in with Google" on our own origin.
 *
 * Why: the redirect flow (supabase.auth.signInWithOAuth) sends Google a redirect URI on
 * <project>.supabase.co, so Google's account chooser says "to continue to <project>.supabase.co".
 * With GIS, Google issues an ID token straight to this page and the chooser names our site instead.
 * The token is then exchanged with supabase.auth.signInWithIdToken. No paid Supabase custom domain needed.
 *
 * Nonce contract (Supabase docs, "Google pre-built"): Google gets SHA-256(raw) as lowercase hex;
 * Supabase gets the raw value, hashes it the same way and compares it with the token's nonce claim.
 */

export const GIS_SRC = 'https://accounts.google.com/gsi/client'

/** Public OAuth web client ID. Empty when not configured, which keeps the redirect flow. */
export function googleClientId(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? ''
}

/** Lowercase hex SHA-256 of the UTF-8 bytes of `value`. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** A fresh nonce pair: `raw` goes to Supabase, `hashed` goes to Google. */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const raw = btoa(String.fromCharCode(...bytes))
  return { raw, hashed: await sha256Hex(raw) }
}

type CredentialResponse = { credential?: string }

export type GoogleId = {
  initialize(config: {
    client_id: string
    callback: (response: CredentialResponse) => void
    nonce?: string
    ux_mode?: 'popup' | 'redirect'
    context?: 'signin' | 'signup' | 'use'
    itp_support?: boolean
    use_fedcm_for_prompt?: boolean
    auto_select?: boolean
  }): void
  renderButton(
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon'
      theme?: 'outline' | 'filled_blue' | 'filled_black'
      size?: 'large' | 'medium' | 'small'
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
      shape?: 'rectangular' | 'pill' | 'circle' | 'square'
      logo_alignment?: 'left' | 'center'
      width?: number
    },
  ): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } }
  }
}

let loading: Promise<GoogleId> | null = null

/** Loads the GIS script once. Rejects (and allows a retry) if it is blocked or times out. */
export function loadGoogleId(timeoutMs = 8000): Promise<GoogleId> {
  if (typeof window === 'undefined') return Promise.reject(new Error('GIS needs a browser'))
  const ready = window.google?.accounts?.id
  if (ready) return Promise.resolve(ready)
  if (loading) return loading

  loading = new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.defer = true
    const timer = window.setTimeout(() => fail(new Error('GIS load timed out')), timeoutMs)
    function fail(error: Error) {
      window.clearTimeout(timer)
      script.remove()
      loading = null
      reject(error)
    }
    script.onload = () => {
      window.clearTimeout(timer)
      const id = window.google?.accounts?.id
      if (id) resolve(id)
      else fail(new Error('GIS loaded without google.accounts.id'))
    }
    script.onerror = () => fail(new Error('GIS script blocked or offline'))
    document.head.appendChild(script)
  })
  return loading
}

/** Width for the rendered button: GIS accepts 200 to 400 px. */
export function buttonWidth(containerPx: number): number {
  return Math.max(200, Math.min(400, Math.floor(containerPx)))
}
