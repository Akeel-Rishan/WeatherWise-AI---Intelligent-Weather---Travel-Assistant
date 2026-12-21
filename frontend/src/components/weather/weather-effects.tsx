'use client';

import { Pause, Play } from 'lucide-react';
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useWeatherFxPlayback } from '@/hooks/use-weather-fx-playback';
import { getWeatherParticles, type WeatherEffect } from '@/lib/weather-fx';

type Playback = 'static' | 'paused' | 'playing';

export function WeatherEffects({ effect, preview }: { effect: WeatherEffect; preview?: Playback }) {
  const layer = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const playback = useWeatherFxPlayback(layer, preview, paused);
  const particles = useMemo(
    () => getWeatherParticles({ kind: effect.kind, intensity: effect.intensity }),
    [effect.kind, effect.intensity],
  );
  const label = paused ? 'Play weather effects' : 'Pause weather effects';

  return (
    <div className="contents">
      <div ref={layer} aria-hidden="true" data-weather-fx={effect.kind} data-playing={playback}>
        <span className="weather-fx-still" />
        {particles.map(({ index, x, y, duration, delay, size }) => (
          <span
            key={index}
            className="weather-fx-particle"
            style={
              {
                '--particle-x': x + '%',
                '--particle-y': y + '%',
                '--particle-size': size,
                '--motion-ambient': duration + 's',
                '--particle-delay': delay + 's',
              } as CSSProperties
            }
          />
        ))}
        {effect.kind === 'storm' && <span className="weather-fx-storm-glow" />}
      </div>
      {!preview && playback !== 'static' && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              className="ml-auto size-11 rounded-xl"
              type="button"
              aria-label={label}
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
