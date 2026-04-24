import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from './AuthContext'
import { getApprovalQueue } from '../api/client'

const ApprovalCountContext = createContext(0)

export function ApprovalCountProvider({ children }) {
  const { user } = useAuth()
  const [count, setCount] = useState(0)

  const isStaff = user?.role === 'admin' || user?.role === 'it_personal'

  const refresh = useCallback(async () => {
    if (!isStaff) return
    try {
      const res = await getApprovalQueue()
      setCount(res.data.total || 0)
    } catch {
      // silently fail — don't block the app
    }
  }, [isStaff])

  // Poll every 60 seconds while the user is staff
  useEffect(() => {
    if (!isStaff) return
    refresh()
    const interval = setInterval(refresh, 60_000)
    return () => clearInterval(interval)
  }, [isStaff, refresh])

  return (
    <ApprovalCountContext.Provider value={count}>
      {children}
    </ApprovalCountContext.Provider>
  )
}

export const useApprovalCount = () => useContext(ApprovalCountContext)
