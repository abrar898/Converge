import { createContext, useState, useEffect, ReactNode } from 'react'
import { api } from '../services/api'

export interface User {
  id: number
  username: string
  email: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, password: string, email?: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkAuth()
  }, [])

  async function checkAuth() {
    try {
      const response = await api.get<User>('/api/auth/me/')
      setUser(response.data)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  async function login(username: string, password: string) {
    // Clear cached CSRF token since session will change
    api.clearCsrfToken()
    const response = await api.post<User>('/api/auth/login/', { username, password })
    setUser(response.data)
  }

  async function register(username: string, password: string, email?: string) {
    // Clear cached CSRF token since session will change
    api.clearCsrfToken()
    const response = await api.post<User>('/api/auth/register/', { username, password, email })
    setUser(response.data)
  }

  async function logout() {
    await api.post('/api/auth/logout/')
    // Clear cached CSRF token since session is invalidated
    api.clearCsrfToken()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
