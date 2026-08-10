import { Suspense } from 'react'
import { LoginForm } from '@/components/auth/LoginForm'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Loader2 } from 'lucide-react'

export default function LoginPage() {
  return (
    <AuthLayout
      title="Welcome back to Homey"
      subtitle="Sign in to your household operating system"
    >
      <Suspense fallback={
        <div className="flex items-center justify-center p-8 text-slate-400 gap-2 font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" /> Loading Homey login...
        </div>
      }>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  )
}
