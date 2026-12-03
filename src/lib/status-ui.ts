import type { JobType, WorkOrderStatus } from "@/types/work-order";

export const STATUS_META: Record<
  WorkOrderStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "รอเข้าหน้างาน",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-400",
  },
  in_progress: {
    label: "กำลังดำเนินการ",
    badgeClass: "bg-blue-100 text-blue-900 border-blue-400",
  },
  waiting_parts: {
    label: "รออะไหล่ / ติดปัญหา",
    badgeClass: "bg-red-100 text-red-900 border-red-400",
  },
  completed: {
    label: "ช่างปิดงานแล้ว",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-400",
  },
  verified: {
    label: "แอดมินตรวจรับแล้ว",
    badgeClass: "bg-teal-100 text-teal-950 border-teal-500",
  },
  cancelled: {
    label: "ยกเลิก / เลื่อนนัด",
    badgeClass: "bg-slate-200 text-slate-700 border-slate-400",
  },
};

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  installation: "งานติดตั้งใหม่",
  repair: "งานแจ้งซ่อม / O&M",
};
