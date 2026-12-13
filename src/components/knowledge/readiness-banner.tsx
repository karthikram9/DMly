import type { ReadinessReport } from "@/modules/knowledge/readiness";

interface ReadinessBannerProps {
  readiness: ReadinessReport;
}

export function ReadinessBanner({ readiness }: ReadinessBannerProps) {
  return (
    <section className="rounded-[16px] border border-[#D3DDD5] bg-white p-5 shadow-[var(--shadow-editorial)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-[20px] font-semibold leading-[26px] text-[#202923]">
              Knowledge readiness
            </h2>
            <span className="rounded-full bg-[#E8F4E9] px-2.5 py-0.5 font-mono text-[12px] font-medium tabular-nums text-[#003920]">
              {readiness.score}%
            </span>
          </div>
          <p className="mt-1 text-[13px] text-[#566158]">
            {readiness.score === 100
              ? "Your AI Agent has complete brand, catalog, policy, and FAQ coverage."
              : "Complete the items below so your AI Agent never guesses."}
          </p>
        </div>

        <div className="w-full sm:w-48">
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF2EB]">
            <div
              className="h-full rounded-full bg-[#16794C] transition-all duration-200 ease-out"
              style={{ width: `${readiness.score}%` }}
            />
          </div>
        </div>
      </div>

      {readiness.warnings.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {readiness.warnings.map((warning) => (
            <span
              key={warning}
              className="inline-flex items-center rounded-full border border-[#D3DDD5] bg-[#FEF6E6] px-3 py-1 text-[12px] font-medium text-[#7A4F01]"
            >
              {warning}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
