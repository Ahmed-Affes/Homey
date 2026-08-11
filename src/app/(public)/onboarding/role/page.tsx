import { Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { RoleSetupForm } from '@/components/auth/RoleSetupForm'

export default function RoleOnboardingPage() {
  return (
    <AuthLayout
      title="Choose your family role"
      subtitle="One quick step before you join your household hub."
    >
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8 text-muted-foreground gap-2 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-500" /> Loading...
          </div>
        }
      >
        <RoleSetupForm />
      </Suspense>
    </AuthLayout>
  )
}
