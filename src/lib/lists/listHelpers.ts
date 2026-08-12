import type { ListItem } from '@/types/database'

export type ListItemFilter = 'all' | 'mine' | 'open' | 'done'

export function listItemProgress(items: ListItem[] | undefined) {
  const list = items ?? []
  return {
    total: list.length,
    done: list.filter((i) => i.is_checked).length,
    open: list.filter((i) => !i.is_checked).length,
  }
}

export function memberListProgress(items: ListItem[], userId: string) {
  const mine = items.filter((i) => i.assigned_to === userId)
  const done = mine.filter((i) => i.is_checked).length
  return { total: mine.length, done, open: mine.length - done }
}

export function filterListItems(
  items: ListItem[],
  userId: string | undefined,
  filter: ListItemFilter,
  search = ''
) {
  const q = search.toLowerCase()
  return items.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(q) ||
      (item.category?.toLowerCase().includes(q) ?? false)
    if (!matchesSearch) return false

    if (filter === 'mine') {
      if (!userId) return false
      return item.assigned_to === userId || (!item.assigned_to && false)
    }
    if (filter === 'open') return !item.is_checked
    if (filter === 'done') return item.is_checked
    return true
  })
}

export function listFilterCounts(items: ListItem[], userId: string | undefined) {
  const mine = userId ? items.filter((i) => i.assigned_to === userId) : []
  return {
    all: items.length,
    mine: mine.length,
    open: items.filter((i) => !i.is_checked).length,
    done: items.filter((i) => i.is_checked).length,
    myOpen: mine.filter((i) => !i.is_checked).length,
  }
}

export function isListItemForUser(item: ListItem, userId: string | undefined) {
  if (!userId) return false
  return item.assigned_to === userId
}

export function listCategories(items: ListItem[]): string[] {
  const cats = new Set(items.map((i) => i.category || 'Other'))
  return Array.from(cats).sort((a, b) => a.localeCompare(b))
}

export function groupListItemsByCategory(items: ListItem[]): [string, ListItem[]][] {
  const groups = new Map<string, ListItem[]>()
  for (const item of items) {
    const cat = item.category || 'Other'
    if (!groups.has(cat)) groups.set(cat, [])
    groups.get(cat)!.push(item)
  }
  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b))
}

export function canToggleListItem(
  item: ListItem,
  userId: string | undefined,
  listCreatedBy: string | null | undefined,
  role: string | null | undefined
) {
  if (!userId) return false
  if (item.assigned_to === userId) return true
  if (listCreatedBy === userId) return true
  if (role === 'owner' || role === 'admin') return true
  if (!item.assigned_to) return true
  return false
}
