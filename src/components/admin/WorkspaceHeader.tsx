"use client";
import Link from "next/link";
import { Plus, Import } from "lucide-react";

export default function WorkspaceHeader({
  lastUpdatedAt,
  onImport,
}: {
  lastUpdatedAt: string;
  onImport: () => void;
}) {
  return (
    <header className="admin-workspace-header">
      <div>
        <p className="admin-eyebrow">Your portfolio</p>
        <h1>Projects</h1>
        <p className="admin-muted">Create, curate and publish your work.</p>
        {lastUpdatedAt && (
          <p className="admin-updated">Last updated {lastUpdatedAt}</p>
        )}
      </div>
      <div className="admin-header-actions">
        <button
          type="button"
          className="admin-button"
          onClick={(event) => {
            event.currentTarget.focus();
            onImport();
          }}
        >
          <Import size={17} />
          Import from Behance
        </button>
        <Link
          href="/admin/projects/new"
          className="admin-button admin-button-primary"
        >
          <Plus size={18} />
          New project
        </Link>
      </div>
    </header>
  );
}
