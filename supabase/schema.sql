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
$$ LANGUAGE plpgsql SET search_path = public;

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
  RETURN COALESCE(
    auth.role() = 'authenticated' AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') = 'master'
      OR lower(COALESCE(auth.jwt() ->> 'email', '')) = 'emmanuelkyojuro@gmail.com'
    ),
    FALSE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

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

-- Permettre l'insertion uniquement pour l'utilisateur authentifié propriétaire
DROP POLICY IF EXISTS "Allow restaurant creation on signup" ON restaurants;
CREATE POLICY "Allow restaurant creation on signup"
  ON restaurants FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = owner_id);

DROP POLICY IF EXISTS "Master manage all restaurants" ON restaurants;
CREATE POLICY "Master manage all restaurants"
  ON restaurants FOR ALL
  USING (is_master())
  WITH CHECK (is_master());

-- Suppression de l'accès SELECT public direct sur restaurants (remplacé par public_restaurants)
DROP POLICY IF EXISTS "Public read restaurant by slug" ON restaurants;

-- Politiques menu (écriture bloquée si restaurant suspendu ou expiré après sursis)
DROP POLICY IF EXISTS "Owners manage menu items" ON menu_items;
DROP POLICY IF EXISTS "Owners read menu items" ON menu_items;
DROP POLICY IF EXISTS "Owners write active menu items" ON menu_items;
CREATE POLICY "Owners read menu items"
  ON menu_items FOR SELECT
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));
CREATE POLICY "Owners write active menu items"
  ON menu_items FOR ALL
  USING (
    restaurant_id IN (
      SELECT id FROM restaurants
      WHERE owner_id = auth.uid()
        AND is_active = true
        AND (grace_period_ends_at IS NULL OR grace_period_ends_at > NOW())
    )
  )
  WITH CHECK (
    restaurant_id IN (
      SELECT id FROM restaurants
      WHERE owner_id = auth.uid()
        AND is_active = true
        AND (grace_period_ends_at IS NULL OR grace_period_ends_at > NOW())
    )
  );

DROP POLICY IF EXISTS "Master manage all menu items" ON menu_items;
CREATE POLICY "Master manage all menu items"
  ON menu_items FOR ALL
  USING (is_master())
  WITH CHECK (is_master());

CREATE OR REPLACE FUNCTION public.is_restaurant_publicly_active(p_restaurant_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.restaurants
    WHERE id = p_restaurant_id
      AND is_active = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.is_restaurant_publicly_active(UUID) TO anon, authenticated;

DROP POLICY IF EXISTS "Public read available menu items" ON menu_items;
CREATE POLICY "Public read available menu items"
  ON menu_items FOR SELECT
  USING (
    is_available = true
    AND public.is_restaurant_publicly_active(restaurant_id)
  );

-- Politiques commandes (plus d'insertion ni de lecture publique directe)
DROP POLICY IF EXISTS "Owners manage orders" ON orders;
DROP POLICY IF EXISTS "Owners read orders" ON orders;
DROP POLICY IF EXISTS "Owners write active orders" ON orders;
CREATE POLICY "Owners read orders"
  ON orders FOR SELECT
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));
CREATE POLICY "Owners write active orders"
  ON orders FOR ALL
  USING (
    restaurant_id IN (
      SELECT id FROM restaurants
      WHERE owner_id = auth.uid()
        AND is_active = true
        AND (grace_period_ends_at IS NULL OR grace_period_ends_at > NOW())
    )
  )
  WITH CHECK (
    restaurant_id IN (
      SELECT id FROM restaurants
      WHERE owner_id = auth.uid()
        AND is_active = true
        AND (grace_period_ends_at IS NULL OR grace_period_ends_at > NOW())
    )
  );

DROP POLICY IF EXISTS "Master manage all orders" ON orders;
CREATE POLICY "Master manage all orders"
  ON orders FOR ALL
  USING (is_master())
  WITH CHECK (is_master());

DROP POLICY IF EXISTS "Clients create orders" ON orders;
DROP POLICY IF EXISTS "Clients read own orders" ON orders;

-- Politiques order_items
DROP POLICY IF EXISTS "Owners manage order items" ON order_items;
CREATE POLICY "Owners manage order items"
  ON order_items FOR ALL
  USING (order_id IN (
    SELECT o.id FROM orders o
    JOIN restaurants r ON o.restaurant_id = r.id
    WHERE r.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Master manage all order items" ON order_items;
CREATE POLICY "Master manage all order items"
  ON order_items FOR ALL
  USING (is_master())
  WITH CHECK (is_master());

DROP POLICY IF EXISTS "Public insert order items" ON order_items;
DROP POLICY IF EXISTS "Public read order items" ON order_items;

-- Politiques activity_logs
DROP POLICY IF EXISTS "Owners manage activity logs" ON activity_logs;
CREATE POLICY "Owners manage activity logs"
  ON activity_logs FOR ALL
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
  WITH CHECK (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS "Master manage all activity logs" ON activity_logs;
CREATE POLICY "Master manage all activity logs"
  ON activity_logs FOR ALL
  USING (is_master())
  WITH CHECK (is_master());

-- Politiques notifications
DROP POLICY IF EXISTS "Owners manage notifications" ON notifications;
CREATE POLICY "Owners manage notifications"
  ON notifications FOR ALL
  USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
  WITH CHECK (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS "Master manage all notifications" ON notifications;
CREATE POLICY "Master manage all notifications"
  ON notifications FOR ALL
  USING (is_master())
  WITH CHECK (is_master());

-- Realtime
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE orders;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Création et durcissement des buckets Storage (menu-images & restaurant-logos)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('menu-images', 'menu-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('restaurant-logos', 'restaurant-logos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Politiques RLS pour Storage (cloisonnement strict par dossier restaurant_id appartenant à auth.uid())
DROP POLICY IF EXISTS "Public Read Menu Images" ON storage.objects;
CREATE POLICY "Public Read Menu Images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Authenticated Upload Menu Images" ON storage.objects;
DROP POLICY IF EXISTS "Owners Manage Menu Images" ON storage.objects;
CREATE POLICY "Owners Manage Menu Images"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'menu-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.restaurants WHERE owner_id = auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'menu-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.restaurants WHERE owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Public Read Restaurant Logos" ON storage.objects;
CREATE POLICY "Public Read Restaurant Logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'restaurant-logos');

DROP POLICY IF EXISTS "Authenticated Upload Restaurant Logos" ON storage.objects;
DROP POLICY IF EXISTS "Owners Manage Restaurant Logos" ON storage.objects;
CREATE POLICY "Owners Manage Restaurant Logos"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'restaurant-logos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.restaurants WHERE owner_id = auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'restaurant-logos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.restaurants WHERE owner_id = auth.uid()
    )
  );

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

-- Insertion directe désactivée : passe désormais par la RPC create_verified_review
DROP POLICY IF EXISTS "Clients insert reviews" ON restaurant_reviews;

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

-- ============================================================================
-- 6. DURCISSEMENT SÉCURITÉ : RPC VITRINE PUBLIQUE, TRIGGERS & RPCs CLIENTS
-- ============================================================================

-- Suppression de l'ancienne vue pour éliminer l'alerte Security Definer View de Supabase Advisor
DROP VIEW IF EXISTS public.public_restaurants;

-- RPC vitrine publique par slug uniquement (aucune énumération globale, aucune donnée sensible)
CREATE OR REPLACE FUNCTION public.get_public_restaurant_by_slug(p_slug TEXT)
RETURNS JSONB AS $$
BEGIN
  IF p_slug IS NULL OR length(trim(p_slug)) = 0 THEN
    RETURN NULL;
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'id', r.id,
      'slug', r.slug,
      'name', r.name,
      'logo_url', r.logo_url,
      'theme', r.theme,
      'is_active', (r.is_active AND (r.grace_period_ends_at IS NULL OR r.grace_period_ends_at > NOW())),
      'slogan', r.slogan,
      'description', r.description,
      'city', r.city,
      'district', r.district,
      'landmark', r.landmark,
      'latitude', r.latitude,
      'longitude', r.longitude,
      'promo_banner', r.promo_banner,
      'promo_banner_active', r.promo_banner_active,
      'owner_phone', r.owner_phone,
      'created_at', r.created_at,
      'updated_at', r.updated_at,
      'has_tmoney', (
        (r.payment_operator_primary = 'mixx' AND COALESCE(r.payment_phone_primary, '') <> '')
        OR (r.payment_operator_secondary = 'mixx' AND COALESCE(r.payment_phone_secondary, '') <> '')
        OR (COALESCE(r.payment_phone_secondary, '') ~* 'mixx\s*:')
      ),
      'has_flooz', (
        (r.payment_operator_primary = 'flooz' AND COALESCE(r.payment_phone_primary, '') <> '')
        OR (r.payment_operator_secondary = 'flooz' AND COALESCE(r.payment_phone_secondary, '') <> '')
        OR (COALESCE(r.payment_phone_secondary, '') ~* 'flooz\s*:')
      ),
      'has_card', (
        r.payment_operator_primary = 'card'
        OR r.payment_operator_secondary = 'card'
        OR COALESCE(r.payment_card_number, '') <> ''
      )
    )
    FROM public.restaurants r
    WHERE r.slug = trim(p_slug)
    LIMIT 1
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_public_restaurant_by_slug(TEXT) TO anon, authenticated;

-- Trigger INSERT sur restaurants : force un essai gratuit 14j+2j côté serveur (sauf Master / service_role)
CREATE OR REPLACE FUNCTION public.enforce_restaurant_insert_defaults()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin')
     AND COALESCE(auth.role(), '') <> 'service_role'
     AND NOT public.is_master() THEN
    NEW.subscription_status := 'trial';
    NEW.subscription_plan := 'trial';
    NEW.subscription_started_at := NOW();
    NEW.subscription_ends_at := NOW() + INTERVAL '14 days';
    NEW.grace_period_ends_at := NOW() + INTERVAL '16 days';
    NEW.is_active := TRUE;
    NEW.suspension_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_enforce_restaurant_insert_defaults ON public.restaurants;
CREATE TRIGGER trg_enforce_restaurant_insert_defaults
  BEFORE INSERT ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.enforce_restaurant_insert_defaults();

-- Trigger UPDATE sur restaurants : empêche un propriétaire de modifier son abonnement/statut sans paiement
CREATE OR REPLACE FUNCTION public.protect_restaurant_privileged_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin')
     AND COALESCE(auth.role(), '') <> 'service_role'
     AND NOT public.is_master() THEN
    NEW.owner_id := OLD.owner_id;
    NEW.subscription_status := OLD.subscription_status;
    NEW.subscription_plan := OLD.subscription_plan;
    NEW.subscription_started_at := OLD.subscription_started_at;
    NEW.subscription_ends_at := OLD.subscription_ends_at;
    NEW.grace_period_ends_at := OLD.grace_period_ends_at;
    NEW.is_active := OLD.is_active;
    NEW.suspension_reason := OLD.suspension_reason;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_restaurant_privileged_fields ON public.restaurants;
CREATE TRIGGER trg_protect_restaurant_privileged_fields
  BEFORE UPDATE ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.protect_restaurant_privileged_fields();

-- RPC 1 : Création sécurisée d'une commande "Sur place" (espèces, recalcul strict des prix en SQL)
CREATE OR REPLACE FUNCTION public.create_onsite_order(
  p_restaurant_id UUID,
  p_client_session_id TEXT,
  p_customer_name TEXT,
  p_arrival_time TIMESTAMPTZ,
  p_notes TEXT,
  p_items JSONB
)
RETURNS JSONB AS $$
DECLARE
  v_rest public.restaurants%ROWTYPE;
  v_item JSONB;
  v_menu_id UUID;
  v_qty INT;
  v_menu_row public.menu_items%ROWTYPE;
  v_unit_price INT;
  v_total INT := 0;
  v_normalized JSONB := '[]'::jsonb;
  v_order public.orders%ROWTYPE;
BEGIN
  IF p_client_session_id IS NULL OR length(trim(p_client_session_id)) < 16 THEN
    RAISE EXCEPTION 'Session client invalide.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Panier invalide.';
  END IF;

  SELECT * INTO v_rest FROM public.restaurants WHERE id = p_restaurant_id;
  IF NOT FOUND OR NOT v_rest.is_active OR (v_rest.grace_period_ends_at IS NOT NULL AND v_rest.grace_period_ends_at <= NOW()) THEN
    RAISE EXCEPTION 'Ce restaurant est actuellement indisponible.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_menu_id := (v_item->>'menuItemId')::UUID;
    v_qty := (v_item->>'quantity')::INT;

    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Quantité invalide.';
    END IF;

    SELECT * INTO v_menu_row
    FROM public.menu_items
    WHERE id = v_menu_id AND restaurant_id = p_restaurant_id;

    IF NOT FOUND OR NOT v_menu_row.is_available THEN
      RAISE EXCEPTION 'Un ou plusieurs plats sélectionnés sont indisponibles.';
    END IF;

    v_unit_price := CASE
      WHEN v_menu_row.is_promo
        AND v_menu_row.promo_price IS NOT NULL
        AND v_menu_row.promo_price > 0
        AND v_menu_row.promo_price < v_menu_row.price
      THEN ROUND(v_menu_row.promo_price)::INT
      ELSE v_menu_row.price
    END;

    v_total := v_total + (v_unit_price * v_qty);
    v_normalized := v_normalized || jsonb_build_array(
      jsonb_build_object('menu_item_id', v_menu_id, 'quantity', v_qty, 'unit_price', v_unit_price)
    );
  END LOOP;

  IF v_total <= 0 THEN
    RAISE EXCEPTION 'Montant total invalide.';
  END IF;

  INSERT INTO public.orders (
    restaurant_id,
    client_session_id,
    customer_name,
    total_amount,
    arrival_time,
    status,
    payment_method,
    payment_status,
    payment_reference,
    notes
  ) VALUES (
    p_restaurant_id,
    trim(p_client_session_id),
    left(NULLIF(trim(COALESCE(p_customer_name, '')), ''), 120),
    v_total,
    COALESCE(p_arrival_time, NOW()),
    'pending',
    'cash',
    'pending',
    NULL,
    left(NULLIF(trim(COALESCE(p_notes, '')), ''), 500)
  )
  RETURNING * INTO v_order;

  INSERT INTO public.order_items (order_id, menu_item_id, quantity, unit_price)
  SELECT
    v_order.id,
    (elem->>'menu_item_id')::UUID,
    (elem->>'quantity')::INT,
    (elem->>'unit_price')::INT
  FROM jsonb_array_elements(v_normalized) AS elem;

  INSERT INTO public.activity_logs (restaurant_id, action_type, description, metadata)
  VALUES (
    p_restaurant_id,
    'order_created',
    format('Nouvelle commande de %s FCFA (CASH)', v_total),
    jsonb_build_object('order_id', v_order.id)
  );

  INSERT INTO public.notifications (restaurant_id, title, message)
  VALUES (
    p_restaurant_id,
    'Nouvelle commande',
    format('Commande sur place reçue (%s FCFA - À régler)', v_total)
  );

  RETURN to_jsonb(v_order);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.create_onsite_order(UUID, TEXT, TEXT, TIMESTAMPTZ, TEXT, JSONB) TO anon, authenticated;

-- RPC 2 : Consultation isolée des commandes du client courant uniquement
CREATE OR REPLACE FUNCTION public.get_client_orders(
  p_restaurant_id UUID,
  p_client_session_id TEXT
)
RETURNS JSONB AS $$
BEGIN
  IF p_client_session_id IS NULL OR length(trim(p_client_session_id)) < 16 THEN
    RETURN '[]'::jsonb;
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(
      to_jsonb(o) || jsonb_build_object(
        'order_items',
        COALESCE((
          SELECT jsonb_agg(
            to_jsonb(oi) || jsonb_build_object('menu_item', to_jsonb(m))
          )
          FROM public.order_items oi
          LEFT JOIN public.menu_items m ON m.id = oi.menu_item_id
          WHERE oi.order_id = o.id
        ), '[]'::jsonb)
      )
      ORDER BY o.created_at DESC
    )
    FROM public.orders o
    WHERE o.restaurant_id = p_restaurant_id
      AND o.client_session_id = trim(p_client_session_id)
  ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_client_orders(UUID, TEXT) TO anon, authenticated;

-- RPC 3 : Annulation autorisée uniquement pour le propriétaire de la session client (si pending ET < 5 minutes)
CREATE OR REPLACE FUNCTION public.cancel_client_order(
  p_order_id UUID,
  p_restaurant_id UUID,
  p_client_session_id TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  IF p_client_session_id IS NULL OR length(trim(p_client_session_id)) < 16 THEN
    RAISE EXCEPTION 'Session client invalide.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
    AND restaurant_id = p_restaurant_id
    AND client_session_id = trim(p_client_session_id);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Commande introuvable.';
  END IF;

  IF v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'Impossible d’annuler : la commande est déjà en préparation ou clôturée.';
  END IF;

  IF v_order.created_at < NOW() - INTERVAL '5 minutes' THEN
    RAISE EXCEPTION 'Impossible d’annuler cette commande : elle a déjà été prise en charge.';
  END IF;

  UPDATE public.orders
  SET status = 'reported', updated_at = NOW()
  WHERE id = p_order_id
    AND status = 'pending'
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Impossible d’annuler cette commande.';
  END IF;

  -- Si le paiement était en file d'attente de cumul (non encore reversé), l'exclure du payout
  UPDATE public.order_payments
  SET payout_status = 'SKIPPED',
      payout_error = 'Commande annulée par le client.',
      updated_at = NOW()
  WHERE order_id = p_order_id
    AND payout_batch_id IS NULL
    AND payout_status IN ('PENDING', 'QUEUED');

  INSERT INTO public.activity_logs (restaurant_id, action_type, description)
  VALUES (p_restaurant_id, 'order_status', 'Commande annulée par le client');

  INSERT INTO public.notifications (restaurant_id, title, message)
  VALUES (
    p_restaurant_id,
    'Commande annulée',
    format('Le client a annulé la commande #%s.', upper(left(p_order_id::text, 6)))
  );

  RETURN to_jsonb(v_order);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.cancel_client_order(UUID, UUID, TEXT) TO anon, authenticated;

-- RPC 4 : Insertion d'avis vérifié uniquement pour une commande servie/validée du client
CREATE OR REPLACE FUNCTION public.create_verified_review(
  p_restaurant_id UUID,
  p_order_id UUID,
  p_client_session_id TEXT,
  p_customer_name TEXT,
  p_rating INT,
  p_comment TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_review public.restaurant_reviews%ROWTYPE;
BEGIN
  IF p_client_session_id IS NULL OR length(trim(p_client_session_id)) < 16 THEN
    RAISE EXCEPTION 'Session client invalide.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE id = p_order_id
      AND restaurant_id = p_restaurant_id
      AND client_session_id = trim(p_client_session_id)
      AND status IN ('served', 'validated')
  ) THEN
    RAISE EXCEPTION 'Seule une commande servie ou validée de votre session peut être notée.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.restaurant_reviews
    WHERE order_id = p_order_id AND restaurant_id = p_restaurant_id
  ) THEN
    RAISE EXCEPTION 'Un avis a déjà été publié pour cette commande.';
  END IF;

  INSERT INTO public.restaurant_reviews (
    restaurant_id,
    order_id,
    client_session_id,
    customer_name,
    rating,
    comment,
    is_verified
  ) VALUES (
    p_restaurant_id,
    p_order_id,
    trim(p_client_session_id),
    COALESCE(left(NULLIF(trim(COALESCE(p_customer_name, '')), ''), 80), 'Client vérifié'),
    LEAST(5, GREATEST(1, COALESCE(p_rating, 5))),
    left(NULLIF(trim(COALESCE(p_comment, '')), ''), 500),
    TRUE
  )
  RETURNING * INTO v_review;

  RETURN to_jsonb(v_review);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.create_verified_review(UUID, UUID, TEXT, TEXT, INT, TEXT) TO anon, authenticated;
