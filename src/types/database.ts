export type UserRole = 'owner' | 'admin' | 'member' | 'child' | 'guest'
export type TaskPriority = 'low' | 'medium' | 'high'
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'approved'
export type ListType = 'shopping' | 'pantry' | 'custom'
export type MessageType = 'text' | 'image' | 'file' | 'audio' | 'location'
export type ConversationType = 'group' | 'private'

export type PresenceMode = 'online' | 'away' | 'invisible' | 'dnd' | 'sleeping'

export type ProfileGender = 'female' | 'male' | 'other' | 'prefer_not_to_say'

export interface Profile {
  id: string
  user_id: string
  full_name: string
  avatar_url: string | null
  birthday: string | null
  role: UserRole
  household_id: string | null
  role_setup_complete?: boolean
  profile_setup_complete?: boolean
  push_enabled?: boolean
  email_notifications?: boolean
  last_seen_at?: string | null
  presence_mode?: PresenceMode
  gender?: ProfileGender | null
  created_at: string
}

export interface Household {
  id: string
  name: string
  invite_code: string
  owner_id: string | null
  reward_period_type?: 'manual' | 'weekly' | 'biweekly' | 'monthly'
  reward_period_start?: string | null
  created_at: string
}

export interface HouseholdMember {
  id: string
  household_id: string
  user_id: string
  role: UserRole
  joined_at: string
  profile?: Profile
}

export interface Conversation {
  id: string
  household_id: string
  type: ConversationType
  name: string | null
  created_at: string
}

export interface ConversationMember {
  conversation_id: string
  user_id: string
}

export interface Message {
  id: string
  conversation_id: string
  sender_id: string | null
  content: string | null
  type?: MessageType
  message_type?: MessageType
  file_url: string | null
  reply_to: string | null
  deleted_at?: string | null
  created_at: string
  sender_profile?: Profile
  sender?: Profile
}

export type TaskProofType = 'photo' | 'text' | 'none' | 'file' | 'media' | 'audio'
export type TaskCompletionMode = 'any' | 'all'
export type AssigneeStatus = 'pending' | 'in_progress' | 'completed' | 'approved' | 'skipped'

export interface Task {
  id: string
  household_id: string
  title: string
  description: string | null
  created_by: string | null
  due_date: string | null
  priority: TaskPriority
  recurring_rule: string | null
  status: TaskStatus
  points: number
  proof_type?: TaskProofType | null
  completion_mode?: TaskCompletionMode | null
  overdue_at?: string | null
  penalty_applied_at?: string | null
  archived_at?: string | null
  created_at: string
  assignees?: TaskAssignee[]
}

export interface TaskAssignee {
  task_id: string
  user_id: string
  status: AssigneeStatus
  completed_at: string | null
  photo_proof_url: string | null
  completion_note: string | null
  penalty_points?: number
  proof_items?: ProofItem[]
  profile?: Profile
}

export type ProofItem = {
  kind: 'photo' | 'text' | 'note' | 'file' | 'audio'
  content: string
  created_at: string
  file_name?: string
}

export interface Event {
  id: string
  household_id: string
  title: string
  description: string | null
  start_time: string
  end_time: string
  location: string | null
  color: string
  created_by: string | null
  created_at: string
  is_important?: boolean
  event_kind?: 'general' | 'birthday'
  birthday_user_id?: string | null
  participants?: EventParticipant[]
}

export interface EventParticipant {
  event_id: string
  user_id: string
  status?: 'invited' | 'accepted' | 'declined' | string | null
  profile?: Profile
}

export interface List {
  id: string
  household_id: string
  title: string
  type: ListType
  created_by: string | null
  created_at: string
  active_shopper_id?: string | null
  shopping_started_at?: string | null
  items?: ListItem[]
}

export interface ListItem {
  id: string
  list_id: string
  title: string
  quantity: string | null
  is_checked: boolean
  assigned_to: string | null
  claimed_by?: string | null
  claimed_at?: string | null
  category: string | null
  priority?: TaskPriority | null
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  household_id?: string | null
  type?: string | null
  title: string
  body: string | null
  link: string | null
  metadata?: Record<string, unknown> | null
  is_read: boolean
  created_at: string
}

export interface PointsTransaction {
  id: string
  user_id: string
  points: number
  reason: string | null
  created_at: string
}

export interface Reward {
  id: string
  household_id: string
  title: string
  points_cost: number
  created_by: string | null
  created_at: string
}

export interface Document {
  id: string
  household_id: string
  title: string
  file_url: string
  folder: string | null
  expiry_date: string | null
  uploaded_by: string | null
  created_at: string
}

export type MemoryMediaType = 'photo' | 'video' | 'audio'
export type MemoryAlbumType = 'event' | 'year' | 'person' | 'milestone' | 'auto'
export type MemoryAlbumVisibility = 'household' | 'members' | 'password'
export type MemoryReactionEmoji = 'heart' | 'laugh' | 'sad' | 'wow'

export interface MemoryEntry {
  id: string
  household_id: string
  created_by: string
  media_type: MemoryMediaType
  storage_path: string
  title: string | null
  caption: string | null
  story: string | null
  memory_date: string
  is_favorite?: boolean
  latitude: number | null
  longitude: number | null
  location_name: string | null
  search_tags: string[]
  content_hash: string | null
  created_at: string
  updated_at: string
}

export interface MemoryAlbum {
  id: string
  household_id: string
  created_by: string
  name: string
  description: string | null
  album_type: MemoryAlbumType
  cover_memory_id: string | null
  year: number | null
  person_user_id: string | null
  visibility: MemoryAlbumVisibility
  is_milestone: boolean
  milestone_key: string | null
  created_at: string
  updated_at: string
  item_count?: number
  cover_url?: string | null
}

export interface MemoryComment {
  id: string
  memory_id: string
  user_id: string
  body: string
  created_at: string
  author_name?: string | null
}

export interface MemoryReaction {
  memory_id: string
  user_id: string
  emoji: MemoryReactionEmoji
  created_at: string
  author_name?: string | null
}

export interface MemoryPersonTag {
  memory_id: string
  user_id: string
  tagged_by: string | null
  created_at: string
  user_name?: string | null
}
