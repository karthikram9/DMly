export default function SimulatorLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-44 rounded-lg bg-[#DCE5DD]/70" />
          <div className="h-4 w-72 rounded-md bg-[#DCE5DD]/50" />
        </div>
        <div className="h-9 w-28 rounded-xl border border-[#DCE5DD] bg-white" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-[460px] rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm space-y-4">
          <div className="h-6 w-40 rounded bg-[#DCE5DD]/70" />
          <div className="h-48 rounded-xl bg-[#F3F7F4]" />
          <div className="h-10 rounded-xl bg-[#F9FBF9] border border-[#DCE5DD]" />
        </div>

        <div className="h-[460px] rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm space-y-4">
          <div className="h-6 w-40 rounded bg-[#DCE5DD]/70" />
          <div className="space-y-3">
            <div className="h-12 w-2/3 rounded-2xl bg-[#F3F7F4]" />
            <div className="ml-auto h-12 w-1/2 rounded-2xl bg-[#E8F5EE]" />
          </div>
        </div>
      </div>
    </div>
  );
}
