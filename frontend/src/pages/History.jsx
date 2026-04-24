import { useState, useEffect, useMemo } from 'react'
import { getTickets, dateMonthsAgo, dateYearsAgo } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Search, RefreshCw, ExternalLink, Calendar, Filter } from 'lucide-react'
import clsx from 'clsx'
import TicketModal from '../components/TicketModal'

const CATEGORIES = [
  { value: '', label: 'Todos' }, { value: 'alta', label: 'Altas' },
  { value: 'baja', label: 'Bajas' }, { value: 'cambio', label: 'Cambios' },
]
const COUNTRIES = ['', 'AR', 'CO', 'CL', 'PE', 'EC', 'MX', 'BR', 'UY']
const PERIODS = [
  { label: '1 mes',   getDate: () => dateMonthsAgo(1) },
  { label: '3 meses', getDate: () => dateMonthsAgo(3) },
  { label: '6 meses', getDate: () => dateMonthsAgo(6) },
  { label: '1 año',   getDate: () => dateYearsAgo(1) },
  { label: '2 años',  getDate: () => dateYearsAgo(2) },
  { label: 'Todo',    getDate: () => null },
]
const PROVIDER_STATUSES_ALL = [
  { value: '',             label: 'Estado Prov.: Todos' },
  { value: 'pendiente',    label: 'Pendiente' },
  { value: 'revisado',     label: 'Revisado' },
  { value: 'preparado',    label: 'Preparado' },
  { value: 'asignado',     label: 'Asignado al proveedor' },
  { value: 'entregado',    label: 'Entregado' },
  { value: 'no_entregado', label: 'No entregado' },
  { value: 'contactado',   label: 'Contactado' },
  { value: 'devuelto',     label: 'Devuelto' },
  { value: 'no_devuelto',  label: 'No devuelto' },
  { value: 'enviado',      label: 'Enviado' },
  { value: 'finalizado',   label: 'Finalizado' },
  { value: 'aprobado',     label: 'Aprobado' },
  { value: 'rechazado',    label: 'Rechazado' },
]

const categoryColors = {
  alta: 'bg-green-100 text-green-700', baja: 'bg-red-100 text-red-700',
  cambio: 'bg-blue-100 text-blue-700',
}
const statusColors = {
  'En distribucion': 'bg-yellow-100 text-yellow-700', 'En curso': 'bg-blue-100 text-blue-700',
  'pending computer': 'bg-orange-100 text-orange-700', 'Closed': 'bg-gray-100 text-gray-600',
  'Resuelto': 'bg-green-100 text-green-700', 'Finalizada': 'bg-green-100 text-green-700',
  'Tareas por hacer': 'bg-gray-100 text-gray-600', 'Cancelado': 'bg-red-100 text-red-700',
}
const providerStatusColors = {
  pendiente:    'bg-gray-100 text-gray-500',
  revisado:     'bg-blue-100 text-blue-700',
  preparado:    'bg-amber-100 text-amber-700',
  asignado:     'bg-orange-100 text-orange-700',
  entregado:    'bg-green-100 text-green-700',
  no_entregado: 'bg-red-100 text-red-700',
  contactado:   'bg-purple-100 text-purple-700',
  devuelto:     'bg-teal-100 text-teal-700',
  no_devuelto:  'bg-red-100 text-red-700',
  enviado:      'bg-indigo-100 text-indigo-700',
  finalizado:   'bg-violet-100 text-violet-700',
  aprobado:     'bg-green-100 text-green-700',
  rechazado:    'bg-red-100 text-red-700',
}
const providerStatusLabels = {
  pendiente:    'Pendiente',
  revisado:     'Revisado',
  preparado:    'Preparado',
  asignado:     'Asignado al proveedor',
  entregado:    'Entregado',
  no_entregado: 'No entregado',
  contactado:   'Contactado',
  devuelto:     'Devuelto',
  no_devuelto:  'No devuelto',
  enviado:      'Enviado',
  finalizado:   'Finalizado',
  aprobado:     'Aprobado',
  rechazado:    'Rechazado',
}

function TicketRow({ ticket, onClick }) {
  const pStatus = ticket.provider_status || 'pendiente'
  const jiraUrl = `https://rappidev.atlassian.net/browse/${ticket.key}`
  return (
    <tr className="hover:bg-orange-50/50 dark:hover:bg-orange-900/10 cursor-pointer transition-colors" onClick={() => onClick(ticket)}>
      <td className="px-4 py-3 text-sm font-mono text-orange-600 font-semibold whitespace-nowrap">
        <a href={jiraUrl} target="_blank" rel="noopener noreferrer"
          className="hover:underline flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {ticket.key} <ExternalLink size={12} />
        </a>
      </td>
      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 max-w-[200px]">
        <p className="truncate">{ticket.summary}</p>
      </td>
      <td className="px-4 py-3">
        <span className={clsx('badge', categoryColors[ticket.ticket_category] || 'bg-gray-100 text-gray-600')}>
          {ticket.ticket_category || '—'}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className={clsx('badge', statusColors[ticket.status] || 'bg-gray-100 text-gray-600')}>
          {ticket.status}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className={clsx('badge', providerStatusColors[pStatus] || 'bg-gray-100 text-gray-500')}>
          {providerStatusLabels[pStatus] || pStatus}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">{ticket.country || '—'}</td>
      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
        {ticket.employee_firstname} {ticket.employee_lastname}
      </td>
      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-500 whitespace-nowrap">
        {ticket.created ? new Date(ticket.created).toLocaleDateString('es-AR') : '—'}
      </td>
    </tr>
  )
}

export default function History() {
  const { user, isAdmin } = useAuth()
  const [tickets, setTickets]               = useState([])
  const [loading, setLoading]               = useState(true)
  const [error, setError]                   = useState('')
  const [category, setCategory]             = useState('')
  const [country, setCountry]               = useState(isAdmin ? '' : user?.country || '')
  const [search, setSearch]                 = useState('')
  const [periodIdx, setPeriodIdx]           = useState(2)
  const [jiraStatus, setJiraStatus]         = useState('')
  const [providerStatus, setProviderStatus] = useState('')
  const [selectedTicket, setSelectedTicket] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}    // No active_only — shows ALL tickets
      if (category) params.category = category
      if (country)  params.country  = country
      const dateFrom = PERIODS[periodIdx].getDate()
      if (dateFrom) params.date_from = dateFrom
      const res = await getTickets(params)
      setTickets(res.data.tickets)
    } catch (e) {
      setError(e.response?.data?.detail || 'Error cargando tickets')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [category, country, periodIdx])

  const jiraStatusOptions = useMemo(
    () => [...new Set(tickets.map(t => t.status).filter(Boolean))].sort(),
    [tickets]
  )

  const filtered = tickets.filter((t) => {
    if (isAdmin && country && t.country !== country)               return false
    if (jiraStatus     && t.status                           !== jiraStatus)     return false
    if (providerStatus && (t.provider_status || 'pendiente') !== providerStatus) return false
    if (!search) return true
    const q = search.toLowerCase()
    return (
      t.key?.toLowerCase().includes(q) ||
      t.summary?.toLowerCase().includes(q) ||
      t.employee_email?.toLowerCase().includes(q) ||
      `${t.employee_firstname} ${t.employee_lastname}`.toLowerCase().includes(q) ||
      t.status?.toLowerCase().includes(q)
    )
  })

  const handleStatusSaved = (ticketKey, newStatus, newNotes) => {
    setTickets(prev => prev.map(t =>
      t.key === ticketKey ? { ...t, provider_status: newStatus, provider_notes: newNotes } : t
    ))
    setSelectedTicket(prev =>
      prev?.key === ticketKey ? { ...prev, provider_status: newStatus, provider_notes: newNotes } : prev
    )
  }

  return (
    <div className="space-y-5">
      {selectedTicket && (
        <TicketModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          onStatusSaved={handleStatusSaved}
        />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Historial</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Todos los tickets · {filtered.length} encontrados</p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      <div className="card py-4 space-y-3">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex gap-1 bg-gray-100 dark:bg-gray-700 p-1 rounded-lg">
            {CATEGORIES.map(({ value, label }) => (
              <button key={value} onClick={() => setCategory(value)}
                className={clsx('px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                  category === value ? 'bg-white dark:bg-gray-600 shadow text-orange-600' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200')}>
                {label}
              </button>
            ))}
          </div>

          {isAdmin && (
            <select value={country} onChange={(e) => setCountry(e.target.value)} className="input !w-auto text-sm">
              <option value="">Todos los países</option>
              {COUNTRIES.filter(Boolean).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <Calendar size={15} className="text-gray-400 shrink-0" />
            <div className="flex gap-1 bg-gray-100 dark:bg-gray-700 p-1 rounded-lg">
              {PERIODS.map((p, i) => (
                <button key={p.label} onClick={() => setPeriodIdx(i)}
                  className={clsx('px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                    periodIdx === i ? 'bg-white dark:bg-gray-600 shadow text-orange-600' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200')}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <Filter size={15} className="text-gray-400 shrink-0" />

          <select value={jiraStatus} onChange={(e) => setJiraStatus(e.target.value)}
            className="input !w-auto text-sm" disabled={jiraStatusOptions.length === 0}>
            <option value="">Estado Jira: Todos</option>
            {jiraStatusOptions.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <select value={providerStatus} onChange={(e) => setProviderStatus(e.target.value)} className="input !w-auto text-sm">
            {PROVIDER_STATUSES_ALL.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          <div className="flex-1 min-w-48 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ticket, empleado, email..." className="input pl-9 text-sm" />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-xl text-red-700 dark:text-red-300 text-sm">{error}</div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-x-auto">
        <table className="w-full min-w-max">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
              {['Ticket', 'Resumen', 'Categoría', 'Estado Jira', 'Estado Proveedor', 'País', 'Empleado', 'Creado'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
            {loading ? (
              <tr><td colSpan={8} className="text-center py-12 text-gray-400">Cargando tickets...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-gray-400">No se encontraron tickets</td></tr>
            ) : (
              filtered.map(t => <TicketRow key={t.key} ticket={t} onClick={setSelectedTicket} />)
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
