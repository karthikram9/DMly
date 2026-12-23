export default function KnowledgeLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-52 rounded-lg bg-[#DCE5DD]/70" />
        <div className="h-4 w-80 rounded-md bg-[#DCE5DD]/50" />
      </div>

      {/* Readiness Banner Skeleton */}
      <div className="rounded-2xl border border-[#DCE5DD] bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-44 rounded bg-[#DCE5DD]/70" />
          <div className="h-5 w-12 rounded bg-[#DCE5DD]/70" />
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#DCE5DD]/60" />
      </div>

      {/* Tabs Skeleton */}
      <div className="flex gap-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-9 w-32 rounded-xl border border-[#DCE5DD] bg-white"
          />
        ))}
      </div>

      {/* Form Card Skeleton */}
      <div className="rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm space-y-4">
        <div className="h-6 w-48 rounded bg-[#DCE5DD]/70" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-10 rounded-xl bg-[#F9FBF9] border border-[#DCE5DD]" />
          <div className="h-10 rounded-xl bg-[#F9FBF9] border border-[#DCE5DD]" />
        </div>
        <div className="h-24 rounded-xl bg-[#F9FBF9] border border-[#DCE5DD]" />
      </div>
    </div>
  );
}
