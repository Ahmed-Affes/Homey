'use client'

import { Suspense } from 'react'
import { LoginForm } from '@/components/auth/LoginForm'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Loader2 } from 'lucide-react'
import { useTranslation } from '@/components/providers/I18nProvider'

export default function LoginPage() {
  const { t } = useTranslation()

  return (
    <AuthLayout title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <Suspense fallback={
        <div className="flex items-center justify-center p-8 text-slate-400 gap-2 font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" /> {t('auth.loadingLogin')}
        </div>
      }>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  )
}
