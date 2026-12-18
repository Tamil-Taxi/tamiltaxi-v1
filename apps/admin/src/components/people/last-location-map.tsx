"use client";

import { useMap } from "@vis.gl/react-google-maps";
import { useEffect } from "react";

import { TtMap } from "@/components/map/google/tamiltaxi-map";
import { RIDER_COLOR } from "@/lib/live";
import { cn } from "@/lib/utils";

export type LastLocationKind = "rider" | "driver";

const DRIVER_PIN_COLOR = "#D84315";
const DRIVER_HALO_COLOR = "#F4511E";

function LastLocationPin({ lat, lng, kind, label }: { lat: number; lng: number; kind: LastLocationKind; label: string }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const position = { lat, lng };
    map.panTo(position);

    const isRider = kind === "rider";
    // Rider pins are rounded to ~110 m by the app, so show that radius as a subtle wash.
    const accuracyCircle = isRider
      ? new google.maps.Circle({
          map,
          center: position,
          radius: 110,
          clickable: false,
          fillColor: RIDER_COLOR,
          fillOpacity: 0.14,
          strokeColor: RIDER_COLOR,
          strokeOpacity: 0.45,
          strokeWeight: 1.5,
          zIndex: 1,
        })
      : null;

    const pin = new google.maps.Data({ map });
    pin.setStyle((f) => {
      const isHalo = f.getProperty("halo") === true;
      return {
        clickable: !isHalo,
        title: isHalo ? undefined : label,
        zIndex: isHalo ? 2 : 3,
        icon: isHalo
          ? { path: google.maps.SymbolPath.CIRCLE, scale: 16, fillColor: DRIVER_HALO_COLOR, fillOpacity: 0.18, strokeWeight: 0 }
          : {
              path: google.maps.SymbolPath.CIRCLE,
              scale: isRider ? 7 : 8,
              fillColor: isRider ? RIDER_COLOR : DRIVER_PIN_COLOR,
              fillOpacity: 1,
              strokeColor: "#FFFFFF",
              strokeWeight: 2.5,
            },
      };
    });
    if (!isRider) pin.add({ geometry: position, properties: { halo: true } });
    pin.add({ geometry: position, properties: {} });

    return () => {
      accuracyCircle?.setMap(null);
      pin.setMap(null);
    };
  }, [map, lat, lng, kind, label]);
  return null;
}

/** Embedded map showing a rider's or driver's last seen pin without displaying raw coordinates. */
export function LastLocationMap({
  lat,
  lng,
  kind = "rider",
  label,
  className,
}: {
  lat: number;
  lng: number;
  kind?: LastLocationKind;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative min-h-52 w-full overflow-hidden rounded-xl border bg-[#EEF0F3]", className)}>
      <TtMap
        center={{ lat, lng }}
        zoom={kind === "driver" ? 15 : 14}
        className="absolute inset-0 h-full w-full rounded-none"
        options={{ gestureHandling: "cooperative" }}
      >
        <LastLocationPin lat={lat} lng={lng} kind={kind} label={label} />
      </TtMap>
    </div>
  );
}
