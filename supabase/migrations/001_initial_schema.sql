CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    mobile_number TEXT UNIQUE NOT NULL,
    avatar_url TEXT,
    preferred_language TEXT DEFAULT 'en',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_code VARCHAR(8) UNIQUE NOT NULL,
    name TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    monthly_budget NUMERIC(12, 2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TYPE member_role AS ENUM ('admin', 'member');
CREATE TYPE member_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.room_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role member_role NOT NULL DEFAULT 'member',
    status member_status NOT NULL DEFAULT 'pending',
    monthly_contribution NUMERIC(12, 2) DEFAULT 0.00,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(room_id, user_id)
);

CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(room_id, name)
);

CREATE TABLE public.expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    idempotency_key UUID UNIQUE NOT NULL,
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    category_name TEXT NOT NULL,
    title TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT,
    added_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    actor_id UUID NOT NULL REFERENCES public.profiles(id),
    action TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id UUID,
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.is_approved_member(p_room_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.room_members
    WHERE room_id = p_room_id AND user_id = auth.uid() AND status = 'approved'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_room_admin(p_room_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.room_members
    WHERE room_id = p_room_id AND user_id = auth.uid() AND role = 'admin' AND status = 'approved'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.handle_new_room()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.room_members (room_id, user_id, role, status)
  VALUES (NEW.id, NEW.created_by, 'admin', 'approved');

  INSERT INTO public.categories (room_id, name, is_default) VALUES
    (NEW.id, 'Food', true), (NEW.id, 'Groceries', true), (NEW.id, 'Vegetables', true),
    (NEW.id, 'Electricity', true), (NEW.id, 'Water', true), (NEW.id, 'Internet', true),
    (NEW.id, 'Rent', true), (NEW.id, 'Transportation', true), (NEW.id, 'Cleaning', true),
    (NEW.id, 'Maintenance', true), (NEW.id, 'Other', true);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_room_created
  AFTER INSERT ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_room();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view profiles of room peers" ON public.profiles
  FOR SELECT USING (
    id = auth.uid() OR EXISTS (
      SELECT 1 FROM public.room_members rm1
      JOIN public.room_members rm2 ON rm1.room_id = rm2.room_id
      WHERE rm1.user_id = auth.uid() AND rm2.user_id = profiles.id AND rm1.status = 'approved'
    )
  );
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Members can view their rooms" ON public.rooms
  FOR SELECT USING (public.is_approved_member(id) OR created_by = auth.uid());
CREATE POLICY "Authenticated users can create rooms" ON public.rooms
  FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY "Only admins can update room settings" ON public.rooms
  FOR UPDATE USING (public.is_room_admin(id));
CREATE POLICY "Only admins can delete rooms" ON public.rooms
  FOR DELETE USING (public.is_room_admin(id));

CREATE POLICY "Members can view room roster" ON public.room_members
  FOR SELECT USING (public.is_approved_member(room_id) OR user_id = auth.uid());
CREATE POLICY "Users can request to join a room" ON public.room_members
  FOR INSERT WITH CHECK (user_id = auth.uid() AND role = 'member' AND status = 'pending');
CREATE POLICY "Only admins can update members/roles/contributions" ON public.room_members
  FOR UPDATE USING (public.is_room_admin(room_id));
CREATE POLICY "Only admins can remove members" ON public.room_members
  FOR DELETE USING (public.is_room_admin(room_id));

CREATE POLICY "Approved members can view categories" ON public.categories
  FOR SELECT USING (public.is_approved_member(room_id));
CREATE POLICY "Only admins can manage categories" ON public.categories
  FOR ALL USING (public.is_room_admin(room_id));

CREATE POLICY "Approved members can view expenses" ON public.expenses
  FOR SELECT USING (public.is_approved_member(room_id));
CREATE POLICY "Approved members can add new expenses" ON public.expenses
  FOR INSERT WITH CHECK (public.is_approved_member(room_id) AND added_by = auth.uid());
CREATE POLICY "ONLY admins can edit existing expenses" ON public.expenses
  FOR UPDATE USING (public.is_room_admin(room_id));
CREATE POLICY "ONLY admins can delete existing expenses" ON public.expenses
  FOR DELETE USING (public.is_room_admin(room_id));

CREATE POLICY "Only admins can view audit logs" ON public.audit_logs
  FOR SELECT USING (public.is_room_admin(room_id));
CREATE POLICY "Admins can insert audit logs" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_room_admin(room_id) AND actor_id = auth.uid());
