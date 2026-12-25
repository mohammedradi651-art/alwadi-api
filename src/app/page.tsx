"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Users,
  Plus,
  Wallet,
  KeyRound,
  LogOut,
  RefreshCw,
  Copy,
  Check,
  Ban,
  CheckCircle2,
  BookOpen,
  History,
  ArrowUpCircle,
  ArrowDownCircle,
  Trash2,
  Server,
  Lock,
} from "lucide-react";

interface Partner {
  id: string;
  name: string;
  username: string;
  apiKey: string;
  balance: number;
  commissionPercent: number;
  status: "active" | "suspended";
  allowedIps: string[];
  totalRenewals: number;
  totalSpent: number;
  createdAt: string;
}

interface TransactionItem {
  id: string;
  type: string;
  partnerName: string;
  cardNumber?: string;
  categoryName?: string;
  amount?: number;
  partnerPrice?: number;
  profit?: number;
  balanceAfter?: number;
  status: string;
  alwaadiRecordId?: number;
  createdAt: string;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [adminUser, setAdminUser] = useState("");
  const [activeTab, setActiveTab] = useState<"partners" | "transactions" | "docs">("partners");

  const [partners, setPartners] = useState<Partner[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState("");

  // Create partner modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newBalance, setNewBalance] = useState("0");
  const [newCommission, setNewCommission] = useState("0");
  const [newAllowedIps, setNewAllowedIps] = useState("");
  const [creating, setCreating] = useState(false);

  // Reveal credentials modal
  const [revealedCreds, setRevealedCreds] = useState<{
    name: string;
    username: string;
    password?: string;
    apiKey: string;
    apiSecret: string;
  } | null>(null);

  // Balance adjustment modal
  const [balanceModal, setBalanceModal] = useState<{
    partner: Partner;
    action: "topup" | "deduct";
  } | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (label: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const loadData = async () => {
    setLoading(true);
    setErrorBanner("");
    try {
      const [pRes, tRes] = await Promise.all([
        fetch("/api/admin/partners"),
        fetch("/api/admin/transactions"),
      ]);
      if (pRes.status === 401 || tRes.status === 401) {
        router.push("/login");
        return;
      }
      const pJson = await pRes.json();
      const tJson = await tRes.json();
      if (pJson.success) setPartners(pJson.partners || []);
      else setErrorBanner(pJson.message || "تعذر تحميل الحسابات.");
      if (tJson.success) setTransactions(tJson.transactions || []);
    } catch {
      setErrorBanner("تعذر الاتصال بقاعدة البيانات (تأكد من إعدادات Firebase في Vercel).");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch("/api/admin/login")
      .then((r) => {
        if (!r.ok) {
          router.push("/login");
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (d?.authenticated) {
          setAdminUser(d.username);
          setAuthChecked(true);
          loadData();
        }
      });
  }, []);

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          username: newUsername,
          password: newPassword,
          balance: Number(newBalance || 0),
          commissionPercent: Number(newCommission || 0),
          allowedIps: newAllowedIps,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.message || "فشل إنشاء الحساب");
        return;
      }
      setShowCreateModal(false);
      setNewName("");
      setNewUsername("");
      setNewPassword("");
      setNewBalance("0");
      setNewCommission("0");
      setNewAllowedIps("");
      setRevealedCreds(data.partner);
      await loadData();
    } finally {
      setCreating(false);
    }
  };

  const handleBalanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!balanceModal) return;
    const res = await fetch(`/api/admin/partners/${balanceModal.partner.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: balanceModal.action,
        amount: Number(adjustAmount),
        note: adjustNote,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.message || "فشل تحديث الرصيد");
      return;
    }
    setBalanceModal(null);
    setAdjustAmount("");
    setAdjustNote("");
    await loadData();
  };

  const toggleStatus = async (p: Partner) => {
    const nextStatus = p.status === "active" ? "suspended" : "active";
    await fetch(`/api/admin/partners/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadData();
  };

  const rotateKeys = async (p: Partner) => {
    if (!confirm(`هل أنت متأكد من تدوير مفاتيح API لحساب ${p.name}؟ سيتوقف المفتاح القديم فوراً.`)) {
      return;
    }
    const res = await fetch(`/api/admin/partners/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rotate_keys" }),
    });
    const data = await res.json();
    if (data.success) {
      setRevealedCreds({
        name: p.name,
        username: p.username,
        apiKey: data.apiKey,
        apiSecret: data.apiSecret,
      });
      await loadData();
    }
  };

  const deletePartner = async (p: Partner) => {
    if (!confirm(`حذف حساب ${p.name} نهائياً؟`)) return;
    await fetch(`/api/admin/partners/${p.id}`, { method: "DELETE" });
    await loadData();
  };

  const logout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    router.push("/login");
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d0417] text-purple-300 font-bold">
        جاري التحقق من الجلسة...
      </div>
    );
  }

  const totalBalances = partners.reduce((s, p) => s + Number(p.balance || 0), 0);
  const totalRenewals = partners.reduce((s, p) => s + Number(p.totalRenewals || 0), 0);
  const totalProfit = transactions
    .filter((t) => t.status === "completed" && typeof t.profit === "number")
    .reduce((s, t) => s + Number(t.profit || 0), 0);

  return (
    <div className="min-h-screen bg-[#0d0417] text-slate-100 pb-16">
      {/* Header */}
      <header className="border-b border-purple-500/20 bg-[#140724]/90 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl royal-gradient-btn flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white">بوابة مزود منظومة الوادي</h1>
              <p className="text-xs text-purple-300/75 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-emerald-400" />
                <span>سيرفر ألمانيا (fra1) • المدير: {adminUser}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="px-3.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/25 text-purple-200 text-xs font-bold flex items-center gap-1.5"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">تحديث</span>
            </button>
            <button
              onClick={logout}
              className="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/25 text-red-200 text-xs font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {errorBanner && (
          <div className="p-4 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-200 text-sm font-bold">
            {errorBanner}
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="royal-glass rounded-2xl p-5">
            <p className="text-xs font-bold text-purple-300/70">حسابات التطبيقات المسجلة</p>
            <p className="text-3xl font-black text-white mt-2">{partners.length}</p>
          </div>
          <div className="royal-glass rounded-2xl p-5">
            <p className="text-xs font-bold text-purple-300/70">إجمالي أرصدة التجار لديك</p>
            <p className="text-3xl font-black text-purple-300 mt-2">
              {totalBalances.toLocaleString()} <span className="text-xs">ريال</span>
            </p>
          </div>
          <div className="royal-glass rounded-2xl p-5">
            <p className="text-xs font-bold text-purple-300/70">إجمالي التجديدات المنفذة</p>
            <p className="text-3xl font-black text-emerald-400 mt-2">{totalRenewals}</p>
          </div>
          <div className="royal-glass rounded-2xl p-5">
            <p className="text-xs font-bold text-purple-300/70">إجمالي أرباح العمولات</p>
            <p className="text-3xl font-black text-fuchsia-300 mt-2">
              {totalProfit.toLocaleString()} <span className="text-xs">ريال</span>
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 bg-[#170829] p-1.5 rounded-2xl border border-purple-500/20">
            <button
              onClick={() => setActiveTab("partners")}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
                activeTab === "partners"
                  ? "royal-gradient-btn text-white"
                  : "text-purple-200/70 hover:text-white"
              }`}
            >
              <Users className="w-4 h-4" />
              حسابات التطبيقات ({partners.length})
            </button>
            <button
              onClick={() => setActiveTab("transactions")}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
                activeTab === "transactions"
                  ? "royal-gradient-btn text-white"
                  : "text-purple-200/70 hover:text-white"
              }`}
            >
              <History className="w-4 h-4" />
              سجل العمليات ({transactions.length})
            </button>
            <button
              onClick={() => setActiveTab("docs")}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
                activeTab === "docs"
                  ? "royal-gradient-btn text-white"
                  : "text-purple-200/70 hover:text-white"
              }`}
            >
              <BookOpen className="w-4 h-4" />
              توثيق API للشركات
            </button>
          </div>

          {activeTab === "partners" && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-5 py-3 rounded-xl royal-gradient-btn text-white text-xs font-black flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              إنشاء حساب تطبيق / تاجر جديد
            </button>
          )}
        </div>

        {/* Partners Tab */}
        {activeTab === "partners" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {partners.length === 0 && !loading ? (
              <div className="md:col-span-2 royal-glass rounded-3xl p-12 text-center text-purple-200/60 font-bold">
                لا توجد حسابات مضافة بعد. اضغط &ldquo;إنشاء حساب تطبيق / تاجر جديد&rdquo; للبدء.
              </div>
            ) : (
              partners.map((p) => (
                <div key={p.id} className="royal-glass rounded-3xl p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-black text-white">{p.name}</h3>
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                            p.status === "active"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : "bg-red-500/20 text-red-300 border border-red-500/30"
                          }`}
                        >
                          {p.status === "active" ? "نشط" : "موقوف"}
                        </span>
                      </div>
                      <p className="text-xs text-purple-300/75 mt-1">
                        اسم المستخدم: <span className="font-mono text-purple-200">{p.username}</span> • العمولة:{" "}
                        <span className="text-fuchsia-300 font-bold">{p.commissionPercent}%</span>
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="text-[10px] text-purple-300/60 font-bold">الرصيد الحالي</p>
                      <p className="text-2xl font-black text-purple-200">
                        {p.balance.toLocaleString()} <span className="text-xs">ر.ي</span>
                      </p>
                    </div>
                  </div>

                  <div className="bg-black/35 rounded-2xl p-3.5 border border-purple-500/20 flex items-center justify-between gap-2">
                    <div className="truncate">
                      <p className="text-[10px] text-purple-300/60 font-bold">X-API-Key</p>
                      <p className="font-mono text-xs text-purple-200 truncate">{p.apiKey}</p>
                    </div>
                    <button
                      onClick={() => copyText(p.id, p.apiKey)}
                      className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 text-purple-200 text-xs flex items-center gap-1 shrink-0"
                    >
                      {copiedKey === p.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      نسخ
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-purple-950/40 rounded-xl p-3 border border-purple-500/15">
                      <span className="text-purple-300/60 block">عدد التجديدات</span>
                      <span className="text-white font-black text-base">{p.totalRenewals}</span>
                    </div>
                    <div className="bg-purple-950/40 rounded-xl p-3 border border-purple-500/15">
                      <span className="text-purple-300/60 block">إجمالي المسحوب</span>
                      <span className="text-white font-black text-base">{p.totalSpent.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => setBalanceModal({ partner: p, action: "topup" })}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-200 text-xs font-black flex items-center justify-center gap-1.5"
                    >
                      <ArrowUpCircle className="w-4 h-4" />
                      شحن رصيد
                    </button>
                    <button
                      onClick={() => setBalanceModal({ partner: p, action: "deduct" })}
                      className="flex-1 py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 text-xs font-black flex items-center justify-center gap-1.5"
                    >
                      <ArrowDownCircle className="w-4 h-4" />
                      سحب
                    </button>
                    <button
                      onClick={() => rotateKeys(p)}
                      className="py-2 px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 text-purple-200 text-xs font-bold flex items-center gap-1"
                      title="تدوير مفاتيح API"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => toggleStatus(p)}
                      className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1"
                      title={p.status === "active" ? "إيقاف الحساب" : "تفعيل الحساب"}
                    >
                      {p.status === "active" ? <Ban className="w-4 h-4 text-red-400" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    </button>
                    <button
                      onClick={() => deletePartner(p)}
                      className="py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/25 text-red-300 text-xs font-bold"
                      title="حذف الحساب"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Transactions Tab */}
        {activeTab === "transactions" && (
          <div className="royal-glass rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-purple-950/80 text-purple-200 border-b border-purple-500/20">
                  <tr>
                    <th className="p-4">التاجر / التطبيق</th>
                    <th className="p-4">النوع</th>
                    <th className="p-4">رقم الكرت / الباقة</th>
                    <th className="p-4">المبلغ</th>
                    <th className="p-4">الربح</th>
                    <th className="p-4">الرصيد بعد</th>
                    <th className="p-4">الحالة</th>
                    <th className="p-4">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-500/15">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-purple-900/20">
                      <td className="p-4 font-bold text-white">{t.partnerName}</td>
                      <td className="p-4">
                        {t.type === "renewal" ? "تجديد كرت" : t.type === "topup" ? "شحن رصيد" : "سحب رصيد"}
                      </td>
                      <td className="p-4 text-purple-200">
                        {t.cardNumber ? `${t.cardNumber} • ${t.categoryName || ""}` : "—"}
                      </td>
                      <td className="p-4 font-black text-white">
                        {(t.partnerPrice ?? t.amount ?? 0).toLocaleString()}
                      </td>
                      <td className="p-4 font-bold text-emerald-400">
                        {typeof t.profit === "number" ? `+${t.profit}` : "—"}
                      </td>
                      <td className="p-4 text-purple-200">
                        {typeof t.balanceAfter === "number" ? t.balanceAfter.toLocaleString() : "—"}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            t.status === "completed"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : t.status === "failed_refunded"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-purple-500/20 text-purple-300"
                          }`}
                        >
                          {t.status === "completed"
                            ? "مكتمل"
                            : t.status === "failed_refunded"
                            ? "فشل واسترجاع"
                            : t.status}
                        </span>
                      </td>
                      <td className="p-4 text-purple-300/60 font-mono" dir="ltr">
                        {t.createdAt ? new Date(t.createdAt).toLocaleString("en-GB") : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Enterprise API Docs Tab */}
        {activeTab === "docs" && (
          <div className="royal-glass rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3 border-b border-purple-500/20 pb-4">
              <Lock className="w-6 h-6 text-purple-400" />
              <div>
                <h2 className="text-xl font-black text-white">توثيق الربط البرمجي للشركات (HMAC-SHA256)</h2>
                <p className="text-xs text-purple-200/70">
                  توثيق أمني متكامل: مفتاح API + توقيع رقمي HMAC-SHA256 + منع إعادة الإرسال + Idempotency
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-black/35 p-4 rounded-2xl border border-purple-500/20 space-y-2">
                <h3 className="font-black text-purple-300 text-sm">الهيدرات المطلوبة في كل طلب</h3>
                <ul className="space-y-1.5 font-mono text-purple-100/90" dir="ltr">
                  <li>X-API-Key: alw_live_...</li>
                  <li>X-Timestamp: Unix seconds (within ±300s)</li>
                  <li>X-Signature: HMAC_SHA256(apiSecret, payload)</li>
                  <li>X-Idempotency-Key: unique-request-id (للتجديد)</li>
                </ul>
              </div>
              <div className="bg-black/35 p-4 rounded-2xl border border-purple-500/20 space-y-2">
                <h3 className="font-black text-purple-300 text-sm">معادلة التوقيع الرقمي (Payload)</h3>
                <p className="font-mono text-emerald-300 bg-black/50 p-3 rounded-xl" dir="ltr">
                  {`\${timestamp}.\${METHOD}.\${pathname}.\${rawBody}`}
                </p>
                <p className="text-purple-200/70">
                  مثال لطلب GET: ضع <code>rawBody</code> فارغاً <code>&quot;&quot;</code>.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <h3 className="font-black text-white text-sm">نقاط النهاية المتاحة (Endpoints)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono" dir="ltr">
                <div className="bg-purple-950/50 p-3.5 rounded-xl border border-purple-500/20">
                  <span className="text-emerald-400 font-bold">POST</span> /api/v1/lookup
                  <p className="text-purple-200/60 mt-1">{`{ "cardNumber": "10387" }`}</p>
                </div>
                <div className="bg-purple-950/50 p-3.5 rounded-xl border border-purple-500/20">
                  <span className="text-emerald-400 font-bold">POST</span> /api/v1/renew
                  <p className="text-purple-200/60 mt-1">{`{ "cardNumber": "10387", "categoryId": 1, "requestId": "..." }`}</p>
                </div>
                <div className="bg-purple-950/50 p-3.5 rounded-xl border border-purple-500/20">
                  <span className="text-sky-400 font-bold">GET</span> /api/v1/packages
                </div>
                <div className="bg-purple-950/50 p-3.5 rounded-xl border border-purple-500/20">
                  <span className="text-sky-400 font-bold">GET</span> /api/v1/balance
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-black text-white text-sm">مثال التوقيع في Node.js / Dart</h3>
              <pre className="bg-black/60 p-4 rounded-2xl border border-purple-500/20 text-xs font-mono text-purple-100 overflow-x-auto" dir="ltr">{`const crypto = require('crypto');
const timestamp = Math.floor(Date.now() / 1000).toString();
const body = JSON.stringify({ cardNumber: '10387' });
const payload = \`\${timestamp}.POST./api/v1/lookup.\${body}\`;
const signature = crypto.createHmac('sha256', API_SECRET).update(payload).digest('hex');

fetch('https://YOUR-DOMAIN.vercel.app/api/v1/lookup', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': API_KEY,
    'X-Timestamp': timestamp,
    'X-Signature': signature,
  },
  body
});`}</pre>
            </div>
          </div>
        )}
      </main>

      {/* Create Partner Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md royal-glass rounded-3xl p-6 space-y-5">
            <h3 className="text-lg font-black text-white">إنشاء حساب تطبيق / شريك جديد</h3>
            <form onSubmit={handleCreatePartner} className="space-y-3.5 text-xs">
              <div>
                <label className="text-purple-200 font-bold block mb-1">اسم التطبيق / العميل</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: تطبيق وفاق"
                  className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-purple-200 font-bold block mb-1">اسم المستخدم</label>
                  <input
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="wifaq_app"
                    className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-purple-200 font-bold block mb-1">كلمة المرور</label>
                  <input
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="6+ أحرف"
                    className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-purple-200 font-bold block mb-1">الرصيد الافتتاحي</label>
                  <input
                    type="number"
                    min="0"
                    value={newBalance}
                    onChange={(e) => setNewBalance(e.target.value)}
                    className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-purple-200 font-bold block mb-1">نسبة ربحك (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={newCommission}
                    onChange={(e) => setNewCommission(e.target.value)}
                    className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-purple-200 font-bold block mb-1">
                  آيبيات مسموحة (اختياري - مفصولة بفاصلة)
                </label>
                <input
                  value={newAllowedIps}
                  onChange={(e) => setNewAllowedIps(e.target.value)}
                  placeholder="اتركه فارغاً للسماح لتطبيقات الجوال"
                  className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white font-mono"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 h-11 rounded-xl royal-gradient-btn text-white font-black"
                >
                  {creating ? "جاري الإنشاء..." : "إنشاء وتوليد المفاتيح"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 h-11 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reveal Credentials Modal */}
      {revealedCreds && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg royal-glass rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-black text-emerald-300">
              تم توليد بيانات التوثيق لحساب: {revealedCreds.name}
            </h3>
            <p className="text-xs text-amber-300 font-bold">
              احفظ الـ API Secret الآن؛ لن يظهر مرة أخرى لأسباب أمنية!
            </p>
            <div className="space-y-2.5 text-xs font-mono" dir="ltr">
              <div className="bg-black/50 p-3 rounded-xl border border-purple-500/30">
                <span className="text-purple-400 block">Username:</span>
                <span className="text-white">{revealedCreds.username}</span>
              </div>
              {revealedCreds.password && (
                <div className="bg-black/50 p-3 rounded-xl border border-purple-500/30">
                  <span className="text-purple-400 block">Password:</span>
                  <span className="text-white">{revealedCreds.password}</span>
                </div>
              )}
              <div className="bg-black/50 p-3 rounded-xl border border-purple-500/30">
                <span className="text-purple-400 block">X-API-Key:</span>
                <span className="text-emerald-300 break-all">{revealedCreds.apiKey}</span>
              </div>
              <div className="bg-black/50 p-3 rounded-xl border border-purple-500/30">
                <span className="text-purple-400 block">API Secret (for HMAC-SHA256):</span>
                <span className="text-fuchsia-300 break-all">{revealedCreds.apiSecret}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  copyText(
                    "creds",
                    `Name: ${revealedCreds.name}\nUsername: ${revealedCreds.username}\nAPI Key: ${revealedCreds.apiKey}\nAPI Secret: ${revealedCreds.apiSecret}`
                  )
                }
                className="flex-1 h-11 rounded-xl royal-gradient-btn text-white font-black"
              >
                {copiedKey === "creds" ? "تم النسخ ✓" : "نسخ كل البيانات"}
              </button>
              <button
                onClick={() => setRevealedCreds(null)}
                className="px-5 h-11 rounded-xl bg-slate-800 text-white font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Topup / Deduct Modal */}
      {balanceModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm royal-glass rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <Wallet className="w-5 h-5 text-purple-400" />
              {balanceModal.action === "topup" ? "شحن رصيد:" : "سحب رصيد:"}{" "}
              {balanceModal.partner.name}
            </h3>
            <form onSubmit={handleBalanceSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-purple-200 font-bold block mb-1">المبلغ (ريال)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white text-base font-black"
                />
              </div>
              <div>
                <label className="text-purple-200 font-bold block mb-1">ملاحظة</label>
                <input
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="حوالة / تسوية"
                  className="w-full h-11 rounded-xl bg-black/40 border border-purple-500/30 px-3.5 text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 h-11 rounded-xl royal-gradient-btn text-white font-black"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => setBalanceModal(null)}
                  className="px-4 h-11 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
