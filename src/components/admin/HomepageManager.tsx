"use client";

import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, GripVertical, Loader2, Plus, Save, Star, X } from "lucide-react";
import { HomepageService } from "@/lib/api-client";
import { HOMEPAGE_FEATURED_LIMIT } from "@/lib/homepage-curation";
import { resolveSaveState } from "@/lib/projects/save-state";
import type { HomepageProject, HomepageState } from "@/types/homepage";
import { toast } from "sonner";
import AdminLoadingSpinner from "@/components/admin/AdminLoadingSpinner";
import Image from "next/image";

export function reorderIds<T>(list: T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function savedIds(projects: HomepageProject[]): string[] {
  return projects.map((p) => p._id);
}

function Thumb({ project }: { project: HomepageProject }) {
  return (
    <div className="w-12 h-9 bg-primary/15 overflow-hidden rounded relative ring-1 ring-primary/10 shrink-0">
      {project.image ? (
        <Image src={project.image} alt="" fill className="object-cover" sizes="48px" />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
          <div className="w-4 h-4 bg-primary/25 rounded-sm" />
        </div>
      )}
    </div>
  );
}

interface EditorProps {
  initialFeatured: HomepageProject[];
  initialAvailable: HomepageProject[];
  limit: number;
}

function HomepageEditor({ initialFeatured, initialAvailable, limit }: EditorProps) {
  const queryClient = useQueryClient();
  const [featured, setFeatured] = useState<HomepageProject[]>(initialFeatured);
  const [available, setAvailable] = useState<HomepageProject[]>(initialAvailable);
  const [lastSavedIds, setLastSavedIds] = useState<string[]>(savedIds(initialFeatured));
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const dragIndexRef = useRef<number | null>(null);

  const currentIds = savedIds(featured);
  const isDirty = JSON.stringify(currentIds) !== JSON.stringify(lastSavedIds);
  const isFull = featured.length >= limit;
  const overLimit = featured.length > limit;

  const saveMutation = useMutation({
    mutationFn: (ids: string[]) => HomepageService.save(ids),
    onSuccess: () => {
      setLastSavedIds(currentIds);
      setLastSavedAt(new Date().toLocaleTimeString());
      queryClient.invalidateQueries({ queryKey: ["homepage"] });
      toast.success("Homepage saved successfully");
    },
    onError: (err: Error) => {
      setSaveError(err.message || "Failed to save homepage");
      toast.error(err.message || "Failed to save homepage");
    },
  });

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "You have unsaved homepage changes. Are you sure you want to leave?";
      return "You have unsaved homepage changes. Are you sure you want to leave?";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const addProject = (project: HomepageProject) => {
    if (isFull) return;
    setFeatured((prev) => [...prev, project]);
    setAvailable((prev) => prev.filter((p) => p._id !== project._id));
  };

  const removeProject = (index: number) => {
    const removed = featured[index];
    if (!removed) return;
    setFeatured((prev) => prev.filter((_, i) => i !== index));
    setAvailable((prev) => [...prev, removed]);
  };

  const handleDrop = (to: number) => {
    const from = dragIndexRef.current;
    dragIndexRef.current = null;
    if (from === null || from === to) return;
    setFeatured((prev) => reorderIds(prev, from, to));
  };

  const saveState = resolveSaveState({
    isSaving: saveMutation.isPending,
    hasSaveError: !!saveError,
    isDirty,
    lastSaved: lastSavedAt,
  });

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-primary/15 -mx-6 px-6 -mt-6 mb-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <span
              className={`font-pixel text-[9px] sm:text-[10px] uppercase tracking-widest px-2 py-1 ${
                isFull ? "text-emerald-300 bg-emerald-400/10 border border-emerald-400/30" : "text-foreground/70 bg-primary/15 border border-primary/25"
              }`}
            >
              {featured.length} / {limit} slots
            </span>
            <span className="text-[11px] flex items-center gap-1.5 text-foreground/45">
              <Star size={11} className={isDirty ? "text-[var(--color-warning)]" : "text-foreground/30"} />
              Drag to reorder · public home shows these in order
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] flex items-center gap-1.5">
              {saveMutation.isPending ? (
                <Loader2 className="animate-spin" size={11} />
              ) : isDirty ? (
                <ChevronDown size={11} className="text-[var(--color-warning)]" />
              ) : null}
              <span className={saveMutation.isPending ? "text-accent" : isDirty ? "text-[var(--color-warning)]" : "text-foreground/35"}>
                {saveState.label}
              </span>
            </span>
            <button
              type="button"
              onClick={() => saveMutation.mutate(currentIds)}
              disabled={!isDirty || saveMutation.isPending}
              className="flex items-center gap-2 px-4 sm:px-6 py-2 bg-accent text-on-accent text-[10px] sm:text-[11px] font-bold uppercase tracking-widest hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Save size={13} />
              <span>Save Homepage</span>
            </button>
          </div>
        </div>
      </div>

      {overLimit && (
        <div className="p-3 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/20 text-[var(--color-warning)]/90 text-[11px] font-medium">
          This homepage currently has {featured.length} projects (maximum is {limit}). Remove some before saving.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-foreground/70 mb-3">
            On your homepage
          </h2>

          {featured.length === 0 ? (
            <div className="border border-dashed border-primary/20 p-8 text-center text-sm text-foreground/40">
              No projects on the homepage yet. Add published projects from the right-hand list.
            </div>
          ) : (
            <ul className="space-y-2">
              {featured.map((project, index) => (
                <li
                  key={project._id}
                  draggable
                  onDragStart={(e) => {
                    dragIndexRef.current = index;
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(index);
                  }}
                  className="flex items-center gap-3 border border-primary/10 bg-primary/5 p-2.5 cursor-grab active:cursor-grabbing"
                >
                  <GripVertical size={16} className="text-foreground/30 shrink-0" />
                  <span className="w-5 text-center text-[10px] font-bold text-foreground/40 tabular-nums shrink-0">
                    {index + 1}
                  </span>
                  <Thumb project={project} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{project.title}</p>
                    <p className="text-xs text-foreground/40 truncate">
                      {project.slug}
                      {project.category && (
                        <span className="ml-1.5 inline-flex items-center text-[10px] px-1.5 py-px bg-accent/[0.08] text-accent/70 font-medium rounded-sm uppercase tracking-wide">
                          {project.category}
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeProject(index)}
                    disabled={saveMutation.isPending}
                    className="p-1.5 text-foreground/40 hover:text-red-400 hover:bg-red-400/10 transition-colors rounded disabled:opacity-40"
                    title="Remove from homepage"
                    aria-label={`Remove ${project.title} from homepage`}
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-foreground/70 mb-3">
            Available projects
          </h2>

          {available.length === 0 ? (
            <div className="border border-dashed border-primary/20 p-8 text-center text-sm text-foreground/40">
              {isFull
                ? `The homepage is full (${limit} projects). Remove one before adding another.`
                : "No published projects left to add."}
            </div>
          ) : (
            <ul className="space-y-2">
              {available.map((project) => (
                <li key={project._id} className="flex items-center gap-3 border border-primary/10 bg-primary/5 p-2.5">
                  <Thumb project={project} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{project.title}</p>
                    <p className="text-xs text-foreground/40 truncate">
                      {project.slug}
                      {project.category && (
                        <span className="ml-1.5 inline-flex items-center text-[10px] px-1.5 py-px bg-accent/[0.08] text-accent/70 font-medium rounded-sm uppercase tracking-wide">
                          {project.category}
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addProject(project)}
                    disabled={isFull || saveMutation.isPending}
                    className="p-1.5 text-foreground/40 hover:text-emerald-400 hover:bg-emerald-400/10 transition-colors rounded disabled:opacity-40"
                    title={isFull ? "The homepage is full" : "Add to homepage"}
                    aria-label={`Add ${project.title} to homepage`}
                  >
                    <Plus size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function HomepageManager() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["homepage"],
    queryFn: async () => {
      const { data, error } = await HomepageService.get();
      if (error) throw new Error(error);
      return data as HomepageState;
    },
  });

  if (isLoading || !data) {
    return <AdminLoadingSpinner />;
  }

  if (isError) {
    return (
      <div className="border border-red-500/30 bg-red-500/10 p-8 text-center space-y-3">
        <p className="text-lg font-bold text-red-400 uppercase tracking-wider">Homepage Unavailable</p>
        <p className="text-sm text-foreground/60">
          {(error as Error)?.message || "The homepage could not be loaded."}
        </p>
      </div>
    );
  }

  const serverKey = JSON.stringify(savedIds(data.featured || []));

  return (
    <HomepageEditor
      key={serverKey}
      initialFeatured={data.featured || []}
      initialAvailable={data.available || []}
      limit={data.limit ?? HOMEPAGE_FEATURED_LIMIT}
    />
  );
}