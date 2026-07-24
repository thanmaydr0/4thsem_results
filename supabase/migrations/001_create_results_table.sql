CREATE TABLE results (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  usn TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  section TEXT NOT NULL,
  sgpa DECIMAL(4,2),
  overall_result TEXT,
  subjects JSONB,
  fetched_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_results_section ON results(section);
CREATE INDEX idx_results_usn ON results(usn);
