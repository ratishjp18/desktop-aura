import { useEffect, useState } from 'react';

interface Battery extends EventTarget {
  charging: boolean;
}

/** True while the computer runs on battery power. Desktops always report false. */
export function useOnBattery(): boolean {
  const [onBattery, setOnBattery] = useState(false);

  useEffect(() => {
    const getBattery = (navigator as { getBattery?: () => Promise<Battery> }).getBattery;
    if (!getBattery) return;

    let battery: Battery | null = null;
    let cancelled = false;
    const update = () => setOnBattery(battery !== null && !battery.charging);

    void getBattery.call(navigator).then((found) => {
      if (cancelled) return;
      battery = found;
      battery.addEventListener('chargingchange', update);
      update();
    });

    return () => {
      cancelled = true;
      battery?.removeEventListener('chargingchange', update);
    };
  }, []);

  return onBattery;
}
