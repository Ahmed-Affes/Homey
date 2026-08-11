import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params
  if (!code) {
    return NextResponse.json({ error: 'Code is required' }, { status: 400 })
  }

  try {
    const cleanCode = decodeURIComponent(code).trim()
    const adminSupabase = createAdminClient()

    const { data: household, error } = await adminSupabase
      .from('households')
      .select('*')
      .ilike('invite_code', cleanCode)
      .maybeSingle()

    if (error || !household) {
      return NextResponse.json({ household: null, error: 'Invalid or expired invite code' }, { status: 404 })
    }

    return NextResponse.json({ household }, { status: 200 })
  } catch (err: any) {
    return NextResponse.json({ household: null, error: err.message || 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params
  if (!code) {
    return NextResponse.json({ error: 'Code is required' }, { status: 400 })
  }

  try {
    const serverSupabase = await createClient()
    const { data: { user } } = await serverSupabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const cleanCode = decodeURIComponent(code).trim()
    const adminSupabase = createAdminClient()

    const { data: household, error: houseErr } = await adminSupabase
      .from('households')
      .select('*')
      .ilike('invite_code', cleanCode)
      .maybeSingle()

    if (houseErr || !household) {
      return NextResponse.json({ error: 'Invalid or expired invite code' }, { status: 404 })
    }

    // Check if user is owner or already a member
    if (household.owner_id === user.id) {
      return NextResponse.json({ error: 'You are the owner of this household. You cannot accept an invitation to yourself!' }, { status: 400 })
    }

    const { data: existingMember } = await adminSupabase
      .from('household_members')
      .select('id')
      .eq('household_id', household.id)
      .eq('user_id', user.id)
      .maybeSingle()

    if (existingMember) {
      return NextResponse.json({ error: 'You are already a member of this household!' }, { status: 400 })
    }

    // Join household via Admin Client (bypassing RLS)
    const { error: memberError } = await adminSupabase
      .from('household_members')
      .upsert({
        household_id: household.id,
        user_id: user.id,
        role: 'member',
      }, { onConflict: 'household_id,user_id' })

    if (memberError && !memberError.message.includes('unique constraint')) {
      return NextResponse.json({ error: memberError.message }, { status: 500 })
    }

    const { data: updatedProfile, error: profErr } = await adminSupabase
      .from('profiles')
      .update({ household_id: household.id, role: 'member' })
      .eq('user_id', user.id)
      .select()
      .single()

    const { data: members } = await adminSupabase
      .from('profiles')
      .select('*')
      .eq('household_id', household.id)

    return NextResponse.json({
      success: true,
      household,
      updatedProfile,
      members: members || [],
    }, { status: 200 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to join household' }, { status: 500 })
  }
}
