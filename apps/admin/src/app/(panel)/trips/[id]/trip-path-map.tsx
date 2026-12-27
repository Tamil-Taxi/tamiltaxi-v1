"use client";

import { useMap } from "@vis.gl/react-google-maps";
import { useEffect, useMemo, useRef } from "react";

import { TtMap } from "@/components/map/google/tamiltaxi-map";
import { decodePolyline } from "@/lib/polyline";

type Point = { lat: number; lng: number };

/** Closest zoom the automatic fit goes to (a rental's pickup and drop can be the same point). */
const MAX_FIT_ZOOM = 16;

function PathLayer({ path, route, ends, driver }: { path: Point[]; route: Point[]; ends: [number, number, number, number]; driver: Point | null }) {
  const map = useMap();
  const [pickupLat, pickupLng, dropLat, dropLng] = ends;
  const latestDriver = useRef(driver);
  useEffect(() => {
    latestDriver.current = driver;
  });
  const hasDriver = driver !== null;
  // Fits when the page opens and when a driver appears, never on a move: the page refreshes while the trip runs.
  useEffect(() => {
    if (!map) return;
    const bounds = new google.maps.LatLngBounds();
    [...path, ...route, { lat: pickupLat, lng: pickupLng }, { lat: dropLat, lng: dropLng }].forEach((p) => bounds.extend(p));
    if (hasDriver && latestDriver.current) bounds.extend(latestDriver.current);
    map.fitBounds(bounds, 32);
    const idle = google.maps.event.addListenerOnce(map, "idle", () => {
      if ((map.getZoom() ?? 0) > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
    });
    return () => idle.remove();
  }, [map, path, route, pickupLat, pickupLng, dropLat, dropLng, hasDriver]);
  useEffect(() => {
    if (!map) return;
    const pickup = { lat: pickupLat, lng: pickupLng };
    const drop = { lat: dropLat, lng: dropLng };
    // The quoted route: dashed navy, under the recorded path.
    const quoted = new google.maps.Polyline({
      map,
      path: route,
      strokeOpacity: 0,
      clickable: false,
      zIndex: 1,
      icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 0.7, strokeColor: "#1A2340", scale: 3 }, offset: "0", repeat: "14px" }],
    });
    const line = new google.maps.Polyline({ map, path, strokeColor: "#D84315", strokeOpacity: 0.9, strokeWeight: 4, clickable: false, zIndex: 2 });
    const stops = new google.maps.Data({ map });
    stops.setStyle((f) => ({
      clickable: false,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 6,
        fillColor: f.getProperty("kind") === "pickup" ? "#2E7D32" : "#1A2340",
        fillOpacity: 1,
        strokeColor: "#FFFFFF",
        strokeWeight: 2,
      },
    }));
    stops.add({ geometry: pickup, properties: { kind: "pickup" } });
    stops.add({ geometry: drop, properties: { kind: "drop" } });
    return () => {
      quoted.setMap(null);
      line.setMap(null);
      stops.setMap(null);
    };
  }, [map, path, route, pickupLat, pickupLng, dropLat, dropLng]);
  return null;
}

/** Where the driver is now: a coral dot with a halo. */
function DriverPin({ lat, lng }: Point) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const pin = new google.maps.Data({ map });
    pin.setStyle((f) => ({
      clickable: false,
      zIndex: f.getProperty("halo") === true ? 3 : 4,
      icon:
        f.getProperty("halo") === true
          ? { path: google.maps.SymbolPath.CIRCLE, scale: 16, fillColor: "#F4511E", fillOpacity: 0.18, strokeWeight: 0 }
          : { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: "#D84315", fillOpacity: 1, strokeColor: "#FFFFFF", strokeWeight: 2.5 },
    }));
    pin.add({ geometry: { lat, lng }, properties: { halo: true } });
    pin.add({ geometry: { lat, lng }, properties: {} });
    return () => pin.setMap(null);
  }, [map, lat, lng]);
  return null;
}

/**
 * The recorded ride path (orange) over the quoted route (dashed navy), with the pickup (green), the drop (navy) and, on
 * a running trip, the driver (coral).
 */
export function TripPathMap({
  polyline,
  route,
  pickup,
  drop,
  driver = null,
}: {
  polyline: string | null;
  route?: string | null;
  pickup: Point;
  drop: Point;
  driver?: Point | null;
}) {
  const path = useMemo(() => (polyline ? decodePolyline(polyline) : []), [polyline]);
  const quoted = useMemo(() => (route ? decodePolyline(route) : []), [route]);
  return (
    <TtMap center={pickup} zoom={13} className="h-72" options={{ gestureHandling: "cooperative" }}>
      <PathLayer path={path} route={quoted} ends={[pickup.lat, pickup.lng, drop.lat, drop.lng]} driver={driver} />
      {driver && <DriverPin lat={driver.lat} lng={driver.lng} />}
    </TtMap>
  );
}
