import { useEffect, useState } from 'react'
import { getSession, fetchRestaurantByOwner } from '@/services/api'
import { useAuthStore } from '@/stores/authStore'
import { supabase } from '@/lib/supabase'
import { config } from '@/config'

export function useAuthInit() {
  const [loading, setLoading] = useState(true)
  const { setUser, setRestaurant } = useAuthStore()

  useEffect(() => {
    async function init() {
      try {
        const { data: { session } } = await getSession()
        if (session?.user) {
          setUser(session.user)
          const isMaster = session.user.email?.toLowerCase() === config.master.email.toLowerCase()
          if (!isMaster) {
            const restaurant = await fetchRestaurantByOwner(session.user.id)
            setRestaurant(restaurant)
          } else {
            setRestaurant(null)
          }
        }
      } catch (err) {
        console.error('Erreur initialisation session:', err)
      } finally {
        setLoading(false)
      }
    }

    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        setUser(session.user)
        const isMaster = session.user.email?.toLowerCase() === config.master.email.toLowerCase()
        if (!isMaster) {
          const restaurant = await fetchRestaurantByOwner(session.user.id)
          setRestaurant(restaurant)
        } else {
          setRestaurant(null)
        }
      } else {
        setUser(null)
        setRestaurant(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [setUser, setRestaurant])

  return { loading }
}
