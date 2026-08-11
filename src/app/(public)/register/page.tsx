import { Suspense } from 'react'
import { RegisterForm } from '@/components/auth/RegisterForm'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Loader2 } from 'lucide-react'

export default function RegisterPage() {
  return (
    <AuthLayout
      title="Join Your Family Hub"
      subtitle="Create an account to start or join a household"
      scrollForm
    >
      <Suspense fallback={
        <div className="flex items-center justify-center p-8 text-slate-400 gap-2 font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" /> Loading registration...
        </div>
      }>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  )
}
