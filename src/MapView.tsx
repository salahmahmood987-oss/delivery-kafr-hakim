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
   *  والأدمن بتفضل أيقونات المركبات زي ما هي (من غير الخاصية دي). */
  driverAsArrow?: boolean
}

// (v46) سهم اتجاه الكابتن على خريطته هو — بدل أيقونة المركبة تماماً:
// شارة كحلية بنفس مقاس شارة المركبة، جواها سهم ملاحة كهرماني بيشير
// لاتجاه سيره وبيدور معاه (0 = شمال = فوق). من غير اتجاه (واقف أو
// أول قراءة) السهم بيفضل محايد مشير لفوق — مفيش رجوع للأيقونة أبداً.
function driverArrowIcon(heading: number | null): L.DivIcon {
  const rot = heading ?? 0
  return L.divIcon({
    className: 'toktok-pin',
    html: `<div style="width:52px;height:52px;border-radius:50%;background:#0f172a;border:3px solid #fff;box-shadow:0 4px 12px rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;"><svg width="30" height="30" viewBox="0 0 24 24" style="transform:rotate(${rot}deg)"><path d="M12 2 L19 20 L12 16 L5 20 Z" fill="#fbbf24"/></svg></div>`,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
  })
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
   *  مؤشر تحميل ولا إعادة محاولة. السيرفر نفسه سليم (tile.openstreetmap.org
   *  بيرد 200 في ~0.3 ثانية من هنا) — المشكلة في التحميل البطيء/
   *  الفاشل في متصفح الاختبار، فالحل مؤشر + إعادة محاولة، مش تغيير
   *  مصدر البلاطات ولا إعادة تصميم الخريطة. */
  const [tiles, setTiles] = useState<'loading' | 'ready' | 'failed'>('loading')
  const tileLayerRef = useRef<L.TileLayer | null>(null)
  const tilesLoadedRef = useRef(false)
  const tileRetryRef = useRef(0)
  const tileTimerRef = useRef<number | null>(null)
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
    const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    })
    tileLayerRef.current = layer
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
      // مفيش ولا بلاطة حملت لحد 10 ثواني من الفتح.
      if (tilesLoadedRef.current || tileRetryRef.current >= 2) return
      tileRetryRef.current += 1
      window.setTimeout(() => {
        if (mapRef.current) tileLayerRef.current?.redraw()
      }, 2000)
    })
    layer.addTo(map)
    tileTimerRef.current = window.setTimeout(() => {
      if (!tilesLoadedRef.current) setTiles('failed')
    }, 10000)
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
      tileRetryRef.current = 0
      map.remove()
      mapRef.current = null
    }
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
        L.marker([pickup.lat, pickup.lng], { icon: pinIcon('#16a34a') })
          .addTo(map)
          .bindPopup(`نقطة الركوب: ${pickup.label}`),
      )
    }
    if (destination) {
      markersRef.current.push(
        L.marker([destination.lat, destination.lng], {
          icon: pinIcon('#dc2626'),
        })
          .addTo(map)
          .bindPopup(`الوجهة: ${destination.label}`),
      )
    }
    if (driver) {
      markersRef.current.push(
        L.marker([driver.lat, driver.lng], { icon: driverAsArrow ? driverArrowIcon(driverHeading ?? null) : vehicleIcon(driver.vehicleType) })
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
  }, [pickup, destination, driver, drivers, driverHeading, driverAsArrow])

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
