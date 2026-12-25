import Link from "next/link";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { ApiDocsView } from "@/components/ApiDocsView";

export default function PublicDocsPage() {
  return (
    <div className="min-h-screen bg-[#0d0417] text-slate-100 pb-16">
      <header className="border-b border-purple-500/20 bg-[#140724]/90 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-18 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl royal-gradient-btn flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-black text-white">توثيق API مزود منظومة الوادي</h1>
              <p className="text-[11px] text-purple-300/75">Enterprise Integration Docs</p>
            </div>
          </div>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/25 text-purple-200 text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowRight className="w-4 h-4" />
            لوحة الإدارة
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
        <ApiDocsView />
      </main>
    </div>
  );
}
