import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app';

describe('WeatherWise API', () => {
  const app = createApp();

  it('returns the health status in the success envelope', async () => {
    const response = await request(app)
      .get('/api/health')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        service: 'weatherwise-api',
        uptime: expect.any(Number),
        timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.+Z$/),
      },
    });
  });

  it('returns the error envelope for an unknown route', async () => {
    const response = await request(app).get('/api/nope').expect(404).expect('Content-Type', /json/);

    expect(response.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'The requested route was not found.' },
    });
  });
});
