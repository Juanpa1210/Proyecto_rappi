import { useState, useEffect } from 'react'
import { getApprovalQueue, updateProviderStatus } from '../api/client'
import { CheckCircle, XCircle, RefreshCw, ClipboardCheck, ExternalLink, AlertTriangle } from 'lucide-react'
import clsx from 'clsx'
import TicketModal from '../components/TicketModal'

const categoryColors = {
  alta:   'bg-green-100 text-green-700',
  baja:   'bg-red-100 text-red-700',
  cambio: 'bg-blue-100 text-blue-700',
}

const categoryLabels = {
  alta: 'Alta', baja: 'Baja', cambio: 'Cambio',
}

// ── Confirmation dialog ───────────────────────────────────────────────────────

function ConfirmDialog({ ticket, action, onConfirm, onCancel }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const isApprove = action === 'aprobado'

  const handleConfirm = async () => {
    setSaving(true)
    await onConfirm(ticket, action, note)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className={clsx(
            'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
            isApprove ? 'bg-green-100' : 'bg-red-100'
          )}>
            {isApprove
              ? <CheckCircle size={22} className="text-green-600" />
              : <XCircle   size={22} className="text-red-600" />
            }
          </div>
          <div>
            <p className="font-bold text-gray-800 dark:text-gray-100">
              {isApprove ? 'Aprobar ticket' : 'Rechazar ticket'}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">{ticket.key}</p>
          </div>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300">
          {isApprove
            ? 'El ticket quedará marcado como aprobado. Vas a poder cargarlo a Jira más adelante.'
            : 'El ticket será rechazado y el proveedor será notificado para revisar el proceso.'}
        </p>

        <div>
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">
            {isApprove ? 'Observaciones (opcional)' : 'Motivo del rechazo (opcional)'}
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder={isApprove ? 'Todo correcto, listo para cargar...' : 'Falta documentación, equipo no devuelto...'}
            className="input text-sm resize-none"
          />
        </div>

        <div className="flex gap-3 justify-end">
          <button onClick={onCancel} className="btn-secondary text-sm">
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={saving}
            className={clsx(
              'flex items-center gap-2 text-sm px-4 py-2 rounded-xl font-medium text-white transition-colors disabled:opacity-60',
              isApprove ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
            )}
          >
            {isApprove ? <CheckCircle size={15} /> : <XCircle size={15} />}
            {saving ? 'Guardando...' : isApprove ? 'Confirmar aprobación' : 'Confirmar rechazo'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Ticket approval card ──────────────────────────────────────────────────────

function ApprovalCard({ ticket, onApprove, onReject, onClick }) {
  const jiraUrl = `https://rappidev.atlassian.net/browse/${ticket.key}`
  const employeeName = [ticket.employee_firstname, ticket.employee_lastname].filter(Boolean).join(' ') || '—'

  return (
    <div
      className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
      onClick={() => onClick(ticket)}
    >
      {/* Card header */}
      <div className="px-5 pt-5 pb-4 border-b border-gray-50 dark:border-gray-700">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <a
                href={jiraUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono font-bold text-orange-600 hover:underline flex items-center gap-1 text-sm"
                onClick={(e) => e.stopPropagation()}
              >
                {ticket.key} <ExternalLink size={12} />
              </a>
              {ticket.ticket_category && (
                <span className={clsx('badge', categoryColors[ticket.ticket_category])}>
                  {categoryLabels[ticket.ticket_category]}
                </span>
              )}
              {ticket.country && (
                <span className="badge bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                  {ticket.country}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-700 dark:text-gray-200 font-medium leading-snug line-clamp-2">
              {ticket.summary}
            </p>
          </div>
        </div>
      </div>

      {/* Card body */}
      <div className="px-5 py-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-gray-500 dark:text-gray-400">
        <div>
          <span className="uppercase tracking-wider font-semibold block mb-0.5">Empleado</span>
          <span className="text-gray-700 dark:text-gray-200">{employeeName}</span>
        </div>
        <div>
          <span className="uppercase tracking-wider font-semibold block mb-0.5">Finalizado por</span>
          <span className="text-gray-700 dark:text-gray-200">{ticket.provider_updated_by || '—'}</span>
        </div>
        <div>
          <span className="uppercase tracking-wider font-semibold block mb-0.5">Fecha finalización</span>
          <span className="text-gray-700 dark:text-gray-200">
            {ticket.provider_updated_at
              ? new Date(ticket.provider_updated_at.endsWith('Z') ? ticket.provider_updated_at : ticket.provider_updated_at + 'Z')
                  .toLocaleString('es-AR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' })
              : '—'}
          </span>
        </div>
        {ticket.provider_notes && (
          <div className="col-span-2">
            <span className="uppercase tracking-wider font-semibold block mb-0.5">Nota del proveedor</span>
            <span className="text-gray-700 dark:text-gray-200 italic">"{ticket.provider_notes}"</span>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div
        className="px-5 py-3 border-t border-gray-50 dark:border-gray-700 flex gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => onApprove(ticket)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/40 text-green-700 dark:text-green-400 text-sm font-medium transition-colors border border-green-200 dark:border-green-700"
        >
          <CheckCircle size={15} /> Aprobar
        </button>
        <button
          onClick={() => onReject(ticket)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-700 dark:text-red-400 text-sm font-medium transition-colors border border-red-200 dark:border-red-700"
        >
          <XCircle size={15} /> Rechazar
        </button>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function Approval() {
  const [tickets, setTickets]           = useState([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState('')
  const [confirm, setConfirm]           = useState(null)  // { ticket, action }
  const [selectedTicket, setSelectedTicket] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getApprovalQueue()
      setTickets(res.data.tickets)
    } catch (e) {
      setError(e.response?.data?.detail || 'Error cargando cola de aprobación')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleAction = async (ticket, action, note) => {
    try {
      await updateProviderStatus(ticket.key, {
        ticket_category: ticket.ticket_category,
        provider_status: action,
        notes: note || null,
      })
      setTickets((prev) => prev.filter((t) => t.key !== ticket.key))
      setConfirm(null)
    } catch (e) {
      alert(e.response?.data?.detail || 'Error al actualizar estado')
    }
  }

  const handleStatusSaved = (ticketKey, newStatus) => {
    // If ticket is no longer "finalizado" (approved/rejected), remove from queue
    if (newStatus !== 'finalizado') {
      setTickets((prev) => prev.filter((t) => t.key !== ticketKey))
    }
  }

  return (
    <div className="space-y-6">
      {/* Confirm dialog */}
      {confirm && (
        <ConfirmDialog
          ticket={confirm.ticket}
          action={confirm.action}
          onConfirm={handleAction}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* Ticket detail modal */}
      {selectedTicket && (
        <TicketModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          onStatusSaved={handleStatusSaved}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Cola de Aprobación</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {loading ? 'Cargando...' : `${tickets.length} ticket${tickets.length !== 1 ? 's' : ''} esperando revisión`}
          </p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl text-sm text-amber-800 dark:text-amber-300">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
        <p>
          Estos tickets fueron marcados como <strong>Finalizados</strong> por los proveedores.
          Revisá la información y decidí si aprobar o rechazar cada uno. La carga a Jira se habilitará próximamente.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-xl text-red-700 dark:text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 h-52 animate-pulse" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4">
            <ClipboardCheck size={28} className="text-green-600 dark:text-green-400" />
          </div>
          <p className="text-lg font-semibold text-gray-700 dark:text-gray-200">Todo al día</p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">No hay tickets pendientes de aprobación</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tickets.map((t) => (
            <ApprovalCard
              key={t.key}
              ticket={t}
              onApprove={(ticket) => setConfirm({ ticket, action: 'aprobado' })}
              onReject={(ticket)  => setConfirm({ ticket, action: 'rechazado' })}
              onClick={setSelectedTicket}
            />
          ))}
        </div>
      )}
    </div>
  )
}
