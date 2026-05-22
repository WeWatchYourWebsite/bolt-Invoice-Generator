export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          business_name: string;
          business_email: string;
          business_address: string;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          business_name?: string;
          business_email?: string;
          business_address?: string;
          created_at?: string;
        };
        Update: {
          full_name?: string;
          business_name?: string;
          business_email?: string;
          business_address?: string;
        };
      };
      clients: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          email: string;
          address: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          email: string;
          address?: string;
          created_at?: string;
        };
        Update: {
          name?: string;
          email?: string;
          address?: string;
        };
      };
      invoices: {
        Row: {
          id: string;
          user_id: string;
          client_id: string;
          invoice_number: string;
          status: 'draft' | 'sent' | 'paid' | 'cancelled';
          due_date: string | null;
          notes: string;
          stripe_payment_intent_id: string | null;
          stripe_checkout_session_id: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          client_id: string;
          invoice_number: string;
          status?: 'draft' | 'sent' | 'paid' | 'cancelled';
          due_date?: string | null;
          notes?: string;
          stripe_payment_intent_id?: string | null;
          stripe_checkout_session_id?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          invoice_number?: string;
          status?: 'draft' | 'sent' | 'paid' | 'cancelled';
          due_date?: string | null;
          notes?: string;
          stripe_payment_intent_id?: string | null;
          stripe_checkout_session_id?: string | null;
          paid_at?: string | null;
          updated_at?: string;
        };
      };
      invoice_items: {
        Row: {
          id: string;
          invoice_id: string;
          description: string;
          quantity: number;
          unit_price: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          description: string;
          quantity: number;
          unit_price: number;
          created_at?: string;
        };
        Update: {
          description?: string;
          quantity?: number;
          unit_price?: number;
        };
      };
    };
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Client = Database['public']['Tables']['clients']['Row'];
export type Invoice = Database['public']['Tables']['invoices']['Row'];
export type InvoiceItem = Database['public']['Tables']['invoice_items']['Row'];

export type InvoiceWithClient = Invoice & {
  clients: Client;
  invoice_items: InvoiceItem[];
};
