import type { MemoryMediaType } from '@/types/database'

export type GoogleImportSource = {
  mediaItemId: string
  mimeType: string
  fileName: string
}

export type ImportReviewItem = {
  id: string
  file: File | null
  thumbFile: File | null
  preview: string | null
  googleSource?: GoogleImportSource
  mediaType: MemoryMediaType
  memoryDate: string
  title: string
  caption: string
  story: string
  locationName: string
  latitude?: number | null
  longitude?: number | null
  tags: string
  taggedUserIds: string[]
  hasLocation: boolean
}
