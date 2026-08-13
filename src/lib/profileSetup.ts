import type { Profile, ProfileGender } from '@/types/database'

const GENDERS: ProfileGender[] = ['female', 'male', 'other', 'prefer_not_to_say']

export function isValidGender(value: string | null | undefined): value is ProfileGender {
  return !!value && GENDERS.includes(value as ProfileGender)
}

export function needsProfileSetup(
  profile: Pick<Profile, 'profile_setup_complete' | 'birthday' | 'gender'> | null | undefined
): boolean {
  if (!profile) return true
  if (profile.profile_setup_complete === true) return false
  return !profile.birthday || !isValidGender(profile.gender)
}
