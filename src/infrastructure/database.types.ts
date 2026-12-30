// This file was auto-generated. Do not edit.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      merges: {
        Row: {
          changes: Json;
          id: string;
          kept: Json | null;
          merged_at: string;
          merged_by: string | null;
          round_id: string;
          sheet_id: string;
          team_id: string;
          undone_at: string | null;
          undone_by: string | null;
        };
        Insert: {
          changes: Json;
          id?: string;
          kept?: Json | null;
          merged_at?: string;
          merged_by?: string | null;
          round_id: string;
          sheet_id: string;
          team_id: string;
          undone_at?: string | null;
          undone_by?: string | null;
        };
        Update: {
          changes?: Json;
          id?: string;
          kept?: Json | null;
          merged_at?: string;
          merged_by?: string | null;
          round_id?: string;
          sheet_id?: string;
          team_id?: string;
          undone_at?: string | null;
          undone_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'merges_round_id_team_id_fkey';
            columns: ['round_id', 'team_id'];
            isOneToOne: false;
            referencedRelation: 'rounds';
            referencedColumns: ['id', 'team_id'];
          },
          {
            foreignKeyName: 'merges_sheet_id_fkey';
            columns: ['sheet_id'];
            isOneToOne: false;
            referencedRelation: 'sheets';
            referencedColumns: ['id'];
          },
        ];
      };
      records: {
        Row: {
          cells: Json;
          id: string;
          position: number;
          round_id: string;
          team_id: string;
        };
        Insert: {
          cells: Json;
          id: string;
          position: number;
          round_id: string;
          team_id: string;
        };
        Update: {
          cells?: Json;
          id?: string;
          position?: number;
          round_id?: string;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'records_round_id_team_id_fkey';
            columns: ['round_id', 'team_id'];
            isOneToOne: false;
            referencedRelation: 'rounds';
            referencedColumns: ['id', 'team_id'];
          },
        ];
      };
      rounds: {
        Row: {
          columns: Json;
          created_at: string;
          id: string;
          team_id: string;
          title: string;
        };
        Insert: {
          columns: Json;
          created_at?: string;
          id?: string;
          team_id: string;
          title: string;
        };
        Update: {
          columns?: Json;
          created_at?: string;
          id?: string;
          team_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rounds_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
        ];
      };
      sheets: {
        Row: {
          id: string;
          printed: Json;
          printed_at: string;
          round_id: string;
          team_id: string;
        };
        Insert: {
          id: string;
          printed: Json;
          printed_at: string;
          round_id: string;
          team_id: string;
        };
        Update: {
          id?: string;
          printed?: Json;
          printed_at?: string;
          round_id?: string;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sheets_round_id_team_id_fkey';
            columns: ['round_id', 'team_id'];
            isOneToOne: false;
            referencedRelation: 'rounds';
            referencedColumns: ['id', 'team_id'];
          },
        ];
      };
      team_members: {
        Row: {
          joined_at: string;
          team_id: string;
          user_id: string;
        };
        Insert: {
          joined_at?: string;
          team_id: string;
          user_id: string;
        };
        Update: {
          joined_at?: string;
          team_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'team_members_team_id_fkey';
            columns: ['team_id'];
            isOneToOne: false;
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
        ];
      };
      teams: {
        Row: {
          created_at: string;
          id: string;
          invite_code: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          invite_code?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          invite_code?: string;
          name?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_list: {
        Args: {
          list_columns: Json;
          list_rows: Json;
          list_title: string;
          target_team: string;
        };
        Returns: string;
      };
      create_team: {
        Args: {
          round_columns: Json;
          round_rows: Json;
          round_title: string;
          team_name: string;
        };
        Returns: string;
      };
      join_team: { Args: { code: string }; Returns: string };
      merge_page: {
        Args: { changes: Json; page: string; target_round: string };
        Returns: {
          column_key: string;
          current_value: Json;
          row_id: string;
        }[];
      };
      pulse: { Args: never; Returns: string };
      take_reading: { Args: never; Returns: boolean };
      undo_merge: {
        Args: { target_merge: string };
        Returns: {
          column_key: string;
          row_id: string;
        }[];
      };
      write_cells: {
        Args: { target_round: string; writes: Json };
        Returns: {
          column_key: string;
          current_value: Json;
          row_id: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalAmplify'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
