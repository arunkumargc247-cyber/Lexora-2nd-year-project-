interface PlaceholderPageProps {
  title: string
  subtitle?: string
}

export function PlaceholderPage({ title, subtitle }: PlaceholderPageProps) {
  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-[#263449] bg-[#182235] p-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        {subtitle && (
          <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
        )}
      </div>
    </section>
  )
}
