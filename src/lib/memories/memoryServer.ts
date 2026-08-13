import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canDeleteContent } from '@/lib/contentPermissions'
import { MEMORY_BUCKET, type MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import type { MemoryEntry, UserRole } from '@/types/database'

const SIGNED_URL_TTL = 60 * 60

export async function getMemoryAuthContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('user_id, full_name, household_id, role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile?.household_id) return null
  return { supabase, user, profile }
}

export async function attachSignedUrls(
  supabase: Awaited<ReturnType<typeof createClient>>,
  entries: MemoryEntry[],
  authorNames?: Map<string, string | null>
): Promise<MemoryWithUrl[]> {
  const result: MemoryWithUrl[] = []
  for (const entry of entries) {
    const { data, error } = await supabase.storage
      .from(MEMORY_BUCKET)
      .createSignedUrl(entry.storage_path, SIGNED_URL_TTL)
    if (error || !data?.signedUrl) continue
    result.push({
      ...entry,
      media_url: data.signedUrl,
      author_name: authorNames?.get(entry.created_by) ?? null,
    })
  }
  return result
}

export function canManageMemory(
  entry: Pick<MemoryEntry, 'created_by'>,
  userId: string,
  role: UserRole | string | null | undefined
) {
  return canDeleteContent(entry.created_by, userId, role)
}

export async function deleteMemoryStorage(path: string) {
  const admin = createAdminClient()
  await admin.storage.from(MEMORY_BUCKET).remove([path])
}
