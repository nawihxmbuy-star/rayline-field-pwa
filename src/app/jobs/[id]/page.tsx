"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarClock,
  Camera,
  CheckCircle2,
  Edit3,
  Images,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  Send,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressFieldPhoto } from "@/lib/image-compress";
import { JOB_TYPE_LABEL, STATUS_META } from "@/lib/status-ui";
import { SignaturePad } from "@/components/signature-pad";
import type {
  GpsPoint,
  HandoverChecklist,
  SiteInfo,
  WorkOrder,
  WorkOrderLog,
  WorkOrderStatus,
} from "@/types/work-order";

const INITIAL_CHECKLIST: HandoverChecklist = {
  voc_checked: false,
  ground_checked: false,
  zero_export_configured: false,
  wifi_connected: false,
};

async function getCurrentGps(): Promise<GpsPoint | null> {
  if (!("geolocation" in navigator)) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const jobId = params.id;

  const [job, setJob] = useState<WorkOrder | null>(null);
  const [logs, setLogs] = useState<WorkOrderLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number; stage: string } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [note, setNote] = useState("");
  const [photoCategory, setPhotoCategory] = useState<"before" | "during" | "after" | "issue">("during");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<HandoverChecklist>(INITIAL_CHECKLIST);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);

  const [showEditSite, setShowEditSite] = useState(false);
  const [editSite, setEditSite] = useState<SiteInfo>({});

  const loadJob = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [{ data: jobData }, { data: logData }] = await Promise.all([
      supabase.from("work_orders").select("*").eq("id", jobId).single(),
      supabase
        .from("work_order_logs")
        .select("*")
        .eq("work_order_id", jobId)
        .order("created_at", { ascending: false }),
    ]);

    if (!jobData) {
      router.replace("/jobs");
      return;
    }

    const typedJob = jobData as WorkOrder;
    setJob(typedJob);
    setEditSite({ ...(typedJob.site_info || {}) });
    if (typedJob.handover_checklist) {
      setChecklist(typedJob.handover_checklist);
    }
    setLogs((logData as WorkOrderLog[]) || []);
    setLoading(false);
  }, [jobId, router]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  useEffect(() => {
    const urls = selectedFiles.map((f) => URL.createObjectURL(f));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [selectedFiles]);

  const appendFiles = (inputEl: HTMLInputElement) => {
    const picked = inputEl.files ? Array.from(inputEl.files) : [];
    inputEl.value = "";
    if (picked.length === 0) return;
    setSelectedFiles((prev) => [...prev, ...picked]);
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const uploadPhotos = async (jobCode: string, files: File[], category: string) => {
    const supabase = createClient();
    const urls: string[] = new Array(files.length);
    let completed = 0;
    setUploadProgress({ done: 0, total: files.length, stage: "กำลังเตรียมและย่อขนาดรูป..." });

    const processOne = async (index: number) => {
      // Yield 1 frame so mobile UI renders smooth progress without freezing
      await new Promise((r) => setTimeout(r, 25));
      const compressed = await compressFieldPhoto(files[index]);
      setUploadProgress({
        done: completed,
        total: files.length,
        stage: `กำลังอัปโหลดรูปที่ ${Math.min(completed + 1, files.length)}/${files.length}...`,
      });
      const ext = compressed.type === "image/png" ? "png" : "jpg";
      const path = `${jobCode}/${category}_${Date.now()}_${index}.${ext}`;
      const { error } = await supabase.storage
        .from("job-photos")
        .upload(path, compressed, {
          contentType: compressed.type || "image/jpeg",
          upsert: false,
        });

      if (error) throw error;
      const { data } = supabase.storage.from("job-photos").getPublicUrl(path);
      urls[index] = data.publicUrl;
      completed += 1;
      setUploadProgress({
        done: completed,
        total: files.length,
        stage: `อัปโหลดแล้ว ${completed}/${files.length} รูป`,
      });
    };

    // Upload in batches of 2 concurrent files for speed without choking 4G/5G
    for (let i = 0; i < files.length; i += 2) {
      const batch = [processOne(i)];
      if (i + 1 < files.length) batch.push(processOne(i + 1));
      await Promise.all(batch);
    }

    setUploadProgress({ done: files.length, total: files.length, stage: "กำลังบันทึกข้อมูลลงระบบ..." });
    return urls;
  };

  const handleSaveSiteEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    setBusyAction("edit_site");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase
        .from("work_orders")
        .update({ site_info: editSite })
        .eq("id", job.id);
      if (error) throw error;

      await supabase.from("work_order_logs").insert({
        work_order_id: job.id,
        created_by: user?.id ?? null,
        status_snapshot: job.status,
        note: "ช่างแก้ไขข้อมูลหน้างาน/สเปคติดตั้งจริง",
        photo_urls: [],
      });

      setShowEditSite(false);
      setFeedback("บันทึกการแก้ไขข้อมูลหน้างานเรียบร้อย");
      await loadJob();
    } catch {
      setFeedback("แก้ไขข้อมูลไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setBusyAction(null);
      setUploadProgress(null);
    }
  };

  const handleCheckIn = async (isDailyReturn = false) => {
    if (!job) return;
    setBusyAction("checkin");
    setFeedback(null);
    try {
      const gps = await getCurrentGps();
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const now = new Date().toISOString();
      if (!isDailyReturn) {
        const { error } = await supabase
          .from("work_orders")
          .update({
            status: "in_progress",
            checkin_at: now,
            checkin_gps: gps,
          })
          .eq("id", job.id);
        if (error) throw error;
      }

      const gpsText = gps ? `(${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)})` : "(ไม่ได้รับพิกัด GPS)";
      await supabase.from("work_order_logs").insert({
        work_order_id: job.id,
        created_by: user?.id ?? null,
        status_snapshot: "in_progress",
        note: isDailyReturn
          ? `เช็คอินเข้าหน้างานประจำวัน ${gpsText}`
          : `เช็คอินเริ่มงานวันแรก ${gpsText}`,
        photo_urls: [],
      });

      setFeedback(isDailyReturn ? "บันทึกเช็คอินเข้าหน้างานวันนี้เรียบร้อย" : "บันทึกเช็คอินเริ่มงานเรียบร้อย");
      await loadJob();
    } catch {
      setFeedback("ไม่สามารถเช็คอินได้ กรุณาลองใหม่");
    } finally {
      setBusyAction(null);
      setUploadProgress(null);
    }
  };

  const handleEndOfDay = async () => {
    if (!job) return;
    setBusyAction("eod");
    setFeedback(null);
    try {
      const gps = await getCurrentGps();
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const photoUrls =
        selectedFiles.length > 0
          ? await uploadPhotos(job.job_code, selectedFiles, photoCategory)
          : [];

      const gpsText = gps ? `(${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)})` : "";
      const summary = note.trim()
        ? `พักงานประจำวัน (ทำต่อวันถัดไป): ${note.trim()} ${gpsText}`.trim()
        : `พักงานประจำวัน (งานยังไม่เสร็จ ทำต่อวันถัดไป) ${gpsText}`.trim();

      const { error } = await supabase.from("work_order_logs").insert({
        work_order_id: job.id,
        created_by: user?.id ?? null,
        status_snapshot: job.status,
        note: summary,
        photo_urls: photoUrls,
      });
      if (error) throw error;

      setNote("");
      setSelectedFiles([]);
      setFeedback("บันทึกสรุปงานประจำวันแล้ว พรุ่งนี้เข้ามาเช็คอินทำต่อได้ทันที");
      await loadJob();
    } catch {
      setFeedback("บันทึกพักงานประจำวันไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setBusyAction(null);
      setUploadProgress(null);
    }
  };

  const handleCancelJob = async () => {
    if (!job) return;
    const reason = window.prompt("ระบุเหตุผลขอยกเลิก / เลื่อนหน้างาน (เช่น ฝนตก, ลูกค้าขอเลื่อน):");
    if (!reason || !reason.trim()) return;

    setBusyAction("cancel");
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase
        .from("work_orders")
        .update({ status: "cancelled" })
        .eq("id", job.id);
      if (error) throw error;

      await supabase.from("work_order_logs").insert({
        work_order_id: job.id,
        created_by: user?.id ?? null,
        status_snapshot: "cancelled",
        note: `ช่างแจ้งยกเลิก/เลื่อนงาน: ${reason.trim()}`,
        photo_urls: [],
      });

      setFeedback("บันทึกยกเลิกงานเรียบร้อยแล้ว");
      await loadJob();
    } catch {
      setFeedback("ยกเลิกงานไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ฐานข้อมูล");
    } finally {
      setBusyAction(null);
      setUploadProgress(null);
    }
  };

  const handleSubmitUpdate = async (targetStatus: WorkOrderStatus) => {
    if (!job) return;
    if (!note.trim() && selectedFiles.length === 0) {
      setFeedback("กรุณาพิมพ์ข้อความหรือแนบรูปภาพก่อนบันทึก");
      return;
    }

    setBusyAction(targetStatus);
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const photoUrls =
        selectedFiles.length > 0
          ? await uploadPhotos(job.job_code, selectedFiles, photoCategory)
          : [];

      if (targetStatus !== job.status) {
        const { error: woErr } = await supabase
          .from("work_orders")
          .update({ status: targetStatus })
          .eq("id", job.id);
        if (woErr) throw woErr;
      }

      const categoryLabel: Record<typeof photoCategory, string> = {
        before: "ก่อนทำ",
        during: "ระหว่างทำ",
        after: "หลังทำ",
        issue: "แจ้งปัญหา",
      };

      const noteText = note.trim()
        ? `[${categoryLabel[photoCategory]}] ${note.trim()}`
        : `[${categoryLabel[photoCategory]}] อัปโหลดรูปหน้างาน ${photoUrls.length} รูป`;

      const { error: logErr } = await supabase.from("work_order_logs").insert({
        work_order_id: job.id,
        created_by: user?.id ?? null,
        status_snapshot: targetStatus,
        note: noteText,
        photo_urls: photoUrls,
      });

      if (logErr) throw logErr;

      setNote("");
      setSelectedFiles([]);
      setFeedback(`อัปเดตความคืบหน้าและส่งรูป ${photoUrls.length} รูปเข้าแอพหลักเรียบร้อย`);
      await loadJob();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "กรุณาตรวจสอบสัญญาณเน็ตหรือสิทธิ์ Storage";
      setFeedback(`อัปโหลดไม่สำเร็จ: ${msg}`);
    } finally {
      setBusyAction(null);
      setUploadProgress(null);
    }
  };

  const handleCompleteHandover = async () => {
    if (!job) return;
    const allChecked = Object.values(checklist).every(Boolean);
    if (!allChecked) {
      setFeedback("กรุณาติ๊ก Checklist มาตรฐานให้ครบทั้ง 4 ข้อก่อนปิดงาน");
      return;
    }
    if (!signatureDataUrl) {
      setFeedback("กรุณาให้ลูกค้าเซ็นชื่อรับมอบงานก่อนปิดจ๊อบ");
      return;
    }

    setBusyAction("complete");
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const gps = await getCurrentGps();
      const blob = await (await fetch(signatureDataUrl)).blob();
      const sigPath = `${job.job_code}/signature_${Date.now()}.png`;
      const { error: sigErr } = await supabase.storage
        .from("job-photos")
        .upload(sigPath, blob, { contentType: "image/png", upsert: false });

      if (sigErr) throw sigErr;

      const { data: sigUrlData } = supabase.storage
        .from("job-photos")
        .getPublicUrl(sigPath);

      const { error: woErr } = await supabase
        .from("work_orders")
        .update({
          status: "completed",
          checkout_at: new Date().toISOString(),
          checkout_gps: gps,
          customer_signature_url: sigUrlData.publicUrl,
          handover_checklist: checklist,
        })
        .eq("id", job.id);

      if (woErr) throw woErr;

      await supabase.from("work_order_logs").insert({
        work_order_id: job.id,
        created_by: user?.id ?? null,
        status_snapshot: "completed",
        note: "ปิดงานและส่งมอบลูกค้าพร้อมลายเซ็นเรียบร้อย",
        photo_urls: [sigUrlData.publicUrl],
      });

      setFeedback("ปิดงานเรียบร้อย ระบบส่งข้อมูลให้แอดมินตรวจรับแล้ว");
      await loadJob();
    } catch {
      setFeedback("ปิดงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setBusyAction(null);
      setUploadProgress(null);
    }
  };

  if (loading || !job) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <Loader2 className="h-8 w-8 animate-spin text-slate-800" />
      </div>
    );
  }

  const site = job.site_info || {};
  const statusMeta = STATUS_META[job.status];
  const mapsLink =
    site.google_maps_url ||
    (site.lat && site.lng
      ? `https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lng}`
      : null);

  const isClosed = job.status === "completed" || job.status === "verified" || job.status === "cancelled";

  return (
    <div className="min-h-screen bg-slate-100 pb-14">
      <header className="sticky top-0 z-20 border-b-2 border-slate-800 bg-[#0f2942] px-4 py-3 text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Link
            href="/jobs"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-teal-300">
              {JOB_TYPE_LABEL[job.job_type]}
            </p>
            <h1 className="truncate text-xl font-extrabold">{job.job_code}</h1>
          </div>
          <span
            className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        {feedback && (
          <div className="rounded-xl border-2 border-[#0f2942] bg-teal-50 p-3.5 text-sm font-extrabold text-[#0f2942]">
            {feedback}
          </div>
        )}

        {/* Site & Equipment Specs */}
        <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-950">
              ข้อมูลหน้างานและสเปคอุปกรณ์
            </h2>
            {!isClosed && (
              <button
                type="button"
                onClick={() => setShowEditSite(true)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border-2 border-slate-300 bg-slate-50 px-3 text-xs font-extrabold text-slate-900 active:bg-slate-200"
              >
                <Edit3 className="h-3.5 w-3.5" />
                แก้ไขข้อมูล
              </button>
            )}
          </div>

          {site.customer_name && (
            <p className="text-base font-bold text-slate-900">
              ลูกค้า: {site.customer_name}
            </p>
          )}
          {site.address && (
            <p className="flex items-start gap-2 text-sm font-medium text-slate-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>{site.address}</span>
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {site.customer_phone && (
              <a
                href={`tel:${site.customer_phone}`}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 px-3 text-sm font-extrabold text-slate-900 active:bg-slate-200"
              >
                <Phone className="h-4 w-4" />
                โทรหาลูกค้า
              </a>
            )}
            {mapsLink && (
              <a
                href={mapsLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-blue-600 bg-blue-50 px-3 text-sm font-extrabold text-blue-900 active:bg-blue-100"
              >
                <Navigation className="h-4 w-4" />
                เปิดแผนที่
              </a>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
            <p className="font-extrabold text-slate-900">รายการสเปคเบิกติดตั้ง</p>
            <p>
              แผงโซลาร์:{" "}
              <span className="font-bold">
                {site.panel_spec || "-"} {site.panel_count ? `(${site.panel_count} แผง)` : ""}
              </span>
            </p>
            <p>
              อินเวอร์เตอร์:{" "}
              <span className="font-bold">{site.inverter_model || "-"}</span>
            </p>
            <p>
              เบรกเกอร์ / สายไฟ:{" "}
              <span className="font-bold">{site.breaker_and_cable || "-"}</span>
            </p>
            {site.notes && (
              <p className="pt-1 text-slate-700">หมายเหตุ: {site.notes}</p>
            )}
          </div>
        </section>

        {/* GPS Check-in (First day) */}
        {job.status === "pending" && (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => handleCheckIn(false)}
            className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 text-lg font-extrabold text-white shadow-md active:bg-emerald-700 disabled:opacity-60"
          >
            {busyAction === "checkin" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <MapPin className="h-6 w-6" />
            )}
            เริ่มงาน (Check-in พิกัด GPS)
          </button>
        )}

        {/* Multi-day Daily Check-in */}
        {(job.status === "in_progress" || job.status === "waiting_parts") && (
          <section className="rounded-2xl border-2 border-teal-500/40 bg-white p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0f2942]">
              <CalendarClock className="h-4 w-4 text-teal-700" />
              <span>งานต่อเนื่องหลายวัน (Multi-Day Attendance)</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleCheckIn(true)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-teal-600 bg-teal-50 px-3 text-sm font-extrabold text-teal-900 active:bg-teal-100 disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                เช็คอินเข้าหน้างานวันนี้
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleEndOfDay}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-slate-400 bg-slate-100 px-3 text-sm font-extrabold text-slate-900 active:bg-slate-200 disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                พักงานวันนี้ (ทำต่อพรุ่งนี้)
              </button>
            </div>
          </section>
        )}

        {/* Progress & Multi-Photo Upload */}
        {!isClosed && (
          <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 space-y-4">
            <h2 className="text-lg font-extrabold text-slate-950">
              อัปเดตความคืบหน้า / แนบรูปหลายรูปพร้อมกัน
            </h2>

            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: "before", label: "ก่อนทำ" },
                  { id: "during", label: "ระหว่างทำ" },
                  { id: "after", label: "หลังทำ" },
                  { id: "issue", label: "แจ้งปัญหา" },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPhotoCategory(cat.id)}
                  className={`min-h-[42px] rounded-xl border-2 text-xs font-extrabold ${
                    photoCategory === cat.id
                      ? "border-slate-950 bg-[#0f2942] text-white"
                      : "border-slate-300 bg-slate-50 text-slate-800"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "วางโครงเหล็กเสร็จ",
                "ติดตั้งแผงครบแล้ว",
                "เดินสาย AC/DC เสร็จ",
                "ติดตั้งอินเวอร์เตอร์แล้ว",
                "เทสระบบผ่านปกติ",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setNote((prev) => (prev.trim() ? `${prev.trim()} • ${preset}` : preset))
                  }
                  className="rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 active:bg-slate-200"
                >
                  + {preset}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              placeholder="พิมพ์บันทึกหน้างาน เช่น วางโครงเหล็กเสร็จ / เดินสาย DC เสร็จ / ขอเบิกอะไหล่เพิ่ม..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 p-3 text-base font-medium text-slate-950 focus:border-teal-600 focus:bg-white focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-400 bg-slate-50 px-3 text-sm font-bold text-slate-900 active:bg-slate-100">
                <Camera className="h-5 w-5 shrink-0" />
                <span>ถ่ายรูปเพิ่ม</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => appendFiles(e.currentTarget)}
                />
              </label>
              <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-teal-500 bg-teal-50 px-3 text-sm font-bold text-teal-950 active:bg-teal-100">
                <Images className="h-5 w-5 shrink-0" />
                <span>เลือกหลายรูป</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => appendFiles(e.currentTarget)}
                />
              </label>
            </div>

            {previewUrls.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-teal-800">
                  เตรียมอัปโหลด {previewUrls.length} รูป (บีบอัดอัตโนมัติ):
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {previewUrls.map((url, idx) => (
                    <div key={idx} className="relative overflow-hidden rounded-lg border-2 border-slate-300">
                      <img src={url} alt={`ตัวอย่าง ${idx + 1}`} className="h-20 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeSelectedFile(idx)}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleSubmitUpdate("in_progress")}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#0f2942] px-4 text-base font-extrabold text-white active:bg-slate-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                ส่งอัปเดต ({selectedFiles.length} รูป)
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleSubmitUpdate("waiting_parts")}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-red-600 bg-red-50 px-4 text-base font-extrabold text-red-900 active:bg-red-100 disabled:opacity-60"
              >
                <AlertTriangle className="h-4 w-4" />
                แจ้งปัญหา / รออะไหล่
              </button>
            </div>
          </section>
        )}

        {/* Handover Checklist & Signature */}
        {(job.status === "in_progress" || job.status === "waiting_parts") && (
          <section className="rounded-2xl border-2 border-emerald-500 bg-white p-4 space-y-4">
            <h2 className="text-lg font-extrabold text-slate-950">
              ตรวจเช็คมาตรฐานก่อนส่งมอบงาน (เฉพาะวันที่ทำเสร็จสมบูรณ์)
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="แรงดัน Voc (เช่น 485 V)"
                value={checklist.voc_value || ""}
                onChange={(e) =>
                  setChecklist((prev) => ({ ...prev, voc_value: e.target.value }))
                }
                className="min-h-[44px] rounded-xl border-2 border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="ค่ากราวด์ (เช่น 2.1 Ω)"
                value={checklist.ground_ohm || ""}
                onChange={(e) =>
                  setChecklist((prev) => ({ ...prev, ground_ohm: e.target.value }))
                }
                className="min-h-[44px] rounded-xl border-2 border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="แรงดัน AC L-N (เช่น 230 V)"
                value={checklist.ac_voltage || ""}
                onChange={(e) =>
                  setChecklist((prev) => ({ ...prev, ac_voltage: e.target.value }))
                }
                className="min-h-[44px] rounded-xl border-2 border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Serial อินเวอร์เตอร์"
                value={checklist.inverter_serial || ""}
                onChange={(e) =>
                  setChecklist((prev) => ({ ...prev, inverter_serial: e.target.value }))
                }
                className="min-h-[44px] rounded-xl border-2 border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
              />
            </div>

            <div className="space-y-2.5">
              {(
                [
                  { key: "voc_checked", label: "ตรวจวัดแรงดันเปิดวงจร (Voc) ครบทุกสตริง" },
                  { key: "ground_checked", label: "ตรวจสอบระบบกราวด์และจุดต่อสายดิน" },
                  { key: "zero_export_configured", label: "ตั้งค่ากันย้อน (Zero Export / CT) เรียบร้อย" },
                  { key: "wifi_connected", label: "เชื่อมต่อ Wi-Fi / แอพมอนิเตอร์ให้ลูกค้าแล้ว" },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2"
                >
                  <input
                    type="checkbox"
                    checked={checklist[item.key]}
                    onChange={(e) =>
                      setChecklist((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="h-6 w-6 accent-emerald-600"
                  />
                  <span className="text-sm font-bold text-slate-900">
                    {item.label}
                  </span>
                </label>
              ))}
            </div>

            <SignaturePad onChange={setSignatureDataUrl} />

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleCompleteHandover}
              className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 text-lg font-extrabold text-white shadow-md active:bg-emerald-700 disabled:opacity-60"
            >
              {busyAction === "complete" ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-6 w-6" />
              )}
              ยืนยันปิดงาน (Handover)
            </button>
          </section>
        )}

        {/* Cancel Job Button */}
        {!isClosed && (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleCancelJob}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-400 bg-white px-4 text-sm font-extrabold text-slate-700 active:bg-slate-100 disabled:opacity-60"
          >
            <Ban className="h-4 w-4 text-red-600" />
            ขอยกเลิก / เลื่อนหน้างานนี้
          </button>
        )}

        {/* Timeline Logs */}
        <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-950">
            ไทม์ไลน์และรูปถ่ายหน้างาน ({logs.length})
          </h2>
          {logs.length === 0 ? (
            <p className="text-sm font-medium text-slate-600">
              ยังไม่มีประวัติการอัปเดต
            </p>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                    <span>{STATUS_META[log.status_snapshot]?.label || log.status_snapshot}</span>
                    <span>{new Date(log.created_at).toLocaleString("th-TH")}</span>
                  </div>
                  {log.note && (
                    <p className="text-sm font-semibold text-slate-900">{log.note}</p>
                  )}
                  {log.photo_urls && log.photo_urls.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {log.photo_urls.map((url, idx) => (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block overflow-hidden rounded-lg border border-slate-300 bg-white"
                        >
                          <img
                            src={url}
                            alt={`หน้างาน ${idx + 1}`}
                            className="h-24 w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Edit Site Modal for Technician */}
      {showEditSite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={() => setShowEditSite(false)}
        >
          <form
            onSubmit={handleSaveSiteEdit}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-950">แก้ไขข้อมูลหน้างาน</h3>
              <button
                type="button"
                onClick={() => setShowEditSite(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              placeholder="เบอร์โทรลูกค้า"
              value={editSite.customer_phone || ""}
              onChange={(e) => setEditSite((p) => ({ ...p, customer_phone: e.target.value }))}
              className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm font-semibold"
            />
            <input
              type="text"
              placeholder="ที่อยู่หน้างาน"
              value={editSite.address || ""}
              onChange={(e) => setEditSite((p) => ({ ...p, address: e.target.value }))}
              className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm font-semibold"
            />
            <input
              type="text"
              placeholder="รุ่นอินเวอร์เตอร์ / สเปคหน้างานจริง"
              value={editSite.inverter_model || ""}
              onChange={(e) => setEditSite((p) => ({ ...p, inverter_model: e.target.value }))}
              className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm font-semibold"
            />
            <textarea
              rows={3}
              placeholder="หมายเหตุหน้างานเพิ่มเติม"
              value={editSite.notes || ""}
              onChange={(e) => setEditSite((p) => ({ ...p, notes: e.target.value }))}
              className="w-full rounded-xl border-2 border-slate-300 p-3 text-sm font-semibold"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="min-h-[48px] w-full rounded-xl bg-[#0f2942] font-extrabold text-white"
            >
              บันทึกการแก้ไข
            </button>
          </form>
        </div>
      )}

      {/* Upload Progress Overlay */}
      {uploadProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-5">
          <div className="w-full max-w-sm rounded-2xl border-2 border-teal-500 bg-white p-5 text-center shadow-2xl space-y-3">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-teal-600" />
            <h3 className="text-lg font-extrabold text-[#0f2942]">
              {uploadProgress.stage}
            </h3>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{
                  width: `${Math.max(
                    8,
                    Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)
                  )}%`,
                }}
              />
            </div>
            <p className="text-xs font-bold text-slate-600">
              {uploadProgress.done} / {uploadProgress.total} รูป (
              {Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)}%) • กรุณาอย่าปิดแอพ
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
