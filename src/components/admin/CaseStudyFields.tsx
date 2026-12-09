"use client";

import {
  useFieldArray,
  useWatch,
  type Control,
  type UseFormRegister,
} from "react-hook-form";
import { Plus, X } from "lucide-react";
import {
  ProjectCreateInput,
  createEmptyProjectSection,
} from "@/lib/validation";
import FormSection from "@/components/admin/FormSection";
import FormField, {
  FormTextarea,
  FormInput,
} from "@/components/admin/FormField";

type FormData = ProjectCreateInput;

interface CaseStudyFieldsProps {
  control: Control<FormData>;
  moveSection: (from: number, to: number) => void;
  register: UseFormRegister<FormData>;
  detailFields: Array<{ id: string }>;
  appendDetail: (value: { label: string; value: string }) => void;
  removeDetail: (index: number) => void;
  sectionFields: Array<{ id: string }>;
  appendSection: (value: {
    id: string;
    title: string;
    content: string;
    media: { type: "image" | "video"; url: string }[];
  }) => void;
  removeSection: (index: number) => void;
}

export default function CaseStudyFields({
  control,
  moveSection,
  register,
  detailFields,
  appendDetail,
  removeDetail,
  sectionFields,
  appendSection,
  removeSection,
}: CaseStudyFieldsProps) {
  const narrative = useWatch({
    control,
    name: ["problem", "strategy", "solution", "execution", "results"],
  });
  return (
    <FormSection
      title="Project content"
      description="Arrange text and media in the order they appear on the case study page."
    >
      <details
        className="space-y-4"
        open={detailFields.length > 0 || narrative.some(Boolean)}
      >
        <summary className="text-sm cursor-pointer text-foreground/70">
          Challenge, approach & results
        </summary>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Problem">
            <FormTextarea
              {...register("problem")}
              rows={3}
              placeholder="What challenge did the client face?"
            />
          </FormField>
          <FormField label="Strategy / Idea">
            <FormTextarea
              {...register("strategy")}
              rows={3}
              placeholder="What was the strategic approach?"
            />
          </FormField>
          <FormField label="Solution">
            <FormTextarea
              {...register("solution")}
              rows={3}
              placeholder="What solution was delivered?"
            />
          </FormField>
          <FormField label="Execution">
            <FormTextarea
              {...register("execution")}
              rows={3}
              placeholder="How was it executed?"
            />
          </FormField>
        </div>

        <FormField label="Results">
          <FormTextarea
            {...register("results")}
            rows={3}
            placeholder="What were the outcomes?"
          />
        </FormField>

        <div className="space-y-3 p-4 bg-primary/[0.04] border border-primary/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-foreground/60">
              Detailed Results
            </span>
            <button
              type="button"
              onClick={() => appendDetail({ label: "", value: "" })}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 text-accent text-[11px] font-medium hover:bg-accent/20 transition-colors"
            >
              <Plus size={12} /> Add Result
            </button>
          </div>
          <p className="text-[10px] text-foreground/35">
            Key result pairs shown on the public case study page.
          </p>

          {detailFields.map((field, dIndex) => (
            <div
              key={field.id}
              className="flex items-start gap-2 p-3 bg-background/50 border border-primary/10"
            >
              <div className="flex-1 grid grid-cols-2 gap-2">
                <FormInput
                  {...register(`detailedResults.${dIndex}.label` as const)}
                  placeholder="Label (e.g. Client Approval)"
                />
                <FormInput
                  {...register(`detailedResults.${dIndex}.value` as const)}
                  placeholder="Value (e.g. 98%)"
                />
              </div>
              <button
                type="button"
                onClick={() => removeDetail(dIndex)}
                className="mt-2 text-foreground/30 hover:text-[var(--color-danger-light)] transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          ))}
          {detailFields.length === 0 && (
            <p className="text-[10px] text-foreground/25 italic">
              No detailed results added yet.
            </p>
          )}
        </div>
      </details>
      <div className="space-y-3 p-4 bg-primary/[0.04] border border-primary/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-foreground/60">
            Project content
          </span>
          <button
            type="button"
            onClick={() => appendSection(createEmptyProjectSection())}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 text-accent text-[11px] font-medium hover:bg-accent/20 transition-colors"
          >
            <Plus size={12} /> Add Section
          </button>
        </div>

        {sectionFields.map((section, sIndex) => (
          <div
            key={section.id}
            className="border border-primary/10 p-4 space-y-3 bg-background/50"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-foreground/50">
                Section {sIndex + 1}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="admin-button"
                  disabled={sIndex === 0}
                  aria-label={`Move section ${sIndex + 1} up`}
                  onClick={() => moveSection(sIndex, sIndex - 1)}
                >
                  Up
                </button>
                <button
                  type="button"
                  className="admin-button"
                  disabled={sIndex === sectionFields.length - 1}
                  aria-label={`Move section ${sIndex + 1} down`}
                  onClick={() => moveSection(sIndex, sIndex + 1)}
                >
                  Down
                </button>
                <button
                  type="button"
                  aria-label={`Remove section ${sIndex + 1}`}
                  onClick={() => removeSection(sIndex)}
                  className="p-3 text-foreground/30 hover:text-[var(--color-danger-light)] transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            <FormInput
              {...register(`sections.${sIndex}.title` as const)}
              placeholder="Section title"
              aria-label={`Section ${sIndex + 1} title`}
            />
            <FormTextarea
              {...register(`sections.${sIndex}.content` as const)}
              placeholder="Section content"
              aria-label={`Section ${sIndex + 1} content`}
              rows={3}
            />
            <SectionMedia
              control={control}
              register={register}
              index={sIndex}
            />
          </div>
        ))}
        {sectionFields.length === 0 && (
          <p className="text-[10px] text-foreground/25 italic">
            No sections added yet.
          </p>
        )}
      </div>
    </FormSection>
  );
}

function SectionMedia({
  control,
  register,
  index,
}: {
  control: Control<FormData>;
  register: UseFormRegister<FormData>;
  index: number;
}) {
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: `sections.${index}.media`,
  });
  return (
    <div className="space-y-3">
      {fields.map((field, i) => (
        <div key={field.id} className="flex flex-wrap gap-2 items-center">
          <select
            {...register(`sections.${index}.media.${i}.type`)}
            aria-label={`Section ${index + 1} media ${i + 1} type`}
            className="bg-background border border-primary/20 px-2"
          >
            <option value="image">Image</option>
            <option value="video">Video / embed</option>
          </select>
          <FormInput
            {...register(`sections.${index}.media.${i}.url`)}
            aria-label={`Section ${index + 1} media ${i + 1} URL`}
            placeholder="https://..."
            className="flex-1 min-w-0"
          />
          <button
            type="button"
            className="admin-button"
            disabled={i === 0}
            onClick={() => move(i, i - 1)}
            aria-label={`Move media ${i + 1} up`}
          >
            Up
          </button>
          <button
            type="button"
            className="admin-button"
            disabled={i === fields.length - 1}
            onClick={() => move(i, i + 1)}
            aria-label={`Move media ${i + 1} down`}
          >
            Down
          </button>
          <button
            type="button"
            className="p-3"
            aria-label={`Remove media ${i + 1} from section ${index + 1}`}
            onClick={() => remove(i)}
          >
            <X size={14} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="admin-button"
        onClick={() => append({ type: "image", url: "" })}
      >
        <Plus size={14} />
        Add media
      </button>
    </div>
  );
}
