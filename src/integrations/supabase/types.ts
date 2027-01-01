export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      articles: {
        Row: {
          author_id: string | null
          author_name: string | null
          category_id: string | null
          content: string
          created_at: string
          fb_post_id: string | null
          id: string
          image_url: string | null
          images: string[]
          legacy_data: Json | null
          old_id: number | null
          perex: string | null
          published_at: string | null
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          category_id?: string | null
          content: string
          created_at?: string
          fb_post_id?: string | null
          id?: string
          image_url?: string | null
          images?: string[]
          legacy_data?: Json | null
          old_id?: number | null
          perex?: string | null
          published_at?: string | null
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          category_id?: string | null
          content?: string
          created_at?: string
          fb_post_id?: string | null
          id?: string
          image_url?: string | null
          images?: string[]
          legacy_data?: Json | null
          old_id?: number | null
          perex?: string | null
          published_at?: string | null
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "articles_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      at_station_history: {
        Row: {
          created_at: string
          gust: number | null
          humidity: number | null
          measured_at: string
          pressure: number | null
          rain: number | null
          station_id: string
          station_name: string
          temp: number | null
          wind: number | null
          wind_dir: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at: string
          pressure?: number | null
          rain?: number | null
          station_id: string
          station_name: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Update: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at?: string
          pressure?: number | null
          rain?: number | null
          station_id?: string
          station_name?: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Relationships: []
      }
      bug_reports: {
        Row: {
          created_at: string
          email: string | null
          id: string
          message: string
          page: string | null
          status: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          message: string
          page?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          page?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_name: string
          body: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      content_view_events: {
        Row: {
          content_id: string
          content_type: string
          id: number
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          id?: number
          viewed_at?: string
        }
        Update: {
          content_id?: string
          content_type?: string
          id?: number
          viewed_at?: string
        }
        Relationships: []
      }
      content_views: {
        Row: {
          content_id: string
          content_type: string
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          updated_at?: string
          views?: number
        }
        Update: {
          content_id?: string
          content_type?: string
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      cron_keys: {
        Row: {
          created_at: string
          key: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          name: string
        }
        Update: {
          created_at?: string
          key?: string
          name?: string
        }
        Relationships: []
      }
      cz_station_history: {
        Row: {
          created_at: string
          gust: number | null
          humidity: number | null
          measured_at: string
          pressure: number | null
          rain: number | null
          station_id: string
          station_name: string
          temp: number | null
          wind: number | null
          wind_dir: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at: string
          pressure?: number | null
          rain?: number | null
          station_id: string
          station_name: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Update: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at?: string
          pressure?: number | null
          rain?: number | null
          station_id?: string
          station_name?: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Relationships: []
      }
      daily_temp_extremes: {
        Row: {
          day: string
          max_name: string | null
          max_temp: number | null
          max_time: string | null
          min_name: string | null
          min_temp: number | null
          min_time: string | null
          processed_files: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          day: string
          max_name?: string | null
          max_temp?: number | null
          max_time?: string | null
          min_name?: string | null
          min_temp?: number | null
          min_time?: string | null
          processed_files?: string[]
          updated_at?: string
        }
        Update: {
          day?: string
          max_name?: string | null
          max_temp?: number | null
          max_time?: string | null
          min_name?: string | null
          min_temp?: number | null
          min_time?: string | null
          processed_files?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      daily_visits: {
        Row: {
          created_at: string
          day: string
          visitor: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          visitor: string
        }
        Update: {
          created_at?: string
          day?: string
          visitor?: string
        }
        Relationships: []
      }
      discussion_posts: {
        Row: {
          content: string
          created_at: string
          id: string
          parent_id: string | null
          topic_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          parent_id?: string | null
          topic_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          topic_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "discussion_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_posts_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "discussion_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      discussion_topics: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      encyclopedia_entries: {
        Row: {
          author_id: string | null
          author_name: string | null
          category_id: string | null
          content: string
          created_at: string
          id: string
          image_url: string | null
          legacy_data: Json | null
          old_id: number | null
          published_at: string | null
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          category_id?: string | null
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          legacy_data?: Json | null
          old_id?: number | null
          published_at?: string | null
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          category_id?: string | null
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          legacy_data?: Json | null
          old_id?: number | null
          published_at?: string | null
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "encyclopedia_entries_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      flash_news: {
        Row: {
          author_id: string | null
          author_name: string | null
          country: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          link: string | null
          message: string
          published_at: string
          severity: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          country?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          link?: string | null
          message: string
          published_at?: string
          severity?: string
          source?: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          country?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          link?: string | null
          message?: string
          published_at?: string
          severity?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      forecast_eval_forecasts: {
        Row: {
          created_at: string
          gust: number | null
          model: string
          model_run: string | null
          precip: number | null
          station_id: number
          target_date: string
          tmax: number | null
          tmin: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gust?: number | null
          model: string
          model_run?: string | null
          precip?: number | null
          station_id: number
          target_date: string
          tmax?: number | null
          tmin?: number | null
        }
        Update: {
          created_at?: string
          gust?: number | null
          model?: string
          model_run?: string | null
          precip?: number | null
          station_id?: number
          target_date?: string
          tmax?: number | null
          tmin?: number | null
        }
        Relationships: []
      }
      forecast_eval_observations: {
        Row: {
          gust: number | null
          precip: number | null
          station_id: number
          station_name: string
          target_date: string
          tmax: number | null
          tmin: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gust?: number | null
          precip?: number | null
          station_id: number
          station_name: string
          target_date: string
          tmax?: number | null
          tmin?: number | null
          updated_at?: string
        }
        Update: {
          gust?: number | null
          precip?: number | null
          station_id?: number
          station_name?: string
          target_date?: string
          tmax?: number | null
          tmin?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      forecasts: {
        Row: {
          author_id: string | null
          author_name: string | null
          content: string
          created_at: string
          id: string
          image_url: string | null
          is_published: boolean
          legacy_data: Json | null
          old_id: number | null
          published_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          legacy_data?: Json | null
          old_id?: number | null
          published_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          legacy_data?: Json | null
          old_id?: number | null
          published_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      hail_reports: {
        Row: {
          author: string | null
          created_at: string
          id: string
          lat: number
          lon: number
          observed_on: string | null
          observed_time: string | null
          okres: string | null
          photo: string | null
          place: string
          size_cm: number
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          created_at?: string
          id?: string
          lat: number
          lon: number
          observed_on?: string | null
          observed_time?: string | null
          okres?: string | null
          photo?: string | null
          place: string
          size_cm: number
        }
        Update: {
          author?: string | null
          created_at?: string
          id?: string
          lat?: number
          lon?: number
          observed_on?: string | null
          observed_time?: string | null
          okres?: string | null
          photo?: string | null
          place?: string
          size_cm?: number
        }
        Relationships: []
      }
      hu_station_history: {
        Row: {
          created_at: string
          gust: number | null
          humidity: number | null
          measured_at: string
          pressure: number | null
          rain: number | null
          station_id: string
          station_name: string
          temp: number | null
          wind: number | null
          wind_dir: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at: string
          pressure?: number | null
          rain?: number | null
          station_id: string
          station_name: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Update: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at?: string
          pressure?: number | null
          rain?: number | null
          station_id?: string
          station_name?: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          created_at: string
          detail: Json | null
          duration_ms: number | null
          error: string | null
          id: string
          job: string
          ok: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: Json | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          job: string
          ok: boolean
        }
        Update: {
          created_at?: string
          detail?: Json | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          job?: string
          ok?: boolean
        }
        Relationships: []
      }
      legacy_credentials: {
        Row: {
          created_at: string
          password_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          password_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          password_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      legacy_login_attempts: {
        Row: {
          created_at: string
          id: number
          key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          key: string
        }
        Update: {
          created_at?: string
          id?: never
          key?: string
        }
        Relationships: []
      }
      lightning_daily: {
        Row: {
          day: string
          okres: string
          strikes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          day: string
          okres?: string
          strikes?: number
          updated_at?: string
        }
        Update: {
          day?: string
          okres?: string
          strikes?: number
          updated_at?: string
        }
        Relationships: []
      }
      lightning_strikes: {
        Row: {
          created_at: string
          dedup_key: string
          id: string
          lat: number
          lon: number
          okres: string | null
          struck_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedup_key: string
          id?: string
          lat: number
          lon: number
          okres?: string | null
          struck_at: string
        }
        Update: {
          created_at?: string
          dedup_key?: string
          id?: string
          lat?: number
          lon?: number
          okres?: string | null
          struck_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          title: string
          type: string
          url: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          title: string
          type: string
          url: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          title?: string
          type?: string
          url?: string
        }
        Relationships: []
      }
      pl_station_history: {
        Row: {
          created_at: string
          gust: number | null
          humidity: number | null
          measured_at: string
          pressure: number | null
          rain: number | null
          station_id: string
          station_name: string
          temp: number | null
          wind: number | null
          wind_dir: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at: string
          pressure?: number | null
          rain?: number | null
          station_id: string
          station_name: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Update: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          measured_at?: string
          pressure?: number | null
          rain?: number | null
          station_id?: string
          station_name?: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          favorite_places: NonNullable<Json>
          favorite_stations: NonNullable<Json>
          home_country: string
          home_obec: string | null
          home_okres: string | null
          id: string
          legacy_data: Json | null
          notif_article: boolean
          notif_countries: string[]
          notif_flash: boolean
          notif_forecast: boolean
          notif_frost: boolean
          notif_morning: boolean
          notif_quake: boolean
          notif_rain_nowcast: boolean
          notif_report: boolean
          notif_storm: boolean
          notif_storm_all: boolean
          notif_wind: boolean
          old_id: number | null
          quiet_allow_severe: boolean
          quiet_from: number
          quiet_hours_enabled: boolean
          quiet_to: number
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          favorite_places?: NonNullable<Json>
          favorite_stations?: NonNullable<Json>
          home_country?: string
          home_obec?: string | null
          home_okres?: string | null
          id: string
          legacy_data?: Json | null
          notif_article?: boolean
          notif_countries?: string[]
          notif_flash?: boolean
          notif_forecast?: boolean
          notif_frost?: boolean
          notif_morning?: boolean
          notif_quake?: boolean
          notif_rain_nowcast?: boolean
          notif_report?: boolean
          notif_storm?: boolean
          notif_storm_all?: boolean
          notif_wind?: boolean
          old_id?: number | null
          quiet_allow_severe?: boolean
          quiet_from?: number
          quiet_hours_enabled?: boolean
          quiet_to?: number
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          favorite_places?: NonNullable<Json>
          favorite_stations?: NonNullable<Json>
          home_country?: string
          home_obec?: string | null
          home_okres?: string | null
          id?: string
          legacy_data?: Json | null
          notif_article?: boolean
          notif_countries?: string[]
          notif_flash?: boolean
          notif_forecast?: boolean
          notif_frost?: boolean
          notif_morning?: boolean
          notif_quake?: boolean
          notif_rain_nowcast?: boolean
          notif_report?: boolean
          notif_storm?: boolean
          notif_storm_all?: boolean
          notif_wind?: boolean
          old_id?: number | null
          quiet_allow_severe?: boolean
          quiet_from?: number
          quiet_hours_enabled?: boolean
          quiet_to?: number
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      push_cooldowns: {
        Row: {
          key: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          sent_at?: string
        }
        Update: {
          key?: string
          sent_at?: string
        }
        Relationships: []
      }
      push_queue: {
        Row: {
          attempts: number
          claimed_at: string | null
          content: NonNullable<Json>
          created_at: string
          expires_at: string
          id: number
          subscription_id: string
          ttl: number
          urgency: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          content: NonNullable<Json>
          created_at?: string
          expires_at: string
          id?: never
          subscription_id: string
          ttl?: number
          urgency?: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          content?: NonNullable<Json>
          created_at?: string
          expires_at?: string
          id?: never
          subscription_id?: string
          ttl?: number
          urgency?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          device_label: string | null
          endpoint: string
          id: string
          last_error: string | null
          last_error_at: string | null
          last_success_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          device_label?: string | null
          endpoint: string
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          device_label?: string | null
          endpoint?: string
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          hits: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key: string
          window_start?: string
        }
        Update: {
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      report_votes: {
        Row: {
          created_at: string
          report_id: string
          vote: number
          voter: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          report_id: string
          vote: number
          voter: string
        }
        Update: {
          created_at?: string
          report_id?: string
          vote?: number
          voter?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_votes_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          author_id: string | null
          author_name: string | null
          auto_key: string | null
          confirm_count: number
          confirm_note: string | null
          confirmed_at: string | null
          country: string
          created_at: string
          downvotes: number
          id: string
          is_auto: boolean
          lat: number | null
          legacy_data: Json | null
          lokalita: string
          lon: number | null
          obrazok_url: string | null
          okres: string | null
          old_id: number | null
          text_hlasenia: string | null
          typ_javu: string
          updated_at: string
          upvotes: number
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          auto_key?: string | null
          confirm_count?: number
          confirm_note?: string | null
          confirmed_at?: string | null
          country?: string
          created_at?: string
          downvotes?: number
          id?: string
          is_auto?: boolean
          lat?: number | null
          legacy_data?: Json | null
          lokalita: string
          lon?: number | null
          obrazok_url?: string | null
          okres?: string | null
          old_id?: number | null
          text_hlasenia?: string | null
          typ_javu: string
          updated_at?: string
          upvotes?: number
          valid_until?: string | null
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          auto_key?: string | null
          confirm_count?: number
          confirm_note?: string | null
          confirmed_at?: string | null
          country?: string
          created_at?: string
          downvotes?: number
          id?: string
          is_auto?: boolean
          lat?: number | null
          legacy_data?: Json | null
          lokalita?: string
          lon?: number | null
          obrazok_url?: string | null
          okres?: string | null
          old_id?: number | null
          text_hlasenia?: string | null
          typ_javu?: string
          updated_at?: string
          upvotes?: number
          valid_until?: string | null
        }
        Relationships: []
      }
      reports_archive: {
        Row: {
          archived_at: string
          author_id: string | null
          author_name: string | null
          country: string
          created_at: string
          id: string
          is_auto: boolean
          lat: number | null
          lokalita: string
          lon: number | null
          obrazok_url: string | null
          okres: string | null
          text_hlasenia: string | null
          typ_javu: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          author_id?: string | null
          author_name?: string | null
          country?: string
          created_at: string
          id: string
          is_auto?: boolean
          lat?: number | null
          lokalita: string
          lon?: number | null
          obrazok_url?: string | null
          okres?: string | null
          text_hlasenia?: string | null
          typ_javu: string
        }
        Update: {
          archived_at?: string
          author_id?: string | null
          author_name?: string | null
          country?: string
          created_at?: string
          id?: string
          is_auto?: boolean
          lat?: number | null
          lokalita?: string
          lon?: number | null
          obrazok_url?: string | null
          okres?: string | null
          text_hlasenia?: string | null
          typ_javu?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      station_climate_daily: {
        Row: {
          day: string
          precip: number | null
          snow: number | null
          station_id: number
          sun: number | null
          tavg: number | null
          tmax: number | null
          tmin: number | null
        }
        ComputedFields: never
        Insert: {
          day: string
          precip?: number | null
          snow?: number | null
          station_id: number
          sun?: number | null
          tavg?: number | null
          tmax?: number | null
          tmin?: number | null
        }
        Update: {
          day?: string
          precip?: number | null
          snow?: number | null
          station_id?: number
          sun?: number | null
          tavg?: number | null
          tmax?: number | null
          tmin?: number | null
        }
        Relationships: []
      }
      station_daily_extremes: {
        Row: {
          day: string
          lat: number | null
          lon: number | null
          max_temp: number | null
          max_time: string | null
          min_temp: number | null
          min_time: string | null
          station_id: number
          station_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          day: string
          lat?: number | null
          lon?: number | null
          max_temp?: number | null
          max_time?: string | null
          min_temp?: number | null
          min_time?: string | null
          station_id: number
          station_name: string
          updated_at?: string
        }
        Update: {
          day?: string
          lat?: number | null
          lon?: number | null
          max_temp?: number | null
          max_time?: string | null
          min_temp?: number | null
          min_time?: string | null
          station_id?: number
          station_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      station_daily_log: {
        Row: {
          country: string
          day: string
          max_gust: number | null
          max_gust_at: string | null
          max_temp: number | null
          max_temp_at: string | null
          min_temp: number | null
          min_temp_at: string | null
          rain: number | null
          station_id: string
          station_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          day: string
          max_gust?: number | null
          max_gust_at?: string | null
          max_temp?: number | null
          max_temp_at?: string | null
          min_temp?: number | null
          min_temp_at?: string | null
          rain?: number | null
          station_id: string
          station_name: string
          updated_at?: string
        }
        Update: {
          country?: string
          day?: string
          max_gust?: number | null
          max_gust_at?: string | null
          max_temp?: number | null
          max_temp_at?: string | null
          min_temp?: number | null
          min_temp_at?: string | null
          rain?: number | null
          station_id?: string
          station_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      station_history: {
        Row: {
          created_at: string
          gust: number | null
          humidity: number | null
          id: string
          measured_at: string
          pressure: number | null
          rain: number | null
          snow: number | null
          station_id: string
          station_name: string
          temp: number | null
          wind: number | null
          wind_dir: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          id?: string
          measured_at: string
          pressure?: number | null
          rain?: number | null
          snow?: number | null
          station_id: string
          station_name: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Update: {
          created_at?: string
          gust?: number | null
          humidity?: number | null
          id?: string
          measured_at?: string
          pressure?: number | null
          rain?: number | null
          snow?: number | null
          station_id?: string
          station_name?: string
          temp?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Relationships: []
      }
      station_records: {
        Row: {
          max_gust: number | null
          max_gust_at: string | null
          max_rain_date: string | null
          max_rain_day: number | null
          max_temp: number | null
          max_temp_at: string | null
          min_temp: number | null
          min_temp_at: string | null
          since_day: string | null
          station_id: string
          station_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          max_gust?: number | null
          max_gust_at?: string | null
          max_rain_date?: string | null
          max_rain_day?: number | null
          max_temp?: number | null
          max_temp_at?: string | null
          min_temp?: number | null
          min_temp_at?: string | null
          since_day?: string | null
          station_id: string
          station_name: string
          updated_at?: string
        }
        Update: {
          max_gust?: number | null
          max_gust_at?: string | null
          max_rain_date?: string | null
          max_rain_day?: number | null
          max_temp?: number | null
          max_temp_at?: string | null
          min_temp?: number | null
          min_temp_at?: string | null
          since_day?: string | null
          station_id?: string
          station_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weather_data_cache: {
        Row: {
          cache_key: string
          fetched_at: string
          payload: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          fetched_at?: string
          payload: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          cache_key?: string
          fetched_at?: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      weather_days: {
        Row: {
          data: NonNullable<Json>
          day: string
          significant: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          day: string
          significant?: boolean
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          day?: string
          significant?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      weather_stories: {
        Row: {
          author_id: string | null
          created_at: string
          data: NonNullable<Json>
          from_at: string
          id: string
          image_url: string | null
          kind: string
          lead: string
          slug: string
          status: string
          title: string
          to_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          created_at?: string
          data: NonNullable<Json>
          from_at: string
          id?: string
          image_url?: string | null
          kind: string
          lead?: string
          slug: string
          status?: string
          title: string
          to_at: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          data?: NonNullable<Json>
          from_at?: string
          id?: string
          image_url?: string | null
          kind?: string
          lead?: string
          slug?: string
          status?: string
          title?: string
          to_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      wind_gusts: {
        Row: {
          created_at: string
          dedup_key: string
          gust: number
          id: string
          lat: number
          lon: number
          measured_at: string
          okres: string | null
          station_id: number
          station_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedup_key: string
          gust: number
          id?: string
          lat: number
          lon: number
          measured_at: string
          okres?: string | null
          station_id: number
          station_name: string
        }
        Update: {
          created_at?: string
          dedup_key?: string
          gust?: number
          id?: string
          lat?: number
          lon?: number
          measured_at?: string
          okres?: string | null
          station_id?: number
          station_name?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_report_stats: { Args: { _days: number }; Returns: Json }
      admin_station_health: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: string
          last_at: string
          n24: number
          station_id: string
          station_name: string
          temp24: number
        }[]
      }
      claim_push_queue: {
        Args: { _limit?: number }
        Returns: {
          auth: string
          content: Json
          endpoint: string
          id: number
          p256dh: string
          subscription_id: string
          ttl: number
          urgency: string
        }[]
      }
      claim_push_slot: {
        Args: { _key: string; _minutes: number }
        Returns: boolean
      }
      content_view_stats: {
        Args: { _since: string }
        Returns: {
          content_id: string
          content_type: string
          views: number
        }[]
      }
      daily_visit_stats: {
        Args: { _days: number }
        Returns: {
          day: string
          visitors: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_content_view: {
        Args: { _id: string; _type: string }
        Returns: number
      }
      list_chat_messages: {
        Args: { _since: string }
        Returns: {
          author_name: string
          body: string
          created_at: string
          id: string
          is_mine: boolean
        }[]
      }
      purge_expired_content: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      push_queue_tick: { Args: Record<PropertyKey, never>; Returns: undefined }
      rebuild_station_records: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      refresh_station_daily_log: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      report_vote_counts: {
        Args: { _voter: string }
        Returns: {
          dislikes: number
          likes: number
          mine: number
          report_id: string
        }[]
      }
      take_rate_limit: {
        Args: { _key: string; _max: number; _seconds: number }
        Returns: boolean
      }
      track_daily_visit: { Args: { _visitor: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
