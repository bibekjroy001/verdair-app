import React from 'react';
import { CloudSnow, CloudRain, Wind, Sun, Sparkles } from 'lucide-react';
import type { WeatherEffectMode } from '../../utils/plantPhysics';

interface PlantWeatherControlsProps {
  activeWeather: WeatherEffectMode | 'auto';
  onSelectWeather: (weather: WeatherEffectMode | 'auto') => void;
}

const WEATHER_OPTIONS: (WeatherEffectMode | 'auto')[] = ['auto', 'clear', 'rain', 'snow', 'smog'];

export const PlantWeatherControls: React.FC<PlantWeatherControlsProps> = ({
  activeWeather,
  onSelectWeather,
}) => {
  return (
    <div className="inline-flex items-center p-0.5 rounded-full backdrop-blur-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.05] shadow-2xs gap-0.5">
      {WEATHER_OPTIONS.map((w) => {
        const isSelected = (activeWeather === 'auto' && w === 'auto') || activeWeather === w;
        return (
          <button
            key={w}
            type="button"
            onClick={() => onSelectWeather(w)}
            className={`flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full transition-all cursor-pointer ${
              isSelected
                ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {w === 'auto' && <Sparkles className="w-3 h-3 text-blue-500" />}
            {w === 'snow' && <CloudSnow className="w-3 h-3 text-sky-400" />}
            {w === 'rain' && <CloudRain className="w-3 h-3 text-blue-400" />}
            {w === 'smog' && <Wind className="w-3 h-3 text-amber-500" />}
            {w === 'clear' && <Sun className="w-3 h-3 text-amber-400" />}
            <span className="capitalize">{w}</span>
          </button>
        );
      })}
    </div>
  );
};
