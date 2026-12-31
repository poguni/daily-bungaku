import { createContext, useContext } from 'react'
import type { Member } from '../data/member.ts'

export const MemberContext = createContext<Member | null>(null)

export function useMember(): Member {
  const member = useContext(MemberContext)
  if (!member) throw new Error('AuthGate 안에서만 쓸 수 있습니다')
  return member
}
