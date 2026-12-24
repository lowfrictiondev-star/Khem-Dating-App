/*
  # Matching and Interaction System

  1. New Tables
    - `user_interactions`
      - `id` (uuid, primary key)
      - `from_profile_id` (uuid, references profiles)
      - `to_profile_id` (uuid, references profiles)
      - `interaction_type` (text: 'like', 'pass', 'super_like')
      - `created_at` (timestamp)

    - `matches`
      - `id` (uuid, primary key)
      - `profile1_id` (uuid, references profiles)
      - `profile2_id` (uuid, references profiles)
      - `matched_at` (timestamp)
      - `is_active` (boolean)

    - `proximity_encounters`
      - `id` (uuid, primary key)
      - `profile1_id` (uuid, references profiles)
      - `profile2_id` (uuid, references profiles)
      - `latitude` (decimal)
      - `longitude` (decimal)
      - `distance` (integer)
      - `duration` (integer)
      - `venue_name` (text)
      - `venue_category` (text)
      - `encounter_method` (text)
      - `signal_strength` (integer)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Add policies for users to manage their interactions
    - Add policies for match discovery
*/

-- Create user_interactions table
CREATE TABLE IF NOT EXISTS user_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  to_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  interaction_type text NOT NULL CHECK (interaction_type IN ('like', 'pass', 'super_like')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(from_profile_id, to_profile_id)
);

-- Create matches table
CREATE TABLE IF NOT EXISTS matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile1_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  profile2_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  matched_at timestamptz DEFAULT now(),
  is_active boolean DEFAULT true,
  CHECK (profile1_id < profile2_id), -- Ensure consistent ordering
  UNIQUE(profile1_id, profile2_id)
);

-- Create proximity_encounters table
CREATE TABLE IF NOT EXISTS proximity_encounters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile1_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  profile2_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  latitude decimal(10, 8) NOT NULL,
  longitude decimal(11, 8) NOT NULL,
  distance integer NOT NULL, -- in meters
  duration integer NOT NULL DEFAULT 0, -- in seconds
  venue_name text,
  venue_category text,
  encounter_method text CHECK (encounter_method IN ('gps', 'bluetooth', 'both')),
  signal_strength integer,
  created_at timestamptz DEFAULT now(),
  CHECK (profile1_id != profile2_id)
);

-- Enable Row Level Security
ALTER TABLE user_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE proximity_encounters ENABLE ROW LEVEL SECURITY;

-- User interactions policies
CREATE POLICY "Users can view interactions involving them"
  ON user_interactions
  FOR SELECT
  TO authenticated
  USING (from_profile_id = auth.uid() OR to_profile_id = auth.uid());

CREATE POLICY "Users can create their own interactions"
  ON user_interactions
  FOR INSERT
  TO authenticated
  WITH CHECK (from_profile_id = auth.uid());

CREATE POLICY "Users can update their own interactions"
  ON user_interactions
  FOR UPDATE
  TO authenticated
  USING (from_profile_id = auth.uid())
  WITH CHECK (from_profile_id = auth.uid());

-- Matches policies
CREATE POLICY "Users can view their own matches"
  ON matches
  FOR SELECT
  TO authenticated
  USING (profile1_id = auth.uid() OR profile2_id = auth.uid());

CREATE POLICY "System can create matches"
  ON matches
  FOR INSERT
  TO authenticated
  WITH CHECK (profile1_id = auth.uid() OR profile2_id = auth.uid());

CREATE POLICY "Users can update their matches"
  ON matches
  FOR UPDATE
  TO authenticated
  USING (profile1_id = auth.uid() OR profile2_id = auth.uid())
  WITH CHECK (profile1_id = auth.uid() OR profile2_id = auth.uid());

-- Proximity encounters policies
CREATE POLICY "Users can view their proximity encounters"
  ON proximity_encounters
  FOR SELECT
  TO authenticated
  USING (profile1_id = auth.uid() OR profile2_id = auth.uid());

CREATE POLICY "System can create proximity encounters"
  ON proximity_encounters
  FOR INSERT
  TO authenticated
  WITH CHECK (profile1_id = auth.uid() OR profile2_id = auth.uid());

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_interactions_from_profile ON user_interactions(from_profile_id);
CREATE INDEX IF NOT EXISTS idx_user_interactions_to_profile ON user_interactions(to_profile_id);
CREATE INDEX IF NOT EXISTS idx_user_interactions_type ON user_interactions(interaction_type);
CREATE INDEX IF NOT EXISTS idx_matches_profile1 ON matches(profile1_id);
CREATE INDEX IF NOT EXISTS idx_matches_profile2 ON matches(profile2_id);
CREATE INDEX IF NOT EXISTS idx_matches_active ON matches(is_active);
CREATE INDEX IF NOT EXISTS idx_proximity_encounters_profile1 ON proximity_encounters(profile1_id);
CREATE INDEX IF NOT EXISTS idx_proximity_encounters_profile2 ON proximity_encounters(profile2_id);
CREATE INDEX IF NOT EXISTS idx_proximity_encounters_location ON proximity_encounters(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_proximity_encounters_created_at ON proximity_encounters(created_at);

-- Function to create a match when two users like each other
CREATE OR REPLACE FUNCTION check_and_create_match()
RETURNS TRIGGER AS $$
BEGIN
  -- Only process 'like' and 'super_like' interactions
  IF NEW.interaction_type IN ('like', 'super_like') THEN
    -- Check if the other user has also liked this user
    IF EXISTS (
      SELECT 1 FROM user_interactions 
      WHERE from_profile_id = NEW.to_profile_id 
      AND to_profile_id = NEW.from_profile_id 
      AND interaction_type IN ('like', 'super_like')
    ) THEN
      -- Create a match (ensure consistent ordering)
      INSERT INTO matches (profile1_id, profile2_id)
      VALUES (
        LEAST(NEW.from_profile_id, NEW.to_profile_id),
        GREATEST(NEW.from_profile_id, NEW.to_profile_id)
      )
      ON CONFLICT (profile1_id, profile2_id) DO NOTHING;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic match creation
CREATE TRIGGER create_match_trigger
  AFTER INSERT ON user_interactions
  FOR EACH ROW
  EXECUTE FUNCTION check_and_create_match();

-- Function to calculate proximity scores
CREATE OR REPLACE FUNCTION calculate_proximity_score(
  target_profile_id uuid,
  other_profile_id uuid
)
RETURNS TABLE(
  total_encounters bigint,
  total_duration bigint,
  average_distance numeric,
  last_encounter timestamptz,
  frequency_score numeric,
  proximity_score numeric,
  recency_score numeric,
  overall_score numeric
) AS $$
DECLARE
  encounter_count bigint;
  total_dur bigint;
  avg_dist numeric;
  last_enc timestamptz;
  freq_score numeric;
  prox_score numeric;
  rec_score numeric;
  final_score numeric;
BEGIN
  -- Get encounter statistics
  SELECT 
    COUNT(*),
    COALESCE(SUM(duration), 0),
    COALESCE(AVG(distance), 0),
    MAX(created_at)
  INTO encounter_count, total_dur, avg_dist, last_enc
  FROM proximity_encounters
  WHERE (profile1_id = target_profile_id AND profile2_id = other_profile_id)
     OR (profile1_id = other_profile_id AND profile2_id = target_profile_id);

  -- Calculate frequency score (0-100)
  freq_score := LEAST(encounter_count * 10, 100);

  -- Calculate proximity score based on average distance (0-100)
  prox_score := CASE 
    WHEN avg_dist <= 20 THEN 100
    WHEN avg_dist <= 50 THEN 80
    WHEN avg_dist <= 100 THEN 60
    WHEN avg_dist <= 200 THEN 40
    ELSE 20
  END;

  -- Calculate recency score (0-100)
  rec_score := CASE 
    WHEN last_enc IS NULL THEN 0
    WHEN last_enc >= NOW() - INTERVAL '24 hours' THEN 100
    WHEN last_enc >= NOW() - INTERVAL '72 hours' THEN 80
    WHEN last_enc >= NOW() - INTERVAL '1 week' THEN 60
    WHEN last_enc >= NOW() - INTERVAL '1 month' THEN 40
    ELSE 20
  END;

  -- Calculate overall score (weighted average)
  final_score := (freq_score * 0.4) + (prox_score * 0.4) + (rec_score * 0.2);

  RETURN QUERY SELECT 
    encounter_count,
    total_dur,
    avg_dist,
    last_enc,
    freq_score,
    prox_score,
    rec_score,
    final_score;
END;
$$ LANGUAGE plpgsql;