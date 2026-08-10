import { Suspense } from 'react'
import { RegisterForm } from '@/components/auth/RegisterForm'
import { Loader2 } from 'lucide-react'

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <Suspense fallback={
        <div className="flex items-center gap-2 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading registration...
        </div>
      }>
        <RegisterForm />
      </Suspense>
    </div>
  )
}
