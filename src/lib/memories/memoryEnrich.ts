import type { SupabaseClient } from '@supabase/supabase-js'
import type { MemoryEntry } from '@/types/database'
import type { MemoryWithUrl } from '@/lib/memories/memoryHelpers'
import { attachSignedUrls } from '@/lib/memories/memoryServer'

export async function enrichMemories(
  supabase: SupabaseClient,
  entries: MemoryEntry[],
  authorNames?: Map<string, string | null>
): Promise<MemoryWithUrl[]> {
  if (entries.length === 0) return []

  const ids = entries.map((e) => e.id)
  const [memories, tagsRes, reactionsRes, commentsRes] = await Promise.all([
    attachSignedUrls(supabase, entries, authorNames),
    supabase.from('memory_person_tags').select('memory_id, user_id').in('memory_id', ids),
    supabase.from('memory_reactions').select('memory_id, user_id, emoji').in('memory_id', ids),
    supabase.from('memory_comments').select('memory_id').in('memory_id', ids),
  ])

  const tagUserIds = [...new Set((tagsRes.data ?? []).map((t) => t.user_id))]
  const { data: tagProfiles } = tagUserIds.length
    ? await supabase.from('profiles').select('user_id, full_name').in('user_id', tagUserIds)
    : { data: [] }
  const nameMap = new Map((tagProfiles ?? []).map((p) => [p.user_id, p.full_name]))

  const tagsByMemory = new Map<string, { user_id: string; user_name: string | null }[]>()
  for (const t of tagsRes.data ?? []) {
    if (!tagsByMemory.has(t.memory_id)) tagsByMemory.set(t.memory_id, [])
    tagsByMemory.get(t.memory_id)!.push({ user_id: t.user_id, user_name: nameMap.get(t.user_id) ?? null })
  }

  const reactionsByMemory = new Map<string, Record<string, number>>()
  for (const r of reactionsRes.data ?? []) {
    if (!reactionsByMemory.has(r.memory_id)) reactionsByMemory.set(r.memory_id, {})
    const counts = reactionsByMemory.get(r.memory_id)!
    counts[r.emoji] = (counts[r.emoji] ?? 0) + 1
  }

  const commentCounts = new Map<string, number>()
  for (const c of commentsRes.data ?? []) {
    commentCounts.set(c.memory_id, (commentCounts.get(c.memory_id) ?? 0) + 1)
  }

  return memories.map((m) => ({
    ...m,
    tagged_people: tagsByMemory.get(m.id) ?? [],
    reaction_counts: reactionsByMemory.get(m.id) ?? {},
    comment_count: commentCounts.get(m.id) ?? 0,
  }))
}
