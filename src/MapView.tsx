import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
/** (v62) ملف عامل MapLibre — **السبب الجذري لعطل تحميل الخريطة في
 *  v61**: Vite مبيصدرّهوش تلقائياً لأن MapLibre بيبني رابطه ديناميكياً
 *  (`new URL(`./${name}`, import.meta.url)`) فالتحليل الستاتيكي
 *  مبيشوفوش والملف مبيوصلش لـ dist إطلاقاً. رابط العامل كان بيرجع
 *  index.html (SPA fallback، HTTP 200 بمحتوى HTML) فالعامل مبيشتغلش
 *  وبلاطات الـ vector مبتتفكّش أبداً — فحدث `load` مبيتفعلش والحجاب
 *  الأبيض بيفضل للأبد (رغم إن الستايل والـ raster بيحمّلوا).
 *  الحل: استيراد العامل بـ `?url` عشان Vite يصدّره كأصل، وتثبيت
 *  رابطه بـ setWorkerUrl قبل إنشاء أي خريطة. */
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
maplibregl.setWorkerUrl(maplibreWorkerUrl)
import type { FeatureCollection } from 'geojson'
import type { LatLng, VehicleType } from './types'
import { DEFAULT_CENTER } from './geo'

export type MapMode = 'pickup' | 'destination' | 'view'

/** (v33-هـ) نقطة كابتن على الخريطة — LatLng + نوع المركبة اختياري
 *  (من غيره العلامة بتكون التوكتوك الافتراضي). */
export type MapDriverPoint = LatLng & { vehicleType?: VehicleType }

/** (v61) مقبض الخريطة اللي الأب بيتحكم بيه من برّه MapView —
 *  بدل L.Map: نفس التلات دوال اللي App.tsx بيستخدمها بس
 *  (إعادة تمركز + قراءة الزوم + إعادة رسم بعد تغيير المقاس). */
export interface MapHandle {
  setView: (latlng: [number, number], zoom: number) => void
  getZoom: () => number
  invalidateSize: () => void
}

interface MapViewProps {
  pickup: LatLng | null
  destination: LatLng | null
  /** (v53) نوع نقطة الركوب — العميل شخص أزرق، المطعم دبوس برتقالي،
   *  وغير كده الدبوس الأخضر زي ما هو. */
  pickupKind?: MapPointKind
  /** (v53) نوع الوجهة — نفس الأنواع؛ الافتراضي الدبوس الأحمر. */
  destinationKind?: MapPointKind
  driver: MapDriverPoint | null
  /** كباتن تانيين على الخريطة (العميل يشوف الكباتن المتاحين حواليه) */
  drivers?: MapDriverPoint[]
  /** (v68) علامات مخصصة للمناديب على خريطة المتابعة — HTML جاهز
   *  (صورة البروفايل أو دايرة ملونة بالأحرف + لون الحالة)؛ label للـ popup.
   *  (v88) code = كود المندوب — مع onDriverMarkerClick الدوس على علامته
   *  بيفتح كارت بياناته من غير popup. */
  driverMarkers?: Array<{ lat: number; lng: number; html: string; label: string; code?: string }>
  /** (v88) الدوس على علامة مندوب في خريطة المتابعة — بينادي بالكود. */
  onDriverMarkerClick?: (code: string) => void
  /** أي نقطة يتم تحديدها بالضغط على الخريطة */
  pickMode: MapMode
  onPick: (lat: number, lng: number) => void
  /** ارتفاع الخريطة (بكسل أو vh) — الخرائط الرئيسية (hero) بتكون أطول */
  height?: number | string
  /** (v32) خط سير الملاحة — بولي لاين أزرق؛ null يعني مفيش ملاحة */
  route?: { lat: number; lng: number }[] | null
  /** (v46) وضع المتابعة — خريطة الكابتن بس: الخريطة بتفضل مركّزة على
   *  موقعه وهو ماشي. undefined يعني السلوك القديم (fitBounds على النقاط). */
  followDriver?: boolean
  /** (v96) حشوة علوية لضبط الحدود (بكسل) — لما فيه شريحة/بانر فوق
   *  الخريطة (شريحة ETA في خريطة تتبع الطلب)، الدبابيس اللي قرب
   *  الحد الشمالي كانت بتتغطى بالشريحة عند الزوم الافتراضي؛
   *  الافتراضي 50 زي قبل كده. */
  fitTopPadding?: number
  /** (v46) مفتاح بيتغيّر كل مرة المتابعة بتتفعّل من جديد (إعادة تمركز /
   *  بقى متاح) — عشان الخريطة تركّز من أول وجديد على زوم الشارع. */
  followKey?: number
  /** (v46) الكابتن سحب الخريطة بإيده — المتابعة بتوقف لحد ما يدوس إعادة تمركز. */
  onUserPan?: () => void
  /** (v46) الخريطة جاهزة — الأب بياخد مقبض MapHandle عشان إعادة التمركز. */
  onMapReady?: (map: MapHandle) => void
  /** (v46) اتجاه سير الكابتن بالدرجات (0 = شمال) — لسهم علامته هو. */
  driverHeading?: number | null
  /** (v46) علامة الكابتن نفسه = سهم اتجاه بس، من غير أيقونة مركبة —
   *  دي خريطة الكابتن هو (الرئيسية + خرائط رحلاته). خريطة العميل
   *  والأدمن بتفضل أيقونات المركبات زي ما هي (من غير الخاصية دي).
   *  (v55) قرار صلاح: السهم بس لما الملاحة شغالة؛ غير كده النقطة
   *  الزرقا (driverAsDot) — من غير الخاصيتين أيقونة المركبة. */
  driverAsArrow?: boolean
  /** (v55) مكان الكابتن نقطة زرقا (الافتراضي على خريطته) — شوف driverAsArrow. */
  driverAsDot?: boolean
  /** (v55) مناطق حمرا على الخريطة — سداسيات؛ الكابتن بس. */
  hotZones?: HotZone[]
}

/** (v61) ستايل الشوارع — OpenFreeMap liberty (vector، مجاني، من غير
 *  مفتاح ولا حساب): فيه طبقة مباني 3D جاهزة (building-3d،
 *  fill-extrusion بارتفاعات حقيقية من render_height) فالمباني بتطلع
 *  مجسّمة لوحدها أول ما الـ pitch يبقى أكبر من صفر. */
const STREET_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'

/** (v61) ستايل القمر الصناعي — مبني يدوياً: صور Esri World Imagery
 *  (raster) + طبقة أسماء Esri Reference الشفافة فوقها (نفس اللي كان
 *  في v59) + نفس بلاطات OpenFreeMap الـ vector للمباني الـ 3D بس.
 *  ترتيب الإحداثيات في روابط Esri {z}/{y}/{x} (y قبل x) — MapLibre
 *  بيبدّل {x} بالعمود و{y} بالصف، فالرابط زي ما هو بيوصل صح. */
const SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  name: 'Otlobna Satellite',
  sources: {
    'esri-imagery': {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    },
    'esri-reference': {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri, HERE, Garmin, OpenStreetMap contributors',
    },
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution: '© OpenMapTiles © OpenStreetMap contributors',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#0b1526' } },
    { id: 'esri-imagery', type: 'raster', source: 'esri-imagery' },
    {
      id: 'building-3d',
      type: 'fill-extrusion',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 14,
      filter: ['!', ['has', 'hide_3d']],
      paint: {
        'fill-extrusion-color': '#cbd5e1',
        'fill-extrusion-height': ['get', 'render_height'],
        'fill-extrusion-base': ['get', 'render_min_height'],
        'fill-extrusion-opacity': 0.55,
      },
    },
    { id: 'esri-reference', type: 'raster', source: 'esri-reference' },
  ],
}

/** (v61) زاوية الميل الافتراضية — 40°: بتبيّن المباني مجسّمة بوضوح
 *  من غير ما تخفي الشوارع ولا العلامات. البوصلة المدمجة في زرار
 *  الزوم متشالة عمداً (showCompass: false) عشان ضغطتها بترجّع
 *  الـ pitch لصفر وتخفي الـ 3D؛ زرار 🧭 بتاع التطبيق هو اللي
 *  بيعيد التمركز. */
const DEFAULT_PITCH = 40

/** (v65) كشف الـ WebGL البرمجي (SwiftShader/llvmpipe) — مرة واحدة في
 *  الجلسة (نتيجة متخزّنة): في متصفح بلا GPU حقيقي (زي متصفح التدقيق
 *  السحابي) رسم MapLibre بالـ pitch والمباني 3D بيشبّع الـ main thread
 *  وبيجمّد دوسات الواجهة. على موبايل حقيقي (GPU هاردوير) الدالة
 *  بترجع false فمفيش أي تغيير في الخريطة. أي فشل في الكشف بيفترض
 *  GPU حقيقي (fail-open للـ 3D الكامل). */
let softwareWebglCache: boolean | null = null
function isSoftwareWebGL(): boolean {
  if (softwareWebglCache !== null) return softwareWebglCache
  let software = false
  try {
    const canvas = document.createElement('canvas')
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '') : ''
      software = /swiftshader|llvmpipe|software|basic render|mesa/i.test(renderer)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch {
    /* كشف فشل — افترض GPU حقيقي */
  }
  softwareWebglCache = software
  return software
}

/** (v65) مراقب مهام طويلة (longtask) للتشخيص — بيسجّل في الكونسول
 *  أي مهمة على الـ main thread أطول من 50ms (زي تجميد الواجهة اللي
 *  شافه المدقق بعد Reload). مرة واحدة في الجلسة، وبيتجاهل
 *  المتصفحات اللي مبتدعمش النوع ده. تشخيص بس — مفيش أي أثر على
 *  الواجهة. */
let longTaskObserverStarted = false
function startLongTaskObserver() {
  if (longTaskObserverStarted) return
  longTaskObserverStarted = true
  try {
    if (typeof PerformanceObserver === 'undefined') return
    const supported = (PerformanceObserver as unknown as { supportedEntryTypes?: string[] }).supportedEntryTypes
    if (supported && !supported.includes('longtask')) return
    const po = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        // eslint-disable-next-line no-console
        console.warn('[map] long task', Math.round(entry.duration), 'ms')
      }
    })
    po.observe({ entryTypes: ['longtask'] })
  } catch {
    /* longtask غير مدعوم — تجاهل */
  }
}

// (v55) نقطة الكابتن الافتراضية على خريطته هو — نقطة زرقا زي طلبات:
// هالة فاتحة + نقطة زرقا صلبة بحافة بيضا، من غير أي سهم أو أيقونة مركبة.
// السهم الأزرق (v53) بيظهر بس لما الملاحة شغالة (driverAsArrow).
function driverDotHtml(): string {
  return `<svg width="56" height="56" viewBox="0 0 56 56" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,.35))"><circle cx="28" cy="28" r="26" fill="#2563eb" fill-opacity="0.16"/><circle cx="28" cy="28" r="13" fill="#2563eb" stroke="#fff" stroke-width="3"/></svg>`
}

/** (v55) منطقة حمرا (hot zone) — سداسي على خريطة الكابتن في مكان فيه
 *  طلبات أكتر؛ level 1 خفيف، 2 متوسط، 3 غامق. */
export interface HotZone { lat: number; lng: number; level: 1 | 2 | 3 }

/** (v55) حلقة سداسي منتظم حوالين نقطة — نص قطر 450م تقريباً، زي طلبات.
 *  إحداثيات GeoJSON [lng, lat] والحلقة مقفولة (أول نقطة = آخر نقطة). */
function hexagonRing(lat: number, lng: number, radiusM: number): [number, number][] {
  const dLat = radiusM / 111320
  const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180))
  const ring: [number, number][] = []
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k
    ring.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)])
  }
  ring.push(ring[0])
  return ring
}

const HOT_ZONE_STYLE: Record<1 | 2 | 3, { color: string; weight: number; opacity: number; fillColor: string; fillOpacity: number }> = {
  // (v57) أحمر أوضح بكتير من v55 — التدقيق قال السداسيات كانت وردي
  // باهت (fillOpacity 0.18/0.35/0.55) ومبتتقراش حمرا. دلوقتي تعبئة
  // أغمق وأقوى عشان السداسي يتقرأ أحمر واضح على الخريطة.
  1: { color: '#b91c1c', weight: 1.5, opacity: 0.7, fillColor: '#dc2626', fillOpacity: 0.35 },
  2: { color: '#b91c1c', weight: 1.5, opacity: 0.8, fillColor: '#dc2626', fillOpacity: 0.5 },
  3: { color: '#991b1b', weight: 2, opacity: 0.9, fillColor: '#b91c1c', fillOpacity: 0.7 },
}

function hotZonesGeoJSON(zones: HotZone[] | undefined): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: (zones ?? []).map((z) => ({
      type: 'Feature',
      properties: { level: z.level },
      geometry: { type: 'Polygon', coordinates: [hexagonRing(z.lat, z.lng, 450)] },
    })),
  }
}

function routeGeoJSON(route: { lat: number; lng: number }[] | null | undefined): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: (route ?? []).map((p) => [p.lng, p.lat] as [number, number]),
        },
      },
    ],
  }
}

// (v53) سهم اتجاه الكابتن على خريطته هو — سهم أزرق لوحده على الخريطة،
// من غير أي دايرة أو خلفية حواليه (قبل كده كان جوّه شارة كحلية دائرية).
// بيدور مع اتجاه سيره (0 = شمال = فوق)، وحافّته البيضا بتفصله عن خط
// الملاحة الأزرق والشوارع. من غير اتجاه (واقف أو أول قراءة) بيفضل
// محايد مشير لفوق — مفيش رجوع للأيقونة أبداً.
function driverArrowHtml(heading: number | null): string {
  const rot = heading ?? 0
  return `<svg width="46" height="46" viewBox="0 0 24 24" style="transform:rotate(${rot}deg);filter:drop-shadow(0 2px 4px rgba(15,23,42,.45))"><path d="M12 2 L19 20 L12 16 L5 20 Z" fill="#1d4ed8" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`
}

// (v53) نقطة العميل على أي خريطة — شخص أزرق (silhouette: راس + كتفين)
// بدل الدبوس الأخضر. الحافة البيضا بتفصله عن الخريطة.
function customerHtml(): string {
  return `<svg width="40" height="48" viewBox="0 0 24 28" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,.4))"><circle cx="12" cy="6.5" r="5" fill="#2563eb" stroke="#fff" stroke-width="1.5"/><path d="M2.5 28 C2.5 19.5 7 15 12 15 C17 15 21.5 19.5 21.5 28 Z" fill="#2563eb" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`
}

// (v53) نقطة المطعم على أي خريطة — دبوس برتقالي دافي جوّاه غطا طبق
// (cloche) أبيض، عشان يتميّز عن العميل الأزرق والكابتن. اللون الدافي
// ميتتلخبطش مع الأزرق.
function restaurantHtml(): string {
  return `<svg width="36" height="48" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="#ea580c" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="6" fill="#fff"/><path d="M8.3 12.5 a3.7 3.7 0 0 1 7.4 0 Z" fill="#ea580c"/><circle cx="12" cy="8.2" r="0.9" fill="#ea580c"/><path d="M7.2 14 h9.6" stroke="#ea580c" stroke-width="1.4" stroke-linecap="round"/></svg>`
}

// (v53) نوع نقطة الركوب/الوجهة — عشان الأيقونة الصح تظهر حسب معناها في
// كل شاشة: العميل شخص أزرق، المطعم دبوس برتقالي بغطا طبق، وغير كده
// الدبوس الأخضر/الأحمر زي ما هو (محل، وجهة مشوار، دبوس عنوان).
export type MapPointKind = 'customer' | 'restaurant' | 'pin'

function pickupHtmlFor(kind: MapPointKind): string {
  if (kind === 'customer') return customerHtml()
  if (kind === 'restaurant') return restaurantHtml()
  return pinHtml('#16a34a')
}

function destinationHtmlFor(kind: MapPointKind): string {
  if (kind === 'customer') return customerHtml()
  if (kind === 'restaurant') return restaurantHtml()
  return pinHtml('#dc2626')
}

// دبوس خريطة عصري على شكل قطرة — بدون إيموجي
function pinHtml(color: string): string {
  return `<svg width="36" height="48" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="${color}" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`
}

// (v33-هـ) علامة الكابتن على الخريطة حسب نوع المركبة — شارة دائرية
// كحلية بنفس ستايل الشارة القديمة، والرمز جواها inline-SVG (مش ملف
// صورة — عشان مفيش حاجة تعتمد على asset ممكن يضيع في البناء):
// توكتوك (3 عجلات) أو موتوسيكل (عجلتين). الدبوس الأخضر/الأحمر زي ما هو.
function vehicleHtml(vehicleType?: VehicleType): string {
  const isMoto = vehicleType === 'motorcycle'
  const glyph = isMoto
    ? '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M5.5 17 9 9h5l4.5 8"/><path d="M14 9 12 6h3"/><path d="M9 9 7 6.5"/></svg>'
    : '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16V9a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v7"/><path d="M14 9h3l3 3v4"/><path d="M3 16h18"/><circle cx="7" cy="18" r="1.8"/><circle cx="12" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>'
  return `<div style="width:52px;height:52px;border-radius:50%;background:#0f172a;border:3px solid #fff;box-shadow:0 4px 12px rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;">${glyph}</div>`
}

/** عنصر DOM لعلامة MapLibre — نفس الـ SVG اللي كان بيتعرض قبل كده؛
 *  الـ anchor بيحدد انهي نقطة في العنصر بتقعد على الإحداثي
 *  (الدبابيس من تحت، النقطة/السهم/المركبة من النص). */
function markerEl(html: string): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'toktok-pin'
  el.innerHTML = html
  return el
}

function boundsOf(points: { lat: number; lng: number }[]): [[number, number], [number, number]] {
  let minLng = Infinity
  let minLat = Infinity
  let maxLng = -Infinity
  let maxLat = -Infinity
  points.forEach((p) => {
    if (p.lng < minLng) minLng = p.lng
    if (p.lat < minLat) minLat = p.lat
    if (p.lng > maxLng) maxLng = p.lng
    if (p.lat > maxLat) maxLat = p.lat
  })
  return [[minLng, minLat], [maxLng, maxLat]]
}

export default function MapView({
  pickup,
  destination,
  pickupKind = 'pin',
  destinationKind = 'pin',
  driver,
  drivers = [],
  driverMarkers = [],
  onDriverMarkerClick,
  pickMode,
  onPick,
  height = 300,
  route = null,
  followDriver,
  followKey = 0,
  fitTopPadding = 50,
  onUserPan,
  onMapReady,
  driverHeading,
  driverAsArrow = false,
  driverAsDot = false,
  hotZones,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const onPickRef = useRef(onPick)
  onPickRef.current = onPick
  /** (v88) ref للدوس على علامة مندوب — عشان الـ effect ميعيدش رسم
   *  العلامات مع كل render (الكولباك inline وبيتغيّر هويته). */
  const onDriverMarkerClickRef = useRef(onDriverMarkerClick)
  onDriverMarkerClickRef.current = onDriverMarkerClick
  const pickModeRef = useRef(pickMode)
  pickModeRef.current = pickMode
  const routeRef = useRef(route)
  routeRef.current = route
  const hotZonesRef = useRef(hotZones)
  hotZonesRef.current = hotZones
  /** (v41) حالة بلاطات الخريطة — MapLibre بيبدأ بحاوية رمادية فاضية
   *  والبلاطات بتيجي بعدها؛ لو البلاطات بطيئة أو فشلت (حصل مرتين في
   *  مراجعات v39/v40: الخريطة رمادية من غير بلاطات) مكنش فيه لا
   *  مؤشر تحميل ولا إعادة محاولة. الحل مؤشر + إعادة محاولة، مش تغيير
   *  مصدر البلاطات ولا إعادة تصميم الخريطة. */
  const [tiles, setTiles] = useState<'loading' | 'ready' | 'failed'>('loading')
  const tilesLoadedRef = useRef(false)
  /** (v62) هل الستايل اتحمّل فعلاً — حارس احتياطي الـ render: قبل
   *  تحميل الستايل areTilesLoaded() بترجع true بالغلط (مفيش مصادر
   *  لسه)، فالاحتياطي ميتفعلش غير بعد style.load. */
  const styleLoadedRef = useRef(false)
  const tileRetryRef = useRef(0)
  const tileTimerRef = useRef<number | null>(null)
  /** (v59) طبقة الخريطة — شوارع (OpenFreeMap، الافتراضي) أو قمر صناعي
   *  (Esri World Imagery + طبقة أسماء شفافة فوقها + مباني 3D).
   *  الاختيار بيتحفظ على الجهاز فبيفضل زي ما هو بين الخرايط والفتحات. */
  const [basemap, setBasemap] = useState<'street' | 'satellite'>(() => {
    try {
      return localStorage.getItem('otlobna-basemap') === 'satellite' ? 'satellite' : 'street'
    } catch {
      return 'street'
    }
  })
  const basemapRef = useRef(basemap)
  basemapRef.current = basemap
  /** (v46) كولباكات الأب في refs — عشان الـ effects متعيدش الربط مع كل ريندر. */
  const onUserPanRef = useRef(onUserPan)
  onUserPanRef.current = onUserPan
  const onMapReadyRef = useRef(onMapReady)
  onMapReadyRef.current = onMapReady
  /** (v46) هل المتابعة ركّزت على الكابتن مرة واحدة على الأقل من ساعة
   *  ما اتفعّلت — أول تمركزة بزوم الشارع، وبعدها pan بس. */
  const followedRef = useRef(false)

  /** (v61) الستايل الحالي حسب الطبقة المختارة. */
  const currentStyle = (): string | maplibregl.StyleSpecification =>
    basemapRef.current === 'satellite' ? SATELLITE_STYLE : STREET_STYLE_URL

  /** (v62) سطر الحقوق يبدأ مطوياً — زر ⓘ صغير بس: MapLibre بيفتح
   *  السطر كامل افتراضياً (compact-show) فعلى الموبايل بيلف على
   *  سطرين/تلاتة وبيغطي على أزرار الخريطة (🎯/🧭 تحت يمين) زي ما
   *  الفيديو وضّح في v60. إزالة الكلاس دي بتطويه، وزرار ⓘ بيفضل
   *  يفتحه للي عايز يقراه. بتتنادى مع كل تحميل ستايل. */
  const collapseAttribution = () => {
    const map = mapRef.current
    map?.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
  }

  /** (v61) إعادة تحميل الستايل الحالي من جديد — بعد فشل بلاطات أو من
   *  زرار «إعادة تحميل الخريطة». setStyle بيشيل كل المصادر/الطبقات
   *  المخصصة، فمعالج style.load بيرجع يضيفها تاني بالبيانات الحالية. */
  const reloadStyle = () => {
    const map = mapRef.current
    if (!map) return
    map.setStyle(currentStyle())
  }

  const markTilesReady = () => {
    if (tilesLoadedRef.current) return
    tilesLoadedRef.current = true
    if (tileTimerRef.current) {
      window.clearTimeout(tileTimerRef.current)
      tileTimerRef.current = null
    }
    setTiles('ready')
  }

  const startTileTimer = () => {
    if (tileTimerRef.current) window.clearTimeout(tileTimerRef.current)
    tileTimerRef.current = window.setTimeout(() => {
      if (!tilesLoadedRef.current) setTiles('failed')
    }, 10000)
  }

  /** (v61) الطبقات المخصصة — بتتضاف (من جديد) مع كل تحميل ستايل:
   *  setStyle بيمسحها، فـ style.load هو المكان الصح لإرجاعها.
   *  - مباني 3D: ستايل liberty فيه building-3d أصلاً؛ دي نسخة
   *    احتياطية بس لو الستايل اتغيّر وشالها (بتتحط قبل أول طبقة رموز
   *    عشان الأسماء تفضل فوق المباني).
   *  - خط الملاحة + المناطق الحمرا: مصادر GeoJSON بطبقاتها. */
  const ensureCustomLayers = () => {
    const map = mapRef.current
    if (!map || !map.getStyle()) return
    // (v65) عرض برمجي (SwiftShader): طبقة المباني 3D بتتخطى —
    // الستايل نفسه (liberty أو القمر الصناعي) بيجيبها، فبتتشال
    // من الخريطة بعد كل تحميل ستايل، ومبتتضافش تاني.
    if (isSoftwareWebGL()) {
      if (map.getLayer('building-3d')) {
        try {
          map.removeLayer('building-3d')
        } catch {
          /* تجاهل */
        }
      }
    } else if (!map.getLayer('building-3d')) {
      const firstSymbol = map.getStyle().layers?.find((l) => l.type === 'symbol')
      try {
        map.addLayer(
          {
            id: 'building-3d',
            type: 'fill-extrusion',
            source: 'openmaptiles',
            'source-layer': 'building',
            minzoom: 14,
            filter: ['!', ['has', 'hide_3d']],
            paint: {
              'fill-extrusion-color': 'hsl(35,8%,85%)',
              'fill-extrusion-height': ['get', 'render_height'],
              'fill-extrusion-base': ['get', 'render_min_height'],
              'fill-extrusion-opacity': 0.8,
            },
          } as maplibregl.FillExtrusionLayerSpecification,
          firstSymbol?.id,
        )
      } catch {
        /* مصدر openmaptiles مش موجود في الستايل ده — تجاهل */
      }
    }
    // (v96) كل خطوة لوحدها ومحمية — لو addLayer رمى في النص (مثلاً
    // طبقة موجودة أصلاً بعد سباق إعادة تحميل ستايل)، المصدر ميفضلش
    // من غير طبقاته للأبد (حالة src=Y line=N اللي خلّت الخط الأزرق
    // يختفي خالص رغم إن بيانات المسار واصلة): كل خطوة بتتفحص
    // وتتضاف لوحدها، وفشل واحدة مبيوقفش الباقي.
    const safeGetSource = (id: string) => {
      try { return map.getSource(id) } catch { return undefined }
    }
    const safeGetLayer = (id: string) => {
      try { return map.getLayer(id) } catch { return undefined }
    }
    if (!safeGetSource('nav-route')) {
      try {
        map.addSource('nav-route', { type: 'geojson', data: routeGeoJSON(routeRef.current) })
      } catch {
        /* تجاهل — هيتعاد إنشاؤه في المرة الجاية */
      }
    }
    // (v95) كيس أبيض تحت الخط الأزرق — الخط بيبان على أي خلفية
    // (شوارع أو قمر صناعي) وعلى المباني الـ 3D.
    if (safeGetSource('nav-route') && !safeGetLayer('nav-route-casing')) {
      try {
        map.addLayer({
          id: 'nav-route-casing',
          type: 'line',
          source: 'nav-route',
          // (v96) line-cap/line-join خصائص LAYOUT مش paint — وجودهم في
          // paint كان بيخلّي التحقق من الستايل يرفض الطبقة بصمت من غير
          // أي استثناء (الخط الأزرق مظهرش أبدًا من v32 رغم وصول البيانات).
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#ffffff',
            'line-width': 9,
            'line-opacity': 0.95,
          },
        } as maplibregl.LineLayerSpecification)
      } catch {
        /* تجاهل — هيتعاد إنشاؤه في المرة الجاية */
      }
    }
    if (safeGetSource('nav-route') && !safeGetLayer('nav-route-line')) {
      try {
        map.addLayer({
          id: 'nav-route-line',
          type: 'line',
          source: 'nav-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#2563eb',
            'line-width': 6,
            'line-opacity': 0.95,
          },
        } as maplibregl.LineLayerSpecification)
      } catch {
        /* تجاهل — هيتعاد إنشاؤه في المرة الجاية */
      }
    }
    if (!safeGetSource('hot-zones')) {
      try {
        map.addSource('hot-zones', { type: 'geojson', data: hotZonesGeoJSON(hotZonesRef.current) })
      } catch {
        /* تجاهل — هيتعاد إنشاؤه في المرة الجاية */
      }
    }
    if (safeGetSource('hot-zones')) {
      ;([1, 2, 3] as const).forEach((level) => {
        const s = HOT_ZONE_STYLE[level]
        if (!safeGetLayer(`hot-zones-fill-${level}`)) {
          try {
            map.addLayer({
              id: `hot-zones-fill-${level}`,
              type: 'fill',
              source: 'hot-zones',
              filter: ['==', ['get', 'level'], level],
              paint: { 'fill-color': s.fillColor, 'fill-opacity': s.fillOpacity },
            } as maplibregl.FillLayerSpecification)
          } catch {
            /* تجاهل — هيتعاد إنشاؤه في المرة الجاية */
          }
        }
        if (!safeGetLayer(`hot-zones-line-${level}`)) {
          try {
            map.addLayer({
              id: `hot-zones-line-${level}`,
              type: 'line',
              source: 'hot-zones',
              filter: ['==', ['get', 'level'], level],
              paint: { 'line-color': s.color, 'line-width': s.weight, 'line-opacity': s.opacity },
            } as maplibregl.LineLayerSpecification)
          } catch {
            /* تجاهل — هيتعاد إنشاؤه في المرة الجاية */
          }
        }
      })
    }
  }

  // (v95) تطبيق بيانات خط الملاحة — بيصلّح نفسه لوحده: لو المصدر مش
  // موجود أصلاً والستايل متحمل، بيعيد إنشاء الطبقات الأول وبعدين يحط
  // البيانات. قبل كده كان بيتخطى بصمت لو الستايل لسه متحملش، ولو
  // تحميل الستايل فات من غير ما يرجّع الطبقات كان الخط بيضيع خالص
  // (الكارت الأسود شغال من بيانات التطبيق، والخط من الخريطة).
  // (v96) التأكد دايماً مش بس لما المصدر مش موجود: المصدر ممكن يبقى
  // موجود وطبقة الخط مفقودة (سباق إعادة تحميل ستايل — حالة src=Y
  // line=N)، فالطبقة المفقودة لازم ترجع حتى والمصدر موجود.
  const applyRouteData = () => {
    const map = mapRef.current
    if (!map) return
    try {
      if (map.getStyle()) ensureCustomLayers()
      const src = map.getSource('nav-route') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(routeGeoJSON(routeRef.current))
    } catch {
      /* تجاهل — هيتعاد تطبيقه مع style.load أو تغيير المسار */
    }
  }

  const applyHotZonesData = () => {
    const map = mapRef.current
    if (!map) return
    const src = map.getSource('hot-zones') as maplibregl.GeoJSONSource | undefined
    if (src) src.setData(hotZonesGeoJSON(hotZonesRef.current))
  }

  /** (v41) إعادة تحميل بلاطات الخريطة يدوياً بعد فشل — من زرار
   *  «إعادة تحميل الخريطة» اللي بيظهر لما مفيش ولا بلاطة تحمل. */
  const retryTiles = () => {
    tilesLoadedRef.current = false
    tileRetryRef.current = 0
    setTiles('loading')
    startTileTimer()
    reloadStyle()
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    // (v65) تشخيص المهام الطويلة + كشف الـ WebGL البرمجي قبل إنشاء
    // الخريطة — على موبايل حقيقي مفيش أي تغيير.
    startLongTaskObserver()
    const softwareWebgl = isSoftwareWebGL()
    // (v61) MapLibre بياخد [lng, lat] — DEFAULT_CENTER عندنا [lat, lng].
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: basemapRef.current === 'satellite' ? SATELLITE_STYLE : STREET_STYLE_URL,
      center: [DEFAULT_CENTER[1], DEFAULT_CENTER[0]],
      zoom: 14,
      // (v65) عرض برمجي بلا GPU: pitch صفر (من غير مباني 3D — شوف
      // ensureCustomLayers) عشان الرسم ميجمّدش الواجهة؛ على الموبايل
      // الـ pitch 40° زي ما هو.
      pitch: softwareWebgl ? 0 : DEFAULT_PITCH,
      maxZoom: 19,
      // (v62) الحقوق مطوية افتراضياً (compact) — السطر الكامل مبيغطيش
      // على أزرار الخريطة؛ التفاصيل في collapseAttribution.
      attributionControl: { compact: true },
    })
    // زراري زوم بس (من غير بوصلة — شوف DEFAULT_PITCH) فوق يسار الخريطة،
    // وزرار تبديل الطبقة تحتهم (top: 84px في الـ CSS).
    map.addControl(new maplibregl.NavigationControl({ showCompass: false, visualizePitch: false }), 'top-left')
    map.on('click', (e: maplibregl.MapMouseEvent) => {
      if (pickModeRef.current !== 'view') {
        onPickRef.current(e.lngLat.lat, e.lngLat.lng)
      }
    })
    // (v46) سحب الكابتن للخريطة بإيده بيوقف المتابعة — 'dragstart' بيتفعل
    // من السحب اليدوي بس، مش من التحريك البرمجي (jumpTo/panTo/fitBounds).
    map.on('dragstart', () => {
      onUserPanRef.current?.()
    })
    // (v61) الطبقات المخصصة بتتضاف مع كل تحميل ستايل (فتح + تبديل
    // طبقة + إعادة تحميل بعد فشل) — وبيانات الخط والمناطق بتتطبق تاني.
    map.on('style.load', () => {
      styleLoadedRef.current = true
      ensureCustomLayers()
      applyRouteData()
      applyHotZonesData()
      collapseAttribution()
    })
    // الخريطة جاهزة لما الستايل وبلاطاته الأولى يتحملوا ('load')؛
    // 'idle' احتياطي لو 'load' اتأخر — المحاولة الفاشلة بتتحول لـ
    // «فشلت» بالمؤقت (10 ثواني) زي قبل كده بالظبط.
    map.on('load', markTilesReady)
    map.on('load', collapseAttribution)
    map.on('idle', () => {
      if (!tilesLoadedRef.current && map.areTilesLoaded()) markTilesReady()
    })
    // (v62) احتياطي لو حدثا load/idle اتفاتوا (زي عطل v61): أول فريم
    // يترسم بعد تحميل الستايل وكل البلاطات فيه جاهزة/فاشلة بيعتبر
    // الخريطة جاهزة — من غيره أي خلل في أحداث التحميل كان بيسيب
    // الحجاب الأبيض للأبد. الحارس styleLoadedRef بيمنع إيجابية
    // كاذبة قبل تحميل الستايل (areTilesLoaded بتكون true بالغلط
    // ولسه مفيش مصادر).
    map.on('render', () => {
      if (!tilesLoadedRef.current && styleLoadedRef.current && map.areTilesLoaded()) markTilesReady()
    })
    map.on('error', (e) => {
      // بلاطة فشلت — إعادة تحميل الستايل تلقائياً بعد ثانيتين (بحد
      // أقصى محاولتين)، وبعدها المؤقت بيحوّل الحالة لـ «فشلت» لو
      // مفيش ولا بلاطة تحملت لحد 10 ثواني من الفتح.
      const failedTile = (e as unknown as { tile?: unknown }).tile !== undefined
      if (!failedTile || tilesLoadedRef.current || tileRetryRef.current >= 2) return
      tileRetryRef.current += 1
      window.setTimeout(() => {
        if (mapRef.current) reloadStyle()
      }, 2000)
    })
    startTileTimer()
    mapRef.current = map
    // (v61) مقبض الأب — App.tsx بيستخدم setView([lat, lng], zoom)
    // و getZoom و invalidateSize؛ هنا بيتنفذوا بـ jumpTo/getZoom/resize.
    const handle: MapHandle = {
      setView: (latlng, zoom) => {
        map.jumpTo({ center: [latlng[1], latlng[0]], zoom })
      },
      getZoom: () => map.getZoom(),
      invalidateSize: () => {
        map.resize()
      },
    }
    onMapReadyRef.current?.(handle)
    return () => {
      if (tileTimerRef.current) {
        window.clearTimeout(tileTimerRef.current)
        tileTimerRef.current = null
      }
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []
      tileRetryRef.current = 0
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** (v59→v61) تبديل طبقة الخريطة — شوارع أو قمر صناعي. الفتحة الأولى
   *  بتتخطى (الخريطة اتبنت بالطبقة الصح من الأول)؛ بعد كده كل تبديل
   *  بيعيد تحميل الستايل (والكاميرا — المركز والزوم والـ pitch —
   *  بتفضل زي ما هي). */
  const basemapFirstRef = useRef(true)
  useEffect(() => {
    if (basemapFirstRef.current) {
      basemapFirstRef.current = false
      return
    }
    const map = mapRef.current
    if (!map) return
    tilesLoadedRef.current = false
    tileRetryRef.current = 0
    setTiles('loading')
    startTileTimer()
    map.setStyle(currentStyle())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap])

  // (v58) الخريطة بتفضل رمادية لما حجم حاويتها يتغيّر (شيت طلب بيتفتح،
  // دخول/خروج وضع الخريطة الكاملة) من غير ما محرك الخريطة يعرف —
  // البلاطات مبتترسمش لحد تفاعل إضافي (تدقيق v57). ResizeObserver
  // بيبلّغ الخريطة بالمقاس الجديد فوراً، وتغيير الارتفاع والتركيب
  // المتأخر ليهم resize صريح.
  useEffect(() => {
    const map = mapRef.current
    const el = containerRef.current
    if (!map || !el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      map.resize()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    mapRef.current?.resize()
  }, [height])
  useEffect(() => {
    const t = window.setTimeout(() => {
      mapRef.current?.resize()
    }, 350)
    return () => window.clearTimeout(t)
  }, [])

  // العلامات بس — من غير أي تحريك للخريطة (التحريك في الـ effects اللي تحت،
  // كل واحد لحالته). (v46) علامة الكابتن نفسه سهم اتجاه لما driverAsArrow،
  // ونقطة زرقا لما driverAsDot، وأيقونة مركبة في أي خريطة تانية —
  // الكباتن التانيين أيقونات دايماً.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    const add = (lat: number, lng: number, html: string, anchor: maplibregl.MarkerOptions['anchor'], popupText: string, onClick?: () => void) => {
      const el = markerEl(html)
      const marker = new maplibregl.Marker({ element: el, anchor })
        .setLngLat([lng, lat])
      if (onClick) {
        // (v88) علامة مندوب دوسة — من غير popup نصي (عشان ميطلعش
        // واجهتين فوق بعض)، والدوسة بتنادي الكولباك بالكود.
        el.style.cursor = 'pointer'
        el.addEventListener('click', (e) => { e.stopPropagation(); onClick() })
      } else {
        marker.setPopup(new maplibregl.Popup({ offset: 25 }).setText(popupText))
      }
      marker.addTo(map)
      markersRef.current.push(marker)
    }
    if (pickup) {
      add(pickup.lat, pickup.lng, pickupHtmlFor(pickupKind), 'bottom', `نقطة الركوب: ${pickup.label}`)
    }
    if (destination) {
      add(destination.lat, destination.lng, destinationHtmlFor(destinationKind), 'bottom', `الوجهة: ${destination.label}`)
    }
    if (driver) {
      const html = driverAsArrow ? driverArrowHtml(driverHeading ?? null) : driverAsDot ? driverDotHtml() : vehicleHtml(driver.vehicleType)
      add(driver.lat, driver.lng, html, 'center', `الكابتن: ${driver.label}`)
    }
    drivers.forEach((d) => {
      add(d.lat, d.lng, vehicleHtml(d.vehicleType), 'center', `الكابتن: ${d.label}`)
    })
    driverMarkers.forEach((m) => {
      if (m.code && onDriverMarkerClickRef.current) {
        const code = m.code
        add(m.lat, m.lng, m.html, 'center', m.label, () => onDriverMarkerClickRef.current?.(code))
      } else {
        add(m.lat, m.lng, m.html, 'center', m.label)
      }
    })
  }, [pickup, destination, pickupKind, destinationKind, driver, drivers, driverMarkers, driverHeading, driverAsArrow, driverAsDot])

  /** (v55) المناطق الحمرا — مصدر GeoJSON لوحده (مش مع العلامات) عشان
   *  إعادة رسم العلامات متمسحهاش، والطبقات من غير أي معالج ضغط فمبتمنعش
   *  الضغط على الخريطة ولا بتفتح popup. */
  useEffect(() => {
    applyHotZonesData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotZones])

  // (v46) إعادة تفعيل المتابعة (إعادة تمركز / بقى متاح) بتصفّر «ركّزت مرة» —
  // لازم يتعلن قبل effect المتابعة عشان يتنفذ قبله في نفس الـ commit.
  useEffect(() => {
    followedRef.current = false
  }, [followKey])

  // (v46) خريطة الكابتن، وفيه طريق ملاحة نشط: حدود الخريطة = الطريق كله
  // (زي v32) — بس لما الطريق نفسه يتغيّر، مش مع كل تحديث GPS: قبل كده
  // الـ fitBounds كان بيتنفذ مع كل حركة للكابتن فالخريطة كانت بتقفز
  // وتعمل زوم من جديد كل 5 ثواني.
  // (v47) ارتفاع الخريطة في الـ deps برضه — دخول/خروج وضع الخريطة
  // الكاملة بيغيّر مقاس الحاوية (45vh ←→ 100dvh)، والخريطة لازم تعرف
  // المقاس الجديد (resize) قبل ما تعيد ضبط الحدود على الطريق،
  // وإلا البلاطات بتفضل على المقاس القديم والطريق بيطلع برّه الشاشة.
  useEffect(() => {
    if (followDriver === undefined) return
    const map = mapRef.current
    if (!map || !route || route.length < 2) return
    map.resize()
    const points: { lat: number; lng: number }[] = [...route]
    if (pickup) points.push(pickup)
    if (destination) points.push(destination)
    map.fitBounds(boundsOf(points), { padding: 50, duration: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, followDriver, height])

  // (v46) متابعة موقع الكابتن — من غير طريق نشط: الخريطة بتفضل مركّزة
  // عليه وهو ماشي (pan بس، من غير ما يلعب في الزوم). أول تمركزة بعد
  // التفعيل بزوم الشارع. لو فيه طريق نشط الـ effect ده مبيعملش حاجة —
  // حدود الطريق هي اللي سايدة، وزرار إعادة التمركز شغال على طول.
  useEffect(() => {
    if (!followDriver) return
    const map = mapRef.current
    if (!map || !driver || route) return
    if (!followedRef.current) {
      const z = map.getZoom()
      map.jumpTo({ center: [driver.lng, driver.lat], zoom: z >= 15 ? z : 16 })
      followedRef.current = true
      return
    }
    map.panTo([driver.lng, driver.lat])
  }, [driver, followDriver, route, followKey])

  // السلوك القديم — أي خريطة مش خريطة كابتن (عميل/مطعم/إدمن): حدود
  // الخريطة بتتظبط على النقاط مع كل تغيير (زي ما كان بالظبط).
  // (v96) زي نمط v47 في خريطة الكابتن: resize قبل الـ fit وارتفاع
  // الخريطة في الـ deps — الـ ResizeObserver بيظبط مقاس الكانفس بس
  // ومبيعِيدش ضبط الحدود، فلو الـ fit اتحسب والحاوية لسه بتستقر
  // (فتح كارت/شيت) الكاميرا بتفضل غلط للأبد والدبوس بيطلع في مكان
  // مختلف من مرة للتانية.
  useEffect(() => {
    if (followDriver !== undefined) return
    const map = mapRef.current
    if (!map) return
    const points: { lat: number; lng: number }[] = []
    if (pickup) points.push(pickup)
    if (destination) points.push(destination)
    if (driver) points.push(driver)
    drivers.forEach((d) => points.push(d))
    driverMarkers.forEach((m) => points.push(m))
    if (route && route.length > 1) {
      route.forEach((p) => points.push(p))
    }
    if (points.length > 1) {
      map.resize()
      map.fitBounds(boundsOf(points), { padding: { top: fitTopPadding, bottom: 50, left: 50, right: 50 }, duration: 0 })
    } else if (points.length === 1) map.jumpTo({ center: [points[0].lng, points[0].lat], zoom: 15 })
  }, [pickup, destination, driver, drivers, driverMarkers, route, followDriver, fitTopPadding, height])

  // (v32) خط سير الملاحة — خط أزرق بيتشال لما الملاحة تقف
  useEffect(() => {
    applyRouteData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])

  return (
    <div
      className="map-box"
      style={{ position: 'relative', height, width: '100%', borderRadius: 12, zIndex: 0 }}
    >
      <div ref={containerRef} style={{ height: '100%', width: '100%' }} />
      {/* (v59) زرار تبديل طبقة الخريطة — شوارع / قمر صناعي. فوق يسار
          الخريطة تحت أزرار الزوم، وفوق طبقة «جارٍ التحميل» (z 600)
          عشان يفضل قابل للدوس حتى والبلاطات لسه بتحمّل. */}
      <button
        type="button"
        className="kh-basemap-toggle"
        onClick={() => {
          const next = basemap === 'satellite' ? 'street' : 'satellite'
          setBasemap(next)
          try { localStorage.setItem('otlobna-basemap', next) } catch { /* تجاهل */ }
        }}
        aria-label={basemap === 'satellite' ? 'بدّل لخريطة الشوارع' : 'بدّل لصور القمر الصناعي'}
      >
        {basemap === 'satellite' ? '🗺️ شوارع' : '🛰️ قمر صناعي'}
      </button>
      {/* (v62) طبقة حالة التحميل — **مش بتمنع اللمس أبداً**: في v61
          الحجاب الأبيض (rgba .92 + inset 0) كان بيغطي الخريطة كلها
          وبيمنع أي تفاعل معها لما كشف التحميل يفشل — فعطل واحد في
          التحميل كان بيجمّد الخريطة والأزرار اللي عليها. دلوقتي:
          - أثناء التحميل: سطر صغير بس (pointer-events: none) والخريطة
            تحته شغالة عادي (تتكبّر وتتسحب وتتداس).
          - عند الفشل فعلاً: كارت صغير في النص فيه رسالة الخطأ وزرار
            إعادة المحاولة (هو بس اللي بيستقبل اللمس) وباقي الخريطة
            شغالة حواليه. رسالة الخطأ كده بتظهر بس لو التحميل فشل
            فعلاً، ومفيش حالة تحميل بتجمّد الشاشة تاني. */}
      {tiles !== 'ready' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 500, textAlign: 'center', padding: 12, pointerEvents: 'none' }}>
          {tiles === 'loading' ? (
            <span className="muted" style={{ background: 'rgba(255,255,255,.88)', padding: '6px 12px', borderRadius: 999 }}>🗺️ جارٍ تحميل الخريطة…</span>
          ) : (
            <div style={{ pointerEvents: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, background: 'rgba(248,250,252,.95)', padding: 12, borderRadius: 12, boxShadow: '0 4px 16px rgba(15,23,42,.25)' }}>
              <span className="muted">الخريطة مش راضية تتحمل — تحقق من النت ودوس إعادة المحاولة 🔄</span>
              <button type="button" className="btn small" onClick={retryTiles}>إعادة تحميل الخريطة 🔄</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
