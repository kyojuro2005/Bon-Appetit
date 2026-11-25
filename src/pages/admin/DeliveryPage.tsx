import { Truck, Clock, Smartphone, MapPin } from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Card } from '@/components/ui/Card'

export function DeliveryPage() {
  return (
    <div>
      <AdminPageHeader
        title="Livraison"
        subtitle="Module de gestion des livraisons et coursiers"
      />

      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        {/* Emblème professionnel */}
        <div className="relative mb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
            <Truck className="h-8 w-8 stroke-[1.75]" />
          </div>
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gray-900 dark:bg-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white dark:text-gray-900 border border-gray-200 dark:border-transparent">
            En développement
          </span>
        </div>

        <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">
          Gestion des Livraisons & Coursiers
        </h2>
        <p className="mt-2 max-w-md text-xs text-gray-500 dark:text-gray-400">
          Module opérationnel pour interconnecter votre restaurant aux coursiers indépendants de Lomé et gérer vos expéditions.
        </p>

        {/* Badge sobre */}
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-700 dark:border-[#262626] dark:bg-[#161616] dark:text-gray-300">
          <Clock className="h-3.5 w-3.5 text-gray-400" />
          <span>Lancement prévu prochainement</span>
        </div>

        {/* Fonctionnalités à venir */}
        <div className="mt-8 grid max-w-2xl gap-3 sm:grid-cols-3">
          {[
            {
              icon: Truck,
              title: 'Réseau de livreurs',
              desc: 'Attribution directe aux coursiers de Lomé et ses environs.',
            },
            {
              icon: Smartphone,
              title: 'Lien coursier dédié',
              desc: 'Interface simple de confirmation de retrait et livraison.',
            },
            {
              icon: MapPin,
              title: 'Repères Lomé & GPS',
              desc: 'Adresses adaptées aux repères urbains et géolocalisation.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="text-left border border-gray-200 dark:border-[#262626] p-4">
              <Icon className="h-5 w-5 text-brand-600 dark:text-brand-400 mb-2.5 stroke-[1.75]" />
              <h3 className="text-xs font-bold text-gray-900 dark:text-white">{title}</h3>
              <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">{desc}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
