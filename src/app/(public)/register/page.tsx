'use client'

import { Suspense } from 'react'
import { RegisterForm } from '@/components/auth/RegisterForm'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Loader2 } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'

export default function RegisterPage() {
  const { t } = useTranslation()

  return (
    <AuthLayout
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      scrollForm
    >
      <Suspense fallback={
        <div className="flex items-center justify-center p-8 text-slate-400 gap-2 font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" /> {t('common.loading')}
        </div>
      }>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  )
}
