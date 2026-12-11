import type { LatLng, WMap } from './BaseMap'

type Padding = number | { top: number; bottom: number; left: number; right: number }

/** Encuadra todos los puntos. Con uno solo, lo centra a un zoom cómodo. */
export function fitPoints(map: WMap, points: LatLng[], padding: Padding = 64, singleZoom = 14) {
  if (points.length === 0) return
  if (points.length === 1) {
    map.easeTo({ center: [points[0].lng, points[0].lat], zoom: singleZoom, duration: 500 })
    return
  }
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity
  for (const p of points) {
    w = Math.min(w, p.lng); e = Math.max(e, p.lng); s = Math.min(s, p.lat); n = Math.max(n, p.lat)
  }
  map.fitBounds([[w, s], [e, n]], { padding, maxZoom: 16, duration: 600 })
}

/** Lleva el mapa a un punto, acercándolo si estaba muy lejos. */
export function goTo(map: WMap, point: LatLng, minZoom = 15) {
  map.easeTo({ center: [point.lng, point.lat], zoom: Math.max(map.getZoom(), minZoom), duration: 500 })
}
