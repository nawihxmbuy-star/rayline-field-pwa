"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  ClipboardList,
  HelpCircle,
  KeyRound,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { JOB_TYPE_LABEL, STATUS_META } from "@/lib/status-ui";
import { APP_VERSION } from "@/components/pwa-register";
import type { Profile, WorkOrder, WorkOrderStatus } from "@/types/work-order";

type FilterTab = "active" | "completed" | "cancelled" | "all";

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: "active", label: "งานที่ต้องทำ" },
  { key: "completed", label: "ปิดงานแล้ว" },
  { key: "cancelled", label: "ยกเลิก" },
  { key: "all", label: "ทั้งหมด" },
];

export default function JobsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [jobs, setJobs] = useState<WorkOrder[]>([]);
  const [filter, setFilter] = useState<FilterTab>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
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

  const handleCheckUpdate = async () => {
    setUpdateMsg("กำลังตรวจสอบเวอร์ชัน...");
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update().catch(() => {});
        if (reg.waiting) {
          setUpdateMsg("พบเวอร์ชันใหม่! กดปุ่ม 'อัปเดตเลย' บนแถบสีเขียวด้านบน");
          return;
        }
      }
    }
    setUpdateMsg(`ใช้งานเวอร์ชันล่าสุดอยู่แล้ว (${APP_VERSION})`);
    window.setTimeout(() => setUpdateMsg(null), 3500);
  };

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

  const counts = useMemo(() => {
    const map: Record<FilterTab, number> = {
      active: 0,
      completed: 0,
      cancelled: 0,
      all: jobs.length,
    };
    for (const j of jobs) {
      if (j.status === "pending" || j.status === "in_progress" || j.status === "waiting_parts") {
        map.active += 1;
      } else if (j.status === "completed" || j.status === "verified") {
        map.completed += 1;
      } else if (j.status === "cancelled") {
        map.cancelled += 1;
      }
    }
    return map;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    return jobs.filter((j) => {
      if (filter === "active") {
        if (j.status !== "pending" && j.status !== "in_progress" && j.status !== "waiting_parts") {
          return false;
        }
      } else if (filter === "completed") {
        if (j.status !== "completed" && j.status !== "verified") return false;
      } else if (filter === "cancelled") {
        if (j.status !== "cancelled") return false;
      }
      if (!kw) return true;
      const text = `${j.job_code} ${j.site_info?.customer_name || ""} ${j.site_info?.address || ""}`.toLowerCase();
      return text.includes(kw);
    });
  }, [jobs, filter, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-100 pb-10">
      <header className="sticky top-0 z-20 border-b-2 border-slate-800 bg-[#0f2942] px-4 py-3.5 text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-300">
              {profile?.employee_code || "TECHNICIAN"} • {APP_VERSION}
            </p>
            <h1 className="text-xl font-extrabold">
              {profile?.full_name || "งานของฉัน"}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              aria-label="คู่มือใช้งาน"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 active:bg-slate-700"
            >
              <HelpCircle className="h-5 w-5 text-teal-300" />
            </button>
            <button
              type="button"
              onClick={() => {
                loadData();
                handleCheckUpdate();
              }}
              aria-label="รีเฟรชและเช็กอัปเดต"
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

      <main className="mx-auto max-w-2xl space-y-3.5 px-4 pt-4">
        {updateMsg && (
          <div className="rounded-xl border border-teal-600 bg-teal-50 px-3.5 py-2 text-xs font-extrabold text-teal-900">
            {updateMsg}
          </div>
        )}

        {showGuide && (
          <div className="rounded-2xl border-2 border-teal-600 bg-white p-4 text-sm space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-[#0f2942]">ขั้นตอนใช้งานหน้างาน (4 ขั้นตอน)</h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-slate-100 p-1 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="list-decimal space-y-1 pl-5 font-semibold text-slate-800">
              <li>ถึงหน้างาน กดเปิดใบงาน แล้วแตะ <strong>เริ่มงาน (Check-in พิกัด GPS)</strong></li>
              <li>ถ่ายรูปหรือเลือกรูปหลายรูป พร้อมเลือกหมวด (ก่อนทำ / ระหว่างทำ / หลังทำ / แจ้งปัญหา)</li>
              <li>ถ้างานไม่เสร็จในวันเดียว กด <strong>พักงานวันนี้</strong> แล้ววันรุ่งขึ้นกด <strong>เช็คอินเข้าหน้างานวันนี้</strong> เพื่อทำต่อ</li>
              <li>วันส่งมอบงาน กรอกค่าตรวจวัดไฟฟ้า + ติ๊ก Checklist + ให้ลูกค้าเซ็นชื่อ แล้วกด <strong>ยืนยันปิดงาน</strong></li>
            </ol>
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
          <input
            type="text"
            placeholder="ค้นหารหัสงาน หรือ ชื่อลูกค้า..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white pl-10 pr-4 text-base font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.key;
            const count = counts[tab.key] || 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`min-h-[42px] shrink-0 rounded-xl border-2 px-3.5 text-sm font-extrabold transition ${
                  active
                    ? "border-slate-950 bg-[#0f2942] text-white"
                    : "border-slate-300 bg-white text-slate-800"
                }`}
              >
                {tab.label} ({count})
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
              const mapsLink =
                site.google_maps_url ||
                (site.lat && site.lng
                  ? `https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lng}`
                  : null);

              return (
                <div
                  key={job.id}
                  className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm"
                >
                  <Link href={`/jobs/${job.id}`} className="block space-y-2">
                    <div className="flex items-start justify-between gap-2">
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

                    {site.customer_name && (
                      <p className="text-base font-bold text-slate-950">
                        ลูกค้า: {site.customer_name}
                      </p>
                    )}
                    {site.address && (
                      <p className="flex items-start gap-1.5 text-sm font-semibold text-slate-700">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        <span>{site.address}</span>
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1 text-sm font-bold text-teal-700">
                      <span>
                        {site.inverter_model
                          ? `อินเวอร์เตอร์: ${site.inverter_model}`
                          : "แตะเพื่อเปิดรายละเอียด / ปฏิบัติงาน"}
                      </span>
                      <ChevronRight className="h-5 w-5" />
                    </div>
                  </Link>

                  {(site.customer_phone || mapsLink) && (
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3">
                      {site.customer_phone && (
                        <a
                          href={`tel:${site.customer_phone}`}
                          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-extrabold text-slate-900 active:bg-slate-200"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          โทรหาลูกค้า
                        </a>
                      )}
                      {mapsLink && (
                        <a
                          href={mapsLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-blue-500 bg-blue-50 text-xs font-extrabold text-blue-900 active:bg-blue-100"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          เปิดแผนที่นำทาง
                        </a>
                      )}
                    </div>
                  )}
                </div>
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
                className="min-h-[48px] w-full rounded-xl bg-[#0f2942] font-extrabold text-white"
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
