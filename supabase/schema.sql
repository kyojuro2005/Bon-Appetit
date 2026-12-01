-- Bon Appétit - Schéma Supabase
-- Exécuter dans l'éditeur SQL Supabase

-- Extension UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enum des statuts de commande
DO $$ BEGIN
  CREATE TYPE order_status AS ENUM ('pending', 'preparing', 'ready', 'served', 'validated', 'reported');
EXCEPTION
  WHEN duplicate_object THEN
    -- Ajout des nouvelles valeurs si l'enum existait déjà
    BEGIN
      ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'preparing';
      ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'served';
    EXCEPTION
      WHEN others THEN null;
    END;
END $$;

-- Restaurants (Multi-tenants & Support Master)
CREATE TABLE IF NOT EXISTS restaurants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_name TEXT,
  owner_phone TEXT,
  owner_email TEXT,
  name TEXT NOT NULL DEFAULT 'Mon Restaurant',
  slug TEXT UNIQUE NOT NULL,
  logo_url TEXT,
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'trial', 'cancelled', 'suspended')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  suspension_reason TEXT,
  app_lock_password TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migration douce si la table existait déjà sans ces colonnes
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS owner_name TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS owner_phone TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS owner_email TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS suspension_reason TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'Lomé';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS district TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS landmark TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS promo_banner TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS promo_banner_active BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS slogan TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS payment_phone_primary TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS payment_phone_secondary TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS payment_operator_primary TEXT DEFAULT 'mixx';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS payment_operator_secondary TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS payment_card_number TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS payment_card_expiry TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS payment_card_holder TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS subscription_plan TEXT DEFAULT 'trial';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS subscription_started_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS subscription_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days');
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS grace_period_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '16 days');

-- Promotions sur les plats
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS promo_price NUMERIC(10, 2);
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_promo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS promo_label TEXT;

-- Éléments du menu
CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price INTEGER NOT NULL CHECK (price >= 0),
  image_url TEXT,
  category TEXT DEFAULT 'Plats principaux',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Plats principaux';

-- Commandes
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  client_session_id TEXT NOT NULL,
  customer_name TEXT,
  total_amount INTEGER NOT NULL DEFAULT 0,
  arrival_time TIMESTAMPTZ NOT NULL,
  status order_status NOT NULL DEFAULT 'pending',
  payment_method TEXT DEFAULT 'cash',
  payment_status TEXT DEFAULT 'pending',
  payment_reference TEXT,
  notes TEXT,
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'cash';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reference TEXT;

-- Lignes de commande
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES menu_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migration clé étrangère en cascade si la table existait déjà
DO $$ BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_menu_item_id_fkey;
  ALTER TABLE order_items ADD CONSTRAINT order_items_menu_item_id_fkey
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE;
EXCEPTION
  WHEN undefined_table THEN null;
END $$;

-- Historique / journal d'activité
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_activity_logs_restaurant ON activity_logs(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_notifications_restaurant ON notifications(restaurant_id);

-- Trigger updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS restaurants_updated_at ON restaurants;
CREATE TRIGGER restaurants_updated_at BEFORE UPDATE ON restaurants
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS menu_items_updated_at ON menu_items;
CREATE TRIGGER menu_items_updated_at BEFORE UPDATE ON menu_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS orders_updated_at ON orders;
CREATE TRIGGER orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- SÉCURITÉ & FONCTION MASTER (SUPER ADMIN)
-- ============================================================

CREATE OR REPLACE FUNCTION is_master()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN COALESCE((auth.jwt() ->> 'email') = 'emmanuelkyojuro@gmail.com', FALSE);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Politiques restaurants (Propriétaire, Création & Master)
DROP POLICY IF EXISTS "Owners manage their restaurant" ON restaurants;
CREATE POLICY "Owners manage their restaurant"
  ON restaurants FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Permettre l'insertion lors de l'onboarding même si la session auth est en attente
DROP POLICY IF EXISTS "Allow restaurant creation on signup" ON restaurants;
CREATE POLICY "Allow restaurant creation on signup"
  ON restaurants FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Master manage all restaurants" ON restaurants;
CREATE POLICY "Master manage all restaurants"
  ON restaurants FOR ALL
  USING (is_master())
  WITH CHECK (is_master());

DROP POLICY IF EXISTS "Public read restaurant by slug" ON restaurants;
CREATE POLICY "Public read restaurant by slug"
  ON restaurants FOR SELECT
  USING (true);

-- Politiques menu
DROP POLICY IF EXISTS "Owners manage menu items" ON menu_items;
CREATE POLICY "Owners manage menu items"
  ON menu_items FOR ALL
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
  WITH CHECK (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS "Public read available menu items" ON menu_items;
CREATE POLICY "Public read available menu items"
  ON menu_items FOR SELECT
  USING (is_available = true);

-- Politiques commandes
DROP POLICY IF EXISTS "Owners manage orders" ON orders;
CREATE POLICY "Owners manage orders"
  ON orders FOR ALL
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
  WITH CHECK (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS "Clients create orders" ON orders;
CREATE POLICY "Clients create orders"
  ON orders FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Clients read own orders" ON orders;
CREATE POLICY "Clients read own orders"
  ON orders FOR SELECT
  USING (true);

-- Politiques order_items
DROP POLICY IF EXISTS "Owners manage order items" ON order_items;
CREATE POLICY "Owners manage order items"
  ON order_items FOR ALL
  USING (order_id IN (
    SELECT o.id FROM orders o
    JOIN restaurants r ON o.restaurant_id = r.id
    WHERE r.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Public insert order items" ON order_items;
CREATE POLICY "Public insert order items"
  ON order_items FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public read order items" ON order_items;
CREATE POLICY "Public read order items"
  ON order_items FOR SELECT
  USING (true);

-- Politiques activity_logs
DROP POLICY IF EXISTS "Owners manage activity logs" ON activity_logs;
CREATE POLICY "Owners manage activity logs"
  ON activity_logs FOR ALL
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
  WITH CHECK (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

-- Politiques notifications
DROP POLICY IF EXISTS "Owners manage notifications" ON notifications;
CREATE POLICY "Owners manage notifications"
  ON notifications FOR ALL
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
  WITH CHECK (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

-- Realtime
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE orders;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 1. Confirmer manuellement tous les utilisateurs créés sans email de confirmation
UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email_confirmed_at IS NULL;

-- 2. Création des buckets Storage (menu-images & restaurant-logos)
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('menu-images', 'menu-images', true),
  ('restaurant-logos', 'restaurant-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Politiques RLS pour Storage (menu-images & restaurant-logos)
DROP POLICY IF EXISTS "Public Read Menu Images" ON storage.objects;
CREATE POLICY "Public Read Menu Images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Authenticated Upload Menu Images" ON storage.objects;
CREATE POLICY "Authenticated Upload Menu Images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'menu-images' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Public Read Restaurant Logos" ON storage.objects;
CREATE POLICY "Public Read Restaurant Logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'restaurant-logos');

DROP POLICY IF EXISTS "Authenticated Upload Restaurant Logos" ON storage.objects;
CREATE POLICY "Authenticated Upload Restaurant Logos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'restaurant-logos' AND auth.role() = 'authenticated');

-- ============================================================================
-- 3. TABLE : RESTAURANT_REVIEWS (Avis Clients Vérifiés)
-- ============================================================================
CREATE TABLE IF NOT EXISTS restaurant_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  client_session_id TEXT,
  customer_name TEXT,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE restaurant_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read restaurant reviews" ON restaurant_reviews;
CREATE POLICY "Public read restaurant reviews"
  ON restaurant_reviews FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Clients insert reviews" ON restaurant_reviews;
CREATE POLICY "Clients insert reviews"
  ON restaurant_reviews FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Owners manage restaurant reviews" ON restaurant_reviews;
CREATE POLICY "Owners manage restaurant reviews"
  ON restaurant_reviews FOR ALL
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
  WITH CHECK (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

-- ============================================================================
-- 4. TABLE : SUBSCRIPTION_PAYMENTS (Transactions SasPay pour abonnements SaaS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS subscription_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'quarterly', 'yearly')),
  saspay_payment_id TEXT UNIQUE,
  saspay_session_id TEXT UNIQUE,
  idempotency_key TEXT UNIQUE NOT NULL,
  flow TEXT NOT NULL DEFAULT 'checkout' CHECK (flow IN ('checkout', 'softpay')),
  amount TEXT NOT NULL,
  charged TEXT,
  net_amount TEXT,
  currency TEXT NOT NULL DEFAULT 'XOF',
  network TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED')),
  checkout_url TEXT,
  fulfilled_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners read own subscription payments" ON subscription_payments;
CREATE POLICY "Owners read own subscription payments"
  ON subscription_payments FOR SELECT
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS "Master read all subscription payments" ON subscription_payments;
CREATE POLICY "Master read all subscription payments"
  ON subscription_payments FOR SELECT
  USING (is_master());

-- ============================================================================
-- 5. TABLE : ORDER_PAYMENTS (Encaissement Client + Décaissement Auto SasPay)
-- ============================================================================
CREATE TABLE IF NOT EXISTS order_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  slug TEXT,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  saspay_payment_id TEXT UNIQUE,
  saspay_session_id TEXT UNIQUE,
  idempotency_key TEXT UNIQUE NOT NULL,
  payout_id TEXT,
  payout_batch_id UUID,
  payout_idempotency_key TEXT UNIQUE NOT NULL,
  payout_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payout_status IN ('PENDING', 'QUEUED', 'PROCESSING', 'SUCCESS', 'FAILED', 'SKIPPED')),
  payout_error TEXT,
  recipient_phone TEXT,
  recipient_method TEXT,
  amount TEXT NOT NULL,
  charged TEXT,
  net_amount TEXT,
  currency TEXT NOT NULL DEFAULT 'XOF',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED')),
  checkout_url TEXT,
  order_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  fulfilled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE order_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners read own order payments" ON order_payments;
CREATE POLICY "Owners read own order payments"
  ON order_payments FOR SELECT
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS "Master read all order payments" ON order_payments;
CREATE POLICY "Master read all order payments"
  ON order_payments FOR SELECT
  USING (is_master());

-- Migration douce pour le cumul de décaissements par restaurant (>= 2500 XOF)
ALTER TABLE order_payments ADD COLUMN IF NOT EXISTS payout_batch_id UUID;
ALTER TABLE order_payments DROP CONSTRAINT IF EXISTS order_payments_payout_status_check;
ALTER TABLE order_payments ADD CONSTRAINT order_payments_payout_status_check
  CHECK (payout_status IN ('PENDING', 'QUEUED', 'PROCESSING', 'SUCCESS', 'FAILED', 'SKIPPED'));
