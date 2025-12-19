-- RESQ Emergency Relief Coordination Platform Database Schema

-- Enum for emergency types
CREATE TYPE emergency_type AS ENUM ('food', 'water', 'medical', 'shelter', 'rescue', 'other');

-- Enum for emergency status
CREATE TYPE emergency_status AS ENUM ('submitted', 'volunteer_assigned', 'verified', 'aid_dispatched', 'completed');

-- Enum for risk levels
CREATE TYPE risk_level AS ENUM ('low', 'medium', 'high', 'critical');

-- Enum for user roles
CREATE TYPE user_role AS ENUM ('volunteer', 'ngo');

-- Verified users table (volunteers and NGOs)
CREATE TABLE public.verified_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  role user_role NOT NULL,
  organization_name VARCHAR(255),
  is_available BOOLEAN DEFAULT true,
  current_lat DECIMAL(10, 8),
  current_lng DECIMAL(11, 8),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  last_active_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- OTP codes table
CREATE TABLE public.otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(20) NOT NULL,
  code VARCHAR(6) NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Emergency requests table
CREATE TABLE public.emergencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_id VARCHAR(10) UNIQUE NOT NULL,
  emergency_type emergency_type NOT NULL,
  description TEXT,
  location_address TEXT NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  reporter_phone VARCHAR(20),
  reporter_name VARCHAR(255),
  status emergency_status DEFAULT 'submitted',
  risk_level risk_level,
  people_affected INTEGER DEFAULT 1,
  assigned_volunteer_id UUID REFERENCES public.verified_users(id),
  assigned_ngo_id UUID REFERENCES public.verified_users(id),
  verification_notes TEXT,
  verified_needs TEXT,
  verified_quantity INTEGER,
  ground_urgency VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Supply inventory table
CREATE TABLE public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ngo_id UUID REFERENCES public.verified_users(id) NOT NULL,
  item_name VARCHAR(255) NOT NULL,
  category emergency_type NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  unit VARCHAR(50) DEFAULT 'units',
  location_address TEXT,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Aid dispatches table
CREATE TABLE public.aid_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emergency_id UUID REFERENCES public.emergencies(id) NOT NULL,
  ngo_id UUID REFERENCES public.verified_users(id) NOT NULL,
  inventory_id UUID REFERENCES public.inventory(id),
  aid_type VARCHAR(255) NOT NULL,
  quantity INTEGER NOT NULL,
  notes TEXT,
  dispatched_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  delivered_at TIMESTAMP WITH TIME ZONE
);

-- Status history for tracking
CREATE TABLE public.status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emergency_id UUID REFERENCES public.emergencies(id) NOT NULL,
  status emergency_status NOT NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.verified_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aid_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_history ENABLE ROW LEVEL SECURITY;

-- Public access policies (anyone can create emergencies and view their status)
CREATE POLICY "Anyone can create emergencies"
  ON public.emergencies FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can view emergencies"
  ON public.emergencies FOR SELECT
  USING (true);

CREATE POLICY "Anyone can update emergencies"
  ON public.emergencies FOR UPDATE
  USING (true);

-- OTP policies (public access for verification)
CREATE POLICY "Anyone can create OTP"
  ON public.otp_codes FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can view OTP"
  ON public.otp_codes FOR SELECT
  USING (true);

CREATE POLICY "Anyone can update OTP"
  ON public.otp_codes FOR UPDATE
  USING (true);

-- Verified users policies
CREATE POLICY "Anyone can view verified users"
  ON public.verified_users FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create verified users"
  ON public.verified_users FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update verified users"
  ON public.verified_users FOR UPDATE
  USING (true);

-- Inventory policies
CREATE POLICY "Anyone can view inventory"
  ON public.inventory FOR SELECT
  USING (true);

CREATE POLICY "Anyone can manage inventory"
  ON public.inventory FOR ALL
  USING (true);

-- Aid dispatches policies
CREATE POLICY "Anyone can view dispatches"
  ON public.aid_dispatches FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create dispatches"
  ON public.aid_dispatches FOR INSERT
  WITH CHECK (true);

-- Status history policies
CREATE POLICY "Anyone can view status history"
  ON public.status_history FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create status history"
  ON public.status_history FOR INSERT
  WITH CHECK (true);

-- Enable realtime for emergencies
ALTER PUBLICATION supabase_realtime ADD TABLE public.emergencies;
ALTER PUBLICATION supabase_realtime ADD TABLE public.status_history;

-- Function to generate tracking ID
CREATE OR REPLACE FUNCTION generate_tracking_id()
RETURNS TRIGGER AS $$
BEGIN
  NEW.tracking_id := 'RQ' || LPAD(FLOOR(RANDOM() * 100000)::TEXT, 5, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for tracking ID
CREATE TRIGGER set_tracking_id
  BEFORE INSERT ON public.emergencies
  FOR EACH ROW
  EXECUTE FUNCTION generate_tracking_id();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_emergencies_updated_at
  BEFORE UPDATE ON public.emergencies
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Seed demo data for Chennai 2015 Floods scenario

-- Insert demo NGO
INSERT INTO public.verified_users (id, phone, name, role, organization_name, current_lat, current_lng) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', '+919876543210', 'Chennai Relief Foundation', 'ngo', 'Chennai Relief Foundation', 13.0827, 80.2707),
  ('550e8400-e29b-41d4-a716-446655440002', '+919876543211', 'Tamil Nadu Disaster Response', 'ngo', 'TNDR', 13.0569, 80.2425);

-- Insert demo Volunteers
INSERT INTO public.verified_users (id, phone, name, role, current_lat, current_lng, is_available) VALUES
  ('550e8400-e29b-41d4-a716-446655440003', '+919876543212', 'Rajesh Kumar', 'volunteer', 13.0475, 80.2090, true),
  ('550e8400-e29b-41d4-a716-446655440004', '+919876543213', 'Priya Sharma', 'volunteer', 13.0878, 80.2785, true),
  ('550e8400-e29b-41d4-a716-446655440005', '+919876543214', 'Arun Vijay', 'volunteer', 13.0339, 80.2707, true),
  ('550e8400-e29b-41d4-a716-446655440006', '+919876543215', 'Lakshmi Devi', 'volunteer', 13.1067, 80.2206, true);

-- Insert Chennai Flood emergency scenarios
INSERT INTO public.emergencies (tracking_id, emergency_type, description, location_address, latitude, longitude, reporter_name, reporter_phone, status, risk_level, people_affected) VALUES
  ('RQ00001', 'rescue', 'Family of 6 trapped on rooftop, water level rising rapidly. Elderly person needs immediate medical attention.', 'Velachery, Chennai', 12.9815, 80.2180, 'Suresh M', '+919123456789', 'submitted', 'critical', 6),
  ('RQ00002', 'medical', 'Pregnant woman in labor, cannot reach hospital due to flooding. Urgent medical assistance needed.', 'Adyar, Chennai', 13.0012, 80.2565, 'Kamala R', '+919234567890', 'volunteer_assigned', 'critical', 2),
  ('RQ00003', 'food', 'Relief camp with 150 people running out of food supplies. Children and elderly affected.', 'Tambaram, Chennai', 12.9249, 80.1000, 'Camp Coordinator', '+919345678901', 'verified', 'high', 150),
  ('RQ00004', 'water', 'Clean drinking water urgently needed. Current water contaminated. 50 families affected.', 'Porur, Chennai', 13.0382, 80.1565, 'Murugan K', '+919456789012', 'submitted', 'high', 200),
  ('RQ00005', 'shelter', 'House collapsed due to flooding. Family of 4 needs temporary shelter immediately.', 'Mudichur, Chennai', 12.9094, 80.0693, 'Selvam A', '+919567890123', 'aid_dispatched', 'medium', 4),
  ('RQ00006', 'medical', 'Multiple snake bite cases reported. Anti-venom and medical team required urgently.', 'Perungudi, Chennai', 12.9653, 80.2461, 'Local Volunteer', '+919678901234', 'submitted', 'critical', 8),
  ('RQ00007', 'food', '200 stranded passengers at flooded railway station need food and water.', 'Guindy Railway Station, Chennai', 13.0067, 80.2206, 'Station Master', '+919789012345', 'volunteer_assigned', 'high', 200),
  ('RQ00008', 'rescue', 'School building flooded with 30 children trapped inside. Teachers managing but need boats.', 'Saidapet, Chennai', 13.0224, 80.2273, 'School Principal', '+919890123456', 'verified', 'critical', 35);

-- Add status history for demo
INSERT INTO public.status_history (emergency_id, status, notes) 
SELECT id, status, 'Initial report submitted' FROM public.emergencies;

-- Insert demo inventory
INSERT INTO public.inventory (ngo_id, item_name, category, quantity, unit, location_address, latitude, longitude) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'Rice Packets', 'food', 500, 'kg', 'Chennai Relief Center', 13.0827, 80.2707),
  ('550e8400-e29b-41d4-a716-446655440001', 'Drinking Water', 'water', 1000, 'liters', 'Chennai Relief Center', 13.0827, 80.2707),
  ('550e8400-e29b-41d4-a716-446655440001', 'First Aid Kits', 'medical', 100, 'kits', 'Chennai Relief Center', 13.0827, 80.2707),
  ('550e8400-e29b-41d4-a716-446655440001', 'Tents', 'shelter', 50, 'units', 'Chennai Relief Center', 13.0827, 80.2707),
  ('550e8400-e29b-41d4-a716-446655440002', 'Rescue Boats', 'rescue', 15, 'boats', 'TNDR Headquarters', 13.0569, 80.2425),
  ('550e8400-e29b-41d4-a716-446655440002', 'Life Jackets', 'rescue', 200, 'units', 'TNDR Headquarters', 13.0569, 80.2425),
  ('550e8400-e29b-41d4-a716-446655440002', 'Blankets', 'shelter', 300, 'units', 'TNDR Headquarters', 13.0569, 80.2425),
  ('550e8400-e29b-41d4-a716-446655440002', 'Medicine Kits', 'medical', 150, 'kits', 'TNDR Headquarters', 13.0569, 80.2425);