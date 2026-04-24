import { useState, useEffect } from 'react'
import { X, ExternalLink, Save, CheckCircle, Plus, Pencil, Trash2, Clock, AlertTriangle } from 'lucide-react'
import { updateProviderStatus, getNotes, createNote, updateNote, deleteNote } from '../api/client'
import { useAuth } from '../context/AuthContext'
import clsx from 'clsx'

const NOTE_EDIT_SECONDS = 180  // must match backend

// SQLite stores datetimes without timezone — force UTC interpretation
function parseUTC(dateStr) {
  if (!dateStr) return new Date(0)
  if (dateStr.endsWith('Z') || dateStr.includes('+')) return new Date(dateStr)
  return new Date(dateStr + 'Z')
}

// ── Provider status config ────────────────────────────────────────────────────

// All possible statuses per category (full list)
const PROVIDER_STATUSES = {
  alta:   ['pendiente', 'revisado', 'preparado', 'asignado', 'entregado', 'no_entregado'],
  baja:   ['pendiente', 'revisado', 'asignado', 'contactado', 'devuelto', 'no_devuelto'],
  cambio: ['pendiente', 'revisado', 'preparado', 'asignado', 'enviado', 'devuelto', 'no_devuelto'],
}

// Statuses that admin / IT can set
const ADMIN_STATUSES = {
  alta:   ['pendiente', 'revisado', 'preparado', 'asignado', 'aprobado', 'rechazado'],
  baja:   ['pendiente', 'revisado', 'asignado', 'aprobado', 'rechazado'],
  cambio: ['pendiente', 'revisado', 'preparado', 'asignado', 'aprobado', 'rechazado'],
}

// Statuses that providers can set (once ticket is assigned to them)
const PROVIDER_ACTION_STATUSES = {
  alta:   ['entregado', 'no_entregado', 'finalizado'],
  baja:   ['contactado', 'devuelto', 'no_devuelto', 'finalizado'],
  cambio: ['enviado', 'devuelto', 'no_devuelto', 'finalizado'],
}

const PROVIDER_STATUS_LABELS = {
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

const PROVIDER_STATUS_COLORS = {
  pendiente:    'bg-gray-100 text-gray-600 border-gray-300',
  revisado:     'bg-blue-100 text-blue-700 border-blue-300',
  preparado:    'bg-amber-100 text-amber-700 border-amber-300',
  asignado:     'bg-orange-100 text-orange-700 border-orange-400',
  entregado:    'bg-green-100 text-green-700 border-green-300',
  no_entregado: 'bg-red-100 text-red-700 border-red-300',
  contactado:   'bg-purple-100 text-purple-700 border-purple-300',
  devuelto:     'bg-teal-100 text-teal-700 border-teal-300',
  no_devuelto:  'bg-red-100 text-red-700 border-red-300',
  enviado:      'bg-indigo-100 text-indigo-700 border-indigo-300',
  finalizado:   'bg-violet-100 text-violet-700 border-violet-300',
  aprobado:     'bg-green-100 text-green-700 border-green-400',
  rechazado:    'bg-red-100 text-red-700 border-red-400',
}

const CATEGORY_COLORS = {
  alta:   'bg-green-100 text-green-700',
  baja:   'bg-red-100 text-red-700',
  cambio: 'bg-blue-100 text-blue-700',
}

const CATEGORY_LABELS = {
  alta: 'Alta', baja: 'Baja', cambio: 'Cambio',
}

const JIRA_STATUS_COLORS = {
  'En distribucion':  'bg-yellow-100 text-yellow-700',
  'En curso':         'bg-blue-100 text-blue-700',
  'pending computer': 'bg-orange-100 text-orange-700',
  'Closed':           'bg-gray-100 text-gray-600',
  'Resuelto':         'bg-green-100 text-green-700',
  'Finalizada':       'bg-green-100 text-green-700',
  'Tareas por hacer': 'bg-gray-100 text-gray-600',
  'Cancelado':        'bg-red-100 text-red-700',
}

// ── Helper components ─────────────────────────────────────────────────────────

function Field({ label, value, mono = false }) {
  if (!value) return null
  return (
    <div>
      <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-0.5">{label}</p>
      <p className={clsx('text-sm text-gray-800 dark:text-gray-200 break-words', mono && 'font-mono')}>{value}</p>
    </div>
  )
}

function Section({ title, children, className = '' }) {
  const hasContent = Array.isArray(children)
    ? children.some(Boolean)
    : Boolean(children)
  if (!hasContent) return null
  return (
    <div className={className}>
      <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
        <span className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
        {title}
        <span className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
      </p>
      {children}
    </div>
  )
}

function formatDate(dateStr) {
  if (!dateStr) return null
  try {
    return new Date(dateStr).toLocaleDateString('es-AR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return dateStr
  }
}

// ── Finalizado confirmation dialog ────────────────────────────────────────────

function FinalizadoConfirmDialog({ ticketKey, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center shrink-0">
            <AlertTriangle size={22} className="text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <p className="font-bold text-gray-800 dark:text-gray-100">Marcar como Finalizado</p>
            <p className="text-sm font-mono text-gray-500 dark:text-gray-400">{ticketKey}</p>
          </div>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300">
          Al confirmar, este ticket entrará en la <strong>cola de aprobación</strong> para que el equipo de IT lo revise.
          Esta acción no se puede deshacer sin la intervención de un agente IT.
        </p>

        <div className="flex gap-3 justify-end pt-1">
          <button onClick={onCancel} className="btn-secondary text-sm">
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl font-medium text-white bg-violet-600 hover:bg-violet-700 transition-colors"
          >
            <CheckCircle size={15} />
            Confirmar finalización
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

// ── Note countdown hook ───────────────────────────────────────────────────────

function useNoteEditable(createdAt) {
  const [secsLeft, setSecsLeft] = useState(() => {
    const age = (Date.now() - parseUTC(createdAt).getTime()) / 1000
    return Math.max(0, Math.floor(NOTE_EDIT_SECONDS - age))
  })
  useEffect(() => {
    if (secsLeft <= 0) return
    const timer = setInterval(() => {
      const age = (Date.now() - parseUTC(createdAt).getTime()) / 1000
      const left = Math.max(0, Math.floor(NOTE_EDIT_SECONDS - age))
      setSecsLeft(left)
      if (left <= 0) clearInterval(timer)
    }, 1000)
    return () => clearInterval(timer)
  }, [createdAt])
  return secsLeft
}

// ── Single note row ───────────────────────────────────────────────────────────

function NoteRow({ note, ticketKey, onUpdated, onDeleted }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState(note.content)
  const [saving, setSaving]   = useState(false)
  const secsLeft = useNoteEditable(note.created_at)
  const canEdit = secsLeft > 0

  const handleUpdate = async () => {
    if (!draft.trim()) return
    setSaving(true)
    try {
      const res = await updateNote(ticketKey, note.id, draft.trim())
      onUpdated(res.data)
      setEditing(false)
    } catch (e) {
      alert(e.response?.data?.detail || 'Error al editar')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('¿Eliminar esta nota?')) return
    try {
      await deleteNote(ticketKey, note.id)
      onDeleted(note.id)
    } catch (e) {
      alert(e.response?.data?.detail || 'Error al eliminar')
    }
  }

  return (
    <div className="group relative bg-white dark:bg-gray-700/50 border border-gray-100 dark:border-gray-600 rounded-lg px-4 py-3">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 truncate">
            {note.created_by_name || 'Desconocido'}
          </span>
          <span className="text-[10px] text-gray-400 dark:text-gray-500 whitespace-nowrap">
            {formatDate(note.created_at)}
            {note.updated_at !== note.created_at && (
              <span className="ml-1 italic">(editado)</span>
            )}
          </span>
        </div>
        {canEdit && (
          <div className="flex items-center gap-1 shrink-0">
            <span className="flex items-center gap-0.5 text-[10px] text-amber-500 font-medium tabular-nums">
              <Clock size={10} /> {secsLeft}s
            </span>
            <button
              onClick={() => { setEditing(true); setDraft(note.content) }}
              className="text-gray-400 hover:text-blue-500 transition-colors"
              title="Editar nota"
            >
              <Pencil size={13} />
            </button>
            <button
              onClick={handleDelete}
              className="text-gray-400 hover:text-red-500 transition-colors"
              title="Eliminar nota"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            className="input text-sm resize-none w-full"
            autoFocus
          />
          <div className="flex gap-2">
            <button
              onClick={handleUpdate}
              disabled={saving || !draft.trim()}
              className="btn-primary text-xs py-1 px-3 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              onClick={() => setEditing(false)}
              className="btn-secondary text-xs py-1 px-3"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-wrap break-words">{note.content}</p>
      )}
    </div>
  )
}

// ── Main modal component ──────────────────────────────────────────────────────

export default function TicketModal({ ticket, onClose, onStatusSaved }) {
  const { user } = useAuth()
  const [providerStatus, setProviderStatus] = useState(ticket.provider_status || 'pendiente')
  const [statusNote, setStatusNote] = useState('')
  const [saving, setSaving]         = useState(false)
  const [saved, setSaved]           = useState(false)
  const [error, setError]           = useState('')
  const [showFinalizadoConfirm, setShowFinalizadoConfirm] = useState(false)

  // Notes log state
  const [noteLog, setNoteLog]       = useState([])
  const [newNote, setNewNote]       = useState('')
  const [addingNote, setAddingNote] = useState(false)
  const [noteError, setNoteError]   = useState('')

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  // Load notes on open
  useEffect(() => {
    getNotes(ticket.key)
      .then((res) => setNoteLog(res.data))
      .catch(() => {})
  }, [ticket.key])

  const jiraUrl = `https://rappidev.atlassian.net/browse/${ticket.key}`
  const category = ticket.ticket_category
  const role = user?.role

  // Show role-appropriate status options in the selector
  const statusOptions = role === 'provider'
    ? PROVIDER_ACTION_STATUSES[category] || []
    : ADMIN_STATUSES[category] || []

  const handleSave = () => {
    // Providers must confirm before marking as "finalizado"
    if (role === 'provider' && providerStatus === 'finalizado') {
      setShowFinalizadoConfirm(true)
      return
    }
    executeSave()
  }

  const executeSave = async () => {
    setSaving(true)
    setSaved(false)
    setError('')
    setShowFinalizadoConfirm(false)
    try {
      await updateProviderStatus(ticket.key, {
        ticket_category: category,
        provider_status: providerStatus,
        notes: statusNote || null,
      })
      setSaved(true)
      onStatusSaved?.(ticket.key, providerStatus, statusNote)
      // Refresh notes log (backend auto-created an entry if note was provided)
      if (statusNote.trim()) {
        const res = await getNotes(ticket.key)
        setNoteLog(res.data)
        setStatusNote('')
      }
      setTimeout(() => setSaved(false), 3000)
    } catch (e) {
      setError(e.response?.data?.detail || 'Error guardando estado')
    } finally {
      setSaving(false)
    }
  }

  const handleAddNote = async () => {
    if (!newNote.trim()) return
    setAddingNote(true)
    setNoteError('')
    try {
      const res = await createNote(ticket.key, newNote.trim())
      setNoteLog((prev) => [res.data, ...prev])
      setNewNote('')
    } catch (e) {
      setNoteError(e.response?.data?.detail || 'Error al agregar nota')
    } finally {
      setAddingNote(false)
    }
  }

  const handleNoteUpdated = (updated) => {
    setNoteLog((prev) => prev.map((n) => n.id === updated.id ? updated : n))
  }

  const handleNoteDeleted = (id) => {
    setNoteLog((prev) => prev.filter((n) => n.id !== id))
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      {/* Finalizado confirmation — shown on top of the modal */}
      {showFinalizadoConfirm && (
        <FinalizadoConfirmDialog
          ticketKey={ticket.key}
          onConfirm={executeSave}
          onCancel={() => setShowFinalizadoConfirm(false)}
        />
      )}

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">

        {/* ── Modal header ── */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50 rounded-t-2xl shrink-0">
          <div className="min-w-0 flex-1 mr-4">
            {/* Ticket key + Jira link */}
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <a
                href={jiraUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-lg font-bold text-orange-600 hover:underline flex items-center gap-1.5"
              >
                {ticket.key}
                <ExternalLink size={14} />
              </a>

              {/* Category badge */}
              {category && (
                <span className={clsx('badge', CATEGORY_COLORS[category])}>
                  {CATEGORY_LABELS[category]}
                </span>
              )}

              {/* Jira status badge */}
              {ticket.status && (
                <span className={clsx('badge', JIRA_STATUS_COLORS[ticket.status] || 'bg-gray-100 text-gray-600')}>
                  {ticket.status}
                </span>
              )}

              {/* Country */}
              {ticket.country && (
                <span className="badge bg-gray-100 text-gray-600">{ticket.country}</span>
              )}

              {/* Provider status badge */}
              {ticket.provider_status && (
                <span className={clsx('badge border', PROVIDER_STATUS_COLORS[ticket.provider_status] || 'bg-gray-100 text-gray-600')}>
                  ⬡ {PROVIDER_STATUS_LABELS[ticket.provider_status] || ticket.provider_status}
                </span>
              )}
            </div>

            {/* Summary */}
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">{ticket.summary}</p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* ── Scrollable body ── */}
        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-6">

          {/* Ticket + Employee info grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Ticket info */}
            <Section title="Datos del Ticket">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Proyecto"      value={ticket.project} />
                <Field label="Tipo"          value={ticket.issue_type} />
                <Field label="Prioridad"     value={ticket.priority} />
                <Field label="Asignado a"    value={ticket.assignee} />
                <Field label="Reportado por" value={ticket.reporter} />
                <Field label="País"          value={ticket.country} />
                <Field label="Creado"        value={formatDate(ticket.created)} />
                <Field label="Actualizado"   value={formatDate(ticket.updated)} />
              </div>
            </Section>

            {/* Employee info */}
            <Section title="Datos del Empleado">
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Nombre"
                  value={[ticket.employee_firstname, ticket.employee_lastname].filter(Boolean).join(' ') || null}
                />
                <Field label="Email corporativo" value={ticket.employee_email} />
                <Field label="Email personal"    value={ticket.personal_email} />
                <Field label="Posición"          value={ticket.employee_position} />
                <Field label="Equipo"            value={ticket.employee_team} />
                <Field label="Área / Dpto."      value={ticket.employee_department} />
                <Field label="Empresa"           value={ticket.employee_company} />
                <Field label="Ciudad"            value={ticket.employee_city} />
                <div className="col-span-2">
                  <Field label="Dirección"       value={ticket.employee_address} />
                </div>
              </div>
            </Section>
          </div>

          {/* Category-specific details */}
          {category === 'alta' && ticket.delivery_date && (
            <Section title="Detalles del Alta">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <Field label="Fecha de entrega" value={ticket.delivery_date} />
              </div>
            </Section>
          )}

          {category === 'baja' && (
            <Section title="Detalles de la Baja">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <Field label="Fecha de baja"  value={ticket.termination_date} />
                <Field label="Tipo de baja"   value={ticket.termination_type} />
                <Field label="Estado activo"  value={ticket.asset_status} />
              </div>
            </Section>
          )}

          {category === 'cambio' && (
            <Section title="Detalles del Cambio">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <Field label="Serial"              value={ticket.serial_number} mono />
                <Field label="Hostname"            value={ticket.hostname} mono />
                <Field label="Estado aprobación"   value={ticket.approval_status} />
                <Field label="Tipo de cambio"      value={ticket.change_type} />
              </div>
            </Section>
          )}

          {/* Provider status editor */}
          <div className="border border-orange-200 dark:border-orange-800 rounded-xl bg-orange-50/50 dark:bg-orange-900/10 p-4 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-sm font-bold text-orange-700 dark:text-orange-400 uppercase tracking-wider">
                Estado del Proveedor
              </p>
              {ticket.provider_updated_by && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Actualizado por <strong>{ticket.provider_updated_by}</strong>
                  {ticket.provider_updated_at && (
                    <> · {new Date(ticket.provider_updated_at).toLocaleDateString('es-AR')}</>
                  )}
                </p>
              )}
            </div>

            {/* Banner when ticket is freshly assigned to provider */}
            {role === 'provider' && ticket.provider_status === 'asignado' && (
              <div className="flex items-start gap-2 bg-orange-100 dark:bg-orange-800/30 border border-orange-300 dark:border-orange-600 rounded-lg px-3 py-2.5 text-sm text-orange-800 dark:text-orange-300">
                <span className="text-lg leading-none">📋</span>
                <div>
                  <p className="font-semibold">Este ticket fue asignado a tu empresa</p>
                  <p className="text-xs mt-0.5 opacity-80">Cuando completes el proceso, actualizá el estado con el resultado.</p>
                </div>
              </div>
            )}

            {/* Status pills selector */}
            {statusOptions.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Seleccionar estado:</p>
                <div className="flex flex-wrap gap-2">
                  {statusOptions.map((s) => (
                    <button
                      key={s}
                      onClick={() => setProviderStatus(s)}
                      className={clsx(
                        'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all',
                        providerStatus === s
                          ? clsx(PROVIDER_STATUS_COLORS[s], 'ring-2 ring-offset-1 ring-current')
                          : 'bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-400'
                      )}
                    >
                      {PROVIDER_STATUS_LABELS[s] || s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Warning when finalizado is selected */}
            {role === 'provider' && providerStatus === 'finalizado' && (
              <div className="flex items-start gap-2 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-lg px-3 py-2.5 text-sm text-violet-800 dark:text-violet-300">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <p>Al guardar como <strong>Finalizado</strong>, el ticket pasará a revisión del equipo IT. Se te pedirá confirmación.</p>
              </div>
            )}

            {/* Optional note with the status change */}
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 block mb-1">
                Nota al guardar estado <span className="text-gray-400">(opcional — se registrará en el historial)</span>
              </label>
              <textarea
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Agregar observación sobre este cambio..."
                rows={2}
                className="input text-sm resize-none"
              />
            </div>

            {/* Save button + feedback */}
            {error && (
              <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg px-3 py-2">{error}</p>
            )}
            <div className="flex items-center gap-3">
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-primary flex items-center gap-2 text-sm disabled:opacity-60"
              >
                <Save size={15} />
                {saving ? 'Guardando...' : 'Guardar estado'}
              </button>
              {saved && (
                <span className="flex items-center gap-1.5 text-sm text-green-600 font-medium">
                  <CheckCircle size={15} /> Estado guardado
                </span>
              )}
            </div>
          </div>

          {/* ── Notes log ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                Historial de notas ({noteLog.length})
              </p>
            </div>

            {/* Add new note */}
            <div className="space-y-2">
              <textarea
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Escribir una nueva nota..."
                rows={2}
                className="input text-sm resize-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAddNote()
                }}
              />
              {noteError && (
                <p className="text-xs text-red-600 dark:text-red-400">{noteError}</p>
              )}
              <button
                onClick={handleAddNote}
                disabled={addingNote || !newNote.trim()}
                className="btn-secondary flex items-center gap-1.5 text-sm disabled:opacity-50"
              >
                <Plus size={14} />
                {addingNote ? 'Agregando...' : 'Agregar nota'}
                <span className="text-xs text-gray-400 ml-1">Ctrl+Enter</span>
              </button>
            </div>

            {/* Notes list */}
            {noteLog.length === 0 ? (
              <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4 italic">
                Sin notas registradas
              </p>
            ) : (
              <div className="space-y-2">
                {noteLog.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    ticketKey={ticket.key}
                    onUpdated={handleNoteUpdated}
                    onDeleted={handleNoteDeleted}
                  />
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}
