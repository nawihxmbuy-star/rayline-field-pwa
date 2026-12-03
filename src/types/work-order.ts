export type UserRole = "admin" | "engineer" | "sales" | "technician";

export type JobType = "installation" | "repair";

export type WorkOrderStatus =
  | "pending"
  | "in_progress"
  | "waiting_parts"
  | "completed"
  | "verified"
  | "cancelled";

export interface GpsPoint {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface SiteInfo {
  customer_name?: string;
  customer_phone?: string;
  address?: string;
  google_maps_url?: string;
  lat?: number;
  lng?: number;
  panel_spec?: string;
  panel_count?: number;
  inverter_model?: string;
  breaker_and_cable?: string;
  notes?: string;
}

export interface HandoverChecklist {
  voc_checked: boolean;
  ground_checked: boolean;
  zero_export_configured: boolean;
  wifi_connected: boolean;
  voc_value?: string;
  ground_ohm?: string;
  ac_voltage?: string;
  inverter_serial?: string;
}

export interface Profile {
  id: string;
  employee_code: string;
  full_name: string | null;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
}

export interface WorkOrder {
  id: string;
  job_code: string;
  project_id: string | null;
  job_type: JobType;
  status: WorkOrderStatus;
  assigned_to: string | null;
  site_info: SiteInfo | null;
  checkin_at: string | null;
  checkin_gps: GpsPoint | null;
  checkout_at: string | null;
  checkout_gps: GpsPoint | null;
  customer_signature_url: string | null;
  handover_checklist?: HandoverChecklist | null;
  created_at: string;
}

export interface WorkOrderLog {
  id: string;
  work_order_id: string;
  created_by: string | null;
  status_snapshot: WorkOrderStatus;
  note: string | null;
  photo_urls: string[] | null;
  created_at: string;
}
