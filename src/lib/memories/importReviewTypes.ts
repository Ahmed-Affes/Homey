import type { MemoryMediaType } from '@/types/database'

export type ImportReviewItem = {
  id: string
  file: File
  thumbFile: File | null
  preview: string | null
  mediaType: MemoryMediaType
  memoryDate: string
  title: string
  caption: string
  story: string
  locationName: string
  tags: string
  taggedUserIds: string[]
  hasLocation: boolean
}
