import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canDeleteContent } from '@/lib/contentPermissions'
import { MEMORY_BUCKET, type MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import type { MemoryEntry, UserRole } from '@/types/database'

const SIGNED_URL_TTL = 60 * 60
const THUMB_TRANSFORM = { width: 480, height: 480, resize: 'cover' as const, quality: 75 }
/** Viewer-sized transform — much faster than downloading multi-MB originals. */
const VIEWER_TRANSFORM = { width: 1920, height: 1920, resize: 'contain' as const, quality: 82 }

function thumbStoragePath(storagePath: string): string {
  const parts = storagePath.split('/')
  const file = parts.pop() ?? storagePath
  return [...parts, 'thumbs', file.replace(/\.[^.]+$/, '.jpg')].join('/')
}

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
  if (entries.length === 0) return []

  const signed = await Promise.all(
    entries.map(async (entry) => {
      const isPhoto = entry.media_type === 'photo'
      const thumbPath = isPhoto ? thumbStoragePath(entry.storage_path) : null

      const [{ data: full, error: fullErr }, { data: display }] = await Promise.all([
        supabase.storage.from(MEMORY_BUCKET).createSignedUrl(entry.storage_path, SIGNED_URL_TTL),
        isPhoto
          ? supabase.storage.from(MEMORY_BUCKET).createSignedUrl(entry.storage_path, SIGNED_URL_TTL, {
              transform: VIEWER_TRANSFORM,
            })
          : Promise.resolve({ data: null, error: null }),
      ])

      if (fullErr || !full?.signedUrl) return null

      let thumbUrl: string | null = null
      if (thumbPath) {
        const { data: thumb } = await supabase.storage
          .from(MEMORY_BUCKET)
          .createSignedUrl(thumbPath, SIGNED_URL_TTL)
        if (thumb?.signedUrl) {
          thumbUrl = thumb.signedUrl
        } else {
          const { data: transformed } = await supabase.storage
            .from(MEMORY_BUCKET)
            .createSignedUrl(entry.storage_path, SIGNED_URL_TTL, { transform: THUMB_TRANSFORM })
          thumbUrl = transformed?.signedUrl ?? full.signedUrl
        }
      }

      const viewerUrl = isPhoto ? (display?.signedUrl ?? full.signedUrl) : full.signedUrl

      return {
        ...entry,
        media_url: viewerUrl,
        thumb_url: thumbUrl ?? (isPhoto ? viewerUrl : full.signedUrl),
        author_name: authorNames?.get(entry.created_by) ?? null,
      }
    })
  )

  return signed.filter((m): m is NonNullable<typeof m> => m !== null) as MemoryWithUrl[]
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
  const thumbPath = thumbStoragePath(path)
  await admin.storage.from(MEMORY_BUCKET).remove([path, thumbPath])
}

export { thumbStoragePath }
