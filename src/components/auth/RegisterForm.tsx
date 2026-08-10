'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Home, Loader2, Mail, Lock, User } from 'lucide-react'
import { UserRole } from '@/types/database'

export function RegisterForm() {
  const router = useRouter()
  const supabase = createClient()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('member')
  const [loading, setLoading] = useState(false)

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (error) {
        toast.error(error.message)
      } else {
        toast.success('Account created! Welcome to Homey.')
        router.push('/dashboard')
        router.refresh()
      }
    } catch (err: any) {
      toast.error(err.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignUp = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        },
      })
      if (error) toast.error(error.message)
    } catch (err: any) {
      toast.error(err.message || 'Google OAuth failed')
    }
  }

  return (
    <Card className="w-full max-w-md clay-card text-slate-100 shadow-2xl rounded-3xl">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center clay-badge shadow-indigo-500/30">
          <Home className="h-6 w-6 text-white" />
        </div>
        <CardTitle className="text-2xl font-extrabold text-white">Create Family Account</CardTitle>
        <CardDescription className="text-slate-400 text-xs font-medium">
          Join or start your family management hub
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button
          variant="outline"
          onClick={handleGoogleSignUp}
          className="w-full border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-200 h-11 rounded-xl font-bold flex items-center justify-center gap-2"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="currentColor"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="currentColor"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="currentColor"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          Continue with Google
        </Button>

        <div className="relative flex items-center justify-center my-4">
          <div className="border-t border-slate-800 w-full" />
          <span className="bg-slate-900 px-3 text-[11px] uppercase font-bold text-slate-500">Or email</span>
          <div className="border-t border-slate-800 w-full" />
        </div>

        <form onSubmit={handleRegister} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs text-slate-300 font-semibold">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                type="text"
                required
                placeholder="Alex Morgan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-9 bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 rounded-xl font-medium"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-300 font-semibold">Email Address</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                type="email"
                required
                placeholder="alex@family.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9 bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 rounded-xl font-medium"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-300 font-semibold">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                type="password"
                required
                placeholder="Minimum 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 rounded-xl font-medium"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-300 font-semibold">Household Role</Label>
            <Select value={role} onValueChange={(val) => val && setRole(val as UserRole)}>
              <SelectTrigger className="bg-slate-950 border-slate-800 text-white rounded-xl font-medium">
                <SelectValue placeholder="Select your role" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-800 text-white font-medium">
                <SelectItem value="owner">Owner (Household Admin)</SelectItem>
                <SelectItem value="admin">Parent / Admin</SelectItem>
                <SelectItem value="member">Adult / Member</SelectItem>
                <SelectItem value="child">Child / Teen</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 clay-btn-primary text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 mt-2"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Get Started'}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-slate-800/80 py-4 text-xs text-slate-400 font-medium">
        Already have an account?{' '}
        <Link href="/login" className="text-indigo-400 font-bold hover:underline ml-1">
          Sign In
        </Link>
      </CardFooter>
    </Card>
  )
}
