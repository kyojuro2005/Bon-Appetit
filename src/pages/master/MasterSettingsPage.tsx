import { Sun, Moon, KeyRound, Server, Check } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { config } from '@/config'

export function MasterSettingsPage() {
  const { theme, setTheme } = useThemeStore()

  const masterPermissions = [
    { name: 'Super Admin Total', description: 'Accès complet à la supervision globale de la plateforme', active: true },
    { name: 'Gestion des tenants', description: 'Création manuelle, modification, suspension et suppression des restaurants', active: true },
    { name: 'Isolation stricte', description: 'Cloisonnement serveur interdisant l\'accès aux dashboards opérationnels restaurants', active: true },
    { name: 'Audit & Sécurité RLS', description: 'Politiques PostgreSQL Row Level Security actives côté serveur', active: true },
    { name: 'Gestion avancée des abonnements (Extensible)', description: 'Module de facturation et plans d\'abonnements futurs', active: false, badge: 'Prévu' },
    { name: 'Gestion des coursiers & livraisons (Extensible)', description: 'Intégration de la flotte de livraison indépendante', active: false, badge: 'Prévu' },
  ]

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">
          Paramètres Master
        </h1>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Configuration de l'espace Super Admin, personnalisation visuelle et architecture des permissions.
        </p>
      </div>

      {/* Thème visuel */}
      <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414]">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400">
            {theme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </div>
          <div>
            <h2 className="text-xs font-bold text-gray-900 dark:text-white">
              Apparence & Thème
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Personnalisez l'affichage pour votre espace de gestion
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => setTheme('light')}
            className={`flex items-center justify-between rounded-lg border p-3 text-left transition-all ${
              theme === 'light'
                ? 'border-brand-600 bg-brand-50/50 dark:bg-transparent shadow-sm'
                : 'border-gray-200 hover:border-gray-300 dark:border-[#262626]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-800">
                <Sun className="h-3.5 w-3.5 text-amber-500" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-900 dark:text-white">Thème Clair</p>
                <p className="text-[10px] text-gray-500">Écru (#FAF6F1) + Terracotta</p>
              </div>
            </div>
            {theme === 'light' && <Check className="h-4 w-4 text-brand-600" />}
          </button>

          <button
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-between rounded-lg border p-3 text-left transition-all ${
              theme === 'dark'
                ? 'border-brand-600 bg-[#1c1c1c] shadow-sm'
                : 'border-gray-200 hover:border-gray-300 dark:border-[#262626]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#333] bg-[#0d0d0d] text-white">
                <Moon className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-900 dark:text-white">Thème Sombre</p>
                <p className="text-[10px] text-gray-400">Café nuit (#12100E) + Terracotta</p>
              </div>
            </div>
            {theme === 'dark' && <Check className="h-4 w-4 text-brand-500" />}
          </button>
        </div>
      </div>

      {/* Profil Super Admin */}
      <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414]">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-100 text-gray-800 dark:bg-[#202020] dark:text-gray-200">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-gray-900 dark:text-white">
              Identifiant Super Admin
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Compte administrateur racine de la plateforme
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-gray-100 bg-gray-50 p-3 dark:border-[#202020] dark:bg-[#0d0d0d]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <span className="text-[10px] font-semibold uppercase text-gray-400">Email Master dédié</span>
              <p className="font-mono text-xs font-semibold text-gray-900 dark:text-white">
                {config.master.email}
              </p>
            </div>
            <span className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-400">
              Vérifié & Cloisonné
            </span>
          </div>
        </div>
      </div>

      {/* Architecture des Permissions */}
      <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414]">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
            <Server className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-gray-900 dark:text-white">
              Architecture des Permissions Extensibles
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Matrice des rôles et droits d'administration de la plateforme
            </p>
          </div>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-[#202020]">
          {masterPermissions.map((perm, idx) => (
            <div key={idx} className="py-2.5 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-900 dark:text-white">
                    {perm.name}
                  </span>
                  {perm.badge && (
                    <span className="rounded bg-gray-100 dark:bg-[#262626] px-1.5 py-0.2 text-[9px] font-medium text-gray-600 dark:text-gray-400">
                      {perm.badge}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {perm.description}
                </p>
              </div>

              {perm.active ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Check className="h-3 w-3" />
                  Actif
                </span>
              ) : (
                <span className="text-[11px] text-gray-400 shrink-0">Bientôt</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
