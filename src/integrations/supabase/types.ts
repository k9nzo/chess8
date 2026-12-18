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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      friends: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
        }
        Relationships: []
      }
      game_challenges: {
        Row: {
          challenged_id: string
          challenger_id: string
          created_at: string
          id: string
          match_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          challenged_id: string
          challenger_id: string
          created_at?: string
          id?: string
          match_id?: string | null
          status?: string
        }
        Update: {
          challenged_id?: string
          challenger_id?: string
          created_at?: string
          id?: string
          match_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_challenges_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_queue: {
        Row: {
          created_at: string
          id: string
          is_online: boolean
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_online?: boolean
          last_seen_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_online?: boolean
          last_seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_queue_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      matches: {
        Row: {
          black_player_id: string
          black_time_remaining: number | null
          created_at: string
          current_turn: string | null
          draw_offer_from: string | null
          fen: string | null
          id: string
          next_match_id: string | null
          pgn: string | null
          rated: boolean
          rematch_match_id: string | null
          rematch_requested_by: string | null
          result: string | null
          status: string
          updated_at: string
          white_player_id: string
          white_time_remaining: number | null
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          black_player_id: string
          black_time_remaining?: number | null
          created_at?: string
          current_turn?: string | null
          draw_offer_from?: string | null
          fen?: string | null
          id?: string
          next_match_id?: string | null
          pgn?: string | null
          rated?: boolean
          rematch_match_id?: string | null
          rematch_requested_by?: string | null
          result?: string | null
          status?: string
          updated_at?: string
          white_player_id: string
          white_time_remaining?: number | null
          winner_id?: string | null
        }
        Update: {
          black_player_id?: string
          black_time_remaining?: number | null
          created_at?: string
          current_turn?: string | null
          draw_offer_from?: string | null
          fen?: string | null
          id?: string
          next_match_id?: string | null
          pgn?: string | null
          rated?: boolean
          rematch_match_id?: string | null
          rematch_requested_by?: string | null
          result?: string | null
          status?: string
          updated_at?: string
          white_player_id?: string
          white_time_remaining?: number | null
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_black_player_id_fkey"
            columns: ["black_player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "matches_white_player_id_fkey"
            columns: ["white_player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "matches_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          elo_rating: number
          games_played: number
          id: string
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          elo_rating?: number
          games_played?: number
          id?: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          elo_rating?: number
          games_played?: number
          id?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      tournament_matches: {
        Row: {
          bracket_position: number | null
          created_at: string
          id: string
          match_id: string | null
          player1_id: string | null
          player1_ready: boolean
          player2_id: string | null
          player2_ready: boolean
          round: number
          status: string
          tournament_id: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          bracket_position?: number | null
          created_at?: string
          id?: string
          match_id?: string | null
          player1_id?: string | null
          player1_ready?: boolean
          player2_id?: string | null
          player2_ready?: boolean
          round?: number
          status?: string
          tournament_id: string
          winner_id?: string | null
        }
        Update: {
          bracket_position?: number | null
          created_at?: string
          id?: string
          match_id?: string | null
          player1_id?: string | null
          player1_ready?: boolean
          player2_id?: string | null
          player2_ready?: boolean
          round?: number
          status?: string
          tournament_id?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tournament_matches_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_registrations: {
        Row: {
          created_at: string
          eliminated: boolean | null
          id: string
          seed: number | null
          tournament_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eliminated?: boolean | null
          id?: string
          seed?: number | null
          tournament_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          eliminated?: boolean | null
          id?: string
          seed?: number | null
          tournament_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_registrations_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          bracket_size: number | null
          created_at: string
          description: string | null
          ends_at: string | null
          host_id: string | null
          id: string
          join_code: string | null
          max_players: number | null
          name: string
          starts_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          bracket_size?: number | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          host_id?: string | null
          id?: string
          join_code?: string | null
          max_players?: number | null
          name?: string
          starts_at?: string | null
          status?: string
        }
        Update: {
          bracket_size?: number | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          host_id?: string | null
          id?: string
          join_code?: string | null
          max_players?: number | null
          name?: string
          starts_at?: string | null
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      end_match: {
        Args: {
          p_black_time?: number
          p_match_id: string
          p_result?: string
          p_white_time?: number
          p_winner_id?: string
        }
        Returns: undefined
      }
      get_email_by_username: {
        Args: { lookup_username: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
