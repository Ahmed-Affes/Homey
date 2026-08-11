/** Navigate to chat with a direct message to a household member */
export function getDirectMessageHref(userId: string): string {
  return `/chat?dm=${encodeURIComponent(userId)}`
}
