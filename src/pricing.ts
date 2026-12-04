import { FARE_MAX, FARE_MIN } from './types.ts'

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

export interface SupportMessageTicketRef {
  problemLabel: string
  orderNo: string | null
  orderId: string | null
  orderKind: 'ride' | 'restaurant' | null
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
