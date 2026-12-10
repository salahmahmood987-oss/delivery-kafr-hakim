import { FARE_MAX, FARE_MIN, vehicleCanServe } from './types.ts'
import type { CaptainApplication, CourierApplication, DriverRole, ServiceKind, VehicleType, WorkMode } from './types.ts'

/** (v34) أجرة التوصيل من المسافة — مصدر واحد للحقيقة (single source of
 *  truth) لكل حسابات أجرة توصيل المطاعم: الكيلومتر الجزئي يتحسب كيلو
 *  كامل (3.2 كم = 4 كم)، والأجرة = القاعدة + سعر الكيلو × الكيلومترات،
 *  محدودة بين FARE_MIN وFARE_MAX. مثال: 15 + 5 × 19 كم = 110 جنيه.
 *  قبل v34 كان الشيت بيحسبها من حالة `destination` والطلب بيتسجّل من
 *  نفس الحالة قبل ما تتحدث — فالطلب اتسجّل 40 بدل 135. */
export function calcDeliveryFee(
  baseFee: number,
  perKm: number,
  distanceKmFloat: number,
): { km: number; fee: number } {
  const km = Math.max(0, Math.ceil(distanceKmFloat))
  const fee = Math.max(FARE_MIN, Math.min(FARE_MAX, baseFee + perKm * km))
  return { km, fee }
}

/** (v33) رقم طلب للعرض من رقم/معرّف — نفس بديل الشيت للطلبات القديمة
 *  (آخر 4 أرقام، زي 7551). كان في App.tsx على مستوى الموديول عشان
 *  يتنده من أي حتة من غير TDZ؛ اتنقل هنا في v34 عشان يتختبر. */
export function displayNoFor(orderNo: string | null | undefined, id: string): string {
  const d = (orderNo || '').replace(/\D/g, '') || (id || '').replace(/\D/g, '')
  return d.length > 4 ? d.slice(-4) : d || id
}

/** (v34) كود الشباك — آخر رقمين من رقم الطلب (زي 51 من 7551). */
export function pickupCodeFor(orderNo: string | null | undefined, id: string): string {
  const d = (orderNo || '').replace(/\D/g, '') || (id || '').replace(/\D/g, '')
  return d.length >= 2 ? d.slice(-2) : d
}

/** (v35) اسم الكابتن المعروض — الاسم الحقيقي لو موجود، وإلا «كابتن-XXXX»
 *  من آخر 4 أرقام من تليفونه. (اتنقل من App.tsx لمستوى الموديول هنا
 *  عشان يتنادى من أي مكان من غير TDZ — v30 علّمنا كده.) */
export function displayDriverName(d: {
  name?: string | null
  phone?: string | null
  code?: string
}): string {
  // (v36) الأسماء العامة («الكابتن»، «عميل»…) مش اسم حقيقي — طلب
  // RO-1795437067551 مخزّن فيه driverName = 'الكابتن' حرفياً، فكان
  // بيظهر «الكابتن: الكابتن—». أي اسم عام أو بادئة «الكابتن » بيتشالوا
  // وبنرجع لـ «كابتن-XXXX» من آخر 4 أرقام.
  const GENERIC_NAMES = new Set(['كابتن', 'الكابتن', 'عميل', 'العميل'])
  const raw = (d.name ?? '').trim()
  const n = raw.replace(/^الكابتن\s+/, '')
  if (n && !GENERIC_NAMES.has(n)) return n
  const digits = (d.phone ?? '').replace(/\D/g, '')
  if (digits.length >= 4) return `كابتن-${digits.slice(-4)}`
  if (d.code) return d.code
  return 'كابتن'
}

/** (v35) لقب الكابتن زي ما بيظهر للعميل: «الكابتن أحمد» لو الاسم حقيقي،
 *  و«كابتن-4683» لوحدها لو مفيش اسم (من غير تكرار «الكابتن كابتن-…»). */
export function driverTitle(d: {
  name?: string | null
  phone?: string | null
  code?: string
}): string {
  const n = displayDriverName(d)
  if (n === 'كابتن' || n.startsWith('كابتن-')) return n
  return `الكابتن ${n}`
}

/** (v41) كود الكابتن المعروض — الكود المخزّن لو موجود، وإلا مشتق من
 *  التليفون (D- + الأرقام، نفس driverCodeForPhone في store.ts) — سطر
 *  الكابتن في تفاصيل الطلب مينفعش يظهر بكود فاضي أبداً. مثال: طلب
 *  7551 مخزّن فيه driverName = 'الكابتن' حرفياً ومن غير كود، فكان
 *  السطر بيظهر «كابتن — —» رغم إن التليفون موجود. */
export function displayDriverCode(d: {
  code?: string | null
  phone?: string | null
}): string {
  const c = (d.code ?? '').trim()
  if (c) return c
  const digits = (d.phone ?? '').replace(/\D/g, '')
  if (digits.length >= 4) return `D-${digits}`
  return '—'
}

/** (v35) قيمة الدور من غير بادئة «الدور» — المستخدم بيكتب «الدور الأرضي»
 *  أحياناً (الـ placeholder بيقول كده) والبادئة بتتضاف وقت العرض،
 *  فكانت بتتكرر «الدور الدور الأرضي». (v36) بتتشال كل التكرارات
 *  («الدور الدور الأرضي» → «الأرضي») مش أول واحدة بس — القيم القديمة
 *  المخزنة فيها التكرار أصلاً. */
export function cleanFloorValue(floor: string): string {
  return floor.trim().replace(/^(الدور\s+)+/, '')
}

/** (v36) تنظيف عنوان مخزّن قديم وقت العرض — العناوين اللي اتحفظت قبل
 *  v35 فيها «الدور الدور الأرضي» جوه الـ label نفسه (من قبل ما
 *  cleanFloorValue يتوجد)، فأي عرض لعنوان مخزّن يعدّي من هنا. */
export function cleanAddressLabel(label: string): string {
  return label.replace(/الدور(\s+الدور)+/g, 'الدور').trim()
}

/** (v36) إزالة تكرار الاقتراحات — Nominatim بيرجّع نفس الشارع مرتين
 *  (سجلين مختلفين لنفس الاسم)، فالصفين بيبانوا متطابقين والعميل
 *  مبيعرفش يفرّق بينهم. نفس الاسم بعد التطبيع = اقتراح واحد. */
export function dedupeSuggestions<T extends { label: string }>(list: T[]): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const s of list) {
    const key = s.label.trim().replace(/\s+/g, ' ')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(s)
  }
  return out
}

/** (v37) أسماء الشهور بالعربي — لمنتقي شهر صفحة حسابات المطاعم. */
export const AR_MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

/** (v37) مفتاح الشهر المحلي «YYYY-MM» من timestamp — فلترة الحسابات
 *  بتاريخ الإنشاء بالتقويم المحلي (زي فلترة الإحصائيات). */
export function monthKeyOf(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** (v73) تاريخ «YYYY-MM-DD» بتوقيت القاهرة — مفتاح مستحق اليوم
 *  (courierDues). Intl بتوقيت Africa/Cairo عشان مفتاح اليوم يبقى
 *  ثابت مهما كانت منطقة جهاز الكابتن. */
export function cairoDateStr(ms: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms))
}

/** (v37) اسم الشهر بالعربي من مفتاحه — «2026-12» ← «ديسمبر 2026». */
export function monthLabelAr(key: string): string {
  const m = key.match(/^(\d{4})-(\d{2})$/)
  if (!m) return key
  const month = AR_MONTH_NAMES[Number(m[2]) - 1]
  if (!month) return key
  return `${month} ${m[1]}`
}

export interface AccountOrderLike {
  createdAt: number
  status: string
  foodTotal: number
  deliveryFee: number
  /** العمولة المخزّنة على الطلب وقت إنشائه (نفس اللي لوحة الإحصائيات
   *  بتجمعها) — لو مش موجودة بتتحسب من rate. */
  commission?: number | null
}

export interface RestaurantMonthTotals {
  /** كل أوردرات الشهر (بما فيها اللي لسه بيتجهز) */
  total: number
  delivered: number
  cancelled: number
  /** لسه شغالة (بيتجهز/جاهز/استلمها الكابتن) — بتتعدّ في الإجمالي بس من غير فلوس لحد ما تتوصل أو تتلغي */
  pending: number
  /** تمن الأكل للأوردرات اللي اتوصلت بس — دي اللي العمولة بتتحسب عليها */
  foodDelivered: number
  /** تمن الأكل للأوردرات الملغاة — معلومة بس، من غير عمولة */
  foodCancelled: number
  /** العمولة = مجموع commission المخزّنة للأوردرات اللي اتوصلت بس */
  commission: number
  /** أجرة التوصيل للأوردرات اللي اتوصلت — بتاعة الكباتن، معلومة بس */
  deliveryFees: number
}

/** (v38) عمولة المطاعم للأوردرات اللي اتوصلت بس — نفس القاعدة اللي
 *  صفحة الحسابات بتستخدمها، ومصدر واحد للحقيقة للوحة الإحصائيات
 *  والحسابات معاً. قبل كده الإحصائيات كانت بتجمع commission لكل
 *  الأوردرات مش الملغاة (بيتجهز/جاهز كمان) فكانت بتطلع 96 جنيه
 *  والحسابات 27 — نفس الأوردرات، رقمين مختلفين. rateOf بيرجع نسبة
 *  عمولة مطعم الطلب نفسه (عشان كل مطعم ليه نسبته) — وبتستخدم بس
 *  لما الطلب القديم مفيهوش commission مخزّنة. */
export function deliveredOrdersCommission<T extends AccountOrderLike>(orders: T[], rateOf: (o: T) => number): number {
  let total = 0
  for (const o of orders) {
    if (o.status !== 'delivered') continue
    // نفس تقريب restaurantCommissionFor (store.ts): قرشين.
    const stored = typeof o.commission === 'number' && Number.isFinite(o.commission) ? o.commission : null
    total += stored ?? Math.round((o.foodTotal || 0) * rateOf(o) * 100) / 100
  }
  return Math.round(total * 100) / 100
}

/** (v37) مجاميع حساب مطعم في شهر — من الأوردرات نفسها، من غير سكيما
 *  جديدة. الملغي بيتعدّ في العدد والقيمة بس بعمولة صفر، والطلبات اللي
 *  لسه شغالة (بيتجهز/جاهز/استلمها الكابتن) بتتعدّ في الإجمالي بس من
 *  غير فلوس لحد ما تتوصل أو تتلغي. */
export function restaurantMonthTotals(orders: AccountOrderLike[], rate: number): RestaurantMonthTotals {
  const t: RestaurantMonthTotals = { total: 0, delivered: 0, cancelled: 0, pending: 0, foodDelivered: 0, foodCancelled: 0, commission: 0, deliveryFees: 0 }
  for (const o of orders) {
    t.total++
    if (o.status === 'cancelled') {
      t.cancelled++
      t.foodCancelled += o.foodTotal || 0
      continue
    }
    if (o.status === 'delivered') {
      t.delivered++
      t.foodDelivered += o.foodTotal || 0
      t.deliveryFees += o.deliveryFee || 0
      continue
    }
    // أي حالة تانية (بيتجهز/جاهز/استلمها الكابتن) = لسه شغالة.
    t.pending++
  }
  // (v38) العمولة من نفس الدالة اللي الإحصائيات بتستخدمها — قاعدة واحدة.
  t.commission = deliveredOrdersCommission(orders, () => rate)
  return t
}

/** (v45) مبلغ الإرجاع — اللي الكابتن دفعه فعلاً للمطعم كاش لما استلم
 *  الطلب. (v73) طلبات النموذج الجديد: المندوب دفع 90% بس (عمولة
 *  مخصومة عند الاستلام) فالإرجاع 90% مش تمن الأكل الكامل؛ طلبات
 *  النموذج القديم: تمن الأكل الكامل زي قبل كده. لو الطلب متسجل عليه
 *  مبلغ إرجاع صريح بيتاخد، وإلا بيرجع اللي اتدفع فعلاً. أجرة التوصيل
 *  مش محسوبة أبداً — العميل مدفعش حاجة أصلاً (كاش عند الاستلام)،
 *  واللي بيرجع هو تمن الأكل بس. */
export function returnAmountFor(o: { foodTotal: number; returnAmount?: number | null; paidToRestaurant?: number | null }): number {
  if (typeof o.returnAmount === 'number' && Number.isFinite(o.returnAmount) && o.returnAmount > 0) return o.returnAmount
  if (typeof o.paidToRestaurant === 'number' && Number.isFinite(o.paidToRestaurant) && o.paidToRestaurant > 0) return o.paidToRestaurant
  return o.foodTotal || 0
}

// ---------------------------------------------------------------------------
//  خصم العمولة عند المطعم (v73) — المندوب بيدفع للمطعم 90% من تمن
//  الأكل كاش عند الاستلام، والعمولة (10%) + أجرة التوصيل بتتجمع عليه
//  مستحق يومي لصلاح (courierDues) بيسلّمه كاش آخر الشيفت.
//  القاعدة: تمن الأكل الكامل (قبل أي خصم) — نفس قاعدة العمولة القديمة
//  (عمولة المطعم كانت بتتحسب على تمن الأكل الكامل، والخصم صلاح
//  بيتحمّله) — فالمطعم بيصفّي نفس اللي كان بيصفيه قبل v73، والعميل
//  بيدفع نفس اللي كان بيدفعه، وكود الخصم مبيتغيرش. الفرق الوحيد:
//  العمولة بدل ما تتسجل على المطعم بتتخصم كاش عند الاستلام.
//  أمثلة: 100 → يدفع 90 وعمولة 10؛ 65 → يدفع 59 وعمولة 6؛ 170 → يدفع 153 وعمولة 17.
//  ملحوظة: على طلب فيه خصم، المندوب بيبقى معاه كاش أقل من المستحق
//  عليه بفرق الخصم — نفس العجز اللي كان موجود قبل v73 (كان بيدفع
//  تمن الأكل كامل وبيحصّل مخفّض)؛ AHLAN20 لسه متستخدمش ولا مرة.
// ---------------------------------------------------------------------------

/** اللي المندوب يدفعه للمطعم عند الاستلام — أقرب جنيه. */
export function payToRestaurantFor(foodTotal: number, rate: number = 0.1): number {
  return Math.round((foodTotal || 0) * (1 - rate))
}

/** عمولة الطلب اللي بتتخصم عند المطعم — الباقي من تمن الأكل بعد الدفع. */
export function commissionDeductedFor(foodTotal: number, rate: number = 0.1): number {
  return (foodTotal || 0) - payToRestaurantFor(foodTotal, rate)
}

/** هل الطلب ده من نموذج v73 (خصم العمولة عند المطعم)؟ طلبات قديمة
 *  من غير الحقل = النموذج القديم (عمولة على المطعم). */
export function isCourierDeductOrder(o: { commissionModel?: string | null }): boolean {
  return o.commissionModel === 'courier-deduct'
}

/** تمن الأكل اللي العميل بيتحاسب عليه فعلاً (بعد أي خصم) — أساس
 *  «حصّل من العميل». */
export function foodChargedFor(o: { foodTotal: number; discountEgp?: number | null }): number {
  return Math.max(0, (o.foodTotal || 0) - (o.discountEgp ?? 0))
}

export interface SupportMessageTicketRef {
  problemLabel: string
  orderNo: string | null
  orderId: string | null
  orderKind: 'ride' | 'restaurant' | null
}

// ---------------------------------------------------------------------------
//  أكواد الخصم (v39) — الخصم على تمن الأكل بس (أجرة التوصيل بتاعة
//  الكابتن مبتتخصمش)، وعمولة المطعم بتفضل على تمن الأكل الكامل
//  (صلاح بيتحمّل الخصم).
// ---------------------------------------------------------------------------

/** (v39) قيمة الخصم بالجنيه: min(تمن الأكل × النسبة%، السقف) —
 *  السقف null يعني من غير سقف. الخصم بيتقرّب لأقرب جنيه (الدفع كاش). */
export function calcPromoDiscount(
  foodTotal: number,
  discountPct: number,
  maxDiscountEgp: number | null,
): number {
  const raw = Math.round((foodTotal * discountPct) / 100)
  const capped = maxDiscountEgp != null ? Math.min(raw, maxDiscountEgp) : raw
  return Math.max(0, capped)
}

/** (v39) الإجمالي اللي العميل هيدفعه مع كود خصم: (الأكل − الخصم) + التوصيل.
 *  التوصيل برّه الخصم تماماً. */
export function promoTotalAfterDiscount(
  foodTotal: number,
  deliveryFee: number,
  discountEgp: number,
): number {
  return Math.max(0, foodTotal - discountEgp) + deliveryFee
}

// ---------------------------------------------------------------------------
//  تسعيرة توصيل المطاعم الثابتة (v68) — شرائح حسب المسافة من المطعم
//  للعميل، بدل 15 + 5/كم. أجرة الدليفري (طلب خاص) لسه على
//  calcDeliveryFee القديمة (15 + 5/كم).
// ---------------------------------------------------------------------------

export interface RestaurantFeeTiers {
  tier1Km: number
  tier1Fee: number
  tier2Km: number
  tier2Fee: number
  maxKm: number
  tier3Fee: number
  /** جنيه لكل كيلو فوق الشريحة التالتة (افتراضي 3) — اختياري عشان
   *  إعدادات قديمة من غيره تفضل شغالة. */
  extraPerKm?: number
  /** أقصى مسافة توصيل بالكيلومتر (افتراضي 15) — أكتر منها مفيش
   *  توصيل. اختياري لنفس السبب. */
  hardMaxKm?: number
}

export const DEFAULT_RESTAURANT_FEE_TIERS: RestaurantFeeTiers = {
  tier1Km: 5, tier1Fee: 20,
  tier2Km: 7, tier2Fee: 25,
  maxKm: 10, tier3Fee: 30,
  extraPerKm: 3, hardMaxKm: 15,
}

/** (v68) أجرة توصيل مطعم من المسافة — بالكيلومتر الحقيقي مش المقرب
 *  (5 كم ومتر = 25 مش 20): ≤ tier1Km → tier1Fee، ≤ tier2Km →
 *  tier2Fee، ≤ maxKm → tier3Fee، فوق maxKm لحد hardMaxKm → tier3Fee
 *  + extraPerKm لكل كيلو فوق maxKm (الكيلو الجزئي بيتحسب كيلو كامل
 *  زي الدليفري — 10.5 كم = 33، 12 كم = 36، 15 كم = 45)، أكتر من
 *  hardMaxKm → blocked (مفيش توصيل). km المقرب بيتعرض بس. */
export function calcRestaurantDeliveryFee(
  distanceKmFloat: number,
  tiers: RestaurantFeeTiers = DEFAULT_RESTAURANT_FEE_TIERS,
): { fee: number | null; blocked: boolean; km: number } {
  const km = Math.max(0, Math.ceil(distanceKmFloat))
  const d = Math.max(0, distanceKmFloat)
  if (d <= tiers.tier1Km) return { fee: tiers.tier1Fee, blocked: false, km }
  if (d <= tiers.tier2Km) return { fee: tiers.tier2Fee, blocked: false, km }
  if (d <= tiers.maxKm) return { fee: tiers.tier3Fee, blocked: false, km }
  const hardMaxKm = tiers.hardMaxKm ?? 15
  const extraPerKm = tiers.extraPerKm ?? 3
  if (d <= hardMaxKm) return { fee: tiers.tier3Fee + extraPerKm * (km - tiers.maxKm), blocked: false, km }
  return { fee: null, blocked: true, km }
}

// ---------------------------------------------------------------------------
//  أوردرات الرجوع الذكية (v86) — «رجّع اللي كده كده هيرجع»: المندوب
//  البعيد عن قاعدة يومه بياخد الأولوية للأوردرات اللي بتقرّبه من بيته.
//  القاعدة بتتسجل أوتوماتيك من مكان فتح الشفت أول مرة في اليوم (من غير
//  أي تحديد يدوي). صامت تماماً — مفيش أي علامة أو نص عن الرجوع في الواجهة.
// ---------------------------------------------------------------------------

/** مسافة هافرساين بالكيلومتر (من غير تقريب) — نسخة pricing من distanceKm
 *  اللي في App.tsx (اللي بتقرّب لعُشر كيلو). */
function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180
  const la2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** (v86) حد الرجوع — الأوردر يعتبر راجع لو بيقرّب المندوب من قاعدة
 *  يومه 5 كم على الأقل (1-2 كم ضوضاء). */
export const RETURN_TRIP_MIN_GAIN_KM = 5
/** (v86) مهلة الانتظار — لو الأوردر راجع لمندوب تاني قريب من المطعم،
 *  استنى 90 ثانية من إنشاء الأوردر قبل ما تحاول تحجزه (عشان ياخده هو الأول). */
export const RETURN_TRIP_HOLDBACK_MS = 90 * 1000
/** (v86) أقصى مسافة بين المندوب التاني والمطعم عشان يتحسب منافس على
 *  الأوردر الراجع (لازم يكون قريب من الاستلام). */
export const RETURN_TRIP_NEAR_RESTAURANT_KM = 10

/** (v86) كام كيلو هيقرّب الأوردر ده المندوب من قاعدة يومه بعد التوصيل —
 *  مسافته الحالية من القاعدة ناقص مسافة الوجهة من القاعدة. موجب = بيقرّب
 *  (رجوع كامل أو خطوة لقدام)، سالب = بيبعّد. من غير قاعدة = 0. */
export function returnTripGainKm(
  currentPos: { lat: number; lng: number },
  homeBase: { lat: number; lng: number } | null | undefined,
  destPos: { lat: number; lng: number },
): number {
  if (!homeBase) return 0
  return haversineKm(currentPos, homeBase) - haversineKm(destPos, homeBase)
}

// ---------------------------------------------------------------------------
//  الشفتات (v68) — شفتين 12 ساعة: الأول 12 ظهراً–12 بالليل، والتاني
//  3 عصراً–3 فجراً (بيعدّي نص الليل). الساعات 0–24، والنهاية 24 يعني
//  نص الليل.
// ---------------------------------------------------------------------------

export interface ShiftHours {
  shift1Start: number
  shift1End: number
  shift2Start: number
  shift2End: number
}

export const DEFAULT_SHIFT_HOURS: ShiftHours = {
  shift1Start: 12, shift1End: 24,
  shift2Start: 15, shift2End: 3,
}

/** (v68) هل الساعة (0–23) دي جوّه فترة بتبدأ start وبتنتهي end؟
 *  end == 24 يعني نص الليل. لو end <= start الفترة بتعدّي نص الليل
 *  (15–3 مثلاً). */
export function hourInShift(hour: number, start: number, end: number): boolean {
  const h = ((hour % 24) + 24) % 24
  const s = ((start % 24) + 24) % 24
  if (end >= 24) return h >= s
  const e = ((end % 24) + 24) % 24
  if (e <= s) return h >= s || h < e
  return h >= s && h < e
}

/** (v68) هل الشفت ده شغال في اللحظة دي؟ */
export function shiftActiveAt(shift: 'shift1' | 'shift2', hours: ShiftHours, at: Date): boolean {
  const h = at.getHours()
  return shift === 'shift1'
    ? hourInShift(h, hours.shift1Start, hours.shift1End)
    : hourInShift(h, hours.shift2Start, hours.shift2End)
}

/** (v68) الدقايق الفاضلة في الشفت من اللحظة دي — 0 لو الشفت مش شغال
 *  دلوقتي. شفت 12–24 الساعة 18:00 → 360؛ شفت 15–03 الساعة 01:00 → 120. */
export function shiftRemainingMinutes(shift: 'shift1' | 'shift2', hours: ShiftHours, at: Date): number {
  const start = shift === 'shift1' ? hours.shift1Start : hours.shift2Start
  const end = shift === 'shift1' ? hours.shift1End : hours.shift2End
  if (!shiftActiveAt(shift, hours, at)) return 0
  const nowMin = at.getHours() * 60 + at.getMinutes()
  const endMin = (end >= 24 ? 24 : end) * 60
  const startMin = start * 60
  // الشفت اللي بيعدّي نص الليل: النهاية بعد نص الليل بتتحسب +24 ساعة.
  const endAbs = endMin <= startMin ? endMin + 24 * 60 : endMin
  const nowAbs = nowMin < startMin ? nowMin + 24 * 60 : nowMin
  return Math.max(0, endAbs - nowAbs)
}

/** (v87) مدة الشفت بالدقايق — الفرق بين البداية والنهاية (بيعدّي نص
 *  الليل). شفت 12–24 → 720؛ شفت 15–03 → 720. */
export function shiftDurationMinutes(shift: 'shift1' | 'shift2', hours: ShiftHours): number {
  const start = shift === 'shift1' ? hours.shift1Start : hours.shift2Start
  const end = shift === 'shift1' ? hours.shift1End : hours.shift2End
  const startMin = start * 60
  const endMin = (end >= 24 ? 24 : end) * 60
  const d = (endMin - startMin + 24 * 60) % (24 * 60)
  return d === 0 ? 24 * 60 : d
}

/** (v87) نهاية نسخة الشفت اللي بتبدأ في startDate — تاريخ/وقت انتهائها
 *  (شفت 15–03 اللي بيبدأ 15:00 بينتهي 03:00 تاني يوم). */
export function shiftEndDate(shift: 'shift1' | 'shift2', hours: ShiftHours, startDate: Date): Date {
  return new Date(startDate.getTime() + shiftDurationMinutes(shift, hours) * 60000)
}

/** (v87) هل الفتح القسري لسه ساري؟ الفتح بيغطي نسخة الشفت اللي بتبدأ
 *  بعد لحظة الفتح (أو النشطة وقت الفتح) لحد نهايتها: فتح 13:00 لشفت
 *  15–03 بيغطي لحد 03:00، وفتح 16:00 (في نص الشفت) بيغطي لحد 03:00
 *  برضه. التاريخ ضروري مش boolean بس — بعد نهاية شفت 2 الساعة 03:00
 *  «قبل بداية شفت النهاردة (15:00)» بتبقى صح تاني فوراً، فلو العلَم
 *  boolean كان هيفضل ساري للأبد وماكانش هيتمسح أبداً. */
export function forceOpenStillValid(shift: 'shift1' | 'shift2', hours: ShiftHours, forceOpenAt: number | null | undefined, now: Date): boolean {
  if (forceOpenAt == null) return false
  const start = shiftStartDate(shift, hours, new Date(forceOpenAt))
  const end = shiftEndDate(shift, hours, start)
  return now.getTime() < end.getTime()
}

/** (v87-fix-3) هل الفتح القسري ساري ويتجاوز بوابة الشفت والـ GPS؟
 *  مندوب من غير شفت (none) اتفتح قسري بيفضل متاح لحد ما الأدمن يقفله
 *  (تأثير نهاية الشفت مبيشتغلش على none أصلاً). نفس الشرط في
 *  finishAuth وتأثير الاستعادة — helper واحد عشان ميتفككش تاني. */
export function forceOpenHoldsFor(shift: 'shift1' | 'shift2' | 'none', hours: ShiftHours, forceOpenAt: number | null | undefined, now: Date): boolean {
  if (forceOpenAt == null) return false
  if (shift === 'none') return true
  return forceOpenStillValid(shift, hours, forceOpenAt, now)
}

// ---------------------------------------------------------------------------
//  البريك (v73) — ساعة واحدة في الشفت لمندوب المطاعم، مرة واحدة أو
//  متقطعة. بتتخزن على مستند المندوب: breakStartedAt (بداية القطعة
//  الحالية، null لو مش في بريك)، breakUsedMinutes (دقايق مستخدمة في
//  نسخة الشفت الحالية)، breakShiftKey (مفتاح نسخة الشفت).
// ---------------------------------------------------------------------------

/** ميزانية البريك في الشفت الواحد — 60 دقيقة. */
export const BREAK_BUDGET_MINUTES = 60

/** مفتاح نسخة الشفت — «D-201550364683-2026-12-09-shift1»: نفس صيغة
 *  مفتاح تقرير الشفت (كود-تاريخ بداية الشفت-شفت) عشان تقرير الشفت
 *  يقدر يربط دقايق البريك بنسخة الشفت الصح. */
export function breakShiftKeyFor(driverCode: string, shift: 'shift1' | 'shift2', startMs: number): string {
  const d = new Date(startMs)
  return `${driverCode}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${shift}`
}

/** هل المندوب في بريك دلوقتي؟ */
export function isDriverOnBreak(d: { breakStartedAt?: number | null }): boolean {
  return d.breakStartedAt != null
}

/** دقايق القطعة الحالية من البريك (من بدايتها لحد دلوقتي) — 0 لو مش في بريك. */
export function breakElapsedMinutes(d: { breakStartedAt?: number | null }, now: number): number {
  if (d.breakStartedAt == null) return 0
  return Math.max(0, (now - d.breakStartedAt) / 60000)
}

/** دقايق البريك المستخدمة في نسخة الشفت دي (من غير القطعة الحالية) —
 *  0 لو المفتاح مش مطابق (نسخة شفت تانية) أو مفيش قيمة. */
export function breakUsedInShift(d: { breakUsedMinutes?: number | null; breakShiftKey?: string | null }, key: string): number {
  if (d.breakShiftKey !== key) return 0
  return typeof d.breakUsedMinutes === 'number' && Number.isFinite(d.breakUsedMinutes) ? Math.max(0, d.breakUsedMinutes) : 0
}

/** دقايق البريك المتبقية في نسخة الشفت دي — 60 ناقص المستخدم + القطعة الحالية. */
export function breakRemainingMinutes(d: { breakStartedAt?: number | null; breakUsedMinutes?: number | null; breakShiftKey?: string | null }, key: string, now: number): number {
  return Math.max(0, BREAK_BUDGET_MINUTES - breakUsedInShift(d, key) - breakElapsedMinutes(d, now))
}

/** دقايق البريك المتبقية لمندوب في نسخة شفته الحالية (من تاريخ بداية
 *  الشفت) — اختصار للمكانين اللي بيعرضوا المتبقي (شريط البريك عند
 *  المندوب + شاشة المتابعة). */
export function breakRemainingForShift(d: { code: string; breakStartedAt?: number | null; breakUsedMinutes?: number | null; breakShiftKey?: string | null }, shift: 'shift1' | 'shift2', hours: ShiftHours, now: number): number {
  const key = breakShiftKeyFor(d.code, shift, shiftStartDate(shift, hours, new Date(now)).getTime())
  return breakRemainingMinutes(d, key, now)
}

// ---------------------------------------------------------------------------
//  عدادات مراحل الطلب (v68) — مهلة كل مرحلة حسب المسافة: الحجز →
//  الاستلام 15 دقيقة + 4 دقايق لكل كم (الكابتن → المطعم)، والاستلام
//  → التوصيل 10 دقايق + 4 دقايق لكل كم (المطعم → العميل).
// ---------------------------------------------------------------------------

export type MonitorStage = 'toPickup' | 'toDeliver'

export function stageAllowedMinutes(stage: MonitorStage, distanceKm: number): number {
  const base = stage === 'toPickup' ? 15 : 10
  return base + 4 * Math.max(0, distanceKm)
}

export function stageDeadlineMs(stage: MonitorStage, startedAt: number, distanceKm: number): number {
  return startedAt + stageAllowedMinutes(stage, distanceKm) * 60 * 1000
}

export function isStageLate(stage: MonitorStage, startedAt: number | null | undefined, distanceKm: number, now: number): boolean {
  if (startedAt == null) return false
  return now > stageDeadlineMs(stage, startedAt, distanceKm)
}

// ---------------------------------------------------------------------------
//  استعادة حقول السيرفر للسواق (v69) — إصلاح خلل ثبات الشفت: إعادة بناء
//  ملف السواق عند الدخول كانت بتسقط shift/monthlySalary/owedToAdmin
//  (defaultDriver فيه shift 'none' ومرتب 8000 و0 مستحق)، فتعيين الأدمن
//  كان بيتكتب فوقه 'none' مع كل دخول (والمرتب «ثبت» صدفة لأن
//  الافتراضي 8000 = المعيّن). الحقول دي لازم تيجي من مستند السيرفر
//  دايماً، والافتراضي بس لو السيرفر معندوش القيمة.
//  (v73) نفس القاعدة لحالة البريك — لو الدخول صفّرها، البريك اللي
//  شغال يضيع من الشاشة (والعداد يكمل من غير ما يبان).
// ---------------------------------------------------------------------------

export interface DriverServerFields {
  shift: 'shift1' | 'shift2' | 'none'
  monthlySalary: number
  owedToAdmin: number
  onlineSince: number | null
  breakStartedAt: number | null
  breakUsedMinutes: number
  breakShiftKey: string | null
  // (v87-fix-3) لحظة الفتح القسري — الدخول ميمسحهاش (قبل كده
  // restoreDriverServerFields ماكانتش بترجّعها أصلاً، فالملف كان
  // بيتبني من defaultDriver وفيه null، وكل دخول كان بيمسح العلَم
  // من السيرفر في نفس لحظة فتحه).
  shiftForceOpenAt: number | null
}

export function restoreDriverServerFields(doc: Record<string, unknown> | null | undefined): DriverServerFields {
  const d = (doc ?? {}) as Record<string, unknown>
  return {
    shift: (['shift1', 'shift2', 'none'].includes(d.shift as string) ? d.shift : 'none') as DriverServerFields['shift'],
    monthlySalary: typeof d.monthlySalary === 'number' && Number.isFinite(d.monthlySalary) && d.monthlySalary > 0 ? d.monthlySalary : 8000,
    owedToAdmin: typeof d.owedToAdmin === 'number' && Number.isFinite(d.owedToAdmin) ? d.owedToAdmin : 0,
    onlineSince: typeof d.onlineSince === 'number' ? d.onlineSince : null,
    breakStartedAt: typeof d.breakStartedAt === 'number' ? d.breakStartedAt : null,
    breakUsedMinutes: typeof d.breakUsedMinutes === 'number' && Number.isFinite(d.breakUsedMinutes) && d.breakUsedMinutes >= 0 ? d.breakUsedMinutes : 0,
    breakShiftKey: typeof d.breakShiftKey === 'string' ? d.breakShiftKey : null,
    // (v87-fix-3) لحظة الفتح القسري من السيرفر — قيم بايظة = مفيش فتح.
    shiftForceOpenAt: typeof d.shiftForceOpenAt === 'number' ? d.shiftForceOpenAt : null,
  }
}

// ---------------------------------------------------------------------------
//  نبضة الاتصال والاختفاء (v69) — الكابتن الأونلاين بيبعت نبضة مع حفظ
//  موقعه (كل 30 ثانية). لو وقفت 10 دقايق يبقى مختفي (نت مقفول أو
//  التطبيق مقفول). مستند من غير نبضة أصلاً (عميل قديم) ميتعتبرش مختفي.
// ---------------------------------------------------------------------------

/** مهلة النبضة: 10 دقايق من غير نبضة = مختفي */
export const HEARTBEAT_STALE_MS = 10 * 60 * 1000

export function isDriverVanished(d: { online: boolean; lastHeartbeat?: number | null; onlineSince?: number | null }, now: number): boolean {
  if (!d.online) return false
  const last = d.lastHeartbeat ?? d.onlineSince ?? null
  if (last == null) return false
  return now - last > HEARTBEAT_STALE_MS
}

export function isDriverReachable(d: { online: boolean; lastHeartbeat?: number | null; onlineSince?: number | null }, now: number): boolean {
  return d.online && !isDriverVanished(d, now)
}

// ---------------------------------------------------------------------------
//  التأخر عن الشفت (v69) — متأخر بعد 10 دقايق من بداية الشفت، غايب
//  بعد 30 دقيقة. الأونلاين دايماً «في معاده».
// ---------------------------------------------------------------------------

/** بداية الشفت الحالي (أو آخر بداية لو الشفت لسه مبدأش النهاردة).
 *  شفت 15–03 الساعة 02:00 → بدايته امبارح 15:00. */
export function shiftStartDate(shift: 'shift1' | 'shift2', hours: ShiftHours, now: Date): Date {
  const startH = shift === 'shift1' ? hours.shift1Start : hours.shift2Start
  const endH = shift === 'shift1' ? hours.shift1End : hours.shift2End
  const d = new Date(now)
  d.setHours(startH, 0, 0, 0)
  const crossesMidnight = endH < 24 && endH <= startH
  if (crossesMidnight && now.getHours() < endH) d.setDate(d.getDate() - 1)
  return d
}

export type LateStatus = 'notStarted' | 'onTime' | 'late' | 'absent' | 'ended'

export function lateStatusForShift(shift: 'shift1' | 'shift2', hours: ShiftHours, now: Date, online: boolean): LateStatus {
  if (online) return 'onTime'
  const startMs = shiftStartDate(shift, hours, now).getTime()
  const nowMs = now.getTime()
  if (nowMs < startMs) return 'notStarted'
  // البداية فاتت والشفت مش شغال دلوقتي (مثلاً 00:30 وشفت 12–24) —
  // الشفت خلص، مش تأخر.
  if (!shiftActiveAt(shift, hours, now)) return 'ended'
  const lateMs = nowMs - startMs
  if (lateMs > 30 * 60 * 1000) return 'absent'
  if (lateMs > 10 * 60 * 1000) return 'late'
  return 'onTime'
}

// ---------------------------------------------------------------------------
//  فصل الأدوار (v69) — الدور نفسه يحدد الشغل (مفيش اختيار وضع شغل):
//  مندوب التوصيل مطاعم بس، كابتن المشاوير مشاوير ركاب + طلب خاص.
// ---------------------------------------------------------------------------

/** دور السواق من مستنده — توكتوك = كابتن مشاوير، موتوسيكل من غير
 *  دور محدد = مندوب توصيل (افتراضي). */
export function driverRoleOf(d: { role?: string | null; vehicleType?: string | null }): DriverRole {
  if (d.role === 'rider' || d.role === 'courier') return d.role
  return d.vehicleType === 'tuk-tuk' ? 'rider' : 'courier'
}

/** هل الدور ده مسموح له بالخدمة دي؟ مندوب التوصيل: مطاعم بس.
 *  كابتن المشاوير: مشاوير ركاب + طلب خاص (حسب مركبته) — وممنوع
 *  عليه أوردرات المطاعم تماماً حتى لو موتوسيكل. */
export function roleAllowsService(role: DriverRole, vehicle: VehicleType, service: ServiceKind): boolean {
  if (role === 'courier') return service === 'restaurant'
  if (service === 'restaurant') return false
  return vehicleCanServe(vehicle, service)
}

/** وضع الشغل المشتق من الدور — للتوافق مع الحقول القديمة بس
 *  (التوجيه نفسه بقى بالدور، مش بالوضع). */
export function roleToWorkMode(role: DriverRole): WorkMode {
  return role === 'courier' ? 'orders' : 'rides'
}

// ---------------------------------------------------------------------------
//  التسجيل والأدوار (v72) — التسجيل الذاتي = كابتن مشاوير بس:
//  مندوب توصيل المطاعم تعيين من الأدمن/المتابعة بس (أو بطلب انضمام
//  يوافقوا عليه). اختيار الدور عند التسجيل اتشال في v72 (كان في v70).
// ---------------------------------------------------------------------------

/** (v72) دور التسجيل الذاتي — ثابت كابتن مشاوير (مفيش اختيار دور
 *  عند التسجيل؛ الاختيار الوحيد هو المركبة). */
export function registrationRoleForNewDriver(): DriverRole {
  return 'rider'
}

/** (v72) اختيار المركبة عند التسجيل اكتمل؟ لازم مركبة مختارة صراحةً
 *  (توكتوك أو موتوسيكل — مفيش افتراضي). */
export function vehiclePickReady(vehicle: VehicleType | null): boolean {
  return vehicle === 'tuk-tuk' || vehicle === 'motorcycle'
}

/** (v72) طلب انضمام جديد كمندوب مطاعم — الحالة pending لحد ما
 *  الأدمن أو مسؤول المتابعة يوافق أو يرفض. */
export function newCourierApplication(driverCode: string, driverName: string, phone: string, vehicle: VehicleType, now: number): CourierApplication {
  return {
    id: `CA-${driverCode}-${now}`,
    driverCode,
    driverName: driverName.trim() || 'كابتن',
    phone,
    vehicle,
    status: 'pending',
    createdAt: now,
    decidedAt: null,
    decidedBy: null,
  }
}

/** (v72) عنده طلب انضمام معلّق؟ (يمنع طلب تاني لحد ما يتقرر الأول). */
export function hasPendingApplication(apps: CourierApplication[], driverCode: string): boolean {
  return apps.some((a) => a.driverCode === driverCode && a.status === 'pending')
}

/** (v72) قرار على طلب انضمام — الموافقة بتقلب دور السواق لمندوب
 *  توصيل ومركبته موتوسيكل (الأدمن بيتأكد في المكالمة أن معاه
 *  موتوسيكل قبل الموافقة — لو معاه توكتوك بس ما يتوافقش)؛ الرفض
 *  بيعلّم الطلب مرفوض بس (من غير ما يغيّر الدور). */
export function courierApplicationDecision(app: CourierApplication, approve: boolean, decidedBy: string, now: number): { application: CourierApplication; driverPatch: { role: DriverRole; vehicleType: VehicleType; workMode: WorkMode } | null } {
  const application: CourierApplication = { ...app, status: approve ? 'approved' : 'rejected', decidedAt: now, decidedBy }
  return {
    application,
    driverPatch: approve ? { role: 'courier', vehicleType: 'motorcycle', workMode: 'orders' } : null,
  }
}

// ---------------------------------------------------------------------------
//  تسجيل كابتن جديد بموافقة الأدمن (v83) — طلب واحد لكل رقم تليفون
//  (المعرّف هو الرقم نفسه)، والموافقة بتنشئ ملف السواق ككابتن
//  مشاوير بالمركبة المختارة، والرفض بيحفظ السبب عشان الكابتن يشوفه
//  ويعيد التقديم، والتخطي بيرجّع الطلب لآخر الطابور من غير قرار.
// ---------------------------------------------------------------------------

/** (v83) طلب تسجيل كابتن جديد — الحالة pending لحد ما الأدمن أو
 *  مسؤول المتابعة يوافق أو يرفض. */
export function newCaptainApplication(phone: string, name: string, vehicle: VehicleType, appNo: number, now: number): CaptainApplication {
  return {
    id: phone,
    phone,
    name: name.trim() || 'كابتن',
    vehicle,
    appNo,
    status: 'pending',
    createdAt: now,
    decidedAt: null,
    decidedBy: null,
    rejectReason: null,
    skippedAt: null,
  }
}

/** (v83) ترتيب طابور طلبات الكباتن المعلقة — الأقدم أولاً، واللي
 *  اتخطى آخر مرة بيتأخر لآخر الطابور (skippedAt الأحدث = آخر واحد)؛
 *  والمتخطيين بين نفسهم بالأقدم تخطياً أولاً. */
export function sortCaptainApplicationsQueue(apps: CaptainApplication[]): CaptainApplication[] {
  return [...apps].sort((a, b) => (a.skippedAt ?? 0) - (b.skippedAt ?? 0) || a.createdAt - b.createdAt)
}

/** (v83) قرار على طلب تسجيل كابتن — الموافقة بتعلّم الطلب approved
 *  (وملف السواق نفسه بيتعمل في App من بيانات الطلب)؛ الرفض بيحفظ
 *  سبب الرفض عشان الكابتن يشوفه ويعيد التقديم. */
export function captainApplicationDecision(app: CaptainApplication, approve: boolean, decidedBy: string, now: number, rejectReason: string): CaptainApplication {
  return {
    ...app,
    status: approve ? 'approved' : 'rejected',
    decidedAt: now,
    decidedBy,
    rejectReason: approve ? null : rejectReason.trim() || 'من غير سبب محدد',
    skippedAt: null,
  }
}

/** (v70) نوع الأجر حسب الدور — للمرتبات في الإدارة: المندوب مرتب
 *  شهري، وكابتن المشاوير عمولة 10% (مفيش مرتب). */
export function driverPayKind(role: DriverRole): 'salary' | 'commission' {
  return role === 'courier' ? 'salary' : 'commission'
}

/** (v70) نص تنبيه التأخر/الغياب عن الشفت — بلا تكرار «الشفت»:
 *  تسمية الشفت نفسها بتبدأ بـ«الشفت» (الشفت الأول …)، فمفيش
 *  «الشفت» قبلها. */
export function lateShiftAlertMessage(name: string, shiftLabel: string, startTime: string): string {
  return `⏰ متأخر على الشفت — ${name} لسه مدخلش ${shiftLabel} (بدأ ${startTime})`
}

export function absentShiftAlertMessage(name: string, shiftLabel: string): string {
  return `🚫 غايب عن الشفت — ${name} مدخلش ${shiftLabel} من 30 دقيقة`
}

/** (v35) تنظيف نص رسالة دعم قديمة وقت العرض — الرسايل اللي اتخزنت قبل
 *  v33 فيها «طلب #» فاضي أو المعرّف الخام «طلب #RO-…». بنبدّلهم برقم
 *  العرض (7551) من غير ما نغيّر المخزّن. التذكرة بتتعرف من نص المشكلة
 *  («بلاغ جديد: … — طلب #») — لو مفيش تذكرة مطابقة النص بيفضل زي ما هو. */
export function cleanSupportMessageText(
  text: string,
  tickets: SupportMessageTicketRef[],
): string {
  // 1) المعرّف الخام: «طلب #RO-1795437067551» ← «طلب #7551».
  let out = text.replace(/طلب #RO-\d+/g, (m) =>
    `طلب #${displayNoFor(null, m.slice('طلب #'.length))}`,
  )
  // 2) «طلب #» الفاضي: ندوّر على تذكرة بنفس نص المشكلة ونحط رقمها.
  if (/طلب #(?!\d)/.test(out)) {
    const label = out.match(/بلاغ جديد: (.+?) — طلب #/)?.[1]
    const ticket = label
      ? tickets.find((t) => t.problemLabel === label)
      : undefined
    if (ticket) {
      const no =
        ticket.orderKind === 'ride'
          ? (ticket.orderNo ?? ticket.orderId ?? '').replace(/^#/, '')
          : displayNoFor(ticket.orderNo, ticket.orderId ?? '')
      if (no) out = out.replace(/طلب #(?!\d)/g, `طلب #${no}`)
    }
  }
  return out
}
