import type { ListItem } from '@/types/database'

export type ListItemFilter = 'all' | 'mine' | 'open' | 'done' | 'available' | 'being_bought' | 'my_cart'

export function listItemProgress(items: ListItem[] | undefined) {
  const list = items ?? []
  return {
    total: list.length,
    done: list.filter((i) => i.is_checked).length,
    open: list.filter((i) => !i.is_checked).length,
  }
}

export function memberListProgress(items: ListItem[], userId: string) {
  const mine = items.filter((i) => i.assigned_to === userId || i.claimed_by === userId)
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
      return item.assigned_to === userId
    }
    if (filter === 'open') return !item.is_checked
    if (filter === 'done') return item.is_checked
    if (filter === 'available') return !item.is_checked && !item.claimed_by
    if (filter === 'being_bought') return !item.is_checked && !!item.claimed_by && item.claimed_by !== userId
    if (filter === 'my_cart') return !item.is_checked && item.claimed_by === userId
    return true
  })
}

export function listFilterCounts(items: ListItem[], userId: string | undefined) {
  const mine = userId ? items.filter((i) => i.assigned_to === userId) : []
  const open = items.filter((i) => !i.is_checked)
  return {
    all: items.length,
    mine: mine.length,
    open: open.length,
    done: items.filter((i) => i.is_checked).length,
    myOpen: mine.filter((i) => !i.is_checked).length,
    available: open.filter((i) => !i.claimed_by).length,
    being_bought: userId ? open.filter((i) => i.claimed_by && i.claimed_by !== userId).length : 0,
    my_cart: userId ? open.filter((i) => i.claimed_by === userId).length : 0,
  }
}

export function isListItemForUser(item: ListItem, userId: string | undefined) {
  if (!userId) return false
  return item.assigned_to === userId || item.claimed_by === userId
}

export function isClaimedByOther(item: ListItem, userId: string | undefined) {
  return !!item.claimed_by && item.claimed_by !== userId
}

export function canClaimListItem(item: ListItem, userId: string | undefined) {
  if (!userId || item.is_checked) return false
  if (!item.claimed_by) return true
  return item.claimed_by === userId
}

export function findDuplicateItem(items: ListItem[], title: string) {
  const normalized = title.trim().toLowerCase()
  return items.find((i) => !i.is_checked && i.title.trim().toLowerCase() === normalized)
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
  if (item.claimed_by && item.claimed_by !== userId) {
    if (role === 'owner' || role === 'admin') return true
    return false
  }
  if (item.assigned_to === userId) return true
  if (listCreatedBy === userId) return true
  if (role === 'owner' || role === 'admin') return true
  if (!item.assigned_to && !item.claimed_by) return true
  if (item.claimed_by === userId) return true
  return false
}
