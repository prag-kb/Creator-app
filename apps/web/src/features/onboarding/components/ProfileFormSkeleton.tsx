import { PmSkeleton } from "@/components/ui";

/**
 * Loading placeholder for 3f: the same 440-wide card and block positions as ProfileForm,
 * so nothing jumps when the real form replaces it.
 */
export function ProfileFormSkeleton() {
  return (
    <main
      aria-busy="true"
      className="surface-card w-full max-w-[440px] px-6 pt-10 pb-8 sm:px-10 sm:pt-12 sm:pb-12"
    >
      <span className="sr-only">Loading your profile…</span>
      <div className="flex flex-col items-center">
        <PmSkeleton className="mt-1.5 h-7 w-56 rounded-md" />
        <PmSkeleton className="mt-6 h-4 w-44 rounded-md" />
        <PmSkeleton className="mt-6 size-[90px] rounded-full" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {[0, 1].map((column) => (
          <div key={column}>
            <PmSkeleton className="h-4 w-16 rounded-md" />
            <PmSkeleton className="mt-2 h-[52px] w-full rounded-[10px]" />
          </div>
        ))}
      </div>
      <PmSkeleton className="mt-6 h-4 w-16 rounded-md" />
      <PmSkeleton className="mt-2 h-[52px] w-full rounded-[10px]" />
      <PmSkeleton className="mx-auto mt-8 h-4 w-36 rounded-md" />
      <PmSkeleton className="mt-5 h-12 w-full rounded-[10px]" />
    </main>
  );
}
