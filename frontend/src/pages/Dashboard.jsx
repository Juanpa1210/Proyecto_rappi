import { useState, useEffect } from 'react'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { getDashboardStats, dateMonthsAgo, dateYearsAgo } from '../api/client'
import { useAuth } from '../context/AuthContext'
import {
  TrendingUp, ArrowUpCircle, ArrowDownCircle, RefreshCw,
  Filter, Clock, CheckCircle, AlertCircle, Calendar,
} from 'lucide-react'
import clsx from 'clsx'

// ── Constants ─────────────────────────────────────────────────────────────────

const COUNTRIES = ['', 'AR', 'CO', 'CL', 'PE', 'EC', 'MX', 'BR', 'UY']
const COLORS = ['#FF441F', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16']

const PERIODS = [
  { label: 'Hoy',    getDate: () => new Date().toISOString().split('T')[0] },
  { label: 'Semana', getDate: () => { const d = new Date(); d.setDate(d.getDate() - 7); return d.toISOString().split('T')[0] } },
  { label: 'Mes',    getDate: () => dateMonthsAgo(1) },
  { label: 'Año',    getDate: () => dateYearsAgo(1) },
  { label: 'Todos',  getDate: () => null },
]

const CATEGORIES = [
  { value: '',       label: 'Todos',   icon: TrendingUp,     color: 'bg-orange-500', sla: null },
  { value: 'alta',   label: 'Altas',   icon: ArrowUpCircle,  color: 'bg-green-500',  sla: 5 },
  { value: 'baja',   label: 'Bajas',   icon: ArrowDownCircle,color: 'bg-red-500',    sla: 7 },
  { value: 'cambio', label: 'Cambios', icon: RefreshCw,      color: 'bg-blue-500',   sla: 3 },
]

// ── Sub-components ────────────────────────────────────────────────────────────

function StatCard({ title, value, icon: Icon, color, subtitle }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon size={22} className="text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-gray-800 dark:text-gray-100 truncate">{value ?? '—'}</p>
        <p className="text-sm font-medium text-gray-600 dark:text-gray-300">{title}</p>
        {subtitle && <p className="text-xs text-gray-400 dark:text-gray-500">{subtitle}</p>}
      </div>
    </div>
  )
}

/** Circular SLA gauge (SVG). Circumference ≈ 100 when r=15.9. */
function SlaGauge({ pct }) {
  const safe = pct ?? 0
  const color = safe >= 80 ? '#10B981' : safe >= 60 ? '#F59E0B' : '#EF4444'
  const dash = `${safe} 100`

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div className="relative w-28 h-28">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
          {/* Track */}
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e5e7eb" strokeWidth="3" />
          {/* Fill */}
          <circle
            cx="18" cy="18" r="15.9" fill="none"
            stroke={color} strokeWidth="3"
            strokeDasharray={dash}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold leading-none" style={{ color }}>
            {pct != null ? `${pct}%` : '—'}
          </span>
          <span className="text-[9px] text-gray-400 mt-0.5">SLA</span>
        </div>
      </div>
      <p className="text-xs text-gray-500">Cumplimiento</p>
    </div>
  )
}

function MetricBox({ value, label, colorClass }) {
  return (
    <div className={`rounded-xl p-3 text-center ${colorClass}`}>
      <p className="text-2xl font-bold leading-tight">{value ?? '—'}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function Dashboard() {
  const { user, isAdmin } = useAuth()
  const [stats, setStats]         = useState(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState('')
  const [country, setCountry]     = useState(isAdmin ? '' : user?.country || '')
  const [periodIdx, setPeriodIdx] = useState(2)   // default: Mes
  const [category, setCategory]   = useState('')   // '' = Todos

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (country)  params.country  = country
      if (category) params.category = category
      const dateFrom = PERIODS[periodIdx].getDate()
      if (dateFrom) params.date_from = dateFrom
      const res = await getDashboardStats(params)
      setStats(res.data)
    } catch (e) {
      setError(e.response?.data?.detail || 'Error cargando datos')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [country, periodIdx, category])

  const byCountryData = stats
    ? Object.entries(stats.by_country)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
    : []

  const byStatusData = stats
    ? Object.entries(stats.by_status)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
    : []

  const sla      = stats?.sla
  const activeCat = CATEGORIES.find(c => c.value === category)

  return (
    <div className="space-y-5">

      {/* ── Page header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Resumen de tickets Jira</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Period selector */}
          <div className="flex items-center gap-1.5">
            <Calendar size={15} className="text-gray-400 shrink-0" />
            <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
              {PERIODS.map((p, i) => (
                <button
                  key={p.label}
                  onClick={() => setPeriodIdx(i)}
                  className={clsx(
                    'px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                    periodIdx === i
                      ? 'bg-white shadow text-orange-600'
                      : 'text-gray-500 hover:text-gray-700'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Country filter (admin only) */}
          {isAdmin && (
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-gray-400" />
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="input !w-auto text-sm"
              >
                <option value="">Todos los países</option>
                {COUNTRIES.filter(Boolean).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          )}

          <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Actualizar
          </button>
        </div>
      </div>

      {/* ── Category tabs ── */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {CATEGORIES.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setCategory(value)}
            className={clsx(
              'px-4 py-2 rounded-md text-sm font-medium transition-colors',
              category === value
                ? 'bg-white shadow text-orange-600'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* ── Loading skeleton ── */}
      {loading && !stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card animate-pulse h-24 bg-gray-100" />
          ))}
        </div>
      )}

      {stats && (
        <>
          {/* ── KPI cards ── */}
          {category === '' ? (
            // "Todos" view — show category breakdown
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total Tickets"
                value={stats.total_tickets}
                icon={TrendingUp}
                color="bg-orange-500"
              />
              <StatCard
                title="Altas"
                value={stats.altas}
                icon={ArrowUpCircle}
                color="bg-green-500"
                subtitle="Entregas de equipo"
              />
              <StatCard
                title="Bajas"
                value={stats.bajas}
                icon={ArrowDownCircle}
                color="bg-red-500"
                subtitle="Recupero de activos"
              />
              <StatCard
                title="Cambios"
                value={stats.cambios}
                icon={RefreshCw}
                color="bg-blue-500"
                subtitle="Cambios de equipo"
              />
            </div>
          ) : (
            // Category view — show total + SLA KPIs
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title={`Total ${activeCat?.label}`}
                value={stats.total_tickets}
                icon={activeCat?.icon || TrendingUp}
                color={activeCat?.color || 'bg-orange-500'}
              />
              <StatCard
                title="Cumplimiento SLA"
                value={sla?.sla_compliance_pct != null ? `${sla.sla_compliance_pct}%` : '—'}
                icon={CheckCircle}
                color={
                  sla?.sla_compliance_pct == null  ? 'bg-gray-400'
                  : sla.sla_compliance_pct >= 80   ? 'bg-green-500'
                  : sla.sla_compliance_pct >= 60   ? 'bg-yellow-500'
                  : 'bg-red-500'
                }
                subtitle={`Objetivo: ${activeCat?.sla} días`}
              />
              <StatCard
                title="Tiempo prom. resolución"
                value={sla?.avg_resolution_days != null ? `${sla.avg_resolution_days}d` : '—'}
                icon={Clock}
                color="bg-purple-500"
                subtitle={`${sla?.total_resolved ?? 0} tickets resueltos`}
              />
              <StatCard
                title="Antigüedad prom. abiertos"
                value={sla?.avg_active_age_days != null ? `${sla.avg_active_age_days}d` : '—'}
                icon={AlertCircle}
                color={
                  sla?.avg_active_age_days == null                    ? 'bg-gray-400'
                  : sla.avg_active_age_days > (activeCat?.sla ?? 5)   ? 'bg-red-500'
                  : 'bg-teal-500'
                }
                subtitle={`${sla?.total_active ?? 0} tickets abiertos`}
              />
            </div>
          )}

          {/* ── SLA panel ── */}
          <div className="card">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <h3 className="font-semibold text-gray-700">
                SLA {activeCat && activeCat.value ? `— ${activeCat.label}` : 'General'}
              </h3>
              {activeCat?.sla && (
                <span className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                  Objetivo: {activeCat.sla} días calendario
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-6 items-center">
              <SlaGauge pct={sla?.sla_compliance_pct} />

              <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3 min-w-0">
                <MetricBox
                  value={sla?.within_sla}
                  label="Dentro del SLA"
                  colorClass="bg-green-50 text-green-700"
                />
                <MetricBox
                  value={sla?.breached_sla}
                  label="Fuera del SLA"
                  colorClass="bg-red-50 text-red-700"
                />
                <MetricBox
                  value={sla?.avg_resolution_days != null ? `${sla.avg_resolution_days}d` : null}
                  label="Días prom. resolución"
                  colorClass="bg-blue-50 text-blue-700"
                />
                <MetricBox
                  value={sla?.avg_active_age_days != null ? `${sla.avg_active_age_days}d` : null}
                  label="Días prom. abiertos"
                  colorClass="bg-orange-50 text-orange-700"
                />
              </div>
            </div>
          </div>

          {/* ── Charts row ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Tickets por Mes */}
            <div className="card">
              <h3 className="font-semibold text-gray-700 mb-4">Tickets por Mes</h3>
              {stats.by_month.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={stats.by_month}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke="#FF441F"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      name="Tickets"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-gray-400 text-sm text-center py-10">Sin datos en este período</p>
              )}
            </div>

            {/* Tickets por Estado */}
            <div className="card">
              <h3 className="font-semibold text-gray-700 mb-4">
                Estados{activeCat?.value ? ` — ${activeCat.label}` : ''}
              </h3>
              {byStatusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={byStatusData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      dataKey="name"
                      type="category"
                      tick={{ fontSize: 11 }}
                      width={140}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="value"
                      fill="#FF441F"
                      radius={[0, 4, 4, 0]}
                      name="Cantidad"
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-gray-400 text-sm text-center py-10">Sin datos</p>
              )}
            </div>
          </div>

          {/* ── Por país (admin only) ── */}
          {isAdmin && byCountryData.length > 0 && (
            <div className="card">
              <h3 className="font-semibold text-gray-700 mb-4">Distribución por País</h3>
              <div className="flex flex-col lg:flex-row items-center gap-6">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={byCountryData}
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      dataKey="value"
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                    >
                      {byCountryData.map((_, index) => (
                        <Cell key={index} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>

                <div className="flex flex-wrap gap-2 justify-center lg:justify-start">
                  {byCountryData.map((item, index) => (
                    <div key={item.name} className="flex items-center gap-2 text-sm">
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ background: COLORS[index % COLORS.length] }}
                      />
                      <span className="text-gray-600">
                        {item.name}: <strong>{item.value}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
