function requireEnv(key: string): string {
  const value = import.meta.env[key]
  if (!value) {
    throw new Error(`Variable d'environnement manquante: ${key}`)
  }
  return value
}

export const config = {
  supabase: {
    url: requireEnv('VITE_SUPABASE_URL'),
    anonKey: requireEnv('VITE_SUPABASE_ANON_KEY'),
  },
  app: {
    name: 'Bon Appétit',
    currency: 'XOF',
    currencySymbol: 'FCFA',
  },
  master: {
    email: 'emmanuelkyojuro@gmail.com',
  },
} as const
