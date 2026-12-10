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
  /** (v33) مدة الطريق كلها بالثواني (من OSRM) — 0 لو مش متوفرة.
   *  بتتستخدم للوقت المتوقع في الشيت بدل الخط المستقيم. */
  durationS: number
}

export interface NextManeuver {
  arrow: string
  text: string
  /** المسافة بالمتر لحد المناورة الجاية */
  distM: number
  /** المسافة المتبقية بالمتر لحد الهدف */
  remainingM: number
  arrived: boolean
  /** (v33-د) الكابتن ماشي عكس اتجاه الطريق أو المناورة الجاية وراه —
   *  يعتبر خارج الطريق ويستدعي إعادة توجيه. */
  offRoute: boolean
}

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving'

/** (v89) مهلة جلب خط السير — كانت 8 ثواني فكانت بتموت على شبكة
 *  الموبايل الضعيفة قبل ما OSRM يرد (السيرفر نفسه سليم: 200 في
 *  ~1.1 ثانية من شبكة سريعة)؛ 20 ثانية عشان الجلب يكمل. */
export const OSRM_TIMEOUT_MS = 20000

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
    const timer = setTimeout(() => ctrl.abort(), OSRM_TIMEOUT_MS)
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
    return {
      points,
      steps,
      totalM: typeof route.distance === 'number' ? route.distance : 0,
      durationS: typeof route.duration === 'number' ? route.duration : 0,
    }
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

/** (v33-د) اتجاه السير بالدرجات (0 = شمال) بين نقطتين. */
export function bearingDeg(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180
  const la2 = (b.lat * Math.PI) / 180
  const y = Math.sin(dLng) * Math.cos(la2)
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLng)
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
}

/** (v33-د) أصغر فرق زاوي بالدرجات بين اتجاهين (0-180). */
function angleDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

/** (v33-د) أقرب مسافة بالمتر من نقطة للبولي لاين — مسافة عمودية للقطع
 *  (مش للرؤوس بس) على إسقاط محلي بالمتر حوالين النقطة. */
export function distanceToPolylineM(points: { lat: number; lng: number }[], pos: { lat: number; lng: number }): number {
  if (points.length === 0) return Infinity
  const kx = 111320 * Math.cos((pos.lat * Math.PI) / 180)
  const ky = 110540
  const toXY = (p: { lat: number; lng: number }) => ({ x: (p.lng - pos.lng) * kx, y: (p.lat - pos.lat) * ky })
  let best = Infinity
  for (let i = 0; i < points.length - 1; i++) {
    const a = toXY(points[i])
    const b = toXY(points[i + 1])
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    let t = len2 === 0 ? 0 : (-(a.x * dx) - a.y * dy) / len2
    t = Math.max(0, Math.min(1, t))
    const cx = a.x + t * dx
    const cy = a.y + t * dy
    best = Math.min(best, Math.hypot(cx, cy))
  }
  const last = toXY(points[points.length - 1])
  best = Math.min(best, Math.hypot(last.x, last.y))
  return best
}

/** المناورة الجاية من موقع الكابتن الحي — null لو مفيش طريق/خطوات.
 *  (v33-د) headingDeg = اتجاه سير الكابتن (آخر نقطتين GPS)؛ لو موجود:
 *  ماشي عكس اتجاه الطريق، أو المناورة الجاية وراه → offRoute: true. */
export function nextManeuver(
  route: NavRoute,
  pos: { lat: number; lng: number },
  headingDeg?: number | null,
): NextManeuver | null {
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
  // (v33-د) خارج الطريق حسب اتجاه السير — بس برّه منطقة الوصول (80 متر)،
  // وبحارس 20 متر لنقطة المناورة (الاتجاه ليها من قريب مش دقيق).
  let offRoute = false
  if (headingDeg != null && remainingM > 80) {
    const aheadIdx = Math.min(nearIdx + 3, route.points.length - 1)
    const behindIdx = Math.max(nearIdx - 3, 0)
    if (aheadIdx !== behindIdx) {
      const routeBearing = bearingDeg(route.points[behindIdx], route.points[aheadIdx])
      if (angleDiffDeg(headingDeg, routeBearing) > 90) offRoute = true
    }
    if (!offRoute && nextStep) {
      const manPoint = route.points[nextStep.startIdx]
      if (haversineM(pos, manPoint) > 20) {
        const toMan = bearingDeg(pos, manPoint)
        if (angleDiffDeg(headingDeg, toMan) > 90) offRoute = true
      }
    }
  }
  // قرب الوصول: مفيش خطوة بعد الحالية، أو الخطوة الجاية هي الوصول
  if (!nextStep || nextStep.type === 'arrive') {
    if (remainingM <= 80) {
      return { arrow: '🏁', text: 'وصلت لوجهتك', distM: remainingM, remainingM, arrived: true, offRoute: false }
    }
    return { arrow: '⬆️', text: 'كمّل على طول', distM: remainingM, remainingM, arrived: false, offRoute }
  }
  const distToEnd = pathLengthM(route.points, nearIdx, curStep.endIdx)
  const m = maneuverArabic(nextStep)
  const text = nextStep.name ? `${m.verb} — ${nextStep.name}` : m.verb
  return { arrow: m.arrow, text, distM: distToEnd, remainingM, arrived: false, offRoute }
}

/** تنسيق مسافة للافتة: أقل من 15 متر «الآن»، أقل من كيلو بالمتر، غير كده بالكيلو.
 *  من غير «بعد» — اللي بيعرض يضيفها هو («بعد 250 متر» / «باقي 2.3 كم»). */
export function formatNavDistance(m: number): string {
  if (m < 15) return 'الآن'
  if (m < 1000) return `${Math.round(m)} متر`
  const km = (m / 1000).toFixed(1).replace(/\.0$/, '')
  return `${km} كم`
}

/** (v46) أرقام الملاحة المعروضة (المتبقي + المسافة للمناورة) بعد التنعيم —
 *  شاشة الكابتن مبتعرضش الخام أبداً، عشان الوقت والمسافة مايتنططوش
 *  مع كل اهتزازة GPS. */
export interface NavDisplay {
  remainingM: number
  distM: number
}

export interface NavDisplayState {
  shown: NavDisplay | null
  pending: { value: NavDisplay; since: number } | null
}

// ---------------------------------------------------------------------------
//  هدف «اتجه للموقع» (v73) — نافذة الاختيار (خريطة التطبيق / خريطة
//  خارجية) بتتوجه لنفس الهدف اللي الملاحة الداخلية بتتوجه له:
//  طلبات المطاعم: المطعم قبل الاستلام، العميل بعد الاستلام.
//  المشاوير/الطلب الخاص: نقطة الركوب قبل الوصول، الوجهة بعد الوصول.
//  null = الهدف مفيهوش إحداثيات (الخيار الخارجي بيتقفل بملحوظة،
//  وخريطة التطبيق بتتصرف زي دلوقتي).
// ---------------------------------------------------------------------------

export interface NavChooserTarget {
  kind: 'restaurant' | 'customer' | 'pickup' | 'destination'
  label: string
  lat: number
  lng: number
}

export function navChooserTargetForOrder(
  o: { status: string; addressLat: number | null; addressLng: number | null; address: string },
  rest: { lat: number | null; lng: number | null; name: string } | null,
): NavChooserTarget | null {
  if (o.status === 'picked_up') {
    if (o.addressLat == null || o.addressLng == null) return null
    return { kind: 'customer', label: o.address, lat: o.addressLat, lng: o.addressLng }
  }
  if (!rest || rest.lat == null || rest.lng == null) return null
  return { kind: 'restaurant', label: rest.name, lat: rest.lat, lng: rest.lng }
}

export function navChooserTargetForRide(
  ride: { pickup: { lat: number; lng: number; label: string }; destination: { lat: number; lng: number; label: string } },
  driverArrived: boolean,
): NavChooserTarget {
  const dest = driverArrived ? ride.destination : ride.pickup
  return { kind: driverArrived ? 'destination' : 'pickup', label: dest.label, lat: dest.lat, lng: dest.lng }
}

/** (v46) قرار تحديث الأرقام المعروضة — دالة نقية (ليها اختبارات في
 *  nav.test.ts). القاعدة:
 *  - مفيش خام (null) → امسح المعروض.
 *  - أول قيمة → اعرضها فوراً.
 *  - وصول (أو قرب وصول ≤ 80 متر، أو المناورة «الآن» < 15 متر) → فوراً.
 *  - فرق صغير (< 100 متر في أي من الرقمين) → خلّي المعروض زي ما هو.
 *  - فرق حقيقي (≥ 100 متر) → مرشّح: لازم يثبت على نفس القيمة ~5 ثواني
 *    (قراءتين GPS متتاليتين) قبل ما يتبنّى — التنطيطة اللحظية بتموت هنا.
 *  - while driving the remaining distance falls ~35 m per GPS tick,
 *    so the shown value advances in ~100 m steps every ~15-20 s: live,
 *    but never flickering. */
export function nextNavDisplay(
  prev: NavDisplayState,
  raw: NavDisplay | null,
  now: number,
  arrived: boolean,
): NavDisplayState {
  if (!raw) return { shown: null, pending: null }
  const { shown, pending } = prev
  if (!shown) return { shown: raw, pending: null }
  if (arrived || raw.remainingM <= 80 || raw.distM < 15) return { shown: raw, pending: null }
  const close = (a: number, b: number) => Math.abs(a - b) < 100
  if (close(raw.remainingM, shown.remainingM) && close(raw.distM, shown.distM)) {
    return { shown, pending: null }
  }
  if (!pending || !close(raw.remainingM, pending.value.remainingM) || !close(raw.distM, pending.value.distM)) {
    return { shown, pending: { value: raw, since: now } }
  }
  if (now - pending.since >= 5000) return { shown: raw, pending: null }
  return { shown, pending }
}
