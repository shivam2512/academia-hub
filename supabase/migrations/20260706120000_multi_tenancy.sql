-- ============================================================
-- MULTI-TENANCY MIGRATION
-- Adds a `tenants` table and `tenant_id` foreign key to every
-- data table. Updates all RLS policies and the handle_new_user
-- trigger to enforce tenant isolation.
-- ============================================================

-- ============================================================
-- 1. TENANTS TABLE
-- ============================================================
CREATE TABLE public.tenants (
  id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT    NOT NULL UNIQUE,           -- url-safe key e.g. 'classmint'
  name          TEXT    NOT NULL,                  -- display name e.g. 'ClassMint'
  tagline       TEXT,                              -- short marketing line
  logo_url      TEXT,                              -- full URL or storage path
  primary_color TEXT    NOT NULL DEFAULT '#6366f1',-- hex color for branding
  domains       TEXT[]  NOT NULL DEFAULT '{}',     -- e.g. '{app.classmint.com,classmint.yourlms.com}'
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Allow anyone to read tenant branding (needed for unauthenticated landing page load)
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read tenants" ON public.tenants FOR SELECT USING (true);
-- Only superadmin-level service role can insert/update tenants (managed via Supabase dashboard)
CREATE POLICY "service role manage tenants" ON public.tenants FOR ALL USING (auth.role() = 'service_role');

-- ============================================================
-- 2. SEED: Create the default DBS IT tenant first so we can
--    assign all existing data to it.
-- ============================================================
INSERT INTO public.tenants (id, slug, name, tagline, primary_color, domains)
VALUES (
  'a0000000-0000-0000-0000-000000000001',
  'dbsit',
  'DBS IT',
  'Switch to IT in 3 Months',
  '#6366f1',
  -- Add your actual DBS IT Netlify domain here
  ARRAY['localhost', 'dbsit-lms.netlify.app']
);

INSERT INTO public.tenants (id, slug, name, tagline, primary_color, domains)
VALUES (
  'a0000000-0000-0000-0000-000000000002',
  'classmint',
  'ClassMint',
  'Learn smarter, grow faster',
  '#10b981',
  -- Add the ClassMint Netlify domain here
  ARRAY['classmint-lms.netlify.app']
);

-- ============================================================
-- 3. ADD tenant_id TO ALL DATA TABLES
-- ============================================================

-- profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.profiles SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.profiles ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- user_roles
ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.user_roles SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.user_roles ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.user_roles ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- batches
ALTER TABLE public.batches
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.batches SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.batches ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.batches ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- batch_members (inherits via batch but also direct tenant_id for fast RLS)
ALTER TABLE public.batch_members
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.batch_members SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.batch_members ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.batch_members ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- notes
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.notes SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.notes ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.notes ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- video_recordings
ALTER TABLE public.video_recordings
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.video_recordings SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.video_recordings ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.video_recordings ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- video_folders
ALTER TABLE public.video_folders
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.video_folders SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.video_folders ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.video_folders ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- live_classes
ALTER TABLE public.live_classes
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.live_classes SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.live_classes ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.live_classes ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- chat_messages
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.chat_messages SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.chat_messages ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.chat_messages ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- message_reactions
ALTER TABLE public.message_reactions
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.message_reactions SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.message_reactions ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.message_reactions ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- student_invoices
ALTER TABLE public.student_invoices
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.student_invoices SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.student_invoices ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.student_invoices ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- active_sessions
ALTER TABLE public.active_sessions
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.active_sessions SET tenant_id = 'a0000000-0000-0000-0000-000000000001' WHERE tenant_id IS NULL;
ALTER TABLE public.active_sessions ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.active_sessions ALTER COLUMN tenant_id SET DEFAULT 'a0000000-0000-0000-0000-000000000001';

-- ============================================================
-- 4. HELPER: get current user's tenant_id
-- ============================================================
CREATE OR REPLACE FUNCTION public.my_tenant_id()
RETURNS UUID
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid() LIMIT 1
$$;

-- ============================================================
-- 5. DROP OLD RLS POLICIES & RECREATE WITH TENANT ISOLATION
-- ============================================================

-- ---- profiles ----
DROP POLICY IF EXISTS "view own profile" ON public.profiles;
DROP POLICY IF EXISTS "view all profiles for admins" ON public.profiles;
DROP POLICY IF EXISTS "view profiles of batch mates" ON public.profiles;
DROP POLICY IF EXISTS "update own profile" ON public.profiles;
DROP POLICY IF EXISTS "insert own profile" ON public.profiles;

CREATE POLICY "view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id AND tenant_id = public.my_tenant_id());

CREATE POLICY "view all profiles for admins" ON public.profiles
  FOR SELECT USING (
    public.is_admin_or_super(auth.uid())
    AND tenant_id = public.my_tenant_id()
  );

CREATE POLICY "view profiles of batch mates" ON public.profiles
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.batch_members bm1
      JOIN public.batch_members bm2 ON bm1.batch_id = bm2.batch_id
      WHERE bm1.user_id = auth.uid() AND bm2.user_id = profiles.id
    )
  );

CREATE POLICY "update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id AND tenant_id = public.my_tenant_id());

CREATE POLICY "insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- ---- user_roles ----
DROP POLICY IF EXISTS "view own roles" ON public.user_roles;
DROP POLICY IF EXISTS "admins view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "superadmin manage roles" ON public.user_roles;

CREATE POLICY "view own roles" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id AND tenant_id = public.my_tenant_id());

CREATE POLICY "admins view all roles" ON public.user_roles
  FOR SELECT USING (
    public.is_admin_or_super(auth.uid())
    AND tenant_id = public.my_tenant_id()
  );

CREATE POLICY "superadmin manage roles" ON public.user_roles
  FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin') AND tenant_id = public.my_tenant_id())
  WITH CHECK (public.has_role(auth.uid(), 'superadmin') AND tenant_id = public.my_tenant_id());

-- ---- batches ----
DROP POLICY IF EXISTS "members view batch" ON public.batches;
DROP POLICY IF EXISTS "admins manage batches" ON public.batches;

CREATE POLICY "members view batch" ON public.batches
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND (public.is_batch_member(auth.uid(), id) OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "admins manage batches" ON public.batches
  FOR ALL
  USING (public.is_admin_or_super(auth.uid()) AND tenant_id = public.my_tenant_id())
  WITH CHECK (public.is_admin_or_super(auth.uid()) AND tenant_id = public.my_tenant_id());

-- ---- batch_members ----
DROP POLICY IF EXISTS "view own batch memberships" ON public.batch_members;
DROP POLICY IF EXISTS "admins manage batch members" ON public.batch_members;

CREATE POLICY "view own batch memberships" ON public.batch_members
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND (auth.uid() = user_id OR public.is_admin_or_super(auth.uid()) OR public.is_batch_member(auth.uid(), batch_id))
  );

CREATE POLICY "admins manage batch members" ON public.batch_members
  FOR ALL
  USING (public.is_admin_or_super(auth.uid()) AND tenant_id = public.my_tenant_id())
  WITH CHECK (public.is_admin_or_super(auth.uid()) AND tenant_id = public.my_tenant_id());

-- ---- notes ----
DROP POLICY IF EXISTS "batch members view notes" ON public.notes;
DROP POLICY IF EXISTS "teachers/admins add notes" ON public.notes;
DROP POLICY IF EXISTS "uploader/admin update notes" ON public.notes;
DROP POLICY IF EXISTS "uploader/admin delete notes" ON public.notes;

CREATE POLICY "batch members view notes" ON public.notes
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND (public.is_batch_member(auth.uid(), batch_id) OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "teachers/admins add notes" ON public.notes
  FOR INSERT WITH CHECK (
    tenant_id = public.my_tenant_id()
    AND (
      public.is_admin_or_super(auth.uid())
      OR (public.has_role(auth.uid(), 'teacher') AND public.is_batch_member(auth.uid(), batch_id))
    )
  );

CREATE POLICY "uploader/admin update notes" ON public.notes
  FOR UPDATE USING (
    tenant_id = public.my_tenant_id()
    AND (uploaded_by = auth.uid() OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "uploader/admin delete notes" ON public.notes
  FOR DELETE USING (
    tenant_id = public.my_tenant_id()
    AND (uploaded_by = auth.uid() OR public.is_admin_or_super(auth.uid()))
  );

-- ---- video_recordings ----
DROP POLICY IF EXISTS "batch members view videos" ON public.video_recordings;
DROP POLICY IF EXISTS "teachers/admins add videos" ON public.video_recordings;
DROP POLICY IF EXISTS "uploader/admin update videos" ON public.video_recordings;
DROP POLICY IF EXISTS "uploader/admin delete videos" ON public.video_recordings;

CREATE POLICY "batch members view videos" ON public.video_recordings
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND (public.is_batch_member(auth.uid(), batch_id) OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "teachers/admins add videos" ON public.video_recordings
  FOR INSERT WITH CHECK (
    tenant_id = public.my_tenant_id()
    AND (
      public.is_admin_or_super(auth.uid())
      OR (public.has_role(auth.uid(), 'teacher') AND public.is_batch_member(auth.uid(), batch_id))
    )
  );

CREATE POLICY "uploader/admin update videos" ON public.video_recordings
  FOR UPDATE USING (
    tenant_id = public.my_tenant_id()
    AND (uploaded_by = auth.uid() OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "uploader/admin delete videos" ON public.video_recordings
  FOR DELETE USING (
    tenant_id = public.my_tenant_id()
    AND (uploaded_by = auth.uid() OR public.is_admin_or_super(auth.uid()))
  );

-- ---- live_classes ----
DROP POLICY IF EXISTS "batch members view live classes" ON public.live_classes;
DROP POLICY IF EXISTS "teachers/admins add live classes" ON public.live_classes;
DROP POLICY IF EXISTS "creator/admin update live classes" ON public.live_classes;
DROP POLICY IF EXISTS "creator/admin delete live classes" ON public.live_classes;

CREATE POLICY "batch members view live classes" ON public.live_classes
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND (public.is_batch_member(auth.uid(), batch_id) OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "teachers/admins add live classes" ON public.live_classes
  FOR INSERT WITH CHECK (
    tenant_id = public.my_tenant_id()
    AND (
      public.is_admin_or_super(auth.uid())
      OR (public.has_role(auth.uid(), 'teacher') AND public.is_batch_member(auth.uid(), batch_id))
    )
  );

CREATE POLICY "creator/admin update live classes" ON public.live_classes
  FOR UPDATE USING (
    tenant_id = public.my_tenant_id()
    AND (created_by = auth.uid() OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "creator/admin delete live classes" ON public.live_classes
  FOR DELETE USING (
    tenant_id = public.my_tenant_id()
    AND (created_by = auth.uid() OR public.is_admin_or_super(auth.uid()))
  );

-- ---- chat_messages ----
DROP POLICY IF EXISTS "batch members view chat" ON public.chat_messages;
DROP POLICY IF EXISTS "batch members send chat" ON public.chat_messages;
DROP POLICY IF EXISTS "edit own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "delete own messages or admin" ON public.chat_messages;

CREATE POLICY "batch members view chat" ON public.chat_messages
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND (public.is_batch_member(auth.uid(), batch_id) OR public.is_admin_or_super(auth.uid()))
  );

CREATE POLICY "batch members send chat" ON public.chat_messages
  FOR INSERT WITH CHECK (
    tenant_id = public.my_tenant_id()
    AND auth.uid() = user_id
    AND public.is_batch_member(auth.uid(), batch_id)
  );

CREATE POLICY "edit own messages" ON public.chat_messages
  FOR UPDATE USING (
    tenant_id = public.my_tenant_id()
    AND auth.uid() = user_id
  );

CREATE POLICY "delete own messages or admin" ON public.chat_messages
  FOR DELETE USING (
    tenant_id = public.my_tenant_id()
    AND (auth.uid() = user_id OR public.is_admin_or_super(auth.uid()))
  );

-- ---- message_reactions ----
DROP POLICY IF EXISTS "view reactions in batches" ON public.message_reactions;
DROP POLICY IF EXISTS "react in own batches" ON public.message_reactions;
DROP POLICY IF EXISTS "remove own reaction" ON public.message_reactions;

CREATE POLICY "view reactions in batches" ON public.message_reactions
  FOR SELECT USING (
    tenant_id = public.my_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.chat_messages m
      WHERE m.id = message_reactions.message_id
        AND (public.is_batch_member(auth.uid(), m.batch_id) OR public.is_admin_or_super(auth.uid()))
    )
  );

CREATE POLICY "react in own batches" ON public.message_reactions
  FOR INSERT WITH CHECK (
    tenant_id = public.my_tenant_id()
    AND auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.chat_messages m
      WHERE m.id = message_id AND public.is_batch_member(auth.uid(), m.batch_id)
    )
  );

CREATE POLICY "remove own reaction" ON public.message_reactions
  FOR DELETE USING (
    tenant_id = public.my_tenant_id()
    AND auth.uid() = user_id
  );

-- ---- student_invoices ----
DROP POLICY IF EXISTS "admins manage invoices" ON public.student_invoices;
DROP POLICY IF EXISTS "students view own invoice" ON public.student_invoices;

CREATE POLICY "admins manage invoices" ON public.student_invoices
  FOR ALL
  USING (public.is_admin_or_super(auth.uid()) AND tenant_id = public.my_tenant_id())
  WITH CHECK (public.is_admin_or_super(auth.uid()) AND tenant_id = public.my_tenant_id());

CREATE POLICY "students view own invoice" ON public.student_invoices
  FOR SELECT USING (
    auth.uid() = user_id AND tenant_id = public.my_tenant_id()
  );

-- ============================================================
-- 6. UPDATE handle_new_user TRIGGER
--    Reads tenant_id from user metadata (set by the frontend
--    when creating users for a specific tenant).
--    Falls back to the DBS IT tenant if none provided.
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  user_count INT;
  resolved_tenant_id UUID;
BEGIN
  -- Resolve tenant_id from metadata, fall back to DBS IT
  resolved_tenant_id := COALESCE(
    (NEW.raw_user_meta_data->>'tenant_id')::UUID,
    'a0000000-0000-0000-0000-000000000001'
  );

  INSERT INTO public.profiles (id, full_name, email, tenant_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    resolved_tenant_id
  );

  -- Count users in THIS tenant to decide first-user = superadmin rule
  SELECT COUNT(*) INTO user_count
  FROM public.profiles
  WHERE tenant_id = resolved_tenant_id;

  IF user_count = 1 THEN
    INSERT INTO public.user_roles (user_id, role, tenant_id)
    VALUES (NEW.id, 'superadmin', resolved_tenant_id);
  ELSE
    INSERT INTO public.user_roles (user_id, role, tenant_id)
    VALUES (NEW.id, 'student', resolved_tenant_id);
  END IF;

  RETURN NEW;
END $$;

-- ============================================================
-- 7. INDEXES for tenant_id lookups (performance)
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_profiles_tenant ON public.profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_tenant ON public.user_roles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_batches_tenant ON public.batches(tenant_id);
CREATE INDEX IF NOT EXISTS idx_batch_members_tenant ON public.batch_members(tenant_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_tenant ON public.chat_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_invoices_tenant ON public.student_invoices(tenant_id);
