export default function InboxLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-44 rounded-lg bg-[#DCE5DD]/70" />
        <div className="h-4 w-72 rounded-md bg-[#DCE5DD]/50" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm space-y-3 lg:col-span-4">
          <div className="flex gap-2">
            <div className="h-8 w-20 rounded-xl bg-[#DCE5DD]/70" />
            <div className="h-8 w-20 rounded-xl bg-[#DCE5DD]/50" />
            <div className="h-8 w-20 rounded-xl bg-[#DCE5DD]/50" />
          </div>
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 w-full rounded-xl border border-[#DCE5DD]/70 bg-[#F9FBF9]"
            />
          ))}
        </div>

        <div className="rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#DCE5DD] pb-4">
            <div className="h-6 w-40 rounded bg-[#DCE5DD]/70" />
            <div className="h-8 w-28 rounded-xl bg-[#DCE5DD]/60" />
          </div>
          <div className="space-y-3 py-4">
            <div className="h-12 w-2/3 rounded-2xl bg-[#F3F7F4]" />
            <div className="ml-auto h-12 w-1/2 rounded-2xl bg-[#E8F5EE]" />
            <div className="h-12 w-3/5 rounded-2xl bg-[#F3F7F4]" />
          </div>
        </div>
      </div>
    </div>
  );
}
