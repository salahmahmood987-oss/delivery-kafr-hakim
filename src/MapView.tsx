import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng, VehicleType } from './types'
import { DEFAULT_CENTER } from './geo'

export type MapMode = 'pickup' | 'destination' | 'view'

/** (v33-هـ) نقطة كابتن على الخريطة — LatLng + نوع المركبة اختياري
 *  (من غيره العلامة بتكون التوكتوك الافتراضي). */
export type MapDriverPoint = LatLng & { vehicleType?: VehicleType }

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
  /** (v46) مفتاح بيتغيّر كل مرة المتابعة بتتفعّل من جديد (إعادة تمركز /
   *  بقى متاح) — عشان الخريطة تركّز من أول وجديد على زوم الشارع. */
  followKey?: number
  /** (v46) الكابتن سحب الخريطة بإيده — المتابعة بتوقف لحد ما يدوس إعادة تمركز. */
  onUserPan?: () => void
  /** (v46) الخريطة جاهزة — الأب بياخد نسخة L.Map عشان إعادة التمركز. */
  onMapReady?: (map: L.Map) => void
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

// (v55) نقطة الكابتن الافتراضية على خريطته هو — نقطة زرقا زي طلبات:
// هالة فاتحة + نقطة زرقا صلبة بحافة بيضا، من غير أي سهم أو أيقونة مركبة.
// السهم الأزرق (v53) بيظهر بس لما الملاحة شغالة (driverAsArrow).
function driverDotIcon(): L.DivIcon {
  return L.divIcon({
    className: 'toktok-pin',
    html: `<svg width="56" height="56" viewBox="0 0 56 56" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,.35))"><circle cx="28" cy="28" r="26" fill="#2563eb" fill-opacity="0.16"/><circle cx="28" cy="28" r="13" fill="#2563eb" stroke="#fff" stroke-width="3"/></svg>`,
    iconSize: [56, 56],
    iconAnchor: [28, 28],
  })
}

/** (v55) منطقة حمرا (hot zone) — سداسي على خريطة الكابتن في مكان فيه
 *  طلبات أكتر؛ level 1 خفيف، 2 متوسط، 3 غامق. */
export interface HotZone { lat: number; lng: number; level: 1 | 2 | 3 }

/** (v55) رؤوس سداسي منتظم حوالين نقطة — نص قطر 450م تقريباً، زي طلبات.
 *  interactive: false في الرسم نفسه، فمبيحجبش الضغط على الخريطة. */
function hexagonPoints(lat: number, lng: number, radiusM: number): L.LatLngExpression[] {
  const pts: L.LatLngExpression[] = []
  const dLat = radiusM / 111320
  const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180))
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k
    pts.push([lat + dLat * Math.sin(a), lng + dLng * Math.cos(a)])
  }
  return pts
}

const HOT_ZONE_STYLE: Record<1 | 2 | 3, L.PolylineOptions> = {
  // (v57) أحمر أوضح بكتير من v55 — التدقيق قال السداسيات كانت وردي
  // باهت (fillOpacity 0.18/0.35/0.55) ومبتتقراش حمرا. دلوقتي تعبئة
  // أغمق وأقوى عشان السداسي يتقرأ أحمر واضح على الخريطة.
  1: { color: '#b91c1c', weight: 1.5, opacity: 0.7, fillColor: '#dc2626', fillOpacity: 0.35 },
  2: { color: '#b91c1c', weight: 1.5, opacity: 0.8, fillColor: '#dc2626', fillOpacity: 0.5 },
  3: { color: '#991b1b', weight: 2, opacity: 0.9, fillColor: '#b91c1c', fillOpacity: 0.7 },
}

// (v53) سهم اتجاه الكابتن على خريطته هو — سهم أزرق لوحده على الخريطة،
// من غير أي دايرة أو خلفية حواليه (قبل كده كان جوّه شارة كحلية دائرية).
// بيدور مع اتجاه سيره (0 = شمال = فوق)، وحافّته البيضا بتفصله عن خط
// الملاحة الأزرق والشوارع. من غير اتجاه (واقف أو أول قراءة) بيفضل
// محايد مشير لفوق — مفيش رجوع للأيقونة أبداً.
function driverArrowIcon(heading: number | null): L.DivIcon {
  const rot = heading ?? 0
  return L.divIcon({
    className: 'toktok-pin',
    html: `<svg width="46" height="46" viewBox="0 0 24 24" style="transform:rotate(${rot}deg);filter:drop-shadow(0 2px 4px rgba(15,23,42,.45))"><path d="M12 2 L19 20 L12 16 L5 20 Z" fill="#1d4ed8" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    iconSize: [46, 46],
    iconAnchor: [23, 23],
  })
}

// (v53) نقطة العميل على أي خريطة — شخص أزرق (silhouette: راس + كتفين)
// بدل الدبوس الأخضر. الحافة البيضا بتفصله عن الخريطة.
function customerIcon(): L.DivIcon {
  return L.divIcon({
    className: 'toktok-pin',
    html: `<svg width="40" height="48" viewBox="0 0 24 28" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,.4))"><circle cx="12" cy="6.5" r="5" fill="#2563eb" stroke="#fff" stroke-width="1.5"/><path d="M2.5 28 C2.5 19.5 7 15 12 15 C17 15 21.5 19.5 21.5 28 Z" fill="#2563eb" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    iconSize: [40, 48],
    iconAnchor: [20, 46],
  })
}

// (v53) نقطة المطعم على أي خريطة — دبوس برتقالي دافي جوّاه غطا طبق
// (cloche) أبيض، عشان يتميّز عن العميل الأزرق والكابتن. اللون الدافي
// ميتتلخبطش مع الأزرق.
function restaurantIcon(): L.DivIcon {
  return L.divIcon({
    className: 'toktok-pin',
    html: `<svg width="36" height="48" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="#ea580c" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="6" fill="#fff"/><path d="M8.3 12.5 a3.7 3.7 0 0 1 7.4 0 Z" fill="#ea580c"/><circle cx="12" cy="8.2" r="0.9" fill="#ea580c"/><path d="M7.2 14 h9.6" stroke="#ea580c" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    iconSize: [36, 48],
    iconAnchor: [18, 46],
  })
}

// (v53) نوع نقطة الركوب/الوجهة — عشان الأيقونة الصح تظهر حسب معناها في
// كل شاشة: العميل شخص أزرق، المطعم دبوس برتقالي بغطا طبق، وغير كده
// الدبوس الأخضر/الأحمر زي ما هو (محل، وجهة مشوار، دبوس عنوان).
export type MapPointKind = 'customer' | 'restaurant' | 'pin'

function pickupIconFor(kind: MapPointKind): L.DivIcon {
  if (kind === 'customer') return customerIcon()
  if (kind === 'restaurant') return restaurantIcon()
  return pinIcon('#16a34a')
}

function destinationIconFor(kind: MapPointKind): L.DivIcon {
  if (kind === 'customer') return customerIcon()
  if (kind === 'restaurant') return restaurantIcon()
  return pinIcon('#dc2626')
}


// دبوس خريطة عصري على شكل قطرة — بدون إيموجي
function pinIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: 'toktok-pin',
    html: `<svg width="36" height="48" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="${color}" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`,
    iconSize: [36, 48],
    iconAnchor: [18, 46],
  })
}

// (v33-هـ) علامة الكابتن على الخريطة حسب نوع المركبة — شارة دائرية
// كحلية بنفس ستايل الشارة القديمة، والرمز جواها inline-SVG (مش ملف
// صورة — عشان مفيش حاجة تعتمد على asset ممكن يضيع في البناء):
// توكتوك (3 عجلات) أو موتوسيكل (عجلتين). الدبوس الأخضر/الأحمر زي ما هو.
function vehicleIcon(vehicleType?: VehicleType): L.DivIcon {
  const isMoto = vehicleType === 'motorcycle'
  const glyph = isMoto
    ? '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M5.5 17 9 9h5l4.5 8"/><path d="M14 9 12 6h3"/><path d="M9 9 7 6.5"/></svg>'
    : '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16V9a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v7"/><path d="M14 9h3l3 3v4"/><path d="M3 16h18"/><circle cx="7" cy="18" r="1.8"/><circle cx="12" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>'
  return L.divIcon({
    className: 'toktok-pin',
    html: `<div style="width:52px;height:52px;border-radius:50%;background:#0f172a;border:3px solid #fff;box-shadow:0 4px 12px rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;">${glyph}</div>`,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
  })
}

export default function MapView({
  pickup,
  destination,
  pickupKind = 'pin',
  destinationKind = 'pin',
  driver,
  drivers = [],
  pickMode,
  onPick,
  height = 300,
  route = null,
  followDriver,
  followKey = 0,
  onUserPan,
  onMapReady,
  driverHeading,
  driverAsArrow = false,
  driverAsDot = false,
  hotZones,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef<L.Marker[]>([])
  const routeLayerRef = useRef<L.Polyline | null>(null)
  const onPickRef = useRef(onPick)
  onPickRef.current = onPick
  const pickModeRef = useRef(pickMode)
  pickModeRef.current = pickMode
  /** (v41) حالة بلاطات الخريطة — Leaflet بيبدأ بحاوية رمادية فاضية
   *  والبلاطات بتيجي بعدها؛ لو البلاطات بطيئة أو فشلت (حصل مرتين في
   *  مراجعات v39/v40: الخريطة رمادية من غير بلاطات) مكنش فيه لا
   *  مؤشر تحميل ولا إعادة محاولة. السيرفر نفسه سليم (server.arcgisonline.com
   *  — Esri World Street Map، بيرد 200) — المشكلة في التحميل البطيء/
   *  الفاشل في متصفح الاختبار، فالحل مؤشر + إعادة محاولة، مش تغيير
   *  مصدر البلاطات ولا إعادة تصميم الخريطة. */
  const [tiles, setTiles] = useState<'loading' | 'ready' | 'failed'>('loading')
  const tileLayerRef = useRef<L.TileLayer | null>(null)
  const tilesLoadedRef = useRef(false)
  const tileRetryRef = useRef(0)
  const tileTimerRef = useRef<number | null>(null)
  /** (v59) طبقة الخريطة — شوارع (Esri، الافتراضي) أو قمر صناعي
   *  (Esri World Imagery + طبقة أسماء شفافة فوقها). الاختيار
   *  بيتحفظ على الجهاز فبيفضل زي ما هو بين الخرايط والفتحات. */
  const [basemap, setBasemap] = useState<'street' | 'satellite'>(() => {
    try {
      return localStorage.getItem('otlobna-basemap') === 'satellite' ? 'satellite' : 'street'
    } catch {
      return 'street'
    }
  })
  const refLayerRef = useRef<L.TileLayer | null>(null)
  /** (v59) معالجات تحميل/فشل البلاطات — مشتركة بين طبقتي الشوارع
   *  والقمر الصناعي (نفس المنطق اللي كان جوّه إفكت الفتح). */
  const attachTileHandlers = (layer: L.TileLayer) => {
    layer.on('tileload', () => {
      if (tilesLoadedRef.current) return
      tilesLoadedRef.current = true
      if (tileTimerRef.current) {
        window.clearTimeout(tileTimerRef.current)
        tileTimerRef.current = null
      }
      setTiles('ready')
    })
    layer.on('tileerror', () => {
      // بلاطة فشلت — إعادة محاولة تلقائية واحدة بعد ثانيتين (بحد
      // أقصى محاولتين)، وبعدها المؤقت بيحوّل الحالة لـ «فشلت» لو
      // مفيش ولا بلاطة تحملت لحد 10 ثواني من الفتح.
      if (tilesLoadedRef.current || tileRetryRef.current >= 2) return
      tileRetryRef.current += 1
      window.setTimeout(() => {
        if (mapRef.current) tileLayerRef.current?.redraw()
      }, 2000)
    })
  }
  /** (v46) كولباكات الأب في refs — عشان الـ effects متعيدش الربط مع كل ريندر. */
  const onUserPanRef = useRef(onUserPan)
  onUserPanRef.current = onUserPan
  const onMapReadyRef = useRef(onMapReady)
  onMapReadyRef.current = onMapReady
  /** (v46) هل المتابعة ركّزت على الكابتن مرة واحدة على الأقل من ساعة
   *  ما اتفعّلت — أول تمركزة بزوم الشارع، وبعدها pan بس. */
  const followedRef = useRef(false)

  /** (v41) إعادة تحميل بلاطات الخريطة يدوياً بعد فشل — من زرار
   *  «إعادة تحميل الخريطة» اللي بيظهر لما مفيش ولا بلاطة تحمل. */
  const retryTiles = () => {
    tilesLoadedRef.current = false
    tileRetryRef.current = 0
    setTiles('loading')
    tileLayerRef.current?.redraw()
    if (tileTimerRef.current) window.clearTimeout(tileTimerRef.current)
    tileTimerRef.current = window.setTimeout(() => {
      if (!tilesLoadedRef.current) setTiles('failed')
    }, 10000)
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current).setView(DEFAULT_CENTER, 14)
    // (v59) طبقات البلاطات (شوارع/قمر صناعي) بيتملكها إفكت الطبقة
    // اللي تحت — بيشتغل على الفتح وعند كل تبديل.
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pickModeRef.current !== 'view') {
        onPickRef.current(e.latlng.lat, e.latlng.lng)
      }
    })
    // (v46) سحب الكابتن للخريطة بإيده بيوقف المتابعة — 'dragstart' بيتفعل
    // من السحب اليدوي بس، مش من setView/panTo البرمجي.
    map.on('dragstart', () => {
      onUserPanRef.current?.()
    })
    mapRef.current = map
    onMapReadyRef.current?.(map)
    return () => {
      if (tileTimerRef.current) {
        window.clearTimeout(tileTimerRef.current)
        tileTimerRef.current = null
      }
      tileLayerRef.current = null
      refLayerRef.current = null
      tileRetryRef.current = 0
      map.remove()
      mapRef.current = null
    }
  }, [])

  /** (v59) تبديل طبقة الخريطة — شوارع أو قمر صناعي. بيشتغل على الفتح
   *  وعند كل تبديل: بيشيل الطبقة القديمة، ويبني الجديدة بنفس معالجات
   *  التحميل/الفشل، ولو قمر صناعي بيضيف طبقة الأسماء الشفافة
   *  (Esri Reference — أسماء أماكن وطرق وحدود؛ مش مضمون فيها اسم
   *  كل مدرسة ولا رقم كل عمارة). ترتيب الإحداثيات في كل روابط
   *  Esri دي {z}/{y}/{x} (y قبل x) — زي خريطة الشوارع. */
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (tileLayerRef.current) { tileLayerRef.current.remove(); tileLayerRef.current = null }
    if (refLayerRef.current) { refLayerRef.current.remove(); refLayerRef.current = null }
    tilesLoadedRef.current = false
    tileRetryRef.current = 0
    setTiles('loading')
    if (tileTimerRef.current) window.clearTimeout(tileTimerRef.current)
    tileTimerRef.current = window.setTimeout(() => {
      if (!tilesLoadedRef.current) setTiles('failed')
    }, 10000)
    const layer = L.tileLayer(
      basemap === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution:
          basemap === 'satellite'
            ? 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
            : 'Tiles © Esri — Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), MapmyIndia, © OpenStreetMap contributors, and the GIS User Community',
        maxZoom: 19,
      },
    )
    attachTileHandlers(layer)
    tileLayerRef.current = layer
    layer.addTo(map)
    if (basemap === 'satellite') {
      const ref = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
        attribution: '© Esri, HERE, Garmin, OpenStreetMap contributors',
        maxZoom: 19,
      })
      refLayerRef.current = ref
      ref.addTo(map)
    }
    return () => {
      if (tileTimerRef.current) { window.clearTimeout(tileTimerRef.current); tileTimerRef.current = null }
    }
  }, [basemap])

  // (v58) الخريطة بتفضل رمادية لما حجم حاويتها يتغيّر (شيت طلب بيتفتح،
  // دخول/خروج وضع الخريطة الكاملة) من غير ما Leaflet يعرف — البلاطات
  // مبتترسمش لحد تفاعل إضافي (تدقيق v57). ResizeObserver بيبلّغ
  // Leaflet بالمقاس الجديد فوراً، وتغيير الارتفاع والتركيب المتأخر
  // ليهم invalidateSize صريح.
  useEffect(() => {
    const map = mapRef.current
    const el = containerRef.current
    if (!map || !el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => { map.invalidateSize() })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    mapRef.current?.invalidateSize()
  }, [height])
  useEffect(() => {
    const t = window.setTimeout(() => { mapRef.current?.invalidateSize() }, 350)
    return () => window.clearTimeout(t)
  }, [])

  // العلامات بس — من غير أي تحريك للخريطة (التحريك في الـ effects اللي تحت،
  // كل واحد لحالته). (v46) علامة الكابتن نفسه سهم اتجاه لما driverAsArrow،
  // وأيقونة مركبة في أي خريطة تانية — الكباتن التانيين أيقونات دايماً.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    if (pickup) {
      markersRef.current.push(
        L.marker([pickup.lat, pickup.lng], { icon: pickupIconFor(pickupKind) })
          .addTo(map)
          .bindPopup(`نقطة الركوب: ${pickup.label}`),
      )
    }
    if (destination) {
      markersRef.current.push(
        L.marker([destination.lat, destination.lng], {
          icon: destinationIconFor(destinationKind),
        })
          .addTo(map)
          .bindPopup(`الوجهة: ${destination.label}`),
      )
    }
    if (driver) {
      markersRef.current.push(
        L.marker([driver.lat, driver.lng], { icon: driverAsArrow ? driverArrowIcon(driverHeading ?? null) : driverAsDot ? driverDotIcon() : vehicleIcon(driver.vehicleType) })
          .addTo(map)
          .bindPopup(`الكابتن: ${driver.label}`),
      )
    }
    drivers.forEach((d) => {
      markersRef.current.push(
        L.marker([d.lat, d.lng], { icon: vehicleIcon(d.vehicleType) })
          .addTo(map)
          .bindPopup(`الكابتن: ${d.label}`),
      )
    })
  }, [pickup, destination, pickupKind, destinationKind, driver, drivers, driverHeading, driverAsArrow, driverAsDot])

  /** (v55) المناطق الحمرا — طبقة لوحدها (مش مع العلامات) عشان إعادة
   *  رسم العلامات متمسحهاش، وinteractive: false عشان متمنعش الضغط
   *  على الخريطة ولا تفتح popup. */
  const zonesLayerRef = useRef<L.Polygon[]>([])
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    zonesLayerRef.current.forEach((p) => p.remove())
    zonesLayerRef.current = []
    if (!hotZones) return
    hotZones.forEach((z) => {
      zonesLayerRef.current.push(
        L.polygon(hexagonPoints(z.lat, z.lng, 450), { ...HOT_ZONE_STYLE[z.level], interactive: false }).addTo(map),
      )
    })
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
  // الكاملة بيغيّر مقاس الحاوية (45vh ←→ 100dvh)، وLeaflet لازم يعرف
  // المقاس الجديد (invalidateSize) قبل ما يعيد ضبط الحدود على الطريق،
  // وإلا البلاطات بتفضل على المقاس القديم والطريق بيطلع برّه الشاشة.
  useEffect(() => {
    if (followDriver === undefined) return
    const map = mapRef.current
    if (!map || !route || route.length < 2) return
    map.invalidateSize()
    const points: L.LatLngExpression[] = route.map((p) => [p.lat, p.lng] as L.LatLngExpression)
    if (pickup) points.push([pickup.lat, pickup.lng])
    if (destination) points.push([destination.lat, destination.lng])
    map.fitBounds(L.latLngBounds(points).pad(0.25))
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
      map.setView([driver.lat, driver.lng], z >= 15 ? z : 16)
      followedRef.current = true
      return
    }
    map.panTo([driver.lat, driver.lng], { animate: true })
  }, [driver, followDriver, route, followKey])

  // السلوك القديم — أي خريطة مش خريطة كابتن (عميل/مطعم/إدمن): حدود
  // الخريطة بتتظبط على النقاط مع كل تغيير (زي ما كان بالظبط).
  useEffect(() => {
    if (followDriver !== undefined) return
    const map = mapRef.current
    if (!map) return
    const points: L.LatLngExpression[] = []
    if (pickup) points.push([pickup.lat, pickup.lng])
    if (destination) points.push([destination.lat, destination.lng])
    if (driver) points.push([driver.lat, driver.lng])
    drivers.forEach((d) => points.push([d.lat, d.lng]))
    if (route && route.length > 1) {
      route.forEach((p) => points.push([p.lat, p.lng]))
    }
    if (points.length > 1) map.fitBounds(L.latLngBounds(points).pad(0.25))
    else if (points.length === 1) map.setView(points[0], 15)
  }, [pickup, destination, driver, drivers, route, followDriver])

  // (v32) خط سير الملاحة — بولي لاين أزرق بيتشال لما الملاحة تقف
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (routeLayerRef.current) {
      routeLayerRef.current.remove()
      routeLayerRef.current = null
    }
    if (route && route.length > 1) {
      routeLayerRef.current = L.polyline(
        route.map((p) => [p.lat, p.lng] as L.LatLngExpression),
        { color: '#2563eb', weight: 5, opacity: 0.9 },
      ).addTo(map)
    }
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
      {tiles !== 'ready' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'rgba(248,250,252,.92)', borderRadius: 12, zIndex: 500, textAlign: 'center', padding: 12 }}>
          {tiles === 'loading' ? (
            <span className="muted">🗺️ جارٍ تحميل الخريطة…</span>
          ) : (
            <>
              <span className="muted">الخريطة مش راضية تتحمل — تحقق من النت ودوس إعادة المحاولة 🔄</span>
              <button type="button" className="btn small" onClick={retryTiles}>إعادة تحميل الخريطة 🔄</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
