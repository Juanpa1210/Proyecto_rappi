import { useState, useEffect } from 'react'
import { getJiraConfig, saveJiraConfig, testJiraConfig } from '../api/client'
import { Settings as SettingsIcon, CheckCircle, XCircle, Loader, Globe } from 'lucide-react'
import clsx from 'clsx'

const ALL_COUNTRIES = [
  { code: 'AR', label: '🇦🇷 Argentina' },
  { code: 'CO', label: '🇨🇴 Colombia' },
  { code: 'CL', label: '🇨🇱 Chile' },
  { code: 'PE', label: '🇵🇪 Perú' },
  { code: 'EC', label: '🇪🇨 Ecuador' },
  { code: 'MX', label: '🇲🇽 México' },
  { code: 'BR', label: '🇧🇷 Brasil' },
  { code: 'UY', label: '🇺🇾 Uruguay' },
]

export default function Settings() {
  const [form, setForm] = useState({
    base_url: 'https://rappidev.atlassian.net',
    email: '',
    api_token: '',
    itsupport_project: 'ITSUPPORT',
    itonb_project: 'ITONB',
    active_countries: '',
  })
  const [selectedCountries, setSelectedCountries] = useState([]) // array of codes
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [message, setMessage] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    getJiraConfig()
      .then((res) => {
        setForm((f) => ({
          ...f,
          base_url: res.data.base_url,
          email: res.data.email,
          itsupport_project: res.data.itsupport_project,
          itonb_project: res.data.itonb_project,
          active_countries: res.data.active_countries || '',
          api_token: '',
        }))
        // Parse stored countries
        if (res.data.active_countries) {
          setSelectedCountries(res.data.active_countries.split(',').map((c) => c.trim()).filter(Boolean))
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const toggleCountry = (code) => {
    setSelectedCountries((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    )
  }

  const selectAll = () => setSelectedCountries(ALL_COUNTRIES.map((c) => c.code))
  const clearAll = () => setSelectedCountries([])

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await testJiraConfig(form)
      setTestResult(res.data.success)
    } catch {
      setTestResult(false)
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      const payload = {
        ...form,
        active_countries: selectedCountries.join(','),
      }
      await saveJiraConfig(payload)
      setMessage({ type: 'success', text: 'Configuración guardada correctamente' })
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Error guardando configuración' })
    } finally {
      setSaving(false)
    }
  }

  const countryLabel = selectedCountries.length === 0
    ? 'Todos los países (sin filtro)'
    : selectedCountries.length === ALL_COUNTRIES.length
    ? 'Todos los países seleccionados'
    : `${selectedCountries.length} país${selectedCountries.length > 1 ? 'es' : ''} seleccionado${selectedCountries.length > 1 ? 's' : ''}`

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Configuración</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Administrá las credenciales y opciones del sistema</p>
      </div>

      {/* Jira Config */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
            <SettingsIcon size={20} className="text-blue-600" />
          </div>
          <div>
            <h2 className="font-semibold text-gray-800">Conexión Jira</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">API Token para acceder a los proyectos ITSUPPORT e ITONB</p>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-400 text-sm">Cargando configuración...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            {message && (
              <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                {message.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
                {message.text}
              </div>
            )}

            {/* Credentials */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">URL de Jira</label>
              <input value={form.base_url} onChange={(e) => set('base_url', e.target.value)} className="input" placeholder="https://tudominio.atlassian.net" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email de cuenta Jira</label>
              <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="input" placeholder="tu@email.com" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                API Token
                {form.api_token === '' && (
                  <span className="ml-2 text-xs text-green-600 font-normal">✓ Token guardado (dejá vacío para mantenerlo)</span>
                )}
              </label>
              <input
                type="password"
                value={form.api_token}
                onChange={(e) => set('api_token', e.target.value)}
                className="input"
                placeholder="Dejar vacío para mantener el token actual"
              />
              <p className="text-xs text-gray-400 mt-1">
                Generá tu token en{' '}
                <a href="https://id.atlassian.com/manage-api-tokens" target="_blank" rel="noopener noreferrer" className="text-orange-500 hover:underline">
                  id.atlassian.com/manage-api-tokens
                </a>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Proyecto Cambios</label>
                <input value={form.itsupport_project} onChange={(e) => set('itsupport_project', e.target.value)} className="input" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Proyecto Altas/Bajas</label>
                <input value={form.itonb_project} onChange={(e) => set('itonb_project', e.target.value)} className="input" />
              </div>
            </div>

            {/* Test connection */}
            <div className="flex items-center gap-3">
              <button type="button" onClick={handleTest} disabled={testing} className="btn-secondary flex items-center gap-2 text-sm">
                {testing ? <Loader size={14} className="animate-spin" /> : null}
                Probar conexión
              </button>
              {testResult === true && (
                <span className="flex items-center gap-1 text-green-600 text-sm font-medium">
                  <CheckCircle size={16} /> Conexión exitosa
                </span>
              )}
              {testResult === false && (
                <span className="flex items-center gap-1 text-red-600 text-sm font-medium">
                  <XCircle size={16} /> No se pudo conectar
                </span>
              )}
            </div>

            {/* ── Country filter ──────────────────────────────────────── */}
            <div className="border-t pt-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
                  <Globe size={16} className="text-orange-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-800 text-sm">Países activos</p>
                  <p className="text-xs text-gray-500">
                    Seleccioná los países cuyos tickets querés traer de Jira. Sin selección = todos los países.
                  </p>
                </div>
              </div>

              {/* Selection summary + quick actions */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-500 dark:text-gray-400">{countryLabel}</span>
                <div className="flex gap-2">
                  <button type="button" onClick={selectAll} className="text-xs text-orange-500 hover:underline">
                    Seleccionar todos
                  </button>
                  <span className="text-gray-300">|</span>
                  <button type="button" onClick={clearAll} className="text-xs text-gray-400 hover:underline">
                    Limpiar
                  </button>
                </div>
              </div>

              {/* Country checkboxes grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ALL_COUNTRIES.map(({ code, label }) => {
                  const active = selectedCountries.includes(code)
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleCountry(code)}
                      className={clsx(
                        'flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all',
                        active
                          ? 'bg-orange-50 border-orange-400 text-orange-700'
                          : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                      )}
                    >
                      <div className={clsx(
                        'w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors',
                        active ? 'bg-orange-500 border-orange-500' : 'border-gray-300'
                      )}>
                        {active && (
                          <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 10">
                            <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </div>
                      <span>{label}</span>
                    </button>
                  )
                })}
              </div>

              {selectedCountries.length > 0 && (
                <p className="mt-2 text-xs text-gray-400">
                  Solo se traerán tickets de: <strong>{selectedCountries.join(', ')}</strong>
                </p>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t">
              <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
                {saving ? 'Guardando...' : 'Guardar configuración'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Info */}
      <div className="card bg-blue-50 border-blue-100">
        <h3 className="font-medium text-blue-800 mb-2">Próximas opciones de configuración</h3>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• Notificaciones por email</li>
          <li>• Sincronización automática de tickets</li>
          <li>• Exportación de reportes</li>
        </ul>
      </div>
    </div>
  )
}
