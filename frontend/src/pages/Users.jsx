import { useState, useEffect } from 'react'
import { getUsers, createUser, updateUser, deleteUser } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Plus, Edit2, Trash2, X, UserCheck, UserX } from 'lucide-react'
import clsx from 'clsx'

const COUNTRIES = ['AR', 'CO', 'CL', 'PE', 'EC', 'MX', 'BR', 'UY']

const emptyForm = {
  username: '', email: '', full_name: '', role: 'provider',
  country: '', is_active: true, password: '',
}

function Modal({ user, onClose, onSave }) {
  const [form, setForm] = useState(user ? { ...user, password: '' } : { ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!user && !form.password) { setError('La contraseña es requerida'); return }
    setSaving(true)
    setError('')
    try {
      const data = { ...form }
      if (!data.password) delete data.password
      if (data.role === 'admin') data.country = null
      await onSave(data)
      onClose()
    } catch (err) {
      setError(err.response?.data?.detail || 'Error guardando usuario')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b dark:border-gray-700">
          <h2 className="text-lg font-semibold dark:text-gray-100">{user ? 'Editar Usuario' : 'Nuevo Usuario'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg text-red-700 dark:text-red-300 text-sm">{error}</div>}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Username *</label>
            <input value={form.username} onChange={(e) => set('username', e.target.value)} className="input" required disabled={!!user} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email *</label>
            <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="input" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nombre completo</label>
            <input value={form.full_name || ''} onChange={(e) => set('full_name', e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Rol *</label>
            <select value={form.role} onChange={(e) => set('role', e.target.value)} className="input">
              <option value="admin">Admin</option>
              <option value="provider">Proveedor</option>
              <option value="it_personal">Personal IT</option>
            </select>
          </div>
          {form.role === 'provider' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">País</label>
              <select value={form.country || ''} onChange={(e) => set('country', e.target.value)} className="input">
                <option value="">Seleccionar país...</option>
                {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {user ? 'Nueva contraseña (dejar vacío para no cambiar)' : 'Contraseña *'}
            </label>
            <input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} className="input" placeholder="••••••••" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="active" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} className="rounded" />
            <label htmlFor="active" className="text-sm text-gray-700 dark:text-gray-300">Usuario activo</label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Users() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await getUsers()
      setUsers(res.data)
    } catch (e) {
      setError(e.response?.data?.detail || 'Error cargando usuarios')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleSave = async (data) => {
    if (modal === 'create') await createUser(data)
    else await updateUser(modal.id, data)
    load()
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este usuario?')) return
    try {
      await deleteUser(id)
      load()
    } catch (e) {
      alert(e.response?.data?.detail || 'Error eliminando usuario')
    }
  }

  return (
    <div className="space-y-5">
      {(modal === 'create' || (modal && typeof modal === 'object')) && (
        <Modal user={modal === 'create' ? null : modal} onClose={() => setModal(null)} onSave={handleSave} />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Usuarios</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{users.length} usuarios registrados</p>
        </div>
        <button onClick={() => setModal('create')} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={16} /> Nuevo usuario
        </button>
      </div>

      {error && <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>}

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
              {['Usuario', 'Email', 'Nombre', 'Rol', 'País', 'Estado', 'Creado', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
            {loading ? (
              <tr><td colSpan={8} className="text-center py-10 text-gray-400">Cargando...</td></tr>
            ) : users.map((u) => (
              <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors">
                <td className="px-4 py-3 text-sm font-medium text-gray-800 dark:text-gray-200">{u.username}</td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{u.email}</td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{u.full_name || '—'}</td>
                <td className="px-4 py-3">
                  <span className={clsx('badge',
                    u.role === 'admin'       ? 'bg-purple-100 text-purple-700' :
                    u.role === 'it_personal' ? 'bg-indigo-100 text-indigo-700' :
                                               'bg-blue-100 text-blue-700'
                  )}>
                    {u.role === 'admin' ? 'Admin' : u.role === 'it_personal' ? 'Personal IT' : 'Proveedor'}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{u.country || '—'}</td>
                <td className="px-4 py-3">
                  {u.is_active
                    ? <span className="badge bg-green-100 text-green-700 flex items-center gap-1 w-fit"><UserCheck size={11} />Activo</span>
                    : <span className="badge bg-red-100 text-red-700 flex items-center gap-1 w-fit"><UserX size={11} />Inactivo</span>
                  }
                </td>
                <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-500">
                  {u.created_at ? new Date(u.created_at).toLocaleDateString('es-AR') : '—'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => setModal(u)} className="text-gray-400 hover:text-blue-600 transition-colors"><Edit2 size={15} /></button>
                    {u.id !== currentUser?.id && (
                      <button onClick={() => handleDelete(u.id)} className="text-gray-400 hover:text-red-600 transition-colors"><Trash2 size={15} /></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
