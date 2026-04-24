import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      sessionStorage.removeItem('access_token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// ── Auth ──────────────────────────────────────────────────────────────────────
export const login = (username, password) => {
  const form = new FormData()
  form.append('username', username)
  form.append('password', password)
  return axios.post('/api/auth/login', form)
}

export const getMe = () => api.get('/auth/me')

// ── Users ─────────────────────────────────────────────────────────────────────
export const getUsers = () => api.get('/users/')
export const createUser = (data) => api.post('/users/', data)
export const updateUser = (id, data) => api.put(`/users/${id}`, data)
export const deleteUser = (id) => api.delete(`/users/${id}`)

// ── Tickets ───────────────────────────────────────────────────────────────────
export const getTickets = (params) => api.get('/tickets/', { params })
export const getTicket = (key) => api.get(`/tickets/${key}`)
export const getDashboardStats = (params) => api.get('/tickets/stats/dashboard', { params })
export const updateProviderStatus = (ticketKey, data) =>
  api.put(`/tickets/${ticketKey}/provider-status`, data)
export const getApprovalQueue = () => api.get('/tickets/approval-queue')

// ── Ticket notes log ──────────────────────────────────────────────────────────
export const getNotes    = (ticketKey)          => api.get(`/tickets/${ticketKey}/notes`)
export const createNote  = (ticketKey, content) => api.post(`/tickets/${ticketKey}/notes`, { content })
export const updateNote  = (ticketKey, noteId, content) => api.put(`/tickets/${ticketKey}/notes/${noteId}`, { content })
export const deleteNote  = (ticketKey, noteId)  => api.delete(`/tickets/${ticketKey}/notes/${noteId}`)

// Helper: returns YYYY-MM-DD date string N months ago
export const dateMonthsAgo = (months) => {
  const d = new Date()
  d.setMonth(d.getMonth() - months)
  return d.toISOString().split('T')[0]
}

export const dateYearsAgo = (years) => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - years)
  return d.toISOString().split('T')[0]
}

// ── Inventory ─────────────────────────────────────────────────────────────────
export const getInventory = (params) => api.get('/inventory/', { params })
export const getInventoryStats = () => api.get('/inventory/stats')
export const getInventoryItem = (id) => api.get(`/inventory/${id}`)
export const createInventoryItem = (data) => api.post('/inventory/', data)
export const updateInventoryItem = (id, data) => api.put(`/inventory/${id}`, data)
export const deleteInventoryItem = (id) => api.delete(`/inventory/${id}`)

// ── My Profile / Personal Jira credentials ────────────────────────────────────
export const getMyProfile         = ()     => api.get('/users/me')
export const updateJiraCredentials = (data) => api.put('/users/me/jira-credentials', data)
export const testJiraCredentials   = (data) => api.post('/users/me/jira-credentials/test', data)

// ── Config ────────────────────────────────────────────────────────────────────
export const getJiraConfig = () => api.get('/config/jira')
export const saveJiraConfig = (data) => api.post('/config/jira', data)
export const testJiraConfig = (data) => api.post('/config/jira/test', data)
