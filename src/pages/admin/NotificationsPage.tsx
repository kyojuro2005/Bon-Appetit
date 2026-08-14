import { useEffect, useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/stores/authStore'
import { fetchNotifications, markNotificationRead, markAllNotificationsRead } from '@/services/api'
import { formatDateTime } from '@/lib/utils'
import type { AppNotification } from '@/types'

export function NotificationsPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [notifications, setNotifications] = useState<AppNotification[]>([])

  const loadNotifications = async () => {
    if (!restaurant) return
    const data = await fetchNotifications(restaurant.id)
    setNotifications(data)
  }

  useEffect(() => {
    loadNotifications()
  }, [restaurant])

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id)
    loadNotifications()
  }

  const handleMarkAllRead = async () => {
    if (!restaurant) return
    await markAllNotificationsRead(restaurant.id)
    loadNotifications()
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length

  return (
    <div>
      <AdminPageHeader
        title="Notifications"
        subtitle={`${unreadCount} non lue${unreadCount > 1 ? 's' : ''}`}
      />

      <div className="p-4 lg:p-8">
        {unreadCount > 0 && (
          <div className="mb-4 flex justify-end">
            <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="h-4 w-4" />
              Tout marquer comme lu
            </Button>
          </div>
        )}

        <div className="space-y-2">
          {notifications.map((notif) => (
            <Card
              key={notif.id}
              className={`flex items-start gap-3 ${!notif.is_read ? 'border-brand-300 dark:border-brand-700' : ''}`}
              onClick={() => !notif.is_read && handleMarkRead(notif.id)}
            >
              <div className={`rounded-lg p-2 ${notif.is_read ? 'bg-gray-100 dark:bg-gray-800' : 'bg-brand-100 dark:bg-brand-900/30'}`}>
                <Bell className={`h-4 w-4 ${notif.is_read ? 'text-gray-500' : 'text-brand-600'}`} />
              </div>
              <div className="flex-1">
                <p className={`text-sm ${!notif.is_read ? 'font-semibold' : ''}`}>{notif.title}</p>
                <p className="text-sm text-gray-500">{notif.message}</p>
                <p className="mt-1 text-xs text-gray-400">{formatDateTime(notif.created_at)}</p>
              </div>
            </Card>
          ))}
          {notifications.length === 0 && (
            <p className="text-center text-gray-500 py-8">Aucune notification</p>
          )}
        </div>
      </div>
    </div>
  )
}
