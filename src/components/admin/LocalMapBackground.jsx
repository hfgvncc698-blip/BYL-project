import React, { useEffect, useState } from "react";
import { GeoJSON, Pane } from "react-leaflet";

let mapRequest;
export default function LocalMapBackground() {
  const [data, setData] = useState(null);
  useEffect(() => {
    let mounted = true;
    if (!mapRequest) mapRequest = fetch(`${import.meta.env.BASE_URL}maps/natural-earth-countries-50m.geojson`)
      .then(response => { if (!response.ok) throw new Error("map-unavailable"); return response.json(); })
      .catch(() => { mapRequest = null; return null; });
    mapRequest.then(result => { if (mounted) setData(result); });
    return () => { mounted = false; };
  }, []);
  return data && <Pane name="local-background" style={{ zIndex: 350 }}><GeoJSON data={data} interactive={false} style={{
    color: "#7e91aa", weight: 1, fillColor: "#e5ecf2", fillOpacity: 1,
  }} attribution="Natural Earth" /></Pane>;
}
