import { useEffect, useState } from 'react'
import { getAnalytics, type Analytics as AnalyticsData, type Breakdown } from '../api/links'

const formatDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <p className="text-2xl font-semibold">{value.toLocaleString()}</p>
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  )
}

function Chart({ daily }: { daily: AnalyticsData['daily'] }) {
  const max = Math.max(...daily.map((day) => day.clicks), 1)

  return (
    <div>
      <div className="flex h-24 items-end gap-0.5">
        {daily.map((day) => (
          <div
            key={day.date}
            title={`${formatDay(day.date)}: ${day.clicks} ${day.clicks === 1 ? 'click' : 'clicks'}`}
            className={`flex-1 rounded-t-sm ${day.clicks ? 'bg-slate-800' : 'bg-slate-200'}`}
            style={{ height: day.clicks ? `${Math.max((day.clicks / max) * 100, 4)}%` : '2px' }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>{formatDay(daily[0].date)}</span>
        <span>{formatDay(daily[daily.length - 1].date)}</span>
      </div>
    </div>
  )
}

function Ranking({ title, items, total }: { title: string; items: Breakdown[]; total: number }) {
  return (
    <div>
      <h4 className="mb-2 text-sm font-medium text-slate-500">{title}</h4>
      {items.length === 0 ? (
        <p className="text-sm text-slate-400">No data</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {items.map((item) => (
            <li key={item.label} className="text-sm">
              <div className="flex justify-between gap-2">
                <span className="truncate">{item.label}</span>
                <span className="shrink-0 text-slate-500">{Math.round((item.clicks / total) * 100)}%</span>
              </div>
              <div className="mt-0.5 h-1 rounded bg-slate-100">
                <div className="h-1 rounded bg-slate-800" style={{ width: `${(item.clicks / total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Analytics({ linkId }: { linkId: string }) {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getAnalytics(linkId)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Something went wrong'))
  }, [linkId])

  if (error) return <p className="text-sm text-red-700">{error}</p>
  if (!data) return <p className="text-sm text-slate-500">Loading stats…</p>

  const { totals, daily, breakdowns } = data

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-slate-500">Last {data.days} days</p>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Clicks" value={totals.clicks} />
        <Stat label="Visitors (counted per day)" value={totals.visitors} />
      </div>

      <Chart daily={daily} />

      {totals.clicks === 0 ? (
        <p className="text-center text-sm text-slate-500">No clicks yet.</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <Ranking title="Referrers" items={breakdowns.referrers} total={totals.clicks} />
          <Ranking title="Countries" items={breakdowns.countries} total={totals.clicks} />
          <Ranking title="Browsers" items={breakdowns.browsers} total={totals.clicks} />
          <Ranking title="Operating systems" items={breakdowns.operatingSystems} total={totals.clicks} />
          <Ranking title="Devices" items={breakdowns.devices} total={totals.clicks} />
        </div>
      )}
    </div>
  )
}
