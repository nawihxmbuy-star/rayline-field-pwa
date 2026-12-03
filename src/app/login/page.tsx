"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [techCode, setTechCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedCode = techCode.trim().toLowerCase().replace(/\s+/g, "");
    if (!normalizedCode || !password) {
      setError("กรุณากรอกรหัสช่างและรหัสผ่าน");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const email = normalizedCode.includes("@")
        ? normalizedCode
        : `${normalizedCode}@rayline.local`;

      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (authError || !authData.user) {
        setError("รหัสช่างหรือรหัสผ่านไม่ถูกต้อง");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("is_active, role")
        .eq("id", authData.user.id)
        .single();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setError("ไม่พบข้อมูลบัญชีช่างในระบบ กรุณาติดต่อแอดมิน");
        return;
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();
        setError("บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อแอดมิน");
        return;
      }

      router.replace("/jobs");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col justify-center bg-[#0f2942] px-5 py-10">
      <div className="mx-auto w-full max-w-md rounded-2xl border-2 border-teal-500/30 bg-white p-6 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src="/rayline-logo.png"
            alt="Rayline Power"
            className="mb-2 h-16 w-auto object-contain"
          />
          <p className="text-sm font-bold text-[#0f2942]">
            ระบบปฏิบัติงานทีมช่างหน้างาน (Field PWA)
          </p>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border-2 border-red-400 bg-red-50 p-3.5 text-sm font-semibold text-red-900">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label
              htmlFor="techCode"
              className="mb-1.5 block text-base font-bold text-[#0f2942]"
            >
              รหัสช่าง (Technician ID)
            </label>
            <input
              id="techCode"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              placeholder="เช่น tech01"
              value={techCode}
              onChange={(e) => setTechCode(e.target.value)}
              className="min-h-[54px] w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-4 text-lg font-bold text-slate-950 placeholder:font-normal placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-base font-bold text-[#0f2942]"
            >
              รหัสผ่าน
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                placeholder="กรอกรหัสผ่าน"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[54px] w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-4 pr-11 text-lg font-bold text-slate-950 placeholder:font-normal placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label="แสดงหรือซ่อนรหัสผ่าน" className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 active:bg-slate-200">{showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-lg font-extrabold text-white shadow-sm active:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                กำลังเข้าสู่ระบบ...
              </>
            ) : (
              "เข้าสู่ระบบ"
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
