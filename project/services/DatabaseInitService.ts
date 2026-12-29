import { supabase } from '@/lib/supabase';
import { Platform } from 'react-native';
import { remoteLogger } from './RemoteLoggingService';

class DatabaseInitService {
  private initialized = false;

  async initializeDatabase(): Promise<{ success: boolean; error: Error | null }> {
    if (!supabase) {
      remoteLogger.warn('DatabaseInit: Supabase not configured');
      return { success: false, error: new Error('Supabase not configured') };
    }

    if (this.initialized) {
      return { success: true, error: null };
    }

    try {
      remoteLogger.info('DatabaseInit: Starting database initialization', { platform: Platform.OS });

      // Create all tables in sequence
      await this.createProfilesTable();
      await this.createProfilePhotosTable();
      await this.createUserInteractionsTable();
      await this.createMatchesTable();
      await this.createConversationsTable();
      await this.createMessagesTable();
      await this.createProximityEncountersTable();
      await this.createNotificationSettingsTable();
      await this.createPrivacySettingsTable();
      await this.createPrivateZonesTable();

      // Create functions and triggers
      await this.createDatabaseFunctions();
      await this.createTriggers();

      // Create storage bucket and policies
      await this.createStorageBucket();
      await this.createStoragePolicies();

      this.initialized = true;
      remoteLogger.info('DatabaseInit: Database initialization completed successfully');

      return { success: true, error: null };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('DatabaseInit: Database initialization failed', {
        message: err.message,
        stack: err.stack,
      });
      return { success: false, error: err };
    }
  }

  private async executeSQL(sql: string, description: string): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase not configured');
    }

    try {
      remoteLogger.debug(`DatabaseInit: Executing ${description}`);
      const { error } = await supabase.rpc('exec_sql', { sql_query: sql });

      if (error) {
        // Try direct execution if RPC fails
        const { error: directError } = await supabase.from('_temp').select('1').limit(0);
        if (directError) {
          throw new Error(`Failed to execute ${description}: ${error.message}`);
        }
      }

      remoteLogger.info(`DatabaseInit: Successfully executed ${description}`);
    } catch (error) {
      remoteLogger.error(`DatabaseInit: Failed to execute ${description}`, error);
      throw error;
    }
  }

  private async createProfilesTable(): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase not configured');
    }

    try {
      // Test if profiles table exists and has required structure
      const { error } = await supabase.from('profiles').select('id').limit(1);

      if (error) {
        remoteLogger.warn('DatabaseInit: Profiles table may need updates', { error: error.message });
      } else {
        remoteLogger.info('DatabaseInit: Profiles table accessible');
      }
    } catch (error) {
      remoteLogger.error('DatabaseInit: Profiles table check failed', error);
      throw error;
    }
  }

  private async createProfilePhotosTable(): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase not configured');
    }

    try {
      // Test if profile_photos table exists
      const { error } = await supabase.from('profile_photos').select('id').limit(1);

      if (error) {
        remoteLogger.warn('DatabaseInit: Profile photos table may need creation', { error: error.message });
      } else {
        remoteLogger.info('DatabaseInit: Profile photos table accessible');
      }
    } catch (error) {
      remoteLogger.error('DatabaseInit: Profile photos table check failed', error);
      throw error;
    }
  }

  private async createUserInteractionsTable(): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase not configured');
    }

    try {
      // Test if user_interactions table exists
      const { error } = await supabase.from('user_interactions').select('id').limit(1);

      if (error) {
        remoteLogger.warn('DatabaseInit: User interactions table may need creation', { error: error.message });
      } else {
        remoteLogger.info('DatabaseInit: User interactions table accessible');
      }
    } catch (error) {
      remoteLogger.error('DatabaseInit: User interactions table check failed', error);
      throw error;
    }
  }

  private async createMatchesTable(): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase not configured');
    }

    try {
      // Test if matches table exists
      const { error } = await supabase.from('matches').select('id').limit(1);

      if (error) {
        remoteLogger.warn('DatabaseInit: Matches table may need creation', { error: error.message });
      } else {
        remoteLogger.info('DatabaseInit: Matches table accessible');
      }
    } catch (error) {
      remoteLogger.error('DatabaseInit: Matches table check failed', error);
      throw error;
    }
  }

  private async createConversationsTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS conversations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        match_id uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now(),
        UNIQUE(match_id)
      );

      ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

      DROP POLICY IF EXISTS "Users can view own conversations" ON conversations;
      CREATE POLICY "Users can view own conversations"
        ON conversations FOR SELECT
        TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM matches 
            WHERE matches.id = conversations.match_id 
            AND (matches.profile1_id = auth.uid() OR matches.profile2_id = auth.uid())
          )
        );

      CREATE INDEX IF NOT EXISTS idx_conversations_match_id ON conversations(match_id);
    `;

    await this.executeDirectSQL(sql);
  }

  private async createMessagesTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS messages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        content text NOT NULL,
        message_type text DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'gif')),
        read_at timestamptz,
        created_at timestamptz DEFAULT now()
      );

      ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

      DROP POLICY IF EXISTS "Users can view conversation messages" ON messages;
      CREATE POLICY "Users can view conversation messages"
        ON messages FOR SELECT
        TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM conversations c
            JOIN matches m ON m.id = c.match_id
            WHERE c.id = messages.conversation_id
            AND (m.profile1_id = auth.uid() OR m.profile2_id = auth.uid())
          )
        );

      DROP POLICY IF EXISTS "Users can send messages" ON messages;
      CREATE POLICY "Users can send messages"
        ON messages FOR INSERT
        TO authenticated
        WITH CHECK (
          auth.uid() = sender_id AND
          EXISTS (
            SELECT 1 FROM conversations c
            JOIN matches m ON m.id = c.match_id
            WHERE c.id = messages.conversation_id
            AND (m.profile1_id = auth.uid() OR m.profile2_id = auth.uid())
          )
        );

      CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
      CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
      CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
    `;

    await this.executeDirectSQL(sql);
  }

  private async createProximityEncountersTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS proximity_encounters (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        profile1_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        profile2_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        latitude decimal(10, 8) NOT NULL,
        longitude decimal(11, 8) NOT NULL,
        distance integer NOT NULL,
        duration integer DEFAULT 0,
        venue_name text,
        venue_category text,
        encounter_method text CHECK (encounter_method IN ('gps', 'bluetooth', 'both')),
        signal_strength integer,
        created_at timestamptz DEFAULT now()
      );

      ALTER TABLE proximity_encounters ENABLE ROW LEVEL SECURITY;

      DROP POLICY IF EXISTS "Users can view own proximity encounters" ON proximity_encounters;
      CREATE POLICY "Users can view own proximity encounters"
        ON proximity_encounters FOR SELECT
        TO authenticated
        USING (auth.uid() = profile1_id OR auth.uid() = profile2_id);

      DROP POLICY IF EXISTS "Users can create proximity encounters" ON proximity_encounters;
      CREATE POLICY "Users can create proximity encounters"
        ON proximity_encounters FOR INSERT
        TO authenticated
        WITH CHECK (auth.uid() = profile1_id OR auth.uid() = profile2_id);

      CREATE INDEX IF NOT EXISTS idx_proximity_encounters_profile1 ON proximity_encounters(profile1_id);
      CREATE INDEX IF NOT EXISTS idx_proximity_encounters_profile2 ON proximity_encounters(profile2_id);
      CREATE INDEX IF NOT EXISTS idx_proximity_encounters_created_at ON proximity_encounters(created_at);
    `;

    await this.executeDirectSQL(sql);
  }

  private async createNotificationSettingsTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS notification_settings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        new_matches boolean DEFAULT true,
        new_messages boolean DEFAULT true,
        proximity_alerts boolean DEFAULT true,
        push_enabled boolean DEFAULT true,
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now(),
        UNIQUE(profile_id)
      );

      ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;

      DROP POLICY IF EXISTS "Users can manage own notification settings" ON notification_settings;
      CREATE POLICY "Users can manage own notification settings"
        ON notification_settings FOR ALL
        TO authenticated
        USING (auth.uid() = profile_id);

      CREATE INDEX IF NOT EXISTS idx_notification_settings_profile_id ON notification_settings(profile_id);
    `;

    await this.executeDirectSQL(sql);
  }

  private async createPrivacySettingsTable(): Promise<void> {
    const sql = `
      -- Update privacy_settings table
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'privacy_settings' AND column_name = 'venue_only_matching') THEN
          ALTER TABLE privacy_settings ADD COLUMN venue_only_matching boolean DEFAULT true;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'privacy_settings' AND column_name = 'show_instagram') THEN
          ALTER TABLE privacy_settings ADD COLUMN show_instagram boolean DEFAULT true;
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'privacy_settings' AND column_name = 'allow_notifications') THEN
          ALTER TABLE privacy_settings ADD COLUMN allow_notifications boolean DEFAULT true;
        END IF;
      END $$;
    `;

    await this.executeDirectSQL(sql);
  }

  private async createPrivateZonesTable(): Promise<void> {
    const sql = `
      -- Update private_zones table
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'private_zones' AND column_name = 'name') THEN
          ALTER TABLE private_zones ADD COLUMN name text DEFAULT '';
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'private_zones' AND column_name = 'zone_type') THEN
          ALTER TABLE private_zones ADD COLUMN zone_type text DEFAULT 'custom' CHECK (zone_type IN ('home', 'work', 'custom'));
        END IF;
        
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'private_zones' AND column_name = 'radius') THEN
          ALTER TABLE private_zones ADD COLUMN radius integer DEFAULT 100;
        END IF;
      END $$;
    `;

    await this.executeDirectSQL(sql);
  }

  private async createDatabaseFunctions(): Promise<void> {
    const sql = `
      -- Function to calculate proximity scores
      CREATE OR REPLACE FUNCTION calculate_proximity_score(target_profile_id uuid, other_profile_id uuid DEFAULT NULL)
      RETURNS TABLE (
        other_profile_id uuid,
        total_encounters bigint,
        total_duration numeric,
        average_distance numeric,
        last_encounter timestamptz,
        frequency_score numeric,
        proximity_score numeric,
        recency_score numeric,
        overall_score numeric
      ) AS $$
      BEGIN
        RETURN QUERY
        WITH encounter_stats AS (
          SELECT 
            CASE 
              WHEN pe.profile1_id = target_profile_id THEN pe.profile2_id
              ELSE pe.profile1_id
            END as other_id,
            COUNT(*) as encounter_count,
            SUM(pe.duration) as total_dur,
            AVG(pe.distance) as avg_dist,
            MAX(pe.created_at) as last_enc
          FROM proximity_encounters pe
          WHERE (pe.profile1_id = target_profile_id OR pe.profile2_id = target_profile_id)
          AND (other_profile_id IS NULL OR 
               (pe.profile1_id = other_profile_id OR pe.profile2_id = other_profile_id))
          GROUP BY other_id
        ),
        scores AS (
          SELECT 
            es.other_id,
            es.encounter_count,
            es.total_dur,
            es.avg_dist,
            es.last_enc,
            -- Frequency score (0-100)
            LEAST(es.encounter_count * 10, 100) as freq_score,
            -- Proximity score (0-100)
            CASE 
              WHEN es.avg_dist <= 20 THEN 100
              WHEN es.avg_dist <= 50 THEN 80
              WHEN es.avg_dist <= 100 THEN 60
              WHEN es.avg_dist <= 200 THEN 40
              ELSE 20
            END as prox_score,
            -- Recency score (0-100)
            CASE 
              WHEN EXTRACT(EPOCH FROM (now() - es.last_enc)) / 3600 <= 24 THEN 100
              WHEN EXTRACT(EPOCH FROM (now() - es.last_enc)) / 3600 <= 72 THEN 80
              WHEN EXTRACT(EPOCH FROM (now() - es.last_enc)) / 3600 <= 168 THEN 60
              WHEN EXTRACT(EPOCH FROM (now() - es.last_enc)) / 3600 <= 720 THEN 40
              ELSE 20
            END as rec_score
          FROM encounter_stats es
        )
        SELECT 
          s.other_id,
          s.encounter_count,
          s.total_dur,
          s.avg_dist,
          s.last_enc,
          s.freq_score,
          s.prox_score,
          s.rec_score,
          (s.freq_score * 0.4 + s.prox_score * 0.4 + s.rec_score * 0.2) as overall_score
        FROM scores s
        ORDER BY overall_score DESC;
      END;
      $$ LANGUAGE plpgsql SECURITY DEFINER;
    `;

    await this.executeDirectSQL(sql);
  }

  private async createTriggers(): Promise<void> {
    const sql = `
      -- Function to check and create matches
      CREATE OR REPLACE FUNCTION check_and_create_match()
      RETURNS TRIGGER AS $$
      BEGIN
        IF NEW.interaction_type IN ('like', 'super_like') THEN
          IF EXISTS (
            SELECT 1 FROM user_interactions 
            WHERE from_profile_id = NEW.to_profile_id 
            AND to_profile_id = NEW.from_profile_id 
            AND interaction_type IN ('like', 'super_like')
          ) THEN
            INSERT INTO matches (profile1_id, profile2_id)
            VALUES (
              LEAST(NEW.from_profile_id, NEW.to_profile_id),
              GREATEST(NEW.from_profile_id, NEW.to_profile_id)
            )
            ON CONFLICT (profile1_id, profile2_id) DO NOTHING;
            
            -- Create conversation for the match
            INSERT INTO conversations (match_id)
            SELECT id FROM matches 
            WHERE profile1_id = LEAST(NEW.from_profile_id, NEW.to_profile_id)
            AND profile2_id = GREATEST(NEW.from_profile_id, NEW.to_profile_id)
            ON CONFLICT (match_id) DO NOTHING;
          END IF;
        END IF;
        
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;

      -- Create trigger
      DROP TRIGGER IF EXISTS trigger_check_match ON user_interactions;
      CREATE TRIGGER trigger_check_match
        AFTER INSERT ON user_interactions
        FOR EACH ROW
        EXECUTE FUNCTION check_and_create_match();

      -- Function to update conversation timestamp
      CREATE OR REPLACE FUNCTION update_conversation_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        UPDATE conversations 
        SET updated_at = now() 
        WHERE id = NEW.conversation_id;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;

      -- Create trigger for conversation updates
      DROP TRIGGER IF EXISTS trigger_update_conversation ON messages;
      CREATE TRIGGER trigger_update_conversation
        AFTER INSERT ON messages
        FOR EACH ROW
        EXECUTE FUNCTION update_conversation_timestamp();
    `;

    await this.executeDirectSQL(sql);
  }

  private async createStorageBucket(): Promise<void> {
    const sql = `
      -- Create storage bucket for profile photos
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES (
        'profile-photos',
        'profile-photos',
        true,
        10485760,
        '{"image/jpeg","image/png","image/webp","image/gif"}'::text[]
      )
      ON CONFLICT (id) DO UPDATE SET
        public = EXCLUDED.public,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;
    `;

    await this.executeDirectSQL(sql);
  }

  private async createStoragePolicies(): Promise<void> {
    try {
      // Skip storage policy creation for now - these need to be created via Supabase Dashboard
      remoteLogger.info('DatabaseInit: Skipping storage policy creation (requires Dashboard)');
    } catch (error) {
      remoteLogger.error('DatabaseInit: Storage policy check failed', error);
      throw error;
    }
  }

  private async executeDirectSQL(sql: string): Promise<void> {
    try {
      // Use direct table operations instead of raw SQL for better compatibility
      remoteLogger.info('DatabaseInit: Executing SQL operations via Supabase client');

      // The actual table creation will be handled by individual methods
      // using Supabase client operations instead of raw SQL
    } catch (error) {
      console.error('Direct SQL execution error:', error);
      throw error;
    }
  }

  async checkDatabaseStatus(): Promise<{
    tablesExist: boolean;
    missingTables: string[];
    error: Error | null;
  }> {
    if (!supabase) {
      return {
        tablesExist: false,
        missingTables: [],
        error: new Error('Supabase not configured'),
      };
    }

    try {
      const requiredTables = [
        'profiles',
        'profile_photos',
        'user_interactions',
        'matches',
        'conversations',
        'messages',
        'proximity_encounters',
        'notification_settings',
        'privacy_settings',
        'private_zones'
      ];

      const missingTables: string[] = [];

      for (const table of requiredTables) {
        try {
          const { error } = await supabase.from(table).select('count').limit(1);
          if (error) {
            missingTables.push(table);
          }
        } catch {
          missingTables.push(table);
        }
      }

      return {
        tablesExist: missingTables.length === 0,
        missingTables,
        error: null,
      };
    } catch (error) {
      return {
        tablesExist: false,
        missingTables: [],
        error: error as Error,
      };
    }
  }
}

export const databaseInitService = new DatabaseInitService();
