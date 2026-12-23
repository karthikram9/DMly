export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-36 rounded-lg bg-[#DCE5DD]/70" />
          <div className="h-4 w-64 rounded-md bg-[#DCE5DD]/50" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-9 w-36 rounded-xl bg-white border border-[#DCE5DD]" />
          <div className="h-9 w-36 rounded-xl bg-[#DCE5DD]/70" />
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-[#DCE5DD] bg-white p-5 shadow-sm"
          >
            <div className="h-3.5 w-28 rounded bg-[#DCE5DD]/60" />
            <div className="mt-3 h-8 w-16 rounded-lg bg-[#DCE5DD]/80" />
          </div>
        ))}
      </div>

      {/* 2-Column Main Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-5 w-44 rounded bg-[#DCE5DD]/70" />
              <div className="h-9 w-28 rounded-xl bg-[#DCE5DD]/60" />
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#DCE5DD]/60" />
          </div>

          <div className="rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm space-y-3">
            <div className="h-5 w-40 rounded bg-[#DCE5DD]/70" />
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 w-full rounded-xl bg-[#F3F7F4] border border-[#DCE5DD]/60"
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-[440px] rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm" />
        </div>
      </div>
    </div>
  );
}
