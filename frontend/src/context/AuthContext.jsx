import { createContext, useContext, useState, useEffect } from 'react'
import { login as apiLogin, getMe } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = sessionStorage.getItem('access_token')
    if (token) {
      getMe()
        .then((res) => setUser(res.data))
        .catch(() => {
          sessionStorage.removeItem('access_token')
          setUser(null)
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (username, password) => {
    const res = await apiLogin(username, password)
    sessionStorage.setItem('access_token', res.data.access_token)
    const meRes = await getMe()
    setUser(meRes.data)
    return meRes.data
  }

  const logout = () => {
    sessionStorage.removeItem('access_token')
    setUser(null)
  }

  const isAdmin      = user?.role === 'admin'
  const isProvider   = user?.role === 'provider'
  const isITPersonal = user?.role === 'it_personal'

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading, isAdmin, isProvider, isITPersonal }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
