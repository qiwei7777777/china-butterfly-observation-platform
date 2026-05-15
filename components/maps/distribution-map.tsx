"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";

import { Card, CardDescription, CardTitle } from "@/components/ui/card";

type MarkerPoint = {
  name: string;
  latitude: number;
  longitude: number;
};

export function DistributionMap({
  title,
  description,
  center,
  markers
}: {
  title: string;
  description?: string;
  center: [number, number];
  markers: MarkerPoint[];
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadMap() {
      if (!ref.current || mapRef.current) {
        return;
      }

      const L = await import("leaflet");

      if (cancelled || !ref.current) {
        return;
      }

      mapRef.current = L.map(ref.current, {
        zoomControl: false
      }).setView(center, 5);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
      }).addTo(mapRef.current);

      markers.forEach((marker) => {
        L.circleMarker([marker.latitude, marker.longitude], {
          radius: 8,
          color: "#315c43",
          fillColor: "#f2c55c",
          fillOpacity: 0.85,
          weight: 2
        })
          .addTo(mapRef.current!)
          .bindPopup(marker.name);
      });
    }

    void loadMap();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [center, markers]);

  return (
    <Card>
      <div className="mb-4 space-y-1">
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </div>
      <div ref={ref} className="h-96 overflow-hidden rounded-[24px]" />
    </Card>
  );
}
