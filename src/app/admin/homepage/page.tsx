import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import HomepageManager from "@/components/admin/HomepageManager";

export default function HomepageAdminPage() {
  return (
    <div className="space-y-6">
      <header className="mb-12">
        <Link href="/admin" className="flex items-center space-x-2 text-accent group mb-4">
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
          <span className="pixel-text text-[10px] uppercase">Back to Dashboard</span>
        </Link>
        <h1 className="text-4xl font-display font-bold uppercase tracking-tighter">Homepage Curation</h1>
        <p className="text-sm text-foreground/50 mt-2 max-w-xl">
          Choose which published projects appear on the public homepage and drag them into the order you want. These replace any manual order numbers.
        </p>
      </header>

      <HomepageManager />
    </div>
  );
}