import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, it, vi } from 'vitest';

import { OpenStreetMap } from './open-street-map';

it('updates bounds on the live instance when React replaces the map ref', () => {
  const fullMapLimits = vi.fn();
  const previewMapLimits = vi.fn();
  const view = render(
    <StrictMode>
      <OpenStreetMap variant="full" selected={null} onPanLimits={fullMapLimits} />
    </StrictMode>,
  );
  expect(fullMapLimits).toHaveBeenCalled();

  view.rerender(
    <StrictMode>
      <OpenStreetMap variant="preview" selected={null} onPanLimits={previewMapLimits} />
    </StrictMode>,
  );

  expect(previewMapLimits).toHaveBeenCalled();
  expect(screen.getByRole('region', { name: 'Interactive weather map' })).toBeVisible();
});
