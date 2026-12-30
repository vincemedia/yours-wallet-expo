import { MARK_PATHS } from '@/assets/yours/logo-paths'

export const BRAND_NAME = 'Yours Wallet'

/** Ink, muted text, hairlines and the soft panel, matching the app's light theme. */
export const BRAND_COLORS = {
  ink: '#141414',
  muted: '#6B6B6B',
  hairline: '#E4E4E4',
  panel: '#F4F4F4',
  paper: '#FFFFFF'
} as const

export const BRAND_FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`
export const BRAND_MONO_STACK = `"SF Mono", ui-monospace, Menlo, "Roboto Mono", Consolas, "Courier New", monospace`

/** The app icon as an SVG string, `size` px square. */
export function brandMarkSvg(size = 40): string {
  const leaves = MARK_PATHS.map(d => `<path d="${d}" fill="url(#yours-ink)"/>`).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 300 300" role="img" aria-label="${BRAND_NAME}">` +
    '<defs><linearGradient id="yours-ink" x2="1" y2="1"><stop stop-color="#A1FF8B"/><stop offset="1" stop-color="#34D399"/></linearGradient></defs>' +
    `<rect width="300" height="300" rx="66" fill="#010101"/><g transform="translate(76 42)">${leaves}</g></svg>`
  )
}
