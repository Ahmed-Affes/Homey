import type { SupabaseClient } from '@supabase/supabase-js'
import { compressImageFile } from '@/lib/tasks/imageCompress'

function extFromMime(mime: string): string {
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg'
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  if (mime.includes('mp4')) return 'mp4'
  if (mime.includes('mpeg')) return 'mp3'
  if (mime.includes('ogg')) return 'ogg'
  return 'webm'
}

export async function uploadChatMedia(
  supabase: SupabaseClient,
  householdId: string,
  conversationId: string,
  file: File | Blob,
  mimeType: string
): Promise<string> {
  const ext = file instanceof File && file.name.includes('.')
    ? file.name.split('.').pop() || extFromMime(mimeType)
    : extFromMime(mimeType)
  const path = `${householdId}/${conversationId}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from('chat-media').upload(path, file, {
    contentType: mimeType,
    upsert: false,
  })
  if (error) throw error

  const { data } = supabase.storage.from('chat-media').getPublicUrl(path)
  return data.publicUrl
}

export async function uploadChatImage(
  supabase: SupabaseClient,
  householdId: string,
  conversationId: string,
  file: File
): Promise<string> {
  const compressed = await compressImageFile(file, 1600, 0.85)
  return uploadChatMedia(supabase, householdId, conversationId, compressed, compressed.type || 'image/jpeg')
}

export async function uploadChatAudio(
  supabase: SupabaseClient,
  householdId: string,
  conversationId: string,
  blob: Blob
): Promise<string> {
  const mime = blob.type || 'audio/webm'
  return uploadChatMedia(supabase, householdId, conversationId, blob, mime)
}
