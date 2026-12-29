export type Role = "owner" | "admin" | "member" | "viewer"

export interface DatabaseUser {
  id: string
  auth_user_id: string | null
  company_id: string
  email: string
  phone: string | null
  full_name: string
  role: Role
  active: boolean
  created_at: string
  updated_at: string
  last_login: string | null
}

export interface CompanyMember {
  id: string
  company_id: string
  user_id: string
  role: Role
  joined_at: string
  active: boolean
  updated_at: string
}

export interface Company {
  id: string
  name: string
  legal_name: string | null
  legal_form: string | null
  siret: string | null
  vat_number: string | null
  email: string
  phone: string | null
  address_line1: string | null
  postal_code: string | null
  city: string | null
  website: string | null
  logo_url: string | null
  iban: string | null
  bic: string | null
  subscription_status: "active" | "cancelled" | "pending"
  plan_code: string | null
  seats_limit: number | null
  storage_used_bytes: number | null
  current_period_end: string | null
  created_at: string
  updated_at: string
  vat_exemption: boolean
  booking_enabled: boolean
  created_by_user_id: string | null
}

export interface Invitation {
  id: string
  company_id: string
  email: string | null
  phone: string | null
  role: Role
  token: string
  invited_by_user_id: string | null
  accepted: boolean
  accepted_at: string | null
  expires_at: string | null
  created_at: string
  updated_at: string
}
