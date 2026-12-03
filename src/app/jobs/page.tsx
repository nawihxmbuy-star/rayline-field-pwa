"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  KeyRound,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  Wrench,
  ChevronRight,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { JOB_TYPE_LABEL, STATUS_META } from "@/lib/status-ui";
import type { Profile, WorkOrder, WorkOrderStatus } from "@/types/work-order";

const FILTER_TABS: Array<{ key: "all" | WorkOrderStatus; label: string }> = [
  { key: "all", label: "ทั้งหมด" },
  { key: "pending", label: "รอเข้างาน" },
  { key: "in_progress", label: "กำลังทำ" },
  { key: "waiting_parts", label: "รออะไหล่" },
  { key: "completed", label: "ปิดงานแล้ว" },
  { key: "cancelled", label: "ยกเลิก" },
];

export default function JobsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [jobs, setJobs] = useState<WorkOrder[]>([]);
  const [filter, setFilter] = useState<"all" | WorkOrderStatus>("all");
  const [loading, setLoading] = useState(true);
  const [showPwModal, setShowPwModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [pwMessage, setPwMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const [{ data: profileData }, { data: jobsData }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase
        .from("work_orders")
        .select("*")
        .eq("assigned_to", user.id)
        .order("created_at", { ascending: false }),
    ]);

    if (profileData && !profileData.is_active) {
      await supabase.auth.signOut();
      router.replace("/login");
      return;
    }

    setProfile(profileData as Profile | null);
    setJobs((jobsData as WorkOrder[]) || []);
    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (newPassword.length < 6) {
      setPwMessage("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPwMessage("เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใหม่");
      return;
    }
    setNewPassword("");
    setPwMessage("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว");
  };

  const filteredJobs =
    filter === "all" ? jobs : jobs.filter((j) => j.status === filter);

  return (
    <div className="min-h-screen bg-slate-100 pb-10">
      <header className="sticky top-0 z-20 border-b-2 border-slate-800 bg-[#0f2942] px-4 py-3.5 text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-300">
              {profile?.employee_code || "TECHNICIAN"}
            </p>
            <h1 className="text-xl font-extrabold">
              {profile?.full_name || "งานของฉัน"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              aria-label="รีเฟรชรายการงาน"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 active:bg-slate-700"
            >
              <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setPwMessage(null);
                setShowPwModal(true);
              }}
              aria-label="เปลี่ยนรหัสผ่าน"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 active:bg-slate-700"
            >
              <KeyRound className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="ออกจากระบบ"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-800 bg-red-950 text-red-200 active:bg-red-900"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4">
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`min-h-[44px] shrink-0 rounded-xl border-2 px-4 text-sm font-extrabold transition ${
                  active
                    ? "border-slate-950 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-2xl border-2 border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center">
            <ClipboardList className="mx-auto mb-3 h-10 w-10 text-slate-400" />
            <p className="text-lg font-bold text-slate-800">
              ยังไม่มีใบสั่งงานในหมวดนี้
            </p>
            <p className="mt-1 text-sm text-slate-600">
              เมื่อแอดมินจ่ายงานให้ทีมของคุณ รายการจะแสดงที่นี่ทันที
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredJobs.map((job) => {
              const statusMeta = STATUS_META[job.status];
              const site = job.site_info || {};
              return (
                <Link
                  key={job.id}
                  href={`/jobs/${job.id}`}
                  className="block rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm active:border-teal-600"
                >
                  <div className="mb-2.5 flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        <Wrench className="h-3.5 w-3.5" />
                        {JOB_TYPE_LABEL[job.job_type]}
                      </span>
                      <h2 className="text-xl font-extrabold text-slate-950">
                        {job.job_code}
                      </h2>
                    </div>
                    <span
                      className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-sm font-semibold text-slate-800">
                    {site.customer_name && (
                      <p className="text-base font-bold text-slate-950">
                        ลูกค้า: {site.customer_name}
                      </p>
                    )}
                    {site.address && (
                      <p className="flex items-start gap-1.5 text-slate-700">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        <span>{site.address}</span>
                      </p>
                    )}
                    {site.customer_phone && (
                      <p className="flex items-center gap-1.5 text-slate-700">
                        <Phone className="h-4 w-4 shrink-0 text-slate-500" />
                        <span>{site.customer_phone}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-teal-700">
                    <span>
                      {site.inverter_model
                        ? `อินเวอร์เตอร์: ${site.inverter_model}`
                        : "เปิดดูรายละเอียดหน้างาน"}
                    </span>
                    <ChevronRight className="h-5 w-5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      {showPwModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border-2 border-slate-300 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-950">
                เปลี่ยนรหัสผ่าน
              </h2>
              <button
                type="button"
                onClick={() => setShowPwModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <input
                type="password"
                placeholder="รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3.5 text-base font-semibold"
              />
              {pwMessage && (
                <p className="text-sm font-bold text-slate-800">{pwMessage}</p>
              )}
              <button
                type="submit"
                className="min-h-[48px] w-full rounded-xl bg-slate-900 font-extrabold text-white"
              >
                บันทึกรหัสผ่านใหม่
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
