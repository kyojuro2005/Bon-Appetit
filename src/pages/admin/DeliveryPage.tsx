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
        {/* Icône principale */}
        <div className="relative mb-6">
          <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-brand-300 bg-brand-50 dark:border-brand-800 dark:bg-brand-950/20">
            <Truck className="h-11 w-11 text-brand-600 dark:text-brand-400" />
          </div>
          <span className="absolute -right-1 -top-1 rounded-full bg-brand-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            Bientôt
          </span>
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          Module Livraison
        </h2>
        <p className="mt-2 max-w-md text-sm text-gray-500 dark:text-gray-400">
          Le module de livraison est en cours de développement. Il sera disponible très prochainement
          avec l'intégration complète du réseau de livreurs et coursiers indépendants au Togo.
        </p>

        {/* Badge "Bientôt disponible" */}
        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-5 py-2.5 dark:border-brand-800 dark:bg-brand-950/20">
          <Clock className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          <span className="text-sm font-semibold text-brand-700 dark:text-brand-300">
            Bientôt disponible
          </span>
        </div>

        {/* Fonctionnalités à venir */}
        <div className="mt-10 grid max-w-2xl gap-4 sm:grid-cols-3">
          {[
            {
              icon: Truck,
              title: 'Réseau de livreurs',
              desc: 'Connectez-vous à notre réseau de coursiers indépendants à Lomé et ses environs.',
            },
            {
              icon: Smartphone,
              title: 'App coursier dédiée',
              desc: 'Application mobile dédiée permettant la gestion des livraisons en temps réel.',
            },
            {
              icon: MapPin,
              title: 'Suivi GPS en direct',
              desc: 'Vos clients suivront la progression de leur livraison sur une carte interactive.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="text-left opacity-70">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 dark:bg-[#202020]">
                <Icon className="h-5 w-5 text-gray-500" />
              </div>
              <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">{title}</h3>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{desc}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
