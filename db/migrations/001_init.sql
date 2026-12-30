-- GeoAttend production schema: PostgreSQL + PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES locations(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('office','school','hospital','field')),
  district TEXT NOT NULL,
  block TEXT,
  centre GEOGRAPHY(POINT, 4326) NOT NULL,
  radius_meters INT NOT NULL DEFAULT 500 CHECK (radius_meters BETWEEN 50 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE,
  employee_code TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('admin','nodal','employee')),
  location_id UUID NOT NULL REFERENCES locations(id),
  -- Never store full Aadhaar here. aadhaar_ref points to Aadhaar Data Vault.
  aadhaar_last4 CHAR(4),
  aadhaar_ref TEXT,
  auth_mode TEXT NOT NULL DEFAULT 'aadhaar_face' CHECK (auth_mode IN ('aadhaar_face','own_face')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  device_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  location_id UUID NOT NULL REFERENCES locations(id),
  date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present','absent','pending_exception','leave','tour')),
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  UNIQUE (user_id, date)
);

CREATE TABLE attendance_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_id UUID NOT NULL REFERENCES attendance(id),
  kind TEXT NOT NULL CHECK (kind IN ('check-in','check-out')),
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  point GEOGRAPHY(POINT, 4326) NOT NULL,
  accuracy_meters REAL,
  distance_meters REAL,
  decision TEXT CHECK (decision IN ('pass','uncertain','fail')),
  mode TEXT CHECK (mode IN ('aadhaar_face','own_face')),
  mock_location BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  attendance_id UUID REFERENCES attendance(id),
  date DATE NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  decided_by UUID REFERENCES users(id),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}',
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_locations_centre ON locations USING GIST (centre);
CREATE INDEX idx_attendance_date ON attendance (date);
CREATE INDEX idx_users_location ON users (location_id);
