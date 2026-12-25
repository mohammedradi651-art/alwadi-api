"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Lock, ShieldAlert, Terminal, FlaskConical } from "lucide-react";

const APPROVED_PACKAGES = [
  { id: 1, label: "شهرين", officialPrice: 3000, apiPrice: 2850 },
  { id: 3, label: "4 أشهر", officialPrice: 6000, apiPrice: 5700 },
  { id: 7, label: "6 أشهر", officialPrice: 9000, apiPrice: 8550 },
  { id: 9, label: "سنة كاملة", officialPrice: 15000, apiPrice: 14250 },
];

const ERROR_CODES = [
  { http: "200", code: "ALW_SUCCESS", meaning: "تمت العملية بنجاح وتم الخصم/التجديد." },
  { http: "400", code: "INVALID_PACKAGE", meaning: "كود الباقة غير معتمد. الأكواد المسموحة فقط: 1، 3، 7، 9." },
  { http: "400", code: "MISSING_IDEMPOTENCY_KEY", meaning: "مفتاح منع التكرار X-Idempotency-Key مفقود." },
  { http: "401", code: "MISSING_AUTH_HEADERS", meaning: "نقص في ترويسات الأمان (X-API-Key / X-Timestamp / X-Signature)." },
  { http: "401", code: "TIMESTAMP_EXPIRED", meaning: "انتهت صلاحية التوقيت (تجاوز 300 ثانية)." },
  { http: "401", code: "INVALID_API_KEY", meaning: "مفتاح X-API-Key غير صحيح." },
  { http: "401", code: "INVALID_CREDENTIALS", meaning: "اسم المستخدم أو كلمة المرور غير صحيحة." },
  { http: "401", code: "INVALID_SIGNATURE", meaning: "فشل التحقق من التوقيع الرقمي HMAC-SHA256." },
  { http: "402", code: "INSUFFICIENT_BALANCE", meaning: "رصيد التاجر لدى المزود غير كافٍ لتنفيذ التجديد." },
  { http: "403", code: "ACCOUNT_SUSPENDED", meaning: "حساب الشريك موقوف من قبل الإدارة." },
  { http: "403", code: "IP_NOT_ALLOWED", meaning: "عنوان IP غير مدرج في القائمة المسموحة للحساب." },
  { http: "404", code: "CARD_NOT_FOUND", meaning: "رقم الكرت غير موجود في منظومة الوادي." },
  { http: "502", code: "UPSTREAM_RENEWAL_FAILED", meaning: "تعذر التجديد لدى المزود وتم استرجاع المبلغ تلقائياً." },
];

export function ApiDocsView() {
  const [origin, setOrigin] = useState("https://alwadi-api.vercel.app");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [demoCard, setDemoCard] = useState("10387");
  const [demoPkg, setDemoPkg] = useState("1");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const copy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const baseUrl = `${origin}/api/v1`;
  const demoBody = JSON.stringify(
    {
      cardNumber: demoCard.trim() || "10387",
      categoryId: Number(demoPkg),
      requestId: `TEST-${demoCard.trim() || "10387"}-${demoPkg}`,
    },
    null,
    2
  );

  return (
    <div className="space-y-8 text-right" dir="rtl">
      {/* Base URL */}
      <div className="royal-glass rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-black text-purple-300 uppercase tracking-widest">
              BASE URL • Frankfurt (fra1)
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-1">
              دليل الربط البرمجي الكامل — مزود منظومة الوادي
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-black">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            الخدمة متاحة
          </span>
        </div>

        <div className="bg-black/45 border border-purple-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <code className="font-mono text-sm text-purple-200 break-all" dir="ltr">
            {baseUrl}
          </code>
          <button
            type="button"
            onClick={() => copy("base", baseUrl)}
            className="px-4 py-2 rounded-xl royal-gradient-btn text-white text-xs font-black flex items-center gap-1.5"
          >
            {copiedId === "base" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            نسخ الرابط
          </button>
        </div>
      </div>

      {/* Authentication */}
      <div className="royal-glass rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3 border-b border-purple-500/20 pb-4">
          <Lock className="w-6 h-6 text-purple-400" />
          <div>
            <h3 className="text-lg font-black text-white">1. المصادقة والأمان (Security Headers)</h3>
            <p className="text-xs text-purple-200/70">
              يتم توثيق كل طلب بـ HMAC-SHA256 مع توقيت صالح لمدة 300 ثانية ومفتاح API واسم المستخدم وكلمة المرور.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-black/40 p-4 rounded-2xl border border-purple-500/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-black text-purple-300">الترويسات المطلوبة (Headers)</span>
              <button
                type="button"
                onClick={() =>
                  copy(
                    "headers",
                    `Content-Type: application/json\nX-API-Key: YOUR_API_KEY\nX-Partner-Username: YOUR_USERNAME\nX-Partner-Password: YOUR_PASSWORD\nX-Timestamp: UNIX_SECONDS\nX-Signature: HMAC_SHA256_HEX\nX-Idempotency-Key: UNIQUE_REQ_ID`
                  )
                }
                className="text-purple-300 hover:text-white flex items-center gap-1"
              >
                {copiedId === "headers" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                نسخ
              </button>
            </div>
            <pre className="font-mono text-purple-100 leading-6 overflow-x-auto" dir="ltr">{`Content-Type: application/json
X-API-Key: alw_live_...
X-Partner-Username: your_username
X-Partner-Password: your_password
X-Timestamp: 1798210000
X-Signature: hmac_sha256_hex
X-Idempotency-Key: req_unique_123 (للتجديد)`}</pre>
          </div>

          <div className="bg-black/40 p-4 rounded-2xl border border-purple-500/20 space-y-2">
            <span className="font-black text-purple-300 block">معادلة حساب X-Signature</span>
            <pre className="font-mono text-emerald-300 bg-black/60 p-3 rounded-xl overflow-x-auto" dir="ltr">
              {`\${timestamp}.\${METHOD}.\${pathname}.\${rawBody}`}
            </pre>
            <p className="text-purple-200/75 leading-relaxed">
              • يتم التوقيع باستخدام <code className="text-fuchsia-300">API Secret</code> عبر خوارزمية{" "}
              <code className="text-fuchsia-300">HMAC-SHA256</code> بصيغة Hex.
              <br />• في طلبات <code className="text-sky-300">GET</code> يكون <code className="text-sky-300">rawBody</code> فارغاً{" "}
              <code>&quot;&quot;</code>.
            </p>
          </div>
        </div>
      </div>

      {/* Lookup */}
      <div className="royal-glass rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-black text-white">2. الاستعلام عن الكرت</h3>
            <p className="text-xs text-purple-200/70">جلب اسم المشترك، تاريخ الانتهاء، الأيام المتبقية، ورقم المشترك.</p>
          </div>
          <code className="px-3 py-1.5 rounded-xl bg-black/50 border border-purple-500/30 font-mono text-xs text-emerald-300" dir="ltr">
            POST /api/v1/lookup
          </code>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-black/45 p-4 rounded-2xl border border-purple-500/20">
            <span className="text-purple-300 font-bold block mb-2">Request Body</span>
            <pre className="font-mono text-purple-100" dir="ltr">{`{
  "cardNumber": "10387"
}`}</pre>
          </div>
          <div className="bg-black/45 p-4 rounded-2xl border border-emerald-500/25">
            <span className="text-emerald-300 font-bold block mb-2">Response (200 OK)</span>
            <pre className="font-mono text-emerald-100 overflow-x-auto" dir="ltr">{`{
  "success": true,
  "found": true,
  "upstreamLatencyMs": 42,
  "data": {
    "subscriberId": 70118,
    "name": "راضي ربيع باشادي",
    "cardNumber": "10387",
    "expiryDate": "2027-04-28",
    "daysLeft": 124
  }
}`}</pre>
          </div>
        </div>
      </div>

      {/* Approved Packages & Renew */}
      <div className="royal-glass rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-black text-white">3. التجديد الفعلي وقائمة الباقات المعتمدة</h3>
            <p className="text-xs text-purple-200/70">
              الأسعار ثابتة بخصم 5% عن الرسمي، وممنوع تسديد أي كود باقة غير الأكواد المعتمدة أدناه.
            </p>
          </div>
          <code className="px-3 py-1.5 rounded-xl bg-black/50 border border-purple-500/30 font-mono text-xs text-emerald-300" dir="ltr">
            POST /api/v1/renew
          </code>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-purple-500/25 bg-black/35">
          <table className="w-full text-right text-xs">
            <thead className="bg-purple-950/80 text-purple-200">
              <tr>
                <th className="p-3.5">كود الباقة (`categoryId`)</th>
                <th className="p-3.5">المدة</th>
                <th className="p-3.5">السعر الرسمي</th>
                <th className="p-3.5">سعر المزود النهائي (خصم 5%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-500/15">
              {APPROVED_PACKAGES.map((pkg) => (
                <tr key={pkg.id} className="hover:bg-purple-900/20">
                  <td className="p-3.5">
                    <code className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-200 font-mono font-black">
                      {pkg.id}
                    </code>
                  </td>
                  <td className="p-3.5 font-bold text-white">{pkg.label}</td>
                  <td className="p-3.5 text-slate-400 line-through">{pkg.officialPrice.toLocaleString()} ر.ي</td>
                  <td className="p-3.5 font-black text-emerald-400 text-sm">{pkg.apiPrice.toLocaleString()} ر.ي</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs font-bold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            تنبيه صارم: أي طلب تجديد برقم باقة غير <code className="mx-1">1, 3, 7, 9</code> يُرفض تلقائياً برمز خطأ{" "}
            <code>400 INVALID_PACKAGE</code> ولا يتم خصم أي مبلغ.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-black/45 p-4 rounded-2xl border border-purple-500/20">
            <span className="text-purple-300 font-bold block mb-2">Request Body (POST /api/v1/renew)</span>
            <pre className="font-mono text-purple-100" dir="ltr">{`{
  "cardNumber": "10387",
  "categoryId": 1,
  "requestId": "ORD-2026-998811"
}`}</pre>
          </div>
          <div className="bg-black/45 p-4 rounded-2xl border border-emerald-500/25">
            <span className="text-emerald-300 font-bold block mb-2">Response (200 ALW_SUCCESS)</span>
            <pre className="font-mono text-emerald-100 overflow-x-auto" dir="ltr">{`{
  "success": true,
  "code": "ALW_SUCCESS",
  "transactionId": "..._ORD-2026-998811",
  "chargedAmount": 2850,
  "balanceAfter": 97150,
  "data": {
    "alwaadiRecordId": 54120,
    "cardNumber": "10387",
    "packageId": 1,
    "packageName": "شهرين",
    "newExpiryDate": "2027-06-28"
  }
}`}</pre>
          </div>
        </div>
      </div>

      {/* Test Mode */}
      <div className="royal-glass rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-fuchsia-400" />
            <div>
              <h3 className="text-lg font-black text-white">4. وضع التجربة الآمن (Test Mode)</h3>
              <p className="text-xs text-purple-200/70">
                يفحص التوقيع والرصيد وصحة الكرت والباقة بدون خصم رصيد فعلي أو تنفيذ تجديد على المنظومة.
              </p>
            </div>
          </div>
          <code className="px-3 py-1.5 rounded-xl bg-black/50 border border-purple-500/30 font-mono text-xs text-fuchsia-300" dir="ltr">
            POST /api/v1/test-renew
          </code>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-black/40 p-4 rounded-2xl border border-purple-500/20 space-y-3">
            <div>
              <label className="text-purple-200 font-bold block mb-1">رقم الكرت</label>
              <input
                value={demoCard}
                onChange={(e) => setDemoCard(e.target.value)}
                className="w-full h-10 rounded-xl bg-black/50 border border-purple-500/30 px-3 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-purple-200 font-bold block mb-1">الباقة المعتمدة</label>
              <select
                value={demoPkg}
                onChange={(e) => setDemoPkg(e.target.value)}
                className="w-full h-10 rounded-xl bg-black/50 border border-purple-500/30 px-3 text-white"
              >
                {APPROVED_PACKAGES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} · {p.label} ({p.apiPrice} ر.ي)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="bg-black/45 p-4 rounded-2xl border border-purple-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-purple-300 font-bold">طلب التجربة المجهّز</span>
              <button
                type="button"
                onClick={() => copy("demo", demoBody)}
                className="text-purple-300 hover:text-white flex items-center gap-1"
              >
                {copiedId === "demo" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                نسخ
              </button>
            </div>
            <pre className="font-mono text-purple-100" dir="ltr">{demoBody}</pre>
          </div>
        </div>
      </div>

      {/* Error Codes */}
      <div className="royal-glass rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-purple-400" />
          <h3 className="text-lg font-black text-white">5. جدول رموز الاستجابة والأخطاء</h3>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-purple-500/25 bg-black/35">
          <table className="w-full text-right text-xs">
            <thead className="bg-purple-950/80 text-purple-200">
              <tr>
                <th className="p-3.5">HTTP</th>
                <th className="p-3.5">رمز الخطأ (`code`)</th>
                <th className="p-3.5">المعنى</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-500/15">
              {ERROR_CODES.map((err) => (
                <tr key={err.code} className="hover:bg-purple-900/20">
                  <td className="p-3.5 font-mono font-bold text-purple-300">{err.http}</td>
                  <td className="p-3.5 font-mono text-fuchsia-300">{err.code}</td>
                  <td className="p-3.5 text-slate-200">{err.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
