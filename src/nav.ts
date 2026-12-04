/**
 * (v32) الملاحة جوه التطبيق للكابتن — خط السير + المناورة الجاية.
 *
 * خدمة الطرق: OSRM العام (router.project-osrm.org) — مجاني، من غير
 * مفتاح، ومناسب لخريطة OSM اللي التطبيق مبني عليها. أي فشل (مفيش نت،
 * الخدمة ردت بخطأ، مفيش طريق) بيرجع null بصمت — الملاحة بتختفي
 * وزراري خرائط جوجل (v18) بيفضلوا هما الطريق. مفيش أي مودال أو كراش.
 */

export interface NavStep {
  name: string
  type: string
  modifier: string | null
  /** طول الخطوة بالمتر (من OSRM) */
  distanceM: number
  /** أول وآخر نقطة في الخطوة — فهارس جوه مصفوفة نقاط الطريق الكاملة */
  startIdx: number
  endIdx: number
}

export interface NavRoute {
  points: { lat: number; lng: number }[]
  steps: NavStep[]
  /** طول الطريق كله بالمتر (من OSRM) */
  totalM: number
}

export interface NextManeuver {
  arrow: string
  text: string
  /** المسافة بالمتر لحد المناورة الجاية */
  distM: number
  /** المسافة المتبقية بالمتر لحد الهدف */
  remainingM: number
  arrived: boolean
}

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving'

function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180
  const la2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

function sameCoord(a: [number, number], b: [number, number]): boolean {
  return Math.abs(a[0] - b[0]) < 1e-5 && Math.abs(a[1] - b[1]) < 1e-5
}

/** جلب طريق من نقطة لنقطة — null بصمت على أي فشل. */
export async function fetchOsrmRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): Promise<NavRoute | null> {
  const url =
    `${OSRM_BASE}/${from.lng},${from.lat};${to.lng},${to.lat}` +
    '?overview=full&geometries=geojson&steps=true'
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    let res: Response
    try {
      res = await fetch(url, { signal: ctrl.signal })
    } finally {
      clearTimeout(timer)
    }
    if (!res.ok) return null
    const data = await res.json()
    const route = data?.routes?.[0]
    const coords: [number, number][] | undefined = route?.geometry?.coordinates
    if (!route || !Array.isArray(coords) || coords.length < 2) return null
    const points = coords.map(([lng, lat]) => ({ lat, lng }))
    const rawSteps: unknown[] = route.legs?.[0]?.steps ?? []
    const steps: NavStep[] = []
    let prevEnd = 0
    for (const raw of rawSteps) {
      const s = raw as {
        name?: unknown
        maneuver?: { type?: unknown; modifier?: unknown }
        distance?: unknown
        geometry?: { coordinates?: [number, number][] }
      }
      const geom = s.geometry?.coordinates ?? []
      let startIdx = prevEnd
      let endIdx = prevEnd
      if (geom.length > 0) {
        const si = points.findIndex((p) => sameCoord([p.lng, p.lat], geom[0]))
        const ei = points.findIndex((p) => sameCoord([p.lng, p.lat], geom[geom.length - 1]))
        if (si >= 0) startIdx = si
        if (ei >= 0) endIdx = ei
      }
      if (endIdx < startIdx) endIdx = startIdx
      prevEnd = endIdx
      steps.push({
        name: typeof s.name === 'string' ? s.name : '',
        type: typeof s.maneuver?.type === 'string' ? s.maneuver.type : '',
        modifier: typeof s.maneuver?.modifier === 'string' ? s.maneuver.modifier : null,
        distanceM: typeof s.distance === 'number' ? s.distance : 0,
        startIdx,
        endIdx,
      })
    }
    return { points, steps, totalM: typeof route.distance === 'number' ? route.distance : 0 }
  } catch {
    return null
  }
}

/** أقرب نقطة في الطريق لموقع الكابتن (مسح هافرساين على رؤوس الخط). */
function nearestRouteIndex(points: { lat: number; lng: number }[], pos: { lat: number; lng: number }): number {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < points.length; i++) {
    const d = haversineM(pos, points[i])
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

/** طول الخط بالمتر بين فهرسين (مجموع أطوال القطع). */
function pathLengthM(points: { lat: number; lng: number }[], fromIdx: number, toIdx: number): number {
  let total = 0
  for (let i = Math.max(0, fromIdx); i < Math.min(toIdx, points.length - 1); i++) {
    total += haversineM(points[i], points[i + 1])
  }
  return total
}

function maneuverArabic(step: NavStep): { arrow: string; verb: string } {
  const mod = step.modifier ?? ''
  switch (step.type) {
    case 'depart':
      return { arrow: '▶️', verb: 'ابدأ الطريق' }
    case 'arrive':
      return { arrow: '🏁', verb: 'وصلت لوجهتك' }
    case 'roundabout':
    case 'rotary':
      return { arrow: '🔄', verb: 'ادخل الدوار' }
    case 'exit roundabout':
    case 'exit rotary':
      return { arrow: '🔄', verb: 'اخرج من الدوار' }
    case 'merge':
      return { arrow: '⬆️', verb: 'اندمج في الطريق' }
    case 'fork':
      return { arrow: '⬆️', verb: 'تفرّع' }
    case 'on ramp':
      return { arrow: '⬆️', verb: 'اصعد الطريق' }
    case 'off ramp':
      return { arrow: '⬇️', verb: 'انزل من الطريق' }
    case 'end of road':
      return { arrow: '⬆️', verb: 'استمر لآخر الطريق' }
    case 'turn':
      if (mod === 'uturn') return { arrow: '↩️', verb: 'ارجع من نفس الطريق' }
      if (mod === 'sharp left') return { arrow: '↩️', verb: 'انعطف يسارًا بشدة' }
      if (mod === 'sharp right') return { arrow: '↪️', verb: 'انعطف يمينًا بشدة' }
      if (mod === 'slight left') return { arrow: '⬅️', verb: 'انعطف يسارًا قليلاً' }
      if (mod === 'slight right') return { arrow: '➡️', verb: 'انعطف يمينًا قليلاً' }
      if (mod === 'left') return { arrow: '⬅️', verb: 'انعطف يسارًا' }
      if (mod === 'right') return { arrow: '➡️', verb: 'انعطف يمينًا' }
      return { arrow: '⬆️', verb: 'استمر للأمام' }
    case 'continue':
    case 'new name':
    default:
      return { arrow: '⬆️', verb: 'استمر للأمام' }
  }
}

/** المناورة الجاية من موقع الكابتن الحي — null لو مفيش طريق/خطوات. */
export function nextManeuver(route: NavRoute, pos: { lat: number; lng: number }): NextManeuver | null {
  if (route.points.length < 2 || route.steps.length === 0) return null
  const nearIdx = nearestRouteIndex(route.points, pos)
  const remainingM = Math.max(0, route.totalM - pathLengthM(route.points, 0, nearIdx))
  // الخطوة الحالية = آخر خطوة بدايتها ورا الكابتن أو عنده
  let cur = 0
  route.steps.forEach((s, i) => {
    if (s.startIdx <= nearIdx) cur = i
  })
  const curStep = route.steps[cur]
  const nextStep = route.steps[cur + 1] ?? null
  // قرب الوصول: مفيش خطوة بعد الحالية، أو الخطوة الجاية هي الوصول
  if (!nextStep || nextStep.type === 'arrive') {
    if (remainingM <= 80) {
      return { arrow: '🏁', text: 'وصلت لوجهتك', distM: remainingM, remainingM, arrived: true }
    }
    return { arrow: '⬆️', text: 'كمّل على طول', distM: remainingM, remainingM, arrived: false }
  }
  const distToEnd = pathLengthM(route.points, nearIdx, curStep.endIdx)
  const m = maneuverArabic(nextStep)
  const text = nextStep.name ? `${m.verb} — ${nextStep.name}` : m.verb
  return { arrow: m.arrow, text, distM: distToEnd, remainingM, arrived: false }
}

/** تنسيق مسافة للافتة: أقل من 15 متر «الآن»، أقل من كيلو بالمتر، غير كده بالكيلو.
 *  من غير «بعد» — اللي بيعرض يضيفها هو («بعد 250 متر» / «باقي 2.3 كم»). */
export function formatNavDistance(m: number): string {
  if (m < 15) return 'الآن'
  if (m < 1000) return `${Math.round(m)} متر`
  const km = (m / 1000).toFixed(1).replace(/\.0$/, '')
  return `${km} كم`
}
