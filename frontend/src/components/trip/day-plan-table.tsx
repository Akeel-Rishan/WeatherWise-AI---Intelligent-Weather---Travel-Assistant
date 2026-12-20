import { WeatherIcon } from '@/components/weather/weather-icon';
import { formatHour } from '@/lib/planner/format';
import { displayReading, periods, titleCase } from '@/lib/trip/format';
import { weatherConditionSchema } from '@/types/weather';
import { slotIds, type TripPlan, type TripDay } from '@/types/trip';
import { SlotCell } from './slot-cell';
const caption =
  "Ideas are activity types based on the forecast. Specific attractions and venues aren't included.";
function DayHeader({ day, unit }: { day: TripDay; unit: string }) {
  const condition = weatherConditionSchema.safeParse(day.condition).data;
  const hazards = Object.entries(day.hazards)
    .filter(([, value]) => value)
    .map(([name]) => titleCase(name.replace(/([A-Z])/g, ' $1').toLowerCase()));
  return (
    <div className="space-y-2 text-sm font-normal">
      <p className="font-semibold">
        Day {day.day} · {day.weekday}
      </p>
      <p className="text-xs text-content-muted">{day.date}</p>
      <p className="flex items-center gap-1.5">
        {condition && <WeatherIcon condition={condition} size="sm" decorative />}
        {day.condition?.label ?? '—'}
      </p>
      <p>
        {displayReading(day.low, unit)} / {displayReading(day.high, unit)} · Rain{' '}
        {displayReading(day.rainChanceMax, '%')}
      </p>
      {day.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {day.tags.map((tag) => (
            <span className="rounded-full border bg-muted px-2 py-0.5 text-xs" key={tag}>
              {titleCase(tag)}
            </span>
          ))}
        </div>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-xs font-medium">
          Daylight and hazards
        </summary>
        <p className="text-xs text-content-muted">
          Sunrise {day.sunrise ? formatHour(day.sunrise.slice(-5)) : '—'} · Sunset{' '}
          {day.sunset ? formatHour(day.sunset.slice(-5)) : '—'}
        </p>
        {hazards.length > 0 && (
          <ul className="mt-1 space-y-1 text-xs">
            {hazards.map((hazard) => (
              <li key={hazard}>{hazard}</li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}
export function DayPlanTable({ plan }: { plan: TripPlan }) {
  return (
    <section
      aria-labelledby="day-plan-heading"
      className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <h2 id="day-plan-heading" className="text-lg font-semibold">
        Day plan
      </h2>
      <table
        className="trip-print-table hidden w-full table-fixed border-collapse text-left md:table"
        aria-labelledby="day-plan-heading"
      >
        <caption className="caption-bottom pt-3 text-left text-xs text-content-muted">
          {caption}
        </caption>
        <thead>
          <tr className="bg-muted text-sm">
            <th scope="col" className="w-1/4 p-2">
              Day
            </th>
            {slotIds.map((id) => (
              <th scope="col" className="p-2" key={id}>
                {periods[id]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plan.days.map((day) => (
            <tr key={day.date} className="border-b align-top">
              <th scope="row" className="p-2">
                <DayHeader day={day} unit={plan.units.temperature} />
              </th>
              {slotIds.map((id) => (
                <td key={id} className="p-2">
                  <SlotCell slot={day.slots[id]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="trip-print-hide grid gap-3 md:hidden">
        {plan.days.map((day) => (
          <article className="space-y-3 rounded-xl border p-3" key={day.date}>
            <DayHeader day={day} unit={plan.units.temperature} />
            {slotIds.map((id) => (
              <div key={id} className="space-y-2 border-t pt-2">
                <h3 className="text-sm font-semibold">{periods[id]}</h3>
                <SlotCell slot={day.slots[id]} />
              </div>
            ))}
          </article>
        ))}
        <p className="text-xs text-content-muted">{caption}</p>
      </div>
    </section>
  );
}
