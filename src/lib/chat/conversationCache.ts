import type { Message } from '@/types/database'

const dmConvByUser = new Map<string, string>()
const messagesByConv = new Map<string, Message[]>()
const inflightLoads = new Map<string, Promise<Message[]>>()

export function getCachedDmConv(userId: string) {
  return dmConvByUser.get(userId) ?? null
}

export function setCachedDmConv(userId: string, convId: string) {
  dmConvByUser.set(userId, convId)
}

export function getCachedMessages(convId: string) {
  return messagesByConv.get(convId) ?? null
}

export function setCachedMessages(convId: string, messages: Message[]) {
  messagesByConv.set(convId, messages)
}

export function patchCachedMessage(convId: string, message: Message) {
  const list = messagesByConv.get(convId)
  if (!list) return
  messagesByConv.set(
    convId,
    list.map((m) => (m.id === message.id ? { ...m, ...message } : m))
  )
}

export function appendCachedMessage(convId: string, message: Message) {
  const list = messagesByConv.get(convId) ?? []
  if (list.some((m) => m.id === message.id)) return
  messagesByConv.set(convId, [...list, message])
}

export async function loadMessagesForConv(
  convId: string,
  fetcher: () => Promise<Message[]>
): Promise<Message[]> {
  const existing = inflightLoads.get(convId)
  if (existing) return existing

  const promise = fetcher()
    .then((data) => {
      setCachedMessages(convId, data)
      return data
    })
    .finally(() => {
      inflightLoads.delete(convId)
    })

  inflightLoads.set(convId, promise)
  return promise
}

export function prefetchDmConv(targetUserId: string) {
  if (dmConvByUser.has(targetUserId)) return
  void fetch('/api/chat/dm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetUserId }),
  })
    .then((r) => r.json())
    .then((json) => {
      if (json.conversationId) {
        setCachedDmConv(targetUserId, json.conversationId)
      }
    })
    .catch(() => {})
}
