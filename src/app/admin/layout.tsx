import React from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminProviders from "@/components/admin/AdminProviders";
import "@/styles/admin.css";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return (
    <AdminProviders>
      <div className="admin-workspace">
        <AdminSidebar />
        <main id="main-content" className="admin-main">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </AdminProviders>
  );
}
