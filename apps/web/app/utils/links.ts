export const REPOSITORY = 'https://github.com/cschweda/omsett'
export const CHANGELOG = `${REPOSITORY}/blob/main/CHANGELOG.md`
export const NOTICES = `${REPOSITORY}/blob/main/THIRD-PARTY-NOTICES.md`
export const SECURITY_MD = `${REPOSITORY}/blob/main/SECURITY.md`
export const REPORT = `${REPOSITORY}/security`

/** The site's pages, in the order both navigations list them. The bar at the top carries only
 *  those marked `top`, so that it stays quiet above the converter; the footer carries all. */
export const pages = [
  { to: '/about', label: 'About', top: true },
  { to: '/trust', label: 'Trust', top: false },
  { to: '/technical', label: 'Technical details', top: false },
  { to: '/whats-new', label: 'What’s new', top: false },
  { to: '/security', label: 'Security', top: false },
  { to: '/settings', label: 'Settings', top: true },
] as const
