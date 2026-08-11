'use client'

import { Globe } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'
import { LOCALES } from '@/lib/i18n'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function LanguageSwitcher({ compact }: { compact?: boolean }) {
  const { locale, setLocale } = useTranslation()
  const current = LOCALES.find((l) => l.code === locale)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: 'ghost', size: compact ? 'icon' : 'sm' }),
          'h-9 rounded-lg gap-1.5 text-xs font-medium'
        )}
        aria-label="Change language"
      >
        <Globe className="h-4 w-4 text-indigo-500" />
        {!compact && <span>{current?.native ?? 'EN'}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[140px]">
        {LOCALES.map((l) => (
          <DropdownMenuItem
            key={l.code}
            onClick={() => setLocale(l.code)}
            className={locale === l.code ? 'font-semibold text-indigo-500' : ''}
          >
            {l.native}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
