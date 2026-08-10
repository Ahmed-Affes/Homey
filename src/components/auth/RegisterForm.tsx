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

  return (
    <Card className="w-full max-w-md bg-slate-900/90 border-slate-800 text-slate-100 shadow-2xl backdrop-blur-xl rounded-2xl">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
          <Home className="h-6 w-6 text-white" />
        </div>
        <CardTitle className="text-2xl font-extrabold text-white">Create Family Account</CardTitle>
        <CardDescription className="text-slate-400 text-xs">
          Join or start your family management hub
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleRegister} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                type="text"
                required
                placeholder="Alex Morgan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-9 bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Email Address</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                type="email"
                required
                placeholder="alex@family.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9 bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <Input
                type="password"
                required
                placeholder="Minimum 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Household Role</Label>
            <Select value={role} onValueChange={(val) => val && setRole(val as UserRole)}>
              <SelectTrigger className="bg-slate-950 border-slate-800 text-white rounded-xl">
                <SelectValue placeholder="Select your role" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-800 text-white">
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
            className="w-full h-11 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/30 mt-2"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Get Started'}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-slate-800/80 py-4 text-xs text-slate-400">
        Already have an account?{' '}
        <Link href="/login" className="text-indigo-400 font-semibold hover:underline ml-1">
          Sign In
        </Link>
      </CardFooter>
    </Card>
  )
}
