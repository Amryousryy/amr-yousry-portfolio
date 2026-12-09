"use client";
import { useEffect, useRef, useState } from "react";
import { X, Loader2, FileUp } from "lucide-react";
import type { BehanceImportPreview } from "@/lib/projects/behance-import";
import { buildQuickProjectShell } from "@/lib/projects/quick-create";
import { generateSlugFromTitle } from "@/lib/validation/project";
import { ProjectService } from "@/lib/api-client";

export default function BehanceImportDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<BehanceImportPreview | null>(null);
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const busy = pending || saving;
  function close() {
    dialog.current?.close();
    onClose();
  }

  async function analyze(html?: string) {
    setError("");
    setPending(true);
    setPreview(null);
    setConfirmed(false);
    try {
      const response = await fetch("/api/projects/import-behance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, ...(html ? { html } : {}) }),
      });
      const result = await response.json();
      if (!response.ok || !result.data)
        throw new Error(result.error || "The project could not be analyzed.");
      const data = result.data as BehanceImportPreview;
      setPreview(data);
      setTitle(data.title);
      setDescription(data.description);
      setSlug(
        `${generateSlugFromTitle(data.title) || "behance-project"}-${data.sourceUrl.split("/")[4]}`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The import could not be completed.",
      );
    } finally {
      setPending(false);
    }
  }
  async function save() {
    if (!preview) return;
    setSaving(true);
    setError("");
    try {
      const shell = buildQuickProjectShell({
        title: title.trim(),
        slug: slug.trim(),
        category: category.trim(),
        status: "draft",
      });
      const project = await ProjectService.create({
        ...shell,
        year: "",
        shortDescription: description.trim(),
        image: preview.cover,
        sections: preview.sections,
      });
      onCreated(project._id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The draft could not be saved. Try again.",
      );
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="admin-import-dialog"
      aria-labelledby="behance-import-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="admin-import-header">
        <div>
          <h2 id="behance-import-title">Import from Behance</h2>
          <p>
            Bring a published project into your portfolio as an editable draft.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={close}
          aria-label="Close import"
        >
          <X size={20} />
        </button>
      </div>
      <div className="admin-import-body">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void analyze();
          }}
          className="admin-import-url"
        >
          <div>
            <label htmlFor="behance-url">Project URL</label>
            <input
              id="behance-url"
              type="url"
              required
              value={url}
              disabled={busy}
              onChange={(e) => {
                setUrl(e.target.value);
                setPreview(null);
              }}
              placeholder="https://www.behance.net/gallery/..."
              autoFocus
            />
          </div>
          <button
            type="submit"
            className="admin-button"
            disabled={busy || !url}
          >
            {pending && <Loader2 size={16} className="animate-spin" />}Analyze
            project
          </button>
        </form>
        <details>
          <summary className="text-sm cursor-pointer">
            Import saved page
          </summary>
          <p className="admin-import-note mt-3">
            If Behance blocks automatic import, open your project on a desktop
            browser, wait for its media to load, then use Save page as →
            Webpage, HTML only. Upload that .html file here (up to 3 MB). You do
            not need the original design files.
          </p>
          <label
            htmlFor="behance-file"
            className="mt-3 flex gap-2 items-center"
          >
            <FileUp size={16} />
            Saved project page
          </label>
          <input
            id="behance-file"
            type="file"
            accept=".html,.htm,text/html"
            disabled={busy || !url}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > 3_000_000) {
                setError("Saved page exceeds the 3 MB limit.");
                return;
              }
              try {
                await analyze(await file.text());
              } catch {
                setError(
                  "This file could not be read. Try saving the page again.",
                );
              }
            }}
          />
        </details>
        {error && (
          <p role="alert" className="admin-import-warning">
            {error}
          </p>
        )}
        {preview && (
          <div className="admin-import-preview">
            <div className="admin-import-stats">
              <span>{preview.counts.modules} modules found</span>
              <span>{preview.counts.images} images</span>
              <span>{preview.counts.videos} videos</span>
              <span>{preview.counts.text} text blocks</span>
            </div>
            <div className="admin-import-thumbs">
              {preview.sections
                .flatMap((s) => s.media)
                .filter((m) => m.type === "image")
                .slice(0, 10)
                .map((m, i) => (
                  // Remote previews use the published image directly; no source HTML is executed.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={`${i}-${m.url}`}
                    src={m.url}
                    alt={`Imported image ${i + 1}`}
                    loading="lazy"
                  />
                ))}
            </div>
            <div>
              <label htmlFor="import-title">Project title</label>
              <input
                id="import-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={busy}
              />
            </div>
            <div>
              <label htmlFor="import-slug">URL slug</label>
              <input
                id="import-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                disabled={busy}
              />
            </div>
            <div>
              <label htmlFor="import-description">Short description</label>
              <textarea
                id="import-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={busy}
                placeholder="Add a concise description before publishing."
              />
            </div>
            <div>
              <label htmlFor="import-category">Category</label>
              <input
                id="import-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={busy}
                placeholder="Optional for drafts"
              />
            </div>
            <div className="admin-import-warning">
              <ul className="space-y-2">
                {preview.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
            {preview.counts.unsupported > 0 && (
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  disabled={busy}
                />
                <span>
                  I have reviewed the missing items and want to continue with
                  this draft.
                </span>
              </label>
            )}
            <p className="admin-import-note">
              The draft keeps the module order. You can edit text, media and
              order in the project editor. Nothing goes live until you publish.
            </p>
          </div>
        )}
      </div>
      <div className="admin-import-footer">
        <button
          type="button"
          className="admin-button"
          disabled={busy}
          onClick={close}
        >
          Cancel
        </button>
        <button
          type="button"
          className="admin-button admin-button-primary"
          disabled={
            busy ||
            !preview ||
            (preview.counts.unsupported > 0 && !confirmed) ||
            !title.trim() ||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
          }
          onClick={() => void save()}
        >
          {saving && <Loader2 size={16} className="animate-spin" />}
          {saving ? "Saving draft…" : "Import as draft"}
        </button>
      </div>
    </dialog>
  );
}
