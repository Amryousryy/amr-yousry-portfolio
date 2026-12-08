import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { renderHook, act } from "@testing-library/react-hooks";
import { useUnsavedChanges } from "@/lib/hooks";

type FormState = { title: string };
type ListenerMap = Record<string, Array<(event: unknown) => void>>;

function createSubscribableWatch(initial: FormState) {
  let subscriber: ((values: FormState) => void) | null = null;
  let current: FormState = { ...initial };

  const watch = vi.fn((...args: unknown[]) => {
    if (typeof args[0] === "function") {
      subscriber = args[0] as (values: FormState) => void;
      return { unsubscribe: vi.fn() };
    }
    return current;
  });

  return {
    watch,
    setValues(next: FormState) {
      current = { ...next };
      subscriber?.(current);
    },
  };
}

function installWindowStub() {
  const windowStub = {
    listeners: {} as ListenerMap,
    addEventListener: vi.fn((type: string, cb: (event: unknown) => void) => {
      if (!windowStub.listeners[type]) windowStub.listeners[type] = [];
      windowStub.listeners[type].push(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: (event: unknown) => void) => {
      const arr = windowStub.listeners[type] || [];
      const idx = arr.indexOf(cb);
      if (idx >= 0) arr.splice(idx, 1);
    }),
  };
  (globalThis as Record<string, unknown>).window = windowStub;
  return windowStub;
}

const windowStub = installWindowStub();
const initial: FormState = { title: "" };

beforeEach(() => {
  windowStub.listeners = {};
});

afterAll(() => {
  delete (globalThis as Record<string, unknown>).window;
});

function beforeunloadListeners() {
  return windowStub.listeners.beforeunload ?? [];
}

describe("useUnsavedChanges — submission state must never disable protection", () => {
  it("arms the beforeunload guard when the user edits", () => {
    const { watch, setValues } = createSubscribableWatch(initial);

    renderHook(() => useUnsavedChanges({ watch: watch as never, defaultValues: initial, enabled: true }));

    expect(beforeunloadListeners()).toHaveLength(0);
    act(() => setValues({ title: "edited" }));
    expect(beforeunloadListeners()).toHaveLength(1);
  });

  it("ignores change events that fire while a save is in flight", () => {
    const { watch, setValues } = createSubscribableWatch(initial);
    const { result } = renderHook(() =>
      useUnsavedChanges({ watch: watch as never, defaultValues: initial, enabled: true }),
    );

    act(() => setValues({ title: "a" }));
    expect(beforeunloadListeners()).toHaveLength(1);

    act(() => result.current.setSubmitting(true));
    act(() => setValues({ title: "b" }));

    // In-flight edits must not toggle the guard on/off.
    expect(beforeunloadListeners()).toHaveLength(1);
  });

  it("re-engages change detection after a FAILED save releases the submission state", () => {
    const { watch, setValues } = createSubscribableWatch(initial);
    const { result } = renderHook(() =>
      useUnsavedChanges({ watch: watch as never, defaultValues: initial, enabled: true }),
    );

    // User edits a value -> guard armed.
    act(() => setValues({ title: "a" }));
    expect(beforeunloadListeners()).toHaveLength(1);

    // Save starts (submission flag set, baseline captured), then fails; edits
    // made while the save is in flight are ignored.
    act(() => result.current.setSubmitting(true));
    act(() => setValues({ title: "b" }));

    // The failure path MUST release the submission flag (the fix under test).
    act(() => result.current.setSubmitting(false));

    // Returning to the last-known baseline is "no change", so the stale guard
    // is torn down — proving the watch subscription is live again instead of
    // being frozen by a stuck isSubmittingRef.
    act(() => setValues({ title: "a" }));
    expect(beforeunloadListeners()).toHaveLength(0);
  });

  it("keeps the guard armed for genuine new edits after a failed save released submission", () => {
    const { watch, setValues } = createSubscribableWatch(initial);
    const { result } = renderHook(() =>
      useUnsavedChanges({ watch: watch as never, defaultValues: initial, enabled: true }),
    );

    act(() => result.current.setSubmitting(true));
    act(() => setValues({ title: "a" }));
    act(() => result.current.setSubmitting(false));

    act(() => setValues({ title: "c" }));
    expect(beforeunloadListeners()).toHaveLength(1);
  });

  it("markAsSaved clears the guard and re-baselines so saved state is not flagged again", () => {
    const { watch, setValues } = createSubscribableWatch(initial);
    const { result } = renderHook(() =>
      useUnsavedChanges({ watch: watch as never, defaultValues: initial, enabled: true }),
    );

    act(() => setValues({ title: "saved" }));
    expect(beforeunloadListeners()).toHaveLength(1);

    act(() => result.current.markAsSaved());
    expect(beforeunloadListeners()).toHaveLength(0);

    // Same value as baseline -> still considered clean.
    act(() => setValues({ title: "saved" }));
    expect(beforeunloadListeners()).toHaveLength(0);
  });
});