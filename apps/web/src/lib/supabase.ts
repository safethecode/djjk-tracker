import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const supabaseAdmin = supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : supabase;

export interface DBStore {
  id: string;
  name: string;
  category: string;
  sub_category?: string;
  address: string;
  address_detail?: string;
  lat?: number;
  lng?: number;
  region_1?: string;
  region_2?: string;
  region_3?: string;
  phone?: string;
  website?: string;
  operating_hours?: {
    weekday?: { open: string; close: string };
    weekend?: { open: string; close: string };
  };
  is_open?: boolean;
  products?: string[];
  avg_price: number;
  rating: number;
  review_count: number;
  verified: boolean;
  source: string;
  external_id?: string;
  external_url?: string;
  image_url?: string;
  thumbnail_url?: string;
  created_at: string;
  updated_at: string;
  last_crawled_at?: string;
}

export interface DBInventory {
  id: string;
  store_id: string;
  status: 'available' | 'low_stock' | 'sold_out' | 'unknown';
  wait_time?: number;
  stock_level?: number;
  confidence: number;
  source: string;
  report_count: number;
  last_reported_at?: string;
  created_at: string;
  updated_at: string;
}

export interface DBTrendsCache {
  id: string;
  keyword: string;
  current_interest: number;
  previous_interest: number;
  change_percent: number;
  history: { date: string; value: number }[];
  period: string;
  created_at: string;
  expires_at: string;
}

export interface DBCrawlJob {
  id: string;
  job_type: string;
  keyword?: string;
  region?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  stores_found: number;
  stores_added: number;
  stores_updated: number;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
}
