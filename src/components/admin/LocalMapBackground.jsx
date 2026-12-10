import React from "react";
import { TileLayer } from "react-leaflet";

// Shared by the general admin map and the individual recorded-position map.
export default function LocalMapBackground() {
  return <TileLayer
    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    maxZoom={19}
    updateWhenIdle
    keepBuffer={1}
  />;
}
