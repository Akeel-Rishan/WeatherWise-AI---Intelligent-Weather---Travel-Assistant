import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { buildCompareParams, parseCompareParams } from '@/lib/compare/search-params';
import {
  addDestination,
  moveDestination,
  removeDestination,
  DESTINATION_PRESETS,
} from '@/lib/compare/presets';
import { compareResponse } from '@/types/compare';
import captured from '@/test/fixtures/weather/destination-comparison.json';
import { ComparisonTable } from './comparison-table';
import { DayMatrix } from './day-matrix';
import { WinnerCard } from './winner-card';
import { RangePicker } from './range-picker';
import { RankingList } from './ranking-list';

const data = compareResponse.parse(captured);
const preset = DESTINATION_PRESETS[0].destinations;
describe('comparison links and destination order', () => {
  it('round trips punctuation and Unicode, and keeps the original order', () => {
    const place = { ...preset[0], name: 'Ella, São 🌦', latitude: 6.86673 };
    const query = buildCompareParams({
      destinations: [place, preset[1]],
      activity: 'hiking',
      startDate: '2026-12-20',
      endDate: '2026-12-22',
      durationHours: 3,
    });
    expect(query.getAll('d')).toHaveLength(2);
    expect(parseCompareParams(query)).toMatchObject({
      activity: 'hiking',
      destinations: [{ name: place.name, latitude: 6.8667 }, preset[1]],
      durationHours: 3,
    });
    query.append('d', query.getAll('d')[0]);
    query.append('d', '500,2,invalid,,,');
    expect(parseCompareParams(query).destinations).toHaveLength(2);
  });
  it('protects duplicate cells and allows keyboard-order operations without mutation', () => {
    expect(
      addDestination(preset, {
        ...preset[0],
        name: 'Nearby',
        latitude: preset[0].latitude + 0.0001,
      }).reason,
    ).toContain('same forecast');
    expect(moveDestination(preset, 0, 1)[0]).toBe(preset[1]);
    expect(removeDestination(preset, 0)).toEqual(preset.slice(1));
    expect(preset[0].name).toBe('Ella');
  });
});
it('renders the server row marker and the score matrix', () => {
  const changed = {
    ...data,
    rows: data.rows.map((row) =>
      row.id === 'temperature'
        ? {
            ...row,
            bestIndexes: [2],
            values: row.values.map((cell) =>
              cell.destinationIndex === 2 ? { ...cell, display: 'server temperature' } : cell,
            ),
          }
        : row,
    ),
  };
  render(
    <>
      <ComparisonTable data={changed} />
      <DayMatrix data={data} />
    </>,
  );
  const table = screen.getByRole('table', { name: 'Weather metrics by destination', hidden: true });
  const temperature = within(table)
    .getByRole('rowheader', { name: 'Average temperature', hidden: true })
    .closest('tr');
  expect(temperature).toHaveTextContent('server temperature');
  expect(temperature).toHaveTextContent('Best');
  expect(
    screen.getByRole('table', { name: 'Daily scores and best local activity windows' }),
  ).toBeInTheDocument();
});
it('renders the comparison headline, caution and tie state', () => {
  const winner = data.winner;
  if (!winner) throw new Error('Missing fixture winner');
  render(
    <TooltipProvider>
      <WinnerCard
        data={{
          ...data,
          winner: {
            ...winner,
            strength: 'tie',
            headline: 'Too close to call in the server response.',
          },
        }}
      />
    </TooltipProvider>,
  );
  expect(screen.getByText('Too close to call')).toBeInTheDocument();
  expect(screen.getByText('Too close to call in the server response.')).toBeInTheDocument();
  expect(screen.getByText(data.disclaimer)).toBeInTheDocument();
  expect(screen.getAllByRole('img', { name: /Suitability/ })).toHaveLength(2);
});
it('applies custom range bounds and shows backend field errors', () => {
  const onChange = vi.fn();
  render(
    <RangePicker
      state={{ destinations: preset, activity: 'sightseeing' }}
      onChange={onChange}
      window={data.availableWindow}
      errors={[{ path: 'endDate', message: 'Outside the forecast for Kandy' }]}
    />,
  );
  expect(screen.getByLabelText('Start date')).toHaveAttribute('min', data.availableWindow.from);
  expect(screen.getByRole('alert')).toHaveTextContent('Outside the forecast for Kandy');
  fireEvent.click(screen.getByRole('radio', { name: 'This weekend' }));
  expect(onChange).toHaveBeenCalledWith({
    when: 'this_weekend',
    startDate: undefined,
    endDate: undefined,
  });
});
it('keeps an unavailable row and offers retry', () => {
  const retry = vi.fn();
  const partial = {
    ...data,
    destinations: data.destinations.map((d, i) =>
      i === 2 ? { ...d, status: 'unavailable' as const, tripScore: null, rank: null } : d,
    ),
  };
  render(<RankingList data={partial} onRetry={retry} />);
  expect(screen.getByText('Weather data unavailable')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retry).toHaveBeenCalledOnce();
});
