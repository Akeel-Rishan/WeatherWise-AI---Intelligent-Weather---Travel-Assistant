import { env } from '../../../config/env.js';
import { calculateActivityScoreTool, findBestTimeWindowTool } from './activity.tools.js';
import { compareDestinationsTool } from './compare-destinations.tool.js';
import { generateTravelRecommendationsTool } from './generate-travel-recommendations.tool.js';
import { getCurrentWeatherTool } from './get-current-weather.tool.js';
import { getHistoricalWeatherTool } from './get-historical-weather.tool.js';
import { getHourlyForecastTool } from './get-hourly-forecast.tool.js';
import { getSavedWeatherTool } from './get-saved-weather.tool.js';
import { getWeatherForecastTool } from './get-weather-forecast.tool.js';
import { createToolRegistry } from './registry.js';
import { resolveLocationTool } from './resolve-location.tool.js';

export const aiTools = createToolRegistry(
  [
    resolveLocationTool,
    getCurrentWeatherTool,
    getWeatherForecastTool,
    getHourlyForecastTool,
    getHistoricalWeatherTool,
    getSavedWeatherTool,
    calculateActivityScoreTool,
    findBestTimeWindowTool,
    compareDestinationsTool,
    generateTravelRecommendationsTool,
  ],
  {
    maxCalls: env.AI_MAX_TOOL_CALLS_PER_REQUEST,
    timeoutMs: env.AI_TOOL_TIMEOUT_MS,
    maxBytes: env.AI_TOOL_OUTPUT_MAX_BYTES,
  },
);
