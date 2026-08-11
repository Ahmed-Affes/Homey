import { en } from './locales/en'
import { fr } from './locales/fr'
import { ar } from './locales/ar'

export type Locale = 'en' | 'fr' | 'ar'

export const LOCALES: { code: Locale; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
]

export const DEFAULT_LOCALE: Locale = 'en'
export const LOCALE_COOKIE = 'homey_locale'

const messages = { en, fr, ar } as const

function getByPath(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.')
  let cur: unknown = obj
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[p]
  }
  return typeof cur === 'string' ? cur : undefined
}

export function translate(
  locale: Locale,
  key: string,
  params?: Record<string, string | number | undefined | null>
): string {
  const template =
    getByPath(messages[locale] as unknown as Record<string, unknown>, key) ??
    getByPath(messages.en as unknown as Record<string, unknown>, key) ??
    key

  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k]
    return v == null ? '' : String(v)
  })
}

/** Notification types use dotted ids (e.g. task.created) — lookup by key, not path. */
export function translateNotificationType(
  locale: Locale,
  type: string,
  params?: Record<string, string | number | undefined | null>
): string {
  const localeTypes = (messages[locale] as typeof en).notifications.types as Record<string, string>
  const enTypes = messages.en.notifications.types as Record<string, string>
  const template = localeTypes[type] ?? enTypes[type] ?? type
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k]
    return v == null ? '' : String(v)
  })
}

export function isRtl(locale: Locale): boolean {
  return locale === 'ar'
}

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'en' || value === 'fr' || value === 'ar'
}
