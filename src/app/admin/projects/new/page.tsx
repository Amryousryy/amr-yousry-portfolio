"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ProjectService } from "@/lib/api-client";
import { toast } from "sonner";
import { NewProject, Project } from "@/types";
import ProjectEditor from "@/components/admin/ProjectEditor";
import { useSaveWithTimeout } from "@/hooks/useSaveWithTimeout";

interface SaveEventHandlers {
  markSaved: () => void;
  markFailed: (message: string) => void;
}

export default function NewProjectPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const saveEventsRef = useRef<SaveEventHandlers | null>(null);
  const { saveTimeoutConfig, syncResetMutation } = useSaveWithTimeout();

  const mutation = useMutation({
    mutationFn: (data: NewProject) => ProjectService.create(data),
    ...saveTimeoutConfig,
    onSuccess: (data: Project) => {
      saveTimeoutConfig.onSuccess();
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      saveEventsRef.current?.markSaved();
      toast.success("Project saved successfully!");
      // Enter the normal editor for the freshly-created project so the draft
      // workflow (preview, publish, quick add of content) continues in place.
      router.replace(`/admin/projects/edit/${data._id}`);
    },
    onError: (error: Error) => {
      saveTimeoutConfig.onError();
      saveEventsRef.current?.markFailed(
        error.message || "Failed to save project",
      );
      toast.error(error.message || "Failed to save project");
    },
  });

  useEffect(() => {
    syncResetMutation(() => mutation.reset());
  }, [mutation, syncResetMutation]);

  return (
    <div className="space-y-12">
      <header className="flex justify-between items-center mb-12">
        <div>
          <Link
            href="/admin"
            className="flex items-center space-x-2 text-accent group mb-4"
          >
            <ArrowLeft
              size={16}
              className="group-hover:-translate-x-1 transition-transform"
            />
            <span className="pixel-text text-[10px] uppercase">
              Back to Dashboard
            </span>
          </Link>
          <h1 className="text-4xl font-display font-bold uppercase tracking-tighter">
            New project
          </h1>
        </div>
      </header>

      <ProjectEditor
        onSave={(data) => mutation.mutate(data as NewProject)}
        isSaving={mutation.isPending}
        registerSaveEvents={(handlers) => {
          saveEventsRef.current = handlers;
        }}
      />
    </div>
  );
}
