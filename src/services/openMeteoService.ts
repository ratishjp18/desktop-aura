import type { CitySearchResult, WeatherData } from '../shared/types';
import { mapWmoCodeToCondition } from './weatherMapping';

interface GeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
  }>;
}

interface ForecastResponse {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    weather_code?: number;
    rain?: number;
    snowfall?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    cloud_cover?: number;
    is_day?: number;
  };
  daily?: {
    sunrise?: string[];
    sunset?: string[];
  };
}

export async function searchCities(query: string): Promise<CitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=8&language=en&format=json`;

  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    throw new Error(`City search failed (${res.status})`);
  }

  const data = (await res.json()) as GeocodingResponse;
  return (data.results ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    country: item.country ?? '',
    admin1: item.admin1,
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

export async function fetchCurrentWeather(
  latitude: number,
  longitude: number,
  cityName: string,
  country?: string
): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    current: [
      'temperature_2m',
      'apparent_temperature',
      'weather_code',
      'rain',
      'snowfall',
      'wind_speed_10m',
      'wind_direction_10m',
      'cloud_cover',
      'is_day',
    ].join(','),
    daily: 'sunrise,sunset',
    timezone: 'auto',
    forecast_days: '1',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    throw new Error(`Open-Meteo request failed (${res.status})`);
  }

  const data = (await res.json()) as ForecastResponse;
  const cur = data.current;
  if (!cur) {
    throw new Error('Open-Meteo response missing current weather block');
  }

  const weatherCode = cur.weather_code ?? 0;
  const condition = mapWmoCodeToCondition(weatherCode);
  const rainMm = cur.rain ?? 0;
  const snowCm = cur.snowfall ?? 0;

  // Normalize precipitation into 0..1 intensity
  const rainIntensity =
    rainMm > 0
      ? Math.min(1, Math.max(0.25, rainMm / 8))
      : condition === 'drizzle'
      ? 0.35
      : condition === 'rain'
      ? 0.68
      : condition === 'heavy_rain' || condition === 'thunderstorm'
      ? 0.92
      : 0;

  const snowIntensity =
    snowCm > 0
      ? Math.min(1, Math.max(0.3, snowCm / 4))
      : condition === 'snow'
      ? 0.6
      : condition === 'blizzard'
      ? 1.0
      : 0;

  return {
    city: cityName,
    country,
    latitude,
    longitude,
    temperature: Math.round((cur.temperature_2m ?? 18) * 10) / 10,
    apparentTemperature:
      cur.apparent_temperature !== undefined
        ? Math.round(cur.apparent_temperature * 10) / 10
        : undefined,
    weatherCode,
    condition,
    rainIntensity,
    snowIntensity,
    windSpeed: cur.wind_speed_10m ?? 10,
    windDirection: cur.wind_direction_10m ?? 180,
    cloudCover: Math.min(1, Math.max(0, (cur.cloud_cover ?? 50) / 100)),
    sunrise: data.daily?.sunrise?.[0] ?? '',
    sunset: data.daily?.sunset?.[0] ?? '',
    isDay: (cur.is_day ?? 1) === 1,
    fetchedAt: Date.now(),
    isCached: false,
  };
}

/**
 * Optional browser geolocation with user permission.
 */
export function requestBrowserCoordinates(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported in this environment'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err) => reject(new Error(err.message || 'Location permission denied')),
      { timeout: 8000, maximumAge: 300000 }
    );
  });
}
