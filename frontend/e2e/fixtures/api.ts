import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { savedRecordDetailSchema, type CreateSavedRecord } from '@/types/history';
import { weatherOverviewSchema } from '@/types/weather';

export const API = 'http://localhost:4100';

export async function unwrap<T>(response: APIResponse, schema: z.ZodType<T>) {
  if (!response.ok())
    throw new Error('Expected a successful API response. Received HTTP ' + response.status());
  const body = z.object({ success: z.literal(true), data: schema }).parse(await response.json());
  return body.data;
}

export function seedRecord(request: APIRequestContext, values: CreateSavedRecord) {
  return request
    .post(API + '/api/history', { data: values })
    .then((response) => unwrap(response, savedRecordDetailSchema));
}

export function savedRecord(request: APIRequestContext, id: string) {
  return request
    .get(API + '/api/history/' + id)
    .then((response) => unwrap(response, savedRecordDetailSchema));
}

export function overview(request: APIRequestContext, lat: number, lon: number, unit = 'celsius') {
  return request
    .get(API + '/api/weather/overview', { params: { lat, lon, unit } })
    .then((response) => unwrap(response, weatherOverviewSchema));
}
