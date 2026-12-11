// ---------------------------------------------------------------------------
//  طبقة Firebase — Firestore فقط (بدون Storage)
//  تعمل فقط عندما يلصق صلاح الـ config الحقيقي في src/firebaseConfig.ts.
//  في الوضع التجريبي المحلي، كل الدوال ترجع null/تتجاهل بصمت، والتطبيق
//  يكمل على التخزين المحلي (localStorage) في src/store.ts.
//
//  ⚠️ لا يوجد أي استخدام لـ Firebase Storage هنا: التخزين في المشاريع
//  الجديدة يتطلب خطة Blaze (بطاقة فوترة)، وصلاح اختار عدم إضافتها
//  دلوقتي (قرار 2026-11-12). الصور (بطاقة السواق + سكرين شوت التحويل)
//  تتخزن كـ Data URL مضغوطة داخل مستند Firestore نفسه — انظر
//  src/imageUpload.ts. عند الترقية لـ Blaze لاحقاً ممكن ترحيلها
//  لـ Storage وتبديل الحقول بروابط.
//
//  ملحوظة مهمة (إصلاح 2026-11-12): الاستيراد هنا ثابت (static) عمداً —
//  الاستيراد الديناميكي import('firebase/firestore') كان بيطلع ملف منفصل
//  (chunk) لازم يتحمّل وقت التشغيل، وفي WebView بتاع Capacitor كان
//  بيفشل بصمت فكل عمليات Firestore (حفظ/قراءة/مزامنة) مكانتش بتوصل
//  للسيرفر أصلاً رغم إن القواعد مفتوحة. الاستيراد الثابت بيضم الكود
//  في الحزمة الرئيسية فمفيش تحميل وقت التشغيل.
//
//  مجموعات Firestore المقترحة:
//    passengers/{phone}   — name, phone, code, phoneVerified, ratingAvg...
//    drivers/{code}       — profile + idCardUrl (Base64 مضغوطة) + wallet debt + online
//                           (v48: code = 'D-' + أرقام الهاتف E.164 — الكود نفسه من الرقم،
//                           فمستحيل سواقين يتشاركوا مستند، ومستحيل تصادم هاش)
//    rides/{orderNo}      — ride + offers[] + driver location
//                           (v48: orderNo من عدّاد السيرفر settings/counters.rideSeq —
//                           كل راكب أول رحلة ليه كانت #1001 قبل كده، فالرحلات كانت بتتصادم)
//    settings/counters    — rideSeq: عدّاد أرقام الرحلات (معاملة ذرّية)
//    settings/admin       — admin walletNumber + walletName (v48: بتتحفظ على السيرفر —
//                           قبل كده كانت محلية بس، فالسواقين مبيعرفوش رقم التحويل)
//    settings/launch      — (v44) launched + driversTarget: مفتاح تشغيل الخدمة للركاب
//    launchWaitlist/{id}  — (v44) phone + name + createdAt: عملاء مستنيين الإطلاق
//    waitlist/{id}        — أرقام قديمة سابها عملاء للتواصل
//    supportChats/{phone} — (v50) شات دعم لكل رقم: messages[] + lastCustomerAt
//                           + lastReplyAt + needsAdmin — المساعد (زعتر) بيرد
//                           عليها من Firestore، والأدمن بيرد من لوحة الإدارة
//    restaurants/{id}      — مطعم متعاقد معاه + approved + commissionRate
//    menuItems/{id}        — صنف منيو: restaurantId + name + price + available
//    restaurantOrders/{id} — طلب أكل: items[] + foodTotal + deliveryFee + commission + status
//    courierDues/{driverCode}_{YYYY-MM-DD} — (v73) مستحق المندوب اليومي لصلاح:
//                           عمولة مطعم (10% مخصومة عند الاستلام) + أجرة توصيل، بتتحصل كاش آخر الشيفت
// ---------------------------------------------------------------------------
import { arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, getFirestore, increment, limit, onSnapshot, query, runTransaction, setDoc, where } from 'firebase/firestore'
import type { Firestore, QueryConstraint } from 'firebase/firestore'
import { isFirebaseConfigured } from './firebaseConfig'
import { getFirebaseApp } from './firebaseApp'
import { preparePhotoForFirestore } from './imageUpload'
import { cleanAddressLabel, cleanFloorValue, calcPromoDiscount, cairoDateStr } from './pricing'
import type { AdminSettings, CaptainApplication, CaptainApplicationPhotoKey, CourierApplication, CourierDue, CourierDueLine, DriverProfile, LaunchWaitlistEntry, LocationTrail, MenuItem, MonitoringAlert, OfflineGap, OrderChat, OrderChatMessage, PassengerProfile, PaymentRequest, PromoCode, PromoRedemption, Restaurant, RestaurantCategory, RestaurantOrder, RestaurantOrderStatus, Ride, RideCall, SalaryPayment, SavedAddress, ShiftId, ShiftReport, SupportChat, SupportMessage, SupportTicket, VehicleType, WaitlistEntry, WorkMode } from './types'
import { COMMISSION_RATE, RESTAURANT_COMMISSION_RATE } from './types'

export const firebaseEnabled = isFirebaseConfigured

/** يتنادى عند فشل أي عملية Firestore — بيتسجّل في الكونسول بس، من غير
 *  أي رسالة للمستخدم: أخطاء الشبكة العابرة بترجع لوحدها والمزامنة
 *  بتكمل تلقائياً، والرسالة كانت بتزعج المستخدم على الفاضي. */
let errorHandler: ((message: string) => void) | null = null
export function setFirestoreErrorHandler(fn: ((message: string) => void) | null) {
  errorHandler = fn
}
function reportError(where: string, e: unknown) {
  const msg = e instanceof Error ? e.message : String(e)
  console.warn(`Firestore ${where} failed:`, e)
  errorHandler?.(`${where}: ${msg}`)
}

let db: Firestore | null | undefined
function getDb(): Firestore | null {
  if (!isFirebaseConfigured) return null
  if (db === undefined) {
    const app = getFirebaseApp()
    db = app ? getFirestore(app) : null
  }
  return db
}

/** يقرأ مستنداً واحداً من Firestore — null لو مش موجود أو مفيش إعداد. */
export async function loadDoc(
  collectionName: string,
  id: string,
): Promise<Record<string, unknown> | null> {
  try {
    const db = getDb()
    if (!db) return null
    const snap = await getDoc(doc(db, collectionName, id))
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null
  } catch (e) {
    reportError('قراءة', e)
    return null
  }
}

/** (v34) قراءة مفرّقة: `ok: false` يعني القراءة نفسها فشلت (نت/صلاحيات)
 *  — مش نفس «المستند مش موجود» (`ok: true, doc: null`). لازم تستخدم
 *  بدل loadDoc في أي مكان الكود بيبني ملف كامل من القراءة وبعدين
 *  بيحفظه: قراءة فاشلة كانت بتتفسّر «سواق جديد» فبيتكتب ملف
 *  افتراضي (توكتوك + متوقف) فوق ملف السواق الحقيقي على السيرفر. */
export async function loadDocChecked(
  collectionName: string,
  id: string,
): Promise<{ ok: boolean; doc: Record<string, unknown> | null }> {
  try {
    const db = getDb()
    if (!db) return { ok: false, doc: null }
    const snap = await getDoc(doc(db, collectionName, id))
    return { ok: true, doc: snap.exists() ? (snap.data() as Record<string, unknown>) : null }
  } catch (e) {
    reportError('قراءة', e)
    return { ok: false, doc: null }
  }
}

/** يحفظ مستنداً في Firestore عند توفر الإعداد — وإلا يتجاهل. */
export async function saveDoc(
  collectionName: string,
  id: string,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    const db = getDb()
    if (!db) return
    await setDoc(doc(db, collectionName, id), data, { merge: true })
  } catch (e) {
    reportError('حفظ', e)
  }
}

/** يمسح مستنداً من Firestore — للترحيل (v48: نقل مستند سواق من كود قديم لكود جديد). */
export async function deleteDocById(collectionName: string, id: string): Promise<void> {
  try {
    const db = getDb()
    if (!db) return
    await deleteDoc(doc(db, collectionName, id))
  } catch (e) {
    reportError('حذف', e)
  }
}

/**
 * رقم طلب فريد من السيرفر (v48): عدّاد ذرّي في settings/counters.rideSeq —
 * كل رحلة بتاخد رقم جديد من غير تصادم بين الركاب.
 * (البداية #10001 مش #1001: أرقام #1001-#1009 موجودة أصلاً كمستندات
 * رحلات تجريبية من زمن العدّاد المحلي — لو بدأنا من #1001 أول رحلة
 * حقيقية كانت هتكتب فوق رحلة تجريبية قديمة بنفس الرقم.)
 * لو مفيش نت (أوفلاين) يرجع رقم مؤقت فريد `#T<وقت>` — مش هيتصادم مع حد.
 */
export async function nextOrderNumber(): Promise<string> {
  try {
    const db = getDb()
    if (!db) return `#T${Date.now()}`
    const n = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'settings', 'counters')
      const snap = await tx.get(ref)
      const cur = Number(snap.data()?.rideSeq ?? 0)
      tx.set(ref, { rideSeq: increment(1) }, { merge: true })
      return cur + 1
    })
    return `#${10000 + n}`
  } catch (e) {
    reportError('رقم الطلب', e)
    return `#T${Date.now()}`
  }
}

/** رقم طلب مطعم متسلسل (v22) — عدّاد مستقل عن عدّاد المشاوير
 *  (settings/counters.restaurantSeq): أول طلب 1001، وبعدين 1002...
 *  كود الشباك = آخر رقمين. بمعاملة ذرّية عشان طلبين ميتكررش رقمهم. */
export async function nextRestaurantOrderNumber(): Promise<string> {
  try {
    const db = getDb()
    if (!db) return `T${Date.now()}`
    const n = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'settings', 'counters')
      const snap = await tx.get(ref)
      const cur = Number(snap.data()?.restaurantSeq ?? 0)
      tx.set(ref, { restaurantSeq: increment(1) }, { merge: true })
      return cur + 1
    })
    return String(1000 + n)
  } catch (e) {
    reportError('رقم طلب المطعم', e)
    return `T${Date.now()}`
  }
}

/** يقرأ إعدادات الأدمن من السيرفر (settings/admin) — null لو لسه متحددش.
 *  الحقول الناقصة (إعدادات قديمة) تتملى بالقيم الافتراضية. */
export async function loadAdminSettings(): Promise<AdminSettings | null> {
  const docData = await loadDoc('settings', 'admin')
  if (!docData) return null
  const num = (v: unknown, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback
  return {
    walletNumber: typeof docData.walletNumber === 'string' ? docData.walletNumber : '',
    walletName: typeof docData.walletName === 'string' ? docData.walletName : '',
    tuktukBaseFare: num(docData.tuktukBaseFare, 15),
    motorcycleBaseFare: num(docData.motorcycleBaseFare, 20),
    rideCommissionRate: num(docData.rideCommissionRate, COMMISSION_RATE),
    restaurantCommissionRate: num(docData.restaurantCommissionRate, RESTAURANT_COMMISSION_RATE),
    deliveryFee: num(docData.deliveryFee, 8),
    deliveryBaseFee: num(docData.deliveryBaseFee, 15),
    deliveryPerKm: num(docData.deliveryPerKm, 5),
    restaurantRadiusKm: num(docData.restaurantRadiusKm, 15),
    suggestedBaseFare: num(docData.suggestedBaseFare, 10),
    suggestedPerKm: num(docData.suggestedPerKm, 5),
    // (v68) شرائح توصيل المطاعم الثابتة + الشفتات + المرتب الافتراضي
    restaurantTier1Km: num(docData.restaurantTier1Km, 5),
    restaurantTier1Fee: num(docData.restaurantTier1Fee, 20),
    restaurantTier2Km: num(docData.restaurantTier2Km, 7),
    restaurantTier2Fee: num(docData.restaurantTier2Fee, 25),
    restaurantTierMaxKm: num(docData.restaurantTierMaxKm, 10),
    restaurantTier3Fee: num(docData.restaurantTier3Fee, 30),
    restaurantExtraPerKm: num(docData.restaurantExtraPerKm, 3),
    restaurantHardMaxKm: num(docData.restaurantHardMaxKm, 15),
    shift1Start: num(docData.shift1Start, 12),
    shift1End: num(docData.shift1End, 24),
    shift2Start: num(docData.shift2Start, 15),
    shift2End: num(docData.shift2End, 3),
    defaultMonthlySalary: num(docData.defaultMonthlySalary, 8000),
  }
}

/** يحفظ إعدادات الأدمن على السيرفر — الأسعار والعمولات بتتطبق على كل الأجهزة فوراً. */
export async function saveAdminSettings(s: AdminSettings): Promise<void> {
  await saveDoc('settings', 'admin', { ...s })
}

/**
 * يجهّز صورة (بطاقة أو سكرين شوت تحويل) للتخزين في Firestore:
 * تصغير لأقصى ضلع 800px + ضغط JPEG، ويرجع Data URL مضغوطة
 * (تحت ~250KB) تتحفظ في حقل المستند مباشرة — بدون Storage إطلاقاً.
 * يرمي Error برسالة عربية لو الصورة مش صورة أو فضلت كبيرة بعد الضغط.
 */
export async function uploadImageAsDataUrl(file: File): Promise<string> {
  return preparePhotoForFirestore(file)
}

/** يحوّل قيمة خام (من مستند Firestore أو من التخزين المحلي) لعنوان
 *  محفوظ كامل — null لو مفيش عنوان أو القيمة مش صالحة. (v26)
 *  (v36) العنوان المخزّن نفسه بيتنضّف هنا: label فيه «الدور الدور»
 *  من قبل v35 بيتفكّ تكراره، وقيمة الدور بتتشال منها بادئة «الدور»
 *  المكررة — فأي قراءة للعنوان المحفوظ بتطلع نضيفة من المصدر. */
export function normalizeSavedAddress(raw: unknown): SavedAddress | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Partial<SavedAddress>
  if (typeof d.label !== 'string' || !d.label.trim()) return null
  const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
  return {
    label: cleanAddressLabel(d.label.trim()),
    street: typeof d.street === 'string' ? d.street.trim() : cleanAddressLabel(d.label.trim()),
    building: strOrNull(d.building),
    apartment: strOrNull(d.apartment),
    floor: strOrNull(d.floor) != null ? cleanFloorValue(d.floor as string) : null,
    landmark: strOrNull(d.landmark),
    lat: numOrNull(d.lat),
    lng: numOrNull(d.lng),
  }
}

/** يحوّل مستند رحلة من Firestore لكائن Ride كامل (مع قيم افتراضية للحقول الجديدة). */
function normalizeRide(id: string, data: Record<string, unknown>): Ride {
  const d = data as unknown as Partial<Ride>
  return {
    orderNo: d.orderNo ?? id,
    passengerCode: d.passengerCode ?? '',
    passengerName: d.passengerName ?? 'عميل',
    passengerPhone: d.passengerPhone ?? '',
    passengerRating: d.passengerRating ?? 0,
    pickup: d.pickup ?? { lat: 0, lng: 0, label: '' },
    destination: d.destination ?? { lat: 0, lng: 0, label: '' },
    // (v26) تفاصيل عنوان الوجهة — طلبات قديمة ملهاش تفاصيل (null).
    destBuilding: d.destBuilding ?? null,
    destApartment: d.destApartment ?? null,
    destFloor: d.destFloor ?? null,
    destLandmark: d.destLandmark ?? null,
    fare: d.fare ?? 0,
    serviceKind: d.serviceKind ?? 'ride_tuktuk',
    vehicleType: (d.vehicleType ?? 'tuk-tuk') as VehicleType,
    deliveryNote: d.deliveryNote ?? null,
    restaurantId: d.restaurantId ?? null,
    restaurantName: d.restaurantName ?? null,
    status: d.status ?? 'searching',
    driverCode: d.driverCode ?? null,
    driverName: d.driverName ?? null,
    driverPhone: d.driverPhone ?? null,
    driverLat: d.driverLat ?? null,
    driverLng: d.driverLng ?? null,
    driverLocAt: d.driverLocAt ?? null,
    offers: d.offers ?? [],
    createdAt: d.createdAt ?? Date.now(),
    acceptedAt: d.acceptedAt ?? null,
    arrivedAt: d.arrivedAt ?? null,
    completedAt: d.completedAt ?? null,
    cancelledAt: d.cancelledAt ?? null,
    cancelReason: d.cancelReason ?? null,
    cancelledBy: d.cancelledBy ?? null,
    passengerPhotoUrl: d.passengerPhotoUrl ?? null,
    driverPhotoUrl: d.driverPhotoUrl ?? null,
    passengerRatingForDriver: d.passengerRatingForDriver ?? null,
    driverRatingForPassenger: d.driverRatingForPassenger ?? null,
  }
}

/**
 * اشتراك حي في مجموعة الرحلات: أي طلب جديد أو تغيير حالة من جهاز تاني
 * يوصل فوراً للجهاز ده — وده اللي بيخلي طلب العميل يظهر ويرن عند السواق.
 * يرجع دالة إلغاء الاشتراك. في الوضع التجريبي المحلي يرجع دالة فاضية.
 */
export function subscribeRides(cb: (rides: Ride[]) => void, constraints?: QueryConstraint[]): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const q = constraints && constraints.length > 0
      ? query(collection(db, 'rides'), ...constraints)
      : collection(db, 'rides')
    const unsub = onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => normalizeRide(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة الرحلات', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة الرحلات', e)
    return () => {}
  }
}

function normalizePayment(id: string, data: Record<string, unknown>): PaymentRequest {
  const d = data as unknown as Partial<PaymentRequest>
  return {
    id: d.id ?? id,
    driverCode: d.driverCode ?? '',
    driverName: d.driverName ?? 'الكابتن',
    amount: d.amount ?? 0,
    screenshotUrl: d.screenshotUrl ?? '',
    status: d.status ?? 'pending',
    createdAt: d.createdAt ?? Date.now(),
  }
}

/**
 * اشتراك حي في طلبات التحويل: طلب سداد من سواق على جهاز تاني
 * يوصل فوراً لشاشة الإدارة — من غيره الأدمن مبيشوفش غير طلبات جهازه.
 */
export function subscribePayments(cb: (payments: PaymentRequest[]) => void, constraints?: QueryConstraint[]): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const q = constraints && constraints.length > 0
      ? query(collection(db, 'payments'), ...constraints)
      : collection(db, 'payments')
    const unsub = onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => normalizePayment(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة التحويلات', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة التحويلات', e)
    return () => {}
  }
}

/** يحوّل مستند سواق من Firestore لملف سواق كامل (تاريخ التسجيل 0 لو مش موجود). */
/** (v86) قاعدة اليوم — كائن سليم {lat, lng, date} يعدّي، وأي حاجة تانية = null. */
function normalizeHomeBase(v: unknown): { lat: number; lng: number; date: string } | null {
  if (v == null || typeof v !== 'object') return null
  const h = v as { lat?: unknown; lng?: unknown; date?: unknown }
  if (typeof h.lat !== 'number' || !Number.isFinite(h.lat)) return null
  if (typeof h.lng !== 'number' || !Number.isFinite(h.lng)) return null
  if (typeof h.date !== 'string' || h.date === '') return null
  return { lat: h.lat, lng: h.lng, date: h.date }
}

function normalizeDriver(id: string, data: Record<string, unknown>): DriverProfile {
  const d = data as unknown as Partial<DriverProfile>
  return {
    name: d.name ?? 'كابتن',
    phone: d.phone ?? '',
    code: d.code ?? id,
    plate: d.plate ?? '',
    color: d.color ?? '',
    model: d.model ?? '',
    vehicleType: (d.vehicleType ?? 'tuk-tuk') as VehicleType,
    // (v19) وضع الشغل — مستندات قديمة من غير الحقل بتاخد 'both' (كل حاجة)
    workMode: (['rides', 'orders', 'both'].includes(d.workMode as string) ? d.workMode : 'both') as WorkMode,
    // (v68) شفت/مرتب/تسوية — مستندات قديمة من غير الحقول بتاخد الافتراضي
    // (v69) الدور + النبضة + طلب قفل الشفت
    role: d.role === 'rider' || d.role === 'courier' ? d.role : (d.vehicleType === 'tuk-tuk' ? 'rider' : 'courier'),
    lastHeartbeat: typeof d.lastHeartbeat === 'number' ? d.lastHeartbeat : null,
    shiftCloseRequested: typeof d.shiftCloseRequested === 'number' ? d.shiftCloseRequested : null,
    // (v87) لحظة الفتح القسري — مستندات قديمة أو قيم بايظة = مفيش فتح قسري.
    shiftForceOpenAt: typeof d.shiftForceOpenAt === 'number' ? d.shiftForceOpenAt : null,
    // (v73) البريك — مستندات قديمة من غير الحقول = مش في بريك
    breakStartedAt: typeof d.breakStartedAt === 'number' ? d.breakStartedAt : null,
    breakUsedMinutes: typeof d.breakUsedMinutes === 'number' && Number.isFinite(d.breakUsedMinutes) ? d.breakUsedMinutes : 0,
    breakShiftKey: typeof d.breakShiftKey === 'string' ? d.breakShiftKey : null,
    shift: (['shift1', 'shift2', 'none'].includes(d.shift as string) ? d.shift : 'none') as ShiftId,
    monthlySalary: typeof d.monthlySalary === 'number' && Number.isFinite(d.monthlySalary) ? d.monthlySalary : 8000,
    owedToAdmin: typeof d.owedToAdmin === 'number' && Number.isFinite(d.owedToAdmin) ? d.owedToAdmin : 0,
    online: d.online ?? false,
    onlineSince: typeof d.onlineSince === 'number' ? d.onlineSince : null,
    sharingLocation: d.sharingLocation ?? false,
    ratingAvg: d.ratingAvg ?? 0,
    ratingCount: d.ratingCount ?? 0,
    createdAt: d.createdAt ?? 0,
    debt: d.debt ?? 0,
    totalPaid: d.totalPaid ?? 0,
    balance: d.balance ?? 0,
    idCardUrl: d.idCardUrl ?? null,
    photoUrl: d.photoUrl ?? null,
    idCardStatus: d.idCardStatus ?? 'none',
    currentLat: d.currentLat ?? null,
    currentLng: d.currentLng ?? null,
    // (v86) قاعدة اليوم — مستندات قديمة أو قيم بايظة = مفيش قاعدة.
    homeBase: normalizeHomeBase(d.homeBase),
    // (v39) أجهزة + آخر IP — للتحقق من تكرار عروض أول طلب.
    deviceIds: Array.isArray(d.deviceIds) ? (d.deviceIds as string[]) : [],
    lastRegisterIp: d.lastRegisterIp ?? null,
  }
}

/** يحوّل مستند عميل من Firestore لملف عميل كامل (تاريخ التسجيل 0 لو مش موجود). */
function normalizePassenger(id: string, data: Record<string, unknown>): PassengerProfile {
  const d = data as unknown as Partial<PassengerProfile>
  return {
    name: d.name ?? 'عميل',
    phone: d.phone ?? id,
    code: d.code ?? '',
    phoneVerified: d.phoneVerified ?? false,
    photoUrl: d.photoUrl ?? null,
    ratingAvg: d.ratingAvg ?? 0,
    ratingCount: d.ratingCount ?? 0,
    createdAt: d.createdAt ?? 0,
    // (v39) أجهزة + آخر IP — للتحقق من تكرار عروض أول طلب.
    deviceIds: Array.isArray(d.deviceIds) ? (d.deviceIds as string[]) : [],
    lastRegisterIp: d.lastRegisterIp ?? null,
    // (v26) العنوان المحفوظ — عملاء قدام ملهومش عنوان (null).
    savedAddress: normalizeSavedAddress(d.savedAddress),
  }
}

/**
 * اشتراك حي في السواقين المسجلين — للإدارة بس: أي سواق جديد يسجل
 * يظهر فوراً في قسم المستخدمين عند الأدمن.
 */
export function subscribeDrivers(cb: (drivers: DriverProfile[]) => void, constraints?: QueryConstraint[]): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const q = constraints && constraints.length > 0
      ? query(collection(db, 'drivers'), ...constraints)
      : collection(db, 'drivers')
    const unsub = onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => normalizeDriver(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة السواقين', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة السواقين', e)
    return () => {}
  }
}

/**
 * اشتراك حي في العملاء المسجلين — للإدارة بس: أي عميل جديد يسجل
 * يظهر فوراً في قسم المستخدمين عند الأدمن.
 */
export function subscribePassengers(cb: (passengers: PassengerProfile[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      collection(db, 'passengers'),
      (snap) => cb(snap.docs.map((d) => normalizePassenger(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة العملاء', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة العملاء', e)
    return () => {}
  }
}

/**
 * يقرأ إعدادات الإطلاق (settings/launch) — مستند مش موجود = لسه ما
 * اشتغلناش (launched=false) وهدف السواقين 100. القواعد مفتوحة
 * (allow read, write: if true) فأي عميل موثّق يقدر يقراه.
 */
export async function loadLaunch(): Promise<{ launched: boolean; driversTarget: number }> {
  const docData = await loadDoc('settings', 'launch')
  return {
    launched: docData?.launched === true,
    driversTarget: typeof docData?.driversTarget === 'number' ? docData.driversTarget : 100,
  }
}

/**
 * (v29) قراءة حالة الإطلاق مع التفرقة بين «لسه ما اشتغلناش» و«القراءة
 * فشلت»: loadDoc بيرجع null في الحالتين (مستند مش موجود أو خطأ شبكة)،
 * فدي بتقرأ بنفسها وبتفرّق — readOk=false يعني فشل القراءة، والقرار
 * لازم يتبني على آخر حالة معروفة مش على «مش شغالة».
 */
export async function loadLaunchChecked(): Promise<{ launched: boolean; readOk: boolean }> {
  try {
    const db = getDb()
    if (!db) return { launched: false, readOk: false }
    const snap = await getDoc(doc(db, 'settings', 'launch'))
    if (!snap.exists()) return { launched: false, readOk: true }
    const data = snap.data() as Partial<{ launched: boolean }>
    return { launched: data.launched === true, readOk: true }
  } catch (e) {
    reportError('قراءة حالة الإطلاق', e)
    return { launched: false, readOk: false }
  }
}

/**
 * اشتراك حي في قايمة انتظار الإطلاق — للإدارة بس: أي عميل ساب رقمه
 * عشان نبلغه لما الخدمة تشتغل يظهر فوراً عند الأدمن.
 */
export function subscribeLaunchWaitlist(cb: (entries: LaunchWaitlistEntry[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      collection(db, 'launchWaitlist'),
      (snap) => cb(snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>
        return {
          id: d.id,
          phone: String(data.phone ?? ''),
          name: String(data.name ?? ''),
          createdAt: (data.createdAt as number) ?? 0,
        } as LaunchWaitlistEntry
      })),
      (err) => reportError('مزامنة قايمة انتظار الإطلاق', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة قايمة انتظار الإطلاق', e)
    return () => {}
  }
}

/**
 * اشتراك حي في قايمة انتظار التوسع — للإدارة بس: أي عميل من برّه النطاق
 * ساب رقمه يظهر فوراً عند الأدمن.
 */
export function subscribeWaitlist(cb: (entries: WaitlistEntry[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      collection(db, 'waitlist'),
      (snap) => cb(snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>
        return {
          id: d.id,
          phone: String(data.phone ?? ''),
          name: String(data.name ?? ''),
          code: String(data.code ?? ''),
          pickupLabel: String(data.pickupLabel ?? ''),
          destLabel: String(data.destLabel ?? ''),
          createdAt: (data.createdAt as number) ?? 0,
        } as WaitlistEntry
      })),
      (err) => reportError('مزامنة قايمة الانتظار', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة قايمة الانتظار', e)
    return () => {}
  }
}

/**
 * اعتماد طلب تحويل في معاملة ذرّية (v48): الطلب لازم يكون لسه pending
 * جوّه المعاملة نفسها — فاعتماد مرتين (جهازين أو ضغطتين) مستحيل،
 * وخصم المديونية بيتحسب من أحدث قراءة على السيرفر، مش من حالة قديمة.
 */
export async function approvePaymentTx(
  paymentId: string,
): Promise<{ ok: boolean; alreadyReviewed?: boolean; debt?: number; balance?: number; totalPaid?: number; remainder?: number; owedToAdmin?: number }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const result = await runTransaction(db, async (tx) => {
      const payRef = doc(db, 'payments', paymentId)
      const paySnap = await tx.get(payRef)
      if (!paySnap.exists()) throw new Error('payment-missing')
      const pay = paySnap.data() as Partial<PaymentRequest>
      if (pay.status !== 'pending') throw new Error('already-reviewed')
      const driverCode = String(pay.driverCode ?? '')
      const amount = Number(pay.amount ?? 0)
      const dRef = doc(db, 'drivers', driverCode)
      const dSnap = await tx.get(dRef)
      const curDebt = Number(dSnap.data()?.debt ?? 0)
      const curPaid = Number(dSnap.data()?.totalPaid ?? 0)
      const curBalance = Number(dSnap.data()?.balance ?? 0)
      // (v68) التحويل بيغطّي الأول اللي على الكابتن للإدارة (فلوس
      // حصّلها: توصيل + مشاوير)، وبعدين المديونية القديمة، والباقي رصيد.
      const curOwed = Number(dSnap.data()?.owedToAdmin ?? 0)
      const toOwed = Math.min(amount, curOwed)
      const owedToAdmin = Math.round((curOwed - toOwed) * 100) / 100
      const toDebt = Math.min(amount - toOwed, curDebt)
      const remainder = Math.round((amount - toOwed - toDebt) * 100) / 100
      const debt = Math.round((curDebt - toDebt) * 100) / 100
      const balance = Math.round((curBalance + remainder) * 100) / 100
      const totalPaid = Math.round((curPaid + amount) * 100) / 100
      tx.update(payRef, { status: 'approved' })
      tx.set(dRef, { debt, balance, totalPaid, owedToAdmin }, { merge: true })
      return { debt, balance, totalPaid, remainder, owedToAdmin }
    })
    return { ok: true, ...result }
  } catch (e) {
    if (e instanceof Error && e.message === 'already-reviewed') return { ok: false, alreadyReviewed: true }
    reportError('اعتماد التحويل', e)
    return { ok: false }
  }
}

/**
 * تسجيل تقييم في معاملة ذرّية (v48): التقييم لنفس الرحلة مرة واحدة بس
 * (الحارس جوّه المعاملة)، والمتوسط والعداد بيتحسبوا من أحدث قراءة —
 * تقييمان متزامنان لنفس السواق مبيضيّعوش بعض.
 */
export async function applyRatingTx(
  orderNo: string,
  by: 'passenger' | 'driver',
  value: number,
): Promise<{ ok: boolean; reason?: string; ratingAvg?: number; ratingCount?: number }> {
  try {
    const db = getDb()
    if (!db) return { ok: false, reason: 'no-firebase' }
    const result = await runTransaction(db, async (tx) => {
      const rideRef = doc(db, 'rides', orderNo)
      const rideSnap = await tx.get(rideRef)
      if (!rideSnap.exists()) throw new Error('ride-missing')
      const ride = rideSnap.data() as Partial<Ride>
      if (by === 'passenger') {
        if (ride.passengerRatingForDriver != null) throw new Error('already-rated')
        const driverCode = ride.driverCode as string | null
        if (!driverCode) throw new Error('no-driver')
        tx.update(rideRef, { passengerRatingForDriver: value })
        const dRef = doc(db, 'drivers', driverCode)
        const dSnap = await tx.get(dRef)
        const avg = Number(dSnap.data()?.ratingAvg ?? 0)
        const count = Number(dSnap.data()?.ratingCount ?? 0)
        const n = count + 1
        const ratingAvg = Math.round(((avg * count + value) / n) * 10) / 10
        tx.set(dRef, { ratingAvg, ratingCount: n }, { merge: true })
        return { ratingAvg, ratingCount: n }
      } else {
        if (ride.driverRatingForPassenger != null) throw new Error('already-rated')
        const passengerPhone = ride.passengerPhone as string | null
        if (!passengerPhone) throw new Error('no-passenger')
        tx.update(rideRef, { driverRatingForPassenger: value })
        const pRef = doc(db, 'passengers', passengerPhone)
        const pSnap = await tx.get(pRef)
        const avg = Number(pSnap.data()?.ratingAvg ?? 0)
        const count = Number(pSnap.data()?.ratingCount ?? 0)
        const n = count + 1
        const ratingAvg = Math.round(((avg * count + value) / n) * 10) / 10
        tx.set(pRef, { ratingAvg, ratingCount: n }, { merge: true })
        return { ratingAvg, ratingCount: n }
      }
    })
    return { ok: true, ...result }
  } catch (e) {
    if (e instanceof Error && e.message === 'already-rated') return { ok: false, reason: 'already-rated' }
    reportError('التقييم', e)
    return { ok: false, reason: 'error' }
  }
}

/**
 * خصم عمولة 5% من محفظة السواق في معاملة ذرّية (v48): بتتخصم من الرصيد
 * الأول (من أحدث قراءة على السيرفر)، والباقي مديونية — فإنهاء رحلة
 * من جهازين في نفس اللحظة مبيخصمش العمولة مرتين من رصيد قديم.
 */
export async function applyCommissionTx(
  driverCode: string,
  commission: number,
): Promise<{ ok: boolean; debt?: number; balance?: number }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const result = await runTransaction(db, async (tx) => {
      const dRef = doc(db, 'drivers', driverCode)
      const dSnap = await tx.get(dRef)
      const curBalance = Number(dSnap.data()?.balance ?? 0)
      const curDebt = Number(dSnap.data()?.debt ?? 0)
      const fromBalance = Math.min(curBalance, commission)
      const balance = Math.round((curBalance - fromBalance) * 100) / 100
      const debt = Math.round((curDebt + commission - fromBalance) * 100) / 100
      tx.set(dRef, { debt, balance }, { merge: true })
      return { debt, balance }
    })
    return { ok: true, ...result }
  } catch (e) {
    reportError('العمولة', e)
    return { ok: false }
  }
}

/**
 * (v68) تسوية الكابتن — فلوس حصّلها من عميل (رسوم توصيل مطعم أو أجرة
 * مشوار/دليفري) بتتسجل عليه للإدارة في معاملة ذرّية: إنهاء من جهازين
 * في نفس اللحظة مبيضاعفش المبلغ. بترجع اللي عليه بعد الإضافة.
 */
/** (v68) تحويل عطل: طلب مستلم (الأكل مع الكابتن العطلان) بيتنقل لمندوب
 *  تاني من غير ما يرجع «جاهز» — الحالة بتفضل picked_up، والكابتن
 *  الجديد بيستلم الأكل من العطلان نفسه (مش من المطعم).
 *  التسوية (تصحيح صلاح 2026-12-06): العطلان مش بيتحاسب على الأوردر
 *  خالص — التاني بيدفع له تمن الأكل كاش وهو بيستلم منه، فمفيش أي
 *  تعديل على owedToAdmin هنا؛ التاني بس هو اللي هيتورد عليه رسوم
 *  التوصيل لما يسلّم للعميل (زي أي طلب عادي). الطلب بيتسجّل باسم
 *  التاني (driverCode الجديد) فبيتحسب في تقريره وعدد أوردراته.
 *  claimedAt بتتختم من جديد — ساعة التاني على الطلب بتبدأ من التحويل. */
export async function transferBreakdownOrderTx(
  orderId: string,
  newDriverCode: string,
  newDriverName: string,
  newDriverPhone: string,
): Promise<{ ok: boolean }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const ok = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'restaurantOrders', orderId)
      const snap = await tx.get(ref)
      if (!snap.exists()) return false
      const data = snap.data() as Partial<RestaurantOrder>
      if (data.status !== 'picked_up') return false
      if (!data.driverCode) return false
      if (!data.breakdown || (data.breakdown as { status?: string }).status !== 'reported') return false
      const bd = data.breakdown as RestaurantOrder['breakdown']
      tx.set(ref, {
        driverCode: newDriverCode,
        driverName: newDriverName,
        driverPhone: newDriverPhone,
        claimedAt: Date.now(),
        breakdown: { ...bd, status: 'transferred', handoverTo: newDriverCode, handoverToName: newDriverName },
        transferReason: 'عطل 🛠️',
        transferredBy: data.driverCode,
        transferredAt: Date.now(),
        transferCount: increment(1),
        transferReasons: arrayUnion('عطل 🛠️'),
      }, { merge: true })
      return true
    })
    return { ok }
  } catch (e) {
    reportError('تحويل عطل', e)
    return { ok: false }
  }
}

export async function applySettlementTx(
  driverCode: string,
  amount: number,
): Promise<{ ok: boolean; owedToAdmin?: number }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const result = await runTransaction(db, async (tx) => {
      const dRef = doc(db, 'drivers', driverCode)
      const dSnap = await tx.get(dRef)
      const cur = Number(dSnap.data()?.owedToAdmin ?? 0)
      const owedToAdmin = Math.round((cur + amount) * 100) / 100
      tx.set(dRef, { owedToAdmin }, { merge: true })
      return { owedToAdmin }
    })
    return { ok: true, ...result }
  } catch (e) {
    reportError('التسوية', e)
    return { ok: false }
  }
}

/**
 * (v68) الأدمن بيصفّر اللي على الكابتن للإدارة — تسوية يدوية (الكابتن
 * سلّم الفلوس كاش مثلاً): اللي عليه بيبقى صفر، والمبلغ بيتضاف لإجمالي
 * ما سدده. بترجع المبلغ اللي اتصفّر.
 */
export async function settleDriverOwedTx(
  driverCode: string,
): Promise<{ ok: boolean; settled?: number }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const result = await runTransaction(db, async (tx) => {
      const dRef = doc(db, 'drivers', driverCode)
      const dSnap = await tx.get(dRef)
      const curOwed = Number(dSnap.data()?.owedToAdmin ?? 0)
      const curPaid = Number(dSnap.data()?.totalPaid ?? 0)
      const settled = Math.round(curOwed * 100) / 100
      tx.set(dRef, { owedToAdmin: 0, totalPaid: Math.round((curPaid + settled) * 100) / 100 }, { merge: true })
      return { settled }
    })
    return { ok: true, ...result }
  } catch (e) {
    reportError('تسوية الكابتن', e)
    return { ok: false }
  }
}

// ---------------------------------------------------------------------------
//  شات الدعم (v50) — محادثة واحدة لكل رقم موبايل في supportChats/{phone}،
//  ومن v64: كل طلب له خيط لوحده supportChats/{phone}__{orderId} —
//  رسايل عميل واحد عن طلباته المختلفة مبتتكومش في شات واحد، والخيط
//  بيوصل للدعم/الأدمن باسم العميل ورقمه ورقم الطلب والمطعم والحالة.
//  المساعد (زعتر) بيقرا المحادثات من Firestore وبيرد عليها من برّه التطبيق،
//  والأدمن بيرد من لوحة الإدارة. العميل/الكابتن بيشوف محادثته هو بس.
//  (v64) شكل المستند متغيّرش في الحقول الأساسية — الكرون اللي بيرد كل
//  15 دقيقة بيقرا نفس الحقول (messages/lastCustomerAt/lastReplyAt/
//  needsAdmin) فبيرد على الخيوط الجديدة من غير أي تعديل فيه.
// ---------------------------------------------------------------------------

/** (v64) معرّف خيط دعم طلب: `{phone}__{orderId}` — الخيط العام
 *  (مشكلة شخصية) معرّفه رقم التليفون نفسه زي قبل كده. الـ `#` في
 *  رقم المشوار بتتشال عشان المعرّف يبقى ثابت من أي مصدر. */
export function supportThreadIdFor(phone: string, orderId: string | null): string {
  if (!orderId) return phone
  return `${phone}__${orderId.replace(/^#/, '')}`
}

/** يحوّل مستند محادثة دعم من Firestore لكائن SupportChat كامل. */
function normalizeSupportChat(id: string, data: Record<string, unknown>): SupportChat {
  const d = data as unknown as Partial<SupportChat>
  const rawMsgs = Array.isArray(d.messages) ? d.messages : []
  return {
    id,
    phone: d.phone ?? id,
    app: 'delivery-kafr-hakim',
    role: d.role === 'driver' ? 'driver' : 'passenger',
    name: typeof d.name === 'string' ? d.name : '',
    messages: rawMsgs
      .filter((m): m is SupportMessage => !!m && typeof (m as SupportMessage).text === 'string')
      .map((m) => ({
        sender: m.sender === 'admin' ? 'admin' : m.sender === 'agent' ? 'agent' : m.sender === 'support' ? 'support' : 'customer',
        text: m.text,
        createdAt: typeof m.createdAt === 'string' ? m.createdAt : '',
      })),
    orderId: typeof d.orderId === 'string' ? d.orderId : null,
    orderNo: typeof d.orderNo === 'string' ? d.orderNo : null,
    orderKind: d.orderKind === 'ride' || d.orderKind === 'restaurant' ? d.orderKind : null,
    lastCustomerAt: typeof d.lastCustomerAt === 'string' ? d.lastCustomerAt : null,
    lastReplyAt: typeof d.lastReplyAt === 'string' ? d.lastReplyAt : null,
    lastSeenBySupportAt: typeof d.lastSeenBySupportAt === 'string' ? d.lastSeenBySupportAt : null,
    needsAdmin: d.needsAdmin === true,
  }
}

/**
 * اشتراك حي في كل محادثات الدعم — للإدارة بس: أي رسالة جديدة من عميل
 * أو كابتن تظهر فوراً في قسم الدعم عند الأدمن.
 */
export function subscribeSupportChats(cb: (chats: SupportChat[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      collection(db, 'supportChats'),
      (snap) => cb(snap.docs.map((d) => normalizeSupportChat(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة محادثات الدعم', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة محادثات الدعم', e)
    return () => {}
  }
}

/**
 * اشتراك حي في محادثة دعم واحدة (بالمعرّف: رقم التليفون للشات العام،
 * أو `{phone}__{orderId}` لخيط طلب — v64) — الرد من الدعم أو الأدمن
 * يوصل فوراً لشاشة الشات عند العميل/الكابتن، من غير تحديث يدوي.
 */
export function subscribeSupportChat(threadId: string, cb: (chat: SupportChat | null) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      doc(db, 'supportChats', threadId),
      (snap) => cb(snap.exists() ? normalizeSupportChat(snap.id, snap.data() as Record<string, unknown>) : null),
      (err) => reportError('مزامنة شات الدعم', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة شات الدعم', e)
    return () => {}
  }
}

/**
 * (v64) اشتراك حي في كل خيوط الدعم بتاعتي (بالرقم) — الشات العام +
 *  خيوط الطلبات: عشان شارة «فيه رد جديد» تتحسب على كل خيوطي مش على
 *  الخيط المفتوح بس، والعميل يقدر يتنقل بين خيوطه.
 */
export function subscribeMySupportChats(phone: string, cb: (chats: SupportChat[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const q = query(collection(db, 'supportChats'), where('phone', '==', phone))
    const unsub = onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => normalizeSupportChat(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة خيوط الدعم بتاعتي', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة خيوط الدعم بتاعتي', e)
    return () => {}
  }
}

/**
 * يبعت رسالة دعم في معاملة ذرّية: لو المحادثة مش موجودة بتتإنشئ
 * (أول رسالة)، ولو موجودة الرسالة بتتضاف بـ arrayUnion — فبعتتين
 * متزامنتين من جهازين مبيضيّعوش بعض. بيرجع false لو مفيش إعداد
 * Firebase أو فشل الإرسال (والواجهة بتقول للمستخدم يحاول تاني).
 * (v64) `threadId` هو معرّف الخيط (رقم التليفون للشات العام، أو
 * `{phone}__{orderId}` لخيط طلب) — من غيره بيتبعت للشات العام زي
 * قبل كده. `order` بيتخزن على المستند أول ما يتإنشئ عشان الكونسول
 * يعرض بيانات الطلب من الخيط نفسه.
 */
export async function sendSupportMessage(input: {
  phone: string
  role: 'passenger' | 'driver'
  name: string
  sender: SupportMessage['sender']
  text: string
  /** معرّف الخيط — الافتراضي رقم التليفون (الشات العام) */
  threadId?: string
  /** بيانات الطلب اللي الخيط عنه — null للشات العام */
  order?: { id: string; no: string; kind: 'ride' | 'restaurant' } | null
}): Promise<boolean> {
  try {
    const db = getDb()
    if (!db) return false
    const now = new Date().toISOString()
    const msg: SupportMessage = { sender: input.sender, text: input.text, createdAt: now }
    const docId = input.threadId ?? input.phone
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'supportChats', docId)
      const snap = await tx.get(ref)
      if (!snap.exists()) {
        tx.set(ref, {
          phone: input.phone,
          app: 'delivery-kafr-hakim',
          role: input.role,
          name: input.name,
          messages: [msg],
          orderId: input.order?.id ?? null,
          orderNo: input.order?.no ?? null,
          orderKind: input.order?.kind ?? null,
          lastCustomerAt: input.sender === 'customer' ? now : null,
          lastReplyAt: input.sender === 'customer' ? null : now,
          needsAdmin: false,
        })
        return
      }
      const patch: Record<string, unknown> = { messages: arrayUnion(msg) }
      if (input.sender === 'customer') patch.lastCustomerAt = now
      else patch.lastReplyAt = now
      tx.update(ref, patch)
    })
    return true
  } catch (e) {
    reportError('رسالة الدعم', e)
    return false
  }
}

// ---------------------------------------------------------------------------
//  بلاغات الدعم المنظّمة (v25) — مجموعة supportTickets: الكابتن أو العميل
//  بيختار طلبه + نوع المشكلة من قايمة، والبلاغ بيوصل لموظف الدعم مربوط
//  بالطلب. أرقام موظفين الدعم في مستند settings/support {phones: []} —
//  الأدمن بيديرها من لوحة الإدارة، وموظف الدعم بيدخل برقمه + كود OTP
//  زي أي مستخدم (الدور بتاعه كابتن عند الدخول).
// ---------------------------------------------------------------------------

/** يحوّل مستند بلاغ دعم من Firestore لكائن SupportTicket كامل. */
function normalizeSupportTicket(id: string, data: Record<string, unknown>): SupportTicket {
  const d = data as unknown as Partial<SupportTicket>
  return {
    id: d.id ?? id,
    reporterPhone: typeof d.reporterPhone === 'string' ? d.reporterPhone : '',
    reporterRole: d.reporterRole === 'passenger' ? 'passenger' : d.reporterRole === 'restaurant' ? 'restaurant' : 'driver',
    reporterName: typeof d.reporterName === 'string' ? d.reporterName : '',
    kind: d.kind === 'personal' ? 'personal' : 'order',
    orderId: typeof d.orderId === 'string' ? d.orderId : null,
    orderNo: typeof d.orderNo === 'string' ? d.orderNo : null,
    orderKind: d.orderKind === 'ride' ? 'ride' : d.orderKind === 'restaurant' ? 'restaurant' : null,
    stage: d.stage === 'beforePickup' ? 'beforePickup' : d.stage === 'afterPickup' ? 'afterPickup' : null,
    problemKey: typeof d.problemKey === 'string' ? d.problemKey : '',
    problemLabel: typeof d.problemLabel === 'string' ? d.problemLabel : '',
    detail: typeof d.detail === 'string' ? d.detail : null,
    status: d.status === 'resolved' ? 'resolved' : 'open',
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : '',
    resolvedAt: typeof d.resolvedAt === 'string' ? d.resolvedAt : null,
    resolvedBy: typeof d.resolvedBy === 'string' ? d.resolvedBy : null,
  }
}

/**
 * اشتراك حي في كل بلاغات الدعم — لموظف الدعم والإدارة بس: أي بلاغ جديد
 * يظهر فوراً في كونسول الدعم.
 */
export function subscribeSupportTickets(cb: (tickets: SupportTicket[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      collection(db, 'supportTickets'),
      (snap) => cb(snap.docs.map((d) => normalizeSupportTicket(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة بلاغات الدعم', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة بلاغات الدعم', e)
    return () => {}
  }
}

/**
 * ينشئ بلاغ دعم جديد — بيرجع معرّف البلاغ، أو null لو مفيش إعداد
 * Firebase أو فشل الحفظ. المعرف «TK-<وقت>» فريد عملياً (بلاغان في نفس
 * الميلي ثانية من جهازين مختلفين مستحيل يتساووا في المعرف + المحتوى).
 */
export async function createSupportTicket(input: {
  reporterPhone: string
  reporterRole: SupportTicket['reporterRole']
  reporterName: string
  kind: SupportTicket['kind']
  orderId: string | null
  orderNo: string | null
  orderKind: SupportTicket['orderKind']
  stage: SupportTicket['stage']
  problemKey: string
  problemLabel: string
  /** تفاصيل إضافية كتبها المُبلِّغ (اختياري) — بتتحفظ على البلاغ نفسه */
  detail?: string | null
}): Promise<string | null> {
  try {
    const db = getDb()
    if (!db) return null
    const id = `TK-${Date.now()}`
    const ticket: SupportTicket = {
      id,
      reporterPhone: input.reporterPhone,
      reporterRole: input.reporterRole,
      reporterName: input.reporterName,
      kind: input.kind,
      orderId: input.orderId,
      orderNo: input.orderNo,
      orderKind: input.orderKind,
      stage: input.stage,
      problemKey: input.problemKey,
      problemLabel: input.problemLabel,
      detail: input.detail ?? null,
      status: 'open',
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      resolvedBy: null,
    }
    await saveDoc('supportTickets', id, ticket as unknown as Record<string, unknown>)
    return id
  } catch (e) {
    reportError('إنشاء بلاغ الدعم', e)
    return null
  }
}

/** يحدّث بلاغ دعم (حلّه مثلاً) — دمج على المستند الموجود. */
export async function updateSupportTicket(id: string, patch: Record<string, unknown>): Promise<void> {
  await saveDoc('supportTickets', id, patch)
}

/**
 * اشتراك حي في بلاغاتي أنا بس (v28) — للكابتن/العميل: أي بلاغ بعتّه
 * يظهر فوراً من غير ما يشوف بلاغات غيره (الاشتراك الكامل للإدارة وموظف الدعم بس).
 */
export function subscribeMySupportTickets(phone: string, cb: (tickets: SupportTicket[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const q = query(collection(db, 'supportTickets'), where('reporterPhone', '==', phone))
    const unsub = onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => normalizeSupportTicket(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة بلاغاتي', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة بلاغاتي', e)
    return () => {}
  }
}

// ---------------------------------------------------------------------------
//  شات الطلب بين الكابتن والعميل (v28) — مجموعة orderChats: محادثة واحدة
//  لكل طلب شغال، الكابتن والعميل بيكلموا بعض عن الطلب ده من غير ما حد
//  يشوف رقم التاني. معرّف الخيط ثابت من الطرفين (نفس الدالة تحت)، فالطرفين
//  بيشوفوا نفس المحادثة ونفس عدّاد غير المقروء.
// ---------------------------------------------------------------------------

/**
 * معرّف خيط شات الطلب (v28) — أوردر مطعم: `rest-{id}` (id هو معرّف
 * المستند RO-…)؛ مشوار: `ride-{أرقام orderNo}` (orderNo زي #10001 →
 * ride-10001). البادئة بتمنع أي تصادم بين نوعي الطلبات.
 */
export function orderChatThreadId(kind: 'ride' | 'restaurant', id: string): string {
  return kind === 'ride' ? `ride-${id.replace(/\D/g, '')}` : `rest-${id}`
}

/** يحوّل مستند شات طلب من Firestore لكائن OrderChat كامل. */
function normalizeOrderChat(id: string, data: Record<string, unknown>): OrderChat {
  const d = data as unknown as Partial<OrderChat>
  const rawMessages: unknown[] = Array.isArray(d.messages) ? (d.messages as unknown[]) : []
  const messages: OrderChatMessage[] = rawMessages
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object' && typeof (m as Record<string, unknown>).text === 'string')
    .map((m) => ({
      sender: m.sender === 'driver' ? ('driver' as const) : ('customer' as const),
      text: m.text as string,
      createdAt: typeof m.createdAt === 'string' ? m.createdAt : '',
    }))
  return {
    id: d.id ?? id,
    orderId: typeof d.orderId === 'string' ? d.orderId : '',
    orderNo: typeof d.orderNo === 'string' ? d.orderNo : '',
    orderKind: d.orderKind === 'ride' ? 'ride' : 'restaurant',
    customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : '',
    customerName: typeof d.customerName === 'string' ? d.customerName : '',
    driverCode: typeof d.driverCode === 'string' ? d.driverCode : '',
    driverName: typeof d.driverName === 'string' ? d.driverName : '',
    messages,
    updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
    unreadDriver: typeof d.unreadDriver === 'number' ? d.unreadDriver : 0,
    unreadCustomer: typeof d.unreadCustomer === 'number' ? d.unreadCustomer : 0,
  }
}

/**
 * اشتراك حي في محادثة طلب واحدة (بالخيط) — أي رسالة جديدة من الطرف
 * التاني تظهر فوراً وتحدّث الشارة الحمرا، من غير تحديث يدوي.
 */
export function subscribeOrderChat(threadId: string, cb: (chat: OrderChat | null) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      doc(db, 'orderChats', threadId),
      (snap) => cb(snap.exists() ? normalizeOrderChat(snap.id, snap.data() as Record<string, unknown>) : null),
      (err) => reportError('مزامنة شات الطلب', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة شات الطلب', e)
    return () => {}
  }
}

export interface OrderChatMeta {
  orderId: string
  orderNo: string
  orderKind: 'ride' | 'restaurant'
  customerPhone: string
  customerName: string
  driverCode: string
  driverName: string
}

/**
 * يبعت رسالة في شات الطلب في معاملة ذرّية: لو المحادثة مش موجودة بتتإنشئ
 * (أول رسالة) ببيانات الطلب والطرفين، ولو موجودة الرسالة بتتضاف بـ
 * arrayUnion وعدّاد غير المقروء عند الطرف التاني بيزيد بـ 1 — فبعتتين
 * متزامنتين من جهازين مبيضيّعوش بعض. بيرجع false لو مفيش إعداد Firebase
 * أو فشل الإرسال (والواجهة بتقول للمستخدم يحاول تاني).
 */
export async function sendOrderChatMessage(threadId: string, sender: 'customer' | 'driver', text: string, meta: OrderChatMeta): Promise<boolean> {
  try {
    const db = getDb()
    if (!db) return false
    const now = new Date().toISOString()
    const msg: OrderChatMessage = { sender, text, createdAt: now }
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'orderChats', threadId)
      const snap = await tx.get(ref)
      if (!snap.exists()) {
        tx.set(ref, {
          id: threadId,
          orderId: meta.orderId,
          orderNo: meta.orderNo,
          orderKind: meta.orderKind,
          customerPhone: meta.customerPhone,
          customerName: meta.customerName,
          driverCode: meta.driverCode,
          driverName: meta.driverName,
          messages: [msg],
          updatedAt: now,
          unreadDriver: sender === 'customer' ? 1 : 0,
          unreadCustomer: sender === 'driver' ? 1 : 0,
        })
        return
      }
      tx.update(ref, {
        messages: arrayUnion(msg),
        updatedAt: now,
        ...(sender === 'customer' ? { unreadDriver: increment(1) } : { unreadCustomer: increment(1) }),
      })
    })
    return true
  } catch (e) {
    reportError('رسالة شات الطلب', e)
    return false
  }
}

/** يصفّر عدّاد غير المقروء عند طرف — بيتنده لما الطرف يفتح الشات. */
export async function markOrderChatRead(threadId: string, side: 'driver' | 'customer'): Promise<void> {
  await saveDoc('orderChats', threadId, side === 'driver' ? { unreadDriver: 0 } : { unreadCustomer: 0 })
}

/**
 * اشتراك حي في أرقام موظفين الدعم — مستند settings/support {phones: []}:
 * أي إضافة/حذف من الأدمن توصل فوراً لكل الأجهزة، فالموظف يدخل بدوره
 * من غير ما يحتاج نسخة جديدة.
 */
export function subscribeSupportPhones(cb: (phones: string[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      doc(db, 'settings', 'support'),
      (snap) => {
        const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {}
        const phones = Array.isArray(data.phones) ? data.phones.filter((p): p is string => typeof p === 'string') : []
        cb(phones)
      },
      (err) => reportError('مزامنة أرقام الدعم', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة أرقام الدعم', e)
    return () => {}
  }
}

/** يقرأ أرقام موظفين الدعم مرة واحدة — [] لو المستند لسه متعملش. */
export async function loadSupportPhones(): Promise<string[]> {
  const docData = await loadDoc('settings', 'support')
  if (!docData) return []
  return Array.isArray(docData.phones) ? docData.phones.filter((p): p is string => typeof p === 'string') : []
}

/** يحفظ أرقام موظفين الدعم — الأدمن بس هو اللي بيناديها. */
export async function saveSupportPhones(phones: string[]): Promise<void> {
  await saveDoc('settings', 'support', { phones })
}

// ---------------------------------------------------------------------------
//  مراقبة المناديب (v68) — تنبيهات + تقارير شفتات + مرتبات + موظف متابعة
// ---------------------------------------------------------------------------

/** يحوّل مستند تنبيه مراقبة لكائن كامل. */
function normalizeMonitoringAlert(id: string, data: Record<string, unknown>): MonitoringAlert {
  const d = data as unknown as Partial<MonitoringAlert>
  return {
    id: d.id ?? id,
    driverCode: d.driverCode ?? '',
    driverName: d.driverName ?? 'كابتن',
    kind: (['latePickup', 'lateDeliver', 'lateConfirm', 'idle', 'noMove', 'offlineMidShift', 'shiftEnded', 'locationOff', 'breakdown', 'vanished', 'lateShift', 'absentShift'].includes(d.kind as string) ? d.kind : 'idle') as MonitoringAlert['kind'],
    orderId: d.orderId ?? null,
    orderNo: typeof d.orderNo === 'string' ? d.orderNo : null,
    message: d.message ?? '',
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
    resolved: d.resolved ?? false,
    lat: typeof d.lat === 'number' ? d.lat : null,
    lng: typeof d.lng === 'number' ? d.lng : null,
  }
}

/** يحفظ تنبيه مراقبة واحد — الكابتن بيكتبه لما يكتشف مخالفة، والأدمن وموظف المتابعة بيشوفوه فوراً. */
export async function saveMonitoringAlert(alert: MonitoringAlert): Promise<void> {
  await saveDoc('monitoringAlerts', alert.id, { ...alert })
}

/** اشتراك حي في تنبيهات المراقبة — للأدمن وموظف المتابعة. */
export function subscribeMonitoringAlerts(cb: (alerts: MonitoringAlert[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      query(collection(db, 'monitoringAlerts'), limit(100)),
      (snap) => cb(snap.docs.map((d) => normalizeMonitoringAlert(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة تنبيهات المراقبة', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة تنبيهات المراقبة', e)
    return () => {}
  }
}

/** (v72) يحوّل مستند طلب انضمام كمندوب مطاعم لكائن كامل. */
function normalizeCourierApplication(id: string, data: Record<string, unknown>): CourierApplication {
  const d = data as unknown as Partial<CourierApplication>
  return {
    id: d.id ?? id,
    driverCode: d.driverCode ?? '',
    driverName: d.driverName ?? 'كابتن',
    phone: d.phone ?? '',
    vehicle: d.vehicle === 'motorcycle' ? 'motorcycle' : 'tuk-tuk',
    status: d.status === 'approved' ? 'approved' : d.status === 'rejected' ? 'rejected' : 'pending',
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
    decidedAt: typeof d.decidedAt === 'number' ? d.decidedAt : null,
    decidedBy: typeof d.decidedBy === 'string' ? d.decidedBy : null,
  }
}

/** (v72) يحفظ طلب انضمام كمندوب مطاعم — كابتن المشاوير بيبعته من
 *  ملفه الشخصي، والأدمن/المشرف بيقرر عليه من لوحة الإدارة أو المتابعة. */
export async function saveCourierApplication(app: CourierApplication): Promise<void> {
  await saveDoc('courierApplications', app.id, { ...app })
}

/** (v72) اشتراك حي في طلبات الانضمام — للأدمن وموظف المتابعة. */
export function subscribeCourierApplications(cb: (apps: CourierApplication[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      query(collection(db, 'courierApplications'), limit(100)),
      (snap) => cb(snap.docs.map((d) => normalizeCourierApplication(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة طلبات الانضمام', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة طلبات الانضمام', e)
    return () => {}
  }
}

// ---------------------------------------------------------------------------
//  تسجيل كابتن جديد بموافقة الأدمن (v83) — مستند
//  captainApplications/{phone} (المعرّف هو رقم التليفون E.164: طلب
//  واحد لكل رقم)، والصور الخمس مستندات منفصلة في المجموعة الفرعية
//  captainApplications/{phone}/photos/{key} (Data URL مضغوطة) —
//  5 صور في مستند واحد كانت هتعدي حد الـ 1MB بتاع Firestore.
// ---------------------------------------------------------------------------

export function normalizeCaptainApplication(id: string, data: Record<string, unknown>): CaptainApplication {
  const d = data as unknown as Partial<CaptainApplication>
  return {
    id: d.id ?? id,
    phone: d.phone ?? id,
    name: d.name ?? 'كابتن',
    vehicle: d.vehicle === 'motorcycle' ? 'motorcycle' : 'tuk-tuk',
    appNo: typeof d.appNo === 'number' ? d.appNo : 0,
    status: d.status === 'approved' ? 'approved' : d.status === 'rejected' ? 'rejected' : 'pending',
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
    decidedAt: typeof d.decidedAt === 'number' ? d.decidedAt : null,
    decidedBy: typeof d.decidedBy === 'string' ? d.decidedBy : null,
    rejectReason: typeof d.rejectReason === 'string' ? d.rejectReason : null,
    skippedAt: typeof d.skippedAt === 'number' ? d.skippedAt : null,
  }
}

/** (v83) يحفظ طلب تسجيل كابتن — الكابتن بيبعته من الاستمارة،
 *  والأدمن/المشرف بيقرر عليه من لوحة الإدارة أو المتابعة. */
export async function saveCaptainApplication(app: CaptainApplication): Promise<void> {
  await saveDoc('captainApplications', app.id, { ...app })
}

/** (v83) اشتراك حي في طلبات تسجيل الكباتن — للأدمن وموظف المتابعة. */
export function subscribeCaptainApplications(cb: (apps: CaptainApplication[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      query(collection(db, 'captainApplications'), limit(100)),
      (snap) => cb(snap.docs.map((d) => normalizeCaptainApplication(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة طلبات تسجيل الكباتن', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة طلبات تسجيل الكباتن', e)
    return () => {}
  }
}

/** (v83) اشتراك حي في طلب تسجيل رقم واحد — الكابتن المتقدم بيشوف
 *  حالة طلبه (معلق/متوافق/مرفوض) لحظياً من غير ما يعيد الدخول. */
export function subscribeCaptainApplication(phone: string, cb: (app: CaptainApplication | null) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      doc(db, 'captainApplications', phone),
      (snap) => cb(snap.exists() ? normalizeCaptainApplication(snap.id, snap.data() as Record<string, unknown>) : null),
      (err) => reportError('مزامنة طلب التسجيل', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة طلب التسجيل', e)
    return () => {}
  }
}

/** (v83) يحفظ صورة واحدة من صور طلب التسجيل — مستند منفصل في
 *  المجموعة الفرعية (عشان حد الـ 1MB للمستند الواحد). */
export async function saveCaptainApplicationPhoto(phone: string, key: CaptainApplicationPhotoKey, dataUrl: string): Promise<void> {
  await saveDoc(`captainApplications/${phone}/photos`, key, { dataUrl })
}

/** (v83) يقرأ صورة واحدة من صور طلب التسجيل — null لو لسه مرفعتش. */
export async function loadCaptainApplicationPhoto(phone: string, key: CaptainApplicationPhotoKey): Promise<string | null> {
  const docData = await loadDoc(`captainApplications/${phone}/photos`, key)
  const url = docData?.dataUrl
  return typeof url === 'string' && url ? url : null
}

/** (v83) يقرأ صور طلب التسجيل الخمس — اللي اترفع بس بيتملي. */
export async function loadCaptainApplicationPhotos(phone: string): Promise<Partial<Record<CaptainApplicationPhotoKey, string>>> {
  const keys: CaptainApplicationPhotoKey[] = ['selfie', 'idFront', 'idBack', 'idWithSelfie', 'vehicle']
  const out: Partial<Record<CaptainApplicationPhotoKey, string>> = {}
  await Promise.all(
    keys.map(async (key) => {
      const url = await loadCaptainApplicationPhoto(phone, key)
      if (url) out[key] = url
    }),
  )
  return out
}

/** (v83) رقم طلب تسجيل متسلسل — عدّاد مستقل (settings/counters.captainAppSeq):
 *  أول طلب #101، وبعدين #102... بمعاملة ذرّية عشان طلبين ميتكررش رقمهم. */
export async function nextCaptainApplicationNumber(): Promise<number> {
  try {
    const db = getDb()
    if (!db) return 100 + Math.floor(Math.random() * 900)
    const n = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'settings', 'counters')
      const snap = await tx.get(ref)
      const cur = Number(snap.data()?.captainAppSeq ?? 0)
      tx.set(ref, { captainAppSeq: increment(1) }, { merge: true })
      return cur + 1
    })
    return 100 + n
  } catch (e) {
    reportError('رقم طلب التسجيل', e)
    return 100 + Math.floor(Math.random() * 900)
  }
}

/** يحوّل مستند تقرير شفت لكائن كامل. */
function normalizeShiftReport(id: string, data: Record<string, unknown>): ShiftReport {
  const d = data as unknown as Partial<ShiftReport>
  return {
    id: d.id ?? id,
    driverCode: d.driverCode ?? '',
    driverName: d.driverName ?? 'كابتن',
    shift: d.shift === 'shift2' ? 'shift2' : 'shift1',
    date: d.date ?? '',
    startedAt: typeof d.startedAt === 'number' ? d.startedAt : 0,
    endedAt: typeof d.endedAt === 'number' ? d.endedAt : 0,
    ordersDelivered: d.ordersDelivered ?? 0,
    ridesCompleted: d.ridesCompleted ?? 0,
    avgMinutesPerOrder: d.avgMinutesPerOrder ?? 0,
    idleMinutes: d.idleMinutes ?? 0,
    lateCount: d.lateCount ?? 0,
    distanceKm: d.distanceKm ?? 0,
    offlineCount: d.offlineCount ?? 0,
    offlineMinutes: d.offlineMinutes ?? 0,
    lateMinutes: d.lateMinutes ?? 0,
    absent: d.absent ?? false,
    // (v73) دقايق البريك — تقارير قديمة من غير الحقل = 0
    breakMinutes: typeof d.breakMinutes === 'number' && Number.isFinite(d.breakMinutes) ? d.breakMinutes : 0,
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
  }
}

/** يحفظ تقرير شفت واحد — بيتكتب لما شفت الكابتن يخلص. */
export async function saveShiftReport(report: ShiftReport): Promise<void> {
  await saveDoc('shiftReports', report.id, { ...report })
}

/** اشتراك حي في تقارير الشفتات — للأدمن وموظف المتابعة. */
export function subscribeShiftReports(cb: (reports: ShiftReport[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      query(collection(db, 'shiftReports'), limit(200)),
      (snap) => cb(snap.docs.map((d) => normalizeShiftReport(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة تقارير الشفتات', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة تقارير الشفتات', e)
    return () => {}
  }
}

// ---------------------------------------------------------------------------
//  التحصيل اليومي (v73) — مستند courierDues/{driverCode}_{YYYY-MM-DD}:
//  عمولة المطعم المخصومة عند الاستلام + أجرة التوصيل لكل طلب اتوصل في
//  اليوم. بيتسجل عند تأكيد التوصيل (معاملة ذرّية — نفس الطلب ميتسجلش
//  مرتين)، والأدمن بيعلّم «تم التحصيل» لما يستلم الكاش آخر الشيفت.
// ---------------------------------------------------------------------------

function normalizeCourierDue(id: string, data: Record<string, unknown>): CourierDue {
  const d = data as unknown as Partial<CourierDue>
  const lines = Array.isArray(d.lines)
    ? (d.lines as CourierDueLine[]).filter((l) => l && typeof l.orderNo === 'string')
    : []
  return {
    id: d.id ?? id,
    driverCode: d.driverCode ?? '',
    driverName: d.driverName ?? 'مندوب',
    date: d.date ?? '',
    lines,
    totalCommission: typeof d.totalCommission === 'number' ? d.totalCommission : lines.reduce((s, l) => s + (l.commission || 0), 0),
    totalDeliveryFees: typeof d.totalDeliveryFees === 'number' ? d.totalDeliveryFees : lines.reduce((s, l) => s + (l.deliveryFee || 0), 0),
    total: typeof d.total === 'number' ? d.total : lines.reduce((s, l) => s + (l.commission || 0) + (l.deliveryFee || 0), 0),
    collected: d.collected ?? false,
    collectedAt: typeof d.collectedAt === 'number' ? d.collectedAt : null,
    collectedBy: typeof d.collectedBy === 'string' ? d.collectedBy : null,
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
    updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
  }
}

/** يسجّل طلب متوصّل في مستحق اليوم بتاع المندوب — معاملة ذرّية؛ نفس
 *  الطلب لو اتسجل قبل كده (دوسة مكررة) مبيتضفش تاني. التاريخ بتوقيت
 *  القاهرة (من وقت التسليم). */
export async function accrueCourierDueTx(
  orderNo: string,
  food: number,
  commission: number,
  deliveryFee: number,
  driverCode: string,
  driverName: string,
  deliveredAt: number,
): Promise<{ ok: boolean }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const date = cairoDateStr(deliveredAt)
    const id = `${driverCode}_${date}`
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'courierDues', id)
      const snap = await tx.get(ref)
      const cur = snap.exists() ? (snap.data() as Record<string, unknown>) : null
      const lines: CourierDueLine[] = Array.isArray(cur?.lines)
        ? [...(cur!.lines as CourierDueLine[])]
        : []
      // نفس الطلب متسجل قبل كده — دوسة توصيل مكررة، مفيش ازدواج.
      if (lines.some((l) => l.orderNo === orderNo)) return
      lines.push({ orderNo, food, commission, deliveryFee, deliveredAt })
      const totalCommission = Math.round(lines.reduce((s, l) => s + (l.commission || 0), 0) * 100) / 100
      const totalDeliveryFees = Math.round(lines.reduce((s, l) => s + (l.deliveryFee || 0), 0) * 100) / 100
      tx.set(
        ref,
        {
          id,
          driverCode,
          driverName,
          date,
          lines,
          totalCommission,
          totalDeliveryFees,
          total: Math.round((totalCommission + totalDeliveryFees) * 100) / 100,
          collected: cur?.collected === true,
          collectedAt: (cur?.collectedAt as number | null) ?? null,
          collectedBy: (cur?.collectedBy as string | null) ?? null,
          createdAt: (cur?.createdAt as number) ?? deliveredAt,
          updatedAt: Date.now(),
        },
        { merge: true },
      )
    })
    return { ok: true }
  } catch (e) {
    reportError('مستحق يومي', e)
    return { ok: false }
  }
}

/** الأدمن بيعلّم مستحق اليوم «تم التحصيل» — معاملة ذرّية: المستند
 *  بيتعلّم متحصل (بالوقت ورقم الأدمن)، والمبلغ بيتخصم من اللي على
 *  المندوب للإدارة (اتسجل عليه عند كل تسليم) وبيتضاف لإجمالي ما
 *  سدده. لو متحصّل قبل كده بيرجع alreadyCollected. */
export async function collectCourierDueTx(
  docId: string,
  adminCode: string,
): Promise<{ ok: boolean; total?: number; alreadyCollected?: boolean }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const result = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'courierDues', docId)
      const snap = await tx.get(ref)
      if (!snap.exists()) return { ok: false as const, alreadyCollected: false as const, total: 0 }
      const data = snap.data() as Record<string, unknown>
      if (data.collected === true) return { ok: false as const, alreadyCollected: true as const, total: 0 }
      const total = Math.round(Number(data.total ?? 0) * 100) / 100
      const driverCode = String(data.driverCode ?? '')
      const dRef = doc(db, 'drivers', driverCode)
      const dSnap = await tx.get(dRef)
      const curOwed = Number(dSnap.data()?.owedToAdmin ?? 0)
      const curPaid = Number(dSnap.data()?.totalPaid ?? 0)
      tx.set(ref, { collected: true, collectedAt: Date.now(), collectedBy: adminCode, updatedAt: Date.now() }, { merge: true })
      tx.set(
        dRef,
        {
          owedToAdmin: Math.max(0, Math.round((curOwed - total) * 100) / 100),
          totalPaid: Math.round((curPaid + total) * 100) / 100,
        },
        { merge: true },
      )
      return { ok: true as const, alreadyCollected: false as const, total }
    })
    if (!result.ok) return { ok: false, alreadyCollected: result.alreadyCollected }
    return { ok: true, total: result.total }
  } catch (e) {
    reportError('تحصيل يومي', e)
    return { ok: false }
  }
}

/** اشتراك حي في مستحقات المناديب اليومية — للأدمن وموظف المتابعة. */
export function subscribeCourierDues(cb: (dues: CourierDue[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      query(collection(db, 'courierDues'), limit(200)),
      (snap) => cb(snap.docs.map((d) => normalizeCourierDue(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة المستحقات اليومية', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة المستحقات اليومية', e)
    return () => {}
  }
}

/** (v69) حفظ فترة انقطاع اتصال — المندوب نفسه بيبعتها لما النت يرجع
 *  (id ثابت لكل فترة عشان إعادة الإرسال متكررش السجل). */
export async function saveOfflineGap(gap: OfflineGap): Promise<void> {
  await saveDoc('offlineGaps', gap.id, { ...gap })
}

/** (v69) حفظ مسار GPS اللي اتسجّل وهو أوفلاين — سجل واحد لكل فترة
 *  انقطاع، بيتبعت لما النت يرجع. */
export async function saveLocationTrail(trail: LocationTrail): Promise<void> {
  await saveDoc('locationTrails', trail.id, { ...trail })
}

/** (v69) اشتراك حي في فترات انقطاع الاتصال — للأدمن وموظف المتابعة. */
export function subscribeOfflineGaps(cb: (gaps: OfflineGap[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      query(collection(db, 'offlineGaps'), limit(200)),
      (snap) => cb(snap.docs.map((d) => {
        const g = d.data() as unknown as Partial<OfflineGap>
        return {
          id: g.id ?? d.id,
          driverCode: g.driverCode ?? '',
          driverName: g.driverName ?? 'كابتن',
          from: typeof g.from === 'number' ? g.from : 0,
          to: typeof g.to === 'number' ? g.to : 0,
          minutes: typeof g.minutes === 'number' ? g.minutes : 0,
          createdAt: typeof g.createdAt === 'number' ? g.createdAt : 0,
        } as OfflineGap
      })),
      (err) => reportError('مزامنة فترات الانقطاع', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة فترات الانقطاع', e)
    return () => {}
  }
}

/** يحوّل مستند سجل مرتب لكائن كامل. */
function normalizeSalaryPayment(id: string, data: Record<string, unknown>): SalaryPayment {
  const d = data as unknown as Partial<SalaryPayment>
  return {
    id: d.id ?? id,
    driverCode: d.driverCode ?? '',
    driverName: d.driverName ?? 'كابتن',
    month: d.month ?? '',
    amount: typeof d.amount === 'number' ? d.amount : 0,
    paid: d.paid ?? false,
    paidAt: typeof d.paidAt === 'number' ? d.paidAt : null,
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
  }
}

/** يحفظ سجل مرتب شهري — الأدمن بينشئه ويعلّم عليه «اتدفع». */
export async function saveSalaryPayment(p: SalaryPayment): Promise<void> {
  await saveDoc('salaryPayments', p.id, { ...p })
}

/** اشتراك حي في سجلات المرتبات — للأدمن بس. */
export function subscribeSalaryPayments(cb: (payments: SalaryPayment[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      query(collection(db, 'salaryPayments'), limit(200)),
      (snap) => cb(snap.docs.map((d) => normalizeSalaryPayment(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة المرتبات', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة المرتبات', e)
    return () => {}
  }
}

/** اشتراك حي في أرقام موظفين المتابعة — نفس نمط أرقام الدعم (settings/monitoring). */
export function subscribeMonitoringPhones(cb: (phones: string[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      doc(db, 'settings', 'monitoring'),
      (snap) => {
        const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {}
        const phones = Array.isArray(data.phones) ? data.phones.filter((p): p is string => typeof p === 'string') : []
        cb(phones)
      },
      (err) => reportError('مزامنة أرقام المتابعة', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة أرقام المتابعة', e)
    return () => {}
  }
}

/** يقرأ أرقام موظفين المتابعة مرة واحدة — [] لو المستند لسه متعملش. */
export async function loadMonitoringPhones(): Promise<string[]> {
  const docData = await loadDoc('settings', 'monitoring')
  if (!docData) return []
  return Array.isArray(docData.phones) ? docData.phones.filter((p): p is string => typeof p === 'string') : []
}

/** يحفظ أرقام موظفين المتابعة — الأدمن بس هو اللي بيناديها. */
export async function saveMonitoringPhones(phones: string[]): Promise<void> {
  await saveDoc('settings', 'monitoring', { phones })
}

// ---------------------------------------------------------------------------
//  مكالمات صوتية VoIP (v52) — الإشارة عبر مستند واحد لكل رحلة:
//  calls/{orderNo} — offer/answer + مرشحو ICE + حالة المكالمة.
//  المستند بيتكتب مرة واحدة عند بدء المكالمة، وبعدها تحديثات صغيرة
//  (الإجابة، المرشحون، الإنهاء). الصوت نفسه WebRTC مباشر بين الجهازين.
// ---------------------------------------------------------------------------

/** يحوّل مستند مكالمة من Firestore لكائن RideCall كامل. */
function normalizeCall(id: string, data: Record<string, unknown>): RideCall {
  const d = data as unknown as Partial<RideCall>
  const sdp = (v: unknown): { type: string; sdp: string } | null => {
    if (!v || typeof v !== 'object') return null
    const o = v as { type?: unknown; sdp?: unknown }
    return typeof o.type === 'string' && typeof o.sdp === 'string' ? { type: o.type, sdp: o.sdp } : null
  }
  const cands = (v: unknown): RTCIceCandidateInit[] => (Array.isArray(v) ? (v as RTCIceCandidateInit[]) : [])
  return {
    rideId: d.rideId ?? id,
    status: d.status === 'active' || d.status === 'ended' || d.status === 'declined' ? d.status : 'ringing',
    callerRole: d.callerRole === 'driver' ? 'driver' : 'passenger',
    callerName: typeof d.callerName === 'string' ? d.callerName : '',
    offer: sdp(d.offer),
    answer: sdp(d.answer),
    callerCandidates: cands(d.callerCandidates),
    calleeCandidates: cands(d.calleeCandidates),
    updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
  }
}

/**
 * اشتراك حي في مستند مكالمة رحلة واحدة — أي تغيير (رنين، إجابة،
 * مرشح ICE جديد، إنهاء) يوصل فوراً للطرفين. null لو المستند
 * مش موجود لسه (مفيش مكالمة). في الوضع التجريبي المحلي يرجع فاضي.
 */
export function subscribeCall(rideId: string, cb: (call: RideCall | null) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      doc(db, 'calls', rideId),
      (snap) => cb(snap.exists() ? normalizeCall(snap.id, snap.data() as Record<string, unknown>) : null),
      (err) => reportError('مزامنة المكالمة', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة المكالمة', e)
    return () => {}
  }
}

/** ينشئ مستند المكالمة (أول ما المتصل يبدأ مكالمة) — false لو مفيش إعداد. */
export async function createCallDoc(call: RideCall): Promise<boolean> {
  try {
    const db = getDb()
    if (!db) return false
    await setDoc(doc(db, 'calls', call.rideId), call as unknown as Record<string, unknown>)
    return true
  } catch (e) {
    reportError('إنشاء المكالمة', e)
    return false
  }
}

/** يحدّث مستند مكالمة (الإجابة، الحالة، الإنهاء) — بيرجع false لو فشل. */
export async function updateCallDoc(rideId: string, patch: Record<string, unknown>): Promise<boolean> {
  try {
    const db = getDb()
    if (!db) return false
    await setDoc(doc(db, 'calls', rideId), { ...patch, updatedAt: Date.now() }, { merge: true })
    return true
  } catch (e) {
    reportError('تحديث المكالمة', e)
    return false
  }
}

/** يضيف مرشح ICE لمستند المكالمة (arrayUnion — مبيضيّعش المرشحين اللي قبله). */
export async function addCallCandidate(
  rideId: string,
  side: 'caller' | 'callee',
  candidate: RTCIceCandidateInit,
): Promise<void> {
  try {
    const db = getDb()
    if (!db) return
    const field = side === 'caller' ? 'callerCandidates' : 'calleeCandidates'
    await setDoc(doc(db, 'calls', rideId), { [field]: arrayUnion(candidate), updatedAt: Date.now() }, { merge: true })
  } catch (e) {
    reportError('مرشح ICE', e)
  }
}

// ---------------------------------------------------------------------------
//  المطاعم — مجموعات Firestore:
//    restaurants/{id}        — المطعم: الاسم، صاحب المطعم، العنوان، approved، commissionRate
//    menuItems/{id}          — صنف في منيو مطعم: restaurantId + الاسم + السعر + available
//    restaurantOrders/{id}   — طلب أكل: الأصناف + foodTotal + deliveryFee + commission
//                              + status + كابتن الموتوسيكل اللي هيوصله
//  الدفع كاش عند الاستلام في v1 — مفيش دفع أونلاين.
// ---------------------------------------------------------------------------

function normalizeRestaurant(id: string, data: Record<string, unknown>): Restaurant {
  const d = data as unknown as Partial<Restaurant>
  return {
    id: d.id ?? id,
    name: d.name ?? 'مطعم',
    category: (['ful', 'grill', 'pizza', 'pharmacy', 'other'].includes(d.category as string) ? d.category : 'other') as RestaurantCategory,
    ownerPhone: d.ownerPhone ?? '',
    description: d.description ?? '',
    address: d.address ?? '',
    photoUrl: d.photoUrl ?? null,
    lat: typeof d.lat === 'number' ? d.lat : null,
    lng: typeof d.lng === 'number' ? d.lng : null,
    approved: d.approved ?? false,
    // (v34) حالة الفتح/القفل — غياب الحقل = مفتوح (fail-open).
    acceptingOrders: d.acceptingOrders ?? true,
    commissionRate: d.commissionRate ?? RESTAURANT_COMMISSION_RATE,
    createdAt: d.createdAt ?? Date.now(),
  }
}

function normalizeMenuItem(id: string, data: Record<string, unknown>): MenuItem {
  const d = data as unknown as Partial<MenuItem>
  // (v75) الحقول الاختيارية — بتعدّي زي ما هي بعد تحقق بسيط من
  // الشكل، عشان الخيارات (أحجام/إضافات/تبويب) توصل للعرض.
  const sizes = Array.isArray(d.sizes)
    ? d.sizes
        .filter((s): s is { id: string; name: string; priceAdd: number } => !!s && typeof s.id === 'string' && typeof s.name === 'string')
        .map((s) => ({ id: s.id, name: s.name, priceAdd: typeof s.priceAdd === 'number' ? s.priceAdd : 0 }))
    : []
  const addons = Array.isArray(d.addons)
    ? d.addons
        .filter((a): a is { id: string; name: string; price: number } => !!a && typeof a.id === 'string' && typeof a.name === 'string')
        .map((a) => ({ id: a.id, name: a.name, price: typeof a.price === 'number' ? a.price : 0 }))
    : []
  const category = typeof d.category === 'string' && d.category.trim() ? d.category.trim() : undefined
  return {
    id: d.id ?? id,
    restaurantId: d.restaurantId ?? '',
    name: d.name ?? 'صنف',
    price: d.price ?? 0,
    description: d.description ?? '',
    photoUrl: d.photoUrl ?? null,
    available: d.available ?? true,
    ...(category ? { category } : {}),
    ...(sizes.length > 0 ? { sizes } : {}),
    ...(addons.length > 0 ? { addons } : {}),
  }
}

function normalizeRestaurantOrder(id: string, data: Record<string, unknown>): RestaurantOrder {
  const d = data as unknown as Partial<RestaurantOrder>
  return {
    id: d.id ?? id,
    // (v22) طلبات قديمة (قبل v22) ملهاش orderNo — '' والعرض بيرجع
    // لآخر أرقام المعرّف (انظر orderDisplayNo/orderPickupCode).
    orderNo: d.orderNo ?? '',
    restaurantId: d.restaurantId ?? '',
    restaurantName: d.restaurantName ?? 'مطعم',
    customerName: d.customerName ?? 'عميل',
    customerPhone: d.customerPhone ?? '',
    // (v95) معرّف جهاز العميل وقت إنشاء الطلب — طلبات قديمة = null.
    deviceId: typeof d.deviceId === 'string' ? d.deviceId : null,
    items: d.items ?? [],
    foodTotal: d.foodTotal ?? 0,
    deliveryFee: d.deliveryFee ?? 0,
    commission: d.commission ?? 0,
    // (v73) نموذج العمولة — طلبات قديمة من غير الحقل = legacy.
    commissionModel: d.commissionModel === 'courier-deduct' ? 'courier-deduct' : 'legacy',
    commissionRate: typeof d.commissionRate === 'number' && Number.isFinite(d.commissionRate) ? d.commissionRate : 0.1,
    paidToRestaurant: typeof d.paidToRestaurant === 'number' ? d.paidToRestaurant : null,
    address: d.address ?? '',
    addressLat: d.addressLat ?? null,
    addressLng: d.addressLng ?? null,
    // (v24) طلبات قديمة ملهاش شقة/دور — null والسطر بيختفي من العرض.
    apartment: d.apartment ?? null,
    floor: d.floor ?? null,
    // (v26) طلبات قديمة ملهاش عمارة/علامة — null والسطر بيختفي.
    building: d.building ?? null,
    landmark: d.landmark ?? null,
    note: d.note ?? null,
    status: d.status ?? 'new',
    driverCode: d.driverCode ?? null,
    driverName: d.driverName ?? null,
    driverPhone: d.driverPhone ?? null,
    // (v19) سجل التحويلات — null/0 لو الطلب متحولش أبداً
    transferReason: d.transferReason ?? null,
    transferredBy: d.transferredBy ?? null,
    transferredAt: d.transferredAt ?? null,
    transferCount: d.transferCount ?? 0,
    // (v34) سجل تراكمي لأسباب التحويل — للرسم البياني.
    transferReasons: Array.isArray(d.transferReasons) ? (d.transferReasons as string[]) : [],
    // (v39) كود الخصم — طلبات قديمة مفيهاش كود.
    promoCode: d.promoCode ?? null,
    discountEgp: d.discountEgp ?? 0,
    // (v45) إلغاء وإرجاع — طلبات قديمة مفيهاش إرجاع.
    returnRequired: d.returnRequired ?? false,
    returnAmount: d.returnAmount ?? 0,
    returnRequestedAt: d.returnRequestedAt ?? null,
    returnRequestedBy: d.returnRequestedBy ?? null,
    returnedAt: d.returnedAt ?? null,
    returnConfirmedBy: d.returnConfirmedBy ?? null,
    // (v68) عدادات المراقبة — طلبات قديمة مفيهاش أختام.
    claimedAt: typeof d.claimedAt === 'number' ? d.claimedAt : null,
    pickedUpAt: typeof d.pickedUpAt === 'number' ? d.pickedUpAt : null,
    arrivedAt: typeof d.arrivedAt === 'number' ? d.arrivedAt : null,
    late: d.late ?? false,
    lateStage: (d.lateStage === 'toPickup' || d.lateStage === 'toDeliver') ? d.lateStage : null,
    // (v68) بلاغ عطل بالمكنة — normalized دفاعياً: حالة غير معروفة = reported.
    breakdown: (() => {
      const b = d.breakdown as unknown as Record<string, unknown> | null
      if (!b || typeof b !== 'object') return null
      return {
        reportedBy: typeof b.reportedBy === 'string' ? b.reportedBy : '',
        reportedAt: typeof b.reportedAt === 'number' ? b.reportedAt : 0,
        lat: typeof b.lat === 'number' ? b.lat : null,
        lng: typeof b.lng === 'number' ? b.lng : null,
        phone: typeof b.phone === 'string' ? b.phone : '',
        name: typeof b.name === 'string' ? b.name : 'كابتن',
        status: (['reported', 'transferred', 'handedOver'].includes(b.status as string) ? b.status : 'reported') as 'reported' | 'transferred' | 'handedOver',
        handoverTo: typeof b.handoverTo === 'string' ? b.handoverTo : null,
        handoverToName: typeof b.handoverToName === 'string' ? b.handoverToName : null,
        handedOverAt: typeof b.handedOverAt === 'number' ? b.handedOverAt : null,
      }
    })(),
    // (v60) وقت التسليم — طلبات قبل v60 مفيهاش الحقل (null).
    deliveredAt: d.deliveredAt ?? null,
    createdAt: d.createdAt ?? Date.now(),
  }
}

function subscribeCollection<T>(
  collectionName: string,
  normalize: (id: string, data: Record<string, unknown>) => T,
  cb: (items: T[]) => void,
  label: string,
  constraints?: QueryConstraint[],
): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const q = constraints && constraints.length > 0
      ? query(collection(db, collectionName), ...constraints)
      : collection(db, collectionName)
    const unsub = onSnapshot(
      q,
      (snap) => cb(snap.docs.map((d) => normalize(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError(label, err),
    )
    return () => unsub()
  } catch (e) {
    reportError(label, e)
    return () => {}
  }
}

/** اشتراك حي في المطاعم — العملاء يشوفوا المعتمدة بس، الأدمن يشوف الكل. */
export function subscribeRestaurants(cb: (items: Restaurant[]) => void, constraints?: QueryConstraint[]): () => void {
  return subscribeCollection('restaurants', normalizeRestaurant, cb, 'مزامنة المطاعم', constraints)
}

/** اشتراك حي في أصناف المنيو. */
export function subscribeMenuItems(cb: (items: MenuItem[]) => void, constraints?: QueryConstraint[]): () => void {
  return subscribeCollection('menuItems', normalizeMenuItem, cb, 'مزامنة المنيو', constraints)
}

/** اشتراك حي في طلبات المطاعم. */
export function subscribeRestaurantOrders(cb: (items: RestaurantOrder[]) => void, constraints?: QueryConstraint[]): () => void {
  return subscribeCollection('restaurantOrders', normalizeRestaurantOrder, cb, 'مزامنة طلبات المطاعم', constraints)
}

/** يحفظ مطعم (إضافة/تعديل) — الأدمن يضيف المطاعم المتعاقد معاها من لوحة الإدارة. */
export async function saveRestaurant(r: Restaurant): Promise<void> {
  await saveDoc('restaurants', r.id, r as unknown as Record<string, unknown>)
}

/** يحفظ صنف منيو (إضافة/تعديل) — صاحب المطعم يدير منيوه من تبويب «مطعم». */
export async function saveMenuItem(item: MenuItem): Promise<void> {
  await saveDoc('menuItems', item.id, item as unknown as Record<string, unknown>)
}

/** ينشئ طلب مطعم جديد — العميل يطلب من المنيو، والدفع كاش عند الاستلام. */
export async function createRestaurantOrder(order: RestaurantOrder): Promise<void> {
  await saveDoc('restaurantOrders', order.id, order as unknown as Record<string, unknown>)
}

// ---------------------------------------------------------------------------
//  أكواد الخصم (v39) — promoCodes/{CODE} + promoRedemptions/{deviceId}_{code}
//  الخصم على الأكل بس، والعمولة على تمن الأكل الكامل. القفل ضد التكرار
//  هو وجود مستند الاسترداد نفسه (معرّف فريد لكل جهاز + كود) — المعاملة
//  اللي بتنشئ الطلب بتفحصه ذرّياً، فمسح الحساب أو رقم جديد على نفس
//  الجهاز مبيفتحش العرض تاني. (v95) و«أول طلب بس» بيتفحص على مستوى
//  الجهاز كمان (hasPriorRestaurantOrderOnDevice): رقم جديد على تليفون
//  طلب قبل كده مينفعش ياخد خصم أول طلب أصلاً، حتى قبل ما يتسجل أي
//  استرداد على الجهاز ده.
// ---------------------------------------------------------------------------

export function normalizePromoCode(id: string, raw: Record<string, unknown>): PromoCode {
  return {
    id,
    discountPct: typeof raw.discountPct === 'number' ? raw.discountPct : 0,
    maxDiscountEgp: typeof raw.maxDiscountEgp === 'number' ? raw.maxDiscountEgp : null,
    appliesTo: 'restaurant',
    firstOrderOnly: raw.firstOrderOnly !== false,
    expiresAt: typeof raw.expiresAt === 'number' ? raw.expiresAt : null,
    maxUses: typeof raw.maxUses === 'number' ? raw.maxUses : null,
    usesCount: typeof raw.usesCount === 'number' ? raw.usesCount : 0,
    active: raw.active !== false,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : 'admin',
  }
}

/** اشتراك حي في كل أكواد الخصم — لوحة الإدارة بس. */
export function subscribePromoCodes(cb: (codes: PromoCode[]) => void): () => void {
  try {
    const db = getDb()
    if (!db) return () => {}
    const unsub = onSnapshot(
      collection(db, 'promoCodes'),
      (snap) => cb(snap.docs.map((d) => normalizePromoCode(d.id, d.data() as Record<string, unknown>))),
      (err) => reportError('مزامنة أكواد الخصم', err),
    )
    return () => unsub()
  } catch (e) {
    reportError('مزامنة أكواد الخصم', e)
    return () => {}
  }
}

/** قراءة كود واحد بالاسم (التحقق في الشيك-أوت) — null لو مش موجود. */
export async function loadPromoCode(code: string): Promise<PromoCode | null> {
  try {
    const db = getDb()
    if (!db) return null
    const snap = await getDoc(doc(db, 'promoCodes', code))
    if (!snap.exists()) return null
    return normalizePromoCode(snap.id, snap.data() as Record<string, unknown>)
  } catch (e) {
    reportError('قراءة كود الخصم', e)
    return null
  }
}

/** إنشاء/تحديث كود خصم (الأدمن) — المعرف هو نص الكود نفسه. */
export async function savePromoCode(code: PromoCode): Promise<void> {
  await saveDoc('promoCodes', code.id, code as unknown as Record<string, unknown>)
}

/** هل الرقم ده عمل أي طلب مطعم قبل كده؟ (شرط «أول طلب بس») */
export async function hasPriorRestaurantOrder(phone: string): Promise<boolean> {
  try {
    const db = getDb()
    if (!db) return false
    const q = query(collection(db, 'restaurantOrders'), where('customerPhone', '==', phone), limit(1))
    const snap = await getDocs(q)
    return !snap.empty
  } catch (e) {
    reportError('فحص طلبات العميل السابقة', e)
    return false
  }
}

/** (v95) هل الجهاز ده عمل أي طلب مطعم قبل كده — بأي رقم؟ «أول طلب
 *  بس» بيتقفل على مستوى الجهاز مش الرقم بس: رقم جديد على نفس
 *  التليفون مينفعش ياخد خصم أول طلب لو التليفون ده طلب قبل كده
 *  (حتى لو برقم تاني أو حساب تاني). بيفحص الطلبات المسجلة بالـ
 *  deviceId (من v95)، وكمان أرقام الركاب المسجلة على الجهاز ده
 *  (deviceIds في ملف الراكب) عشان الطلبات القديمة اللي ملهاش
 *  deviceId على الطلب نفسه. */
export async function hasPriorRestaurantOrderOnDevice(deviceId: string): Promise<boolean> {
  try {
    const db = getDb()
    if (!db || !deviceId) return false
    const q = query(collection(db, 'restaurantOrders'), where('deviceId', '==', deviceId), limit(1))
    const snap = await getDocs(q)
    if (!snap.empty) return true
    const pq = query(collection(db, 'passengers'), where('deviceIds', 'array-contains', deviceId), limit(10))
    const psnap = await getDocs(pq)
    for (const d of psnap.docs) {
      if (await hasPriorRestaurantOrder(d.id)) return true
    }
    return false
  } catch (e) {
    reportError('فحص طلبات الجهاز السابقة', e)
    return false
  }
}

/** أسباب رفض الكود — نفس النصوص بتظهر للعميل بالعربي في الشيك-أوت. */
export type PromoRejectReason = 'not_found' | 'inactive' | 'expired' | 'used_up' | 'already_used_device' | 'not_first_order'

export function promoRejectMessage(reason: PromoRejectReason): string {
  switch (reason) {
    case 'not_found': return 'الكود ده مش موجود — اتأكد من الحروف وحاول تاني.'
    case 'inactive': return 'الكود ده موقوف حالياً.'
    case 'expired': return 'الكود ده انتهت صلاحيته.'
    case 'used_up': return 'الكود ده خلصت مرات استخدامه.'
    case 'already_used_device': return 'الكود ده اتستخدم قبل كده على الجهاز ده — العرض لأول مرة بس.'
    case 'not_first_order': return 'الكود ده لأول طلب بس — انت طلبت قبل كده.'
  }
}

/** تحقق سريع قبل «تطبيق» (من غير معاملة) — بيقرأ الكود + الاسترداد
 *  + طلبات العميل السابقة، وبيحسب قيمة الخصم. الفحص النهائي بيتعاد
 *  ذرّياً جوه معاملة إنشاء الطلب نفسها. */
export async function validatePromoCode(
  codeText: string,
  deviceId: string,
  phone: string,
  foodTotal: number,
): Promise<{ ok: true; code: PromoCode; discountEgp: number } | { ok: false; reason: PromoRejectReason }> {
  const code = await loadPromoCode(codeText)
  if (!code) return { ok: false, reason: 'not_found' }
  if (!code.active) return { ok: false, reason: 'inactive' }
  if (code.expiresAt != null && code.expiresAt <= Date.now()) return { ok: false, reason: 'expired' }
  if (code.maxUses != null && code.usesCount >= code.maxUses) return { ok: false, reason: 'used_up' }
  try {
    const db = getDb()
    if (db) {
      const redSnap = await getDoc(doc(db, 'promoRedemptions', `${deviceId}_${code.id}`))
      if (redSnap.exists()) return { ok: false, reason: 'already_used_device' }
    }
  } catch (e) {
    reportError('فحص استرداد الكود', e)
  }
  if (code.firstOrderOnly && ((await hasPriorRestaurantOrder(phone)) || (await hasPriorRestaurantOrderOnDevice(deviceId)))) {
    return { ok: false, reason: 'not_first_order' }
  }
  return { ok: true, code, discountEgp: calcPromoDiscount(foodTotal, code.discountPct, code.maxDiscountEgp) }
}

/**
 * إنشاء طلب مطعم مع كود خصم — معاملة ذرّية واحدة (v39): بتفحص الكود
 * من تاني (مفعّل، مش منتهي، لسه فيه مرات استخدام، مفيش استرداد
 * للجهاز ده، وأول طلب لو مطلوب) وبتكتب الطلب + مستند الاسترداد +
 * زيادة عدّاد الاستخدام. لو أي فحص فشل بترجع {ok:false, reason}
 * من غير ما تغيّر حاجة — والمتصل يحط الطلب من غير خصم بدل ما
 * يفشل الطلب نفسه.
 */
export async function createRestaurantOrderWithPromoTx(
  order: RestaurantOrder,
  codeText: string,
  deviceId: string,
  phone: string,
): Promise<{ ok: true; discountEgp: number } | { ok: false; reason: PromoRejectReason }> {
  try {
    const db = getDb()
    if (!db) return { ok: false, reason: 'not_found' }
    // (ملحوظة) فحص «أول طلب» بيتعمل قبل المعاملة: الـ SDK المثبّت
    // (firebase 12.19) معاملاته بتقرأ مستندات بس، مش استعلامات —
    // فالفحص ده فحص مسبق (وزرار «تطبيق» بيفحصه هو كمان). القفل
    // الذرّي الحقيقي هو مستند الاسترداد (جهاز + كود) جوه المعاملة:
    // سباق جهازين بنفس الرقم في نفس اللحظة هو الحد النظري الوحيد.
    const promoPre = await loadPromoCode(codeText)
    if (promoPre?.firstOrderOnly && ((await hasPriorRestaurantOrder(phone)) || (await hasPriorRestaurantOrderOnDevice(deviceId)))) {
      return { ok: false, reason: 'not_first_order' }
    }
    const result = await runTransaction(db, async (tx) => {
      const promoRef = doc(db, 'promoCodes', codeText)
      const promoSnap = await tx.get(promoRef)
      if (!promoSnap.exists()) return { ok: false as const, reason: 'not_found' as PromoRejectReason }
      const promo = normalizePromoCode(promoSnap.id, promoSnap.data() as Record<string, unknown>)
      if (!promo.active) return { ok: false as const, reason: 'inactive' as PromoRejectReason }
      if (promo.expiresAt != null && promo.expiresAt <= Date.now()) return { ok: false as const, reason: 'expired' as PromoRejectReason }
      if (promo.maxUses != null && promo.usesCount >= promo.maxUses) return { ok: false as const, reason: 'used_up' as PromoRejectReason }
      const redemptionRef = doc(db, 'promoRedemptions', `${deviceId}_${promo.id}`)
      const redSnap = await tx.get(redemptionRef)
      if (redSnap.exists()) return { ok: false as const, reason: 'already_used_device' as PromoRejectReason }
      const discountEgp = calcPromoDiscount(order.foodTotal, promo.discountPct, promo.maxDiscountEgp)
      const orderRef = doc(db, 'restaurantOrders', order.id)
      tx.set(orderRef, { ...order, promoCode: promo.id, discountEgp } as unknown as Record<string, unknown>)
      const redemption: PromoRedemption = {
        id: `${deviceId}_${promo.id}`,
        code: promo.id,
        phone,
        deviceId,
        orderId: order.id,
        discountEgp,
        createdAt: Date.now(),
      }
      tx.set(redemptionRef, redemption as unknown as Record<string, unknown>)
      tx.update(promoRef, { usesCount: increment(1) })
      return { ok: true as const, discountEgp }
    })
    return result
  } catch (e) {
    reportError('إنشاء طلب مطعم بكود خصم', e)
    return { ok: false, reason: 'not_found' }
  }
}

/** يحدّث حالة طلب مطعم (تأكيد/تجهيز/جاهز/استلام/توصيل/إلغاء). */
export async function updateRestaurantOrder(id: string, patch: Record<string, unknown>): Promise<void> {
  await saveDoc('restaurantOrders', id, patch)
}

/**
 * يحجز طلب مطعم لكابتن واحد بس — ذرّي (v19): معاملة واحدة بتقرأ الطلب
 * وتتأكد إنه لسه في حالة قابلة للحجز ومن غير كابتن، وبعدين تسنده للكابتن.
 * لو كابتن تاني سبقه (أو الحالة اتغيرت) بترجع {ok:false} من غير ما تغيّر حاجة.
 *
 * الحالات القابلة للحجز بارامتر عشان الحجز بيحصل من أول ما الطلب يتخلق
 * (المطعم بيشتغل عليه فوراً من غير خطوة تأكيد) — مش بس لما يبقى جاهز.
 * الافتراضي: من لحظة الإنشاء لحد الجاهز.
 *
 * الحجز بيسند الكابتن بس وبيسيب الحالة زي ما هي (بيتجهز/جاهز) — حالة
 * 'picked_up' بتحصل لوحدها لما الكابتن يدوس «استلمت الطلب» والطلب جاهز.
 */
export async function claimRestaurantOrderTx(
  orderId: string,
  driverCode: string,
  driverName: string,
  driverPhone: string,
  claimableStatuses: RestaurantOrderStatus[] = ['new', 'confirmed', 'preparing', 'ready'],
): Promise<{ ok: boolean }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const ok = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'restaurantOrders', orderId)
      const snap = await tx.get(ref)
      if (!snap.exists()) return false
      const data = snap.data() as Partial<RestaurantOrder>
      if (data.driverCode) return false
      if (!claimableStatuses.includes((data.status ?? 'new') as RestaurantOrderStatus)) return false
      tx.set(ref, {
        driverCode,
        driverName,
        driverPhone,
        // (v68) ختم وقت الحجز — بداية عداد «الحجز → الاستلام» للمراقبة.
        claimedAt: Date.now(),
      }, { merge: true })
      return true
    })
    return { ok }
  } catch (e) {
    reportError('حجز طلب مطعم', e)
    return { ok: false }
  }
}

/**
 * تحويل طلب مطعم مسند لكابتن تاني (v19): معاملة ذرّية بتفك الإسناد بس
 * لو الطلب لسه مسند للكابتن ده ولسه قبل الاستلام — لو اتستلم أو اتحوّل
 * خلاص بترجع {ok:false}. الحالة بتفضل زي ما هي (الطلب بيرجع للمجموعة
 * غير مسند)، وبيتسجل سبب التحويل ومين حوّله وامتى وعدد مرات التحويل.
 * (v29) التحويل بعد الاستلام مسموح كمان (من قايمة الدعم): الطلب
 * المستلم بيرجع حالته «جاهز» عشان يرجع للمجموعة القابلة للحجز
 * ويقدر كابتن تاني يحجزه — من غير ده كان هيفضل مستلم ومفيش حد يقدر
 * ياخده. الكابتن الجديد بيروح المطعم ويستلمه من جديد.
 */
export async function transferRestaurantOrderTx(
  orderId: string,
  driverCode: string,
  reason: string,
): Promise<{ ok: boolean }> {
  try {
    const db = getDb()
    if (!db) return { ok: false }
    const ok = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'restaurantOrders', orderId)
      const snap = await tx.get(ref)
      if (!snap.exists()) return false
      const data = snap.data() as Partial<RestaurantOrder>
      if (data.driverCode !== driverCode) return false
      const status = (data.status ?? 'new') as RestaurantOrderStatus
      if (!(['new', 'confirmed', 'preparing', 'ready', 'picked_up'] as RestaurantOrderStatus[]).includes(status)) return false
      const wasPickedUp = status === 'picked_up'
      tx.set(ref, {
        driverCode: null,
        driverName: null,
        driverPhone: null,
        // (v29) المستلم بيرجع «جاهز» — قابل للحجز من كابتن تاني.
        ...(wasPickedUp ? { status: 'ready' as RestaurantOrderStatus } : {}),
        transferReason: reason,
        transferredBy: driverCode,
        transferredAt: Date.now(),
        transferCount: increment(1),
        // (v34) سجل تراكمي للأسباب — عشان رسم «أكتر أسباب التحويل»
        // يعدّ كل تحويل مش آخر سبب بس.
        transferReasons: arrayUnion(reason),
      }, { merge: true })
      return true
    })
    return { ok }
  } catch (e) {
    reportError('تحويل طلب مطعم', e)
    return { ok: false }
  }
}
