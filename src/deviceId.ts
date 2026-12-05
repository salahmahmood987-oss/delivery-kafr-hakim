// ---------------------------------------------------------------------------
//  معرّف الجهاز (v39) — القفل ضد تكرار عروض أول طلب على نفس الجهاز.
//  - على الأندرويد (Capacitor): Device.getId() بيرجع ANDROID_ID — ثابت
//    حتى بعد مسح التطبيق وإعادة تثبيته.
//  - على الويب: نفس الـ Device.getId() بيرجع UUID ثابت بيتخزن في
//    localStorage بتاع المتصفح (بيتمسح لو العميل مسح بيانات المتصفح
//    — عشان كده القفل الحقيقي على الأندرويد).
//  - لو البلاجن فشل لأي سبب: UUID مولّد محلياً ومتخزّن في localStorage
//    (مفتاح deliverykafrhakim-device-id) — نفس المبدأ.
//  القيمة بتتكاش في الموديول وبتتسجل على حساب العميل/السواق (deviceIds)
//  وقت الدخول. الحد الصادق: موبايل تاني فعلياً مش هيتكشف.
// ---------------------------------------------------------------------------

import { Device } from '@capacitor/device'

const STORAGE_KEY = 'deliverykafrhakim-device-id'

let cached: string | null = null

function newUuid(): string {
  // crypto.randomUUID موجود في كل المتصفحات الحديثة + WebView.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** معرّف ثابت للجهاز ده — بيتكاش بعد أول استدعاء. */
export async function getDeviceId(): Promise<string> {
  if (cached) return cached
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      cached = stored
      return cached
    }
  } catch {
    // localStorage مش متاح — نكمّل من غير تخزين.
  }
  try {
    const { identifier } = await Device.getId()
    if (identifier) {
      cached = identifier
      try {
        localStorage.setItem(STORAGE_KEY, identifier)
      } catch {
        // تجاهل — الكاش في الذاكرة يكفي للجلسة دي.
      }
      return cached
    }
  } catch {
    // البلاجن مش متاح (ويب قديم مثلاً) — نولّد UUID محلي.
  }
  const fallback = newUuid()
  cached = fallback
  try {
    localStorage.setItem(STORAGE_KEY, fallback)
  } catch {
    // تجاهل.
  }
  return fallback
}
