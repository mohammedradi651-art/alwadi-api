"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck, User, Loader2, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || "بيانات الدخول غير صحيحة.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالسيرفر.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#0d0417]">
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-purple-600/25 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-fuchsia-600/20 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md royal-glass rounded-3xl p-8 shadow-2xl relative z-10">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 rounded-2xl royal-gradient-btn flex items-center justify-center mb-4">
            <ShieldCheck className="w-8 h-8 text-white" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-400/30 text-purple-300 text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>بوابة المزود المعتمدة • Frankfurt (fra1)</span>
          </div>
          <h1 className="text-2xl font-black text-white">لوحة إدارة مزود الوادي</h1>
          <p className="text-sm text-purple-200/70 mt-1">
            تسجيل دخول المدير لإدارة حسابات التطبيقات والأرصدة
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-purple-200 block">اسم المستخدم</label>
            <div className="relative">
              <User className="w-4 h-4 text-purple-400 absolute right-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="أدخل اسم المستخدم"
                className="w-full h-12 rounded-xl bg-black/40 border border-purple-500/30 pr-11 pl-4 text-white placeholder:text-purple-300/30 focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-purple-200 block">كلمة المرور</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-purple-400 absolute right-4 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-12 rounded-xl bg-black/40 border border-purple-500/30 pr-11 pl-4 text-white placeholder:text-purple-300/30 focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-bold text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl royal-gradient-btn text-white font-black flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "دخول آمن للوحة التحكم"}
          </button>
        </form>
      </div>
    </div>
  );
}
