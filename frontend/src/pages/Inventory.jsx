import { useState, useEffect } from 'react'
import { getInventory, getInventoryStats, createInventoryItem, updateInventoryItem, deleteInventoryItem } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Plus, Search, RefreshCw, Edit2, Trash2, X, Package } from 'lucide-react'
import clsx from 'clsx'

const STATUS_OPTIONS = [
  { value: 'stock',    label: 'Stock',       color: 'bg-green-100 text-green-700' },
  { value: 'assigned', label: 'Asignado',    color: 'bg-blue-100 text-blue-700' },
  { value: 'review',   label: 'En revisión', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'no_usar',  label: 'No usar',     color: 'bg-red-100 text-red-700' },
]

const DEVICE_TYPES = ['laptop', 'desktop', 'monitor', 'teclado', 'mouse', 'headset', 'celular', 'tablet', 'otro']
const COUNTRIES = ['AR', 'CO', 'CL', 'PE', 'EC', 'MX', 'BR', 'UY']

const emptyForm = {
  serial_number: '', hostname: '', brand: '', model: '', device_type: '',
  status: 'stock', country: '', assigned_to_name: '', assigned_to_email: '',
  assigned_to_team: '', assigned_date: '', jira_ticket_key: '',
  processor: '', ram_gb: '', storage_gb: '', os: '',
  purchase_date: '', warranty_date: '', notes: '',
}

function StatusBadge({ status }) {
  const opt = STATUS_OPTIONS.find((s) => s.value === status)
  return <span className={clsx('badge', opt?.color || 'bg-gray-100 text-gray-600')}>{opt?.label || status}</span>
}

function Modal({ item, onClose, onSave }) {
  const [form, setForm] = useState(item ? { ...item } : { ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const data = { ...form }
      if (data.ram_gb === '') data.ram_gb = null
      if (data.storage_gb === '') data.storage_gb = null
      await onSave(data)
      onClose()
    } catch (err) {
      setError(err.response?.data?.detail || 'Error guardando')
    } finally {
      setSaving(false)
    }
  }

  const Field = ({ label, name, type = 'text', options }) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      {options ? (
        <select value={form[name] || ''} onChange={(e) => set(name, e.target.value)} className="input text-sm">
          <option value="">Seleccionar...</option>
          {options.map((o) => <option key={o.value || o} value={o.value || o}>{o.label || o}</option>)}
        </select>
      ) : (
        <input type={type} value={form[name] || ''} onChange={(e) => set(name, e.target.value)} className="input text-sm" />
      )}
    </div>
  )

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-semibold">{item ? 'Editar Equipo' : 'Nuevo Equipo'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Número de serie *" name="serial_number" />
            <Field label="Hostname" name="hostname" />
            <Field label="Marca" name="brand" />
            <Field label="Modelo" name="model" />
            <Field label="Tipo de dispositivo" name="device_type" options={DEVICE_TYPES} />
            <Field label="Estado" name="status" options={STATUS_OPTIONS} />
            <Field label="País" name="country" options={COUNTRIES} />
            <Field label="Ticket Jira" name="jira_ticket_key" />
          </div>

          {(form.status === 'assigned') && (
            <>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider pt-2">Asignación</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Nombre empleado" name="assigned_to_name" />
                <Field label="Email empleado" name="assigned_to_email" />
                <Field label="Equipo" name="assigned_to_team" />
                <Field label="Fecha asignación" name="assigned_date" type="date" />
              </div>
            </>
          )}

          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider pt-2">Especificaciones</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Procesador" name="processor" />
            <Field label="RAM (GB)" name="ram_gb" type="number" />
            <Field label="Almacenamiento (GB)" name="storage_gb" type="number" />
            <Field label="Sistema Operativo" name="os" />
            <Field label="Fecha compra" name="purchase_date" type="date" />
            <Field label="Garantía hasta" name="warranty_date" type="date" />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Notas</label>
            <textarea value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} className="input text-sm" rows={3} />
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

export default function Inventory() {
  const { isAdmin } = useAuth()
  const [items, setItems] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [countryFilter, setCountryFilter] = useState('')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null) // null | 'create' | item object

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (statusFilter) params.status = statusFilter
      if (countryFilter) params.country = countryFilter
      if (search) params.search = search
      const [itemsRes, statsRes] = await Promise.all([getInventory(params), getInventoryStats()])
      setItems(itemsRes.data)
      setStats(statsRes.data)
    } catch (e) {
      setError(e.response?.data?.detail || 'Error cargando inventario')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [statusFilter, countryFilter])

  const handleSave = async (data) => {
    if (modal === 'create') {
      await createInventoryItem(data)
    } else {
      await updateInventoryItem(modal.id, data)
    }
    load()
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminár este equipo del inventario?')) return
    await deleteInventoryItem(id)
    load()
  }

  const filtered = items.filter((i) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      i.serial_number?.toLowerCase().includes(q) ||
      i.hostname?.toLowerCase().includes(q) ||
      i.brand?.toLowerCase().includes(q) ||
      i.model?.toLowerCase().includes(q) ||
      i.assigned_to_name?.toLowerCase().includes(q) ||
      i.assigned_to_email?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-5">
      {(modal === 'create' || (modal && typeof modal === 'object')) && (
        <Modal
          item={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Inventario</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{filtered.length} equipos</p>
        </div>
        {isAdmin && (
          <button onClick={() => setModal('create')} className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> Agregar equipo
          </button>
        )}
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STATUS_OPTIONS.map(({ value, label, color }) => (
            <div key={value} className="card py-4 text-center cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStatusFilter(statusFilter === value ? '' : value)}>
              <p className="text-2xl font-bold text-gray-800 dark:text-gray-100">{stats.by_status?.[value] || 0}</p>
              <span className={clsx('badge mt-1', color)}>{label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="card py-3">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
            <button onClick={() => setStatusFilter('')} className={clsx('px-3 py-1.5 rounded-md text-sm font-medium transition-colors', !statusFilter ? 'bg-white shadow text-orange-600' : 'text-gray-500')}>Todos</button>
            {STATUS_OPTIONS.map(({ value, label }) => (
              <button key={value} onClick={() => setStatusFilter(value === statusFilter ? '' : value)} className={clsx('px-3 py-1.5 rounded-md text-sm font-medium transition-colors', statusFilter === value ? 'bg-white shadow text-orange-600' : 'text-gray-500')}>
                {label}
              </button>
            ))}
          </div>
          {isAdmin && (
            <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)} className="input !w-auto text-sm">
              <option value="">Todos los países</option>
              {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <div className="flex-1 min-w-48 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar serial, hostname, empleado..." className="input pl-9 text-sm" />
          </div>
          <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Actualizar
          </button>
        </div>
      </div>

      {error && <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>}

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
        <table className="w-full min-w-max">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {['Serial', 'Hostname', 'Marca / Modelo', 'Tipo', 'Estado', 'País', 'Asignado a', 'Ticket', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr><td colSpan={9} className="text-center py-12 text-gray-400">Cargando...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={9} className="text-center py-12 text-gray-400">
                <Package size={32} className="mx-auto mb-2 text-gray-300" />
                No hay equipos registrados
              </td></tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-sm font-mono text-gray-700">{item.serial_number}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{item.hostname || '—'}</td>
                  <td className="px-4 py-3 text-sm text-gray-700">{[item.brand, item.model].filter(Boolean).join(' ') || '—'}</td>
                  <td className="px-4 py-3 text-sm text-gray-500 capitalize">{item.device_type || '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                  <td className="px-4 py-3 text-sm text-gray-600">{item.country || '—'}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {item.assigned_to_name || '—'}
                    {item.assigned_to_email && <p className="text-xs text-gray-400">{item.assigned_to_email}</p>}
                  </td>
                  <td className="px-4 py-3 text-sm font-mono text-orange-600">{item.jira_ticket_key || '—'}</td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setModal(item)} className="text-gray-400 hover:text-blue-600 transition-colors"><Edit2 size={15} /></button>
                        <button onClick={() => handleDelete(item.id)} className="text-gray-400 hover:text-red-600 transition-colors"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  )}
                  {!isAdmin && <td />}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
