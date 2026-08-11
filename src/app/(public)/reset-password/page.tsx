import { AuthLayout } from '@/components/auth/AuthLayout'
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm'

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter your new password below. You'll be signed in automatically."
    >
      <ResetPasswordForm />
    </AuthLayout>
  )
}
