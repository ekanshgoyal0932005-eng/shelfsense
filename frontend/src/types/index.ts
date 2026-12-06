export type ItemType = 'pantry' | 'medicine'
export type ItemStatus = 'active' | 'consumed' | 'wasted' | 'disposed'
export type FreshnessLevel = 'fresh' | 'expiring_soon' | 'urgent' | 'expired' | 'unknown'
export type ExpirySource = 'detected' | 'estimated' | 'manufacturer' | 'manual' | 'unknown'

export const PANTRY_CATEGORIES = [
  'Fruits & Vegetables',
  'Dairy',
  'Meat & Frozen',
  'Bakery',
  'Snacks',
  'Beverages',
  'Household',
  'Other',
] as const

export const MEDICINE_CATEGORIES = [
  'Pain & Fever',
  'Allergy',
  'First Aid',
  'Vitamins & Supplements',
  'Digestive',
  'Cold & Flu',
  'Prescription',
  'Other',
] as const

export interface User {
  id: string
  name: string
  email: string
  household_name: string
  is_demo: boolean
}

export interface InventoryItem {
  id: string
  user_id: string
  name: string
  item_type: ItemType
  category: string
  quantity: number
  unit: string
  price: number
  purchase_date: string
  expiry_date: string | null
  expiry_source: ExpirySource
  dosage_info?: string | null
  low_stock_threshold: number
  notes?: string | null
  merchant?: string | null
  storage_location?: string | null
  status: ItemStatus
  resolved_at?: string | null
  created_at: string
  days_remaining: number | null
  freshness: FreshnessLevel
  needs_confirmation: boolean
  is_low_stock: boolean
}

export interface ExtractedReceiptItem {
  temp_id: string
  name: string
  quantity: number
  unit: string
  price: number
  item_type: ItemType
  category: string
  estimated_expiry_date: string | null
  expiry_source: 'detected' | 'estimated' | 'manufacturer' | 'unknown'
  expiry_reason: string
  confidence: number
  name_detected: boolean
  price_detected: boolean
  dosage_info?: string | null
}

export interface ReceiptScanResponse {
  success: boolean
  provider: string
  is_sample: boolean
  merchant: string | null
  merchant_detected: boolean
  purchase_date: string | null
  purchase_date_detected: boolean
  total_amount: number | null
  total_detected: boolean
  raw_text: string
  items: ExtractedReceiptItem[]
  warnings: string[]
  error?: string | null
}

export interface ReceiptRecord {
  id: string
  merchant: string
  purchase_date: string
  total_amount: number
  item_count: number
  provider: string
  is_sample: boolean
  created_at: string
}

export interface ActivityItem {
  id: string
  kind: 'receipt_scanned' | 'item_added' | 'item_consumed' | 'item_wasted' | 'medicine_reminder'
  title: string
  detail: string
  created_at: string
}

export interface SmartSuggestion {
  id: string
  title: string
  description: string
  action_label: string
  route: string
  tone: 'sage' | 'lavender' | 'peach'
}

export interface DashboardAnalytics {
  summary: {
    total_items: number
    expiring_soon: number
    items_saved: number
    money_saved: number
    money_lost: number
    expired_active_value: number
    monthly_spending: number
    waste_percentage: number
    items_wasted: number
  }
  expiry_overview: {
    expired: number
    expiring_today: number
    within_3_days: number
    fresh: number
    unknown: number
  }
  priority_items: InventoryItem[]
  recent_activity: ActivityItem[]
  suggestions: SmartSuggestion[]
  trend_series: Array<{
    label: string
    saved: number
    wasted: number
    spent: number
  }>
  category_breakdown: Array<{
    category: string
    saved: number
    wasted: number
    active: number
    consumed_count: number
    wasted_count: number
  }>
  savings_history: Array<{
    id: string
    name: string
    category: string
    status: string
    amount: number
    date: string
  }>
}

export interface Recipe {
  id: string
  title: string
  prep_time_minutes: number
  difficulty: string
  tags: string[]
  image_theme: 'sage' | 'lavender' | 'peach' | 'sun'
  steps: string[]
  pantry_staples: string[]
  matched_items: Array<{
    id: string
    name: string
    quantity: number
    unit: string
    price: number
    days_remaining: number | null
    freshness: FreshnessLevel
  }>
  urgent_count: number
  estimated_money_saved: number
  match_score: number
}

export interface NotificationItem {
  id: string
  category: string
  title: string
  message: string
  item_id?: string
  read: boolean
  created_at: string
}

export interface UserSettings {
  user_id: string
  profile_name: string
  household_name: string
  household_size: number
  currency: string
  notify_expiring_tomorrow: boolean
  notify_three_days: boolean
  notify_expired: boolean
  notify_low_stock: boolean
  notify_medicine: boolean
  notify_recipes: boolean
  browser_notifications_enabled: boolean
  reminder_hour: number
  accent_theme: 'sage' | 'lavender' | 'peach'
  reduced_motion: boolean
}
