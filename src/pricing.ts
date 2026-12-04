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
