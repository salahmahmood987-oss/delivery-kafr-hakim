import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { AlertTriangle, ArrowLeft, ArrowLeftRight, ArrowRight, Banknote, Bell, Bike, Car, CarFront, Check, CheckCircle2, ChevronDown, ChevronLeft, ClipboardList, Clock, Coffee, Compass, Crosshair, Eye, FileText, Flag, Globe, Headset, History, Home, IdCard, LayoutGrid, ListOrdered, LogOut, Map as MapIcon, MapPin, MessageSquare, Minus, Package, PackageCheck, Pencil, Phone, Plus, Rocket, Save, Search, Send, ShieldCheck, ShoppingBag, ShoppingBasket, Sparkles, Star, Store, Tag, Ticket, TicketPercent, Trash2, TrendingUp, User, UserPlus, Users, Utensils, UtensilsCrossed, Wallet, Wrench, X, Zap } from 'lucide-react'
import { Geolocation } from '@capacitor/geolocation'
import { Browser } from '@capacitor/browser'
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { FileOpener } from '@capacitor-community/file-opener'
import MapView from './MapView'
import type { MapMode } from './MapView'
import { bearingDeg, distanceToPolylineM, fetchOsrmRoute, formatNavDistance, navChooserTargetForOrder, navChooserTargetForRide, nextManeuver, nextNavDisplay } from './nav'
import type { NavDisplay, NavDisplayState } from './nav'
import type { NavRoute } from './nav'
import { IconBack, IconCheck, IconEdit, IconHistory, IconMic, IconMicOff, IconNav, IconPhone, IconPhoneOff, IconPin, IconShield, IconSwap, IconTrash, IconUser, IconVolume, IconWallet } from './icons'
import coverAbuIslamImg from './assets/cover-abu-islam.jpg'
import coverZizoImg from './assets/cover-zizo.jpg'
import coverGrillImg from './assets/cover-grill.jpg'
import kosharyMediumImg from './assets/koshary-medium.jpg'
import kosharyLargeImg from './assets/koshary-large.jpg'
/** (v96) طبق الكشري 3D — مقصوص من رسم جيمناي لشاشة السلة (مش أيقونة
 *  مرسومة من الكود): بديل الأصناف اللي ملهاش صورة في السلة والتتبع. */
import koshary3dImg from './assets/koshary-3d.jpg'
/** (v83) رسومات Gemini لشاشات تسجيل الكابتن — مقصوصة من الصور
 *  المرسومة نفسها (مش أيقونات مرسومة من الكود): توكتوك وموتوسيكل
 *  من صورة اختيار المركبة، والساعة الرملية من صورة انتظار المراجعة. */
import captainTuktukImg from './assets/captain-tuktuk.jpg'
import captainMotorcycleImg from './assets/captain-motorcycle.jpg'
import captainHourglassImg from './assets/captain-hourglass.jpg'

/** (v76) صور Gemini البديلة — fallback محلي بالاسم فقط، وبيشتغل بس لما
 *  مفيش صورة حقيقية في Firestore. أي photoUrl حقيقي ليه الأولوية
 *  دايماً، والـ fallback عمره ما بيغطي عليه. الصور الأربع مولّدة من
 *  Gemini بنفس الستايل (خلفية خشبية دافئة) وبهوية اطلبنا الكحلي/الدهبي. */
const V76_REST_COVER_FALLBACK: Record<string, string> = {
  'كشري ابو اسلام': coverAbuIslamImg,
  'كشري زيزو': coverZizoImg,
  // (v77) غلاف مشويات حماده — صورته المخزّنة كانت رسمة التوكتوك
  // التوضيحية بتاعة التطبيق، فاتمسحت من Firestore والبديل ده هو اللي بيظهر.
  'مشويات حماده': coverGrillImg,
}
const V76_ITEM_PHOTO_FALLBACK: Record<string, string> = {
  'علبة وسط': kosharyMediumImg,
  'علبة كبيرة': kosharyLargeImg,
}
/** (v76) وصف الصنف البديل — نص Gemini حرفياً؛ بيظهر بس لو الصنف
 *  مفيهوش وصف مخزّن في البيانات. */
const V76_ITEM_DESC_FALLBACK: Record<string, string> = {
  'علبة وسط': 'خلطة مصرية أصيلة من الأرز والعدس والمكرونة، غرقانة في الصلصة المسبكة ومغطاة بالحمص والبصل المقرمش الطازج.',
  'علبة كبيرة': 'وجبة مشبعة تكفي وتزيد، غنية بطبقات الأرز والعدس والمكرونة، مع دبل صلصة وحمص وكمية وافرة من الورد (البصل المحمر).',
}
/** (v76) صورة غلاف المطعم — الحقيقية من Firestore أو البديل المحلي بالاسم. */
const restaurantCoverSrc = (r: Restaurant): string | null => r.photoUrl ?? V76_REST_COVER_FALLBACK[r.name] ?? null
/** (v76) صورة الصنف — الحقيقية من Firestore أو البديل المحلي بالاسم. */
const menuItemPhotoSrc = (m: MenuItem): string | null => m.photoUrl ?? V76_ITEM_PHOTO_FALLBACK[m.name] ?? null
/** (v76) وصف الصنف — المخزّن أو البديل بالاسم. */
const menuItemDesc = (m: MenuItem): string => m.description || V76_ITEM_DESC_FALLBACK[m.name] || ''
import { APP_VERSION, VERSION_URL } from './version'
import { DRIVER_ROLE_LABELS, SHIFT_LABELS } from './types'
import { absentShiftAlertMessage, BREAK_BUDGET_MINUTES, breakElapsedMinutes, breakRemainingForShift, breakRemainingMinutes, breakShiftKeyFor, breakUsedInShift, cairoDateStr, calcPromoDiscount, calcRestaurantDeliveryFee, captainApplicationDecision, cleanAddressLabel, cleanFloorValue, cleanSupportMessageText, commissionDeductedFor, courierApplicationDecision, dedupeSuggestions, deliveredOrdersCommission, displayDriverCode, displayDriverName, displayNoFor, driverPayKind, driverRoleOf, driverTitle, hasPendingApplication, isCourierDeductOrder, isDriverOnBreak, isDriverReachable, isDriverVanished, isStageLate, lateShiftAlertMessage, lateStatusForShift, monthKeyOf, monthLabelAr, newCaptainApplication, newCourierApplication, payToRestaurantFor, promoTotalAfterDiscount, registrationRoleForNewDriver, restaurantMonthTotals, restoreDriverServerFields, returnAmountFor, RETURN_TRIP_HOLDBACK_MS, RETURN_TRIP_MIN_GAIN_KM, RETURN_TRIP_NEAR_RESTAURANT_KM, returnTripGainKm, roleAllowsService, roleToWorkMode, shiftActiveAt, shiftRemainingMinutes, shiftStartDate, forceOpenStillValid, forceOpenHoldsFor, sortCaptainApplicationsQueue, vehiclePickReady, type ShiftHours } from './pricing'
import { accrueCourierDueTx, approvePaymentTx, applyCommissionTx, applyRatingTx, applySettlementTx, claimRestaurantOrderTx, collectCourierDueTx, createRestaurantOrder, createRestaurantOrderWithPromoTx, createSupportTicket, deleteDocById, firebaseEnabled, loadAdminSettings, loadCaptainApplicationPhoto, loadCaptainApplicationPhotos, loadDoc, loadDocChecked, loadLaunch, loadLaunchChecked, loadMonitoringPhones, loadSupportPhones, markOrderChatRead, nextCaptainApplicationNumber, nextOrderNumber, nextRestaurantOrderNumber, normalizeCaptainApplication, normalizeSavedAddress, orderChatThreadId, promoRejectMessage, saveAdminSettings, saveCaptainApplication, saveCaptainApplicationPhoto, saveCourierApplication, saveLocationTrail, saveMenuItem, saveMonitoringAlert, saveMonitoringPhones, saveOfflineGap, savePromoCode, saveRestaurant, saveSalaryPayment, saveShiftReport, saveSupportPhones, sendOrderChatMessage, sendSupportMessage, setFirestoreErrorHandler, settleDriverOwedTx, subscribeCall, subscribeCaptainApplication, subscribeCaptainApplications, subscribeCourierApplications, subscribeCourierDues, subscribeDrivers, subscribeLaunchWaitlist, subscribeMenuItems, subscribeMonitoringAlerts, subscribeMonitoringPhones, subscribeMySupportChats, subscribeMySupportTickets, subscribeOfflineGaps, subscribeOrderChat, subscribePassengers, subscribePayments, subscribePromoCodes, subscribeRestaurantOrders, subscribeRestaurants, subscribeRides, subscribeSalaryPayments, subscribeShiftReports, subscribeSupportChat, subscribeSupportChats, subscribeSupportPhones, subscribeSupportTickets, subscribeWaitlist, supportThreadIdFor, transferBreakdownOrderTx, transferRestaurantOrderTx, updateCallDoc, updateRestaurantOrder, updateSupportTicket, uploadImageAsDataUrl, saveDoc, validatePromoCode } from './firebaseDb'
import { VoiceCall } from './voiceCall'
import type { VoiceCallEvent } from './voiceCall'
import { getFirebaseAuth } from './firebaseApp'
import { arrayUnion, where } from 'firebase/firestore'
import { sendOtpCode, toE164Phone, verifyOtpCode } from './otp'
import { fetchMyRegisterIp } from './otpWorker'
import { getDeviceId } from './deviceId'
import {
  ADMIN_PHONES,
  clientCodeForPhone,
  commissionFor,
  defaultDriver,
  defaultState,
  driverCodeForPhone,
  isDebtBlocked,
  loadState,
  saveState,
} from './store'
import type { AppState } from './store'
import {
  CAPTAIN_PHOTO_KEYS,
  CAPTAIN_PHOTO_LABELS,
  FARE_MAX,
  FARE_MIN,
  MAX_DEBT_EGP,
  OTP_MAX_PER_HOUR,
  RESTAURANT_CATEGORY_LABELS,
  RESTAURANT_ORDER_LABELS,
  SERVICE_LABELS,
  VEHICLE_LABELS,
} from './types'
import type { AdminSettings, BreakdownReport, CaptainApplication, CaptainApplicationPhotoKey, CourierApplication, CourierDue, DriverProfile, DriverRole, LatLng, LaunchSettings, MenuItem, MonitoringAlert, Offer, OfflineGap, OrderChat, PaymentRequest, PromoCode, Restaurant, RestaurantCategory, RestaurantOrder, RestaurantOrderStatus, Ride, RideCall, Role, SalaryPayment, SavedAddress, ServiceKind, ShiftId, SupportChat, SupportTicket, VehicleType, WorkMode } from './types'

function stars(value: number, onRate?: (n: number) => void) {
  return (
    <span className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={n <= value ? 'star on' : 'star'}
          onClick={() => onRate?.(n)}
          aria-label={`تقييم ${n}`}
        >
          ★
        </button>
      ))}
    </span>
  )
}

function money(n: number) {
  return `${n} ج.م`
}

/** أسباب إلغاء السواق للرحلة — آخر اختيار "سبب آخر" بيفتح خانة كتابة. */
const CANCEL_REASONS = [
  'العميل مش بيرد على التليفون',
  'نقطة الركوب بعيدة',
  'العميل طلب الإلغاء',
  'عطل في التوكتوك',
  'سبب آخر…',
]
/** أسباب إلغاء العميل للرحلة — نفس نمط السواق (v45): اختيار + خانة "سبب آخر". */
const PASSENGER_CANCEL_REASONS = [
  'غيّرت رأيي',
  'لقيت توكتوك تاني',
  'الكابتن اتأخر عليّا',
  'السعر مش مناسب',
  'سبب آخر…',
]
/** خيارات بلاغات الدعم المنظّمة (v25) — الكابتن/العميل بيختار طلبه وبعدين
 *  المشكلة من قايمة حسب مرحلة الطلب؛ «مشكلة تانية» بتفتح الشات يكتب تفاصيلها. */
const DRIVER_BEFORE_PICKUP_PROBLEMS = [
  'المطعم رفض تحضير الطلب',
  'مش لاقي المطعم',
  'المطعم مقفول',
  'الطلب لسه مش جاهز والمطعم متأخر',
  'مشكلة تانية',
]
const DRIVER_AFTER_PICKUP_PROBLEMS = [
  'مشكلة في التسليم',
  'العميل مش بيرد',
  'مش لاقي عنوان العميل',
  'العميل رفض يستلم الطلب',
  'مشكلة تانية',
]
const DRIVER_RIDE_PROBLEMS = [
  'العميل مش بيرد',
  'مش لاقي مكان العميل',
  'العميل رفض يركب',
  'مشكلة تانية',
]
const DRIVER_PAST_PROBLEMS = [
  'مشكلة في الأجرة / التحصيل',
  'الطلب اتلغى غلط',
  'مشكلة تانية',
]
const DRIVER_PERSONAL_PROBLEMS = [
  'مشكلة في الحساب',
  'مش جاي لي أوردرات',
  'مشكلة في الفلوس والمحفظة',
  'مشكلة في التطبيق',
  'مشكلة تانية',
]
const PASSENGER_CURRENT_PROBLEMS = [
  'الكابتن متأخر',
  'الكابتن مش بيرد',
  'الأوردر وصل ناقص أو غلط',
  'عايز ألغي الطلب',
  'مشكلة في الدفع',
  'مشكلة تانية',
]
const PASSENGER_PAST_PROBLEMS = [
  'مشكلة في أوردر فات',
  'مشكلة في الفلوس',
  'مشكلة تانية',
]
const PASSENGER_PERSONAL_PROBLEMS = [
  'مشكلة في الحساب',
  'مشكلة في التطبيق',
  'مشكلة تانية',
]

// (v19) حالات طلب المطعم اللي لسه ممكن يتحجز فيها كابتن — قبل الاستلام.
// 'new' و'confirmed' حالات قديمة من قبل إلغاء خطوة التأكيد — بتتعامل
// زي 'preparing' بالظبط في كل حتة (الحجز/التحويل/فك الحجز/الإسناد).
// (v30) كانت معرّفة جوه App() تحت أول استخدام ليها (useMemo بتاع خيوط
// الشات في سطر ~1180) فكانت TDZ وبتوقّع التطبيق عند الكابتن — دلوقتي
// على مستوى الموديول فمستحيل تتقري قبل تعريفها.
const CLAIMABLE_RESTAURANT_STATUSES: RestaurantOrderStatus[] = ['new', 'confirmed', 'preparing', 'ready']

/** (v40) أدوات المطوّر — زرار «مسح البيانات التجريبية» مبيظهرش في
 *  الاستخدام اليومي أبداً؛ بيظهر بس لما يتفتح التطبيق بـ ?dev=1
 *  أو لما يكون localStorage فيه otlobna-dev=1. التأكيد جوّه التطبيق
 *  (askConfirm) لسه موجود زي ما هو — الإخفاء ده طبقة زيادة مش بديل. */
function devToolsEnabled(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('dev') === '1') return true
    return localStorage.getItem('otlobna-dev') === '1'
  } catch {
    return false
  }
}

/** طلب واحد في قوايم الدعم — مشوار أو أوردر مطعم، بالسطر الظاهر في القايمة. */
interface SupportOrderItem {
  kind: 'ride' | 'restaurant'
  /** معرّف المستند (orderNo للمشاوير، id لأوردرات المطاعم) */
  id: string
  orderNo: string
  label: string
  sub: string
  at: number
}

/** شات الطلب المفتوح حالياً (v28) — كل بيانات الخيط عشان الإرسال ميحتاجش
 *  يدوّر على الطلب تاني، والعنوان الظاهر للطرف (اسم العميل للكابتن، واسم
 *  الكابتن للعميل). */
interface OrderChatOpen {
  threadId: string
  kind: 'ride' | 'restaurant'
  orderId: string
  orderNo: string
  customerPhone: string
  customerName: string
  driverCode: string
  driverName: string
  title: string
}

/** حالة قايمة الدعم المنظّمة (v25) — القايمة نفسها، وبعدين فرع الطلبات
 *  الحالية/السابقة، وبعدين خيارات المشكلة، وبعدين الشات الحي. */
type SupportMenuState =
  | { view: 'menu' }
  | { view: 'current' }
  | { view: 'order'; order: SupportOrderItem; stage: 'beforePickup' | 'afterPickup' | null }
  | { view: 'past' }
  | { view: 'pastOrder'; order: SupportOrderItem }
  | { view: 'personal' }
  | { view: 'myTickets' }
  | { view: 'chat' }
/** المسافة بالكيلومتر بين نقطتين (صيغة هافرساين) — رقم واحد بعد العلامة. */
function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180
  const la2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10
}

/** المسافة بالمتر بين نقطتين (من غير تقريب) — لبوابة «تم التوصيل»
 *  (v24): الزرار مبيتفتحش غير لما الكابتن يبقى على بعد 200 متر أو أقل
 *  من مكان العميل. */
function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180
  const la2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

function fmtTime(ts: number | null | undefined): string {
  if (!ts) return '—'
  return new Date(ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
}

/** تاريخ مختصر (يوم + شهر) — للرحلات في المحفظة */
function fmtDate(ts: number | null | undefined): string {
  if (!ts) return '—'
  return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
}

/** (v35) تاريخ + وقت — للخط الزمني للرحلة: الوقت لوحده كان بيخلي طلب
 *  من 23 نوفمبر يبان كأنه النهارده الساعة 7 مساءً. */
function fmtDateTime(ts: number | null | undefined): string {
  if (!ts) return '—'
  return `${fmtDate(ts)} — ${fmtTime(ts)}`
}

/**
 * بداية فترة المحفظة (v49) — بتوقيت الجهاز المحلي (مصر):
 * اليوم = 00:00 النهارده، الأسبوع = آخر 7 أيام (من 6 أيام فاتت 00:00)،
 * الشهر = أول الشهر 00:00. new Date(y, m, d-6) بيلف الشهور تلقائياً.
 */
function periodStartMs(period: 'day' | 'week' | 'month'): number {
  const now = new Date()
  if (period === 'day') return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (period === 'week') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime()
  return new Date(now.getFullYear(), now.getMonth(), 1).getTime()
}

/** وصف الفترة المعروضة (عشان السواق يعرف بالظبط الأرقام دي بتغطي إيه) */
function periodLabel(period: 'day' | 'week' | 'month'): string {
  if (period === 'day') return `النهارده — ${fmtDate(Date.now())}`
  if (period === 'week') return `من ${fmtDate(periodStartMs('week'))} لحد النهارده`
  return `من ${fmtDate(periodStartMs('month'))} لحد النهارده`
}

/** وقت الرحلة اللي بتتحدد بيه فترتها في المحفظة: المكتملة بوقت
 *  إنهائها، والملغاة بوقت إلغائها، والقديمة (قبل v49) بوقت الطلب. */
function walletRideTime(r: Ride): number {
  if (r.status === 'completed') return r.completedAt ?? r.createdAt
  if (r.status === 'cancelled') return r.cancelledAt ?? r.createdAt
  return r.createdAt
}

/** (v60) وقت توصيل طلب مطعم اللي بتتحدد بيه فترته في محفظة الكابتن:
 *  المُسلَّم بوقت تسليمه، والقديم (قبل v60 — مفيهوش deliveredAt)
 *  بوقت الطلب، زي قاعدة walletRideTime للرحلات القديمة. */
function walletDeliveryTime(o: RestaurantOrder): number {
  return o.deliveredAt ?? o.createdAt
}

// صورة شخصية دائرية — لو مفيش صورة يظهر أول حرف من الاسم
function avatar(url: string | null | undefined, name: string) {
  return url ? (
    <img src={url} alt={name} className="avatar" />
  ) : (
    <span className="avatar avatar-placeholder">{name.trim().charAt(0) || '👤'}</span>
  )
}

// خط زمني للرحلة: وقت الطلب والقبول والوصول والنهاية — بالتاريخ والوقت
// (v35: الوقت لوحده كان بيخلي طلب قديم يبان كأنه النهارده)
function rideTimes(r: Ride) {
  return (
    <>
      <div className="ride-times-head"><span className="icon-chip sm"><IconHistory /></span>أوقات الرحلة</div>
      <div className="ride-times">
        <span>وقت الطلب: {r.createdAt ? fmtDateTime(r.createdAt) : 'لم يحدد'}</span>
        <span>وقت القبول: {r.acceptedAt ? fmtDateTime(r.acceptedAt) : 'لم يحدد'}</span>
        <span>وصول الكابتن: {r.arrivedAt ? fmtDateTime(r.arrivedAt) : 'لم يحدد'}</span>
        <span>نهاية الرحلة: {r.completedAt ? fmtDateTime(r.completedAt) : 'لم يحدد'}</span>
      </div>
    </>
  )
}

function rideStatusLabel(s: Ride['status']): string {
  return s === 'matched' ? 'في الطريق للعميل'
    : s === 'driver_arrived' ? 'وصلت للعميل'
    : s === 'on_trip' ? 'الرحلة شغالة'
    : s === 'completed' ? 'مكتملة'
    : s === 'cancelled' ? 'ملغى'
    : 'بندور على سواقين…'
}

// (v10) حالة طلب التحويل بالعربي — بدل 'pending'/'approved'/'rejected' الإنجليزي في واجهة الأدمن
function paymentStatusLabel(s: string): string {
  return s === 'pending' ? 'بانتظار المراجعة ⏳' : s === 'approved' ? 'اتوافق عليه ✅' : s === 'rejected' ? 'اترفض ❌' : s
}

// (v10) حالة بطاقة السواق بالعربي — بدل 'approved'/'rejected'/'none' الإنجليزي في الملف الشخصي
function idCardStatusLabel(s: string): string {
  return s === 'approved' ? 'معتمدة ✅' : s === 'rejected' ? 'مرفوضة ❌' : s === 'pending' ? 'بانتظار المراجعة ⏳' : 'مفيش بطاقة'
}

// تحويل اسم مكان مكتوب لإحداثيات (بحث مجاني عبر OpenStreetMap — مصر فقط)
async function geocodePlace(label: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=eg&accept-language=ar&q=${encodeURIComponent(label)}`
    const res = await fetch(url, { headers: { 'Accept-Language': 'ar' } })
    if (!res.ok) return null
    const data = await res.json()
    if (!data?.length) return null
    return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
  } catch {
    return null
  }
}

export interface PlaceSuggestion { label: string; lat: number; lng: number }

/** اقتراحات عناوين أثناء الكتابة — زي جوجل ماب (بحث Nominatim المجاني، من غير مفتاح) — في كل مكان في مصر */
async function searchPlaces(query: string, signal: AbortSignal): Promise<PlaceSuggestion[]> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=eg&limit=5&accept-language=ar&q=${encodeURIComponent(query)}`
    const res = await fetch(url, { signal, headers: { 'Accept-Language': 'ar' } })
    if (!res.ok) return []
    const data = await res.json()
    if (!Array.isArray(data)) return []
    // (v36) نفس الشارع بيتكرر في نتائج Nominatim — بيتشال التكرار هنا.
    return dedupeSuggestions(data
      .map((d) => ({ label: String(d.display_name ?? ''), lat: parseFloat(d.lat), lng: parseFloat(d.lon) }))
      .filter((s) => s.label && Number.isFinite(s.lat) && Number.isFinite(s.lng)))
  } catch {
    return []
  }
}

function getCurrentPositionPromise(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation?.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 })
  })
}

// يحوّل نص المكان لإحداثيات: "موقعي الحالي" من الـ GPS، وأي اسم تاني من البحث
async function resolvePlace(label: string): Promise<LatLng | null> {
  const clean = label.trim()
  if (!clean) return null
  if (/موقعي الحالي|مكاني الحالي|موقعي|مكاني/.test(clean)) {
    try {
      const pos = await getCurrentPositionPromise()
      return { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'موقعي الحالي' }
    } catch {
      return null
    }
  }
  const g = await geocodePlace(clean)
  return g ? { lat: g.lat, lng: g.lng, label: clean } : null
}

// إزالة تكرار نفس الرحلة (نفس رقم الطلب) من أي قايمة — بيحصل لو نسخة
// محلية اتخزنت مرتين على الجهاز (الرحلة #1009 ظهرت مرتين في "رحلات
// سابقة" مع إن السيرفر فيه مستند واحد بس). من غير مسح أي بيانات.
function dedupeRides(list: Ride[]): Ride[] {
  const seen = new Set<string>()
  const out: Ride[] = []
  for (const r of list) {
    if (seen.has(r.orderNo)) continue
    seen.add(r.orderNo)
    out.push(r)
  }
  return out
}

// دمج رحلات Firestore مع الرحلات المحلية: الجديدة تتضاف، والتغييرات (حالة/عروض/أوقات) تتحدث
function mergeRides(local: Ride[], remote: Ride[]): Ride[] {
  // أي تكرار محلي قديم بيتشال هنا برضه — عشان ميفضلش ظاهر في القوايم
  const deduped = dedupeRides(local)
  if (!remote.length) return deduped.length === local.length ? local : deduped
  const byNo = new Map(deduped.map((r) => [r.orderNo, r]))
  let changed = deduped.length !== local.length
  const out = [...deduped]
  for (const rr of remote) {
    const ex = byNo.get(rr.orderNo)
    if (!ex) {
      out.push(rr)
      changed = true
      continue
    }
    const remoteOffers = rr.offers ?? []
    const offerIds = new Set(remoteOffers.map((o) => o.id))
    const offers = [...remoteOffers, ...ex.offers.filter((o) => !offerIds.has(o.id))]
    const same =
      ex.status === rr.status &&
      ex.driverCode === rr.driverCode &&
      ex.driverName === rr.driverName &&
      ex.acceptedAt === rr.acceptedAt &&
      ex.arrivedAt === rr.arrivedAt &&
      ex.completedAt === rr.completedAt &&
      ex.passengerPhotoUrl === rr.passengerPhotoUrl &&
      ex.driverPhotoUrl === rr.driverPhotoUrl &&
      offers.length === ex.offers.length
    if (!same) {
      out[out.findIndex((x) => x.orderNo === rr.orderNo)] = { ...ex, ...rr, offers }
      changed = true
    }
  }
  return changed ? out : local
}

// دمج طلبات تحويل محلية مع نسخة السيرفر — نسخة السيرفر هي الأحدث (حالة الموافقة/الرفض)
function mergePayments(local: PaymentRequest[], remote: PaymentRequest[]): PaymentRequest[] {
  if (!remote.length) return local
  const byId = new Map(local.map((p) => [p.id, p]))
  let changed = false
  const out = [...local]
  for (const rp of remote) {
    const ex = byId.get(rp.id)
    if (!ex) {
      out.push(rp)
      changed = true
      continue
    }
    if (ex.status !== rp.status || ex.amount !== rp.amount) {
      out[out.findIndex((x) => x.id === rp.id)] = rp
      changed = true
    }
  }
  return changed ? out : local
}

/**
 * زرار اختيار صورة — بيقرأ الصورة من الكاميرا أو المعرض عن طريق
 * البلاجن الأصلي (أوثق بكتير من <input type=file> في WebView، اللي
 * بيرجع ملفات من المعرض مش بتتقرأ أحياناً). لو البلاجن فشل،
 * بيرجع لاختيار الملف العادي.
 */
function PhotoPicker({ onPick, label, onFail }: { onPick: (file: File) => void; label: string; onFail?: (msg: string) => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const openFileInput = () => {
    inputRef.current?.click()
  }
  async function pick() {
    // (v65) على الويب البلاجن الأصلي مبيشتغلش — منتقي الملفات العادي
    // بيتفتح مباشرة من نفس دوسة المستخدم (من غير await قبله، عشان
    // كروم ميتجاهلش الفتح برّه نافذة الإيماءة اللي بتدوم ~5 ثواني).
    if (Capacitor.getPlatform() === 'web') {
      openFileInput()
      return
    }
    try {
      const photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
      })
      // (v65) الكاميرا رجعت من غير dataUrl (بيحصل لما البلاجن يرجع
      // webPath بس أو FileReader يفشل) — جرّب webPath الأول، ولو
      // مفيش انتقل لمنتقي الملفات بدل الرجوع الصامت اللي كان بيخلي
      // الزرار يبدو ميتاً تماماً.
      if (!photo.dataUrl) {
        if (photo.webPath) {
          try {
            const blob = await (await fetch(photo.webPath)).blob()
            const ext = photo.format === 'png' ? 'png' : photo.format === 'webp' ? 'webp' : 'jpg'
            onPick(new File([blob], `photo.${ext}`, { type: blob.type || 'image/jpeg' }))
            return
          } catch {
            /* وقع لـ fallback تحت */
          }
        }
        onFail?.('مقدرناش نجيب الصورة — اختارها من جهازك')
        openFileInput()
        return
      }
      const blob = await (await fetch(photo.dataUrl)).blob()
      const ext = photo.format === 'png' ? 'png' : photo.format === 'webp' ? 'webp' : 'jpg'
      onPick(new File([blob], `photo.${ext}`, { type: blob.type || 'image/jpeg' }))
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      if (msg.toLowerCase().includes('cancel')) return
      // (v65) أي فشل تاني (إذن مرفوض، البلاجن مش متاح...) → تنبيه
      // واضح + اختيار ملف عادي، بدل الصمت اللي كان بيخلي الزرار
      // يبدو ميتاً.
      onFail?.('مقدرناش نفتح الكاميرا — اختار صورة من جهازك')
      openFileInput()
    }
  }
  return (
    <div className="v78-photo-picker">
      <button className="btn small" onClick={pick}>📷 {label}</button>
      <input
        ref={inputRef}
        className="v78-file-input"
        type="file"
        accept="image/*"
        aria-hidden="true"
        tabIndex={-1}
        // (v67) لازم الحقل يفضل مرسوم عشان كروم يقبل الـ .click() البرمجي —
        // `display: 'none'` كان بيخلي كروم يتجاهل الفتح بصمت، فالزرار كان
        // يبدو ميتاً حتى بعد إصلاح v65. النمط ده بيخفيه تماماً عن العين
        // من غير ما يخرجه من الـ layout.
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onPick(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

/** محرر موقع مطعم (v12) — GPS + ضغطة على الخريطة + حفظ.
 *  مكوّن مستقل عشان إحداثي الدبوس يفضل ثابت (useMemo) بين الري-ريندرات
 *  والخريطة متقفزش كل ما صاحب المطعم يكتب حرف في أي خانة.
 *  restaurant = المطعم (null في نموذج الإضافة — المسودة بتتقرأ في addRestaurant). */
function RestaurantLocationEditor(props: {
  restaurant: Restaurant | null
  draft: { lat: number; lng: number } | null
  picking: boolean
  onDraft: (loc: { lat: number; lng: number }) => void
  onPicking: (v: boolean) => void
  onGpsError: () => void
  onSave?: () => void
  onClear?: () => void
}) {
  const { restaurant: r, draft, picking } = props
  const saved = r && r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null
  const shown = draft ?? saved
  const shownLat = shown?.lat ?? null
  const shownLng = shown?.lng ?? null
  const shownName = r?.name ?? 'موقع المطعم'
  const pickup = useMemo(
    () => (shownLat != null && shownLng != null ? { lat: shownLat, lng: shownLng, label: shownName } : null),
    [shownLat, shownLng, shownName],
  )
  const useGps = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => props.onDraft({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => props.onGpsError(),
      { enableHighAccuracy: true },
    )
  }
  return (
    <div>
      {(picking || shown) && (
        <div className="map-hero-card">
          <MapView
            height={200}
            pickup={pickup}
            pickupKind="restaurant"
            destination={null}
            driver={null}
            pickMode={picking ? 'pickup' : 'view'}
            onPick={(lat, lng) => { props.onDraft({ lat, lng }); props.onPicking(false) }}
          />
        </div>
      )}
      {!picking && !shown && <p className="muted">📍 موقع المطعم لسه متحددش — دوس «موقعي الحالي» أو «حدّد على الخريطة».</p>}
      {picking && <p className="muted">دوس على الخريطة على مكان المطعم 👆</p>}
      <div className="row">
        <button className="btn small" onClick={useGps}><IconPin /> موقعي الحالي</button>
        <button className={picking ? 'btn small active' : 'btn small'} onClick={() => props.onPicking(!picking)}>حدّد على الخريطة</button>
        {r && draft && props.onSave ? <button className="btn small" onClick={props.onSave}>حفظ الموقع ✅</button> : null}
        {r && saved && props.onClear ? <button className="btn small danger" onClick={props.onClear}>مسح الموقع</button> : null}
      </div>
      {shown && <p className="muted">الإحداثيات: {shown.lat.toFixed(5)}، {shown.lng.toFixed(5)}{draft ? ' (مسودة — دوس «حفظ الموقع»)' : ''}</p>}
    </div>
  )
}

/** (v34) displayNoFor اتنقل لـ pricing.ts عشان يتختبر — شوف هناك. */

/** (v38) هوية جلسة واحدة بس — verifiedPhones مينفعش يبقى فيه رقمين
 *  مختلفين (رقم سواق لشخص ورقم عميل لشخص تاني). ده كان بيحصل لما
 *  دخول جديد (4683 كسواق) يتدمج مع توثيق قديم محفوظ (4688 كعميل)
 *  في نفس المتصفح، فزرار «تبديل» كان بيفتح كونسول الدعم برقم
 *  الشخص التاني من غير كود. القاعدة: كل الأرقام الموثقة لازم تبقى
 *  نفس الرقم (نفس الشخص)، وأي رقم مختلف بيتمسح وقت التوثيق الجديد. */
function sameIdentityPhones(prev: Record<string, string>, role: 'passenger' | 'driver', phone: string): Record<string, string> {
  const next = { ...prev, [role]: phone }
  const other = role === 'driver' ? 'passenger' : 'driver'
  const otherPhone = next[other]
  if (otherPhone && (toE164Phone(otherPhone) ?? otherPhone) !== (toE164Phone(phone) ?? phone)) {
    delete next[other]
  }
  return next
}

/** (v43) السلة المحفوظة على الجهاز — عشان السلة متضيعش لو الصفحة
 *  اتحدّثت أو التطبيق اتقفل واتفتح. بتتحفظ الأصناف (صنف → كمية) +
 *  الكود المطبق، في مفتاح منفصل لكل رقم عميل (E.164) عشان سلة عميل
 *  متظهرش لعميل تاني على نفس الجهاز ومتتمسحش بدخوله. القيم بتتنضّف
 *  عند القراءة (كميات صحيحة موجبة بس) وأي ملف بايظ بيتجاهل وبيبدأ
 *  من فاضي. مفيش بيانات قديمة للترحيل — دي أول نسخة بتحفظ السلة. */
const CART_STORAGE_KEY_PREFIX = 'deliverykafrhakim-cart:'
interface PersistedCart { v: 1; items: Record<string, number>; promoCode: string | null }
function cartKeyFor(phone: string): string {
  return `${CART_STORAGE_KEY_PREFIX}${phone}`
}
function loadPersistedCart(phone: string | null): PersistedCart {
  const empty: PersistedCart = { v: 1, items: {}, promoCode: null }
  if (!phone) return empty
  try {
    const raw = localStorage.getItem(cartKeyFor(phone))
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Partial<PersistedCart>
    const items: Record<string, number> = {}
    if (parsed.items && typeof parsed.items === 'object') {
      for (const [id, q] of Object.entries(parsed.items)) {
        const qty = Math.floor(Number(q))
        if (id && Number.isFinite(qty) && qty > 0) items[id] = Math.min(qty, 99)
      }
    }
    const promoCode = typeof parsed.promoCode === 'string' && parsed.promoCode.trim()
      ? parsed.promoCode.trim().toUpperCase()
      : null
    return { v: 1, items, promoCode }
  } catch {
    return empty
  }
}
function savePersistedCart(phone: string, c: PersistedCart) {
  try {
    localStorage.setItem(cartKeyFor(phone), JSON.stringify(c))
  } catch {
    // بعض المتصفحات الداخلية تحظر التخزين — نكمل بدون حفظ
  }
}
function clearPersistedCart(phone: string | null) {
  try {
    if (phone) localStorage.removeItem(cartKeyFor(phone))
  } catch {
    // تجاهل
  }
}
function clearAllPersistedCarts() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k && k.startsWith(CART_STORAGE_KEY_PREFIX)) localStorage.removeItem(k)
    }
  } catch {
    // تجاهل
  }
}

/** (v96) خريطة التتبع الحي في كارت طلب العميل — حسب رسم جيمناي 3D
 *  (شاشة 3): دبوس المطعم البرتقالي + دبوس العميل «أنت» الأزرق +
 *  علامة الكابتن (موتوسيكل) + خط سير أزرق + شريحة ETA. الخريطة
 *  نفسها MapView (مباني 3D جاهزة فيه)، والخط من OSRM زي ملاحة
 *  الكابتن. مكوّن على مستوى الملف (مش جوّه App) عشان الـ hooks
 *  والخريطة ميتعادش إنشاؤهم مع كل ريندر.
 *  - الكابتن استلم (picked_up): الخط من الكابتن للعميل + ETA بالدقايق.
 *  - الكابتن مسند ولسه مستلمش: الخط من الكابتن للمطعم.
 *  - لسه متسندش: الخط من المطعم للعميل (مسار التوصيل).
 *  مفيش إحداثيات مطعم أو عميل = مفيش خريطة (الكارت بيرجع للخط
 *  الزمني والمراحل بس). */
function CustomerOrderTrackingMap({ o, restaurant, courier }: {
  o: RestaurantOrder
  restaurant: Restaurant | null
  courier: DriverProfile | null
}) {
  const restPos = restaurant?.lat != null && restaurant?.lng != null
    ? { lat: restaurant.lat, lng: restaurant.lng, label: o.restaurantName } : null
  const custPos = o.addressLat != null && o.addressLng != null
    ? { lat: o.addressLat, lng: o.addressLng, label: 'أنت' } : null
  const courierPos = courier?.currentLat != null && courier?.currentLng != null
    ? { lat: courier.currentLat, lng: courier.currentLng, label: displayDriverName({ name: o.driverName, phone: o.driverPhone }), vehicleType: courier.vehicleType } : null
  const [route, setRoute] = useState<NavRoute | null>(null)
  const routeKeyRef = useRef('')
  const isActive = !['delivered', 'cancelled'].includes(o.status)
  const pickedUp = o.status === 'picked_up'
  // (v96) وجهة الكابتن الحالية: العميل لو استلم، والمطعم لو لسه.
  const routeFrom = courierPos ?? restPos
  const routeTo = courierPos ? (pickedUp ? custPos : restPos) : custPos
  const etaMin = pickedUp && courierPos && route && route.durationS > 0 ? Math.max(1, Math.round(route.durationS / 60)) : null
  useEffect(() => {
    if (!isActive || !routeFrom || !routeTo) return
    // إعادة الجلب بس لما النقطة تتغيّر أكتر من ~110م (خانة toFixed(3))
    // — مش مع كل تحديث GPS، عشان الخط ميتقطعش والخريطة متقفزش.
    const key = `${o.id}|${routeFrom.lat.toFixed(3)},${routeFrom.lng.toFixed(3)}|${routeTo.lat.toFixed(3)},${routeTo.lng.toFixed(3)}`
    if (key === routeKeyRef.current) return
    routeKeyRef.current = key
    setRoute(null)
    let alive = true
    void fetchOsrmRoute(routeFrom, routeTo).then((r) => {
      if (!alive) return
      setRoute(r)
    })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.id, isActive, routeFrom?.lat, routeFrom?.lng, routeTo?.lat, routeTo?.lng])
  if (!isActive || !restPos || !custPos) return null
  return (
    <div className="v96-track-map">
      <MapView
        height={230}
        pickup={restPos}
        pickupKind="restaurant"
        destination={custPos}
        destinationKind="customer"
        driver={courierPos}
        route={route?.points ?? null}
        pickMode="view"
        onPick={() => {}}
        // (v96) حشوة علوية 100 بكسل عشان شريحة ETA (top: 10px، ارتفاع
        // ~31 بكسل) متغطيش الدبابيس عند الزوم الافتراضي: الدبوس الأزرق
        // «أنت» والدبوس البرتقالي ارتفاعهم 48 بكسل فوق نقطتهم، فالنقطة
        // الشمالية لازم تبقى 41 (آخر الشريحة) + 48 + فراغ ≈ 100 بكسل
        // تحت حافة الخريطة. الشريحة نفسها متلمستش.
        fitTopPadding={100}
      />
      <div className="v96-eta-chip">
        {etaMin != null ? `⏱️ الكابتن في الطريق — يوصل خلال ${etaMin} دقائق` : courierPos ? '🛵 الكابتن في الطريق للمطعم' : '🍽️ بيتجهز — لسه متسندش لكابتن'}
      </div>
    </div>
  )
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState())
  const [role, setRole] = useState<Role>(() => {
    const saved = localStorage.getItem('deliverykafrhakim-app-role')
    return saved === 'driver' ? 'driver' : 'passenger'
  })
  // الدور العام للتطبيق (راكب/كابتن) — بيتحفظ على الجهاز، والعميل مبيشوفش غير شاشة الراكب
  const [appRole, setAppRole] = useState<'passenger' | 'driver' | null>(() => {
    const saved = localStorage.getItem('deliverykafrhakim-app-role')
    return saved === 'driver' || saved === 'passenger' ? saved : null
  })
  function chooseRole(r: 'passenger' | 'driver') {
    // (v59) الكتابة محمية — لو التخزين المحلي امتلأ (QuotaExceeded)
    // الاستثناء كان بيقتل المعالج قبل setAppRole/setRole، فزرار
    // «تبديل» كان بيموت بصمت بعد يوم استخدام طويل.
    try { localStorage.setItem('deliverykafrhakim-app-role', r) } catch { /* تجاهل — الدور اتبدّل في الذاكرة */ }
    setAppRole(r)
    setRole(r)
  }
  // الأرقام الموثقة بالـ OTP لكل دور — بتتحفظ على الجهاز، والدخول مش بيتم
  // غير بعد اختيار الدور ← رقم التليفون ← كود التحقق (للسواق والعميل)
  const [verifiedPhones, setVerifiedPhones] = useState<Record<string, string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('deliverykafrhakim-auth') || '{}') as Record<string, string>
      if (saved.passenger || saved.driver) {
        // (v38) تنظيف جلسات قديمة مختلطة: رقمين مختلفين مينفعش
        // يفضلوا مع بعض — نحتفظ برقم الدور المحفوظ بس، ولو مفيش دور
        // محفوظ نمسح الكل ويدخل من الأول بالكود.
        const d = saved.driver ? toE164Phone(saved.driver) : null
        const p = saved.passenger ? toE164Phone(saved.passenger) : null
        if (d && p && d !== p) {
          const savedRole = localStorage.getItem('deliverykafrhakim-app-role')
          if (savedRole === 'driver') return { driver: saved.driver }
          if (savedRole === 'passenger') return { passenger: saved.passenger }
          return {}
        }
        return saved
      }
      // ترحيل: رقم العميل اللي اتوثق بالـ OTP قبل كده يفضل موثق
      const migrated: Record<string, string> = {}
      if (state.passenger?.phoneVerified && state.passenger.phone) migrated.passenger = state.passenger.phone
      return migrated
    } catch {
      return {}
    }
  })
  function saveVerifiedPhones(v: Record<string, string>) {
    setVerifiedPhones(v)
    // (v59) نفس حماية chooseRole — رمية Quota مينفعش تقتل التبديل.
    try { localStorage.setItem('deliverykafrhakim-auth', JSON.stringify(v)) } catch { /* تجاهل */ }
  }
  // (v25) أرقام موظفين الدعم — من مستند settings/support على السيرفر
  // (الأدمن بيديرها من لوحة الإدارة). بتتزامن حياً لما يكون فيه دخول موثق.
  const [supportPhones, setSupportPhones] = useState<string[]>([])
  // (v36) هل وصلت قايمة الدعم من السيرفر؟ أول رسمة بعد الدخول بتستنى
  // القايمة دي — قبل كده رقم الدعم كان بيفتح شاشة العميل لحظة وبعدين
  // يقلب للكونسول لما الأرقام توصل.
  const [supportPhonesReady, setSupportPhonesReady] = useState(false)
  // (v62) حارسان لشاشة «جارٍ تحميل حسابك…»: القايمة اتحمّلت مرة في
  // الجلسة دي؟ والمؤقّت الاحتياطي اتظبط؟ — من غيرهما كل إعادة تشغيل
  // للتأثير (تغيير هوية verifiedPhones بعد تحقق الـ GPS ~10 ثواني)
  // كانت بتصفّر الجاهزية والمؤقّت من جديد، فالشاشة بتعلق ~15 ثانية.
  const supportPhonesLoadedRef = useRef(false)
  const supportFallbackTimerRef = useRef<number | null>(null)
  // (v34) شيت تأكيد جوّه التطبيق بدل confirm() الأصلية — الأصلية
  // بتتقفل لوحدها في المتصفحات الآلية وأي WebView بيكتمها، فالزرار
  // كان بيموت بصمت (زرار «غيّر المركبة» في الأدمن مثالاً). askConfirm
  // بيرجع Promise<boolean> — true لو المستخدم داس تأكيد.
  const [confirmSheet, setConfirmSheet] = useState<null | { title: string; message: string; confirmLabel: string; danger?: boolean }>(null)
  const confirmResolveRef = useRef<((v: boolean) => void) | null>(null)
  function askConfirm(opts: { title: string; message: string; confirmLabel?: string; danger?: boolean }): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      confirmResolveRef.current = resolve
      setConfirmSheet({ title: opts.title, message: opts.message, confirmLabel: opts.confirmLabel ?? 'تأكيد', danger: opts.danger })
    })
  }
  function closeConfirm(result: boolean) {
    setConfirmSheet(null)
    confirmResolveRef.current?.(result)
    confirmResolveRef.current = null
  }
  // (v60) كشف الوصول التلقائي — «وصلت للعميل؟» + نافذة «هل سلمت الطلب؟»
  // بعد 3 دقايق. arrivalOrderId بيرسم البانر في شيت الطلب المستلم،
  // وdeliveredPromptOrderId بيفتح النافذة؛ والـ refs بتمنع التكرار
  // (نافذة واحدة بس لكل طلب) وبتدير مؤقت الـ 3 دقايق.
  const [arrivalOrderId, setArrivalOrderId] = useState<string | null>(null)
  const [deliveredPromptOrderId, setDeliveredPromptOrderId] = useState<string | null>(null)
  const arrivalRef = useRef<{ orderId: string; at: number } | null>(null)
  const arrivalTimerRef = useRef<number | null>(null)
  const arrivalPromptedRef = useRef<Set<string>>(new Set())
  // (v48) بوابة الإدارة: رقم الأدمن بس هو اللي يفتح لوحة الإدارة — قبل كده
  // زرار «الإدارة» كان ظاهر لأي سواق وبيفتح كل حاجة من غير أي فحص.
  // الرقم بيتطبَّع E.164 الأول عشان 0155 و+20155 يبقوا نفس الرقم.
  const isAdmin =
    appRole === 'driver' &&
    ADMIN_PHONES.includes(toE164Phone(verifiedPhones.driver ?? '') ?? '')
  // (v34) موظف الدعم: رقمه الموثق في قايمة موظفين الدعم — في أي دور
  // (كابتن أو عميل). قبل كده الكونسول كان بيفتح للكابتن بس
  // (appRole === 'driver')، فرقم الدعم اللي دخل كعميل اتعامل كعميل
  // جديد (C-2197) ومشافش أي تذاكر من يوم v25. الموظف مبيحتاجش
  // أبداً يسجّل ككابتن وهمي عشان يشوف التذاكر.
  const verifiedDriverPhone = toE164Phone(verifiedPhones.driver ?? '') ?? ''
  const verifiedPassengerPhone = toE164Phone(verifiedPhones.passenger ?? '') ?? ''
  /** (v40) هوية السواق الفعّالة — مصدر واحد للحقيقة لكل عروض الهوية
   *  (الهيدر ولوحة العمل والملف وأيقونة المركبة و«آخر رحلة»): الرقم
   *  الموثّق هو الأساس، والكود مشتق منه دايماً (D- + الأرقام) فالكود
   *  الافتراضي القديم D-1001 مستحيل يتسرّب في أي عرض لسواق مسجّل،
   *  ونوع المركبة من مستند السواق على السيرفر (القايمة الحية) لما
   *  يكون موجود، وإلا من الملف المحلي. قبل كده كل عرض كان بيقرا
   *  state.driver مباشرة — والملف المحلي لسه متسجّلش كان بيتعرض
   *  (كود D-1001 + توكتوك + من غير رقم) في الفترة بين توثيق الرقم
   *  وقراءة ملف السواق من السيرفر، فالهيدر كان بيقول «الكابتن
   *  D-1001 (توكتوك 🛺)» واللوحة بتقول «كابتن-4683 (موتوسيكل 🏍️)»
   *  لنفس الحساب في نفس الجلسة. */
  const myDriverServerDoc = verifiedDriverPhone
    ? state.drivers.find((d) => toE164Phone(d.phone) === verifiedDriverPhone)
    : undefined
  const effectiveDriver: DriverProfile = {
    ...state.driver,
    phone: verifiedDriverPhone || state.driver.phone,
    code: verifiedDriverPhone ? driverCodeForPhone(verifiedDriverPhone) : state.driver.code,
    vehicleType: myDriverServerDoc?.vehicleType ?? state.driver.vehicleType,
    // (v69) الدور من السيرفر أولاً (مصدر الحقيقة) — مندوب توصيل ولا
    // كابتن مشاوير؛ مستند قديم من غير الدور بيتشتق من المركبة.
    role: myDriverServerDoc?.role ?? state.driver.role ?? driverRoleOf({ vehicleType: myDriverServerDoc?.vehicleType ?? state.driver.vehicleType }),
    name: state.driver.name || myDriverServerDoc?.name || '',
  }
  /** (v69) دوري الفعّال — مندوب توصيل (مطاعم بس، مرتب + شفتات) ولا
   *  كابتن مشاوير (مشاوير ركاب + طلب خاص، عمولة 10%). */
  const myRole: DriverRole = driverRoleOf(effectiveDriver)
  const isCourier = myRole === 'courier'
  /** (v49) كود السواق بتاعي — مصدر واحد لكل فلاتر «طلباتي» والحجز
   *  والتحويل: الكود المشتق من الرقم الموثق (مش كود الملف المحلي اللي
   *  ممكن يبقى قديم D-1001 لحد ما الترحيل يخلص). قبل كده الفلاتر
   *  كانت بتقرا state.driver.code، فطلب #2991 (مسند لـ D-1001)
   *  ظهر كارت فعّال كامل — بزرار «تأكيد الاستلام» — لكابتن رقمه
   *  01550364689 وهو مش سواقه أصلاً. */
  const myDriverCode = effectiveDriver.code
  const isSupport =
    !isAdmin &&
    (supportPhones.includes(verifiedDriverPhone) || supportPhones.includes(verifiedPassengerPhone))
  /** (v38) رقم الجلسة الحالية موظف دعم؟ — من غير قمع isAdmin: زرار
   *  «تبديل» لازم يعرف ده قبل ما يقلب الدور، لأن isSupport نفسه
   *  بيتقمع لما isAdmin يبقى true (والأدمن سواق أصلاً). */
  const myPhoneIsSupport =
    supportPhones.includes(verifiedDriverPhone) || supportPhones.includes(verifiedPassengerPhone)
  // (v68) أرقام موظفي المتابعة — من مستند settings/monitoring على السيرفر
  // (الأدمن بيديرها من لوحة الإدارة، نفس نمط أرقام الدعم). الموظف بيشوف
  // شاشة «المتابعة» بدل الرئيسية: خريطة حية + قوايم المناديب + تنبيهات
  // + تقارير، وبيحوّل الأوردرات عند الحاجة. الإعدادات والمرتبات للأدمن بس.
  const [monitoringPhones, setMonitoringPhones] = useState<string[]>([])
  const [monitoringPhonesReady, setMonitoringPhonesReady] = useState(false)
  const monitoringPhonesLoadedRef = useRef(false)
  const monitoringFallbackTimerRef = useRef<number | null>(null)
  const isMonitor =
    !isAdmin &&
    (monitoringPhones.includes(verifiedDriverPhone) || monitoringPhones.includes(verifiedPassengerPhone))
  // (v68) لسه بنستنى قايمة المتابعة من السيرفر ورقم موثق موجود — أول
  // رسمة تستنى بدل ما تعرض شاشة العميل لرقم متابعة (نفس حماية الدعم).
  const monitorLandingPending =
    appRole !== null && !!verifiedPhones[appRole] && !monitoringPhonesReady
  // (v36) لسه بنستنى قايمة الدعم من السيرفر ورقم موثق موجود — أول رسمة
  // تستنى بدل ما تعرض شاشة العميل لرقم دعم (الكونسول هو الوجهة
  // الافتراضية لرقم الدعم بعد الدخول، مهما كانت آخر شاشة). لو مفيش
  // نت أصلاً القايمة بتتعتبر جاهزة فوراً عشان التطبيق ميتعلقش.
  const supportLandingPending =
    appRole !== null && !!verifiedPhones[appRole] && !supportPhonesReady
  // رقم موظف الدعم الموثق — بيتسجل بيه حلّ التذاكر
  const mySupportEmployeePhone = supportPhones.includes(verifiedDriverPhone)
    ? verifiedDriverPhone
    : (supportPhones.includes(verifiedPassengerPhone) ? verifiedPassengerPhone : '')
  /** (v63) هوية الفاعل في كونسول الدعم — موظف الدعم برقمه الموثق،
   *  والأدمن برقمه الموثق لما يفتح الكونسول من تبويب الدعم في لوحة
   *  الإدارة (رقم موظف الدعم فاضي عند الأدمن — قبل كده حلّ البلاغ
   *  من الأدمن كان بيتسجل resolvedBy فاضي). */
  const consoleActorPhone = mySupportEmployeePhone || (isAdmin ? verifiedDriverPhone : '')
  // هوية المستخدم الحالية — بتحدد نطاق المزامنة (مين يشوف إيه من السيرفر)
  const passengerPhone = state.passenger?.phone ?? null
  const driverCode = state.driver.code
  // (v48) حارس الكتابة على مستند السواق: لو الكود المحلي مش هو الكود
  // المشتق من رقم الهاتف (كود قديم D-1001 أو هاش v47)، متكتبش على السيرفر
  // — الترحيل عند الفتح بيصلّح الكود الأول، والكتابة تستنى لحد ما يتصلح.
  function driverCodeIsCurrent(d: DriverProfile): boolean {
    if (!d.phone) return true
    const e164 = toE164Phone(d.phone) ?? d.phone
    return d.code === driverCodeForPhone(e164)
  }
  // (v51) مستند سواق يتيم من قبل ترحيل الأكواد (v48) — زي D-1001
  // (online=true من غير تليفون ولا اسم ولا كود حالي): بيتعدّ في
  // «متاحين دلوقتي» وبيظهر ككابتن وهمي في اختيارات التحويل. أي سواق
  // حقيقي لازم يكون له تليفون وكود مشتق منه (التسجيل بـ OTP)،
  // فالمستند اللي مينطبقش عليه ده يتستبعد من كل قوائم السواقين.
  // المستند نفسه لسه موجود على السيرفر — مسحه بقرار من صلاح.
  function isLiveDriverDoc(d: DriverProfile): boolean {
    return !!d.phone && driverCodeIsCurrent(d)
  }
  // (v48) ربط خفيف بجلسة Firebase Auth (مسار الـ Worker بس): الـ UID بتاعه
  // هو أرقام التليفون نفسه — لو الجلسة بتقول رقم مختلف عن المحفوظ محلياً،
  // الجلسة هي الصح (بتمنع تزوير localStorage). مسار Firebase الأصلي الـ UID
  // بتاعه مش رقم تليفون، فبيتجاهل — والحماية الكاملة الحقيقية قواعد Firestore.
  useEffect(() => {
    void (async () => {
      try {
        const auth = getFirebaseAuth()
        const uid = auth?.currentUser?.uid
        if (!uid || !/^\d{12,13}$/.test(uid)) return
        const e164 = `+${uid}`
        const role = appRole
        if (role && verifiedPhones[role] && verifiedPhones[role] !== e164) {
          // (v38) نفس هوية الجلسة: توثيق الدور التاني برقم مختلف بيتمسح.
          saveVerifiedPhones(sameIdentityPhones(verifiedPhones, role, e164))
        }
      } catch {
        /* تجاهل — الجلسة مش متاحة */
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  /** (v39) تسجيل خروج كامل — كتابة واحدة ذرّية بتمسح توثيق الدورين
   *  مع بعض، وبتصفّر الدور (فتظهر شاشة اختيار الدور فوراً من غير
   *  تحديث صفحة) وبتمسح الملفين المحليين وبتسجّل خروج Firebase Auth.
   *  قبل كده كل دالة كانت بتقرا verifiedPhones القديمة وبتعيد حفظها،
   *  فاستدعاء الاتنين ورا بعض (زرار خروج الكونسول) كان التاني بيرجّع
   *  اللي الأول مسحه — والكونسول كان بيرجع من غير تليفون وكود. */
  function clearAllVerification() {
    saveVerifiedPhones({})
    update({ driver: defaultDriver(), passenger: null })
    // (v87-fix) مسح متزامن للملفين من النسخة المحفوظة على الجهاز —
    // من غيره الحفظ المثبّط (1.5 ثانية) كان ممكن يسيب نسخة قديمة
    // فيها phoneVerified: true، فترحيل التوثيق عند إعادة التحميل
    // كان بيرجّع رقم العميل موثّق والجلسة ترجع (كونسول الدعم كان
    // بيتحبس بعد الخروج). المسح هنا فوري ومش بيستنى المؤقّت.
    try {
      const stored = loadState()
      saveState({ ...stored, driver: defaultDriver(), passenger: null })
    } catch {
      /* تجاهل — المسح في الذاكرة هو الأساس */
    }
    localStorage.removeItem('deliverykafrhakim-app-role')
    setAppRole(null)
    setRole('passenger')
    setSupportAsCustomer(false)
    setRegPhone('')
    setOtpSent(false)
    setOtpInput('')
    setDriverFormOpen(true)
    // (v83) حالة فلو تسجيل الكابتن بتتصفّر مع الخروج — طلب معلق أو
    // استمارة مفتوحة مينفعش تفضل لرقم تاني.
    // (v83-fix) اختيار المركبة وdriverProfileLoaded وبوابة حسم ملف
    // السواق بيتصفّروا كمان — قبل كده الخروج كان بيسيبهم زي ما هم،
    // فدخول تاني برقم سواق موجود كان بيلاقي driverProfileLoaded=true
    // من الجلسة اللي فاتت وإفكت اختيار المركبة بيشتغل قبل ما قراءة
    // ملف السواق تخلص.
    setHasDriverDoc(false)
    setDriverDocResolvedForPhone(null)
    setDriverProfileLoaded(false)
    setVehiclePick(null)
    setMyCaptainApplication(null)
    setMyCaptainAppLoaded(false)
    setCaptainRegFormOpen(false)
    setCaptainRegVehicle(null)
    setCaptainRegName('')
    setCaptainRegPhotos({})
    setAdminCaptainSel(null)
    setAdminCaptainPhotos({})
    setAdminCaptainRejectReason('')
    // (v41) حالة واجهة الكونسول بتتصفّر مع الخروج — قبل كده التبويب
    // النشط («📦 الطلبات») ونص البحث («01550364683») والتذكرة
    // والطلب المفتوحين كانوا بيفضلوا بعد خروج ودخول تاني.
    setSupportTab('tickets')
    setSupportTicketFilter('all')
    setSupportTicketQuery('')
    setSupportTicketId(null)
    setSupportChatId(null)
    setSupportReplyDraft('')
    setSupportOrderSel(null)
    setSupportOrderSearch('')
    setSupportTransferPick(null)
    setMyTicketSelId(null)
    setSupportMenu({ view: 'menu' })
    try {
      void getFirebaseAuth()?.signOut()
    } catch {
      /* تجاهل — الخروج المحلي هو الأساس */
    }
  }
  /** يلغي توثيق رقم الكابتن — بيرجع شاشة اختيار الدور (تسجيل خروج
   *  كامل، v39: مفيش هوية بتفضل لأي دور). */
  function clearDriverVerification() {
    clearAllVerification()
  }
  /** يلغي توثيق رقم العميل — زي الكابتن بالظبط (تسجيل خروج كامل). */
  function clearPassengerVerification() {
    clearAllVerification()
  }
  /** (v39) تبديل مباشر بين الدورين من غير إعادة دخول — نفس الرقم
   *  موثّق أصلاً، فبننسخ توثيق الدور الحالي للدور التاني لو مش
   *  موجود وبنقلب الدور فوراً (زي «استخدم كعميل» في الكونسول).
   *  قبل كده «تبديل — أنا راكب» كان بيودّي لشاشة الدخول وبيطلب
   *  التليفون والكود من تاني. */
  function switchRoleDirect(target: 'passenger' | 'driver') {
    const from = appRole === 'driver' ? 'driver' : 'passenger'
    const myPhone = verifiedPhones[from]
    if (!myPhone) return
    const next = { ...verifiedPhones }
    if (!next[target]) next[target] = myPhone
    saveVerifiedPhones(next)
    setSupportAsCustomer(false)
    chooseRole(target)
  }
  // نموذج بيانات الكابتن: ظاهر أول مرة لحد ما يملا بياناته ويدوس حفظ
  const [driverFormOpen, setDriverFormOpen] = useState(() => !state.driver.name.trim() || !state.driver.phone.trim())
  /** (v14) اختيار نوع المركبة يظهر مرة واحدة بس عند تسجيل كابتن جديد —
   *  بعد كده النوع ثابت من التطبيق، والتغيير عند الأدمن بس (من لوحة
   *  الإدارة). بيتظبط عند تأكيد الـ OTP: كابتن جديد = true، كابتن
   *  مسجل قبل كده = false. */
  const [vehiclePickable, setVehiclePickable] = useState(false)
  /** (v72) اختيار المركبة عند التسجيل — سواق جديد لسه مختارش مركبته:
   *  مفيش افتراضي صامت؛ الشاشة دي بتحجب الرئيسية لحد ما يختار
   *  (توكتوك أو موتوسيكل). التسجيل الذاتي = كابتن مشاوير بس (الدور
   *  ثابت)؛ مندوب المطاعم تعيين من الأدمن/المتابعة بس. */
  const [vehiclePick, setVehiclePick] = useState<{ vehicle: VehicleType | null } | null>(null)
  /** (v72) طلب انضمام كمندوب مطاعم — استمارة كابتن المشاوير. */
  const [courierJoinOpen, setCourierJoinOpen] = useState(false)
  const [courierJoinName, setCourierJoinName] = useState('')
  const [courierJoinVehicle, setCourierJoinVehicle] = useState<VehicleType | null>(null)
  const [courierJoinSent, setCourierJoinSent] = useState(false)
  const [courierJoinBusy, setCourierJoinBusy] = useState(false)
  const [courierAppBusy, setCourierAppBusy] = useState<string | null>(null)
  /** (v83) تسجيل كابتن جديد بموافقة الأدمن — حالة طلب التسجيل بتاعي
   *  (من الاشتراك الحي على مستند الطلب): pending = شاشة الانتظار،
   *  rejected = شاشة الرفض مع السبب وإعادة التقديم. */
  const [myCaptainApplication, setMyCaptainApplication] = useState<CaptainApplication | null>(null)
  // (v83) هل وصلت أول قراءة لطلب التسجيل من السيرفر؟ قبلها مينفعش
  // نقرر إن مفيش طلب ونعيد فتح اختيار المركبة.
  const [myCaptainAppLoaded, setMyCaptainAppLoaded] = useState(false)
  /** (v83) ملف السواق موجود على السيرفر؟ (عشان طلب معلق قديم
   *  ميسدّش شاشة كابتن شغال — ملف السواق ليه الأولوية دايماً). */
  const [hasDriverDoc, setHasDriverDoc] = useState(false)
  /** (v83-fix) رقم التليفون (E.164) اللي اتحسم وجود ملف سواق ليه
   *  في الجلسة دي — بوابة إفكت فتح اختيار المركبة: hasDriverDoc
   *  بيبدأ false، فمن غير البوابة دي الإفكت كان بيشتغل قبل ما قراءة
   *  السيرفر تخلص (وخروج ودخول تاني كان بيسيب driverProfileLoaded
   *  =true من الجلسة اللي فاتت)، فيحوّل سواق موجود — ومنهم الأدمن —
   *  لشاشة «اختار مركبتك» ويحبسه فيها من غير خروج. */
  const [driverDocResolvedForPhone, setDriverDocResolvedForPhone] = useState<string | null>(null)
  /** (v83) استمارة تسجيل الكابتن — بتتفتح بعد اختيار المركبة. */
  const [captainRegFormOpen, setCaptainRegFormOpen] = useState(false)
  const [captainRegVehicle, setCaptainRegVehicle] = useState<VehicleType | null>(null)
  const [captainRegName, setCaptainRegName] = useState('')
  /** (v83) صور الاستمارة الخمس — ملف جديد أو رابط محفوظ (من طلب
   *  مرفوض بيتعاد تقديمه — الصور القديمة بتفضل وتتبدل لوحدها) +
   *  معاينة محلية (object URL) للملف الجديد قبل الإرسال. */
  const [captainRegPhotos, setCaptainRegPhotos] = useState<Partial<Record<CaptainApplicationPhotoKey, { file: File | null; url: string | null; preview: string | null }>>>({})
  const [captainRegBusy, setCaptainRegBusy] = useState(false)
  /** (v83) مراجعة الأدمن لطلبات الكباتن — الطلب المفتوح في التفاصيل،
   *  وصوره الخمس، وسبب الرفض، وحالة المراجعة. */
  const [adminCaptainSel, setAdminCaptainSel] = useState<string | null>(null)
  const [adminCaptainPhotos, setAdminCaptainPhotos] = useState<Partial<Record<CaptainApplicationPhotoKey, string>>>({})
  const [adminCaptainRejectReason, setAdminCaptainRejectReason] = useState('')
  const [captainAppBusy, setCaptainAppBusy] = useState<string | null>(null)
  /** (v83) صور السيلفي لصفوف قايمة طلبات الكباتن (للأدمن/المتابعة). */
  const [captainAppSelfies, setCaptainAppSelfies] = useState<Record<string, string>>({})
  const [pickup, setPickup] = useState<LatLng | null>(null)
  const [destination, setDestination] = useState<LatLng | null>(null)
  const [pickupLabel, setPickupLabel] = useState('')
  const [destLabel, setDestLabel] = useState('')
  // اقتراحات العناوين أثناء الكتابة (نقطة الركوب / الوجهة)
  const [pickupSugg, setPickupSugg] = useState<PlaceSuggestion[]>([])
  const [destSugg, setDestSugg] = useState<PlaceSuggestion[]>([])
  // (v35) كل حقل ليه كنترولر إلغاء وحالة تحميل/فراغ لوحده — الكنترولر
  // المشترك كان بيخلي كتابة الوجهة تلغي بحث الركوب (والعكس)، فمكنش
  // بيظهر أي اقتراح أبداً.
  const pickupAbortRef = useRef<AbortController | null>(null)
  const destAbortRef = useRef<AbortController | null>(null)
  const [pickupSuggLoading, setPickupSuggLoading] = useState(false)
  const [destSuggLoading, setDestSuggLoading] = useState(false)
  const [pickupSuggEmpty, setPickupSuggEmpty] = useState(false)
  const [destSuggEmpty, setDestSuggEmpty] = useState(false)
  function resetPickupSugg() {
    setPickupSugg([])
    setPickupSuggLoading(false)
    setPickupSuggEmpty(false)
  }
  function resetDestSugg() {
    setDestSugg([])
    setDestSuggLoading(false)
    setDestSuggEmpty(false)
  }
  const [pickMode, setPickMode] = useState<MapMode>('pickup')
  const [fareText, setFareText] = useState('25')
  // نوع الخدمة اللي العميل بيطلبها (الأربع خدمات)
  const [serviceKind, setServiceKind] = useState<ServiceKind>('ride_tuktuk')
  // (v6) تبويبات العميل على شبه الديمو: الرئيسية / مشوار / مطاعم / طلب خاص / طلباتي
  const [custTab, setCustTab] = useState<'home' | 'rides' | 'food' | 'errand' | 'orders'>('home')
  // (v79) حالات محلية لشاشات العميل الجديدة — بحث الرئيسية، فلتر
  // طلباتي، وخطوة معالج الطلب الخاص. محلية بس، مبتغيّرش أي فلو.
  const [v79HomeQuery, setV79HomeQuery] = useState('')
  const [v79OrdersFilter, setV79OrdersFilter] = useState<'all' | 'active' | 'cancelled'>('all')
  const [v79ErrandStep, setV79ErrandStep] = useState(1)
  // (v34) كل تبويب بيحتفظ بحقوله لوحده — المشوار والطلب الخاص كانوا
  // بيتشاركوا نفس حقول الركوب/الوجهة، فالنص كان بيتسرب من تبويب
  // للتاني. عند التبديل بنحفظ حقول التبويب اللي خرجنا منه وبنرجّع
  // حقول التبويب اللي دخلنا عليه (أو بنفضّيها لو أول مرة).
  const tabFieldsRef = useRef<Record<string, { pickup: LatLng | null; destination: LatLng | null; pickupLabel: string; destLabel: string }>>({})
  const prevCustTabRef = useRef(custTab)
  useEffect(() => {
    const prev = prevCustTabRef.current
    if (prev === custTab) return
    tabFieldsRef.current[prev] = { pickup, destination, pickupLabel, destLabel }
    const saved = tabFieldsRef.current[custTab]
    if (saved) {
      setPickup(saved.pickup)
      setDestination(saved.destination)
      setPickupLabel(saved.pickupLabel)
      setDestLabel(saved.destLabel)
    } else {
      // (v39) أول زيارة للتبويب: الوجهة بتتملا من العنوان المحفوظ بس
      // لو مفيش وجهة متحددة أصلاً — قبل كده كان العنوان المحفوظ بيكتب
      // فوق وجهة العميل حدّدها بنفسه في تبويب تاني (مثلاً من تبويب
      // المشوار)، فتبويب المطاعم كان بيستخدم العنوان المحفوظ البعيد
      // (41 كم) وبيخفي كل المطاعم القريبة من الوجهة.
      if (!destination) {
        // (v38) أول زيارة للتبويب: الوجهة بتتملا من العنوان المحفوظ
        // (نفس منطق applySavedAddress) — قبل كده كانت بتتفضّى،
        // فتبويب المشوار كان بيقول «لسه متحددش» رغم وجود عنوان محفوظ.
        const sa = state.passenger?.savedAddress
        if (sa && sa.lat != null && sa.lng != null) {
          setDestination({ lat: sa.lat, lng: sa.lng, label: savedAddressLabel(sa) })
          setDestLabel(savedAddressLabel(sa))
          setAddrStreet(sa.street)
          setAddrBuilding(sa.building ?? '')
          setAddrApartment(sa.apartment ?? '')
          setAddrFloor(sa.floor ?? '')
          setAddrLandmark(sa.landmark ?? '')
        } else {
          setDestination(null)
          setDestLabel('')
        }
      }
      setPickup(null)
      setPickupLabel('')
    }
    prevCustTabRef.current = custTab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [custTab])
  // (v34) حالة الاتصال — مصدر واحد لشارة الدعم في كل الشاشات. قبل
  // كده كل شاشة دعم كانت كاتبة «متصل» يدوياً من غير مصدر حقيقي،
  // فالحالة كانت بتتقلب بين الشاشات.
  const [browserOnline, setBrowserOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  useEffect(() => {
    const on = () => setBrowserOnline(true)
    const off = () => setBrowserOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  const supportStatusPill = <span className="kh-pill">{browserOnline ? 'متصل' : 'غير متصل'}</span>
  // (v6) تبويبات لوحة الإدارة الفرعية على شبه الديمو
  const [adminTab, setAdminTab] = useState<'stats' | 'users' | 'captains' | 'wallet' | 'add-store' | 'pricing' | 'stores' | 'more' | 'support' | 'monitor'>('stats')
  /** (v87) تبويبات المتابعة المقسّمة حسب تصميم جيمناي: الرئيسية/المناديب/التنبيهات/الأوردرات. */
  const [monitorTab, setMonitorTab] = useState<'home' | 'couriers' | 'alerts' | 'orders'>('home')
  const [monitorCourierSearch, setMonitorCourierSearch] = useState('')
  const [monitorCourierFilter, setMonitorCourierFilter] = useState<'all' | 'online' | 'busy' | 'idle'>('all')
  const [monitorAlertFilter, setMonitorAlertFilter] = useState<'all' | 'shift' | 'gps' | 'late'>('all')
  /** (v88) كارت بيانات المندوب — بيتفتح بالدوس على صورته في قايمة
   *  المتابعة أو تبويب المستخدمين في الأدمن، أو على علامته على
   *  خريطة المتابعة. null = مقفول. */
  const [driverCardCode, setDriverCardCode] = useState<string | null>(null)
  /** (v87) بحث مستحقات المحفظة باسم المندوب. */
  const [adminWalletSearch, setAdminWalletSearch] = useState('')
  // (v79 wave 2 — إدارة) حالة محلية: مرحلة إضافة المطعم + بحث/فلتر المحلات.
  const [v79AddStage, setV79AddStage] = useState(1)
  const [v79StoresQuery, setV79StoresQuery] = useState('')
  const [v79StoresFilter, setV79StoresFilter] = useState<'all' | 'approved' | 'pending'>('all')
  // (v42) بوابة أدوات المطوّر بتتقيم مرة واحدة عند تحميل الصفحة —
  // قبل كده كانت بتتقرا من الـ URL/localStorage مع كل رسمة، فأي
  // تبويب تاني على نفس الدومين يغيّرها كان ممكن يقلّب الزرار في
  // نص الجلسة. + فحص تاني جوه الـ handler نفسه (دفاع في العمق).
  const [devTools] = useState(() => devToolsEnabled())
  // (v23) فترة لوحة إحصائيات الأدمن: اليوم / آخر 7 أيام / آخر 30 يوم / الكل
  const [statsPeriod, setStatsPeriod] = useState<'today' | '7d' | '30d' | 'all'>('today')
  // (v37) صفحة حسابات المطاعم الشهرية: الشهر المختار + المطعم اللي كشفه مفتوح.
  const [accountsMonth, setAccountsMonth] = useState(() => monthKeyOf(Date.now()))
  const [accountsRestaurantId, setAccountsRestaurantId] = useState<string | null>(null)
  // (v6) مودال منيو المطعم + درج السلة (بدل العرض المضمّن جوّه الصفحة)
  const [menuModalOpen, setMenuModalOpen] = useState(false)
  // (v19) قايمة اختيار وضع الشغل اتشالت في v69 — الدور نفسه يحدد الشغل.
  /** (v55) شيت قايمة الكابتن ☰ على الخريطة + شرح المناطق الحمراء. */
  const [captainMenuOpen, setCaptainMenuOpen] = useState(false)
  const [hotZoneInfoOpen, setHotZoneInfoOpen] = useState(false)
  // (v68) حالة تحويل الكابتن اتشالت — التحويل بقى للأدمن/الدعم/المشرف بس.
  // (v34) حارس أزرار الإلغاء في كونسول الدعم — دبل-تاب أثناء شيت
  // التأكيد مينفذش الإلغاء مرتين.
  const [supportActionBusy, setSupportActionBusy] = useState(false)
  // (v45) زرار «رجّعت الطلب» — مشغول أثناء تأكيد الإرجاع.
  const [returnConfirmBusy, setReturnConfirmBusy] = useState<string | null>(null)
  // (v52) حارس دبل-تاب لزرار «تأكيد الاستلام» — شوف confirmPickupOrder تحت.
  const [pickupBusyId, setPickupBusyId] = useState<string | null>(null)
  // (v59) حارس دبل-تاب لزرار «تم التوصيل» — زي pickupBusyId للاستلام.
  const [deliveredBusyId, setDeliveredBusyId] = useState<string | null>(null)
  // (v34) حارس أزرار إدارة السواقين — الكود اللي بيتعدّل دلوقتي؛
  // الزرار بيتقفل لحد ما الحفظ يخلص.
  const [adminDriverBusy, setAdminDriverBusy] = useState<string | null>(null)
  // (v34) قايمة طلبات المطاعم عند الأدمن — الطلب المفتوح + حارس أزرار
  // الإلغاء/تقديم الحالة. قبل كده القايمة مكنش فيها أي زرار ولا تفاصيل.
  const [expandedAdminOrderId, setExpandedAdminOrderId] = useState<string | null>(null)
  const [adminOrderBusy, setAdminOrderBusy] = useState<string | null>(null)
  // (v21) نافذة الإسناد التلقائي — بتظهر 3 ثواني وتختفي لوحدها
  const [assignedPopup, setAssignedPopup] = useState<{ orderId: string; restaurantName: string; fee: number } | null>(null)
  // (v46) تنبيه الوصول الجديد على الرئيسية — قوايم الطلبات الواردة
  // اتنقلت للملف الشخصي، فالطلب الجديد لازم يوصله على الرئيسية:
  // كل id جديد (مش متشاف قبل كده في الجلسة) بيدخل الطابور مرة واحدة
  // بس، والكارت بيعرض الأحدث مع عدّ الباقي، وبيفضل لحد ما يتصرف فيه
  // أو يتجاهله — مش بيختفي لوحده أبداً.
  type ArrivalItem = { kind: 'ride' | 'restaurant'; id: string }
  const seenArrivalIdsRef = useRef<Set<string>>(new Set())
  const [arrivalQueue, setArrivalQueue] = useState<ArrivalItem[]>([])
  const dismissArrival = (id: string) => setArrivalQueue((q) => q.filter((x) => x.id !== id))
  // (v32) الملاحة جوه التطبيق للكابتن — خط السير + لافتة المناورة الجاية.
  // navOffFor = مفتاح الهدف اللي الكابتن داس «مغادرة» عليه (الملاحة بتفضل
  // مطفية للهدف ده بس، وبترجع لوحدها لما الهدف يتغير — مطعم ← عميل).
  const [navRoute, setNavRoute] = useState<NavRoute | null>(null)
  const [navLoading, setNavLoading] = useState(false)
  // (v89) فشل جلب خط السير من غير طريق قديم معروض — رسالة واضحة
  // ومستمرة للمندوب في لوحة العمل (مش صمت زي قبل كده). بتتطفي لما
  // طريق حقيقي ييجي، أو لما الهدف يختفي، أو لما يبدأ جلب جديد.
  const [navRouteFailed, setNavRouteFailed] = useState(false)
  // (v89) مراية للطريق المعروض — عشان فرع الفشل في الـ effect يعرف
  // لحظة الفشل نفسه إذا كان فيه طريق قديم (يفضل صامت، قرار v46)
  // ولا مفيش (تظهر رسالة الفشل).
  const navRouteRef = useRef<NavRoute | null>(null)
  useEffect(() => { navRouteRef.current = navRoute }, [navRoute])
  const [navOffFor, setNavOffFor] = useState<string | null>(null)
  // (v47) وضع الخريطة الكاملة للكابتن — من زرار 🎯 والملاحة شغالة:
  // الخريطة بتملا الشاشة، واللافتة فوق وكارت عنوان مدمج تحت، وكل حاجة
  // تانية بتختفي (الشيت الكبير، الشريط السفلي، شارة الحالة، أزرار
  // الخريطة). «مغادرة» في اللافتة بتخرج من الوضع ده بس، من غير ما
  // تطفي الملاحة.
  const [fullMapMode, setFullMapMode] = useState(false)
  // (v59) ارتفاع لافتة التوجيهات الحي في وضع الخريطة الكاملة — النص
  // العربي بيلف سطرين وتلاتة على الموبايل فاللافتة بتكبر وبتغطي زراري
  // ☰ و↻ اللي كانوا على ارتفاع ثابت (92/152). بنقيس الارتفاع
  // (ResizeObserver) والزرارين بينزلوا تحته على طول مهما كبر.
  const navBannerRef = useRef<HTMLDivElement | null>(null)
  const [navBannerH, setNavBannerH] = useState(0)
  // (v73) نافذة اختيار الملاحة «اتجه للموقع» — خريطة التطبيق (ملاحة
  // OSRM جوّه التطبيق) أو خريطة خارجية (اتجاهات جوجل). الهدف = المطعم
  // قبل الاستلام والعميل بعد الاستلام (طلبات المطاعم)، أو نقطة الركوب
  // ثم الوجهة (المشاوير). target null = مفيش إحداثيات (الخيار الخارجي
  // بيتقفل بملحوظة). onInApp = اللي بيحصل لما يختار خريطة التطبيق.
  const [navChooser, setNavChooser] = useState<null | {
    title: string
    target: { lat: number; lng: number; label: string } | null
    onInApp: () => void
    inAppNote?: string | null
  }>(null)
  // (v33-د) إعادة التوجيه: navRerouting = بنجلب طريق جديد بعد خروج عن الطريق؛
  // navHeading = اتجاه سير الكابتن (آخر نقطتين GPS) للمناورة حسب الاتجاه.
  const [navRerouting, setNavRerouting] = useState(false)
  const [navHeading, setNavHeading] = useState<number | null>(null)
  const navPrevPosRef = useRef<{ lat: number; lng: number } | null>(null)
  const [navNonce, setNavNonce] = useState(0)
  const navFetchedKeyRef = useRef<string | null>(null)
  const navLastFetchPosRef = useRef<{ lat: number; lng: number } | null>(null)
  const navLastFailAtRef = useRef(0)
  const navReqIdRef = useRef(0)
  // (v46) تنعيم الأرقام المعروضة — الوقت والمسافة في اللافتة والشيت
  // بيتعرضوا من navShown (المُلسّاء)، مش من navNext الخام مباشرة.
  const [navShown, setNavShown] = useState<NavDisplay | null>(null)
  const navDisplayRef = useRef<NavDisplayState>({ shown: null, pending: null })
  const navDisplayRouteRef = useRef<NavRoute | null>(null)
  // (v46) كبح إعادة الجلب: آخر جلب ناجح (حد أدنى 10 ثواني بين الجلبات)،
  // وعدّاد الخروج عن الطريق المتتالي (تثبّت قبل إعادة التوجيه).
  const navLastFetchAtRef = useRef(0)
  const navOffStreakRef = useRef(0)
  const navOffSinceRef = useRef(0)
  const navReroutePrevPosRef = useRef<{ lat: number; lng: number } | null>(null)
  // (v46) متابعة خريطة الكابتن لموقعه + إعادة التمركز: mapFollow = الخريطة
  // مركّزة عليه؛ mapFollowKey بيتغيّر مع كل تفعيل جديد (إعادة تمركز /
  // بقى متاح)؛ captainMapRef = مقبض MapView للتحكم المباشر.
  const [mapFollow, setMapFollow] = useState(false)
  const [mapFollowKey, setMapFollowKey] = useState(0)
  const captainMapRef = useRef<{ setView: (latlng: [number, number], zoom: number) => void; getZoom: () => number; invalidateSize: () => void } | null>(null)
  // (v22) الأصناف المفتوحة في شيت طلب المطعم — طلب واحد في المرة
  const [expandedItemsOrderId, setExpandedItemsOrderId] = useState<string | null>(null)
  // (v91) تفاصيل الأوردر المسند مفتوحة من كارت لوحة العمل (شاشة 2/3 من
  // رسومات جيمناي) + شاشة تنبيهات الكابتن (شاشة 11) + تفاصيل مشوار
  // مكتمل في «رحلاتي».
  const [orderDetailOpen, setOrderDetailOpen] = useState(false)
  const [driverAlertsOpen, setDriverAlertsOpen] = useState(false)
  const [tripDetailId, setTripDetailId] = useState<string | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  // وصف طلب الدليفري — "هاتلي إيه" (من أي محل/صيدلية/شخص)
  const [deliveryNote, setDeliveryNote] = useState('')
  // المطاعم: المطعم المفتوح + السلة (صنف → كمية) + ملاحظات الطلب
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null)
  const [restaurantCategoryFilter, setRestaurantCategoryFilter] = useState<'all' | RestaurantCategory>('all')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [orderNote, setOrderNote] = useState('')
  // (v75) تصميم Gemini — بحث المطاعم + تبويب القايمة + شيت تفاصيل الصنف
  const [restaurantSearch, setRestaurantSearch] = useState('')
  const [menuTab, setMenuTab] = useState('الأكثر مبيعاً')
  const [itemDetail, setItemDetail] = useState<MenuItem | null>(null)
  const [detailQty, setDetailQty] = useState(1)
  const [detailSizeId, setDetailSizeId] = useState<string | null>(null)
  const [detailAddonIds, setDetailAddonIds] = useState<string[]>([])
  // (v26) تفاصيل عنوان التوصيل/الوجهة — الشارع + العمارة + الشقة +
  // الدور + علامة مميزة. بتتعبى من شيت العنوان، وبتتحفظ مع العنوان
  // المحفوظ في ملف العميل، وبتتبعت مع أي طلب (مشوار/دليفري/مطعم).
  const [addrStreet, setAddrStreet] = useState('')
  const [addrBuilding, setAddrBuilding] = useState('')
  const [addrApartment, setAddrApartment] = useState('')
  const [addrFloor, setAddrFloor] = useState('')
  const [addrLandmark, setAddrLandmark] = useState('')
  // (v26) مسودة شيت العنوان — null = الشيت مقفول. بتتعبى عند الفتح
  // (من العنوان الحالي أو من النقطة الجديدة)، وبتتثبت عند الحفظ.
  const [addrDraft, setAddrDraft] = useState<{ street: string; building: string; apartment: string; floor: string; landmark: string } | null>(null)
  // (v49) دبوس شيت العنوان — إحداثيات العنوان اللي بيتعدّل (من الخريطة
  // جوه الشيت)، وبيتحفظ مع العنوان. قبل كده الشيت مكانش فيه خريطة أصلاً.
  // (من غير label — الدبوس نقطة خام، والتسمية بتتحط عند العرض بس.)
  const [addrSheetPin, setAddrSheetPin] = useState<{ lat: number; lng: number } | null>(null)
  // (v85) شيت تحديد المكان من الهيدر — خريطة بس (دبوس + «موقعي الحالي»)،
  // من غير أي حقول عنوان. بيظهر لما الـGPS يفشل من الهيدر.
  const [homePinOpen, setHomePinOpen] = useState(false)
  const [homePin, setHomePin] = useState<{ lat: number; lng: number } | null>(null)
  // (v33) خطوة عنوان التوصيل في شيك-أوت المطعم — بتتفتح لما يدوس «اطلب»:
  // عنوان محفوظ متعلم عليه، أو عنوان جديد (دبوس على الخريطة + يدوي).
  const [foodAddrOpen, setFoodAddrOpen] = useState(false)
  const [foodAddrChoice, setFoodAddrChoice] = useState<'saved' | 'new'>('saved')
  const [foodAddrPin, setFoodAddrPin] = useState<{ lat: number; lng: number } | null>(null)
  const [orderBusy, setOrderBusy] = useState(false)
  // (v39) كود الخصم في شيك-أوت المطعم — الكود المكتوب + الكود المطبق
  // (مع النسبة والسقف — قيمة الخصم بتتحسب لحظياً من السلة الحالية)
  // + رسالة التحقق + حالة الانتظار. الكود المطبق بيتقفل على المطعم
  // المختار (لو غيّر المطعم بيتلغي).
  const [promoInput, setPromoInput] = useState('')
  const [promoApplied, setPromoApplied] = useState<{ code: string; discountPct: number; maxDiscountEgp: number | null } | null>(null)
  const [promoMsg, setPromoMsg] = useState('')
  const [promoBusy, setPromoBusy] = useState(false)
  // (v39) أكواد الخصم عند الأدمن — القايمة الحية + مسودة نموذج الإنشاء.
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([])
  const [promoFormCode, setPromoFormCode] = useState('')
  const [promoFormPct, setPromoFormPct] = useState('20')
  const [promoFormCap, setPromoFormCap] = useState('25')
  const [promoFormExpiry, setPromoFormExpiry] = useState('')
  const [promoFormMaxUses, setPromoFormMaxUses] = useState('')
  const [promoFormFirstOrder, setPromoFormFirstOrder] = useState(true)
  const [promoFormBusy, setPromoFormBusy] = useState(false)
  // (v34) تفاصيل طلب العميل في «طلباتي» — الكارت المتوسع + حارس إلغاء
  // العميل لطلبه (دبل-تاب ميلغيش مرتين).
  const [expandedCustomerOrderId, setExpandedCustomerOrderId] = useState<string | null>(null)
  // إدارة المطاعم (الأدمن يضيف مطعم، وصاحب المطعم يضيف أصناف)
  const [newRestaurantName, setNewRestaurantName] = useState('')
  const [newRestaurantPhone, setNewRestaurantPhone] = useState('')
  const [newRestaurantAddress, setNewRestaurantAddress] = useState('')
  const [newRestaurantCategory, setNewRestaurantCategory] = useState<RestaurantCategory>('other')
  // (v2) أصناف أولية اختيارية عند إضافة المطعم — عشان يظهر بمنيو جاهز من أول يوم
  const [newItem1Name, setNewItem1Name] = useState('')
  const [newItem1Price, setNewItem1Price] = useState('')
  const [newItem2Name, setNewItem2Name] = useState('')
  const [newItem2Price, setNewItem2Price] = useState('')
  const [newMenuName, setNewMenuName] = useState('')
  const [newMenuPrice, setNewMenuPrice] = useState('')
  // (v12) موقع المطعم — مسودة الإحداثيات بمفتاح id المطعم ('new' لنموذج
  // الإضافة)، وحالة «بحدّد على الخريطة» لكل مطعم، وصور المطعم/الصنف الجديدة
  const [locDraft, setLocDraft] = useState<Record<string, { lat: number; lng: number }>>({})
  const [locPicking, setLocPicking] = useState<Record<string, boolean>>({})
  const [locEditOpen, setLocEditOpen] = useState<Record<string, boolean>>({})
  // (v87-fix) كروت المطاعم: أي كارت موسّع لمنطقة التعديل.
  const [storeCardOpen, setStoreCardOpen] = useState<Record<string, boolean>>({})
  const [newRestaurantPhotoFile, setNewRestaurantPhotoFile] = useState<File | null>(null)
  const [newMenuPhotoFile, setNewMenuPhotoFile] = useState<File | null>(null)
  const [search, setSearch] = useState('')
  // (v42) بحث طلبات المطاعم في لوحة الإدارة — قبل كده القايمة مكنش
  // فيها بحث أصلاً (بحث «المزيد» للمشاوير بس)، والأدمن كان بيقلّب.
  const [adminOrdersSearch, setAdminOrdersSearch] = useState('')
  // قسم المستخدمين عند الأدمن: تبويب سواقين/عملاء + فلتر جدد/قدام/الكل + بحث
  const [adminUserTab, setAdminUserTab] = useState<'drivers' | 'passengers'>('drivers')
  const [adminUserFilter, setAdminUserFilter] = useState<'all' | 'new' | 'old'>('all')
  const [adminUserSearch, setAdminUserSearch] = useState('')
  const [notice, setNotice] = useState('')
  // (v52) مؤقّت التنبيه الحالي — لازم يتلغي قبل أي تنبيه جديد، وإلا
  // مؤقّت قديم بيمسح التنبيه الجديد (شوف showNotice تحت).
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // بوابة الإطلاق (v44): الخدمة لسه ما اشتغلتش — بنجمع 100 كابتن الأول
  const [launch, setLaunch] = useState<LaunchSettings>({ launched: false, driversTarget: 100 })
  const [launchGate, setLaunchGate] = useState(false)
  const [launchBusy, setLaunchBusy] = useState(false)
  // تنبيه التحديث: لو فيه إصدار أحدث على الريبو بيظهر مودال بزر تحديث
  const [availableUpdate, setAvailableUpdate] = useState<{ version: number; apkUrl: string; sha256?: string } | null>(null)
  // تحميل التحديث جوّه التطبيق (من غير لينكات): شغال / نسبة التحميل / رسالة فشل
  const [updateBusy, setUpdateBusy] = useState(false)
  const [updateProgress, setUpdateProgress] = useState(0)
  const [updateError, setUpdateError] = useState('')
  const [requestBusy, setRequestBusy] = useState(false)
  // تسجيل العميل + OTP
  const [regPhone, setRegPhone] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpInput, setOtpInput] = useState('')
  const [otpBusy, setOtpBusy] = useState(false)
  // (v4) صناديق الكود: 6 خانات منفصلة بدل حقل واحد — كل خانة رقم واحد
  const otpBoxRefs = useRef<Array<HTMLInputElement | null>>([])
  function setOtpDigit(idx: number, raw: string) {
    const d = raw.replace(/[^0-9]/g, '').slice(-1)
    if (!d) {
      if (otpInput.length > idx) setOtpInput(otpInput.slice(0, idx) + otpInput.slice(idx + 1))
      return
    }
    setOtpInput((otpInput.slice(0, idx) + d + otpInput.slice(idx + 1)).slice(0, 6))
    if (idx < 5) otpBoxRefs.current[idx + 1]?.focus()
  }
  // السواق
  const [payAmount, setPayAmount] = useState('')
  const [payShot, setPayShot] = useState<File | null>(null)
  const [payBusy, setPayBusy] = useState(false)
  // المحفظة (v49): فترة العرض
  const [walletPeriod, setWalletPeriod] = useState<'day' | 'week' | 'month'>('day')
  // تكبير الصور (بطاقة/تحويل) بملء الشاشة (v49): الأدمن مكنش يقدر يفتح
  // صورة البطاقة أصلاً — كانت صورة مصغّرة من غير أي إجراء عند الضغط عليها
  const [lightbox, setLightbox] = useState<string | null>(null)
  // شات الدعم (v50): محادثتي أنا (راكب/كابتن) + مسودة رسالتي
  const [mySupportChat, setMySupportChat] = useState<SupportChat | null>(null)
  // (v64) كل خيوط الدعم بتاعتي (الشات العام + خيوط الطلبات) — عشان
  // شارة «فيه رد جديد» تتحسب على كل خيوطي مش على الخيط المفتوح بس.
  const [mySupportChats, setMySupportChats] = useState<SupportChat[]>([])
  const [supportDraft, setSupportDraft] = useState('')
  const [supportBusy, setSupportBusy] = useState(false)
  // (v28) شات الطلب بين الكابتن والعميل — خريطة threadId ← المحادثة،
  // والشات المفتوح حالياً + مسودة رسالتي فيه
  const [orderChats, setOrderChats] = useState<Record<string, OrderChat>>({})
  const [orderChatOpen, setOrderChatOpen] = useState<OrderChatOpen | null>(null)
  const [orderChatDraft, setOrderChatDraft] = useState('')
  const [orderChatBusy, setOrderChatBusy] = useState(false)
  const orderChatListRef = useRef<HTMLDivElement | null>(null)
  // (v28) بلاغاتي أنا بس — عشان زرار «العميل مش بيرد» ميتكررش
  // لنفس الطلب (الكابتن مبيشوفش بلاغات غيره أصلاً)
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([])
  // (v39) البلاغ المفتوح من «تذاكري» — الدوسة على الكارت بتفتح التفاصيل
  // (قبل كده الكروت مكنتش بتعمل حاجة خالص).
  const [myTicketSelId, setMyTicketSelId] = useState<string | null>(null)
  // (v25) قايمة الدعم المنظّمة — الطلبات الحالية/السابقة/مشكلة شخصية + الشات
  const [supportMenu, setSupportMenu] = useState<SupportMenuState>({ view: 'menu' })
  // (v36) نموذج البلاغ الشخصي — التصنيف اللي اتداس + تفاصيل اختيارية:
  // قبل كده الدوسة كانت بتبعت البلاغ فوراً من غير أي تأكيد ظاهر، فكان
  // بيبان إن الزرار «ميت» (البلاغ اتعمل فعلاً بس المستخدم مشافش حاجة).
  const [personalTicketProblem, setPersonalTicketProblem] = useState<string | null>(null)
  const [personalTicketText, setPersonalTicketText] = useState('')
  const [personalTicketBusy, setPersonalTicketBusy] = useState(false)
  // (v29) دخول الدعم بطلب محدد مسبقاً (من قايمة ⋮) — علامة بتخلي
  // إفكت تصفير القايمة يفوت مرة واحدة، فالطلب المختار يفضل مفتوح.
  const supportMenuPresetRef = useRef(false)
  // (v25) كونسول موظف الدعم — تبويبات التذاكر/المحادثات/الطلبات + العناصر المفتوحة
  const [supportTab, setSupportTab] = useState<'tickets' | 'chats' | 'orders'>('tickets')
  // (v36) فلاتر التذاكر في الكونسول — حسب النوع (طلب/شخصي) + بحث برقم الطلب.
  const [supportTicketFilter, setSupportTicketFilter] = useState<'all' | 'order' | 'personal'>('all')
  // (v87) فلتر حالة التذاكر حسب رسم جيمناي (شاشة 17): جديدة/محتاجة
  // أدمن/تذاكري/مغلقة. «تذاكري» = اللي حليتها بنفسي (resolvedBy) لأن
  // التذكرة مفيهاش حقل تعيين لموظف معين؛ و«محتاجة أدمن» = المفتوحة
  // اللي خيط الشات بتاعها متعلّم needsAdmin.
  const [supportStatusFilter, setSupportStatusFilter] = useState<'new' | 'needsAdmin' | 'mine' | 'closed'>('new')
  const [supportTicketQuery, setSupportTicketQuery] = useState('')
  // (v35) موظف الدعم بيتصفح كعميل — علامة جلسة بس (مش متخزنة): الكونسول
  // بيتشال مؤقتاً وبيظهر عرض العميل العادي، مع شريط «ارجع للكونسول».
  const [supportAsCustomer, setSupportAsCustomer] = useState(false)
  // (v35) مفاتيح إعادة القراءة عند تبديل التبويب — الاشتراك الحي بيتأخر
  // أحياناً على اتصال بطيء، فدخول مطعمي/الإدارة/لوحة الكابتن بيعيد
  // الاشتراك/التحميل (لقطة جديدة من السيرفر) بدل العرض القديم.
  const [ordersRefreshKey, setOrdersRefreshKey] = useState(0)
  const [driverRefreshKey, setDriverRefreshKey] = useState(0)
  // (v49) هل اتقرأ ملف السواق من السيرفر؟ شارة الحالة وسطر اللوحة
  // ميتعرضوش «متوقف» قبل ما نعرف الحالة الحقيقية — قبل كده الشارة
  // كانت بتقول «متوقف» على الدخول وبعدين تقلب «متاح» لما البيانات توصل.
  const [driverProfileLoaded, setDriverProfileLoaded] = useState(false)
  // (v51) هل وصل رد السيرفر عن العنوان المحفوظ للعميل؟ قبل أول مزامنة
  // مينفعش نقول «مفيش مطاعم قريبة» من عنوان قديم أو فاضي — بنعرض
  // «جارٍ تحميل…» لحد ما السيرفر يرد.
  const [passengerSynced, setPassengerSynced] = useState(false)
  const [supportTicketId, setSupportTicketId] = useState<string | null>(null)
  const [supportChatId, setSupportChatId] = useState<string | null>(null)
  // (v64) الطلب اللي خيط شات الدعم المفتوح عنه عند العميل/الكابتن —
  // null = الشات العام (مشكلة شخصية). الخيط بيتحدد من الطلب اللي
  // اتفتح منه الدعم، مش من رقم التليفون بس.
  const [supportChatOrder, setSupportChatOrder] = useState<SupportOrderItem | null>(null)
  const [supportReplyDraft, setSupportReplyDraft] = useState('')
  const [supportReplyBusy, setSupportReplyBusy] = useState(false)
  const [supportOrderSel, setSupportOrderSel] = useState<SupportOrderItem | null>(null)
  // (v58) الخريطة المفتوحة في تفاصيل طلب بالكونسول — id الطلب اللي
  // خريطته مفتوحة، أو null. الزرار نفسه مكانش موجود أصلاً في الكود
  // (ملحوظة تدقيق v57) فاتضاف من الأول وظاهر على كل العروض.
  const [supportOrderMapFor, setSupportOrderMapFor] = useState<string | null>(null)
  // (v58) الخريطة المفتوحة بتتقفل لما الطلب المختار يتغيّر/يتقفل.
  useEffect(() => { setSupportOrderMapFor(null) }, [supportOrderSel])
  const [supportOrderSearch, setSupportOrderSearch] = useState('')
  const [supportTransferPick, setSupportTransferPick] = useState<string | null>(null)
  // (v25) إضافة موظف دعم جديد من لوحة الإدارة — مسودة الرقم في الخانة
  const [newSupportPhone, setNewSupportPhone] = useState('')
  // شات الدعم عند الأدمن: معرّف الخيط المفتوح + مسودة الرد
  const [adminSupportThreadId, setAdminSupportThreadId] = useState<string | null>(null)
  const [adminSupportDraft, setAdminSupportDraft] = useState('')
  const [adminSupportBusy, setAdminSupportBusy] = useState(false)
  const supportListRef = useRef<HTMLDivElement | null>(null)
  const adminSupportListRef = useRef<HTMLDivElement | null>(null)
  const [idCardFile, setIdCardFile] = useState<File | null>(null)
  // التقييم
  const [rateDriver, setRateDriver] = useState(0)
  const [ratePassenger, setRatePassenger] = useState(0)
  // المفاوضة على السعر: سعر العرض اللي بيكتبه السواق لكل طلب (حسب رقم الطلب)
  const [offerPrices, setOfferPrices] = useState<Record<string, string>>({})
  // سعرك المقترح الجديد وأنت مستني عروض (العميل يقدر يرفعه أثناء البحث)
  const [counterFareText, setCounterFareText] = useState('')
  // إلغاء السواق: الطلب اللي بيتلغي + السبب المختار + نص "سبب آخر"
  const [cancelTarget, setCancelTarget] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelReasonOther, setCancelReasonOther] = useState('')
  // مكالمات صوتية VoIP (v52): حالة واجهة المكالمة + مكالمة واردة مستنية الرد
  const [callUi, setCallUi] = useState<{
    rideId: string
    status: 'outgoing' | 'incoming' | 'active'
    peerName: string
    muted: boolean
    speakerOn: boolean
    seconds: number
  } | null>(null)
  const [incomingCall, setIncomingCall] = useState<RideCall | null>(null)
  const voiceCallRef = useRef<VoiceCall | null>(null)
  const callRideRef = useRef<string | null>(null)
  const callUiRef = useRef(callUi)
  callUiRef.current = callUi
  // عشان الرنين يشتغل مرة واحدة بس لكل مكالمة واردة (مش مع كل تحديث للمستند)
  const incomingCallRef = useRef<RideCall | null>(null)
  // (v7) ختم آخر مرة ظهر فيها كل تنبيه خطأ من Firestore — نفس الرسالة
  // مرة واحدة بس كل 60 ثانية عشان إعادة المحاولة التلقائية متملاش الشاشة
  const firestoreErrLastShownRef = useRef<Record<string, number>>({})
  const stateRef = useRef(state)
  stateRef.current = state

  // (v59) حفظ مثبّط للحالة — بعد إعادة التحميل كل الاشتراكات بتضرب
  // دفعة واحدة، وكل تغيير كان بيعمل JSON.stringify كامل للحالة
  // (ممكن ميجات مع الطلبات والشاتات) فالخيط الرئيسي بيتشبع والواجهة
  // بتحس إنها مجمّدة. دلوقتي الحفظ مرة واحدة بعد 1.5 ثانية هدوء
  // (دايماً بآخر نسخة)، وبيتفلّش عند إزالة المكوّن.
  const saveStateTimerRef = useRef<number | null>(null)
  useEffect(() => {
    if (saveStateTimerRef.current) return
    saveStateTimerRef.current = window.setTimeout(() => {
      saveStateTimerRef.current = null
      saveState(stateRef.current)
    }, 1500)
  }, [state])
  useEffect(() => () => {
    if (saveStateTimerRef.current) {
      window.clearTimeout(saveStateTimerRef.current)
      saveStateTimerRef.current = null
      saveState(stateRef.current)
    }
  }, [])

  const fare = Math.max(
    FARE_MIN,
    Math.min(FARE_MAX, parseInt(fareText || '0', 10) || FARE_MIN),
  )

  // (v8) أجرة الدليفري بالمسافة: قاعدة + جنيه لكل كيلومتر — المسافة من
  // إحداثيات المحل وعنوان التوصيل (هافرساين)، والكيلومتر الجزئي يتحسب
  // كيلو كامل (3.2 كم = 4 كم). مثال: تلفزيون على مسافة 4 كم = 15 + 5×4 = 35 جنيه.
  // القاعدة وسعر الكيلو من إعدادات الأدمن (افتراضي 15 و5) — مشاوير
  // التوكتوك والموتوسيكل تفضل تفاوضية (v13: أجرة توصيل المطاعم بقت
  // بالمسافة زي الدليفري — شوف restaurantFee تحت عند selectedRestaurant).
  const deliveryBaseFee = state.admin.deliveryBaseFee ?? 15
  const deliveryPerKm = state.admin.deliveryPerKm ?? 5
  // (v68) شرائح أجرة توصيل المطاعم الثابتة — من إعدادات الأدمن (افتراضي
  // 20 حتى 5 كم، 25 حتى 7 كم، 30 حتى 10 كم، وفوق 10 كم كل كيلو بـ 3
  // جنيه لحد 15 كم، وأكتر من 15 كم مفيش توصيل).
  // الدليفري (طلب خاص) لسه على القاعدة + الكيلو زي ما هو.
  const restaurantTiers = {
    tier1Km: state.admin.restaurantTier1Km ?? 5,
    tier1Fee: state.admin.restaurantTier1Fee ?? 20,
    tier2Km: state.admin.restaurantTier2Km ?? 7,
    tier2Fee: state.admin.restaurantTier2Fee ?? 25,
    maxKm: state.admin.restaurantTierMaxKm ?? 10,
    tier3Fee: state.admin.restaurantTier3Fee ?? 30,
    extraPerKm: state.admin.restaurantExtraPerKm ?? 3,
    hardMaxKm: state.admin.restaurantHardMaxKm ?? 15,
  }
  const deliveryKm = pickup && destination ? Math.ceil(distanceKm(pickup, destination)) : 0
  const deliveryFare = Math.max(FARE_MIN, Math.min(FARE_MAX, deliveryBaseFee + deliveryPerKm * deliveryKm))

  // (v16) السعر المقترح للمشوار — زي إن درايف: قاعدة + سعر الكيلو × المسافة
  // (بالكيلو الحقيقي، مش المقرب — 3.2 كم تتحسب 3.2). الأدمن يغيّر القاعدة
  // وسعر الكيلو من لوحة الإدارة (افتراضي 10 و5). المشاوير تفضل تفاوضية:
  // المقترح مجرد بداية، والعميل يزود أو ينقص زي ما هو عايز.
  const restaurantRadiusKm = state.admin.restaurantRadiusKm ?? 15
  const suggestedBaseFare = state.admin.suggestedBaseFare ?? 10
  const suggestedPerKm = state.admin.suggestedPerKm ?? 5
  const rideKm = pickup && destination && (serviceKind === 'ride_tuktuk' || serviceKind === 'ride_motorcycle')
    ? distanceKm(pickup, destination) : 0
  const suggestedFare = Math.max(FARE_MIN, Math.min(FARE_MAX, Math.round(suggestedBaseFare + suggestedPerKm * rideKm)))

  // (v2) السعر الافتراضي من إعدادات الأدمن (فتحة العداد حسب نوع الخدمة) —
  // بيتحدث لما الإعدادات توصل من السيرفر، بس لو العميل لسه معدلش السعر بنفسه.
  const fareTouchedRef = useRef(false)
  const baseFareFor = (kind: ServiceKind): number =>
    kind === 'ride_tuktuk' ? state.admin.tuktukBaseFare : kind === 'restaurant' ? state.admin.deliveryFee : state.admin.motorcycleBaseFare
  useEffect(() => {
    if (fareTouchedRef.current) return
    // (v16) لو نقطتين المشوار متحددين، السعر الافتراضي هو السعر المقترح — زي إن درايف
    if ((serviceKind === 'ride_tuktuk' || serviceKind === 'ride_motorcycle') && pickup && destination) {
      setFareText(String(suggestedFare))
    } else {
      setFareText(String(baseFareFor(serviceKind)))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.admin, serviceKind, pickup, destination])

  // (v48) الرحلة النشطة بتاعة العميل ده بس — قبل كده أي راكب كان بيشوف
  // رحلة أي راكب تاني ويقدر يلغيها ويغيّر سعرها، ومكانش يعرف يطلب أصلاً.
  const activeRide = [...state.rides]
    .reverse()
    .find((r) => passengerPhone !== null && r.passengerPhone === passengerPhone && ['searching', 'matched', 'driver_arrived', 'on_trip'].includes(r.status))
  // رحلة الكابتن الحالية ورحلاته السابقة (مكتملة أو ملغاة)
  // (v34) هوية سواق حقيقية بس — كود السواق الافتراضي D-1001 كان بيطابق
  // رحلات تجريبية قديمة، فأي حساب جديد كان بيشوف «آخر رحلة #10004»
  // في التذييل وهو معندوش أي رحلات.
  // (v40) كل بوابات السواق بتقرا الهوية الفعّالة (effectiveDriver) مش
  // الملف المحلي — الكود المحلي ممكن يبقى قديم (D-1001) لحد ما
  // مزامنة السيرفر تخلص، فكانت رحلات السواق نفسه بتختفي من قوايمه.
  const isRealDriver = appRole === 'driver' && !!effectiveDriver.phone && driverCodeIsCurrent(effectiveDriver)
  const myCurrentRide = isRealDriver ? state.rides.find((r) => r.driverCode === effectiveDriver.code && ['matched', 'driver_arrived', 'on_trip'].includes(r.status)) : undefined
  // السواق وصل للعميل؟ لوكيشن الوجهة يظهر له بس بعد الوصول (driver_arrived أو on_trip)
  const driverArrived = !!myCurrentRide && ['driver_arrived', 'on_trip'].includes(myCurrentRide.status)
  const myPastRides = isRealDriver ? dedupeRides(state.rides
    .filter((r) => r.driverCode === effectiveDriver.code && (r.status === 'completed' || r.status === 'cancelled')))
    .sort((a, b) => b.createdAt - a.createdAt) : []
  // (v60) طلبات مطعم مُسلَّمة للكابتن — أجرة توصيلها بتتحسب في مكسبه،
  // فبتظهر في «رحلاتي» وفي المحفظة كعناصر «توصيل مطعم» (الأحدث أولاً).
  const myDeliveredRestaurantOrders = isRealDriver ? state.restaurantOrders
    .filter((o) => o.driverCode === effectiveDriver.code && o.status === 'delivered')
    .sort((a, b) => walletDeliveryTime(b) - walletDeliveryTime(a)) : []
  // طلبات العميل (كل حالاتها) — الأحدث أولاً
  const passengerCodeForRides = state.passenger?.code ?? null
  const myPassengerRides = passengerCodeForRides ? dedupeRides(state.rides
    .filter((r) => r.passengerCode === passengerCodeForRides))
    .sort((a, b) => b.createdAt - a.createdAt) : []
  // (v58) آخر رحلة — من نفس مصدر «رحلاتي»/«طلباتي» حسب الدور:
  // السواق من رحلاته هو بس (myPastRides)، والراكب من مشاويره هو بس
  // (myPassengerRides). قبل كده كانت بتقرا أي رحلة فيها الرقم الموثّق
  // كراكب أو كسواق، فالكابتن اللي بيطلب كعميل بنفس الرقم كان بيشوف
  // «آخر رحلة: #10010 — ملغى» (طلب خاص لغاه كعميل ومن غير سواق
  // أصلاً) بينما «رحلاتي» بتقول 0 — نفس الرقم، دورين مختلفين.
  const lastRide = appRole === 'driver'
    ? myPastRides[0]
    : appRole === 'passenger'
      ? myPassengerRides[0]
      : (myPassengerRides[0] ?? myPastRides[0] ?? undefined)
  // (v50) شات الدعم: رقمي E.164 هو مفتاح محادثتي، واسمي من ملفي
  const mySupportPhone = toE164Phone(appRole === 'passenger' ? (state.passenger?.phone ?? '') : (state.driver.phone ?? '')) ?? ''
  const mySupportName = appRole === 'passenger' ? (state.passenger?.name ?? 'عميل') : displayDriverName(state.driver)
  // (v64) الخيط النشط عندي: خيط الطلب المفتوح، أو الشات العام لو مفيش
  // طلب مفتوح. كل الإرسال والاشتراك والقراءة بتم على الخيط ده.
  const myActiveSupportThreadId = supportChatOrder ? supportThreadIdFor(mySupportPhone, supportChatOrder.id) : mySupportPhone
  // فيه رد جديد من الدعم مستنيني أشوفه في الخيط المفتوح؟ (آخر رد أحدث من آخر رسالة بعتها)
  const myActiveThreadHasReply = !!mySupportChat?.lastReplyAt && (!mySupportChat.lastCustomerAt || mySupportChat.lastReplyAt > mySupportChat.lastCustomerAt)
  // (v64) فيه رد جديد في أي خيط من خيوطي؟ — الشارة على كارت «كلم
  // الدعم» بتتحسب على كل الخيوط، مش على المفتوح بس.
  const hasSupportReply = myActiveThreadHasReply || mySupportChats.some((c) => !!c.lastReplyAt && (!c.lastCustomerAt || c.lastReplyAt > c.lastCustomerAt))
  // المحادثة المفتوحة عند الأدمن — من القايمة المتزامنة حياً (مش اشتراك تاني)
  const adminSupportChat = state.supportChats.find((c) => c.id === adminSupportThreadId) ?? null
  /** (v39) فيه محادثة دعم فيها رسالة جديدة مستنية رد؟ — الجملة اللي
   *  بتشرح الشارة الحمرا بتظهر بس لما يكون فيه فعلاً حاجة مقروءة؛
   *  قبل كده كانت ثابتة حتى بعد ما كل الشارات اتقريت. */
  const hasUnreadSupportChats = state.supportChats.some((c) => !!c.lastCustomerAt && (!c.lastSeenBySupportAt || c.lastCustomerAt > c.lastSeenBySupportAt))

  // ---- طلب إذن الموقع فور فتح التطبيق ----
  // أول ما التطبيق يفتح نطلب إذن الموقع من النظام، ولو اتوافق عليه
  // نجيب موقع المستخدم الحالي ونحطه كنقطة ركوب تلقائياً.
  // لو رفض الإذن التطبيق يكمل عادي وزرار «موقعي الحالي» يفضل موجود.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const perm = await Geolocation.requestPermissions()
        if (cancelled) return
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') return
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true })
        if (cancelled) return
        const ll: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'موقعي الحالي',
        }
        setPickup(ll)
        // الخانة نفسها تفضل فاضية — «موقعي الحالي» تظهر كـ placeholder بس،
        // مش قيمة جوّه الحقل، عشان العميل يقدر يكتب على طول من غير ما يمسحها
        setPickupLabel('')
      } catch {
        // تجاهل: رفض الإذن أو GPS مش متاح
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // ---- رنين التنبيه للكابتن عند وصول طلب جديد ----
  const audioCtxRef = useRef<AudioContext | null>(null)
  const seenSearchingRef = useRef<Set<string>>(new Set())
  // (v62) إشعارات إلغاء الرحلات اللي اتشافت — بتتحفظ على الجهاز: من
  // غيرها الإشعار بيرجع مع كل تحميل صفحة (الـ ref بيتصفّر) رغم إغلاقه
  // بـ«تمام» (#10007 كان بيطلع مع كل فتحة).
  const SEEN_CANCELLED_KEY = 'otlobna-seen-cancelled-rides'
  const loadSeenCancelled = (): Set<string> => {
    try {
      const raw = localStorage.getItem(SEEN_CANCELLED_KEY)
      const arr = raw ? (JSON.parse(raw) as string[]) : []
      return new Set(Array.isArray(arr) ? arr : [])
    } catch {
      return new Set()
    }
  }
  const saveSeenCancelled = (s: Set<string>) => {
    try { localStorage.setItem(SEEN_CANCELLED_KEY, JSON.stringify([...s].slice(-60))) } catch { /* تجاهل */ }
  }
  const seenCancelledRef = useRef<Set<string>>(loadSeenCancelled())
  const firstCancelledRef = useRef(true)
  const firstRidesRef = useRef(true)
  // (v19) الإسناد التلقائي لطلبات المطاعم — طلبات اتحاول إسنادها وفشل
  // (اتاخدت من كابتن تاني) أو حوّلها الكابتن بنفسه: تطبيقه مبيحاولش فيها
  // تاني طول الجلسة. بتتنضف لما الطلب يخرج من الحالات القابلة للحجز —
  // ما عدا المحوّلة (بتفضل قابلة للحجز فبتفضل في المجموعة عشان مترجعلوش).
  const attemptedAutoClaimRef = useRef<Set<string>>(new Set())
  // (v29) حارس محاولات إنشاء الطلبات: محاولة جارية (مشوار/دليفري/مطعم)
  // بتمنع أي محاولة تانية لحد ما تخلص — زرار الـ busy لوحده مش كفاية
  // لأن setState مش فوري، فالدوسات السريعة كانت بتعمل سلاسل متوازية.
  const requestInFlightRef = useRef(false)
  const orderInFlightRef = useRef(false)
  // (v19) منع الإسناد المزدوج: إسناد شغال دلوقتي (المعاملة خلصت بس لسه
  // المزامنة موصلتش) — التأثير مبيحاولش طلب تاني لحد ما يخلص.
  const autoClaimBusyRef = useRef(false)
  // (v19) طلبات مطاعم مسندة ليّا — عشان نعرف لو المطعم لغى واحد منها
  // وننبّه الكابتن (الحجز بيتفك).
  const myAssignedOrderIdsRef = useRef<Set<string>>(new Set())
  // (v20) رنين صاحب المطعم عند وصول طلب جديد — طلبات شافها قبل كده +
  // كبت أول تحميل (ولسه مطاعمي محملتش — الطلبات اللي موجودة أصلاً
  // مترنّش).
  const seenRestaurantOrderIdsRef = useRef<Set<string>>(new Set())
  const firstRestaurantOrdersRef = useRef(true)
  function ring() {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      if (!audioCtxRef.current) audioCtxRef.current = new AC()
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') void ctx.resume()
      const now = ctx.currentTime + 0.05
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.type = 'sine'
        osc.frequency.value = 880
        const t = now + i * 0.5
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(0.3, t + 0.03)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
        osc.start(t)
        osc.stop(t + 0.45)
      }
    } catch { /* الصوت مش متاح */ }
    try {
      if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400])
    } catch { /* ignore */ }
  }
  // (v48) مزامنة حية للرحلات — حسب الدور: الأدمن يشوف الكل، السواق يشوف
  // الطلبات المتاحة + رحلاته، والعميل يشوف رحلاته بس. قبل كده كل جهاز
  // كان بينزّل كل الرحلات والسواقين والعملاء والتحويلات (بطايق وأرقام).
  useEffect(() => {
    if (!firebaseEnabled) return
    if (isAdmin || isSupport) {
      return subscribeRides((remote) => {
        setState((s) => {
          const merged = mergeRides(s.rides, remote)
          return merged === s.rides ? s : { ...s, rides: merged }
        })
      })
    }
    if (appRole === 'driver') {
      const unsubs: Array<() => void> = []
      // الطلبات المتاحة (searching) — مع تنضيف اللي اتاخدت من سواق تاني
      // (الطلب اللي يختفي من الاستعلام ده وهو لسه searching محلياً معناه
      // إنه اتقبل أو اتلغى — ولو فضل ظاهر السواق هيبعت عرض على رحلة مش بتاعته)
      unsubs.push(subscribeRides((remote) => {
        const remoteIds = new Set(remote.map((r) => r.orderNo))
        setState((s) => {
          const merged = mergeRides(s.rides, remote)
          const pruned = merged.filter((r) => {
            if (r.status !== 'searching') return true
            if (remoteIds.has(r.orderNo)) return true
            if (s.passenger?.phone && r.passengerPhone === s.passenger.phone) return true
            if (Date.now() - r.createdAt < 120000) return true
            return false
          })
          return pruned.length === s.rides.length && merged === s.rides ? s : { ...s, rides: pruned }
        })
      }, [where('status', '==', 'searching')]))
      // رحلاتي أنا كسواق (أي حالة) — بس لو كودي الحالي مشتق من رقمي،
      // عشان كود قديم (D-1001) ميسحبش رحلات سواق تاني
      const me = stateRef.current.driver
      if (me.phone && driverCodeIsCurrent(me)) {
        unsubs.push(subscribeRides((remote) => {
          setState((s) => {
            const merged = mergeRides(s.rides, remote)
            return merged === s.rides ? s : { ...s, rides: merged }
          })
        }, [where('driverCode', '==', me.code)]))
      }
      return () => unsubs.forEach((u) => u())
    }
    if (appRole === 'passenger' && passengerPhone) {
      return subscribeRides((remote) => {
        setState((s) => {
          const merged = mergeRides(s.rides, remote)
          return merged === s.rides ? s : { ...s, rides: merged }
        })
      }, [where('passengerPhone', '==', passengerPhone)])
    }
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isSupport, appRole, passengerPhone, driverCode, state.driver.phone])
  // مزامنة حية لطلبات التحويل — الأدمن يشوف الكل، السواق يشوف طلباته بس
  useEffect(() => {
    if (!firebaseEnabled) return
    if (isAdmin) {
      return subscribePayments((remote) => {
        setState((s) => {
          const merged = mergePayments(s.payments, remote)
          return merged === s.payments ? s : { ...s, payments: merged }
        })
      })
    }
    const me = stateRef.current.driver
    if (appRole === 'driver' && me.phone && driverCodeIsCurrent(me)) {
      return subscribePayments((remote) => {
        setState((s) => {
          const merged = mergePayments(s.payments, remote)
          return merged === s.payments ? s : { ...s, payments: merged }
        })
      }, [where('driverCode', '==', me.code)])
    }
    setState((s) => (s.payments.length ? { ...s, payments: [] } : s))
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, appRole, driverCode, state.driver.phone])
  // مزامنة حية للسواقين — الأدمن يشوف الكل؛ غيره يشوف المتاحين بس
  // (من غير صورة البطاقة — صور البطايق متتسحبش على موبايل حد غير الأدمن)
  useEffect(() => {
    if (!firebaseEnabled) return
    if (isAdmin) {
      return subscribeDrivers((remote) => {
        setState((s) => ({ ...s, drivers: remote.filter(isLiveDriverDoc) }))
      })
    }
    // (v38) موظف الدعم يشوف كل السواقين زي الأدمن (من غير صورة
    // البطاقة) عشان أيقونة المركبة وأسماء الكباتن تظهر صح في
    // الكونسول حتى لو الكابتن مش متاح دلوقتي — قبل كده كان بيشوف
    // المتاحين بس، فالكابتن اللي مش متاح كانت أيقونته بتقع على
    // التوكتوك الافتراضي.
    if (isSupport) {
      return subscribeDrivers((remote) => {
        const stripped = remote.filter(isLiveDriverDoc).map((d) => ({ ...d, idCardUrl: null }))
        setState((s) => ({ ...s, drivers: stripped }))
      })
    }
    // (v68) موظف المتابعة يشوف كل السواقين زي الدعم (من غير صورة
    // البطاقة) — الأوفلاين لازم يبان في شاشة المتابعة برضه.
    if (isMonitor) {
      return subscribeDrivers((remote) => {
        const stripped = remote.filter(isLiveDriverDoc).map((d) => ({ ...d, idCardUrl: null }))
        setState((s) => ({ ...s, drivers: stripped }))
      })
    }
    return subscribeDrivers((remote) => {
      const stripped = remote.filter(isLiveDriverDoc).map((d) => ({ ...d, idCardUrl: null }))
      setState((s) => ({ ...s, drivers: stripped }))
    }, [where('online', '==', true)])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isSupport, isMonitor])
  // مزامنة حية للمطاعم والمنيو — العملاء يشوفوا
  // المعتمدة بس، والأدمن يشوف الكل
  useEffect(() => {
    if (!firebaseEnabled) return
    const unsubs: Array<() => void> = []
    if (isAdmin) {
      unsubs.push(subscribeRestaurants((remote) => setState((s) => ({ ...s, restaurants: remote }))))
    } else {
      unsubs.push(subscribeRestaurants((remote) => setState((s) => ({ ...s, restaurants: remote })), [where('approved', '==', true)]))
    }
    unsubs.push(subscribeMenuItems((remote) => setState((s) => ({ ...s, menuItems: remote }))))
    return () => unsubs.forEach((u) => u())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin])
  // مزامنة حية للعملاء المسجلين — للإدارة بس
  useEffect(() => {
    if (!firebaseEnabled) return
    if (!isAdmin) {
      setState((s) => (s.passengers.length ? { ...s, passengers: [] } : s))
      return undefined
    }
    return subscribePassengers((remote) => {
      setState((s) => ({ ...s, passengers: remote }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin])
  // (v39) مزامنة حية لأكواد الخصم — للإدارة بس (القايمة + الاستخدام).
  useEffect(() => {
    if (!firebaseEnabled || !isAdmin) {
      setPromoCodes([])
      return undefined
    }
    return subscribePromoCodes(setPromoCodes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin])
  // مزامنة حية لقايمة انتظار التوسع — للإدارة بس
  useEffect(() => {
    if (!firebaseEnabled) return
    if (!isAdmin) {
      setState((s) => (s.waitlist.length ? { ...s, waitlist: [] } : s))
      return undefined
    }
    return subscribeWaitlist((remote) => {
      setState((s) => ({ ...s, waitlist: remote }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin])
  // قراءة إعدادات الإطلاق + رقم محفظة الأدمن عند الفتح + مزامنة حية لقايمة انتظار الإطلاق (للإدارة)
  useEffect(() => {
    if (!firebaseEnabled) return
    void loadLaunch().then(setLaunch)
    // (v48) رقم محفظة الأدمن من السيرفر — قبل كده كان محلي بس على جهاز صلاح،
    // فالسواقين على موبايلاتهم كانوا بيشوفوا «لم يحددها الأدمن بعد».
    void loadAdminSettings().then((s) => {
      if (s) update({ admin: { ...defaultState().admin, ...s } })
    })
    if (!isAdmin) {
      setState((s) => (s.launchWaitlist.length ? { ...s, launchWaitlist: [] } : s))
      return undefined
    }
    return subscribeLaunchWaitlist((remote) => {
      setState((s) => ({ ...s, launchWaitlist: remote }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin])
  // (v7) أخطاء Firestore كانت بتتفشل بصمت — بنوصلها للمستخدم كتنبيه
  // بدل ما يفضل فاكر إن الحفظ نجح. نفس الرسالة مرة واحدة بس كل دقيقة
  // عشان إعادة المحاولة التلقائية للاشتراكات متملاش الشاشة تنبيهات.
  useEffect(() => {
    setFirestoreErrorHandler((msg) => {
      const now = Date.now()
      const last = firestoreErrLastShownRef.current[msg] ?? 0
      if (now - last < 60000) return
      firestoreErrLastShownRef.current[msg] = now
      showNotice(`⚠️ خطأ في الاتصال بالسيرفر: ${msg} — جرّب تاني`)
    })
    return () => setFirestoreErrorHandler(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // (v50) مزامنة حية لمحادثة الدعم بتاعتي — الرد من الدعم أو الأدمن
  // يوصل فوراً لشاشة الشات، من غير تحديث يدوي. العميل/الكابتن بيشوف
  // محادثته هو بس (الاشتراك على مستند الخيط النشط بس — خيط الطلب
  // المفتوح أو الشات العام، v64).
  useEffect(() => {
    if (!firebaseEnabled || !mySupportPhone || appRole === null || !verifiedPhones[appRole]) {
      setMySupportChat(null)
      return undefined
    }
    return subscribeSupportChat(myActiveSupportThreadId, setMySupportChat)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, mySupportPhone, appRole, verifiedPhones, myActiveSupportThreadId])
  // (v64) مزامنة حية لكل خيوط الدعم بتاعتي — عشان شارة الرد الجديد
  // والتنقل بين الخيوط. الخيط المفتوح بيتحدد من الطلب، فلو الرقم أو
  // الدور اتغيّر بنرجع للشات العام.
  useEffect(() => {
    setSupportChatOrder(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mySupportPhone, appRole])
  useEffect(() => {
    if (!firebaseEnabled || !mySupportPhone || appRole === null || !verifiedPhones[appRole]) {
      setMySupportChats([])
      return undefined
    }
    return subscribeMySupportChats(mySupportPhone, setMySupportChats)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, mySupportPhone, appRole, verifiedPhones])
  // (v50) مزامنة حية لكل محادثات الدعم — للإدارة وموظف الدعم بس
  useEffect(() => {
    if (!firebaseEnabled) return undefined
    if (!isAdmin && !isSupport) {
      setState((s) => (s.supportChats.length ? { ...s, supportChats: [] } : s))
      return undefined
    }
    return subscribeSupportChats((remote) => {
      setState((s) => ({ ...s, supportChats: remote }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isSupport])
  // (v25) مزامنة حية لأرقام موظفين الدعم — لأي مستخدم موثق: أي إضافة أو
  // حذف من الأدمن توصل فوراً، فالموظف يدخل بدوره من غير نسخة جديدة.
  useEffect(() => {
    if (!firebaseEnabled || appRole === null || !verifiedPhones[appRole]) {
      setSupportPhones([])
      setSupportPhonesReady(true)
      return undefined
    }
    // (v62) التصفير بيحصل أول مرة بس في الجلسة: لو القايمة وصلت
    // قبل كده، إعادة تشغيل التأثير (تغيير هوية verifiedPhones بعد
    // تحقق الـ GPS) مبتعلّقش الشاشة من جديد. والاعتماديات أرقام
    // فعلية مش الكائن كله — تغيير الهوية من غير تغيير الرقم مبيعِدش
    // تشغيل التأثير أصلاً.
    if (!supportPhonesLoadedRef.current) setSupportPhonesReady(false)
    const unsub = subscribeSupportPhones((phones) => {
      supportPhonesLoadedRef.current = true
      setSupportPhones(phones)
      setSupportPhonesReady(true)
    })
    // (v36) لو قراءة القايمة فشلت (نت/صلاحيات)، الاشتراك مبيندهش أبداً —
    // بعد 6 ثواني بنكمل من غيرها بدل ما التطبيق يفضل معلّق على شاشة
    // تحميل (قراءة فاشلة مينفعش تبقى بوابة مقفولة).
    // (v62) المؤقّت مرة واحدة في الجلسة — إعادة تشغيل التأثير
    // مبتعيدش العدّ من الأول، فأقصى انتظار 6 ثواني مش 15.
    if (supportFallbackTimerRef.current === null) {
      supportFallbackTimerRef.current = window.setTimeout(() => setSupportPhonesReady(true), 6000)
    }
    return () => { unsub() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, appRole, verifiedPhones?.passenger, verifiedPhones?.driver])
  // (v68) مزامنة حية لأرقام موظفي المتابعة — نفس نمط أرقام الدعم بالظبط:
  // أي إضافة أو حذف من الأدمن توصل فوراً، فالموظف يدخل بدوره من غير نسخة جديدة.
  useEffect(() => {
    if (!firebaseEnabled || appRole === null || !verifiedPhones[appRole]) {
      setMonitoringPhones([])
      setMonitoringPhonesReady(true)
      return undefined
    }
    if (!monitoringPhonesLoadedRef.current) setMonitoringPhonesReady(false)
    const unsub = subscribeMonitoringPhones((phones) => {
      monitoringPhonesLoadedRef.current = true
      setMonitoringPhones(phones)
      setMonitoringPhonesReady(true)
    })
    if (monitoringFallbackTimerRef.current === null) {
      monitoringFallbackTimerRef.current = window.setTimeout(() => setMonitoringPhonesReady(true), 6000)
    }
    return () => { unsub() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, appRole, verifiedPhones?.passenger, verifiedPhones?.driver])
  // (v68) مزامنة حية لبيانات المراقبة — تنبيهات + تقارير شفتات للأدمن
  // وموظف المتابعة؛ سجلات المرتبات للأدمن بس (الموظف مبيشوفش المرتبات).
  // (v69) + فترات انقطاع الاتصال.
  // (v73) + مستحقات المناديب اليومية (التحصيل اليومي) — الأدمن
  // بيحصّل، والمتابعة بتشوف بس.
  useEffect(() => {
    if (!firebaseEnabled) return undefined
    if (!isAdmin && !isMonitor) {
      setState((s) => (s.monitoringAlerts.length || s.shiftReports.length || s.salaryPayments.length || s.offlineGaps.length || s.courierApplications.length || s.captainApplications.length || s.courierDues.length ? { ...s, monitoringAlerts: [], shiftReports: [], salaryPayments: [], offlineGaps: [], courierApplications: [], captainApplications: [], courierDues: [] } : s))
      return undefined
    }
    const unsubs: Array<() => void> = []
    unsubs.push(subscribeMonitoringAlerts((remote) => setState((s) => ({ ...s, monitoringAlerts: remote }))))
    unsubs.push(subscribeShiftReports((remote) => setState((s) => ({ ...s, shiftReports: remote }))))
    unsubs.push(subscribeOfflineGaps((remote) => setState((s) => ({ ...s, offlineGaps: remote }))))
    unsubs.push(subscribeCourierApplications((remote) => setState((s) => ({ ...s, courierApplications: remote }))))
    unsubs.push(subscribeCaptainApplications((remote) => setState((s) => ({ ...s, captainApplications: remote }))))
    unsubs.push(subscribeCourierDues((remote) => setState((s) => ({ ...s, courierDues: remote }))))
    if (isAdmin) {
      unsubs.push(subscribeSalaryPayments((remote) => setState((s) => ({ ...s, salaryPayments: remote }))))
    }
    return () => unsubs.forEach((u) => u())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isMonitor])
  // (v83) مزامنة حيّة لطلب تسجيل الكابتن نفسه — الكابتن المتقدم بيشوف
  // حالة طلبه (معلق/متوافق/مرفوض) لحظياً من غير ما يعيد الدخول،
  // ولو اتوافق عليه والملف اتعمل بيتعاد تحميل ملف السواق فوراً.
  useEffect(() => {
    if (!firebaseEnabled) return undefined
    const phone = verifiedPhones?.driver
    if (appRole !== 'driver' || !phone) {
      setMyCaptainApplication(null)
      setMyCaptainAppLoaded(false)
      return undefined
    }
    return subscribeCaptainApplication(phone, (app) => {
      setMyCaptainApplication(app)
      setMyCaptainAppLoaded(true)
      if (app?.status === 'approved') {
        setHasDriverDoc(true)
        // (v83-fix) الطلب المتوافق عليه معناه ملف سواق موجود — حسم
        // ملف السواق للرقم ده في نفس اللحظة (مع hasDriverDoc).
        setDriverDocResolvedForPhone(phone)
        setDriverRefreshKey((k) => k + 1)
      }
      // (v83) لو في طلب (معلق/مرفوض/متوافق)، اختيار المركبة واستمارة
      // التسجيل ميظهروش من نفسهم — الطلب نفسه هو اللي بيحكم الشاشة.
      if (app) {
        setVehiclePick(null)
        setCaptainRegFormOpen(false)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, appRole, verifiedPhones?.driver])
  // (v83) صور الطلب المفتوح في المراجعة — بتتحمل لما الأدمن/المتابع
  // يفتح تفاصيل طلب، وبتتفضى لما يقفلها.
  useEffect(() => {
    if (!adminCaptainSel) {
      setAdminCaptainPhotos({})
      return
    }
    let cancelled = false
    void loadCaptainApplicationPhotos(adminCaptainSel).then((photos) => {
      if (!cancelled) setAdminCaptainPhotos(photos)
    })
    return () => {
      cancelled = true
    }
  }, [adminCaptainSel])
  // (v83) صور السيلفي المصغرة لقايمة طلبات الكباتن — للإدارة والمتابعة
  // بس؛ بتتحمل مرة لكل طلب معلق (المفتاح رقم التليفون + تاريخ الإنشاء
  // عشان ميتلخبطش لو الكابتن قدّم تاني بنفس الرقم).
  useEffect(() => {
    if (!firebaseEnabled || (!isAdmin && !isMonitor)) {
      setCaptainAppSelfies({})
      return
    }
    const pending = state.captainApplications.filter((a) => a.status === 'pending')
    for (const app of pending) {
      const key = `${app.phone}_${app.createdAt}`
      if (captainAppSelfies[key] === undefined) {
        void loadCaptainApplicationPhoto(app.phone, 'selfie').then((url) => {
          if (url) setCaptainAppSelfies((prev) => ({ ...prev, [key]: url }))
        })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isMonitor, state.captainApplications])
  // (v83) سدّ فجوة إعادة التحميل في نص التسجيل — كابتن جديد دخل
  // واتحقق رقمُه، بس مفيش ملف سواق ولا طلب تسجيل: بعد ما يتأكد إن
  // مفيش طلب على السيرفر، اختيار المركبة بيتفتح من نفسه عشان يكمل
  // التسجيل. (رقم دعم ميتحولش كابتن، فالإفكت مبيشتغلش عليه.)
  // (v87-fix) رقم متابعة ميتحولش كابتن برضه — نفس قاعدة الدعم:
  // الإفكت بيستنى قايمة المتابعة من السيرفر الأول
  // (monitoringPhonesReady) عشان ميشتغلش قبل ما القايمة توصل
  // ويحبس موظف متابعة في «تسجيل كابتن جديد» بدل لوحة المتابعة.
  // (v83-fix) بوابة حسم ملف السواق: الإفكت مبيشتغلش غير بعد ما
  // يتأكد في الجلسة دي إن الرقم الحالي فعلاً ملوش ملف سواق
  // (driverDocResolvedForPhone === الرقم الموثق). قبل كده hasDriverDoc
  // كان بيبدأ false وdriverProfileLoaded كان بيفضل true من الجلسة
  // اللي فاتت، فالإفكت كان بيشتغل في الفجوة بين توثيق الرقم وقراءة
  // ملف السواق — وبيحوّل سواق موجود (ومنهم الأدمن) للتسجيل.
  useEffect(() => {
    if (
      appRole === 'driver' &&
      driverProfileLoaded &&
      myCaptainAppLoaded &&
      driverDocResolvedForPhone === verifiedPhones?.driver &&
      !hasDriverDoc &&
      !myCaptainApplication &&
      !vehiclePick &&
      !captainRegFormOpen &&
      verifiedPhones?.driver &&
      supportPhonesReady &&
      monitoringPhonesReady &&
      !isSupport &&
      !isMonitor
    ) {
      setVehiclePick({ vehicle: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appRole, driverProfileLoaded, myCaptainAppLoaded, driverDocResolvedForPhone, hasDriverDoc, myCaptainApplication, vehiclePick, captainRegFormOpen, verifiedPhones?.driver, supportPhonesReady, monitoringPhonesReady, isSupport, isMonitor])
  // (v87-fix-2) رقم متابعة مينفعش يفضل في «تسجيل كابتن جديد» تحت أي
  // ترتيب تحميل — لو vehiclePick اتحط قبل ما قايمة المتابعة توصل، أول
  // ما الرقم يتعرف كموظف متابعة شاشة التسجيل بتتقفل ولوحة المتابعة
  // هي اللي تظهر (vehiclePick ليه الأولوية في الرسم على لوحة المتابعة).
  useEffect(() => {
    if (isMonitor && (vehiclePick || captainRegFormOpen)) {
      setVehiclePick(null)
      setCaptainRegFormOpen(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMonitor, vehiclePick, captainRegFormOpen])
  // (v25) مزامنة حية لبلاغات الدعم — لموظف الدعم والإدارة بس: أي بلاغ
  // جديد يظهر فوراً في كونسول الدعم.
  useEffect(() => {
    if (!firebaseEnabled) return undefined
    if (!isAdmin && !isSupport) {
      setState((s) => (s.supportTickets.length ? { ...s, supportTickets: [] } : s))
      return undefined
    }
    return subscribeSupportTickets((remote) => {
      setState((s) => ({ ...s, supportTickets: remote }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isSupport])
  // (v28) خيوط شات الطلب النشطة — الكابتن: مشواره الحالي + أوردراته
  // المسندة/المستلمة؛ العميل: مشواره النشط (بكابتن) + أوردراته النشطة
  // (بكابتن). الاشتراك على الخيوط دي بس هو اللي بيحدّث الشارة الحمرا لحظياً.
  const orderChatThreadIds = useMemo(() => {
    const ids: string[] = []
    if (appRole === 'driver') {
      if (myCurrentRide) ids.push(orderChatThreadId('ride', myCurrentRide.orderNo))
      for (const o of state.restaurantOrders) {
        if (o.driverCode === myDriverCode && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status)) ids.push(orderChatThreadId('restaurant', o.id))
      }
    } else if (appRole === 'passenger') {
      if (activeRide && activeRide.driverCode && ['matched', 'driver_arrived', 'on_trip'].includes(activeRide.status)) ids.push(orderChatThreadId('ride', activeRide.orderNo))
      for (const o of state.restaurantOrders) {
        if (passengerPhone !== null && o.customerPhone === passengerPhone && o.driverCode && ['new', 'confirmed', 'preparing', 'ready', 'picked_up'].includes(o.status)) ids.push(orderChatThreadId('restaurant', o.id))
      }
    }
    return [...new Set(ids)]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appRole, myCurrentRide, activeRide, passengerPhone, state.driver.code, state.restaurantOrders])
  const orderChatThreadKey = orderChatThreadIds.join(',')
  useEffect(() => {
    if (!firebaseEnabled || orderChatThreadIds.length === 0) {
      setOrderChats((prev) => (Object.keys(prev).length ? {} : prev))
      return undefined
    }
    const ids = orderChatThreadIds
    setOrderChats((prev) => {
      const keys = Object.keys(prev)
      if (keys.every((k) => ids.includes(k))) return prev
      const next: Record<string, OrderChat> = {}
      for (const k of keys) if (ids.includes(k)) next[k] = prev[k]
      return next
    })
    const unsubs = ids.map((id) => subscribeOrderChat(id, (chat) => {
      setOrderChats((prev) => {
        if (!chat) {
          if (!(id in prev)) return prev
          const next = { ...prev }
          delete next[id]
          return next
        }
        return prev[id] === chat ? prev : { ...prev, [id]: chat }
      })
    }))
    return () => { unsubs.forEach((u) => u()) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, orderChatThreadKey])
  // (v28) بلاغاتي أنا بس — عشان زرار «العميل مش بيرد» يعرف
  // إن البلاغ اتبعت قبل كده من غير ما يشوف بلاغات غيره
  useEffect(() => {
    if (!firebaseEnabled || !mySupportPhone || appRole === null || !verifiedPhones[appRole]) {
      setMyTickets([])
      return undefined
    }
    return subscribeMySupportTickets(mySupportPhone, setMyTickets)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, mySupportPhone, appRole, verifiedPhones])
  // (v28) فتح الشات بيصفّر عدّاد غير المقروء عندي — ولو رسالة وصلت وأنا
  // فاتح الشات بتتصفّر برده من غير ما أدوس حاجة
  const openOrderChatUnread = orderChatOpen ? (appRole === 'driver' ? (orderChats[orderChatOpen.threadId]?.unreadDriver ?? 0) : (orderChats[orderChatOpen.threadId]?.unreadCustomer ?? 0)) : 0
  useEffect(() => {
    if (!orderChatOpen || openOrderChatUnread <= 0 || appRole === null) return
    void markOrderChatRead(orderChatOpen.threadId, appRole === 'driver' ? 'driver' : 'customer')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderChatOpen?.threadId, openOrderChatUnread])
  // (v28) نزول تلقائي لآخر رسالة في شات الطلب
  const openOrderChatMsgCount = orderChatOpen ? (orderChats[orderChatOpen.threadId]?.messages.length ?? 0) : 0
  useEffect(() => {
    const el = orderChatListRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [orderChatOpen?.threadId, openOrderChatMsgCount])
  // (v25) دخول تبويب الدعم بيفتح القايمة من الأول دايماً — عشان الكابتن
  // أو العميل ميرجعش لفرع قديم (خيارات مشكلة مثلاً) بعد ما خلّص بلاغه.
  // (v29) إلا لو الدخول بطلب محدد مسبقاً من قايمة ⋮ — العلامة بتفوّت
  // التصفير مرة واحدة والطلب المختار بيفضل مفتوح.
  useEffect(() => {
    if (role === 'support') {
      if (supportMenuPresetRef.current) { supportMenuPresetRef.current = false; return }
      setSupportMenu({ view: 'menu' })
    }
  }, [role])
  // (v39) الخروج من «تذاكري» بيقفل تفاصيل البلاغ المفتوح — عشان
  // الرجوع ليها بعدين يبدأ من القايمة مش من تفاصيل قديمة.
  useEffect(() => {
    if (supportMenu.view !== 'myTickets') setMyTicketSelId(null)
  }, [supportMenu.view])
  // (v50) نزول تلقائي لآخر رسالة في شات الدعم لما توصل رسالة جديدة
  useEffect(() => {
    const el = supportListRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [mySupportChat?.messages.length])
  useEffect(() => {
    const el = adminSupportListRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [adminSupportChat?.messages.length])
  // ---- مكالمات صوتية VoIP (v52): اشتراك حي في مكالمة الرحلة النشطة ----
  // الرحلة اللي المكالمات مسموحة فيها (بعد القبول بس): رقم الطلب + حالتها
  const callRideId = appRole === 'passenger' ? (activeRide?.orderNo ?? null) : (myCurrentRide?.orderNo ?? null)
  const callRideStatus = appRole === 'passenger' ? activeRide?.status : myCurrentRide?.status
  useEffect(() => {
    if (!firebaseEnabled || !callRideId) return undefined
    if (callRideStatus !== 'matched' && callRideStatus !== 'driver_arrived' && callRideStatus !== 'on_trip') return undefined
    const myRole: 'passenger' | 'driver' = appRole === 'driver' ? 'driver' : 'passenger'
    return subscribeCall(callRideId, (doc) => {
      const vc = voiceCallRef.current
      if (!doc) {
        setIncomingCall(null)
        return
      }
      // مكالمة واردة بترن من الطرف التاني — مودال القبول/الرفض + رنين (مرة واحدة)
      if (doc.status === 'ringing' && doc.callerRole !== myRole && !vc) {
        if (incomingCallRef.current?.rideId !== doc.rideId) ring()
        incomingCallRef.current = doc
        setIncomingCall(doc)
        return
      }
      // أنا المتصل والإجابة وصلت — طبّقها + مرشحي ICE بتوع الطرف التاني
      if (doc.status === 'active' && doc.callerRole === myRole && vc) {
        void vc.applyAnswer(doc)
        vc.applyRemoteCandidates(doc.calleeCandidates)
        return
      }
      // أنا الطرف التاني وقبلت — مرشحو ICE جداد من المتصل
      if (doc.status === 'active' && doc.callerRole !== myRole && vc) {
        vc.applyRemoteCandidates(doc.callerCandidates)
        return
      }
      // الطرف التاني رفض وأنا المتصل
      if (doc.status === 'declined' && doc.callerRole === myRole && vc) {
        clearCallLocal()
        showNotice('الطرف التاني رفض المكالمة.')
        return
      }
      // المكالمة انتهت من الطرف التاني — اقفل محلياً
      if (doc.status === 'ended') {
        if (vc) {
          clearCallLocal()
          showNotice('المكالمة انتهت.')
        } else {
          setIncomingCall(null)
        }
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callRideId, callRideStatus])
  // (v52) المكالمة بتنتهي لوحدها لما الرحلة تخلص أو تتلغي
  useEffect(() => {
    if (!callRideRef.current) return
    const st = appRole === 'passenger' ? activeRide?.status : myCurrentRide?.status
    if (st === 'completed' || st === 'cancelled' || !st) {
      const vc = voiceCallRef.current
      if (vc) void vc.end()
      clearCallLocal()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRide?.status, myCurrentRide?.status])
  // (v52) لو محدش رد على المكالمة خلال 30 ثانية بتتقفل لوحدها
  useEffect(() => {
    if (!callUi || callUi.status !== 'outgoing') return undefined
    const t = setTimeout(() => {
      const vc = voiceCallRef.current
      if (vc) void vc.end()
      clearCallLocal()
      showNotice('محدش رد على المكالمة.')
    }, 30000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callUi?.status])
  // (v52) عدّاد وقت المكالمة — بيعد بس وهي شغالة
  useEffect(() => {
    if (!callUi || callUi.status !== 'active') return undefined
    const t = setInterval(() => {
      setCallUi((s) => (s && s.status === 'active' ? { ...s, seconds: s.seconds + 1 } : s))
    }, 1000)
    return () => clearInterval(t)
  }, [callUi?.status])
  // فحص التحديثات عند الفتح: لو فيه إصدار أحدث على الريبو يظهر تنبيه جوّه التطبيق
  // (v51) «بعدين» بتأجّل التنبيه 4 فتحات بس: عدّاد الفتحات بيزيد مرة واحدة مع كل
  // فتحة للتطبيق، وقيمة التأجيل المخزنة «الإصدار:عدد الفتحات وقت التأجيل».
  const isUpdateSnoozed = (version: number, launchCount: number) => {
    const raw = localStorage.getItem('deliverykafrhakim-update-dismissed')
    if (!raw) return false
    const [v, at] = raw.split(':')
    if (Number(v) !== version) return false
    // القيم القديمة (إصدار بس من غير عدد) بتتعامل كأنها اتأجّلت عند الفتحة 0
    const dismissedAt = at === undefined ? 0 : parseInt(at, 10) || 0
    return launchCount - dismissedAt < 4
  }
  useEffect(() => {
    const launchCount = (parseInt(localStorage.getItem('deliverykafrhakim-launch-count') ?? '0', 10) || 0) + 1
    localStorage.setItem('deliverykafrhakim-launch-count', String(launchCount))
    let cancelled = false
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 6000)
    fetch(VERSION_URL, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        clearTimeout(timer)
        if (cancelled || !data || typeof data.version !== 'number') return
        if (data.version <= APP_VERSION) return
        if (isUpdateSnoozed(data.version, launchCount)) return
        setAvailableUpdate({ version: data.version, apkUrl: typeof data.apkUrl === 'string' ? data.apkUrl : '', sha256: typeof data.sha256 === 'string' ? data.sha256 : undefined })
      })
      .catch(() => {
        // مفيش نت أو الملف مش موجود — نتجاهل بصمت
      })
    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [])
  // رنين عند طلب جديد والكابتن فاتح التطبيق
  useEffect(() => {
    // (v62) لسه الرحلات موصلتش من السيرفر — متسلّحش كبت أول تحميل
    // على قايمة فاضية، وإلا أول مزامنة حقيقية بتعتبر كل اللي موجود
    // «جديد» وبترنّ/بتنبّه عليه مع كل تحميل صفحة.
    if (state.rides.length === 0) return
    const searching = state.rides.filter((r) => r.status === 'searching')
    const prev = seenSearchingRef.current
    const fresh = searching.filter((r) => !prev.has(r.orderNo))
    seenSearchingRef.current = new Set(searching.map((r) => r.orderNo))
    if (firstRidesRef.current) {
      firstRidesRef.current = false
      return
    }
    if (fresh.length > 0 && appRole === 'driver' && !isSupport) ring()
  }, [state.rides, appRole, isSupport])
  // (v20) رنين عند وصول طلب مطعم جديد — صاحب المطعم فاتح التطبيق على
  // تبويب «مطعمي». نفس نمط رنين الكابتن: أول تحميل مكبوت، واللي يظهر
  // بعد كده بيرنّ + إشعار باسم العميل وتمن الأكل.
  // (مطاعمي بتتحسب هنا من الرقم مش من myRestaurants — عشان myRestaurants
  // متعرفة بعد التأثيرات دي في الملف، و TypeScript بيرفض استخدامها هنا.)
  useEffect(() => {
    // لسه قايمة المطاعم محملتش — متعتبرش ده أول تحميل، عشان الطلبات
    // اللي موجودة أصلاً مترنّش أول ما المطاعم تتحمل.
    if (state.restaurants.length === 0) return
    // (v62) نفس حارس الرحلات: لسه الطلبات موصلتش — متسلّحش الكبت
    // على قايمة فاضية، وإلا أول مزامنة بتعتبر الطلبات القديمة جديدة.
    if (state.restaurantOrders.length === 0) return
    const myPhone = toE164Phone(state.passenger?.phone ?? state.driver.phone ?? '') ?? null
    const myIds = myPhone
      ? new Set(state.restaurants.filter((r) => toE164Phone(r.ownerPhone) === myPhone).map((r) => r.id))
      : new Set<string>()
    const mine = state.restaurantOrders.filter((o) => myIds.has(o.restaurantId))
    const prev = seenRestaurantOrderIdsRef.current
    const fresh = mine.filter((o) => !prev.has(o.id))
    seenRestaurantOrderIdsRef.current = new Set(mine.map((o) => o.id))
    if (firstRestaurantOrdersRef.current) {
      firstRestaurantOrdersRef.current = false
      return
    }
    if (fresh.length === 0 || role !== 'restaurant') return
    for (const o of fresh) {
      showNotice(`🔔 طلب جديد 🍽️ — ${o.customerName} — ${o.restaurantName} — ${money(o.foodTotal)} (تمن الأكل)`)
    }
    ring()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.restaurantOrders, state.restaurants, role])
  // تنبيه لما الطرف التاني يلغي رحلة — العميل يعرف إن الكابتن لغى (والعكس) مع السبب
  useEffect(() => {
    // (v62) لسه الرحلات موصلتش من السيرفر — متسلّحش كبت أول تحميل
    // على قايمة فاضية، وإلا أول مزامنة حقيقية بتعتبر كل الملغى
    // القديم «جديد» وبتطلّع إشعاره مع كل تحميل صفحة (#10007).
    if (state.rides.length === 0) return
    const cancelled = state.rides.filter((r) => r.status === 'cancelled')
    const fresh = cancelled.filter((r) => !seenCancelledRef.current.has(r.orderNo))
    seenCancelledRef.current = new Set(cancelled.map((r) => r.orderNo))
    // (v62) الإشعار الملغي ميرجعش بعد إغلاقه — اللي اتشاف بيتحفظ
    // على الجهاز، مش في الذاكرة بس.
    saveSeenCancelled(seenCancelledRef.current)
    if (firstCancelledRef.current) {
      firstCancelledRef.current = false
      return
    }
    for (const r of fresh) {
      const mineAsPassenger = state.passenger?.phone === r.passengerPhone
      const mineAsDriver = state.driver.code === r.driverCode
      if (r.cancelledBy === 'driver' && mineAsPassenger) {
        showNotice(`الكابتن لغى الرحلة ${r.orderNo}${r.cancelReason ? `: ${r.cancelReason}` : '.'}`)
      } else if (r.cancelledBy === 'passenger' && mineAsDriver) {
        showNotice(`العميل لغى الرحلة ${r.orderNo}.`)
      }
    }
  }, [state.rides, appRole])

  // استرجاع بيانات العميل لو اتمسحت من الموبايل (إعادة تثبيت):
  // الرقم الموثق موجود أصلاً — فالملف بيتعمل فوراً من الرقم نفسه،
  // والاسم والصورة والتقييم بييجوا من نسخة السيرفر لو موجودة.
  // كده نموذج التسجيل ميرجعش يظهر تاني لرقم متوثق.
  useEffect(() => {
    const phone = verifiedPhones.passenger || state.passenger?.phone
    if (!phone) return
    // (v51) دخول جديد — السيرفر لسه مردّش عن العنوان المحفوظ؛ من غير
    // سيرفر أصلاً (وضع تجريبي) المحلي هو كل اللي عندنا.
    if (firebaseEnabled) setPassengerSynced(false)
    else setPassengerSynced(true)
    const p = state.passenger
    // مفيش ملف محلي أصلاً والرقم موثق: أنشئ الملف فوراً من الرقم
    if (!p) {
      const profile = {
        name: 'عميل',
        phone,
        code: clientCodeForPhone(phone),
        phoneVerified: true,
        photoUrl: null as string | null,
        ratingAvg: 0,
        ratingCount: 0,
        createdAt: Date.now(),
        savedAddress: null as SavedAddress | null,
      }
      update({ passenger: profile })
      if (firebaseEnabled) {
        void loadDoc('passengers', phone).then((doc) => {
          setPassengerSynced(true)
          if (!doc) {
            void saveDoc('passengers', phone, profile)
            return
          }
          update({
            passenger: {
              ...profile,
              name: (doc.name as string) || 'عميل',
              photoUrl: (doc.photoUrl as string | null) ?? null,
              ratingAvg: (doc.ratingAvg as number) ?? 0,
              ratingCount: (doc.ratingCount as number) ?? 0,
              createdAt: (doc.createdAt as number) ?? 0,
              // (v26) العنوان المحفوظ من جهاز تاني بيرجع مع الملف.
              savedAddress: normalizeSavedAddress(doc.savedAddress) ?? null,
            },
          })
        })
      }
      return
    }
    if (!firebaseEnabled) return
    if (p.name !== 'عميل' && p.photoUrl && p.ratingCount > 0) { setPassengerSynced(true); return }
    let cancelled = false
    void loadDoc('passengers', phone).then((doc) => {
      if (!cancelled) setPassengerSynced(true)
      if (cancelled || !doc) return
      const cur = state.passenger
      const merged = {
        name: cur && cur.name !== 'عميل' ? cur.name : (doc.name as string) || cur?.name || 'عميل',
        phone,
        code: clientCodeForPhone(phone),
        phoneVerified: true,
        photoUrl: cur?.photoUrl ?? (doc.photoUrl as string | null) ?? null,
        ratingAvg: cur && cur.ratingCount > 0 ? cur.ratingAvg : (doc.ratingAvg as number) ?? 0,
        ratingCount: cur && cur.ratingCount > 0 ? cur.ratingCount : (doc.ratingCount as number) ?? 0,
        createdAt: cur?.createdAt ?? (doc.createdAt as number) ?? 0,
        // (v50) العنوان المحفوظ — السيرفر أولاً، والمحلي احتياطي بس.
        // قبل كده المحلي كان بيكسب، فعنوان قديم مخزّن على الجهاز كان
        // بيفضل ظاهر (وبلا مطاعم قريبة) حتى بعد ما السيرفر يتزامن،
        // والكتابة الوحيدة للعنوان (شيت العنوان) بتكتب السيرفر الأول
        // وبعدين المحلي، فالمحلي عمره ما يكون أحدث من السيرفر.
        savedAddress: normalizeSavedAddress(doc.savedAddress) ?? cur?.savedAddress ?? null,
      }
      update({ passenger: merged })
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedPhones.passenger, state.passenger?.phone])

  // استرجاع بيانات الكابتن من السيرفر (التقييم والمديونية بيتحدثوا من الطرف التاني):
  // التقييم اللي يديه العميل والخصم اللي يعمله الأدمن يوصلوا لملف السواق على جهازه
  useEffect(() => {
    const code = state.driver.code
    if (!code || !firebaseEnabled) { setDriverProfileLoaded(true); return }
    let cancelled = false
    // (v50) التوفر لسه متحسمش لحد ما الاستعادة + إعادة التحقق يخلصوا —
    // قبل كده الإفكت كان بيحط loaded=true أول ما المستند يوصل، فالحبة
    // كانت بتعرض قيمة محلية قديمة (متوقف) على إنها محمّلة، وبعدين تقلب
    // «يعمل» لوحدها لما finishAuth يرجّع online=true من السيرفر.
    setDriverProfileLoaded(false)
    // (v59) شبكة أمان: لو أي خطوة في الاستعادة علّقت (GPS معلّق، قراءة
    // معلّقة)، الحبة مبتفضلش «…» للأبد — بعد 15 ثانية بنعتبر الملف
    // محمّل باللي معانا والكابتن يقدر يبدّل حالته بنفسه. بتتلغي لو
    // الاستعادة خلصت قبلها.
    const loadedFallback = window.setTimeout(() => { if (!cancelled) setDriverProfileLoaded(true) }, 15000)
    // (v48) ترحيل لمرة واحدة من كود قديم (D-1001 أو هاش v47) للكود الجديد
    // المشتق من رقم الهاتف. بينقل المستند القديم للكود الجديد ويمسح القديم —
    // بس لو المستند القديم بتاع رقمي أنا (لو بتاع سواق تاني ميتلمسش خالص).
    // بعد الترحيل الكود المحلي بيتغير والإفكت ده بيرجع يشتغل على الكود الجديد.
    // (v59) الرقم الموثق هو أساس الكود المطلوب — مش الملف المحلي:
    // بعد التبديل بين حساب وآخر في نفس التبويب (من غير إعادة تحميل)
    // الرقم الموثق بيتغيّر والملف المحلي لسه برقم الكابتن السابق،
    // فحقل «رقم التليفون» في الملف كان بيحتفظ بالرقم القديم. دلوقتي
    // الإفكت بيرجع يشتغل على الرقم الموثق الجديد وبيقرا ملفه هو.
    const curPhone = verifiedDriverPhone || stateRef.current.driver.phone
    if (curPhone) {
      const e164 = toE164Phone(curPhone) ?? curPhone
      const want = driverCodeForPhone(e164)
      if (code !== want) {
        void (async () => {
          const newDoc = await loadDoc('drivers', want)
          if (!newDoc) {
            const oldDoc = await loadDoc('drivers', code)
            if (oldDoc && (oldDoc.phone as string) === e164) {
              await saveDoc('drivers', want, { ...(oldDoc as Record<string, unknown>), code: want, phone: e164 })
              await deleteDocById('drivers', code)
            } else if (verifiedDriverPhone) {
              // (v59) الرقم الموثق ملوش ملف سواق أصلاً — مينفعش نورّث
              // اسم ولوحة وبطاقة الرقم القديم للرقم الجديد؛ ملف
              // افتراضي بالرقم الجديد، والكابتن يملا بياناته.
              if (!cancelled) update({ driver: { ...defaultDriver(), code: want, phone: e164 } })
              return
            }
          }
          if (!cancelled) update({ driver: { ...stateRef.current.driver, code: want, phone: e164 } })
          // (v50) متحطش loaded=true هنا — الإفكت هيرجع يشتغل على الكود
          // الجديد وهو اللي يحسم التوفر بعد الاستعادة والتحقق.
        })()
        return () => {
          cancelled = true
        }
      }
    }
    void loadDoc('drivers', code).then(async (doc) => {
      if (cancelled) return
      // (v83-fix) حسم ملف السواق للرقم الحالي في نفس لحظة قراءة
      // المستند — ده اللي بيفتح/بيقفل بوابة إفكت اختيار المركبة،
      // وبيثبّت hasDriverDoc على إعادة التحميل (قبل كده مكانش
      // بيتظبط غير في finishAuth، فأي سواق موجود كان بيرجع لشاشة
      // التسجيل مع كل تحديث صفحة).
      const resolvePhone = verifiedDriverPhone || (stateRef.current.driver.phone ? (toE164Phone(stateRef.current.driver.phone) ?? stateRef.current.driver.phone) : '')
      const markDocResolved = (exists: boolean) => {
        if (!resolvePhone) return
        setHasDriverDoc(exists)
        setDriverDocResolvedForPhone(resolvePhone)
      }
      if (!doc) { markDocResolved(false); setDriverProfileLoaded(true); return }
      const cur = stateRef.current.driver
      // v47: المستند ده لو بتاع رقم تاني (سواق تاني)، متسحبش منه حاجة —
      // ولو جهازي شايل بياناته من قبل كده، صفّرها محلياً بس (من غير ما أمسح السيرفر).
      const docPhone = doc.phone as string | undefined
      if (docPhone && cur.phone && docPhone !== cur.phone) {
        update({ driver: { ...cur, ratingAvg: 0, ratingCount: 0, debt: 0, balance: 0, totalPaid: 0, photoUrl: null } })
        markDocResolved(false)
        setDriverProfileLoaded(true)
        return
      }
      // لسه مسجلتش برقم — متسحبش بيانات أي ملف قبل ما الرقم يتأكد
      if (!cur.phone) { setDriverProfileLoaded(true); return }
      update({
        driver: {
          ...cur,
          ratingAvg: (doc.ratingAvg as number) ?? cur.ratingAvg,
          ratingCount: (doc.ratingCount as number) ?? cur.ratingCount,
          debt: (doc.debt as number) ?? cur.debt,
          totalPaid: (doc.totalPaid as number) ?? cur.totalPaid,
          balance: (doc.balance as number) ?? cur.balance ?? 0,
          name: cur.name || (doc.name as string) || cur.name,
          photoUrl: cur.photoUrl ?? (doc.photoUrl as string | null) ?? null,
          // (v34) نوع المركبة ووضع الشغل من السيرفر كل ما يكونوا موجودين —
          // الملف المحلي هو الصح بس لو السيرفر معندوش القيمة أصلاً.
          vehicleType: (doc.vehicleType as VehicleType) ?? cur.vehicleType,
          workMode: (doc.workMode as WorkMode) ?? cur.workMode,
          // (v69) الدور من السيرفر (أو مشتّق من المركبة لو المستند قديم).
          role: driverRoleOf({ role: doc.role as string | null, vehicleType: (doc.vehicleType as VehicleType) ?? cur.vehicleType }),
          // (v68) الشفت والمرتب والمستحق ومن إمتى متاح — من السيرفر كل
          // ما يكونوا موجودين (الأدمن بيغيّرهم من لوحة الإدارة).
          shift: (doc.shift as ShiftId) ?? cur.shift ?? 'none',
          monthlySalary: (doc.monthlySalary as number) ?? cur.monthlySalary ?? 8000,
          owedToAdmin: (doc.owedToAdmin as number) ?? cur.owedToAdmin ?? 0,
          onlineSince: (doc.onlineSince as number | null) ?? cur.onlineSince ?? null,
          // (v87) لحظة الفتح القسري — من السيرفر كل ما تكون موجودة.
          shiftForceOpenAt: (doc.shiftForceOpenAt as number | null) ?? cur.shiftForceOpenAt ?? null,
        },
      })
      // (v50) السيرفر هو مصدر «متاح» — لو بيقول متاح لازم GPS في الجلسة
      // دي يأكده قبل ما نعرضه؛ ولو بيقول مش متاح والمحلي بيقول متاح،
      // السيرفر يكسب (قبل كده المحلي كان بيفضل «متاح» والسيرفر بيقول
      // العكس، فالعميل بيشوف الكابتن متاح وهو شايف نفسه متوقف).
      const serverOnline = (doc.online as boolean) ?? false
      if (serverOnline) {
        // (v87-fix-3) الفتح القسري بيتفحص قبل طلب الـ GPS — لو ساري،
        // الاستعادة بتسيبه متاح من غير ما تطلب GPS ولا تكتب أوفلاين على
        // السيرفر (قبل كده فشل الـ GPS كان بيكتب أوفلاين قبل ما فحص
        // العلَم يشتغل أصلاً، فالفتح القسري كان بيتقتل في نفس لحظة الدخول).
        const docForceOpenAt = typeof doc.shiftForceOpenAt === 'number' ? doc.shiftForceOpenAt : null
        const docShift = (doc.shift as ShiftId) ?? 'none'
        const docHours = { shift1Start: stateRef.current.admin.shift1Start ?? 12, shift1End: stateRef.current.admin.shift1End ?? 24, shift2Start: stateRef.current.admin.shift2Start ?? 15, shift2End: stateRef.current.admin.shift2End ?? 3 }
        const docRole = driverRoleOf({ role: doc.role as string | null, vehicleType: doc.vehicleType as VehicleType })
        const forceOpenBypass = docRole === 'courier' && forceOpenHoldsFor(docShift, docHours, docForceOpenAt, new Date())
        const v = forceOpenBypass
          ? { ok: true, lat: (doc.currentLat as number | null) ?? null, lng: (doc.currentLng as number | null) ?? null }
          : await validateRestoredOnline(code)
        if (cancelled) return
        let online = v.ok
        if (online) {
          // (v68) الاستعادة بتحترم الشفت — لو شفته خلص أو متحددش أصلاً
          // ميرجعش متاح بعد إعادة التحميل (البوابة زي دخول جديد بالظبط).
          // (v69) كابتن المشاوير ملوش شفتات — بيرجع متاح براحته.
          const role = driverRoleOf({ role: doc.role as string | null, vehicleType: doc.vehicleType as VehicleType })
          if (role === 'courier') {
            const s = (doc.shift as ShiftId) ?? 'none'
            const hours = { shift1Start: stateRef.current.admin.shift1Start ?? 12, shift1End: stateRef.current.admin.shift1End ?? 24, shift2Start: stateRef.current.admin.shift2Start ?? 15, shift2End: stateRef.current.admin.shift2End ?? 3 }
            // (v87) الفتح القسري — لو العلَم مرفوع ولسه ساري (نافذة ما
            // قبل الشفت أو الشفت النشطة)، الاستعادة بتسيبه متاح ومبتكتبش
            // أوفلاين على السيرفر. لو انتهت النسخة المغطاة، بينزل
            // أوفلاين وبيمسح العلَم. مندوب من غير شفت (none) اتفتح
            // قسري بيفضل متاح لحد ما الأدمن يقفله (تأثير نهاية الشفت
            // مبيشتغلش على none أصلاً).
            const forceOpenAt = typeof doc.shiftForceOpenAt === 'number' ? doc.shiftForceOpenAt : null
            const forceOpenHolds = forceOpenAt != null && (s === 'none' || forceOpenStillValid(s, hours, forceOpenAt, new Date()))
            if ((s === 'none' || !shiftActiveAt(s, hours, new Date())) && !forceOpenHolds) {
              online = false
              if (driverCodeIsCurrent(stateRef.current.driver)) void saveDoc('drivers', code, { online: false, onlineSince: null, ...(forceOpenAt != null ? { shiftForceOpenAt: null } : {}) })
            }
          }
        }
        update({ driver: { ...stateRef.current.driver, online, currentLat: v.lat, currentLng: v.lng, onlineSince: online ? (stateRef.current.driver.onlineSince ?? Date.now()) : null } })
      } else if (stateRef.current.driver.online) {
        update({ driver: { ...stateRef.current.driver, online: false } })
      }
      // (v83-fix) المستند ده بتاع الرقم الحالي — ملف السواق موجود.
      markDocResolved(true)
      if (!cancelled) setDriverProfileLoaded(true)
    })
    return () => {
      cancelled = true
      window.clearTimeout(loadedFallback)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.driver.code, driverRefreshKey, verifiedDriverPhone])

  // مشاركة موقع السواق إجبارية وهو متاح — من غير موقع حقيقي مفيش طلبات ولا مسافات
  // (v48) الموقع بيوصل للسيرفر فعلاً: كل 10 ثواني لمستند الرحلة الحالية
  // (عشان العميل يشوف الكابتن لايف) وكل 30 ثانية لمستند السواق (عشان خريطة
  // العملاء). قبل كده التِك كان محلي بس — والعميل كان بيشوف نقطة ثابتة.
  const lastRideLocSaveRef = useRef(0)
  const lastDriverLocSaveRef = useRef(0)
  // (v68) ساعة حية كل 30 ثانية — لفحص نهاية الشفت والأوقات المنقضية في المتابعة.
  const [nowTick, setNowTick] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30000)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // (v68) قفل اللوكيشن — قراءتين GPS فاشلتين ورا بعض وهو متاح = اللوكيشن
  // مقفول: تنبيه للكابتن والأدمن، ومفيش أوردرات جديدة لحد ما يرجع.
  const [, setLocationOff] = useState(false)
  const locationOffRef = useRef(false)
  const locFailStreakRef = useRef(0)
  const locOffAlertIdRef = useRef<string | null>(null)
  function setLocationOffFlag(v: boolean) {
    locationOffRef.current = v
    setLocationOff(v)
  }
  // (v69) كشف انقطاع النت محلياً — الكابتن الأونلاين في شفته: لو النت
  // وقع، بنسجّل بداية الانقطاع وبنكمل تسجيل GPS محلياً؛ لما النت
  // يرجع، الفترة + المسار بيترفعوا للسيرفر. الانقطاعات أقل من دقيقة
  // بتتجاهل (تذبذب شبكة عادي). التخزين المحلي بيحفظ الفترة لو
  // التطبيق اتقفل وهو أوفلاين.
  const offlineGapStartRef = useRef<number | null>(null)
  const offlineTrailRef = useRef<Array<{ lat: number; lng: number; at: number }>>([])
  const OFFLINE_GAP_KEY = 'otlobna-offline-gap'
  const OFFLINE_TRAIL_KEY = 'otlobna-offline-trail'
  function loadOfflineGapCache() {
    try {
      const rawGap = localStorage.getItem(OFFLINE_GAP_KEY)
      const rawTrail = localStorage.getItem(OFFLINE_TRAIL_KEY)
      if (rawGap) offlineGapStartRef.current = JSON.parse(rawGap) as number
      if (rawTrail) offlineTrailRef.current = JSON.parse(rawTrail) as Array<{ lat: number; lng: number; at: number }>
    } catch { /* تخزين تالف — نبدأ من جديد */ }
  }
  function markOfflineStart() {
    if (offlineGapStartRef.current != null) return
    offlineGapStartRef.current = Date.now()
    try { localStorage.setItem(OFFLINE_GAP_KEY, JSON.stringify(offlineGapStartRef.current)) } catch { /* تجاهل */ }
  }
  function bufferOfflinePosition(lat: number, lng: number, at: number) {
    if (offlineGapStartRef.current == null) return
    const trail = offlineTrailRef.current
    if (trail.length >= 300) return
    trail.push({ lat, lng, at })
    try { localStorage.setItem(OFFLINE_TRAIL_KEY, JSON.stringify(trail)) } catch { /* تجاهل */ }
  }
  function uploadOfflineGap() {
    const start = offlineGapStartRef.current
    if (start == null) return
    const end = Date.now()
    const mins = Math.round((end - start) / 60000)
    offlineGapStartRef.current = null
    const trail = offlineTrailRef.current
    offlineTrailRef.current = []
    try { localStorage.removeItem(OFFLINE_GAP_KEY); localStorage.removeItem(OFFLINE_TRAIL_KEY) } catch { /* تجاهل */ }
    if (mins < 1) return
    const me = stateRef.current.driver
    if (!driverCodeIsCurrent(me)) return
    const gap: OfflineGap = {
      id: `gap-${me.code}-${start}`,
      driverCode: me.code,
      driverName: displayDriverName(me),
      from: start,
      to: end,
      minutes: mins,
      createdAt: end,
    }
    void saveOfflineGap(gap)
    if (trail.length > 0) {
      const gd = new Date(start)
      const gapDate = `${gd.getFullYear()}-${String(gd.getMonth() + 1).padStart(2, '0')}-${String(gd.getDate()).padStart(2, '0')}`
      void saveLocationTrail({
        id: `trail-${me.code}-${start}`,
        driverCode: me.code,
        date: gapDate,
        from: start,
        to: end,
        points: trail,
        createdAt: end,
      })
    }
  }
  // (v69) مستمعو انقطاع النت — 'offline' بيسجّل بداية الفترة، و'online'
  // بيرفعها للسيرفر (لو الكابتن لسه متاح).
  useEffect(() => {
    loadOfflineGapCache()
    const onOffline = () => { if (stateRef.current.driver.online) markOfflineStart() }
    const onOnline = () => { if (stateRef.current.driver.online) uploadOfflineGap() }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!state.driver.online) return
    // (v69) رجوع الجلسة بفترة انقطاع مخزنة (التطبيق اتقفل وهو أوفلاين):
    // ارفعها لو النت شغال دلوقتي.
    loadOfflineGapCache()
    if (navigator.onLine) uploadOfflineGap()
    const tick = () => {
      navigator.geolocation?.getCurrentPosition(
        (pos) => {
          // (v68) قراءة ناجحة — صفّر عدّاد الفشل؛ ولو اللوكيشن كان
          // مقفول ورجع، اقفل التنبيه ونبّه الكابتن إنه يقدر يستقبل تاني.
          locFailStreakRef.current = 0
          if (locationOffRef.current) {
            setLocationOffFlag(false)
            if (locOffAlertIdRef.current) {
              void saveDoc('monitoringAlerts', locOffAlertIdRef.current, { resolved: true })
              locOffAlertIdRef.current = null
            }
            showNotice('اللوكيشن رجع ✅ — تقدر تستقبل أوردرات تاني')
          }
          setState((s) => ({
            ...s,
            driver: {
              ...s.driver,
              currentLat: pos.coords.latitude,
              currentLng: pos.coords.longitude,
            },
            rides: s.rides.map((r) =>
              r.status === 'matched' || r.status === 'driver_arrived' || r.status === 'on_trip'
                ? {
                    ...r,
                    driverLat: pos.coords.latitude,
                    driverLng: pos.coords.longitude,
                    driverLocAt: Date.now(),
                  }
                : r,
            ),
          }))
          // (v69) انقطاع النت — النت وقع بس الـ GPS شغال: سجّل الفترة
          // والمسار محلياً؛ لما النت يرجع، الفترة + المسار بيترفعوا.
          const tickNow = Date.now()
          if (!navigator.onLine) {
            markOfflineStart()
            bufferOfflinePosition(pos.coords.latitude, pos.coords.longitude, tickNow)
          } else if (offlineGapStartRef.current != null) {
            uploadOfflineGap()
          }
          // حفظ على السيرفر (مقيّد بالوقت) — بس لو كودي الحالي مشتق من رقمي
          // (v69) والنت شغال — وهو أوفلاين مفيش حفظ على السيرفر (الموقع
          // بيتسجل محلياً وبيترفع لما النت يرجع).
          const now = Date.now()
          const me = stateRef.current.driver
          if (!driverCodeIsCurrent(me) || !navigator.onLine) return
          const active = stateRef.current.rides.find(
            (r) => r.driverCode === me.code && ['matched', 'driver_arrived', 'on_trip'].includes(r.status),
          )
          if (active && now - lastRideLocSaveRef.current > 10000) {
            lastRideLocSaveRef.current = now
            void saveDoc('rides', active.orderNo, {
              driverLat: pos.coords.latitude,
              driverLng: pos.coords.longitude,
              driverLocAt: now,
            })
          }
          if (now - lastDriverLocSaveRef.current > 30000) {
            lastDriverLocSaveRef.current = now
            void saveDoc('drivers', me.code, {
              online: true,
              currentLat: pos.coords.latitude,
              currentLng: pos.coords.longitude,
              // (v69) نبضة الاتصال — مع كل حفظ موقع (كل 30 ثانية).
              // لو وقفت 10 دقايق، المتابعة بتعتبر الكابتن مختفي.
              lastHeartbeat: now,
            })
          }
        },
        () => {
          // (v69) النت وقع والـ GPS كمان مش راضي يقرا — سجّل بداية
          // الانقطاع (الشبكة بس اللي بتتحدد من navigator.onLine).
          if (!navigator.onLine) markOfflineStart()
          // (v68) قفل اللوكيشن — الموقع مقفول أو مفيش GPS: بنسيب آخر
          // موقع معروف زي ما هو — مفيش حركة وهمية. قراءتين فاشلتين
          // ورا بعض (10 ثواني) = اللوكيشن مقفول فعلاً: تنبيه فوري
          // للكابتن نفسه + تنبيه للأدمن/الدعم/المشرف، ومفيش أوردرات
          // جديدة لحد ما اللوكيشن يرجع (نجاح قراءة واحدة بيلغي القفل).
          locFailStreakRef.current += 1
          if (locFailStreakRef.current >= 2 && !locationOffRef.current) {
            setLocationOffFlag(true)
            const me = stateRef.current.driver
            const alertId = `locoff-${me.code}-${Date.now()}`
            locOffAlertIdRef.current = alertId
            const activeOrder = stateRef.current.restaurantOrders.find((o) => o.driverCode === me.code && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status))
            // (v69) تنبيه قفل اللوكيشن للمراقبة = مناديب توصيل بس
            // (المراقبة على المناديب؛ كابتن المشاوير بيتقفل عليه
            // استقبال الطلبات من غير تنبيه مراقبة).
            if (driverRoleOf(me) === 'courier') {
              void saveMonitoringAlert({
                id: alertId,
                driverCode: me.code,
                driverName: displayDriverName(me),
                kind: 'locationOff',
                orderId: activeOrder ? activeOrder.id : null,
                orderNo: activeOrder ? displayNoFor(activeOrder.orderNo, activeOrder.id) : null,
                message: `📍 اللوكيشن مقفول — ${displayDriverName(me)} قفل الـ GPS وهو متاح${activeOrder ? ` ومعاه طلب #${displayNoFor(activeOrder.orderNo, activeOrder.id)}` : ''}`,
                createdAt: Date.now(),
                resolved: false,
                lat: me.currentLat ?? null,
                lng: me.currentLng ?? null,
              })
            }
            showNotice('اللوكيشن مقفول — شغّله عشان تكمل شغلك 📍')
          }
        },
        { enableHighAccuracy: true },
      )
    }
    tick()
    const id = setInterval(tick, 5000)
    return () => clearInterval(id)
  }, [state.driver.online])

  // (v46) متابعة الخريطة بتتبع حالة «متاح»: رجوع الجلسة بكابتن متاح
  // أصلاً (من السيرفر) بيشغّل المتابعة، والنزول بيطفيها. السحب اليدوي
  // للخريطة بيوقف المتابعة من غير ما يغيّر الحالة دي (online ثابت).
  useEffect(() => {
    if (state.driver.online) {
      setMapFollow(true)
      setMapFollowKey((k) => k + 1)
    } else {
      setMapFollow(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.driver.online])

  function update(patch: Partial<AppState>) {
    setState((s) => ({ ...s, ...patch }))
  }

  function showNotice(msg: string) {
    // (v52) إلغاء مؤقّت التنبيه السابق قبل أي تنبيه جديد — من غيره
    // المؤقّت القديم (5 ثواني من التنبيه اللي قبله) كان بيمسح التنبيه
    // الجديد فوراً: في كونسول الدعم زر «اتوصلت ✅» بعد زرارين ورا
    // بعض («جاهز» ثم «استلم») كان بيغيّر الحالة من غير ما يبان أي
    // تنبيه، والتنبيهات اللي ورا بعض كلها كانت بتتقصّر.
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    setNotice(msg)
    noticeTimerRef.current = setTimeout(() => setNotice(''), 5000)
  }

  // ---- GPS: موقعي الحالي ----
  function useMyLocation(target: 'pickup' | 'destination') {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        const ll: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'موقعي الحالي',
        }
        if (target === 'pickup') {
          setPickup(ll)
          // «موقعي الحالي» placeholder بس — الخانة تفضل فاضية والعميل يكتب على طول
          setPickupLabel('')
        } else {
          setDestination(ll)
          setDestLabel('')
          // (v26) بعد تثبيت الـ GPS بيفتح شيت العنوان عشان يكتب
          // الشارع والعمارة والشقة والدور.
          openAddressSheet('new', '', ll)
        }
      },
      () => showNotice('مش قادر أوصل للـ GPS — حدد النقطة على الخريطة.'),
      { enableHighAccuracy: true },
    )
  }

  /** (v85) تحديد مكان العميل من الهيدر — GPS أوتوماتيك بس، من غير
   *  استمارة شارع/عمارة/شقة. التفاصيل الكاملة بتتطلب بس في خطوات
   *  تنفيذ الطلب (الشيك-أوت). لو الـGPS مش متاح أو مرفوض، بيتفتح
   *  شيت خريطة بس (دبوس + «موقعي الحالي») من غير أي حقول. */
  function detectHomeLocation() {
    const saved = state.passenger?.savedAddress
    const seed = destination ?? (saved && saved.lat != null && saved.lng != null ? { lat: saved.lat, lng: saved.lng } : null)
    if (!navigator.geolocation) {
      setHomePin(seed)
      setHomePinOpen(true)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const ll: LatLng = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'موقعي الحالي' }
        setDestination(ll)
        // الخانة تفضل فاضية للكتابة — زي «موقعي الحالي» في المشوار.
        setDestLabel('')
        showNotice('تمام — حددنا مكانك ✅')
      },
      () => {
        setHomePin(seed)
        setHomePinOpen(true)
      },
      { enableHighAccuracy: true },
    )
  }

  function onMapPick(lat: number, lng: number) {
    // (v39) اسم مقروء بدل الإحداثيات الخام — قبل كده شريط العنوان كان
    // بيعرض «30.0830, 31.1089» بعد الضغطة على الخريطة.
    const ll: LatLng = { lat, lng, label: 'نقطة محددة على الخريطة' }
    if (pickMode === 'pickup') {
      // (v49) اسم المحل المكتوب مبيتمسحش — الدبوس بيحدد المكان بس.
      // قبل كده الضغطة على الخريطة كانت بتكتب «نقطة محددة على الخريطة»
      // فوق اسم المحل اللي العميل كتبه في «طلب خاص».
      const typed = pickupLabel.trim()
      const keepLabel = typed && typed !== 'موقعي الحالي' && typed !== 'نقطة محددة على الخريطة' ? typed : ll.label
      setPickup({ ...ll, label: keepLabel })
      if (!typed) setPickupLabel(ll.label)
    } else if (pickMode === 'destination') {
      setDestination(ll)
      setDestLabel(ll.label)
      // (v26) الضغطة على الخريطة للوجهة بتفتح شيت العنوان.
      openAddressSheet('new', '', ll)
    }
  }

  /** عميل داس «بلّغني لما نبدأ» في مودال الإطلاق — نسجل رقمه في قايمة انتظار الإطلاق */
  function notifyLaunch() {
    if (!state.passenger) return
    // (v48) المعرّف هو رقم التليفون نفسه — قبل كده نفس الرقم كان بيتسجل مرات عديدة.
    void saveDoc('launchWaitlist', state.passenger.phone, {
      phone: state.passenger.phone,
      name: state.passenger.name,
      createdAt: Date.now(),
    })
    setLaunchGate(false)
    showNotice('تمام، هنبعتلك أول ما نبدأ ✅')
  }

  // ---- طلب رحلة ----
  /** (v29) إنشاء مشوار/دليفري — إصلاح «الطلب مبيتنفذش غير بعد 3–4 دوسات»:
   *  (1) زرار الـ busy بيتقفل من أول لحظة قبل أي انتظار — قبل كده كان
   *  بيتقفل بعد قراءة الإطلاق من السيرفر، فالدوسات أثناء القراءة كانت
   *  بتعمل سلاسل متوازية (كل واحدة برقم طلب لوحدها).
   *  (2) حارس requestInFlightRef بيمنع أي محاولة تانية أصلاً.
   *  (3) قراءة الإطلاق بالنسخة اللي بتفرّق بين «مش شغالة» و«القراءة
   *  فشلت»: الفشل بيستخدم آخر حالة معروفة، ولو مفيش حالة معروفة
   *  بيظهر تنبيه واضح بدل مودال «لسه ما اشتغلناش» الغلط.
   *  (4) أي خطأ في المسار كله بيتقبض وبيظهر تنبيه عربي — الطلب مبيموتش
   *  في صمت أبداً. */
  async function requestRide() {
    if (requestInFlightRef.current) return
    requestInFlightRef.current = true
    setRequestBusy(true)
    try {
      if (!state.passenger) {
        showNotice('سجل برقم تليفونك الأول.')
        return
      }
      // بوابة الإطلاق (v44): الخدمة لسه ما اشتغلتش — بنجمع سواقين الأول.
      // بنقرا العلم من السيرفر في كل مرة قبل إنشاء الطلب، فلو الأدمن شغّل
      // الخدمة الطلب يمشي فوراً من غير تحديث للتطبيق.
      const checked = await loadLaunchChecked()
      if (checked.readOk) {
        setLaunch((l) => ({ ...l, launched: checked.launched }))
        if (!checked.launched) {
          setLaunchGate(true)
          return
        }
      } else if (!launch.launched) {
        // القراءة فشلت ومفيش حالة موثوقة معروفة — دي مش «مش شغالة»،
        // دي «مش عارفين»؛ تنبيه واضح بدل مودال الإطلاق الغلط.
        showNotice('مقدرناش نتأكد من حالة الخدمة — اتأكد من النت وحاول تاني.')
        return
      }
      // لو العميل كتب اسم المكان بس من غير ما يحدده على الخريطة، نجيب إحداثياته بالبحث
      let from = pickup
      let to = destination
      if (!from && pickupLabel.trim()) {
        from = await resolvePlace(pickupLabel.trim())
        if (from) setPickup(from)
      }
      if (!to && destLabel.trim()) {
        to = await resolvePlace(destLabel.trim())
        if (to) setDestination(to)
      }
      if (!from || !to) {
        showNotice(serviceKind === 'delivery' ? 'حدد مكان المحل (هتجيب منه إيه) وعنوان التوصيل الأول.' : 'حدد نقطة الركوب والوجهة الأول — اكتب اسم المكان أو حدّده على الخريطة.')
        return
      }
      // (v48) رقم الطلب من عدّاد السيرفر — قبل كده كان عدّاد محلي يبدأ من 1000
      // على كل جهاز، فأول رحلة لكل راكب كانت #1001 وبتتكتب فوق رحلة راكب تاني.
      const orderNum = await nextOrderNumber()
      const ride: Ride = {
        orderNo: orderNum,
        passengerCode: state.passenger.code,
        passengerName: state.passenger.name,
        passengerPhone: state.passenger.phone,
        passengerRating: state.passenger.ratingAvg,
        pickup: from,
        destination: to,
        // (v26) تفاصيل عنوان الوجهة من شيت العنوان — فاضي = null.
        destBuilding: addrBuilding.trim() || null,
        destApartment: addrApartment.trim() || null,
        destFloor: addrFloor.trim() || null,
        destLandmark: addrLandmark.trim() || null,
      // (v8) الدليفري سعره محسوب بالمسافة (15 + 5 لكل كم) مش عداد تفاوضي —
      // المشاوير بتاخد سعر العداد زي ما هو.
      fare: serviceKind === 'delivery' ? deliveryFare : fare,
      serviceKind,
      vehicleType: serviceKind === 'ride_tuktuk' ? 'tuk-tuk' : 'motorcycle',
      deliveryNote: serviceKind === 'delivery' ? deliveryNote.trim() || null : null,
      restaurantId: null,
      restaurantName: null,
      status: 'searching',
      driverCode: null,
      driverName: null,
      driverPhone: null,
      driverLat: null,
      driverLng: null,
      driverLocAt: null,
      offers: [],
      createdAt: Date.now(),
      acceptedAt: null,
      arrivedAt: null,
      completedAt: null,
      cancelledAt: null,
      cancelReason: null,
      cancelledBy: null,
      passengerPhotoUrl: state.passenger?.photoUrl ?? null,
      driverPhotoUrl: null,
      passengerRatingForDriver: null,
      driverRatingForPassenger: null,
    }
    update({ rides: [...state.rides, ride] })
    void saveDoc('rides', ride.orderNo, ride as unknown as Record<string, unknown>)
    showNotice(`طلبك ${ride.orderNo} اتبعت للسواقين القريبين.`)
    } catch {
      showNotice('حصلت مشكلة أثناء إرسال الطلب — اتأكد من النت وحاول تاني.')
    } finally {
      requestInFlightRef.current = false
      setRequestBusy(false)
    }
  }

  function acceptOffer(ride: Ride, offer: Offer) {
    // (v48) تحقق ملكية وحالة: الرحلة دي بتاعتي أنا، ولسه مستنية عروض،
    // والعرض ده مبعوت على نفس الرحلة — قبل كده أي حد كان يقدر يقبل عرض على رحلة غيره.
    if (ride.passengerPhone !== state.passenger?.phone) return
    if (ride.status !== 'searching') return
    if (offer.rideId !== ride.orderNo) return
    const updated: Ride = {
      ...ride,
      status: 'matched',
      // السعر المتفق عليه هو سعر العرض اللي اختاره العميل (مش سعره الأصلي)
      fare: offer.price,
      driverCode: offer.driverCode,
      driverName: offer.driverName,
      driverPhone: offer.driverPhone,
      // (v48) موقع الكابتن الحقيقي من العرض نفسه — قبل كده كان موقع مزيف
      // ثابت (+0.012 شمال نقطة الركوب) ومبيتحركش أبداً.
      driverLat: offer.driverLat ?? ride.pickup.lat,
      driverLng: offer.driverLng ?? ride.pickup.lng,
      driverLocAt: Date.now(),
      acceptedAt: Date.now(),
      driverPhotoUrl: offer.driverPhotoUrl ?? null,
    }
    update({ rides: state.rides.map((r) => (r.orderNo === ride.orderNo ? updated : r)) })
    void saveDoc('rides', ride.orderNo, updated as unknown as Record<string, unknown>)
    showNotice(`${driverTitle({ name: offer.driverName, phone: offer.driverPhone })} في الطريق إليك.`)
  }

  /** السواق يبعت عرض بسعره (مفاوضة) — السعر اللي يكتبه هو عرضه للعميل. */
  async function sendDriverOffer(ride: Ride, price: number) {
    // (v48) العرض بيتأكد من السيرفر طازج قبل الإرسال: الرحلة لسه مستنية
    // عروض ولسه مفيهاش كابتن — القايمة المحلية ممكن تكون قديمة (رحلة اتاخدت
    // من سواق تاني)، والعرض على رحلة متاخدة كان بيرجّع حالتها searching تاني.
    // ولو السواق وصل حد المديونية أو مش متاح، مفيش عروض أصلاً.
    if (isDebtBlocked(state.driver.debt)) {
      showNotice('وصلت لحد المديونية — سدّد الأول عشان تبعت عروض.')
      return
    }
    if (!state.driver.online) {
      showNotice('لازم تبقى متاح (الزرار الأخضر) عشان تبعت عروض.')
      return
    }
    // (v48) معاك طلب معلّق إرجاعه — رجّع الأكل للمطعم الأول قبل ما تبعت عروض جديدة.
    if (myPendingReturnOrder) {
      showNotice('رجّع الطلب اللي معاك للمطعم الأول ↩️ — وبعدها تقدر تاخد طلبات جديدة')
      return
    }
    if (ride.status !== 'searching') return
    const fresh = await loadDoc('rides', ride.orderNo)
    if (fresh && (fresh.status !== 'searching' || (fresh.driverCode as string | null))) {
      showNotice('الرحلة دي اتاخدت خلاص — شوف الطلبات المتاحة.')
      return
    }
    const offer: Offer = {
      id: `${ride.orderNo}-${state.driver.code}`,
      rideId: ride.orderNo,
      driverCode: state.driver.code,
      driverName: displayDriverName(state.driver),
      driverPhone: state.driver.phone,
      driverRating: state.driver.ratingAvg,
      driverPhotoUrl: state.driver.photoUrl ?? null,
      driverLat: state.driver.currentLat ?? null,
      driverLng: state.driver.currentLng ?? null,
      price,
      etaMinutes: 5,
      plate: state.driver.plate,
      color: state.driver.color,
      model: state.driver.model,
      vehicleType: state.driver.vehicleType || 'tuk-tuk',
    }
    const updatedRide: Ride = { ...ride, offers: [...ride.offers.filter((o) => o.driverCode !== state.driver.code), offer] }
    update({ rides: state.rides.map((x) => x.orderNo === ride.orderNo ? updatedRide : x) })
    void saveDoc('rides', ride.orderNo, updatedRide as unknown as Record<string, unknown>)
    showNotice(price === ride.fare ? 'قبلت بالسعر — عرضك اتبعت للعميل.' : `عرضك (${money(price)}) اتبعت للعميل.`)
  }

  /** العميل يحدّث سعره المقترح وهو مستني عروض (يرفعه عشان يجذب سواقين). */
  function updatePassengerFare(ride: Ride, newFare: number) {
    // (v48) السعر بيتغير لرحلتي أنا بس وهي لسه مستنية عروض.
    if (ride.passengerPhone !== state.passenger?.phone) return
    if (ride.status !== 'searching') return
    const updated: Ride = { ...ride, fare: newFare }
    update({ rides: state.rides.map((r) => (r.orderNo === ride.orderNo ? updated : r)) })
    void saveDoc('rides', ride.orderNo, updated as unknown as Record<string, unknown>)
    showNotice(`سعرك المقترح بقى ${money(newFare)} — السواقين هيشوفوه.`)
  }

  /** إلغاء رحلة مع سبب — السبب بيظهر للطرف التاني وفي السجل. */
  // ---- مكالمات صوتية VoIP (v52) ----
  /** ينهي المكالمة محلياً ويمسح حالتها — من غير كتابة على السيرفر */
  function clearCallLocal() {
    voiceCallRef.current?.closeLocal()
    voiceCallRef.current = null
    callRideRef.current = null
    incomingCallRef.current = null
    setCallUi(null)
    setIncomingCall(null)
  }

  /** أحداث المكالمة من مدير WebRTC — اتصال، انتهاء، أو خطأ */
  function handleCallEvent(e: VoiceCallEvent) {
    if (e.type === 'connected') {
      setCallUi((s) => (s ? { ...s, status: 'active' } : s))
      return
    }
    if (e.type === 'ended') {
      clearCallLocal()
      if (e.reason === 'declined') showNotice('الطرف التاني رفض المكالمة.')
      else if (e.reason === 'no-answer') showNotice('محدش رد على المكالمة.')
      else showNotice('المكالمة انتهت.')
      return
    }
    if (e.type === 'error') {
      clearCallLocal()
      showNotice(e.message)
    }
  }

  /** بدء مكالمة صوتية من الرحلة النشطة — المتصل (راكب أو كابتن) */
  async function startVoiceCall(ride: Ride, myRole: 'passenger' | 'driver') {
    if (callUi || voiceCallRef.current) return // مكالمة شغالة أصلاً
    const peerName = myRole === 'passenger' ? driverTitle({ name: ride.driverName, phone: ride.driverPhone }) : ride.passengerName
    const myName = myRole === 'passenger' ? (state.passenger?.name ?? 'عميل') : displayDriverName(state.driver)
    const vc = new VoiceCall(ride.orderNo, myRole, { onEvent: handleCallEvent })
    voiceCallRef.current = vc
    callRideRef.current = ride.orderNo
    try {
      await vc.start(myName)
      setCallUi({ rideId: ride.orderNo, status: 'outgoing', peerName, muted: false, speakerOn: false, seconds: 0 })
    } catch (err) {
      voiceCallRef.current = null
      callRideRef.current = null
      showNotice(err instanceof Error ? err.message : 'مقدرناش نبدأ المكالمة — حاول تاني.')
    }
  }

  /** قبول مكالمة واردة — بيبني الاتصال وبيقلب الحالة active */
  async function acceptIncomingCall() {
    const doc = incomingCall
    if (!doc) return
    const myRole: 'passenger' | 'driver' = appRole === 'driver' ? 'driver' : 'passenger'
    const peerName = doc.callerName || (myRole === 'passenger' ? 'الكابتن' : 'العميل')
    const vc = new VoiceCall(doc.rideId, myRole, { onEvent: handleCallEvent })
    voiceCallRef.current = vc
    callRideRef.current = doc.rideId
    incomingCallRef.current = null
    setIncomingCall(null)
    try {
      await vc.accept(doc)
      setCallUi({ rideId: doc.rideId, status: 'active', peerName, muted: false, speakerOn: false, seconds: 0 })
    } catch (err) {
      voiceCallRef.current = null
      callRideRef.current = null
      // بلّغ المتصل إن المكالمة اتلغت (عشان مودال الرنين يختفي عنده)
      void updateCallDoc(doc.rideId, { status: 'ended' })
      showNotice(err instanceof Error ? err.message : 'مقدرناش نقبل المكالمة — حاول تاني.')
    }
  }

  /** رفض مكالمة واردة — بيبلّغ المتصل وبيخفي المودال */
  function declineIncomingCall() {
    const doc = incomingCall
    incomingCallRef.current = null
    setIncomingCall(null)
    if (!doc) return
    void updateCallDoc(doc.rideId, { status: 'declined' })
  }

  /** إنهاء المكالمة من طرفي — بيبلّغ الطرف التاني وبيقفل محلياً */
  async function endVoiceCall() {
    const vc = voiceCallRef.current
    voiceCallRef.current = null
    callRideRef.current = null
    incomingCallRef.current = null
    setCallUi(null)
    setIncomingCall(null)
    if (vc) await vc.end()
  }

  /** كتم/إلغاء كتم الميكروفون أثناء المكالمة */
  function toggleCallMute() {
    const vc = voiceCallRef.current
    if (!vc) return
    const muted = vc.toggleMute()
    setCallUi((s) => (s ? { ...s, muted } : s))
  }

  /** تبديل السماعة الخارجية — على أندرويد الويب مش بيدعمها،
   *  فلو فشل التبديل بنوضّح للمستخدم إن الصوت من سماعة المكالمات */
  async function toggleCallSpeaker() {
    const vc = voiceCallRef.current
    if (!vc) return
    const next = !(callUiRef.current?.speakerOn ?? false)
    const ok = await vc.setSpeaker(next)
    if (!ok) {
      showNotice('مقدرناش نبدّل السماعة من هنا — الصوت هيطلع من سماعة المكالمات.')
      return
    }
    setCallUi((s) => (s ? { ...s, speakerOn: next } : s))
  }

  /** وقت المكالمة بصيغة دقيقة:ثانية */
  function fmtCallTime(totalSeconds: number): string {
    const m = Math.floor(totalSeconds / 60)
    const s = totalSeconds % 60
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  function cancelRide(orderNo: string, reason: string, by: 'driver' | 'passenger') {
    const ride = state.rides.find((r) => r.orderNo === orderNo)
    if (!ride) return
    // (v48) الإلغاء لطرف في الرحلة بس، ورحلة لسه شغالة — رحلة مكتملة أو
    // ملغاة مينفعش تتلغي تاني (والعمولة بتاعتها مبتتعكسش لو اتلغت بعد الإنهاء).
    if (by === 'passenger' && ride.passengerPhone !== state.passenger?.phone) return
    if (by === 'driver' && ride.driverCode !== state.driver.code) return
    if (!['searching', 'matched', 'driver_arrived'].includes(ride.status)) return
    // (v49) وقت الإلغاء — عشان الملغاة تظهر في فترة الإلغاء في المحفظة
    const next: Ride = { ...ride, status: 'cancelled', cancelReason: reason, cancelledBy: by, cancelledAt: Date.now() }
    update({ rides: state.rides.map((r) => (r.orderNo === orderNo ? next : r)) })
    void saveDoc('rides', orderNo, next as unknown as Record<string, unknown>)
    setCancelTarget(null)
    setCancelReason('')
    setCancelReasonOther('')
    showNotice('الرحلة اتلغت.')
  }

  function setRideStatus(orderNo: string, status: Ride['status']) {
    const ride = state.rides.find((r) => r.orderNo === orderNo)
    if (!ride) return
    // (v48) تغيير الحالة للكابتن بتاع الرحلة بس، وبالترتيب الصحيح بس —
    // قبل كده أي إنهاء مكرر كان بيخصم العمولة تاني، وإنهاء رحلة
    // لسه ما بدأتش كان بيخصم عمولة على رحلة لم تتم.
    if (ride.driverCode !== state.driver.code) return
    if (ride.status === 'completed' || ride.status === 'cancelled') return
    const allowed: Record<string, string[]> = {
      driver_arrived: ['matched'],
      on_trip: ['driver_arrived'],
      completed: ['on_trip'],
    }
    if (!allowed[status]?.includes(ride.status)) return
    const next: Ride = { ...ride, status }
    if (status === 'driver_arrived' && !next.arrivedAt) next.arrivedAt = Date.now()
    if (status === 'completed' && !next.completedAt) next.completedAt = Date.now()
    const rides = state.rides.map((r) => (r.orderNo === orderNo ? next : r))
    // (v69) التسوية حسب الدور — كابتن المشاوير: عمولة 10% من الأجرة
    // بتتسجل مديونية (والكابتن بيحتفظ بالباقي كمكسب). مندوب التوصيل
    // (دفاعياً بس — مبياخدش مشاوير أصلاً): الأجرة كاملة مستحقة للإدارة.
    let driver = state.driver
    if (status === 'completed') {
      const fare = Math.round((ride.fare ?? 0) * 100) / 100
      if (myRole === 'courier') {
        driver = {
          ...driver,
          owedToAdmin: Math.round(((driver.owedToAdmin ?? 0) + fare) * 100) / 100,
        }
        // (v48) الخصم النهائي في معاملة ذرّية من أحدث قراءة على السيرفر —
        // إنهاء مكرر من جهازين مبيزودش المستحق مرتين. النتيجة بتصحح
        // المحلي بعد ما توصل.
        void applySettlementTx(driver.code, fare).then((res) => {
          if (res.ok && res.owedToAdmin !== undefined) {
            update({ driver: { ...stateRef.current.driver, owedToAdmin: res.owedToAdmin } })
          } else if (driverCodeIsCurrent(driver)) {
            // مفيش نت — الحساب المحلي يتحفظ كأفضل جهد (نفس سلوك قبل كده)
            void saveDoc('drivers', driver.code, { owedToAdmin: driver.owedToAdmin })
          }
        })
      } else {
        const commission = commissionFor(fare, state.admin.rideCommissionRate)
        driver = {
          ...driver,
          debt: Math.round(((driver.debt ?? 0) + commission) * 100) / 100,
        }
        void applyCommissionTx(driver.code, commission).then((res) => {
          if (res.ok) {
            update({ driver: { ...stateRef.current.driver, debt: res.debt ?? stateRef.current.driver.debt, balance: res.balance ?? stateRef.current.driver.balance } })
          } else if (driverCodeIsCurrent(driver)) {
            // مفيش نت — الحساب المحلي يتحفظ كأفضل جهد (نفس سلوك قبل كده)
            void saveDoc('drivers', driver.code, { debt: driver.debt })
          }
        })
      }
    }
    update({ rides, driver })
    void saveDoc('rides', orderNo, next as unknown as Record<string, unknown>)
  }

  function submitRating(orderNo: string, by: 'passenger' | 'driver', value: number) {
    const ride = state.rides.find((r) => r.orderNo === orderNo)
    if (!ride) return
    // منع التقييم مرتين لنفس الرحلة — كل ضغطة كانت بتزود العداد وتخرب المتوسط
    if (by === 'passenger' && ride.passengerRatingForDriver != null) {
      showNotice('تقييمك للكابتن اتسجل قبل كده.')
      return
    }
    if (by === 'driver' && ride.driverRatingForPassenger != null) {
      showNotice('تقييمك للعميل اتسجل قبل كده.')
      return
    }
    const updated: Ride = by === 'passenger'
      ? { ...ride, passengerRatingForDriver: value }
      : { ...ride, driverRatingForPassenger: value }
    update({ rides: state.rides.map((r) => (r.orderNo === orderNo ? updated : r)) })
    // (v48) التقييم في معاملة ذرّية على السيرفر: التقييم لنفس الرحلة مرة
    // واحدة بس (الحارس جوّه المعاملة)، والمتوسط والعداد من أحدث قراءة —
    // تقييمان متزامنان لنفس السواق مبيضيّعوش بعض.
    void applyRatingTx(orderNo, by, value).then((res) => {
      if (res.ok) {
        if (by === 'passenger' && stateRef.current.driver.code === ride.driverCode && res.ratingAvg !== undefined && res.ratingCount !== undefined) {
          update({ driver: { ...stateRef.current.driver, ratingAvg: res.ratingAvg, ratingCount: res.ratingCount } })
        }
        if (by === 'driver' && stateRef.current.passenger?.phone === ride.passengerPhone && res.ratingAvg !== undefined && res.ratingCount !== undefined) {
          update({ passenger: { ...stateRef.current.passenger, ratingAvg: res.ratingAvg, ratingCount: res.ratingCount } })
        }
        showNotice('شكراً! تقييمك اتسجل.')
        // (v38) النجوم بتتصفر بعد التقييم عشان قيمتها القديمة
        // متظهرش جاهزة في تقييم رحلة تانية.
        setRateDriver(0)
        setRatePassenger(0)
        return
      }
      // فشل (اتقيّم قبل كده من جهاز تاني، أو مفيش نت) — نرجّع التقييم المحلي
      // زي ما كان، والسيرفر هو الصح.
      update({ rides: stateRef.current.rides.map((r) => (r.orderNo === orderNo ? ride : r)) })
      showNotice(res.reason === 'already-rated' ? 'التقييم ده اتسجل قبل كده.' : 'مقدرناش نسجّل التقييم — تأكد من النت وحاول تاني.')
    })
  }

  // ---- OTP حقيقي — Firebase Phone Auth (الكود يوصل SMS، مش بيظهر هنا) ----
  async function requestOtp() {
    const phone = regPhone.trim()
    if (phone.length < 10) {
      showNotice('اكتب رقم تليفون صحيح (11 رقم).')
      return
    }
    setOtpBusy(true)
    // رد فوري للمستخدم عشان يعرف إن الضغطة اتسجلت
    showNotice('جارٍ إرسال الكود…')
    try {
      const res = await sendOtpCode(phone)
      if (!res.ok) {
        showNotice(res.message)
        return
      }
      // تحقق فوري (أندرويد): الرقم اتأكد من غير SMS — كمّل التسجيل على طول
      if (res.autoVerified) {
        void finishAuth()
        showNotice(res.message)
        return
      }
      setOtpSent(true)
      showNotice(res.message)
    } catch (e) {
      // أي خطأ غير متوقع لازم يظهر للمستخدم بدل ما الزرار يسكت خالص
      console.warn('requestOtp failed:', e)
      const code =
        typeof e === 'object' && e !== null && 'code' in e
          ? String((e as { code: unknown }).code)
          : ''
      const msg =
        typeof e === 'object' && e !== null && 'message' in e
          ? String((e as { message: unknown }).message)
          : ''
      // بنعرض نص الخطأ نفسه عشان نعرف السبب الحقيقي من لقطة الشاشة
      showNotice(
        msg
          ? `مشكلة أثناء إرسال الكود: ${msg.slice(0, 220)}`
          : code
            ? `حصلت مشكلة غير متوقعة أثناء إرسال الكود — حاول تاني. (كود الخطأ: ${code})`
            : 'حصلت مشكلة غير متوقعة أثناء إرسال الكود — حاول تاني.',
      )
    } finally {
      setOtpBusy(false)
    }
  }

  /** يكمل الدخول بعد تأكيد الرقم — للسواق والعميل (يستخدمه تأكيد الكود والتحقق الفوري). */
  /** (v39) يسجّل معرّف الجهاز + آخر IP على مستند الحساب — من غير
   *  انتظار (الكتابة في الخلفية، والدخول مبيستناهاش). الجهاز هو
   *  قفل عروض أول طلب؛ والـ IP إشارة مساعدة للأدمن بس. */
  async function recordDeviceAndIp(collectionName: 'passengers' | 'drivers', docId: string) {
    try {
      const deviceId = await getDeviceId()
      const ip = await fetchMyRegisterIp()
      await saveDoc(collectionName, docId, {
        deviceIds: arrayUnion(deviceId),
        ...(ip ? { lastRegisterIp: ip } : {}),
      })
    } catch {
      /* تجاهل — الدخول نفسه ميتأثرش */
    }
  }

  async function finishAuth() {
    // (v48) الرقم بيتطبَّع E.164 الأول (+20155...) — قبل كده نفس الرقم بصيغ
    // مختلفة (0155/+20155) كان بياخد كود سواق مختلف وملف جديد فارغ،
    // ومحفظته وتقييماته بتتهجر في الملف القديم.
    const rawPhone = regPhone.trim()
    const phone = toE164Phone(rawPhone) ?? rawPhone
    const authRole: 'passenger' | 'driver' = appRole ?? 'passenger'
    // (v38) توثيق جديد برقم مختلف بيمسح توثيق الدور التاني — رقمين
    // مختلفين مينفعش يفضلوا في نفس الجلسة.
    saveVerifiedPhones(sameIdentityPhones(verifiedPhones, authRole, phone))
    // (v40) تثبيت هوية السواق فوراً قبل قراءات السيرفر — الشاشة
    // الرئيسية بتظهر أول ما الرقم يتوثّق (isVerified)، وقبل كده
    // الملف المحلي الافتراضي (كود D-1001 + توكتوك) كان بيتعرض لحد
    // ما قراءة السيرفر تخلص. التثبيت هنا بيحط الرقم والكود الصح بس،
    // وباقي البيانات (الاسم والمركبة والتقييم) بتيجي من قراءة السيرفر
    // بعدها زي ما هي.
    if (authRole === 'driver') update({ driver: { ...state.driver, phone, code: driverCodeForPhone(phone) } })
    // (v36) دخول جديد = الكونسول هو الوجهة الافتراضية لرقم الدعم — أي
    // «تصفّح كعميل» من جلسة قديمة مينفعش يفضل شغال بعد تسجيل الدخول.
    setSupportAsCustomer(false)
    // (v39) قراءة مرة واحدة لقايمة الدعم فوراً بعد التوثيق — الهبوط على
    // الكونسول مبيعتمدش على توقيت الاشتراك الحي: قبل كده رقم دعم دخل
    // من مسار «أنا عميل» كان بيتعامل كعميل عادي (C-2197) لأن القايمة
    // لسه موصلتش وقت أول رسمة بعد الدخول.
    const supportList = await loadSupportPhones()
    setSupportPhones(supportList)
    setSupportPhonesReady(true)
    // (v87-fix-2) نفس القراءة الفورية لقايمة المتابعة — قبل كده الهبوط
    // على لوحة المتابعة كان بيعتمد على الاشتراك الحي بس، وfinishAuth
    // نفسه كان بيحط vehiclePick لأي رقم من غير ملف سواق (ما عدا الدعم)،
    // فموظف المتابعة كان بيتحبس في «تسجيل كابتن جديد» قبل ما القايمة توصل.
    const monitoringList = await loadMonitoringPhones()
    setMonitoringPhones(monitoringList)
    setMonitoringPhonesReady(true)
    if (authRole === 'passenger') {
      const prev = state.passenger
      const samePhone = prev?.phone === phone
      // لو مفيش بيانات محلية (إعادة تثبيت)، اقرأ نسخة السيرفر الأول
      // قبل ما تكتب فوقها — عشان الاسم والصورة والتقييم ميرجعوش صفر.
      // (v48) بنجرّب المفتاح المطبَّع الأول، ولو مش موجود بنجرّب المفتاح
      // الخام القديم وبنرحّل المستند للمفتاح المطبَّع.
      // (v34) نفس قاعدة السواق: قراءة فاشلة متتفسّرش «عميل جديد» —
      // الملف الافتراضي (اسم «عميل» + عنوان محفوظ فاضي) كان هيتكتب
      // فوق ملف العميل الحقيقي على السيرفر.
      // (v36) نسخة السيرفر بتتقرأ كمان لما الرقم مختلف عن الملف المحلي
      // — قبل كده وجود أي ملف محلي كان بيمنع قراءة السيرفر أصلاً،
      // وبيانات الرقم القديم (اسم/صورة/عنوان/تاريخ) كانت بتتسجّل
      // للرقم الجديد على السيرفر.
      let server: Record<string, unknown> | null = null
      let migratedFromRaw = false
      if (!samePhone) {
        const checked = await loadDocChecked('passengers', phone)
        if (!checked.ok) {
          showNotice('مقدرناش نقرأ ملفك من السيرفر — اتأكد من النت وحاول تسجّل تاني.')
          return
        }
        server = checked.doc
        if (!server && rawPhone !== phone) {
          const rawChecked = await loadDocChecked('passengers', rawPhone)
          if (!rawChecked.ok) {
            showNotice('مقدرناش نقرأ ملفك من السيرفر — اتأكد من النت وحاول تسجّل تاني.')
            return
          }
          server = rawChecked.doc
          migratedFromRaw = !!server
        }
      }
      // (v36) بيانات الملف المحلي بتتستخدم بس لو الرقم هو نفسه — رقم
      // جديد بياخد بياناته من السيرفر بس (أو افتراضي لو أول مرة).
      const profile = {
        name: samePhone ? (prev?.name || (server?.name as string) || 'عميل') : ((server?.name as string) || 'عميل'),
        phone,
        code: clientCodeForPhone(phone),
        phoneVerified: true,
        photoUrl: samePhone ? (prev?.photoUrl ?? (server?.photoUrl as string | null) ?? null) : ((server?.photoUrl as string | null) ?? null),
        ratingAvg: samePhone ? (prev?.ratingAvg ?? 0) : (server?.ratingAvg as number) ?? 0,
        ratingCount: samePhone ? (prev?.ratingCount ?? 0) : (server?.ratingCount as number) ?? 0,
        // تاريخ التسجيل: لو راجع (سيرفر موجود) من غير تاريخ يفضل 0 (قديم)؛ لو أول مرة يتحط دلوقتي
        createdAt: samePhone ? (prev?.createdAt ?? (server ? ((server.createdAt as number) ?? 0) : Date.now())) : (server ? ((server.createdAt as number) ?? 0) : Date.now()),
        // (v26) العنوان المحفوظ — المحلي أولاً، وبعدين نسخة السيرفر.
        savedAddress: samePhone ? (prev?.savedAddress ?? normalizeSavedAddress(server?.savedAddress) ?? null) : (normalizeSavedAddress(server?.savedAddress) ?? null),
      }
      update({ passenger: profile })
      // (v50) الدخول بنفس الرقم ميكتبش العنوان المحفوظ على السيرفر —
      // نسخة الجهاز ممكن تبقى قديمة (من قبل ما العنوان يتعدّل من جهاز
      // أو تبويب تاني)، والكتابة دي كانت بتمسح العنوان الجديد من
      // السيرفر. السيرفر هو مصدر العنوان، والاستعادة بتجيبه منه.
      const { savedAddress: _omitStaleSavedAddress, ...profileWithoutSavedAddress } = profile
      void saveDoc('passengers', phone, samePhone ? profileWithoutSavedAddress : profile)
      void recordDeviceAndIp('passengers', phone)
      if (migratedFromRaw) void deleteDocById('passengers', rawPhone)
      // (v40) رقم موظف دعم داخل من مسار «أنا عميل» بيهبط في الكونسول،
      // فالترحيب لازم يخاطبه كموظف دعم مش كعميل («أهلاً عميل!» كانت
      // صياغة مضللة).
      if (supportList.includes(phone)) showNotice('أهلاً بيك في كونسول الدعم 🎧 — دخول موظف دعم.')
      else showNotice(`أهلاً ${profile.name}! رقمك اتأكد وكودك ${profile.code}.`)
    } else {
      // v48: الكود من رقم الهاتف نفسه (D- + الأرقام) — مستحيل يتصادم.
      // (v47 كان هاش من 10,000 قيمة بس — مع 100 سواق احتمال التصادم ~39%
      // ويرجع نفس خلل D-1001 بالظبط)
      const code = driverCodeForPhone(phone)
      // (v34) قراءة مفرّقة: لو القراءة نفسها فشلت (نت/صلاحيات) منوقفش
      // ونبني ملف افتراضي — loadDoc بيرجع null في الفشل زي «مش موجود»،
      // والملف الافتراضي (توكتوك + متوقف) كان بيتكتب فوق ملف السواق
      // الحقيقي على السيرفر وبيقلب مركبته وحالته.
      const checked = await loadDocChecked('drivers', code)
      if (!checked.ok) {
        showNotice('مقدرناش نقرأ ملفك من السيرفر — اتأكد من النت وحاول تسجّل تاني.')
        return
      }
      // لو السواق ده مسجل قبل كده بنفس الرقم (إعادة تثبيت)، رجّع ملفه هو بس
      const server = checked.doc
      const ownDoc = server && (server.phone as string) === phone ? server : null
      // ترحيل من كود قديم (D-1001 أو هاش v47): لو المستند القديم بتاع رقمي،
      // انقل بياناته للكود الجديد وامسح القديم.
      let migrated: Record<string, unknown> | null = null
      if (!ownDoc) {
        const oldCode = state.driver.code
        if (oldCode && oldCode !== code) {
          const oldChecked = await loadDocChecked('drivers', oldCode)
          if (!oldChecked.ok) {
            showNotice('مقدرناش نقرأ ملفك القديم من السيرفر — اتأكد من النت وحاول تاني.')
            return
          }
          const oldDoc = oldChecked.doc
          if (oldDoc && (oldDoc.phone as string) === phone) {
            migrated = oldDoc
            void deleteDocById('drivers', oldCode)
          }
        }
      }
      const src = ownDoc ?? migrated
      // (v14) كابتن جديد لسه مسجلش = يقدر يختار مركبته مرة واحدة في الملف الشخصي.
      setVehiclePickable(!src)
      if (!src && !supportList.includes(phone) && !monitoringList.includes(phone)) {
        // (v83) كابتن جديد من غير ملف: الأول نشوف طلب تسجيله — معلق
        // يبقى شاشة الانتظار، ومرفوض يبقى شاشة الرفض مع السبب وإعادة
        // التقديم، ومتوافق من غير ملف (خلل جزئي نادر) يتعمله الملف
        // من بيانات الطلب، ومن غير طلب خالص يبدأ فلو التسجيل
        // (اختيار المركبة أولاً — التسجيل الذاتي = كابتن مشاوير بس،
        // الدور ثابت؛ مندوب المطاعم تعيين من الأدمن/المتابعة بس
        // أو بطلب انضمام من الملف الشخصي).
        // رقم الدعم مستثنى (موظف مش سواق — بيدخل الكونسول).
        const appChecked = await loadDocChecked('captainApplications', phone)
        if (!appChecked.ok) {
          showNotice('مقدرناش نقرأ طلب تسجيلك من السيرفر — اتأكد من النت وحاول تسجّل تاني.')
          return
        }
        const myApp = appChecked.doc ? normalizeCaptainApplication(phone, appChecked.doc) : null
        setHasDriverDoc(false)
        // (v83-fix) اتحسم: الرقم ده ملوش ملف سواق في الجلسة دي.
        setDriverDocResolvedForPhone(phone)
        if (myApp?.status === 'pending' || myApp?.status === 'rejected') {
          setMyCaptainApplication(myApp)
          setDriverProfileLoaded(true)
          update({ driver: { ...defaultDriver(), phone, code, createdAt: Date.now() } })
        } else if (myApp?.status === 'approved') {
          // (v83) الطلب اتوافق عليه بس ملف السواق مش موجود (الموافقة
          // اتحفظت والملف متحفظش) — نعمل الملف من بيانات الطلب وصوره.
          const photos = await loadCaptainApplicationPhotos(phone)
          const driver = driverFromCaptainApplication(myApp, photos)
          setMyCaptainApplication(myApp)
          setHasDriverDoc(true)
          setDriverDocResolvedForPhone(phone)
          setVehiclePick(null)
          setCaptainRegFormOpen(false)
          update({ driver })
          setDriverProfileLoaded(true)
          void saveDoc('drivers', driver.code, driver as unknown as Record<string, unknown>)
          void recordDeviceAndIp('drivers', driver.code)
          showNotice('طلبك اتقبل — أهلاً بيك يا كابتن! 🎉')
        } else {
          setHasDriverDoc(false)
          setDriverDocResolvedForPhone(phone)
          setVehiclePick({ vehicle: null })
          setDriverProfileLoaded(true)
          update({ driver: { ...defaultDriver(), phone, code, createdAt: Date.now() } })
        }
      } else {
        const base = state.driver
        // (v36) الملف المحلي بيتستخدم بس لو الرقم هو نفسه — قبل كده رقم
        // جديد من غير مستند على السيرفر كان بيورث اسم ومركبة ولوحة وبطاقة
        // الرقم القديم، وبيتكتب على السيرفر تحت الكود الجديد.
        const sameDriverPhone = base.phone === phone
        // (v69) إصلاح خلل ثبات الشفت: الملف كان بيتبني من الافتراضيات
        // (shift 'none' + مرتب 8000 + 0 مستحق) وبيتكتب على السيرفر مع
        // كل دخول — فتعيين الأدمن كان بيضيع (والمرتب «ثبت» صدفة لأن
        // الافتراضي 8000 = المعيّن). الحقول دي لازم تيجي من مستند
        // السيرفر دايماً (الافتراضي بس لو السيرفر معندوش القيمة).
        const restored = restoreDriverServerFields(src as unknown as Record<string, unknown> | null)
        const finalVehicleType: VehicleType = (src?.vehicleType as VehicleType) ?? (sameDriverPhone && base.name ? (base.vehicleType ?? 'tuk-tuk') : 'tuk-tuk')
        const finalRole: DriverRole = (src?.role as DriverRole) ?? driverRoleOf({ vehicleType: finalVehicleType })
        // (v50) «متاح» المحفوظة من السيرفر لازم يعاد التحقق منها بـ GPS
        // في الجلسة دي قبل ما تتطبق — والتوفر ميتعرضش «محمّل» غير بعد
        // ما التحقق يخلص، عشان الحبة والملف ميتعارضوش.
        setDriverProfileLoaded(false)
        const restoredOnline = (src?.online as boolean) ?? (sameDriverPhone ? base.online : undefined) ?? false
        // (v87-fix-3) الفتح القسري — العلَم بيتحفظ من السيرفر (قبل كده
        // الملف كان بيتبني من defaultDriver وفيه null، فكل دخول كان
        // بيمسح العلَم من السيرفر في نفس لحظة فتحه)، وبيتجاوز فحص
        // الـ GPS: المندوب مفتوح له من الأدمن، فـ«متاح» المحفوظة بتتطبق
        // من غير GPS في الجلسة دي (الـ GPS هيتأكد لما يتحرك/ياخد
        // أوردر). من غير التجاوز ده، فشل الـ GPS في متصفح بلا GPS كان
        // بيكتب أوفلاين على السيرفر ويمسح العلَم في نفس لحظة الدخول.
        const forceOpenHours: ShiftHours = { shift1Start: stateRef.current.admin.shift1Start ?? 12, shift1End: stateRef.current.admin.shift1End ?? 24, shift2Start: stateRef.current.admin.shift2Start ?? 15, shift2End: stateRef.current.admin.shift2End ?? 3 }
        const forceOpenHolds = forceOpenHoldsFor(restored.shift, forceOpenHours, restored.shiftForceOpenAt, new Date())
        const validated = restoredOnline
          ? (forceOpenHolds
            ? { ok: true, lat: (src?.currentLat as number | null) ?? null, lng: (src?.currentLng as number | null) ?? null }
            : await validateRestoredOnline(code))
          : { ok: false, lat: null, lng: null }
        const driver: DriverProfile = {
          ...defaultDriver(),
          ...(src
            ? {
                ratingAvg: (src.ratingAvg as number) ?? 0,
                ratingCount: (src.ratingCount as number) ?? 0,
                debt: (src.debt as number) ?? 0,
                balance: (src.balance as number) ?? 0,
                totalPaid: (src.totalPaid as number) ?? 0,
                photoUrl: (src.photoUrl as string | null) ?? null,
                createdAt: (src.createdAt as number) ?? Date.now(),
              }
            : { createdAt: Date.now() }),
          name: (sameDriverPhone ? base.name : '') || (src?.name as string) || '',
          phone,
          code,
          // (v34) نوع المركبة من السيرفر كل ما يكون موجود — الملف المحلي
          // هو الصح بس لو السيرفر معندوش نوع أصلاً؛ الافتراضي «توكتوك»
          // لملف جديد خالص بس (مفيش سيرفر ولا ملف محلي).
          vehicleType: finalVehicleType,
          // (v69) وضع الشغل مشتّق من الدور — الدور نفسه يحدد الشغل
          // (مفيش اختيار وضع شغل منفصل).
          workMode: roleToWorkMode(finalRole),
          // (v69) الدور من السيرفر، والشفت/المرتب/المستحق للإدارة من
          // السيرفر — حقول الأدمن، مينفعش الافتراضي يكتب فوقها.
          role: finalRole,
          shift: restored.shift,
          monthlySalary: restored.monthlySalary,
          owedToAdmin: restored.owedToAdmin,
          // (v73) حالة البريك من السيرفر — نفس القاعدة (الدخول ميصفرهاش).
          breakStartedAt: restored.breakStartedAt,
          breakUsedMinutes: restored.breakUsedMinutes,
          breakShiftKey: restored.breakShiftKey,
          // (v87-fix-3) لحظة الفتح القسري من السيرفر — الدخول ميمسحهاش.
          shiftForceOpenAt: restored.shiftForceOpenAt,
          onlineSince: validated.ok ? (restored.onlineSince ?? Date.now()) : null,
          // (v34) حالة «متاح» من السيرفر — الملف الافتراضي كان بيطفيها
          // على السيرفر مع كل دخول، فالسواق كان بيبان متوقف بعد ما يسجّل.
          // (v50) بس «متاح» المحفوظة لازم يعاد التحقق منها بـ GPS في
          // الجلسة دي قبل ما تتطبق — من غيره الكابتن بيصحى «متاح» من
          // غير موقع وبيستقبل طلبات وهو مش لاقي GPS.
          online: validated.ok,
          currentLat: validated.lat,
          currentLng: validated.lng,
          sharingLocation: (src?.sharingLocation as boolean) ?? (sameDriverPhone ? base.sharingLocation : undefined) ?? true,
          plate: (sameDriverPhone ? base.plate : '') || (src?.plate as string) || '',
          color: (sameDriverPhone ? base.color : '') || (src?.color as string) || '',
          model: (sameDriverPhone ? base.model : '') || (src?.model as string) || '',
          idCardUrl: (sameDriverPhone ? base.idCardUrl : null) ?? (src?.idCardUrl as string | null) ?? null,
          idCardStatus:
            sameDriverPhone && base.idCardStatus !== 'none'
              ? base.idCardStatus
              : ((src?.idCardStatus as DriverProfile['idCardStatus']) ?? 'none'),
        }
        update({ driver })
        setDriverProfileLoaded(true)
        // (v87-fix-2) رقم متابعة مينفعش يتخلق له ملف سواق على السيرفر —
        // موظف مش سواق، والملف كان هيظهره ككابتن وهمي من غير اسم/مركبة.
        if (!monitoringList.includes(phone)) {
          void saveDoc('drivers', driver.code, driver as unknown as Record<string, unknown>)
          void recordDeviceAndIp('drivers', driver.code)
        }
        if (src) {
          setHasDriverDoc(true)
          // (v83-fix) سواق موجود مينفعش يتحوّل لفلو التسجيل أبداً —
          // لو إفكت اختيار المركبة كان اشتغل في فجوة التوقيت قبل
          // ما ملف السواق يتقرأ، بنقفله هنا دفاعياً.
          setVehiclePick(null)
          setCaptainRegFormOpen(false)
          // (v83) إصلاح ذاتي لخلل جزئي نادر: ملف السواق موجود وطلب
          // تسجيله لسه معلق (الموافقة اتحفظت كملف والطلب متحفظش) —
          // نعلّم الطلب متوافق عليه عشان ميفضلش في قايمة الأدمن.
          void (async () => {
            const appChecked = await loadDocChecked('captainApplications', phone)
            if (appChecked.ok && appChecked.doc) {
              const app = normalizeCaptainApplication(phone, appChecked.doc)
              if (app.status === 'pending') {
                await saveCaptainApplication({ ...app, status: 'approved', decidedAt: Date.now(), decidedBy: app.decidedBy ?? 'auto' })
              }
            }
          })()
        }
        // (v83-fix) حسم ملف السواق للرقم ده في الجلسة دي — بيتظبط
        // في نفس لحظة hasDriverDoc (سواء موجود أو لأ)، فإفكت
        // اختيار المركبة مبيشتغلش في فجوة بين الاتنين.
        setDriverDocResolvedForPhone(phone)
        // (v40) نفس قاعدة مسار العميل: رقم دعم داخل ككابتن بيهبط في
        // الكونسول، فالترحيب يخاطبه كموظف دعم.
        if (supportList.includes(phone)) showNotice('أهلاً بيك في كونسول الدعم 🎧 — دخول موظف دعم.')
        else if (monitoringList.includes(phone)) showNotice('أهلاً بيك في لوحة المتابعة 👁️ — دخول موظف متابعة.')
        else showNotice('رقمك اتأكد — أهلاً بيك يا كابتن!')
      }
    }
    setOtpSent(false)
    setOtpInput('')
  }

  /** (v83) ملف سواق جديد من طلب تسجيل متوافق عليه — كابتن مشاوير
   *  بالمركبة المختارة في الطلب، بلا شفت ولا مرتب (عمولة 10%).
   *  صور الطلب بتتنقل لملف السواق — السيلفي صورته الشخصية، ووش
   *  البطاقة بطاقته (والأدمن راجعها في الموافقة فمقبولة). */
  function driverFromCaptainApplication(app: CaptainApplication, photos?: Partial<Record<CaptainApplicationPhotoKey, string>>): DriverProfile {
    const driver: DriverProfile = {
      ...defaultDriver(),
      name: app.name,
      phone: app.phone,
      code: driverCodeForPhone(app.phone),
      vehicleType: app.vehicle,
      workMode: 'rides',
      role: registrationRoleForNewDriver(),
      shift: 'none',
      monthlySalary: 8000,
      owedToAdmin: 0,
      online: false,
      onlineSince: null,
      createdAt: Date.now(),
    }
    if (photos?.selfie) driver.photoUrl = photos.selfie
    if (photos?.idFront) {
      driver.idCardUrl = photos.idFront
      driver.idCardStatus = 'approved'
    }
    return driver
  }

  /** (v83) تسمية صورة من صور الاستمارة — صورة المركبة بتتسمى حسب
   *  المركبة المختارة (توكتوك/موتوسيكل). */
  function captainPhotoLabel(key: CaptainApplicationPhotoKey, vehicle: VehicleType | null): string {
    if (key === 'vehicle') return vehicle === 'motorcycle' ? 'صورة الموتوسيكل' : 'صورة التوكتوك'
    return CAPTAIN_PHOTO_LABELS[key]
  }

  /** (v83) تأكيد اختيار المركبة عند التسجيل — بيفتح استمارة التسجيل
   *  (الاسم + 5 صور)؛ ملف السواق مبيتعملش غير بعد موافقة الأدمن. */
  function confirmVehiclePick() {
    if (!vehiclePick || !vehiclePickReady(vehiclePick.vehicle)) return
    const vehicle = vehiclePick.vehicle as VehicleType
    setCaptainRegVehicle(vehicle)
    setCaptainRegName(state.driver.name || '')
    setCaptainRegPhotos({})
    setCaptainRegFormOpen(true)
    setVehiclePick(null)
  }

  /** (v83) اختيار صورة في استمارة التسجيل — المعاينة المحلية بتتعمل
   *  وقت الاختيار (مش وقت الرسم) عشان مفيش تسريب روابط. */
  function pickCaptainRegPhoto(key: CaptainApplicationPhotoKey, file: File) {
    setCaptainRegPhotos((prev) => {
      const old = prev[key]
      if (old?.preview) URL.revokeObjectURL(old.preview)
      return { ...prev, [key]: { file, url: old?.url ?? null, preview: URL.createObjectURL(file) } }
    })
  }

  /** (v83) إرسال طلب تسجيل كابتن — الاسم إلزامي والصور الخمس إلزامية؛
   *  الطلب بيتحفظ pending والأدمن يقرر عليه، والكابتن مبيستقبلش
   *  طلبات لحد ما يتوافق عليه. إعادة التقديم بعد الرفض بتحتفظ برقم
   *  الطلب الأصلي وبتعيد استخدام الصور القديمة اللي متبدلتش. */
  async function submitCaptainApplication() {
    if (captainRegBusy) return
    const phone = effectiveDriver.phone || state.driver.phone
    if (!phone) {
      showNotice('رقمك مش موثق — سجّل دخول تاني.')
      return
    }
    const name = captainRegName.trim()
    const vehicle = captainRegVehicle
    if (!name) {
      showNotice('اكتب اسمك الكامل الأول.')
      return
    }
    if (!vehicle) {
      showNotice('اختار مركبتك الأول.')
      return
    }
    const missing = CAPTAIN_PHOTO_KEYS.filter((k) => !captainRegPhotos[k]?.file && !captainRegPhotos[k]?.url)
    if (missing.length > 0) {
      showNotice(`ارفع الصور الخمس قبل الإرسال — ناقص: ${missing.map((k) => captainPhotoLabel(k, vehicle)).join('، ')}.`)
      return
    }
    setCaptainRegBusy(true)
    try {
      const existing = myCaptainApplication
      const appNo = existing?.appNo && existing.appNo > 0 ? existing.appNo : await nextCaptainApplicationNumber()
      const app = newCaptainApplication(phone, name, vehicle, appNo, Date.now())
      // (v83) الصور الجديدة بتتضغط وتتحفظ (مستند لكل صورة)؛ والصور
      // المحفوظة من طلب مرفوض بيتعاد تقديمه بتفضل زي ما هي.
      for (const key of CAPTAIN_PHOTO_KEYS) {
        const slot = captainRegPhotos[key]
        if (slot?.file) {
          let url: string
          try {
            url = await uploadImageAsDataUrl(slot.file)
          } catch (e) {
            showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز صورة.')
            return
          }
          await saveCaptainApplicationPhoto(phone, key, url)
        }
      }
      await saveCaptainApplication(app)
      setMyCaptainApplication(app)
      setCaptainRegFormOpen(false)
      setCaptainRegVehicle(null)
      setCaptainRegName('')
      setCaptainRegPhotos({})
      showNotice('طلبك اتبعت — الإدارة هتراجعه وهنبعتلك أول ما يتقرر ✅')
    } finally {
      setCaptainRegBusy(false)
    }
  }

  /** (v83) إعادة التقديم بعد الرفض — الاستمارة بتتفتح معبأة من الطلب
   *  المرفوض (الاسم والمركبة والصور القديمة)، والكابتن يبدّل اللي عايزه. */
  async function reopenCaptainApplication() {
    const app = myCaptainApplication
    if (!app || app.status !== 'rejected') return
    setCaptainRegVehicle(app.vehicle)
    setCaptainRegName(app.name)
    const photos = await loadCaptainApplicationPhotos(app.phone)
    const slots: Partial<Record<CaptainApplicationPhotoKey, { file: File | null; url: string | null; preview: string | null }>> = {}
    for (const key of CAPTAIN_PHOTO_KEYS) {
      if (photos[key]) slots[key] = { file: null, url: photos[key] ?? null, preview: null }
    }
    setCaptainRegPhotos(slots)
    setCaptainRegFormOpen(true)
  }

  /** (v83) فتح تفاصيل طلب تسجيل كابتن في المراجعة — الصور الخمس
   *  بتتحمل من الإفكت اللي على الطلب المفتوح. */
  function openCaptainApplicationDetail(phone: string) {
    setAdminCaptainSel(phone)
    setAdminCaptainRejectReason('')
  }

  /** (v83) الموافقة/الرفض/التخطي على طلب تسجيل كابتن — من لوحة
   *  الإدارة أو شاشة المتابعة. الموافقة بتنشئ ملف السواق ككابتن
   *  مشاوير بالمركبة المختارة (مع صوره من الطلب)؛ الرفض بيحفظ
   *  السبب؛ التخطي بيرجّع الطلب لآخر الطابور ويعرض اللي بعده. */
  async function reviewCaptainApplication(app: CaptainApplication, decision: 'approve' | 'reject' | 'skip') {
    if (captainAppBusy) return
    if (decision === 'reject' && !adminCaptainRejectReason.trim()) {
      showNotice('اكتب سبب الرفض الأول — الكابتن هيشوفه.')
      return
    }
    setCaptainAppBusy(app.id)
    try {
      const decidedBy = effectiveDriver.phone || state.driver.phone
      if (decision === 'skip') {
        const updated = { ...app, skippedAt: Date.now() }
        await saveCaptainApplication(updated)
        // (v83) بعد التخطي نعرض الطلب اللي بعده في الطابور — واللي
        // اتخطى بيرجع في آخر القايمة.
        const queue = sortCaptainApplicationsQueue(
          state.captainApplications.filter((a) => a.status === 'pending').map((a) => (a.id === app.id ? updated : a)),
        )
        const idx = queue.findIndex((a) => a.id === app.id)
        const next = queue.length > 1 ? queue[(idx + 1) % queue.length] : null
        if (next && next.id !== app.id) {
          openCaptainApplicationDetail(next.id)
          showNotice(`تخطيت طلب ${app.name} — هيرجع في آخر القايمة.`)
        } else {
          setAdminCaptainSel(null)
          showNotice('تخطيت الطلب — مفيش طلبات تانية معلقة دلوقتي.')
        }
        return
      }
      const decided = captainApplicationDecision(app, decision === 'approve', decidedBy, Date.now(), adminCaptainRejectReason)
      if (decision === 'approve') {
        const photos = await loadCaptainApplicationPhotos(app.phone)
        const driver = driverFromCaptainApplication(app, photos)
        await saveDoc('drivers', driver.code, driver as unknown as Record<string, unknown>)
        await saveCaptainApplication(decided)
        setAdminCaptainSel(null)
        setAdminCaptainRejectReason('')
        showNotice(`وافقت على ${app.name} — بقى كابتن مشاوير ✅`)
      } else {
        await saveCaptainApplication(decided)
        setAdminCaptainSel(null)
        setAdminCaptainRejectReason('')
        showNotice(`رفضت طلب ${app.name} ❌`)
      }
    } finally {
      setCaptainAppBusy(null)
    }
  }

  /** (v83) هل مسموح نكتب ملف سواق للرقم ده؟ ملف موجود على السيرفر
   *  أو طلب متوافق عليه — غير كده الكتابة كانت هتنشئ ملف سواق من
   *  غير موافقة الأدمن (مثلاً حفظ الملف الشخصي بعد إعادة تحميل
   *  التطبيق في نص التسجيل). */
  async function canWriteDriverDoc(): Promise<boolean> {
    if (hasDriverDoc || myCaptainApplication?.status === 'approved') return true
    const checked = await loadDocChecked('drivers', state.driver.code)
    if (!checked.ok) {
      showNotice('مقدرناش نقرأ ملفك من السيرفر — اتأكد من النت وحاول تاني.')
      return false
    }
    if (checked.doc) {
      setHasDriverDoc(true)
      return true
    }
    showNotice('لازم موافقة الإدارة على طلب تسجيلك الأول — كمّل الاستمارة من اختيار المركبة.')
    setVehiclePick({ vehicle: null })
    setDriverFormOpen(false)
    return false
  }

  /** (v83) حفظ بيانات الكابتن من الملف الشخصي — محمي ببوابة الموافقة
   *  (canWriteDriverDoc): كابتن جديد من غير ملف ولا طلب متوافق عليه
   *  مينفعش ينشئ ملف سواق من هنا. */
  async function saveDriverProfile() {
    if (!state.driver.name.trim() || !state.driver.phone.trim()) return
    if (!(await canWriteDriverDoc())) return
    setDriverFormOpen(false)
    setVehiclePickable(false)
    if (driverCodeIsCurrent(state.driver)) {
      void saveDoc('drivers', state.driver.code, { name: state.driver.name.trim(), plate: state.driver.plate, color: state.driver.color, model: state.driver.model, role: driverRoleOf(state.driver), workMode: roleToWorkMode(driverRoleOf(state.driver)), vehicleType: driverRoleOf(state.driver) === 'courier' ? 'motorcycle' : state.driver.vehicleType })
    }
  }

  /** (v72) إرسال طلب انضمام كمندوب مطاعم — من الملف الشخصي لكابتن
   *  المشاوير. طلب واحد معلّق بس في المرة (لو عنده طلب معلّق مينفعش
   *  يبعت تاني لحد ما يتقرر الأول). */
  async function submitCourierJoin() {
    const driverCode = effectiveDriver.code
    if (!driverCode || courierJoinBusy) return
    if (hasPendingApplication(state.courierApplications, driverCode)) {
      showNotice('عندك طلب انضمام معلّق — هنكلمك قريب ✅')
      return
    }
    const name = courierJoinName.trim()
    const vehicle = courierJoinVehicle
    if (!name || !vehicle) {
      showNotice('اكتب اسمك واختار مركبتك.')
      return
    }
    setCourierJoinBusy(true)
    try {
      const app = newCourierApplication(driverCode, name, effectiveDriver.phone, vehicle, Date.now())
      await saveCourierApplication(app)
      setCourierJoinSent(true)
      setCourierJoinOpen(false)
      showNotice('طلبك اتبعت — هنكلمك قريب ✅')
    } finally {
      setCourierJoinBusy(false)
    }
  }

  /** (v72) الموافقة/الرفض على طلب انضمام كمندوب مطاعم — من لوحة
   *  الإدارة أو شاشة المتابعة. الموافقة بتقلب دور السواق لمندوب
   *  توصيل ومركبته موتوسيكل؛ الرفض بيعلّم الطلب مرفوض بس (من غير
   *  ما يغيّر الدور). */
  async function reviewCourierApplication(app: CourierApplication, approve: boolean) {
    if (courierAppBusy) return
    setCourierAppBusy(app.id)
    try {
      const decidedBy = effectiveDriver.phone || state.driver.phone
      const { application, driverPatch } = courierApplicationDecision(app, approve, decidedBy, Date.now())
      if (driverPatch) await saveDoc('drivers', app.driverCode, driverPatch)
      await saveCourierApplication(application)
      showNotice(approve ? `وافقت على ${application.driverName} — بقى مندوب توصيل 📦 ✅` : `رفضت طلب ${application.driverName} ❌`)
    } finally {
      setCourierAppBusy(null)
    }
  }

  async function verifyOtp() {
    setOtpBusy(true)
    try {
      // مسار الـ Worker (textbee) يحتاج الرقم؛ مسار Firebase يتجاهله
      const res = await verifyOtpCode(otpInput, regPhone.trim())
      if (!res.ok) {
        showNotice(res.message)
        return
      }
      void finishAuth()
    } finally {
      setOtpBusy(false)
    }
  }

  // ---- المحفظة ----
  async function submitPayment() {
    // (v48) زرار التحويل بيتقفل أثناء الرفع — ضغطة مزدوجة كانت بتعمل
    // طلبين بنفس المبلغ والصورة، ولو الأدمن وافق على الاتنين المبلغ
    // بيتضاف مرتين لمحفظة السواق.
    if (payBusy) return
    const amount = parseFloat(payAmount)
    if (!amount || amount <= 0) {
      showNotice('اكتب مبلغ التحويل.')
      return
    }
    if (!payShot) {
      showNotice('ارفع صورة التحويل — إلزامية.')
      return
    }
    setPayBusy(true)
    try {
      // الصورة بتتضغط محلياً وتتخزن Base64 داخل مستند Firestore — بدون Storage.
      let url: string
      try {
        url = await uploadImageAsDataUrl(payShot)
      } catch (e) {
        showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز صورة التحويل.')
        return
      }
      // (v48) معرّف فريد فعلاً — PAY-Date.now() بس كان ممكن يتكرر
      // لو ضغطتين وقعوا في نفس الملي ثانية فيضيع طلب.
      const payment = {
        id: `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        driverCode: state.driver.code,
        driverName: displayDriverName(state.driver),
        amount,
        screenshotUrl: url,
        status: 'pending' as const,
        createdAt: Date.now(),
      }
      update({ payments: [...state.payments, payment] })
      void saveDoc('payments', payment.id, payment as unknown as Record<string, unknown>)
      setPayAmount('')
      setPayShot(null)
      showNotice('طلبك اتبعت للإدارة للمراجعة.')
    } finally {
      setPayBusy(false)
    }
  }

  async function reviewPayment(id: string, approve: boolean) {
    const payment = state.payments.find((p) => p.id === id)
    if (!payment) return
    // الطلب اللي اتراجع قبل كده مينفعش يتراجع تاني — الموافقة مرتين كانت بتخصم مرتين
    if (payment.status !== 'pending') {
      showNotice('الطلب ده اتراجع قبل كده.')
      return
    }
    if (!approve) {
      // الرفض: بنتأكد من السيرفر طازج إن الطلب لسه pending قبل ما نرفضه
      const fresh = await loadDoc('payments', id)
      if (fresh && fresh.status !== 'pending') {
        showNotice('الطلب ده اتراجع قبل كده.')
        return
      }
      const updatedPayment = { ...payment, status: 'rejected' as const }
      update({ payments: state.payments.map((p) => (p.id === id ? updatedPayment : p)) })
      void saveDoc('payments', id, updatedPayment as unknown as Record<string, unknown>)
      showNotice('تم رفض الطلب.')
      return
    }
    // (v48) الموافقة في معاملة ذرّية: الطلب لازم يكون لسه pending جوّه
    // المعاملة نفسها — فاعتماد مرتين (جهازين أو ضغطتين) مستحيل، وخصم
    // المديونية بيتحسب من أحدث قراءة على السيرفر.
    const res = await approvePaymentTx(id)
    if (!res.ok) {
      showNotice(res.alreadyReviewed ? 'الطلب ده اتراجع قبل كده.' : 'مقدرناش نعتمد الطلب — تأكد من النت وحاول تاني.')
      return
    }
    const updatedPayment = { ...payment, status: 'approved' as const }
    update({ payments: state.payments.map((p) => (p.id === id ? updatedPayment : p)) })
    if (state.driver.code === payment.driverCode && res.debt !== undefined && res.balance !== undefined && res.totalPaid !== undefined) {
      update({ driver: { ...state.driver, debt: res.debt, balance: res.balance, totalPaid: res.totalPaid } })
    }
    // خصم المديونية من مستند السواق نفسه على السيرفر — مش من مديونية جهاز الأدمن
    // المبلغ بيسدد المديونية الأول، وأي زيادة عنها بتتحفظ رصيد في محفظة السواق
    showNotice(
      res.remainder !== undefined && res.remainder > 0
        ? `تمت الموافقة — المديونية اتخصمت، والزيادة ${money(res.remainder)} بقت رصيد في محفظة السواق.`
        : 'تمت الموافقة — المديونية اتخصمت فوراً.',
    )
  }

  async function uploadIdCard() {
    if (!idCardFile) return
    // (v83) بوابة الموافقة — من غير ملف سواق ولا طلب متوافق عليه،
    // رفع البطاقة كان ينشئ ملف السواق من غير إذن الأدمن.
    if (!(await canWriteDriverDoc())) return
    // الصورة بتتضغط محلياً وتتخزن Base64 داخل مستند السواق في Firestore — بدون Storage.
    let url: string
    try {
      url = await uploadImageAsDataUrl(idCardFile)
    } catch (e) {
      showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز صورة البطاقة.')
      return
    }
    const driver = { ...state.driver, idCardUrl: url, idCardStatus: 'pending' as const }
    update({ driver })
    // (v48) حفظ الحقلين بس — قبل كده كان بيكتب كائن السواق كامل من حالة
    // محلية قديمة، فيمسح تقييم/محفظة أحدث على السيرفر. ولو الكود المحلي
    // مشتق من رقم تاني، متكتبش على السيرفر خالص.
    if (driverCodeIsCurrent(driver)) {
      void saveDoc('drivers', driver.code, { idCardUrl: url, idCardStatus: 'pending' })
    }
    showNotice('صورة البطاقة اترفعت وبانتظار مراجعة الإدارة.')
  }

  // رفع الصورة الشخصية (للعميل أو الكابتن) — بتظهر للطرف التاني
  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null)
  // (v34) حارس زرار «حفظ اسمي» — خانة الاسم مكنش ليها زرار حفظ أصلاً.
  const [profileNameBusy, setProfileNameBusy] = useState(false)
  async function uploadProfilePhoto(who: 'passenger' | 'driver') {
    if (!profilePhotoFile) return
    let url: string
    try {
      url = await uploadImageAsDataUrl(profilePhotoFile)
    } catch (e) {
      showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز الصورة.')
      return
    }
    if (who === 'passenger' && state.passenger) {
      const passenger = { ...state.passenger, photoUrl: url }
      update({ passenger })
      void saveDoc('passengers', passenger.phone, { photoUrl: url })
      showNotice('صورتك اتحفظت وهتظهر للكابتن.')
    } else {
      // (v83) بوابة الموافقة — نفس سبب رفع البطاقة.
      if (!(await canWriteDriverDoc())) return
      const driver = { ...state.driver, photoUrl: url }
      update({ driver })
      // (v48) حفظ الصورة بس + حارس الكود (نفس سبب رفع البطاقة).
      if (driverCodeIsCurrent(driver)) {
        void saveDoc('drivers', driver.code, { photoUrl: url })
      }
      showNotice('صورتك اتحفظت وهتظهر للعميل.')
    }
    setProfilePhotoFile(null)
  }

  /** (v34) حفظ اسم العميل — قبل كده خانة الاسم كانت بتتعدل محلياً بس
   *  من غير زرار حفظ، فالاسم مكنش بيوصل السيرفر أبداً. */
  async function savePassengerName() {
    if (!state.passenger || profileNameBusy) return
    const name = state.passenger.name.trim()
    if (!name) {
      showNotice('اكتب اسمك الأول.')
      return
    }
    setProfileNameBusy(true)
    try {
      await saveDoc('passengers', state.passenger.phone, { name })
      showNotice('اسمك اتحفظ ✅')
    } finally {
      setProfileNameBusy(false)
    }
  }

  const filteredRides = dedupeRides(state.rides).filter((r) => {
    const q = search.trim()
    if (!q) return true
    return [r.orderNo, r.passengerCode, r.driverCode || '', r.passengerName, r.passengerPhone]
      .join(' ')
      .includes(q)
  })

  // الطلبات المتاحة مرتبة بالأقرب للسواق أولاً (اللي من غير موقع يفضل بترتيبه)
  const driverPos = state.driver.currentLat != null && state.driver.currentLng != null
    ? { lat: state.driver.currentLat, lng: state.driver.currentLng }
    : null
  const availableRides = state.rides
    // (v69) الكابتن يشوف بس الطلبات اللي دوره ومركبته يسمحوا بيها:
    // مندوب التوصيل مبيشوفش مشاوير أصلاً (مطاعم بس)، وكابتن المشاوير
    // بيشوف مشاوير ركاب + طلب خاص حسب مركبته (التوكتوك: مشاوير +
    // طلب خاص، من غير مطاعم).
    .filter((r) => r.status === 'searching' && roleAllowsService(myRole, effectiveDriver.vehicleType || 'tuk-tuk', r.serviceKind || 'ride_tuktuk'))
    .sort((a, b) => {
      if (!driverPos) return 0
      return distanceKm(driverPos, a.pickup) - distanceKm(driverPos, b.pickup)
    })

  // (v46) رصد الوصول الجديد للتنبيه على الرئيسية — أي طلب مشوار متاح،
  // أو طلب مطعم اتسند ليّا (v90: المندوب مبيشوفش الجاهز اللي لسه
  // متسندش)، يظهر لأول مرة بيدخل طابور التنبيه (مرة واحدة بس لكل id
  // في الجلسة، عبر seenArrivalIdsRef). المفتاح النصي عشان الـ effect
  // ميتشغلش مع كل render (availableRides مصفوفة جديدة كل مرة).
  // والتنظيف بيشيل من الطابور اللي اتاخد أو اتلغى.
  const arrivalKey = [
    ...availableRides.map((r) => `r:${r.orderNo}`),
    ...state.restaurantOrders.filter((o) => o.driverCode === myDriverCode && CLAIMABLE_RESTAURANT_STATUSES.includes(o.status)).map((o) => `o:${o.id}`),
  ].sort().join('|')
  useEffect(() => {
    if (!state.driver.online) return
    const current: ArrivalItem[] = [
      ...availableRides.map((r) => ({ kind: 'ride' as const, id: r.orderNo })),
      ...state.restaurantOrders.filter((o) => o.driverCode === myDriverCode && CLAIMABLE_RESTAURANT_STATUSES.includes(o.status)).map((o) => ({ kind: 'restaurant' as const, id: o.id })),
    ]
    const currentIds = new Set(current.map((x) => x.id))
    setArrivalQueue((q) => {
      const pruned = q.filter((x) => currentIds.has(x.id))
      return pruned.length === q.length ? q : pruned
    })
    const fresh = current.filter((x) => !seenArrivalIdsRef.current.has(x.id))
    if (fresh.length === 0) return
    fresh.forEach((x) => seenArrivalIdsRef.current.add(x.id))
    setArrivalQueue((q) => [...q, ...fresh])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivalKey, state.driver.online])

  // الكابتن مينفعش يبقى متاح من غير موقع حقيقي — لازم GPS شغال وإذن الموقع متوافق عليه
  // (v19) زرار «متاح»: لو متاح بيقفل على طول؛ لو مش متاح بيفتح قايمة
  // اختيار وضع الشغل الأول، والاختيار نفسه هو اللي بيشغّل الـ GPS ويبقى متاح.
  // (v50) إعادة التحقق من حالة «متاح» المحفوظة عند كل استعادة (دخول أو
  // إعادة تحميل): الكابتن اللي كان متاح في جلسة قديمة مينفعش يفضل متاح
  // في الجلسة دي من غير فحص GPS حقيقي — التدقيق لقى الكابتن 683 بيقلب
  // «يعمل» لوحده من غير ضغطة ومن غير GPS، لأن مستند السيرفر فيه
  // online=true من جلسة سابقة والاستعادة كانت بترجّعها زي ما هي.
  // الفحص بيتعمل مرة واحدة بس في الجلسة (نفس الوعد لكل اللي بينادوا
  // في نفس الوقت عشان الدخول والاستعادة ميتسابقوش)، وبيتصفّر لما
  // الكابتن يبدّل حالته بنفسه من الزرار — فالزرار هو اللي بيحكم بعد
  // كده ببوابة الـ GPS بتاعته.
  const onlineValidationRef = useRef<{ code: string; promise: Promise<{ ok: boolean; lat: number | null; lng: number | null }> } | null>(null)
  async function validateRestoredOnline(code: string): Promise<{ ok: boolean; lat: number | null; lng: number | null }> {
    const cached = onlineValidationRef.current
    if (cached && cached.code === code) return cached.promise
    const p = (async (): Promise<{ ok: boolean; lat: number | null; lng: number | null }> => {
      try {
        // (v59) مهلة صارمة 12 ثانية حوالين طلب GPS — مهلة المتصفح
        // نفسها مبتعدّش والمطالبة بالإذن لسه معلّقة (Chromium)، فمن
        // غيرها الوعد ممكن يفضل معلّق للأبد والملف مبيتحمّلش أبداً
        // بعد إعادة التحميل (تجمّد تدقيق v58: الحبة بتفضل «…» والزرار
        // ميت). المهلة بتفشل بأمان والكابتن بيبقى متوقف بدل ما
        // الواجهة تفضل معلّقة. الدخول الجديد مكنش بيتأثر لأن ملف
        // السيرفر كان «متوقف» وقتها فمفيش طلب GPS أصلاً.
        const pos = await Promise.race([
          Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }),
          new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('gps-timeout')), 12000)),
        ])
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        update({ driver: { ...stateRef.current.driver, currentLat: lat, currentLng: lng } })
        if (driverCodeIsCurrent(stateRef.current.driver)) {
          void saveDoc('drivers', code, { currentLat: lat, currentLng: lng })
        }
        return { ok: true, lat, lng }
      } catch {
        // مفيش GPS في الجلسة دي — اجبره متوقف. الإفراج بس للطلبات
        // المعلّقة اللي لسه ما استلمهاش (picked_up بيفضل معاه، زي
        // ما زرار التوقف بيعمل بالظبط).
        const me = stateRef.current.driver
        const pending = stateRef.current.restaurantOrders.filter((o) => o.driverCode === me.code && CLAIMABLE_RESTAURANT_STATUSES.includes(o.status))
        for (const o of pending) void updateRestaurantOrder(o.id, { driverCode: null, driverName: null, driverPhone: null })
        update({ driver: { ...me, online: false } })
        if (driverCodeIsCurrent(me)) {
          void saveDoc('drivers', code, { online: false })
        }
        return { ok: false, lat: null, lng: null }
      }
    })()
    onlineValidationRef.current = { code, promise: p }
    return p
  }

  /** (v69) زرار المتاح/غير متاح — حسب الدور: كابتن المشاوير بيفتح
   *  ويقفل براحته؛ مندوب التوصيل بيفتح في معاد شفته بس، والقفل مش
   *  بإيده خالص (من الأدمن أو مسؤول المتابعة بس، أو معاد الشفت يخلص). */
  async function goOnlineToggle() {
    if (state.driver.online) {
      if (isCourier) {
        showNotice('الشفت مفتوحة — القفل من الأدمن أو مسؤول المتابعة بس (كلّمه يقفلهالك) 🔒')
        return
      }
      // كابتن مشاوير — بيقفل براحته (مفيش أوردرات مطاعم معاه أصلاً
      // فمفيش حاجة ترجع للمجموعة).
      update({ driver: { ...state.driver, online: false, onlineSince: null } })
      // (v50) بدّل حالته بنفسه — أي استعادة بعد كده تعيد التحقق من الأول.
      onlineValidationRef.current = null
      // (v48) حالة «متاح» بتتحفظ على السيرفر — قبل كده كانت محلية بس،
      // فخريطة العملاء مكانش بيظهر عليها كباتن متاحين أبداً.
      if (driverCodeIsCurrent(state.driver)) {
        void saveDoc('drivers', state.driver.code, { online: false, onlineSince: null })
      }
      return
    }
    // مش متاح → افتح بالدور (مندوب: بوابة الشفت؛ كابتن مشاوير: GPS بس).
    await goOnlineWithMode(roleToWorkMode(myRole))
  }

  /** (v73) بدء البريك — مندوب مطاعم أونلاين في شفته بس، ومن غير أوردر
   *  نشط (ولا مشوار نشط). الساعة 60 دقيقة في الشفت، متقسمة أو مرة
   *  واحدة؛ الحالة بتتحفظ على مستند السواق (merge) فبتكمل عبر
   *  الدخول والخروج، والمتبقي بيتحسب من مفتاح نسخة الشفت. */
  async function startBreak() {
    if (!isCourier || !state.driver.online) return
    const myShift: ShiftId = myDriverServerDoc?.shift ?? effectiveDriver.shift ?? 'none'
    if (myShift === 'none') return
    const hours: ShiftHours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
    if (!shiftActiveAt(myShift, hours, new Date())) {
      showNotice('شفتك مش شغال دلوقتي — البريك في وقت الشفت بس ⏰')
      return
    }
    const hasActiveOrder = state.restaurantOrders.some((o) => o.driverCode === effectiveDriver.code && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status))
    if (hasActiveOrder || myCurrentRide) {
      showNotice('خلص الأوردر اللي معاك الأول ☕')
      return
    }
    const key = breakShiftKeyFor(state.driver.code, myShift, shiftStartDate(myShift, hours, new Date()).getTime())
    if (breakRemainingMinutes(state.driver, key, Date.now()) <= 0) {
      showNotice('ساعة البريك بتاعة الشفت ده خلصت — البريك الجاي في الشفت الجاي ☕')
      return
    }
    const now = Date.now()
    update({ driver: { ...state.driver, breakStartedAt: now, breakShiftKey: key } })
    if (driverCodeIsCurrent(state.driver)) {
      await saveDoc('drivers', state.driver.code, { breakStartedAt: now, breakShiftKey: key })
    }
    showNotice('بريك سعيد ☕ — مفيش أوردرات جديدة لحد ما تنهيه.')
  }

  /** (v73) إنهاء البريك — يدوي («إنهاء البريك») أو تلقائي (الساعة
   *  خلصت / الشفت خلص / اتسند أوردر وهو في بريك). القطعة اللي خلصت
   *  بتتضاف للمستخدم في الشفت ده، فالبريك الجاي بيبدأ من المتبقي.
   *  بعد الإنهاء بيرجع متاح للإسناد التلقائي فوراً. */
  async function endBreak(reason: 'manual' | 'budget' | 'shift' | 'order') {
    const d = state.driver
    if (!isDriverOnBreak(d)) return
    const elapsed = breakElapsedMinutes(d, Date.now())
    const used = breakUsedInShift(d, d.breakShiftKey ?? '')
    const nextUsed = used + elapsed
    update({ driver: { ...d, breakStartedAt: null, breakUsedMinutes: nextUsed } })
    if (driverCodeIsCurrent(d)) {
      await saveDoc('drivers', d.code, { breakStartedAt: null, breakUsedMinutes: nextUsed })
    }
    if (reason === 'manual') showNotice('البريك خلص — رجعت متاح للأوردرات ✅')
    else if (reason === 'budget') showNotice('ساعة البريك خلصت — رجعت متاح للأوردرات ☕')
    else if (reason === 'order') showNotice('اتسندلك أوردر — البريك اتلغى 📦')
  }

  /** (v19) البقاء متاح بوضع شغل معيّن — بعد ما الكابتن يختاره من القايمة:
   *  GPS الأول (زي قبل كده)، وبعدين الحفظ على السيرفر بالوضع الجديد.
   *  (v68) بوابة الشفت: من غير شفت محدد مينفعش يبقى متاح أصلاً، وبرّه
   *  ساعات شفته مينفعش — الأدمن هو اللي بيحدد الشفت من لوحة الإدارة.
   *  (v69) البوابة للمناديب بس — كابتن المشاوير بيفتح براحته (GPS بس). */
  async function goOnlineWithMode(mode: WorkMode) {
    if (myRole === 'courier') {
      const myShift: ShiftId = myDriverServerDoc?.shift ?? effectiveDriver.shift ?? 'none'
      if (myShift === 'none') {
        showNotice('الأدمن لسه محددش شفت ليك — كلمه يحدد لك شفت الأول 🕐')
        return
      }
      const hours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
      if (!shiftActiveAt(myShift, hours, new Date())) {
        showNotice(`شفتك ${SHIFT_LABELS[myShift]} مش شغال دلوقتي — استنى معاده ⏰`)
        return
      }
    }
    try {
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 })
      const onlineSince = Date.now()
      // (v86) قاعدة اليوم — أول فتحة (للمندوب) في اليوم بتسجل موقعه
      // الحالي كقاعدة اليوم؛ فتحات نفس اليوم مش بتغيرها (محلي أو
      // سيرفر). من غير GPS مفيش فتحة أصلاً (الـ await ده بيرمي)،
      // فمفيش قاعدة من غير موقع. الفتح الإجباري من الأدمن مبيسجّلش.
      const today = cairoDateStr(onlineSince)
      const existingBase =
        state.driver.homeBase?.date === today
          ? state.driver.homeBase
          : myDriverServerDoc?.homeBase?.date === today
            ? myDriverServerDoc.homeBase
            : null
      const homeBasePatch =
        myRole === 'courier'
          ? { homeBase: existingBase ?? { lat: pos.coords.latitude, lng: pos.coords.longitude, date: today } }
          : {}
      update({
        driver: {
          ...state.driver,
          online: true,
          onlineSince,
          workMode: mode,
          sharingLocation: true,
          currentLat: pos.coords.latitude,
          currentLng: pos.coords.longitude,
          ...homeBasePatch,
        },
      })
      if (driverCodeIsCurrent(state.driver)) {
        void saveDoc('drivers', state.driver.code, {
          online: true,
          onlineSince,
          workMode: mode,
          currentLat: pos.coords.latitude,
          currentLng: pos.coords.longitude,
          ...homeBasePatch,
        })
      }
      // (v50) بقى متاح ببوابة GPS — أي استعادة بعد كده تعيد التحقق من الأول.
      onlineValidationRef.current = null
      // (v46) بقى متاح → الخريطة تركّز على موقعه فوراً (مش مركز القاهرة الافتراضي).
      activateMapFollow()
    } catch {
      showNotice('لازم تشغّل الموقع (GPS) وتدّي التطبيق إذن الموقع — من غيره مش هتقدر تبقى متاح وتستقبل طلبات.')
    }
  }

  /** (v19) حجز طلب مطعم — معاملة ذرّية عشان كابتنين ميدوسوش في نفس
   *  اللحظة على نفس الطلب. لو اتاخد خلاص بيرجع false. عند النجاح بيحدّث
   *  الحالة محلياً فوراً (تفاؤلياً) عشان الإسناد التلقائي يوقف لحد ما
   *  المزامنة توصل — من غيره ممكن يسند طلب تاني في نفس اللحظة. */
  async function claimOrder(o: RestaurantOrder): Promise<boolean> {
    // (v48) نقطة الخنق الوحيدة للحجز — لو فيه إرجاع معلّق مفيش حجز
    // جديد من أي طريق (تلقائي أو يدوي أو من لافتة الملاحة)، حتى لو
    // الـ closure اللي نادى قديم. صامت (من غير تنبيه) — اللي نادى
    // بيورّي التنبيه المناسب بنفسه.
    if (pendingReturnRef.current) return false
    // (v69) حجز أوردرات المطاعم للمناديب بس — كابتن المشاوير مبياخدش
    // أوردرات مطاعم أصلاً (مشاوير ركاب + طلب خاص بس).
    if (myRole !== 'courier') return false
    // (v68) اللوكيشن مقفول — مفيش حجز جديد لحد ما اللوكيشن يرجع.
    if (locationOffRef.current) {
      showNotice('اللوكيشن مقفول — شغّله عشان تستقبل أوردرات 📍')
      return false
    }
    // (v73) في بريك — مفيش حجز جديد (تلقائي أو يدوي) لحد ما ينهي البريك.
    if (isDriverOnBreak(state.driver)) return false
    if (firebaseEnabled) {
      const res = await claimRestaurantOrderTx(o.id, myDriverCode, displayDriverName(effectiveDriver), effectiveDriver.phone)
      if (res.ok) {
        setState((s) => ({
          ...s,
          restaurantOrders: s.restaurantOrders.map((x) =>
            x.id === o.id
              ? { ...x, driverCode: state.driver.code, driverName: displayDriverName(state.driver), driverPhone: state.driver.phone }
              : x,
          ),
        }))
      }
      return res.ok
    }
    // وضع تجريبي محلي (مفيش Firebase): مفيش منافسة أصلاً — حدّث الحالة محلياً
    setState((s) => ({
      ...s,
      restaurantOrders: s.restaurantOrders.map((x) =>
        x.id === o.id
          ? { ...x, driverCode: state.driver.code, driverName: displayDriverName(state.driver), driverPhone: state.driver.phone }
          : x,
      ),
    }))
    return true
  }

  // (v19) طلب مطعم شغال معايا دلوقتي — مسند ليّا ولسه بيتجهز/جاهز، أو
  // استلمته فعلاً وبوصّله. طول ما فيه واحد شغال مفيش إسناد تلقائي جديد.
  const myActiveRestaurantOrder = state.restaurantOrders.find((o) => o.driverCode === myDriverCode && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status))
  // (v91) تنبيهات الكابتن نفسه (شاشة 11) — غير المحلولة بس، الأحدث أولاً.
  const myAlerts = state.monitoringAlerts.filter((a) => a.driverCode === myDriverCode && !a.resolved).sort((a, b) => b.createdAt - a.createdAt)

  /** (v68) الطلب ده مستني استلام من مندوب عطلان؟ — المندوب التاني لسه
   *  مستلمش الأكل من العطلان: العميل ولوكيشنه مخفيين لحد الاستلام. */
  function isHandoverPending(o: RestaurantOrder | null | undefined): boolean {
    return !!o && o.status === 'picked_up' && o.breakdown?.status === 'transferred' && o.breakdown.handoverTo === myDriverCode && !o.breakdown.handedOverAt
  }

  // (v45) طلب معلّق إرجاعه — اتلغى بعد ما الكابتن استلم الأكل ودفع تمنه
  // كاش، ولسه مرجّعش الأكل للمطعم. طول ما فيه واحد معلّق مفيش إسناد
  // تلقائي جديد ولا حجز يدوي — لازم يرجّع الأكل الأول.
  const myPendingReturnOrder = state.restaurantOrders.find((o) => o.driverCode === myDriverCode && o.returnRequired === true && !o.returnedAt)

  // (v48) مرآة لأحدث إرجاع معلّق — الحجز ممكن يتنده من effect بـ closure
  // قديم (الإسناد التلقائي)، فالـ ref ده بيتحدّث كل render وبيتفحص
  // بلحظة الحجز نفسها في نقطة الخنق claimOrder.
  const pendingReturnRef = useRef<RestaurantOrder | undefined>(undefined)
  pendingReturnRef.current = myPendingReturnOrder

  // (v90) فيه طلب مطعم ظاهر للكابتن دلوقتي؟ مسند/مستلم ليّا بس —
  // المندوب ما بيختارش أوردرات: الجاهز اللي لسه متسندش مبيظهرلوش.
  // بيتحكم في إظهار زرار «🧭 شغّل الملاحة».
  const hasVisibleRestaurantOrder =
    state.restaurantOrders.some((o) => o.driverCode === myDriverCode && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status)) ||
    !!myPendingReturnOrder

  // (v19) الإسناد التلقائي لطلبات المطاعم — أول ما طلب جديد يتخلق (المطعم
  // بيشتغل عليه فوراً من غير تأكيد) بيتحمّل على كابتن متاح بوضع أوردرات
  // (أو الاتنين)، من غير ما يختار: بيتحرك للمطعم والأكل بيتجهز، ويستلمه
  // سخن لما يجهز. الأولوية: الجاهز أولاً، وبعدين الأقدم؛ وجوّه نفس
  // الأولوية الأقرب لموقع المطعم، واللي من غير موقع بيتاخد بالأقدم.
  // (v86) قبل ده كله: الأوردر الراجع ليّا (وجهته بتقرّبني من قاعدة يومي
  // 5 كم على الأقل) بيتقدّم على الكل؛ والأوردر الراجع لمندوب تاني قريب
  // من المطعم بيستنى 90 ثانية من إنشائه قبل ما يبقى قابل للحجز من عندي
  // (بيتفحص كل 30 ثانية مع nowTick).
  // (v86) مهلة الرجوع — الأوردر ده راجع لمندوب تاني (مش أنا)؟ مندوب
  // توصيل تاني متاح (أونلاين، مش في بريك، واصل، معاه قاعدة النهاردة،
  // قريب من المطعم، معهوش أوردر/مشوار نشط) ووجهة الأوردر بتقرّبه من
  // قاعدة يومه 5 كم على الأقل. لو أيوه، الأوردر بيستنى 90 ثانية من
  // إنشائه قبل ما يبقى قابل للحجز من عندي (عشان هو ياخده الأول).
  // صامت — من غير أي علامة على الأوردر.
  function isReturnOrderHeldBack(o: RestaurantOrder, rest: { lat: number | null; lng: number | null } | undefined): boolean {
    const destPos = o.addressLat != null && o.addressLng != null ? { lat: o.addressLat, lng: o.addressLng } : null
    const restPos = rest && rest.lat != null && rest.lng != null ? { lat: rest.lat, lng: rest.lng } : null
    if (!destPos || !restPos) return false
    if (Date.now() - o.createdAt >= RETURN_TRIP_HOLDBACK_MS) return false
    const today = cairoDateStr(Date.now())
    return state.drivers.some((d) => {
      if (d.code === myDriverCode) return false
      if (driverRoleOf(d) !== 'courier') return false
      if (!isDriverReachable(d, Date.now())) return false
      if (isDriverOnBreak(d)) return false
      if (!d.homeBase || d.homeBase.date !== today) return false
      if (d.currentLat == null || d.currentLng == null) return false
      const otherPos = { lat: d.currentLat, lng: d.currentLng }
      if (distanceKm(otherPos, restPos) > RETURN_TRIP_NEAR_RESTAURANT_KM) return false
      if (state.restaurantOrders.some((x) => x.driverCode === d.code && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(x.status))) return false
      if (state.rides.some((r) => r.driverCode === d.code && ['matched', 'driver_arrived', 'on_trip'].includes(r.status))) return false
      return returnTripGainKm(otherPos, d.homeBase, destPos) >= RETURN_TRIP_MIN_GAIN_KM
    })
  }
  useEffect(() => {
    if (appRole !== 'driver') return
    if (!state.driver.online) return
    // (v69) الإسناد التلقائي للمناديب بس — كابتن المشاوير مبياخدش
    // أوردرات مطاعم أصلاً.
    if (!isCourier) return
    // (v73) في بريك — مفيش إسناد تلقائي جديد لحد ما ينهي البريك.
    if (isDriverOnBreak(state.driver)) return
    if (myCurrentRide) return
    if (myActiveRestaurantOrder) return
    // (v45) معاك طلب معلّق إرجاعه — رجّع الأكل للمطعم الأول قبل أي طلب جديد.
    if (myPendingReturnOrder) return
    // (v68) اللوكيشن مقفول — مفيش إسناد تلقائي جديد لحد ما يرجع.
    if (locationOffRef.current) return
    if (autoClaimBusyRef.current) return
    // تنضيف المحاولات: الطلب اللي خرج من الحالات القابلة للحجز ميتحاولش
    // تاني — ما عدا المحوّلة (بتفضل قابلة للحجز فبتفضل في المجموعة عشان
    // مترجعلوش في نفس الجلسة).
    const claimableIds = new Set(state.restaurantOrders.filter((o) => CLAIMABLE_RESTAURANT_STATUSES.includes(o.status)).map((o) => o.id))
    for (const id of [...attemptedAutoClaimRef.current]) {
      if (!claimableIds.has(id)) attemptedAutoClaimRef.current.delete(id)
    }
    const candidates = state.restaurantOrders.filter((o) => CLAIMABLE_RESTAURANT_STATUSES.includes(o.status) && !o.driverCode && !attemptedAutoClaimRef.current.has(o.id))
    if (candidates.length === 0) return
    // (v86) مهلة الرجوع — الأوردر الراجع لمندوب تاني قريب من المطعم
    // بيستنى 90 ثانية من إنشائه قبل ما يبقى قابل للحجز من عندي.
    // (المحجوب مش بيتسجل محاولة — بيتعاد فحصه كل 30 ثانية مع nowTick.)
    const claimable = candidates.filter((o) => {
      const rest = state.restaurants.find((r) => r.id === o.restaurantId)
      return !isReturnOrderHeldBack(o, rest)
    })
    if (claimable.length === 0) return
    const today = cairoDateStr(Date.now())
    const myHomeBase =
      state.driver.homeBase?.date === today
        ? state.driver.homeBase
        : myDriverServerDoc?.homeBase?.date === today
          ? myDriverServerDoc.homeBase
          : null
    const withDist = claimable.map((o) => {
      const rest = state.restaurants.find((r) => r.id === o.restaurantId)
      const dist = driverPos && rest && rest.lat != null && rest.lng != null ? distanceKm(driverPos, { lat: rest.lat, lng: rest.lng }) : Infinity
      // (v86) أوردر راجع ليّا؟ — وجهته بتقرّبني من قاعدة يومي 5 كم
      // على الأقل. الراجع ليّا بيتقدّم على الجاهز والأقرب والأقدم.
      const destPos = o.addressLat != null && o.addressLng != null ? { lat: o.addressLat, lng: o.addressLng } : null
      const myGain = driverPos && destPos && myHomeBase ? returnTripGainKm(driverPos, myHomeBase, destPos) : 0
      return { o, dist, ready: o.status === 'ready' ? 0 : 1, isReturn: myGain >= RETURN_TRIP_MIN_GAIN_KM ? 0 : 1 }
    })
    withDist.sort((a, b) => a.isReturn - b.isReturn || a.ready - b.ready || a.dist - b.dist || a.o.createdAt - b.o.createdAt)
    const target = withDist[0].o
    attemptedAutoClaimRef.current.add(target.id)
    autoClaimBusyRef.current = true
    void (async () => {
      try {
        const ok = await claimOrder(target)
        if (ok) {
          showNotice(`تم إسناد طلب مطعم ليك تلقائيًا 🍽️ — ${target.restaurantName} → ${target.address} — خدمة التوصيل ${money(target.deliveryFee)}`)
          ring()
          // (v21) نافذة الإسناد — بتظهر 3 ثواني بس، والطلب بيفضل في القايمة تحت
          setAssignedPopup({ orderId: target.id, restaurantName: target.restaurantName, fee: target.deliveryFee })
        }
        // لو فشل (اتاخد من كابتن تاني) — مفيش إعادة محاولة لنفس الطلب
      } finally {
        autoClaimBusyRef.current = false
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appRole, state.driver.online, state.driver.code, state.driver.breakStartedAt, myCurrentRide, myActiveRestaurantOrder, myPendingReturnOrder, state.restaurantOrders, state.restaurants, state.drivers, driverPos, nowTick])

  // (v68) نهاية الشفت — الشفت خلص والكابتن لسه متاح من غير طلب نشط:
  // بينزل أوفلاين لوحده مع تنبيه. ولو معاه طلب نشط بيكمله الأول،
  // وبعدين ينزل لوحده لما الطلب يخلص (التأثير بيرجع يشتغل لما
  // الطلب النشط يختفي). بيتفحص كل 30 ثانية (nowTick) مش كل render.
  // (v95) حارس التحقق من السيرفر قبل القفل — شوف التعليق جوّه.
  const shiftCloseVerifyingRef = useRef(false)
  useEffect(() => {
    if (appRole !== 'driver') return
    if (!state.driver.online) return
    // (v69) القفل التلقائي لنهاية الشفت للمناديب بس — كابتن المشاوير
    // بيفتح ويقفل براحته (ملوش شفتات أصلاً).
    if (driverRoleOf(effectiveDriver) !== 'courier') return
    const shift: ShiftId = myDriverServerDoc?.shift ?? effectiveDriver.shift ?? 'none'
    if (shift === 'none') return
    const hours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
    // (v87) الفتح القسري من الأدمن/المتابعة — العلَم بيغطي نسخة الشفت
    // اللي بتبدأ بعد لحظة الفتح لحد نهايتها؛ قبل بدايتها (نافذة ما قبل
    // الشفت) التأثير بيتخطاه ويفضل متاح. لما النسخة دي تخلص، التأثير
    // بيشتغل عادي وبيمسح العلَم. التاريخ ضروري مش boolean بس — شفت 2
    // بينتهي 03:00 وبعدها «قبل بداية شفت النهاردة» بتبقى صح تاني فوراً،
    // فلو العلَم boolean كان هيفضل ساري للأبد.
    const forceOpenAt = myDriverServerDoc?.shiftForceOpenAt ?? state.driver.shiftForceOpenAt ?? null
    if (forceOpenAt != null && forceOpenStillValid(shift, hours, forceOpenAt, new Date(nowTick))) return
    if (shiftActiveAt(shift, hours, new Date(nowTick))) return
    if (myActiveRestaurantOrder || myCurrentRide || myPendingReturnOrder) return
    // (v95) قبل القفل التلقائي لازم تأكيد من السيرفر نفسه — الحالة
    // المحلية ممكن تبقى قديمة: في 11 ديسمبر الساعة 14:34 التأثير قفل
    // شفت مفتوح قسري (اتفتح 14:31) بعد 3 دقايق بس، وهو لسه شغال في
    // الأوردر — العلَم والأوردر كانوا على السيرفر بس التطبيق لسه
    // مسحبهمش (شبكة ضعيفة)، فالحالة المحلية شافت «مفيش علم ومفيش
    // أوردر» وقفلت. دلوقتي: بنقرا مستند السواق من السيرفر؛ لو العلَم
    // ساري مبيقفلش وبيرجّع العلَم للحالة المحلية، ولو القراءة نفسها
    // فشلت مبيقفلش وبيستنى الجولة الجاية — القفل التلقائي مبيشتغلش
    // أبداً على بيانات مش مؤكدة. الشفت المفتوح قسري ميتقفلش إلا لما
    // نسخته تخلص أو لما المتابعة/الأدمن يقفلوه.
    if (shiftCloseVerifyingRef.current) return
    shiftCloseVerifyingRef.current = true
    const closeCode = myDriverCode
    const closeShift = shift
    const closeHours = hours
    const closeForceOpenAt = forceOpenAt
    void (async () => {
      try {
        const checked = await loadDocChecked('drivers', closeCode)
        if (!checked.ok) return
        const serverForceOpenAt = typeof checked.doc?.shiftForceOpenAt === 'number' ? checked.doc.shiftForceOpenAt : null
        if (serverForceOpenAt != null && forceOpenStillValid(closeShift, closeHours, serverForceOpenAt, new Date())) {
          update({ driver: { ...stateRef.current.driver, shiftForceOpenAt: serverForceOpenAt } })
          return
        }
        const d = stateRef.current.driver
        const pending = stateRef.current.restaurantOrders.filter((o) => o.driverCode === closeCode && CLAIMABLE_RESTAURANT_STATUSES.includes(o.status))
        for (const o of pending) void updateRestaurantOrder(o.id, { driverCode: null, driverName: null, driverPhone: null })
        // (v73) الشفت خلص والبريك لسه شغال — البريك بينتهي مع الشفت
        // (القطعة اللي خلصت بتتضاف للمستخدم في الشفت ده). بتتطوى في
        // نفس التحديث عشان update بيستبدل كائن السواق كله — تحديث
        // منفصل كان هيرجّع البريك تاني.
        const breakEnd = isDriverOnBreak(d)
          ? { breakStartedAt: null, breakUsedMinutes: breakUsedInShift(d, d.breakShiftKey ?? '') + breakElapsedMinutes(d, Date.now()) }
          : {}
        // (v87) النسخة المغطاة خلصت — العلَم بيتمسح مع القفل التلقائي.
        const clearForceOpen = closeForceOpenAt != null || serverForceOpenAt != null ? { shiftForceOpenAt: null } : {}
        update({ driver: { ...d, online: false, onlineSince: null, ...breakEnd, ...clearForceOpen } })
        onlineValidationRef.current = null
        if (driverCodeIsCurrent(d)) {
          void saveDoc('drivers', d.code, { online: false, onlineSince: null, ...breakEnd, ...clearForceOpen })
        }
        void saveMonitoringAlert({
          id: `shiftend-${closeCode}-${new Date(nowTick).toISOString().slice(0, 10)}-${closeShift}`,
          driverCode: closeCode,
          driverName: displayDriverName(effectiveDriver),
          kind: 'shiftEnded',
          orderId: null,
          message: `🌙 الشفت خلص — ${displayDriverName(effectiveDriver)} نزل أوفلاين لوحده`,
          createdAt: Date.now(),
          resolved: true,
          lat: null,
          lng: null,
        })
        showNotice('شفتك خلص — نزلناك أوفلاين، استريح 🌙')
      } finally {
        shiftCloseVerifyingRef.current = false
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appRole, state.driver.online, nowTick, myActiveRestaurantOrder, myCurrentRide, myPendingReturnOrder])

  // (v73) البريك — إنهاء تلقائي: الساعة خلصت (المتبقي صفر) أو
  // اتسند أوردر وهو في بريك (تحويل من الأدمن/الدعم — شبكة أمان) أو
  // الشفت خلص. بيتفحص كل 30 ثانية (nowTick). ملحوظة: إنهاء البريك
  // عند نهاية الشفت متغطي كمان في تأثير نهاية الشفت فوق (بيطويه في
  // نفس تحديث الأوفلاين) — ده احتياطي لو التأثير ده سبق.
  useEffect(() => {
    if (appRole !== 'driver') return
    if (!isCourier) return
    if (!isDriverOnBreak(state.driver)) return
    // شبكة أمان: أوردر نشط ظهر وهو في بريك — البريك بينتهي فوراً
    // (المفروض ميتسندلوش أصلاً، بس التحويل اليدوي ممكن يعدّي).
    if (myActiveRestaurantOrder || myCurrentRide) {
      void endBreak('order')
      return
    }
    const shift: ShiftId = myDriverServerDoc?.shift ?? effectiveDriver.shift ?? 'none'
    if (shift === 'none') {
      void endBreak('shift')
      return
    }
    const hours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
    if (!shiftActiveAt(shift, hours, new Date(nowTick))) {
      void endBreak('shift')
      return
    }
    if (breakRemainingForShift(state.driver, shift, hours, nowTick) <= 0) {
      void endBreak('budget')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appRole, state.driver.breakStartedAt, state.driver.breakUsedMinutes, state.driver.breakShiftKey, nowTick, myActiveRestaurantOrder, myCurrentRide])

  // (v68) محرك المراقبة — بيشتغل على جهاز الأدمن أو موظف المتابعة (كل
  // 30 ثانية، nowTick): تأخير المراحل + مهلة تأكيد التوصيل (5 دقايق) +
  // خمول/وقوف + أوفلاين في نص الشفت + تقرير الشفت لما يخلص. التنبيهات
  // بتتكتب في monitoringAlerts بمعرّف حتمي (نفس الحادثة = نفس المعرّف)
  // فمبتتكررش، والحلّ بيتم من شاشة المتابعة أو لوحة الإدارة. ملحوظة:
  // المراقبة شغالة طول ما جهاز أدمن أو مشرف فاتح التطبيق — مفيش سيرفر
  // بيراقب من نفسه (نفس قيد الدعم: مفيش FCM من غير Blaze).
  const monitorPosRef = useRef(new Map<string, { lat: number; lng: number; movedAt: number }>())
  const monitorIdleMinRef = useRef(new Map<string, number>())
  const monitorDistRef = useRef(new Map<string, number>())
  const monitorOfflineRef = useRef(new Map<string, number>())
  const monitorPrevOnlineRef = useRef(new Map<string, boolean>())
  const monitorPrevShiftActiveRef = useRef(new Map<string, boolean>())
  const monitorWrittenReportsRef = useRef(new Set<string>())
  // (v69) أول دخول أونلاين في كل شفت (مفتاح: كود-تاريخ-شفت) — لحساب
  // دقايق التأخر في التقرير؛ ومفاتيح الشفتات اللي اتسجّلت غايبة.
  const monitorFirstOnlineRef = useRef(new Map<string, number>())
  const monitorAbsentRef = useRef(new Set<string>())
  useEffect(() => {
    if (!firebaseEnabled) return
    if (!isAdmin && !isMonitor) return
    const now = nowTick
    const hours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
    const alerts = state.monitoringAlerts
    const hasAlert = (id: string) => alerts.some((a) => a.id === id)
    const dateStr = (ms: number) => {
      const d = new Date(ms)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    // 1) تأخير المراحل + مهلة تأكيد التوصيل (5 دقايق بعد الوصول)
    for (const o of state.restaurantOrders) {
      if (!o.driverCode) continue
      const driver = state.drivers.find((d) => d.code === o.driverCode)
      const driverLabel = displayDriverName(driver ?? { name: o.driverName, phone: o.driverPhone, code: o.driverCode ?? undefined })
      const rest = state.restaurants.find((r) => r.id === o.restaurantId)
      if (CLAIMABLE_RESTAURANT_STATUSES.includes(o.status) && o.claimedAt) {
        const dist = driver?.currentLat != null && driver?.currentLng != null && rest?.lat != null && rest?.lng != null
          ? distanceKm({ lat: driver.currentLat, lng: driver.currentLng }, { lat: rest.lat, lng: rest.lng })
          : 0
        if (isStageLate('toPickup', o.claimedAt, dist, now) && !(o.late && o.lateStage === 'toPickup')) {
          void updateRestaurantOrder(o.id, { late: true, lateStage: 'toPickup' })
          void saveMonitoringAlert({ id: `late-${o.id}-toPickup`, driverCode: o.driverCode, driverName: driverLabel, kind: 'latePickup', orderId: o.id, orderNo: displayNoFor(o.orderNo, o.id), message: `⏰ تأخر في الاستلام — ${driverLabel} لسه مستلمش طلب #${displayNoFor(o.orderNo, o.id)} من ${o.restaurantName}`, createdAt: now, resolved: false, lat: null, lng: null })
        }
      }
      if (o.status === 'picked_up') {
        // (v68) بداية عداد التوصيل = الاستلام من المطعم، أو الاستلام من
        // المندوب العطلان لو الطلب اتحوّل عطل (الساعة بتبدأ من التحويل).
        const stageStart = o.breakdown?.handedOverAt ?? o.pickedUpAt
        const dist = rest?.lat != null && rest?.lng != null && o.addressLat != null && o.addressLng != null
          ? distanceKm({ lat: rest.lat, lng: rest.lng }, { lat: o.addressLat, lng: o.addressLng })
          : 0
        if (isStageLate('toDeliver', stageStart, dist, now) && !(o.late && o.lateStage === 'toDeliver')) {
          void updateRestaurantOrder(o.id, { late: true, lateStage: 'toDeliver' })
          void saveMonitoringAlert({ id: `late-${o.id}-toDeliver`, driverCode: o.driverCode, driverName: driverLabel, kind: 'lateDeliver', orderId: o.id, orderNo: displayNoFor(o.orderNo, o.id), message: `⏰ تأخر في التوصيل — ${driverLabel} لسه مسلّمش طلب #${displayNoFor(o.orderNo, o.id)} للعميل`, createdAt: now, resolved: false, lat: null, lng: null })
        }
        if (o.arrivedAt && now - o.arrivedAt > 5 * 60 * 1000 && !hasAlert(`lateconfirm-${o.id}`)) {
          void saveMonitoringAlert({ id: `lateconfirm-${o.id}`, driverCode: o.driverCode, driverName: driverLabel, kind: 'lateConfirm', orderId: o.id, orderNo: displayNoFor(o.orderNo, o.id), message: `⏰ وصل من 5 دقايق ولسه مأكدش التوصيل — ${driverLabel}، طلب #${displayNoFor(o.orderNo, o.id)} — أكّد التوصيل`, createdAt: now, resolved: false, lat: null, lng: null })
        }
      }
    }
    // 2) حركة/خمول/أوفلاين/تقرير شفت لكل مندوب توصيل — كابتن المشاوير
    // (v69) ملوش شفتات ولا مراقبة شفتات: بيبان على الخريطة بس.
    for (const d of state.drivers) {
      const shift = d.shift
      const shiftActive = shift !== 'none' && shiftActiveAt(shift, hours, new Date(now))
      const wasActive = monitorPrevShiftActiveRef.current.get(d.code) ?? shiftActive
      const wasOnline = monitorPrevOnlineRef.current.get(d.code) ?? d.online
      if (driverRoleOf(d) !== 'courier') {
        monitorPrevOnlineRef.current.set(d.code, d.online)
        monitorPrevShiftActiveRef.current.set(d.code, shiftActive)
        continue
      }
      const driverLabel = displayDriverName(d)
      if (d.currentLat != null && d.currentLng != null) {
        const prev = monitorPosRef.current.get(d.code)
        if (prev) {
          const movedM = distanceM({ lat: prev.lat, lng: prev.lng }, { lat: d.currentLat, lng: d.currentLng })
          if (movedM > 50) {
            monitorDistRef.current.set(d.code, (monitorDistRef.current.get(d.code) ?? 0) + movedM / 1000)
            monitorPosRef.current.set(d.code, { lat: d.currentLat, lng: d.currentLng, movedAt: now })
            for (const a of alerts) {
              if ((a.kind === 'idle' || a.kind === 'noMove') && a.driverCode === d.code && !a.resolved) {
                void saveDoc('monitoringAlerts', a.id, { resolved: true })
              }
            }
          }
        } else {
          monitorPosRef.current.set(d.code, { lat: d.currentLat, lng: d.currentLng, movedAt: now })
        }
      }
      const pos = monitorPosRef.current.get(d.code)
      const stationaryMin = pos ? (now - pos.movedAt) / 60000 : 0
      const activeOrder = state.restaurantOrders.find((o) => o.driverCode === d.code && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status))
      const activeRide = state.rides.find((r) => r.driverCode === d.code && ['matched', 'driver_arrived', 'on_trip'].includes(r.status))
      if (d.online) {
        // (v73) البريك مش خمول — لا دقايق خمول ولا تنبيه خمول وهو في
        // بريك (التنبيه لو وقف 15 دقيقة من غير أوردر مبيطلعش في البريك).
        if (!activeOrder && !activeRide && !isDriverOnBreak(d)) {
          monitorIdleMinRef.current.set(d.code, (monitorIdleMinRef.current.get(d.code) ?? 0) + 0.5)
          if (stationaryMin > 15 && !hasAlert(`idle-${d.code}-${dateStr(now)}`)) {
            void saveMonitoringAlert({ id: `idle-${d.code}-${dateStr(now)}`, driverCode: d.code, driverName: driverLabel, kind: 'idle', orderId: null, message: `😴 خمول — ${driverLabel} متاح من غير أوردر وواقف بقاله أكتر من 15 دقيقة`, createdAt: now, resolved: false, lat: d.currentLat ?? null, lng: d.currentLng ?? null })
          }
        } else if (activeOrder && stationaryMin > 10 && !hasAlert(`nomove-${d.code}-${activeOrder.id}`)) {
          void saveMonitoringAlert({ id: `nomove-${d.code}-${activeOrder.id}`, driverCode: d.code, driverName: driverLabel, kind: 'noMove', orderId: activeOrder.id, orderNo: displayNoFor(activeOrder.orderNo, activeOrder.id), message: `🛑 واقف — ${driverLabel} معاه طلب #${displayNoFor(activeOrder.orderNo, activeOrder.id)} وواقف بقاله أكتر من 10 دقايق`, createdAt: now, resolved: false, lat: d.currentLat ?? null, lng: d.currentLng ?? null })
        }
      }
      // (v69) اختفاء — أونلاين في شفته بس مفيش نبضة من 10 دقايق (نت
      // مقفول أو التطبيق اتقفل): تنبيه مرة واحدة كل ساعة؛ لما النبضة
      // ترجع بيتحلّ لوحده. آخر موقع + آخر ظهور في التنبيه.
      if (d.online && shiftActive) {
        if (isDriverVanished(d, now)) {
          const vid = `vanished-${d.code}-${dateStr(now)}-${new Date(now).getHours()}`
          if (!hasAlert(vid)) {
            const lastSeen = d.lastHeartbeat ?? d.onlineSince ?? now
            void saveMonitoringAlert({ id: vid, driverCode: d.code, driverName: driverLabel, kind: 'vanished', orderId: null, message: `📵 ${driverTitle(d)} مختفي — مفيش اتصال من 10 دقائق (آخر ظهور ${new Date(lastSeen).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} — آخر موقع معروف على الخريطة)`, createdAt: now, resolved: false, lat: d.currentLat ?? null, lng: d.currentLng ?? null })
          }
        } else {
          for (const a of alerts) {
            if (a.kind === 'vanished' && a.driverCode === d.code && !a.resolved) {
              void saveDoc('monitoringAlerts', a.id, { resolved: true })
            }
          }
        }
      }
      // (v69) تأخر/غياب عن الشفت — متأخر بعد 10 دقايق من بداية الشفت،
      // غايب بعد 30 دقيقة. التتبع بمفتاح الشفت (كود-تاريخ-شفت) عشان
      // شفت 15–03 بدايته امبارح بالليل. أول دخول أونلاين في الشفت
      // بيتسجّل مرة واحدة (دخول تاني بعد انقطاع مبيحسبش تأخر جديد).
      if (shift !== 'none' && shiftActive) {
        const startMs = shiftStartDate(shift, hours, new Date(now)).getTime()
        const instKey = `${d.code}-${dateStr(startMs)}-${shift}`
        if (d.online && !monitorFirstOnlineRef.current.has(instKey)) {
          monitorFirstOnlineRef.current.set(instKey, now)
        }
        const status = lateStatusForShift(shift, hours, new Date(now), d.online)
        if (status === 'late' && !hasAlert(`lateshift-${instKey}`)) {
          void saveMonitoringAlert({ id: `lateshift-${instKey}`, driverCode: d.code, driverName: driverLabel, kind: 'lateShift', orderId: null, message: lateShiftAlertMessage(driverLabel, SHIFT_LABELS[shift], new Date(startMs).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })), createdAt: now, resolved: false, lat: null, lng: null })
        }
        if (status === 'absent' && !monitorAbsentRef.current.has(instKey)) {
          monitorAbsentRef.current.add(instKey)
          void saveMonitoringAlert({ id: `absentshift-${instKey}`, driverCode: d.code, driverName: driverLabel, kind: 'absentShift', orderId: null, message: absentShiftAlertMessage(driverLabel, SHIFT_LABELS[shift]), createdAt: now, resolved: false, lat: null, lng: null })
        }
        if (d.online) {
          // دخل متأخر — تنبيه التأخر بيتحلّ (الغياب بيفضل مسجّل في التقرير)
          for (const a of alerts) {
            if (a.kind === 'lateShift' && a.driverCode === d.code && !a.resolved) {
              void saveDoc('monitoringAlerts', a.id, { resolved: true })
            }
          }
        }
      }
      if (wasOnline && !d.online && shiftActive && !activeOrder && !activeRide) {
        monitorOfflineRef.current.set(d.code, (monitorOfflineRef.current.get(d.code) ?? 0) + 1)
        if (!hasAlert(`offmid-${d.code}-${dateStr(now)}`)) {
          void saveMonitoringAlert({ id: `offmid-${d.code}-${dateStr(now)}`, driverCode: d.code, driverName: driverLabel, kind: 'offlineMidShift', orderId: null, message: `📴 أوفلاين في نص الشفت — ${driverLabel} نزل أوفلاين والشفت لسه شغال`, createdAt: now, resolved: false, lat: null, lng: null })
        }
      }
      if (!wasOnline && d.online) {
        for (const a of alerts) {
          if (a.kind === 'offlineMidShift' && a.driverCode === d.code && !a.resolved) {
            void saveDoc('monitoringAlerts', a.id, { resolved: true })
          }
        }
      }
      // (v69) قفل شفت مؤجل — الأدمن/المشرف طلب قفل شفت مندوب معاه
      // أوردر نشط: أول ما يسلّم (مفيش طلب نشط ولا رحلة ولا إرجاع
      // معلّق) الشفت بتتقفل لوحدها من هنا. لو هو أوفلاين أصلاً مفيش
      // حاجة تتنفذ (هتتنفذ أول ما يرجع أونلاين ويسلّم).
      if (d.shiftCloseRequested != null && d.online) {
        const pendingReturn = state.restaurantOrders.some((o) => o.driverCode === d.code && o.returnRequired === true && !o.returnedAt)
        if (!activeOrder && !activeRide && !pendingReturn) {
          void saveDoc('drivers', d.code, { online: false, onlineSince: null, shiftCloseRequested: null, shiftForceOpenAt: null })
          void saveMonitoringAlert({ id: `shiftend-${d.code}-${dateStr(now)}-${shift}`, driverCode: d.code, driverName: driverLabel, kind: 'shiftEnded', orderId: null, message: `🔒 الشفت اتقفلت — ${driverLabel} سلّم الأوردر والشفت اتقفلت (طلب إغلاق من الأدمن/المشرف)`, createdAt: now, resolved: true, lat: null, lng: null })
        }
      }
      // تقرير الشفت لما يخلص — بيتكتب مرة واحدة (المعرّف حتمي + حارس الجلسة)
      if (wasActive && !shiftActive && shift !== 'none') {
        const startH = shift === 'shift1' ? hours.shift1Start : hours.shift2Start
        const startD = new Date(now)
        startD.setHours(startH, 0, 0, 0)
        let startMs = startD.getTime()
        if (startMs > now) startMs -= 24 * 3600 * 1000
        const reportId = `shift-${d.code}-${dateStr(startMs)}-${shift}`
        if (!monitorWrittenReportsRef.current.has(reportId)) {
          monitorWrittenReportsRef.current.add(reportId)
          const delivered = state.restaurantOrders.filter((o) => o.driverCode === d.code && o.status === 'delivered' && (o.deliveredAt ?? 0) >= startMs && (o.deliveredAt ?? 0) <= now)
          const ridesDone = state.rides.filter((r) => r.driverCode === d.code && r.status === 'completed' && (r.completedAt ?? 0) >= startMs && (r.completedAt ?? 0) <= now)
          const durations = delivered.map((o) => ((o.deliveredAt ?? 0) - (o.breakdown?.handedOverAt ?? o.claimedAt ?? o.createdAt)) / 60000).filter((m) => m >= 0)
          const idleMin = Math.round(monitorIdleMinRef.current.get(d.code) ?? 0)
          const distKm = Math.round((monitorDistRef.current.get(d.code) ?? 0) * 10) / 10
          const offCount = monitorOfflineRef.current.get(d.code) ?? 0
          // (v69) دقايق التأخر (من أول دخول أونلاين في الشفت) + الغياب
          // (مدخلش خالص أو دخل بعد 30 دقيقة) + دقايق انقطاع النت
          // المسجلة في الفترة دي.
          const instKey = `${d.code}-${dateStr(startMs)}-${shift}`
          const firstOnline = monitorFirstOnlineRef.current.get(instKey) ?? null
          const lateMin = firstOnline != null ? Math.max(0, Math.round((firstOnline - startMs) / 60000)) : 0
          const absent = firstOnline == null || (firstOnline - startMs) > 30 * 60 * 1000
          const offMin = state.offlineGaps.filter((g) => g.driverCode === d.code && g.from >= startMs && g.from <= now).reduce((s, g) => s + (g.minutes ?? 0), 0)
          // (v73) دقايق البريك في الشفت دي — من مستند السواق (المستخدم
          // في نسخة الشفت + القطعة اللي لسه شغالة لو البريك مخلصش
          // مع نهاية الشفت)، مش من العدادات المحلية. مش محسوبة خمول
          // ولا أوفلاين — رقم لوحده.
          const breakKey = breakShiftKeyFor(d.code, shift, startMs)
          const breakMin = Math.round(breakUsedInShift(d, breakKey) + breakElapsedMinutes(d, now))
          monitorFirstOnlineRef.current.delete(instKey)
          monitorIdleMinRef.current.set(d.code, 0)
          monitorDistRef.current.set(d.code, 0)
          monitorOfflineRef.current.set(d.code, 0)
          void saveShiftReport({
            id: reportId,
            driverCode: d.code,
            driverName: driverLabel,
            shift,
            date: dateStr(startMs),
            startedAt: startMs,
            endedAt: now,
            ordersDelivered: delivered.length,
            ridesCompleted: ridesDone.length,
            avgMinutesPerOrder: durations.length > 0 ? Math.round(durations.reduce((s, m) => s + m, 0) / durations.length) : 0,
            idleMinutes: idleMin,
            lateCount: delivered.filter((o) => o.late).length,
            distanceKm: distKm,
            offlineCount: offCount,
            offlineMinutes: offMin,
            lateMinutes: lateMin,
            absent,
            breakMinutes: breakMin,
            createdAt: now,
          })
        }
      }
      monitorPrevOnlineRef.current.set(d.code, d.online)
      monitorPrevShiftActiveRef.current.set(d.code, shiftActive)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isMonitor, nowTick])

  // (v21) نافذة الإسناد التلقائي بتختفي لوحدها بعد 3 ثواني — والضغطة
  // عليها بتقفلها بدري. الطلب نفسه بيفضل في القايمة تحت على طول.
  useEffect(() => {
    if (!assignedPopup) return
    const t = setTimeout(() => setAssignedPopup(null), 3000)
    return () => clearTimeout(t)
  }, [assignedPopup])

  // (v19) لو المطعم لغى طلب مسند ليّا — الحجز بيتفك والكابتن بيتنبّه.
  // (إلغاء المطعم بيسيب driverCode زي ما هو عمداً عشان الإلغاء يوصل
  // للكابتن من اشتراكه — غير كده مكنش هيعرف إن طلبه اتلغى.)
  useEffect(() => {
    if (appRole !== 'driver') return
    const mineIds = new Set(state.restaurantOrders.filter((o) => o.driverCode === myDriverCode && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status)).map((o) => o.id))
    for (const id of [...myAssignedOrderIdsRef.current]) {
      if (mineIds.has(id)) continue
      const o = state.restaurantOrders.find((x) => x.id === id)
      if (o && o.status === 'cancelled') {
        // (v45) الإلغاء مع إرجاع — التنبيه بيقول للكابتن يرجّع الأكل ويستلم
        // تمنه، مش «المطعم لغى الطلب» (المطعم ملغاش حاجة هنا).
        if (o.returnRequired && !o.returnedAt) {
          showNotice(`الطلب #${orderDisplayNo(o)} اتلغى — رجّع الأكل لـ ${o.restaurantName} واستلم ${money(returnAmountFor(o))} من المطعم ↩️`)
        } else {
          showNotice(`المطعم لغى الطلب من ${o.restaurantName} — التوصيل اتلغى`)
        }
        ring()
      }
      myAssignedOrderIdsRef.current.delete(id)
    }
    for (const id of mineIds) myAssignedOrderIdsRef.current.add(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appRole, state.restaurantOrders, myDriverCode])

  // الصفحة الرئيسية للكابتن (v6) — لوحة داكنة على شبه الديمو: حالة العمل + نوع المركبة + مكسب اليوم + الطلبات
  // مكسب اليوم من رحلات الكابتن نفسه بس (محسوب هنا قبل التعريف لأن حسابات المحفظة بتيجي بعده في الملف)
  // (v68) شغل اليوم — عدد بس، من غير «مكسب»: الكابتن مبيكسبش من
  // المشاوير ولا التوصيل — كل الدخل للإدارة، وهو بياخد مرتب شهري
  // ثابت. المستحق عليه للإدارة بيتعرض من ملفه (owedToAdmin).
  // (v69) كابتن المشاوير: مكسبه = الأجرة ناقص عمولة 10% (مش مرتب).
  const driverToday = (() => {
    const start = periodStartMs('day')
    const done = state.rides.filter((r) => r.driverCode === myDriverCode && r.status === 'completed' && walletRideTime(r) >= start)
    const deliveries = state.restaurantOrders.filter((o) => o.driverCode === myDriverCode && o.status === 'delivered' && walletDeliveryTime(o) >= start)
    const rate = state.admin.rideCommissionRate ?? 0.1
    const commission = Math.round(done.reduce((s, r) => s + commissionFor(r.fare ?? 0, rate), 0) * 100) / 100
    const earnings = Math.round(done.reduce((s, r) => s + (r.fare ?? 0) - commissionFor(r.fare ?? 0, rate), 0) * 100) / 100
    return {
      count: done.length,
      deliveries: deliveries.length,
      earnings,
      commission,
    }
  })()
  /** مطعم طلب الأكل (v12) — للكابتن */
  const restaurantForOrder = (o: RestaurantOrder) => state.restaurants.find((x) => x.id === o.restaurantId) ?? null

  /** (v88) فتح اتجاهات جوجل في تطبيق/متصفح جوجل من جوّه تطبيق
   *  الكاباسيتور — لينك <a target="_blank"> العادي مبيتفتحش في
   *  الـ WebView على التليفون، فبنفتحه ببلجن Browser؛ ولو فشل
   *  (ويب/متصفح عادي) بنرجع لـ window.open. */
  const openExternalMaps = async (target: { lat: number; lng: number } | null) => {
    if (!target) return
    const url = `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`
    setNavChooser(null)
    try {
      await Browser.open({ url })
    } catch {
      window.open(url, '_blank')
    }
  }

  /** (v73) يفتح نافذة اختيار الملاحة لطلب مطعم — الهدف من
   *  navChooserTargetForOrder (المطعم قبل الاستلام، العميل بعدها).
   *  خريطة التطبيق: طلب مسند/مستلم ليّا → startNav (الهدف أصلاً مضبوط
   *  على نفس الطلب). (v90) طلب مش مسند ليّا مبيتفتحلوش ملاحة أصلاً —
   *  المندوب ما بيختارش أوردرات. */
  const openOrderNavChooser = (o: RestaurantOrder) => {
    const rest = restaurantForOrder(o)
    const target = navChooserTargetForOrder(o, rest)
    const isMine = o.driverCode === myDriverCode
    setNavChooser({
      title: o.status === 'picked_up' ? `🧭 اتجه للعميل — طلب #${orderDisplayNo(o)}` : `🧭 اتجه للمطعم — ${rest?.name ?? o.restaurantName}`,
      target: target ? { lat: target.lat, lng: target.lng, label: target.label } : null,
      onInApp: () => {
        // (v88) نفس حارس handleNavStartClick: طلب بتاعي ومفيش GPS —
        // الدوسة ترد بتنبيه واضح ومبتشغّلش الملاحة (قبل كده startNav
        // كانت بتتنادى والـ effect بيرجع بصمت من غير طريق ولا تنبيه).
        // النافذة بتفضل مفتوحة عشان يجرّب تاني أول ما الـ GPS ييجي.
        // (v90) طلب مش مسند ليّا: مفيش ملاحة ولا حجز — المندوب
        // ما بيختارش أوردرات.
        if (!isMine) {
          showNotice('الأوردر ده مش مسند لك.')
          return
        }
        if (!driverPos) {
          showNotice('موقعك لسه موصلش — شغّل الـ GPS واستنى ثواني وحاول تاني.')
          return
        }
        setNavChooser(null)
        startNav()
      },
    })
  }

  /** (v73) يفتح نافذة اختيار الملاحة لمشوار — نقطة الركوب قبل الوصول،
   *  الوجهة بعد الوصول. خريطة التطبيق = الخريطة اللي ظاهرة فوق في
   *  كارت الرحلة (المشاوير ملهاش ملاحة OSRM جوّه التطبيق لسه). */
  const openRideNavChooser = (ride: Ride, driverArrived: boolean) => {
    const target = navChooserTargetForRide(ride, driverArrived)
    setNavChooser({
      title: driverArrived ? `🧭 اتجه للوجهة — رحلة ${ride.orderNo}` : `🧭 اتجه لنقطة الركوب — رحلة ${ride.orderNo}`,
      target: { lat: target.lat, lng: target.lng, label: target.label },
      onInApp: () => { setNavChooser(null) },
      inAppNote: 'خريطة التطبيق ظاهرة فوق في كارت الرحلة 👆',
    })
  }

  /** بلوك موقع المطعم في كروت الكابتن (v12) — عنوان + مسافة من الكابتن +
   *  (v73) زرار «اتجه للمطعم» بيفتح نافذة اختيار الملاحة (خريطة
   *  التطبيق أو خريطة خارجية) بدل اتجاهات جوجل المباشرة. */
  const driverRestaurantLoc = (o: RestaurantOrder) => {
    const rest = restaurantForOrder(o)
    if (!rest) return null
    if (rest.lat == null || rest.lng == null) {
      return <div className="muted">📍 {rest.address} — موقع المطعم لسه متحددش على الخريطة.</div>
    }
    // (v33) الملاحة شغالة على نفس الطلب ولسه قبل الاستلام؟ المسافة من الطريق
    // المتبقي مش الخط المستقيم (نفس الهدف اللي اللافتة بتعرضه).
    const roadM = o.status !== 'picked_up' ? navRemainingMFor(o) : null
    const dist = roadM != null
      ? Math.round((roadM / 1000) * 10) / 10
      : driverPos
        ? distanceKm(driverPos, { lat: rest.lat, lng: rest.lng })
        : null
    return (
      <div>
        <div className="muted">📍 {rest.name} — {rest.address}{dist != null ? ` — على بعد ${dist} كم منك` : ''}</div>
        <button type="button" className="btn small" onClick={() => openOrderNavChooser(o)}><IconNav /> 🧭 اتجه للمطعم</button>
      </div>
    )
  }

  /** (v91) بلوك عنوان العميل اتشال من هنا — شيت الأوردر الجديد
   *  (شاشة 4) بيرسم العنوان والمسافة جوّه كارت بيانات العميل بنفسه،
   *  وزرار «اتجه للعميل» بقى في فوتر الإجراءات. */

  /** (v20) صندوق حساب الفلوس في كروت طلبات المطاعم للكابتن — الكابتن
   *  بيدفع للمطعم تمن الأكل بس، وأجرته هي أجرة التوصيل، وبيستلم من
   *  العميل الأكل + التوصيل كاش.
   *  (v21) العرض بقى على مراحل: قبل الحجز كل السطور (عشان يقرر)،
   *  وبعد الإسناد «هتدفع للمطعم» أولاً وبوضوح، وبعد الاستلام
   *  «هتستلم من العميل» أولاً وبوضوح. */
  /** (v22) تحديث موقع الكابتن يدوياً من زرار التحديث على الخريطة —
   *  بيقرأ الـ GPS من جديد وبيعرض موقعه الجديد على الخريطة. */
  async function refreshDriverLocation() {
    try {
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 })
      update({ driver: { ...state.driver, currentLat: pos.coords.latitude, currentLng: pos.coords.longitude } })
      if (driverCodeIsCurrent(state.driver)) {
        void saveDoc('drivers', state.driver.code, { currentLat: pos.coords.latitude, currentLng: pos.coords.longitude })
      }
    } catch {
      showNotice('تعذّر تحديد موقعك — تأكد إن الـ GPS شغال وإذن الموقع متوافق عليه.')
    }
  }

  /** (v46) تفعيل متابعة الخريطة — الخريطة بتركّز على موقع الكابتن
   *  (زوم الشارع أول مرة، وبعدها pan بس) لحد ما يسحب الخريطة بإيده. */
  const activateMapFollow = () => {
    setMapFollow(true)
    setMapFollowKey((k) => k + 1)
  }

  /** (v46) إعادة تمركز — من زرار 🎯 أو زرار البوصلة: ركّز الخريطة على
   *  موقعي الحي واستأنف المتابعة. لو الموقع لسه موصلش، حاول قراءة
   *  GPS جديدة الأول؛ لو فشلت، تنبيه واضح بدل الدوسة الميتة. */
  async function recenterMap() {
    let pos = driverPos
    if (!pos) {
      try {
        const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 })
        update({ driver: { ...state.driver, currentLat: p.coords.latitude, currentLng: p.coords.longitude } })
        pos = { lat: p.coords.latitude, lng: p.coords.longitude }
      } catch {
        showNotice('موقعك لسه موصلش — شغّل الـ GPS واستنى ثواني وحاول تاني.')
        return
      }
    }
    const map = captainMapRef.current
    if (map) {
      const z = map.getZoom()
      map.setView([pos.lat, pos.lng], z >= 15 ? z : 16)
    }
    activateMapFollow()
  }

  /** (v22) وقت الوصول المتوقع بالدقايق — من مكان الكابتن الحي للمحطة
   *  الجاية: المطعم قبل الاستلام، وعنوان العميل بعد الاستلام. سرعة
   *  المدينة ~25 كم/س، وبحد أدنى دقيقة واحدة. null لو مفيش إحداثيات.
   *  (v33) لما الملاحة شغالة على نفس الطلب: الوقت من الطريق الحقيقي
   *  مش الخط المستقيم — مدة OSRM متناسبة مع المتبقي، وإلا المتبقي على
   *  سرعة 25 كم/س. من غير طريق نشط، الحساب القديم زي ما هو. */
  const orderEtaMinutes = (o: RestaurantOrder): number | null => {
    const roadM = navRemainingMFor(o)
    if (roadM != null) {
      if (navRoute && navRoute.durationS > 0 && navRoute.totalM > 0) {
        return Math.max(1, Math.round(((navRoute.durationS * roadM) / navRoute.totalM) / 60))
      }
      return Math.max(1, Math.round((roadM / 1000 / 25) * 60))
    }
    const rest = restaurantForOrder(o)
    const target = o.status === 'picked_up'
      ? (o.addressLat != null && o.addressLng != null ? { lat: o.addressLat, lng: o.addressLng } : null)
      : (rest && rest.lat != null && rest.lng != null ? { lat: rest.lat, lng: rest.lng } : null)
    if (!driverPos || !target) return null
    return Math.max(1, Math.round((distanceKm(driverPos, target) / 25) * 60))
  }

  /** (v33) صياغة الوقت بالعربي الصح: 1 «دقيقة»، 2 «دقيقتين»، غير كده «N دقيقة». */
  const etaLabel = (eta: number | null): string | null => {
    if (eta == null) return null
    if (eta === 1) return 'الوصول بعد دقيقة'
    if (eta === 2) return 'الوصول بعد دقيقتين'
    return `الوصول بعد ${eta} دقيقة`
  }

  /** (v32) هدف الملاحة للكابتن — من الطلب النشط (مسند أو مستلم) لما
   *  يكون متاح: المطعم قبل الاستلام، وعنوان العميل بعد الاستلام.
   *  null لو مفيش طلب نشط، أو مش متاح، أو الهدف من غير إحداثيات
   *  (fail-open: مفيش خط للعميل من غير إحداثيات، وزراري جوجل هما الطريق).
   *  المفتاح بيتغير مع الطلب/الحالة/الهدف فالملاحة بتتجلب من جديد. */
  const navTarget = useMemo(() => {
    if (!state.driver.online) return null
    // (v45) إرجاع معلّق — الملاحة للمطعم عشان يرجّع الأكل، قبل أي طلب شغال.
    // نفس مصدر إحداثيات المطعم اللي ملاحة ما-قبل-الاستلام بتستخدمه.
    if (myPendingReturnOrder) {
      const r = restaurantForOrder(myPendingReturnOrder)
      if (r && r.lat != null && r.lng != null) {
        return { key: `${myPendingReturnOrder.id}:return:${r.lat},${r.lng}`, to: { lat: r.lat, lng: r.lng }, label: 'المطعم' }
      }
      return null
    }
    if (!myActiveRestaurantOrder) return null
    const o = myActiveRestaurantOrder
    // (v68) استلام من مندوب عطلان — الملاحة للعطلان مش للعميل (العميل
    // ولوكيشنه مخفيين لحد ما التاني يستلم الأكل).
    if (isHandoverPending(o) && o.breakdown?.lat != null && o.breakdown?.lng != null) {
      return {
        key: `${o.id}:handover:${o.breakdown.lat},${o.breakdown.lng}`,
        to: { lat: o.breakdown.lat, lng: o.breakdown.lng },
        label: 'المندوب العطلان',
      }
    }
    const target = o.status === 'picked_up'
      ? (o.addressLat != null && o.addressLng != null ? { lat: o.addressLat, lng: o.addressLng } : null)
      : (() => {
          const r = restaurantForOrder(o)
          return r && r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null
        })()
    if (!target) return null
    return {
      key: `${o.id}:${o.status}:${target.lat},${target.lng}`,
      to: target,
      label: o.status === 'picked_up' ? 'العميل' : 'المطعم',
    }
  }, [state.driver.online, myActiveRestaurantOrder, myPendingReturnOrder, state.restaurants])

  /** (v55) الملاحة شغالة (هدف + طريق مرسوم) — السهم الأزرق بيظهر بس
   *  لما الملاحة شغالة؛ غير كده مكان الكابتن نقطة زرقا (قرار صلاح). */
  const navActive = !!(navTarget && navRoute)

  /** (v58) المناطق الحمرا (hot zones) على خريطة الكابتن — الضغط الحي بس
   *  (تصحيح صلاح 2026-12-05: «مش متحمله» — السداسية تتعمل بس في
   *  الأماكن اللي فيها طلبات مستنية كابتن دلوقتي ومش متحملة على حد):
   *  - طلب مطعم في حالة انتظار/جاهز (new/confirmed/preparing/ready)
   *    ولسه متسندش لكابتن (driverCode فاضي) → نقطة عند إحداثيات المطعم.
   *  - مشوار أو طلب خاص (دليفري) في حالة searching ولسه متسندش
   *    لكابتن → نقطة عند إحداثيات نقطة الركوب/الاستلام.
   *  أول ما الكابتن ياخد الطلب، الضغط يقل والسداسية تخف أو تختفي —
   *  المناطق بتتحدث لحظياً مع الطلبات المستنية، من غير أي تاريخ:
   *  مواقع المطاعم الثابتة والطلبات اللي اتوصلت والمشاوير المكتملة
   *  (منطق v55) اتشالت تماماً — مفيش سداسية من غير طلب مستني فعلاً.
   *  التجميع في خلايا ~450م، والخلية = سداسي واحد؛ الشدة من عدد النقاط:
   *  1–2 خفيف، 3–5 متوسط، 6+ غامق. بحد أقصى 12 منطقة، الأقوى أولاً. */
  const captainHotZones = useMemo(() => {
    const pts: { lat: number; lng: number }[] = []
    state.restaurantOrders.forEach((o) => {
      if (!CLAIMABLE_RESTAURANT_STATUSES.includes(o.status) || o.driverCode) return
      const r = restaurantForOrder(o)
      if (r && r.lat != null && r.lng != null) pts.push({ lat: r.lat, lng: r.lng })
    })
    state.rides.forEach((r) => {
      if (r.status !== 'searching' || r.driverCode) return
      pts.push({ lat: r.pickup.lat, lng: r.pickup.lng })
    })
    const CELL = 0.004
    const cells = new Map<string, { lat: number; lng: number; n: number }>()
    pts.forEach((p) => {
      const key = `${Math.floor(p.lat / CELL)},${Math.floor(p.lng / CELL)}`
      const c = cells.get(key)
      if (c) { c.lat += p.lat; c.lng += p.lng; c.n += 1 } else cells.set(key, { lat: p.lat, lng: p.lng, n: 1 })
    })
    return [...cells.values()]
      .sort((a, b) => b.n - a.n)
      .slice(0, 12)
      .map((c) => ({ lat: c.lat / c.n, lng: c.lng / c.n, level: (c.n >= 6 ? 3 : c.n >= 3 ? 2 : 1) as 1 | 2 | 3 }))
  }, [state.restaurants, state.restaurantOrders, state.rides])

  // (v58) الخريطة ورا شيت الطلب النشط كانت بتفضل رمادية >12 ثانية
  // لحد تفاعل إضافي (تدقيق v57) — محرك الخريطة مبيعرفش إن التخطيط اتغيّر
  // لما الشيت يتفتح، فالبلاطات مبتترسمش. invalidateSize بعد ما
  // التخطيط يستقر (150ms) كل ما الشيتات الظاهرة أو وضع الخريطة
  // الكاملة يتغيّروا.
  const captainSheetCount = state.restaurantOrders.filter((o) => o.driverCode === myDriverCode && ([...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status) || (o.returnRequired === true && !o.returnedAt))).length
  useEffect(() => {
    const t = window.setTimeout(() => { captainMapRef.current?.invalidateSize() }, 150)
    return () => window.clearTimeout(t)
  }, [captainSheetCount, fullMapMode])

  /** (v32) جلب/إعادة جلب خط السير (OSRM):
   *  - الهدف اتغير (طلب جديد، أو قلب من المطعم للعميل بعد الاستلام):
   *    جلب فوري.
   *  - الكابتن اتحرك أكتر من 150 متر من آخر نقطة اتجلب عندها: إعادة
   *    جلب بـ debounce ثانية وربع.
   *  - (v46) حد أدنى 10 ثواني بين أي جلبتين — إلا لو الهدف اتغير: قبل
   *    كده اهتزاز GPS كان بيشغّل جلبات ورا بعض، وكل جلبة بطريق مختلف
   *    شوية كانت بتنطّط الوقت والمسافة.
   *  - أي فشل: بصمت تماماً (مفيش مودال ولا تنبيه) + مهلة 60 ثانية قبل
   *    أي محاولة تانية، وزراري خرائط جوجل بيفضلوا هما الطريق.
   *    (v46) الفشل ميمسحش الطريق القديم — بيفضل ظاهر لحد ما الجديد ييجي.
   *  - «مغادرة» بتطفي الملاحة للهدف ده بس (navOffFor === key).
   *  - لو مفيش هدف/موقع: الخط بيتشال ومفتاح آخر جلب بيتصفّر عشان
   *    الجلب يرجع فوري لما الهدف يظهر تاني. */
  useEffect(() => {
    const target = navTarget
    if (!target || !driverPos) {
      if (navRoute) setNavRoute(null)
      navFetchedKeyRef.current = null
      setNavRouteFailed(false)
      return
    }
    if (navOffFor === target.key) {
      if (navRoute) setNavRoute(null)
      navFetchedKeyRef.current = null
      setNavRouteFailed(false)
      return
    }
    const lastPos = navLastFetchPosRef.current
    const movedM = lastPos ? distanceM(driverPos, lastPos) : Infinity
    const keyChanged = navFetchedKeyRef.current !== target.key
    if (!keyChanged && movedM < 150) return
    if (!keyChanged && !navRoute && Date.now() - navLastFailAtRef.current < 60000) return
    // (v46) كبح الجلبات: مفيش جلب جديد قبل 10 ثواني من آخر جلب ناجح —
    // إلا لو الهدف نفسه اتغير. لو كنا في إعادة توجيه والجلب اتأجّل،
    // بنرجع نعرض الطريق القديم بدل ما نعلق على «جارٍ إعادة توجيه…».
    if (!keyChanged && Date.now() - navLastFetchAtRef.current < 10000) {
      if (navRerouting) setNavRerouting(false)
      return
    }
    const timer = setTimeout(() => {
      const reqId = ++navReqIdRef.current
      const from = { ...driverPos }
      setNavLoading(true)
      void fetchOsrmRoute(from, target.to).then((route) => {
        if (navReqIdRef.current !== reqId) return
        setNavLoading(false)
        // (v33-د) أي نتيجة جلب — نجاح أو فشل — بتنهي حالة إعادة التوجيه.
        setNavRerouting(false)
        if (route) {
          navFetchedKeyRef.current = target.key
          navLastFetchPosRef.current = from
          navLastFetchAtRef.current = Date.now()
          setNavRoute(route)
          setNavRouteFailed(false)
        } else {
          navLastFailAtRef.current = Date.now()
          // (v46) فشل الجلب ميمسحش الطريق القديم — الأرقام القديمة
          // بتفضل ظاهرة لحد ما جلبة جديدة تنجح.
          // (v89) بس لو مفيش طريق قديم معروض أصلاً، الفشل مبقاش
          // صامت: رسالة الفشل بتظهر للمندوب في لوحة العمل.
          if (!navRouteRef.current) setNavRouteFailed(true)
        }
      })
    }, keyChanged ? 0 : 1200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navTarget, driverPos?.lat, driverPos?.lng, navOffFor, navNonce])

  /** (v32) المناورة الجاية من موقع الكابتن الحي — بتتحسب من جديد مع
   *  كل تحديث GPS وكل طريق جديد. (v33-د) باتجاه السير عشان المناورة
   *  تبقى اللي قدّامه مش اللي وراه. */
  const navNext = useMemo(
    () => (navRoute && driverPos ? nextManeuver(navRoute, driverPos, navHeading) : null),
    [navRoute, driverPos?.lat, driverPos?.lng, navHeading],
  )

  /** (v46) تنعيم الأرقام المعروضة — اللافتة والشيت بيعرضوا navShown،
   *  مش navNext الخام: القيمة الجديدة لازم تفرق فرق حقيقي (≥ 100 متر)
   *  وتثبت ~5 ثواني قبل ما تتبنّى (القرار في nextNavDisplay — nav.ts).
   *  طريق جديد = تبنّي فوري للقيم الجديدة (مش قيم الطريق القديم). */
  useEffect(() => {
    if (!navNext || !navRoute) {
      if (navDisplayRef.current.shown !== null || navDisplayRef.current.pending !== null) {
        navDisplayRef.current = { shown: null, pending: null }
        setNavShown(null)
      }
      navDisplayRouteRef.current = null
      return
    }
    const raw: NavDisplay = { remainingM: navNext.remainingM, distM: navNext.distM }
    if (navDisplayRouteRef.current !== navRoute) {
      navDisplayRouteRef.current = navRoute
      navDisplayRef.current = { shown: raw, pending: null }
      setNavShown(raw)
      return
    }
    const next = nextNavDisplay(navDisplayRef.current, raw, Date.now(), navNext.arrived)
    if (next.shown !== navDisplayRef.current.shown) {
      navDisplayRef.current = next
      setNavShown(next.shown)
    } else {
      navDisplayRef.current = next
    }
  }, [navNext, navRoute])

  // (v59) قياس ارتفاع لافتة التوجيهات الحي في وضع الخريطة الكاملة —
  // النص العربي بيلف سطرين وتلاتة على الموبايل فاللافتة بتكبر وبتغطي
  // زراري ☰ و↻ اللي كانوا على ارتفاع ثابت (92/152 — بلاغ صلاح من
  // موبايله على v57). ResizeObserver بيحدّث الارتفاع مع أي تغيير
  // (مناورة جديدة، تدوير الشاشة)، والزرارين بينزلوا تحته على طول.
  useEffect(() => {
    const el = navBannerRef.current
    if (!fullMapMode || !el || typeof ResizeObserver === 'undefined') { setNavBannerH(0); return }
    const updateH = () => setNavBannerH(el.offsetHeight)
    updateH()
    const ro = new ResizeObserver(updateH)
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullMapMode, navTarget?.key, !!navRoute, !!navNext])

  /** (v47) كارت العنوان المدمج في وضع الخريطة الكاملة — الهدف الحالي
   *  للملاحة، سطرين بالكتير زي طلبات: المطعم قبل الاستلام (أو عند
   *  الإرجاع)، وعنوان العميل بعد الاستلام (شارع + عمارة + شقة + دور +
   *  علامة — اللي موجود منهم في الطلب بس). */
  const fullMapTargetCard = useMemo(() => {
    if (myPendingReturnOrder) {
      const r = restaurantForOrder(myPendingReturnOrder)
      if (!r) return null
      return { title: `↩️ ${r.name}`, sub: r.address || '' }
    }
    const o = myActiveRestaurantOrder
    if (!o) return null
    if (o.status === 'picked_up') {
      // (v68) استلام من عطلان — كارت الخريطة الكاملة بيوضّح العطلان مش العميل.
      if (isHandoverPending(o) && o.breakdown) {
        return { title: `🛠️ ${o.breakdown.name} (عطلان)`, sub: 'روح استلم منه الأكل' }
      }
      const det = [
        o.building ? `عمارة ${o.building}` : '',
        o.apartment ? `شقة ${o.apartment}` : '',
        o.floor ? `الدور ${o.floor}` : '',
        o.landmark || '',
      ]
        .filter(Boolean)
        .join(' — ')
      const street = cleanAddressLabel(o.address)
      return { title: '📍 عنوان العميل', sub: det ? `${street} — ${det}` : street }
    }
    const r = restaurantForOrder(o)
    if (!r) return null
    return { title: `🍽️ ${r.name}`, sub: r.address || '' }
  }, [myPendingReturnOrder, myActiveRestaurantOrder, state.restaurants])

  /** (v47) دوسة 🎯 — إعادة تمركز زي ما هي بالظبط، ولو الملاحة شغالة
   *  (طريق مرسوم واللافتة ظاهرة) بتدخل وضع الخريطة الكاملة. من غير
   *  ملاحة نشطة مفيش وضع جديد — إعادة تمركز بس. زرار البوصلة بيفضل
   *  على إعادة التمركز بس من غير دخول الوضع. */
  const handleRecenterClick = () => {
    if (navTarget && navRoute && navNext) setFullMapMode(true)
    void recenterMap()
  }

  /** (v47) وضع الخريطة الكاملة بيخرج لوحده لما الملاحة تقف (الطلب خلص
   *  أو اتلغى أو الطريق اتشال) — عشان اللافتة اللي فيها «مغادرة»
   *  بتختفي والكابتن ميفضلش محبوس في وضع من غير مخرج. */
  useEffect(() => {
    if (fullMapMode && (!navTarget || !navRoute)) setFullMapMode(false)
  }, [fullMapMode, navTarget, navRoute])

  /** (v60) كشف الوصول التلقائي لطلب مطعم مستلم: لما الكابتن يبقى على
   *  بعد 20 متر أو أقل من عنوان التوصيل (دبوس العنوان المحفوظ في
   *  الطلب)، التطبيق يلقط الوصول لوحده ويطلع «وصلت للعميل؟». 20 مش
   *  10 — دقة GPS الموبايل 5–15 متر فـ 10 بترعش. بعد 3 دقايق من
   *  الوصول، ولو الطلب لسه picked_up، تظهر نافذة «هل سلمت الطلب؟»
   *  مرة واحدة بس للطلب. بيشتغل للمستلم بس (picked_up) — مش للمسند
   *  قبل الاستلام. الـ GPS بيتحدث كل 5 ثواني والكابتن متاح، فالوصول
   *  بيتلقط في نفس الجولة اللي يوصل فيها. */
  const myPickedUpOrder = state.restaurantOrders.find((o) => o.driverCode === myDriverCode && o.status === 'picked_up')
  useEffect(() => {
    // الطلب اتسلّم أو اتلغى أو اتبدّل — صفّر حالة الوصول والمؤقت.
    if (!myPickedUpOrder) {
      if (arrivalTimerRef.current) { window.clearTimeout(arrivalTimerRef.current); arrivalTimerRef.current = null }
      if (arrivalRef.current) arrivalRef.current = null
      if (arrivalOrderId) setArrivalOrderId(null)
      return
    }
    if (arrivalRef.current?.orderId === myPickedUpOrder.id) return
    if (!driverPos) return
    const custPos = myPickedUpOrder.addressLat != null && myPickedUpOrder.addressLng != null
      ? { lat: myPickedUpOrder.addressLat, lng: myPickedUpOrder.addressLng } : null
    if (!custPos) return
    if (distanceM(driverPos, custPos) > 20) return
    // وصل!
    arrivalRef.current = { orderId: myPickedUpOrder.id, at: Date.now() }
    setArrivalOrderId(myPickedUpOrder.id)
    // (v68) ختم وقت الوصول على الطلب — بداية مهلة تأكيد التوصيل (5 دقايق) للمراقبة.
    if (!myPickedUpOrder.arrivedAt) {
      void updateRestaurantOrder(myPickedUpOrder.id, { arrivedAt: Date.now() })
    }
    if (arrivalTimerRef.current) window.clearTimeout(arrivalTimerRef.current)
    arrivalTimerRef.current = window.setTimeout(() => {
      arrivalTimerRef.current = null
      const live = stateRef.current.restaurantOrders.find((x) => x.id === myPickedUpOrder.id)
      if (!live || live.status !== 'picked_up' || live.driverCode !== myDriverCode) return
      if (arrivalPromptedRef.current.has(live.id)) return
      arrivalPromptedRef.current.add(live.id)
      setDeliveredPromptOrderId(live.id)
    }, 3 * 60 * 1000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverPos?.lat, driverPos?.lng, myPickedUpOrder?.id, myPickedUpOrder?.status])

  /** (v33-د) اتجاه سير الكابتن — من آخر نقطتين GPS: لو اتحرك أكتر من
   *  10 متر بين تحديثين، الاتجاه بيتحدّث؛ ولو واقف أو الاهتزاز أقل من
   *  كده، الاتجاه القديم بيفضل (مش بيتحسب من نقطة شبه ثابتة). */
  useEffect(() => {
    if (!driverPos) return
    const prev = navPrevPosRef.current
    if (prev) {
      const movedM = distanceM(prev, driverPos)
      if (movedM > 10) {
        setNavHeading(bearingDeg(prev, driverPos))
      }
    }
    navPrevPosRef.current = { lat: driverPos.lat, lng: driverPos.lng }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverPos?.lat, driverPos?.lng])

  /** (v33-د) كشف الخروج عن الطريق — إعادة توجيه زي جوجل:
   *  (v46) بعد التثبّت، مش من أول قراءة: اهتزاز GPS (قراءة واحدة طايرة
   *  60 متر عن البولي لاين، أو اتجاه محسوب من نقطتين مهتزّتين) كان
   *  بيمسح الطريق فوراً ويجلب طريق جديد من مكان مهتز — وكل طريق جديد
   *  بمدة ومسافة مختلفة شوية، فالأرقام كانت بتتنطط 13↔15 دقيقة في
   *  جزء من الثانية، واللافتة كانت بتختفي لـ «جارٍ إعادة توجيه…».
   *  القاعدة الجديدة:
   *  - قراءة مهتزة وهو واقف (اتحرك أقل من 20 متر من القراءة اللي قبلها)
   *    لا تُحسب خروجاً أصلاً.
   *  - الخروج لازم يتأكد: قراءتين متتاليتين بفارق 5 ثواني على الأقل،
   *    أو 3 قراءات متتالية — غير كده العدّاد بيتصفّر.
   *  - الطريق القديم مبيتمسحش أبداً — بيفضل ظاهر بأرقامه القديمة لحد
   *    ما الطريق الجديد ييجي (effect الجلب بيبدّله)، فاللافتة عمرها
   *    ما بتختفي ولا الأرقام بتتنطط أثناء إعادة التوجيه. */
  useEffect(() => {
    if (!navTarget || !navRoute || !driverPos) {
      navOffStreakRef.current = 0
      navOffSinceRef.current = 0
      return
    }
    if (navLoading || navRerouting) return
    if (navOffFor === navTarget.key) return
    const prev = navReroutePrevPosRef.current
    const movedSincePrev = prev ? distanceM(prev, driverPos) : Infinity
    navReroutePrevPosRef.current = { lat: driverPos.lat, lng: driverPos.lng }
    const offDist = distanceToPolylineM(navRoute.points, driverPos) > 50
    const offHead = !!navNext?.offRoute
    if (!offDist && !offHead) {
      navOffStreakRef.current = 0
      navOffSinceRef.current = 0
      return
    }
    // اهتزاز وهو واقف/بطيء: قفزة صغيرة من غير حركة حقيقية — تجاهلها
    // (لا نزوّد العدّاد ولا نصفّره).
    if (movedSincePrev < 20) return
    if (navOffStreakRef.current === 0) navOffSinceRef.current = Date.now()
    navOffStreakRef.current += 1
    const persisted =
      (navOffStreakRef.current >= 2 && Date.now() - navOffSinceRef.current >= 5000) ||
      navOffStreakRef.current >= 3
    if (!persisted) return
    navOffStreakRef.current = 0
    navOffSinceRef.current = 0
    // الخروج اتأكد: مفتاح آخر جلب بيتصفّر عشان effect الجلب يعتبرها
    // جلبة فورية (تجاوز قاعدة الـ 150 متر) — التثبّت نفسه هو الكبح
    // هنا (مش قبل 5–10 ثواني من الخروج)، فمفيش جلبات ورا بعض.
    navFetchedKeyRef.current = null
    setNavRerouting(true)
    setNavNonce((n) => n + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverPos?.lat, driverPos?.lng, navRoute, navTarget, navNext, navLoading, navRerouting, navOffFor])

  /** (v32) تشغيل الملاحة يدوياً من زرار «🧭 شغّل الملاحة» — بيلغي
   *  «مغادرة» وبيلغي مهلة الفشل وبيجلب الطريق فوراً.
   *  (v89) بيطفي رسالة الفشل كمان — جلب جديد شغال دلوقتي. */
  const startNav = () => {
    setNavOffFor(null)
    navLastFailAtRef.current = 0
    navFetchedKeyRef.current = null
    setNavRouteFailed(false)
    setNavNonce((n) => n + 1)
  }

  /** (v89) «🔄 حاول تاني» من رسالة فشل خط السير — جلب فوري بيتخطى
   *  مهلة الـ 60 ثانية مرة واحدة: startNav بيصفّر مفتاح آخر جلب
   *  فالهدف بيتعامل كهدف جديد وبيتخطى الـ 60 ثانية والـ 10 ثواني
   *  والـ 150 متر. الـ debounce (1.2 ثانية) بيفضل زي ما هو. */
  const retryNavFetch = () => {
    setNavRouteFailed(false)
    startNav()
  }

  /** (v33) زرار «🧭 شغّل الملاحة» الظاهر دايماً — بيمشّي الكابتن خطوة بخطوة:
   *  مش متاح → تنبيه واضح (من غير ما يغيّر حالته)؛ نشط ومتاح → startNav؛
   *  نشط من غير هدف بإحداثيات / من غير GPS → تنبيه بالسبب بالظبط.
   *  (v90) مفيش طلب نشط → تنبيه بس؛ المندوب ما بيختارش أوردرات.
   *  الدوسة عمرها ما تبقى ميتة من غير رد. */
  const handleNavStartClick = () => {
    if (!state.driver.online) {
      showNotice('لازم تبقى متاح الأول — دوس على شارة الحالة 👆')
      return
    }
    if (!driverPos) {
      showNotice('موقعك لسه موصلش — شغّل الـ GPS واستنى ثواني وحاول تاني.')
      return
    }
    const active = myActiveRestaurantOrder
    if (active) {
      const hasTarget = active.status === 'picked_up'
        ? active.addressLat != null && active.addressLng != null
        : (() => {
            const r = restaurantForOrder(active)
            return !!r && r.lat != null && r.lng != null
          })()
      if (!hasTarget) {
        showNotice(
          active.status === 'picked_up'
            ? 'عنوان العميل مفيهوش إحداثيات — استخدم زرار «اتجه للعميل» من خرائط جوجل.'
            : 'المطعم لسه محددش موقعه على الخريطة — استخدم زرار «اتجه للمطعم».',
        )
        return
      }
      startNav()
      return
    }
    // (v90) مفيش طلب نشط — المندوب ما بيختارش أوردرات، فمفيش حجز
    // من هنا؛ الأوردرات بتتسند له أوتوماتيك.
    showNotice('مفيش طلب مطعم ظاهر دلوقتي.')
  }

  /** (v33) المسافة المتبقية على الطريق لنفس الطلب — لما الملاحة شغالة عليه
   *  فعلاً (الطريق المرسوم هو طريق الهدف الحالي: مفتاح آخر جلب بيساوي
   *  مفتاح الهدف). null في أي حالة تانية — والوقت/المسافة بيرجعوا للخط
   *  المستقيم. بيتنده بس من ريندر الشيت، بعد ما كل الـ state اتهيأ.
   *  (v46) بيرجع المسافة المعروضة المُلسّاء (navShown) مش الخام — عشان
   *  الوقت المتوقع في الشيت (orderEtaMinutes) يثبت هو كمان. */
  const navRemainingMFor = (o: RestaurantOrder): number | null => {
    if (!navTarget || !navRoute || !navNext) return null
    if (myActiveRestaurantOrder?.id !== o.id) return null
    if (navFetchedKeyRef.current !== navTarget.key) return null
    return navShown?.remainingM ?? navNext.remainingM
  }

  /** (v22) أرقام الطلب للعرض — الرقم المتسلسل لو موجود، وإلا آخر أرقام
   *  المعرّف (طلبات قديمة قبل v22). كود الشباك = آخر رقمين. */
  const orderDigits = (o: RestaurantOrder): string => {
    const fromNo = (o.orderNo || '').replace(/\D/g, '')
    if (fromNo.length > 0) return fromNo
    return (o.id || '').replace(/\D/g, '')
  }
  const orderDisplayNo = (o: RestaurantOrder): string => displayNoFor(o.orderNo, o.id)
  const orderPickupCode = (o: RestaurantOrder): string => {
    const d = orderDigits(o)
    return d.length >= 2 ? d.slice(-2) : d
  }

  /** (v26) يركّب العنوان الكامل للعرض من أجزائه — بيحذف الفاضي:
   *  «شارع …، عمارة 12، شقة 101، الدور الأرضي — جنب مزار مول».
   *  الشارع إجباري في الشيت، والباقي اختياري. */
  const composeAddress = (street: string, building: string, apartment: string, floor: string, landmark: string): string => {
    const parts = [street.trim()]
    if (building.trim()) parts.push(`عمارة ${building.trim()}`)
    if (apartment.trim()) parts.push(`شقة ${apartment.trim()}`)
    if (floor.trim()) parts.push(`الدور ${cleanFloorValue(floor)}`)
    const base = parts.filter(Boolean).join('، ')
    return landmark.trim() ? `${base} — جنب ${landmark.trim()}` : base
  }

  /** (v49) عنوان محفوظ للعرض — بيتكوّن من أجزائه كل مرة بدل الاعتماد
   *  على الـ label المخزّن، عشان لو الـ label قديم (اتحفظ قبل تعديل
   *  الشارع) الشارع الجديد يبان صح في كل الشاشات. */
  const savedAddressLabel = (s: SavedAddress): string => cleanAddressLabel(composeAddress(s.street, s.building ?? '', s.apartment ?? '', s.floor ?? '', s.landmark ?? ''))

  /** (v26) سطر تفاصيل العنوان للعرض على الكروت — «🏢 عمارة 12، شقة 101،
   *  الدور الأرضي — جنب مزار مول»؛ null لو مفيش أي تفاصيل. */
  const addressDetailsLine = (parts: { building?: string | null; apartment?: string | null; floor?: string | null; landmark?: string | null }): string | null => {
    const bits = [
      parts.building?.trim() ? `عمارة ${parts.building.trim()}` : '',
      parts.apartment?.trim() ? `شقة ${parts.apartment.trim()}` : '',
      parts.floor?.trim() ? `الدور ${cleanFloorValue(parts.floor)}` : '',
    ].filter(Boolean)
    const lm = parts.landmark?.trim() || ''
    if (bits.length === 0 && !lm) return null
    return `🏢 ${bits.join('، ')}${bits.length > 0 && lm ? ' — ' : ''}${lm ? `جنب ${lm}` : ''}`
  }

  /** (v31) اسم العميل للعرض على الكابتن — لو الاسم هو الافتراضي 'عميل'
   *  أو فاضي (ملف الراكب من غير اسم)، اعرض يوزر نيم تلقائي مولّد من
   *  آخر 4 أرقام من التليفون: «عميل-4683». الاشتقاق وقت العرض بس —
   *  من غير حقل جديد في الداتا — فبيشتغل كمان على الطلبات القديمة
   *  اللي اسمها «عميل» أصلاً. إصلاح عرض بس — فلو التسجيل زي ما هو. */
  const displayCustomerName = (o: RestaurantOrder): string => {
    const n = o.customerName?.trim() || ''
    if (n !== '' && n !== 'عميل' && n !== 'العميل') return n
    const digits = (o.customerPhone || '').replace(/\D/g, '')
    return digits.length >= 4 ? `عميل-${digits.slice(-4)}` : 'عميل'
  }

  /** (v36) أيقونة مركبة السواق اللي رقمه ده — من ملف السواقين: أي أيقونة
   *  بتمثّل كابتن معيّن (بلاغ دعم، شات، بطاقة) لازم تبقى مركبته هو،
   *  مش التوكتوك الافتراضي. */
  const driverVehicleIcon = (phone?: string | null): '🛺' | '🏍️' => {
    const e = phone ? toE164Phone(phone) : null
    const d = e ? state.drivers.find((x) => toE164Phone(x.phone) === e) : undefined
    // (v38) لو الرقم ده هو رقم السواق اللي فاتح التطبيق، ملفه المحلي
    // هو المصدر — القايمة ممكن تكون لسه محملتش أو متصفّية.
    // (v40) الهوية الفعّالة هي المصدر مش الملف المحلي مباشرة.
    if (!d && e && toE164Phone(effectiveDriver.phone) === e) return effectiveDriver.vehicleType === 'motorcycle' ? '🏍️' : '🛺'
    return d?.vehicleType === 'motorcycle' ? '🏍️' : '🛺'
  }
  /** (v39) أيقونة مركبة مشوار واحدة للطرفين — قاعدة واحدة: مركبة
   *  المشوار المتسجلة أولاً، وإلا مركبة الكابتن الحالية، وإلا نوع
   *  الخدمة. قبل كده «رحلاتي» كانت بتستخدم مركبة الكابتن الحالية
   *  (فـ #10001 التوكتوك كان بيبان 🏍️) و«مشاويري» كانت بتستخدم
   *  المتسجلة (🛺) — فالرحلة نفسها كانت بتبان بأيقونتين مختلفتين
   *  حسب اللي بيبص. تحت القاعدة دي #10001 🛺 على الطرفين (هو فعلاً
   *  كان مشوار توكتوك) و#10004 🏍️ على الطرفين. */
  const rideIconFor = (r: Ride): '🛺' | '🏍️' | '📦' => {
    if (r.vehicleType === 'motorcycle') return '🏍️'
    if (r.vehicleType === 'tuk-tuk') return '🛺'
    const e = r.driverPhone ? toE164Phone(r.driverPhone) : null
    const d = e ? state.drivers.find((x) => toE164Phone(x.phone) === e) : undefined
    if (d) return d.vehicleType === 'motorcycle' ? '🏍️' : '🛺'
    if (e && toE164Phone(effectiveDriver.phone) === e) return effectiveDriver.vehicleType === 'motorcycle' ? '🏍️' : '🛺'
    return r.serviceKind === 'ride_motorcycle' ? '🏍️' : r.serviceKind === 'delivery' ? '📦' : '🛺'
  }
  /** (v39) عنوان بلاغ موحّد بفواصل صريحة — «كابتن-4683 🏍️ — مشكلة في
   *  التسليم — طلب #7551» للكابتن، و«عميل 👤 — مشكلة في التطبيق —
   *  🏷️ بلاغ عام» للبلاغ الشخصي. قبل كده العنوان كان بيتركّب في 4
   *  أماكن بصيغ مختلفة (وفي «تذاكري» كان نص المشكلة بس)، فالمسافات
   *  كانت بتضيع في العرض. */
  const ticketTitleText = (t: SupportTicket): string => {
    const who = t.reporterRole === 'driver'
      ? `${displayDriverName({ name: t.reporterName, phone: t.reporterPhone })} ${driverVehicleIcon(t.reporterPhone)}`
      : 'عميل 👤'
    const orderPart = t.orderKind === 'restaurant'
      ? ` — طلب #${displayNoFor(t.orderNo, t.orderId ?? '')}`
      : t.orderKind === 'ride'
        ? ` — طلب #${(t.orderNo ?? t.orderId ?? '').replace(/^#/, '')}`
        : ''
    const tagPart = t.kind === 'personal' ? ' — 🏷️ بلاغ عام' : ''
    return `${who} — ${t.problemLabel}${orderPart}${tagPart}`
  }
  /** (v64) تذاكر خيط دعم معين — بلاغات نفس المُبلِّغ عن نفس الطلب
   *  (أو البلاغات الشخصية للشات العام). */
  const ticketsForThread = (chat: SupportChat): SupportTicket[] =>
    state.supportTickets.filter((t) => t.reporterPhone === chat.phone && (chat.orderId ? t.orderId === chat.orderId : t.kind === 'personal'))

  /** (v64) سطر بيانات الطلب لخيط دعم — رقم الطلب والمطعم والحالة
   *  والمبلغ من الطلب الحي، أو من بيانات الخيط لو الطلب مش موجود
   *  (طلب قديم). للشات العام: «مشكلة شخصية». */
  const supportChatThreadLine = (chat: SupportChat): string => {
    if (!chat.orderId) return '👤 مشكلة شخصية'
    if (chat.orderKind === 'restaurant') {
      const o = state.restaurantOrders.find((x) => x.id === chat.orderId)
      if (o) return `📦 طلب #${displayNoFor(o.orderNo, o.id)} — ${o.restaurantName} — ${RESTAURANT_ORDER_LABELS[o.status]} — ${money(o.foodTotal - (o.discountEgp ?? 0) + o.deliveryFee)}`
    }
    if (chat.orderKind === 'ride') {
      const r = state.rides.find((x) => x.orderNo === chat.orderId || (chat.orderNo != null && x.orderNo.replace(/^#/, '') === chat.orderNo.replace(/^#/, '')))
      if (r) return `🛵 مشوار ${r.orderNo} — ${rideStatusLabel(r.status)} — ${money(r.fare)} — من ${r.pickup.label} → ${r.destination.label}`
    }
    return `📦 طلب #${chat.orderNo ? displayNoFor(chat.orderNo, chat.orderId) : chat.orderId} (طلب قديم)`
  }

  /** (v39) عنوان محادثة دعم — أحدث بلاغ مفتوح في الخيط نفسه بصيغة
   *  ticketTitleText، وإلا بيانات الطلب، وإلا الاسم + أيقونة المركبة
   *  بفواصل صريحة. قبل كده العنوان كان «محادثة كابتن-4683 — 🛺 كابتن»
   *  (اسم مكرر وأيقونة في غير مكانها). */
  const chatTitleFor = (chat: SupportChat): string => {
    const ticket = ticketsForThread(chat)
      .filter((t) => t.status === 'open')
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]
    if (ticket) return ticketTitleText(ticket)
    if (chat.orderId) return supportChatThreadLine(chat)
    return chat.role === 'driver'
      ? `${displayDriverName({ name: chat.name, phone: chat.phone })} ${driverVehicleIcon(chat.phone)}`
      : 'عميل 👤'
  }
  /** (v39) تفاصيل بلاغ قديم (قبل v38 — من غير حقل detail): مفيش فراغ
   *  أبيض أبداً — بنعرض نص بلاغ الدعم المخزّن («🎧 بلاغ جديد: …») من
   *  شات الدعم بتاع المُبلِّغ، وإلا نص المشكلة + رقم الطلب. */
  const ticketDetailFallback = (t: SupportTicket): string => {
    if (t.detail && t.detail.trim()) return t.detail
    // (v64) رسالة «بلاغ جديد» بقت في خيط الطلب نفسه — ندور على خيط
    // البلاغ الأول، وبعدين الشات العام (للبلاغات القديمة).
    const chat = state.supportChats.find((c) => c.id === supportThreadIdFor(t.reporterPhone, t.orderId))
      ?? state.supportChats.find((c) => c.phone === t.reporterPhone)
    // (v62) البلاغات المتكررة بنفس المشكلة (إلغاء طلب مثلاً) كانت
    // بتجيب أول رسالة «بلاغ جديد» (الأقدم — #1021) بدل رسالة الطلب
    // ده (#1032): ندور الأول على رسالة فيها رقم طلب البلاغ نفسه،
    // ولو مفيش ناخد الأحدث مش الأقدم.
    const orderNoStr = t.orderNo ? displayNoFor(t.orderNo, t.orderId ?? '') : ''
    const notes = (chat?.messages ?? []).filter((m) => m.text.includes('بلاغ جديد') && m.text.includes(t.problemLabel))
    const note = (orderNoStr ? notes.find((m) => m.text.includes(`#${orderNoStr}`)) : undefined) ?? notes[notes.length - 1]
    if (note) return cleanSupportMessageText(note.text, state.supportTickets)
    const orderPart = t.orderKind ? ` — طلب #${orderNoStr}` : ''
    return `${t.problemLabel}${orderPart}`
  }
  /** (v40) حقائق الطلب تحت تفاصيل البلاغ في «تذاكري» — قراءة بس من
   *  غير أزرار: البلاغات القديمة تفاصيلها سطر البلاغ نفسه مكرر،
   *  فبنعرض المطعم والأصناف والإجمالي والحالة (أو المشوار) زي ما
   *  تفاصيل الكونسول بتعمل. */
  const ticketOrderFacts = (t: SupportTicket) => {
    if (!t.orderId) return null
    if (t.orderKind === 'restaurant') {
      const o = state.restaurantOrders.find((x) => x.id === t.orderId)
      if (!o) return null
      return (
        <p className="muted">
          🍽️ {o.restaurantName} — {RESTAURANT_ORDER_LABELS[o.status]}
          <br />الأصناف: {o.items.map((it) => `${it.qty}× ${it.name}`).join('، ')}
          <br />الأكل: {money(o.foodTotal)} — التوصيل: {money(o.deliveryFee)} — الإجمالي: {money(o.foodTotal - (o.discountEgp ?? 0) + o.deliveryFee)}
          {/* (v41) سطر الكابتن في تفاصيل البلاغ — نفس قاعدة تفاصيل
              الطلب: مينفعش يظهر «كابتن — —»؛ بيظهر بس لو فيه كابتن. */}
          {(o.driverName || o.driverPhone || o.driverCode) ? <><br />الكابتن: {displayDriverName({ name: o.driverName, phone: o.driverPhone })} ({displayDriverCode({ code: o.driverCode, phone: o.driverPhone })})</> : null}
        </p>
      )
    }
    if (t.orderKind === 'ride') {
      const r = state.rides.find((x) => x.orderNo === t.orderId || (t.orderNo != null && x.orderNo.replace(/^#/, '') === t.orderNo.replace(/^#/, '')))
      if (!r) return null
      return (
        <p className="muted">
          مشوار {r.orderNo} {rideIconFor(r)} — {rideStatusLabel(r.status)}
          <br />من: {r.pickup.label} → إلى: {r.destination.label}
          <br />الأجرة: {money(r.fare)}
          {(r.driverName || r.driverPhone || r.driverCode) ? <><br />الكابتن: {displayDriverName({ name: r.driverName, phone: r.driverPhone })} ({displayDriverCode({ code: r.driverCode, phone: r.driverPhone })})</> : null}
        </p>
      )
    }
    return null
  }
  /** (v38) معاينة رسالة الشات — أول 80 حرف + «…» لو اتقصت، عشان
   *  يبان إنها معاينة مش الرسالة الكاملة. قبل كده المعاينة كانت
   *  بتتقطع من غير علامة، فكانت بتبان كأن النص ضايع. */
  const chatPreview = (text: string, tickets: SupportTicket[]) => {
    const cleaned = cleanSupportMessageText(text, tickets)
    return cleaned.length > 80 ? `${cleaned.slice(0, 80)}…` : cleaned
  }

  /** (v64) خيوط الدعم متقسمة: خيوط الطلبات لوحدها، وبعدين الشاتات
   *  العامة — كل مجموعة مرتبة بالأحدث (آخر رسالة عميل) أولاً. */
  const supportChatGroups = (): { orderThreads: SupportChat[]; personalThreads: SupportChat[] } => {
    const sorted = [...state.supportChats].sort((a, b) => (b.lastCustomerAt ?? '').localeCompare(a.lastCustomerAt ?? ''))
    return { orderThreads: sorted.filter((c) => !!c.orderId), personalThreads: sorted.filter((c) => !c.orderId) }
  }

  /** (v64) قايمة خيوط الدعم — خيوط الطلبات لوحدها وبعدين المحادثات
   *  العامة، كل خيط بسطر بياناته ومعاينة آخر رسالة. بتستخدم في
   *  الكونسول وفي لوحة الإدارة (نفس الكونسول بتاع v63). */
  function supportChatListJSX(selfLabel: string, needsAdminLabel: string, onOpen: (c: SupportChat) => void) {
    const { orderThreads, personalThreads } = supportChatGroups()
    const row = (c: SupportChat) => {
      const unread = !!c.lastCustomerAt && (!c.lastSeenBySupportAt || c.lastCustomerAt > c.lastSeenBySupportAt)
      const last = c.messages[c.messages.length - 1]
      return (
        <div key={c.id} className={`ride${unread ? ' chat-unread' : ''}`} onClick={(e) => { if ((e.target as HTMLElement).closest('a,button')) return; onOpen(c) }} style={{ cursor: 'pointer' }}>
          <b>{c.role === 'driver' ? displayDriverName({ name: c.name, phone: c.phone }) : (c.name || 'بدون اسم')}</b> {c.role === 'driver' ? `${driverVehicleIcon(c.phone)}` : '👤 راكب'} — <a className="phone-chip" href={`tel:${c.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {c.phone}</a>
          {unread && <span> 🔴 رسالة جديدة</span>}
          {c.needsAdmin && <span> {needsAdminLabel}</span>}
          <br /><span className="muted">{supportChatThreadLine(c)}</span>
          <br /><span className="muted">{last ? `${last.sender === 'customer' ? (c.role === 'driver' ? 'الكابتن' : 'العميل') : last.sender === 'admin' ? selfLabel : last.sender === 'monitor' ? '👁️ المتابعة' : 'الدعم'}: ${chatPreview(last.text, ticketsForThread(c))}` : 'لسه مفيش رسايل'}</span>
        </div>
      )
    }
    return (
      <>
        {orderThreads.length > 0 && (
          <>
            <p className="muted" style={{ marginTop: 8 }}><b>📦 خيوط الطلبات</b> — كل طلب لوحده ببياناته</p>
            {orderThreads.map(row)}
          </>
        )}
        {personalThreads.length > 0 && (
          <>
            <p className="muted" style={{ marginTop: 8 }}><b>👤 محادثات عامة</b> — مشاكل شخصية</p>
            {personalThreads.map(row)}
          </>
        )}
      </>
    )
  }

  /** (v31) تسمية عدد الأصناف بالعربي الصح: 1 «صنف واحد»، 2 «صنفان»،
   *  3-10 «N أصناف»، 11+ «N صنف». */
  const itemsLabel = (n: number): string =>
    n === 1 ? 'صنف واحد' : n === 2 ? 'صنفان' : n <= 10 ? `${n} أصناف` : `${n} صنف`

  /** (v26) سطر تفاصيل وجهة المشوار/الدليفري — نفس تركيب سطر المطعم. */
  const rideDestLine = (r: Ride): string | null =>
    addressDetailsLine({ building: r.destBuilding, apartment: r.destApartment, floor: r.destFloor, landmark: r.destLandmark })

  /** (v26) يفتح شيت العنوان.
   *  'edit' = تعديل العنوان الحالي (بيتعبى من الحقول الحالية).
   *  'new' = نقطة جديدة (خريطة/GPS/اقتراح): الشارع من اسم المكان،
   *  والتفاصيل من العنوان المحفوظ بس لو النقطة الجديدة قريبة منه
   *  (أقل من 200 متر) — غير كده بتبدأ فاضية عشان متتلزقش تفاصيل
   *  عنوان قديم على عنوان جديد. `at` هي إحداثيات النقطة الجديدة —
   *  بتتبعت صراحةً عشان setDestination لسه متطبقش وقت الفتح. */
  function openAddressSheet(mode: 'new' | 'edit', streetPrefill?: string, at?: LatLng | null) {
    const saved = state.passenger?.savedAddress ?? null
    const nearSaved =
      mode === 'edit'
        ? true
        : saved?.lat != null && saved?.lng != null && at != null
          ? distanceKm(at, { lat: saved.lat, lng: saved.lng }) < 0.2
          : false
    // قريب من العنوان المحفوظ؟ التفاصيل والشارع بيتعبوا منه نفسه —
    // مش من الحقول الحالية (ممكن تكون اتمسحت لما غيّر العنوان قبل كده).
    const fromSaved = (v: string | null | undefined) => (nearSaved ? (v ?? '') : '')
    // (v34) وضع «تعديل»: لو الحقول الحالية فاضية (الوجهة اتحطت من
    // العنوان المحفوظ من غير ما تتكتب في الحقول)، التعديل بيتعبى من
    // العنوان المحفوظ نفسه — قبل كده الشيت كان بيفتح فاضي.
    const editOrSaved = (cur: string, sv: string | null | undefined) => (cur.trim() ? cur : (sv ?? ''))
    // (v49) وضع «تعديل» بيتعبى من العنوان المحفوظ أولاً — حقول تبويب
    // المشوار ممكن تبقى قديمة (بتتمسح مع كل كتابة في خانة الوجهة)،
    // فكانت بترجّع الشارع القديم فوق الجديد.
    const editSaved = (sv: string | null | undefined, cur: string) =>
      sv != null && sv.trim() ? sv : editOrSaved(cur, sv)
    setAddrDraft({
      street:
        mode === 'edit'
          ? editSaved(saved?.street, addrStreet)
          : streetPrefill && streetPrefill.trim()
            ? streetPrefill
            : fromSaved(saved?.street),
      building: mode === 'edit' ? editSaved(saved?.building, addrBuilding) : fromSaved(saved?.building),
      apartment: mode === 'edit' ? editSaved(saved?.apartment, addrApartment) : fromSaved(saved?.apartment),
      floor: mode === 'edit' ? editSaved(saved?.floor, addrFloor) : fromSaved(saved?.floor),
      landmark: mode === 'edit' ? editSaved(saved?.landmark, addrLandmark) : fromSaved(saved?.landmark),
    })
    // (v49) دبوس الشيت — من النقطة الجديدة، وإلا الوجهة الحالية، وإلا
    // العنوان المحفوظ. العميل يقدر يصححه من الخريطة جوه الشيت نفسه.
    setAddrSheetPin(at ?? destination ?? (saved?.lat != null && saved?.lng != null ? { lat: saved.lat, lng: saved.lng } : null))
  }

  /** (v26) حفظ شيت العنوان — الشارع إجباري. بيكوّن العنوان، ويثبّت
   *  الإحداثيات + التفاصيل، وبيحفظ العنوان في ملف العميل (على السيرفر
   *  ومحلياً) عشان يتعبى تلقائياً في الطلب الجاي.
   *  (v49) الإحداثيات من دبوس الشيت نفسه (العميل يقدر يصححه من الخريطة
   *  جوه الشيت)، والحفظ بيتأكد على السيرفر قبل ما نقول «اتحفظ» — قبل
   *  كده النجاح كان بيتعرض حتى لو الكتابة موصلتش، والشارع القديم كان
   *  بيرجع بعد التحديث. */
  async function saveAddressSheet() {
    if (!addrDraft) return
    const street = addrDraft.street.trim()
    if (!street) {
      showNotice('اكتب اسم الشارع أو المنطقة الأول.')
      return
    }
    // (v49) الدبوس هو الأساس للإحداثيات — الوجهة الحالية احتياطي بس.
    const coords = addrSheetPin ?? destination
    if (!coords) {
      showNotice('حدد النقطة على الخريطة الأول.')
      return
    }
    const composed = composeAddress(street, addrDraft.building, addrDraft.apartment, addrDraft.floor, addrDraft.landmark)
    const saved: SavedAddress = {
      label: cleanAddressLabel(composed),
      street,
      building: addrDraft.building.trim() || null,
      apartment: addrDraft.apartment.trim() || null,
      floor: cleanFloorValue(addrDraft.floor) || null,
      landmark: addrDraft.landmark.trim() || null,
      lat: coords.lat,
      lng: coords.lng,
    }
    if (state.passenger) {
      await saveDoc('passengers', state.passenger.phone, { savedAddress: saved })
      // (v49) تأكيد إن الشارع اتحفظ على السيرفر فعلاً قبل ما نقول «اتحفظ»
      // ونقفل الشيت — لو القراءة رجعت شارع مختلف، الكتابة موصلتش.
      const check = await loadDoc('passengers', state.passenger.phone)
      const stored = check ? normalizeSavedAddress(check.savedAddress) : null
      if (stored && stored.street !== street) {
        showNotice('مقدرناش نحفظ العنوان — اتأكد من النت وحاول تاني.')
        return
      }
      update({ passenger: { ...state.passenger, savedAddress: saved } })
    }
    setAddrStreet(street)
    setAddrBuilding(addrDraft.building)
    setAddrApartment(addrDraft.apartment)
    setAddrFloor(addrDraft.floor)
    setAddrLandmark(addrDraft.landmark)
    setDestination({ lat: coords.lat, lng: coords.lng, label: cleanAddressLabel(composed) })
    setDestLabel(cleanAddressLabel(composed))
    setAddrDraft(null)
    setAddrSheetPin(null)
    showNotice('عنوانك اتحفظ ✅ — هيتعبى تلقائياً في طلباتك الجاية.')
  }

  /** (v26) تبديل نقطة الركوب والوجهة — تفاصيل العنوان بتاعة الوجهة
   *  بتتمسح (الوجهة الجديدة هي نقطة الركوب القديمة، وملهاش تفاصيل). */
  function swapPickupDestination() {
    const p = pickup
    const d = destination
    setPickup(d)
    setDestination(p)
    setPickupLabel(destLabel)
    setDestLabel(pickupLabel)
    setAddrStreet('')
    setAddrBuilding('')
    setAddrApartment('')
    setAddrFloor('')
    setAddrLandmark('')
  }

  /** (v26) العميل بيكتب عنوان وجهة جديد بإيده — التفاصيل القديمة
   *  بتتمسح عشان متتلزقش على عنوان مختلف. (الحفظ من الشيت والاقتراحات
   *  بيعدّوا من هنا — بيستدعوا setDestLabel مباشرة.) */
  function onDestLabelChange(v: string) {
    setDestLabel(v)
    // (v38) مؤشر التحميل بيظهر من أول حرف — قبل كده كان بيستنى
    // الـ debounce (500ms) فالعميل مكنش بيشوف أي مؤشر.
    setDestSuggLoading(v.trim().length >= 3)
    if (destination && destination.label === 'موقعي الحالي') setDestination(null)
    setAddrStreet('')
    setAddrBuilding('')
    setAddrApartment('')
    setAddrFloor('')
    setAddrLandmark('')
  }

  /** (v34) شريط عنوان التوصيل المحفوظ — للرئيسية وتبويب المطاعم.
   *  قبل كده الرئيسية مكنتش بتعرض العنوان المحفوظ ولا فيه طريقة
   *  تغيّره من هناك، فالمطاعم كانت بتختفي من غير ما العميل يعرف ليه. */
  /** (v26) كارت تفصيلة الحساب — الأكل + التوصيل = الإجمالي.
   *  (v36) fee = null يعني التوصيل لسه «حسب المسافة» (مفيش عنوان) —
   *  بيتعرض كده صراحةً بدل رقم ثابت مضلّل. */
  /** (v39) تفصيلة الحساب مع سطر خصم اختياري — الخصم على الأكل بس
   *  (التوصيل بتاع الكابتن مبيتخصمش). */
  const totalsCard = (food: number, fee: number | null, feeNote?: string | null, discountEgp?: number) => (
    <div className="kh-totals v75-invoice">
      <div><span>🍽️ الأكل</span><b>{money(food)}</b></div>
      {discountEgp != null && discountEgp > 0 ? <div><span>🎟️ خصم الكود</span><b style={{ color: '#16a34a' }}>−{money(discountEgp)}</b></div> : null}
      <div><span>🏍️ التوصيل</span><b>{fee != null ? money(fee) : 'حسب المسافة'}</b></div>
      {feeNote ? <div className="muted" style={{ fontSize: 12 }}>{feeNote}</div> : null}
      <div className="total"><span>الإجمالي (كاش 💵)</span><b>{fee != null ? money(food - (discountEgp ?? 0) + fee) : `${money(food - (discountEgp ?? 0))} + التوصيل`}</b></div>
    </div>
  )

  /** (v39) خانة كود الخصم في شيك-أوت المطعم — «عندك كود خصم؟» +
   *  تطبيق. التحقق فوري (الكود موجود؟ مفعّل؟ منتهي؟ خلص؟ اتاخد
   *  على الجهاز ده؟ أول طلب؟) والفحص النهائي بيتعاد ذرّياً جوه
   *  معاملة إنشاء الطلب نفسها. */
  async function applyPromo() {
    const codeText = promoInput.trim().toUpperCase()
    if (!codeText) {
      setPromoMsg('اكتب الكود الأول.')
      return
    }
    if (!state.passenger) {
      setPromoMsg('سجّل برقم تليفونك الأول.')
      return
    }
    setPromoBusy(true)
    try {
      const deviceId = await getDeviceId()
      const res = await validatePromoCode(codeText, deviceId, state.passenger.phone, cartFoodTotal)
      if (!res.ok) {
        setPromoApplied(null)
        setPromoMsg(promoRejectMessage(res.reason))
        return
      }
      setPromoApplied({ code: res.code.id, discountPct: res.code.discountPct, maxDiscountEgp: res.code.maxDiscountEgp })
      setPromoMsg(`تمام ✅ خصم ${money(res.discountEgp)} بالكود ${res.code.id} — هيتخصم من تمن الأكل.`)
    } finally {
      setPromoBusy(false)
    }
  }

  const promoBox = () => (
    <div className="box v96-promo" style={{ marginTop: 10 }}>
      <b>🎟️ عندك كود خصم؟</b>
      <div className="row" style={{ marginTop: 8 }}>
        <input
          placeholder="اكتب الكود هنا…"
          value={promoInput}
          onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); setPromoMsg('') }}
          style={{ flex: 1, textTransform: 'uppercase' }}
          disabled={promoBusy}
        />
        <button type="button" className="btn" disabled={promoBusy || !promoInput.trim()} onClick={() => void applyPromo()}>
          {promoBusy ? 'بيتأكد…' : 'تطبيق'}
        </button>
      </div>
      {promoApplied ? (
        <p className="v96-promo-ok">✅ الكود {promoApplied.code} مطبّق — خصم {money(promoDiscountNow)} من تمن الأكل. <button type="button" onClick={() => { setPromoApplied(null); setPromoInput(''); setPromoMsg('') }}>إلغاء الكود</button></p>
      ) : null}
      {promoMsg ? <p className="muted" style={{ marginTop: 6 }}>{promoMsg}</p> : null}
    </div>
  )

  /** (v39) اللي العميل هيدفعه فعلاً للطلب — الأكل بعد الخصم + التوصيل.
   *  (v73) الكابتن بيدفع للمطعم 90% من تمن الأكل الكامل (الخصم على
   *  صلاح — العمولة على التمن الكامل)، لكن اللي بيستلمه من العميل هو
   *  المبلغ بعد الخصم. */
  const orderCustomerTotal = (o: RestaurantOrder): number => o.foodTotal - (o.discountEgp ?? 0) + o.deliveryFee

  /** (v73) صندوق الفلوس على مراحل في شيت الكابتن — طلبات النموذج
   *  الجديد: «ادفع للمطعم» 90% من تمن الأكل، «حصّل من العميل» الأكل
   *  بعد الخصم + التوصيل، و«المستحق عليك لصلاح» العمولة + التوصيل.
   *  طلبات النموذج القديم: نفس سطور قبل كده (تمن الأكل كامل). */
  // (v91) الفلوس بالمراحل حسب رسم جيمناي (شاشة 3/4): 3 صفوف بنفس
  // القيم الحقيقية — تدفع للمطعم / تاخد من العميل / المستحق عليك.
  const driverOrderMoneyBox = (o: RestaurantOrder, stage: 'full' | 'assigned' | 'pickedUp' = 'full') => {
    const v73 = isCourierDeductOrder(o)
    const pay = v73 ? payToRestaurantFor(o.foodTotal, o.commissionRate ?? 0.1) : o.foodTotal
    const commission = v73 ? commissionDeductedFor(o.foodTotal, o.commissionRate ?? 0.1) : 0
    const due = commission + (o.deliveryFee ?? 0)
    const collect = orderCustomerTotal(o)
    const discountNote = (o.discountEgp ?? 0) > 0 ? ` — بعد خصم ${money(o.discountEgp ?? 0)} بالكود` : ''
    if (stage === 'pickedUp') {
      return (
        <div className="v91-money-rows">
          <div className="v91-money-row boxed"><span>المطلوب تحصيله كاش:</span><b>{money(collect)}</b></div>
          <div className="v91-money-row"><span>خدمة التوصيل:</span><b>{money(o.deliveryFee ?? 0)}</b><span className="v91-money-note">(بتتحصّل من العميل)</span></div>
          <div className="v91-money-row boxed"><span>المستحق عليك لصلاح من الطلب ده:</span><b>{money(due)}</b></div>
        </div>
      )
    }
    return (
      <div className="v91-money-rows">
        <div className="v91-money-row boxed"><span>تدفع للمطعم:</span><b>{money(pay)}</b></div>
        <div className="v91-money-row"><span>تاخد من العميل:</span><b>{money(collect)}</b><span className="v91-money-note">(شامل التوصيل){discountNote}</span></div>
        <div className="v91-money-row boxed"><span>مستحق عليك:</span><b>{money(due)}</b><span className="v91-money-note">(خدمة التوصيل {money(o.deliveryFee ?? 0)})</span></div>
      </div>
    )
  }

  /** (v73) كارت طلب مطعم موحّد (ستايل طلبات) — مكوّن واحد مشترك في
   *  الأربع أماكن: طلبات العميل، ولوحة الإدارة، وشاشة المتابعة،
   *  وكونسول الدعم (+ كارت المطعم للمبلغ اللي هيستلمه). رقم كبير +
   *  شباك، اسم المطعم، ملخص الأصناف، خط زمني صغير للحالة، بلوك فلوس
   *  على مراحل، وأزرار المكان نفسه بتتبعت actions (كل زرار وكل تدفق
   *  زي ما هو — مفيش حذف). */
  type OrderCardView = 'customer' | 'admin' | 'monitor' | 'support' | 'restaurant'

  const OrderTimeline = ({ o }: { o: RestaurantOrder }) => {
    if (o.status === 'cancelled') {
      // (v79 fix) الملغي بيظهر «ملغي» بس — قبل كده كان بيوري خطوة
      // «بيتجهز» جنب «ملغي» فالحالة كانت متناقضة.
      return (
        <div className="kh-order-timeline">
          <span className="kh-tl-step cancelled">ملغي ✕</span>
        </div>
      )
    }
    const active = o.status === 'delivered' ? 3 : o.status === 'picked_up' ? 2 : 1
    const steps = ['بيتجهز', 'الكابتن في الطريق', 'تم التوصيل']
    return (
      <div className="kh-order-timeline">
        {steps.map((label, i) => {
          // (v96) دواير مرقّمة زي رسم جيمناي 3D (شاشة 3): اللي عدّى ✓
          // أخضر، والحالية دهبية، واللي بعدها رمادية.
          const st = i + 1 < active ? 'done' : i + 1 === active ? 'active' : ''
          return (
            <span key={label} className="kh-tl-item">
              {i > 0 && <span className={`kh-tl-conn${i < active ? ' done' : ''}`} />}
              <span className={`kh-tl-dot${st ? ` ${st}` : ''}`}>{st === 'done' ? '✓' : i + 1}</span>
              <span className={`kh-tl-lbl${st ? ` ${st}` : ''}`}>{label}</span>
            </span>
          )
        })}
      </div>
    )
  }

  const OrderCard = (props: {
    o: RestaurantOrder
    view: OrderCardView
    /** أزرار المكان (تأكيد استلام/تم التوصيل/إلغاء/تحويل/شات/اتصال…) */
    actions?: ReactNode
    /** تفاصيل إضافية (نفس صندوق التفاصيل القديم) — بتظهر مع expanded */
    details?: ReactNode
    expanded?: boolean
    onToggleExpand?: () => void
    /** سطر إضافي (مثلاً «مستني بقاله…» في المتابعة، أو حالة الإرجاع) */
    extraLine?: ReactNode
    /** (v79) خط زمني مصغّر اختياري من شاشة طلباتي — بيترسم في جسم
        الكارت؛ undefined يعني مفيش تغيير لباقي الشاشات. */
    timeline?: ReactNode
    className?: string
    onClick?: (e: MouseEvent) => void
  }) => {
    const { o, view } = props
    const v73 = isCourierDeductOrder(o)
    const pay = v73 ? payToRestaurantFor(o.foodTotal, o.commissionRate ?? 0.1) : o.foodTotal
    const commission = v73 ? commissionDeductedFor(o.foodTotal, o.commissionRate ?? 0.1) : 0
    const due = commission + (o.deliveryFee ?? 0)
    const collect = orderCustomerTotal(o)
    const discountNote = (o.discountEgp ?? 0) > 0 ? ` — خصم ${money(o.discountEgp ?? 0)}${view === 'customer' ? ` (كود ${o.promoCode})` : ' بالكود'}` : ''
    const moneyBlock = view === 'restaurant' ? (
      <div className="kh-money-box">
        {o.status !== 'cancelled' && <div className="kh-money-main">💰 هتستلم من المندوب: <b>{money(pay)}</b> (تمن الأكل{v73 ? ' بعد خصم العمولة 10%' : ''})</div>}
        <div className="muted">الأكل: {money(o.foodTotal)}{discountNote} — التوصيل: {money(o.deliveryFee)}</div>
      </div>
    ) : view === 'customer' ? (
      <div className="kh-money-box">
        <div className="kh-money-main">💵 الإجمالي كاش: <b>{money(collect)}</b></div>
        <div className="muted">الأكل: {money(o.foodTotal)}{discountNote} — التوصيل: {money(o.deliveryFee)}</div>
        {/* (v96) حسب رسم التتبع 3D — الدفع كاش عند الاستلام بس. */}
        <div className="muted">الدفع كاش عند الاستلام 💵</div>
      </div>
    ) : (
      <div className="kh-money-box">
        <div>💰 هيدفع للمطعم: <b>{money(pay)}</b>{v73 ? ' (بعد خصم العمولة 10%)' : ''}</div>
        <div>💵 هيحصّل من العميل: <b>{money(collect)}</b> (الأكل + التوصيل){discountNote}</div>
        {v73 ? (
          <div>🧾 المستحق عليه لصلاح: <b>{money(due)}</b> (عمولة {money(commission)} + توصيل {money(o.deliveryFee)})</div>
        ) : (
          <div>🛵 رسوم التوصيل (للإدارة): <b>{money(o.deliveryFee)}</b>{o.status === 'delivered' ? ` — عمولة المطعم: ${money(o.commission)}` : ''}</div>
        )}
      </div>
    )
    const captainLine = (!o.driverName && !o.driverPhone && !o.driverCode)
      ? <div className="muted">الكابتن: لسه متسندش لكابتن</div>
      : <div className="muted">الكابتن: {displayDriverName({ name: o.driverName, phone: o.driverPhone })} ({displayDriverCode({ code: o.driverCode, phone: o.driverPhone })}){o.driverPhone ? <> — <a className="phone-chip" href={`tel:${o.driverPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {o.driverPhone}</a></> : ' —'}</div>
    return (
      <div className={`kh-order-card${view === 'customer' ? ' v96-customer-card' : ''}${props.className ? ` ${props.className}` : ''}`} onClick={props.onClick} style={props.onClick ? { cursor: 'pointer' } : undefined}>
        <span className="kh-ord-ic">🍽️</span>
        <div className="kh-ord-info">
          <div className="kh-ord-top">
            <b className="kh-order-card-num">طلب #{orderDisplayNo(o)}</b>
            <span className="kh-ord-price">{money(collect)}</span>
          </div>
          <div className="kh-ord-rest">{o.restaurantName}</div>
          <div>
            <span className="kh-window-code">🪟 شباك {orderPickupCode(o)}</span>{' '}
            <span className={`kh-status${o.status === 'cancelled' ? ' red' : o.status === 'delivered' ? ' green' : ''}`}>{RESTAURANT_ORDER_LABELS[o.status]}</span>
          </div>
          <OrderTimeline o={o} />
          {props.timeline}
          <div className="muted">{itemsLabel(o.items.length)}: {o.items.map((i) => `${i.name} × ${i.qty}`).join('، ')}</div>
          {view !== 'customer' && (
            <div className="muted">العميل: {displayCustomerName(o)} — <a className="phone-chip" href={`tel:${o.customerPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {o.customerPhone}</a></div>
          )}
          <div className="muted">التوصيل: {cleanAddressLabel(o.address)}</div>
          {/* (v75) ملاحظات العميل — بتتكتب في السلة وبتتحفظ على الطلب،
              وبتظهر هنا لكل اللي يشوف الكارت (عميل/مطعم/مندوب/دعم). */}
          {o.note ? <div className="muted">📝 ملاحظات: {o.note}</div> : null}
          {view !== 'restaurant' && captainLine}
          {props.extraLine}
          {moneyBlock}
          {props.details && props.onToggleExpand && (
            <button type="button" className="kh-items-toggle" onClick={(e) => { e.stopPropagation(); props.onToggleExpand?.() }} aria-expanded={props.expanded}>
              <span aria-hidden>{props.expanded ? '⌃' : '⌄'}</span> {props.expanded ? 'التفاصيل ⌃' : 'اضغط للتفاصيل ⌄'}
            </button>
          )}
          {props.details && props.expanded && props.details}
          {props.actions && <div className="row" style={{ marginTop: 8 }}>{props.actions}</div>}
        </div>
      </div>
    )
  }

  /** (v60) تسليم طلب مطعم — نقطة الخنق الوحيدة للتسليم: زرار «تم التوصيل ✅»
   *  (بعد شيت التأكيد) ونافذة «هل سلمت الطلب؟» التلقائية (هي نفسها
   *  التأكيد، من غير شيت تأكيد تاني) بيعدّوا من هنا. بوابة الـ 200 متر
   *  زي ما هي: من غير GPS أو إحداثيات الزرار مفتوح (fail-open)، ولو
   *  الكابتن بعيد الكتابة مبتحصلش. deliveredAt بتتختم عشان المحفظة
   *  تحسب التوصيل في فترته الصح. */
  async function deliverRestaurantOrder(o: RestaurantOrder): Promise<boolean> {
    if (deliveredBusyId) return false
    const custPos = o.addressLat != null && o.addressLng != null ? { lat: o.addressLat, lng: o.addressLng } : null
    const distM = custPos && driverPos ? distanceM(driverPos, custPos) : null
    if (distM != null && distM > 200) {
      showNotice(`📍 لازم توصل لمكان العميل الأول — على بعد ${Math.round(distM)} متر منك`)
      return false
    }
    setDeliveredBusyId(o.id)
    try {
      await updateRestaurantOrder(o.id, { status: 'delivered', deliveredAt: Date.now() })
      // (v68) التسوية: رسوم التوصيل مستحقة للإدارة — الكابتن حصّلها من
      // العميل مع تمن الأكل (الأكل نفسه دفعه للمطعم، فمش مستحق). بتتسجل
      // على ملف الكابتن في نفس لحظة التسليم.
      // (v73) طلبات النموذج الجديد: العمولة (10% مخصومة عند الاستلام)
      // + رسوم التوصيل مستحقين يومي على المندوب لصلاح — بيتسجلوا على
      // ملفه (owedToAdmin) وبيتجمعوا في مستحق اليوم (courierDues)؛
      // طلبات النموذج القديم: رسوم التوصيل بس، زي قبل كده.
      const isV73 = isCourierDeductOrder(o)
      const commission = isV73 ? commissionDeductedFor(o.foodTotal, o.commissionRate ?? 0.1) : 0
      const owed = Math.round(((o.deliveryFee ?? 0) + commission) * 100) / 100
      if (owed > 0) {
        update({ driver: { ...stateRef.current.driver, owedToAdmin: Math.round(((stateRef.current.driver.owedToAdmin ?? 0) + owed) * 100) / 100 } })
        void applySettlementTx(myDriverCode, owed).then((res) => {
          if (res.ok && res.owedToAdmin !== undefined) {
            update({ driver: { ...stateRef.current.driver, owedToAdmin: res.owedToAdmin } })
          }
        })
      }
      if (isV73) {
        void accrueCourierDueTx(orderDisplayNo(o), o.foodTotal, commission, o.deliveryFee ?? 0, myDriverCode, displayDriverName(effectiveDriver), Date.now())
      }
      return true
    } finally {
      setDeliveredBusyId(null)
    }
  }

  /** (v22) شيت طلب المطعم على شكل طلبات — ورقة بيضا بحواف مدوّرة ومسكة
   *  من فوق: أيقونة المطعم + اسمه + الوصول المتوقع + العناوين + شارة
   *  الحالة + رقم الطلب الكبير + العميل + أصناف قابلة للفتح + الفلوس
   *  على مراحل + زرار أسود كبير للتأكيد. */
  const restaurantOrderSheet = (o: RestaurantOrder, stage: 'assigned' | 'pickedUp') => {
    // (v68) كارت استلام من مندوب عطلان — المندوب التاني لسه مستلمش الأكل
    // من العطلان: الشيت العادي بيتستبدل بكارت الاستلام الخاص (مكان
    // العطلان ورقمه + «وصلت واستلمت ✅»)، ورقم العميل ولوكيشن العميل
    // مبيظهروش خالص لحد ما يدوس استلمت.
    const handoverPending = o.status === 'picked_up' && o.breakdown?.status === 'transferred' && o.breakdown.handoverTo === myDriverCode && !o.breakdown.handedOverAt
    if (handoverPending && o.breakdown) {
      const bd = o.breakdown
      const distToBroken = bd.lat != null && bd.lng != null && driverPos ? distanceKm(driverPos, { lat: bd.lat, lng: bd.lng }) : null
      return (
        <div key={o.id} className="kh-order-sheet v91-order-sheet v79-live-handover" style={{ border: '2px solid #dc2626' }}>
          <div className="sheet-handle" />
          <button type="button" className="v91-back-btn" onClick={() => setOrderDetailOpen(false)}><ChevronLeft size={15} /> رجوع للوحة العمل</button>
          <div className="kh-order-head">
            <div>
              <b style={{ fontSize: 18 }}>🛠️ استلام من مندوب عطلان</b>
              <div className="muted">{o.restaurantName} — طلب #{orderDisplayNo(o)}</div>
            </div>
            <span className="kh-order-ic">🛠️</span>
          </div>
          <p><b>{bd.name}</b> عطل بالمكنة ومعاه الأكل — روح استلمه منه:</p>
          {bd.lat != null && bd.lng != null ? (
            <>
              <div className="muted">📍 {distToBroken != null ? `على بعد ${distToBroken.toFixed(1)} كم منك` : 'مكانه على الخريطة'}</div>
              <div className="row" style={{ marginTop: 8 }}>
                {/* (v73) «اتجه لمكان المندوب» بيفتح نافذة اختيار الملاحة
                    (خريطة التطبيق بتتوجه لمكان العطلان، أو خريطة خارجية). */}
                <button type="button" className="btn" onClick={() => setNavChooser({ title: `🧭 اتجه لمكان المندوب — طلب #${orderDisplayNo(o)}`, target: { lat: bd.lat as number, lng: bd.lng as number, label: bd.name }, onInApp: () => { setNavChooser(null); startNav() } })}><IconNav /> اتجه لمكان المندوب</button>
                <a className="btn" href={`tel:${bd.phone}`}><IconPhone /> اتصل بيه — {bd.phone}</a>
              </div>
            </>
          ) : (
            <div className="row" style={{ marginTop: 8 }}>
              <span className="muted">📍 مكانه مش متوفر — اتصل بيه يعرفك هو فين:</span>
              <a className="btn" href={`tel:${bd.phone}`}><IconPhone /> اتصل بيه — {bd.phone}</a>
            </div>
          )}
          <div className="kh-money-box" style={{ marginTop: 10 }}>
            {/* (v73) بتدفع له اللي هو دفعه فعلاً للمطعم — 90% في طلبات
                النموذج الجديد، مش تمن الأكل الكامل. */}
            <div className="kh-money-main">💰 ادفع له وانت بتستلم: <b>{money(returnAmountFor(o))}</b> (تمن الأكل)</div>
            <div className="muted">هو دفع التمن ده للمطعم — انت بتدفع له هو كاش، وبعدها بتحصّل من العميل (الأكل + التوصيل).</div>
          </div>
          <button className="kh-black-btn" onClick={() => void confirmHandover(o)}>وصلت واستلمت ✅</button>
          <p className="muted">رقم العميل وعنوانه هيظهروا بعد ما تستلم الأكل.</p>
        </div>
      )
    }
    // (v91) شيت الأوردر حسب رسم جيمناي (شاشة 2/3): بانر الخطوة + هيرو
    // الرقم والشباك + الأصناف ظاهرة + الفلوس بالمراحل + أزرار الإجراءات.
    const eta = orderEtaMinutes(o)
    const rest = restaurantForOrder(o)
    const badge = o.status === 'ready'
      ? <span className="v91-chip green">جاهز</span>
      : o.status === 'picked_up'
        ? <span className="v91-chip green">✓ تم الاستلام من المطعم</span>
        : <span className="v91-chip">بيتجهز</span>
    // (v24) بوابة «تم التوصيل»: المسافة الحية لمكان العميل بالمتر —
    // الزرار مبيتفتحش غير على بعد 200 متر أو أقل. fail-open: من غير
    // إحداثيات عميل أو من غير GPS عند الكابتن، الزرار شغال زي ما هو
    // عشان طلب حقيقي ميتعطلش أبداً.
    const custPos = o.addressLat != null && o.addressLng != null ? { lat: o.addressLat, lng: o.addressLng } : null
    const distToCustomerM = custPos && driverPos ? distanceM(driverPos, custPos) : null
    const deliveredBlocked = distToCustomerM != null && distToCustomerM > 200
    // (v73) استلم ولا لسه — وجهة العميل (اسم/عنوان/رقم/شات/خريطة)
    // بتظهر بس بعد الاستلام.
    const isPickedUp = o.status === 'picked_up'
    // (v28) رسايل شات الطلب غير المقروءة عند الكابتن.
    const chatUnread = orderChatUnread(orderChatThreadId('restaurant', o.id), 'driver')
    const restDist = rest && rest.lat != null && rest.lng != null && driverPos ? distanceKm(driverPos, { lat: rest.lat, lng: rest.lng }) : null
    const custDistKm = custPos && driverPos ? Math.round((distanceM(driverPos, custPos) / 1000) * 10) / 10 : null
    const sinceTxt = fmtElapsed(nowTick - (o.claimedAt ?? o.createdAt))
    // (v91) شات الدعم للطلب — نفس نمط «كلم الدعم» الموجود في التطبيق.
    const openSupportChatForOrder = () => { setSupportChatOrder(supportOrderItemForRestaurantOrder(o)); supportMenuPresetRef.current = true; setSupportMenu({ view: 'chat' }); setRole('support') }
    return (
      <div key={o.id} className="kh-order-sheet v91-order-sheet">
        <div className="sheet-handle" />
        <button type="button" className="v91-back-btn" onClick={() => setOrderDetailOpen(false)}><ChevronLeft size={15} /> رجوع للوحة العمل</button>
        {/* (v91) هيرو رقم الأوردر والشباك — حسب رسم جيمناي (شاشة 2/3). */}
        {/* بانر الخطوة من الرسم — بيحل محل خط المراحل الأربع. */}
        <div className="v91-step-banner">{isPickedUp ? <><Bike size={18} /> الخطوة: جاري التوجه إلى عنوان العميل</> : 'الخطوة: توجه إلى المطعم لاستلام الطلب'}</div>
        <div className="v91-order-head">
          <div>
            <div className="v91-order-title">{isPickedUp ? 'أوردر مستلم' : 'أوردر مسند'} #{orderDisplayNo(o)}</div>
            <div className="v91-order-addr">شباك {orderPickupCode(o)} • {rest?.address ?? o.restaurantName}</div>
          </div>
          <div className="v91-order-badges">
            {badge}
            <span className="v91-chip grey"><Clock size={12} /> منذ {sinceTxt}</span>
          </div>
        </div>
        <div className="v91-order-rest">🍽️ {o.restaurantName}{eta != null ? ` • ${etaLabel(eta)}` : ''}</div>
        {rest && rest.address ? <div className="v91-order-addr">{rest.address}{restDist != null ? ` — على بعد ${restDist} كم منك` : ''}</div> : null}
        {/* الأصناف — ظاهرة على طول في الرسم (مش قابلة للطي). */}
        <div className="v91-sheet-sec-title">الأصناف المطلوبة ({o.items.reduce((s, i) => s + i.qty, 0)} قطع):</div>
        <ul className="v91-items-list">
          {o.items.map((it, idx) => (
            <li key={`${it.name}-${idx}`}>×{it.qty} {it.name} <b>{money(it.price * it.qty)}</b></li>
          ))}
        </ul>
        <div className="v91-items-total">إجمالي الأكل: <b>{money(o.foodTotal)}</b></div>
        {/* الفلوس بالمراحل. */}
        <div className="v91-sheet-sec-title">الفلوس بالمراحل:</div>
        {driverOrderMoneyBox(o, stage)}
        <div className="muted" style={{ marginTop: 8 }}>الدفع: كاش عند الاستلام 💵</div>
        {isPickedUp ? (
          <>
            {/* بيانات العميل — بتظهر بس بعد الاستلام (قاعدة v73).
               ملحوظة الخصوصية في الرسم بتقول الرقم يظهر عند الوصول،
               لكن قاعدة التطبيق الصلبة هي ظهور الرقم والعنوان بعد
               الاستلام — فالنص اتعدل للحقيقة دي. */}
            <div className="v91-sheet-sec-title">بيانات العميل</div>
            <div className="v91-order-rest">العميل: {displayCustomerName(o)}</div>
            <div className="v91-order-addr">العنوان: {cleanAddressLabel(o.address)}</div>
            {custDistKm != null && <div className="v91-order-status">المسافة للعميل: <b>{custDistKm} كم</b>{eta != null ? ` (${etaLabel(eta)})` : ''}</div>}
            <div className="v91-cust-note">ملحوظة: عنوان العميل ورقمه ظهروا بعد الاستلام حفاظاً على الخصوصية.</div>
          </>
        ) : (
          <div className="muted" style={{ marginTop: 10 }}>🔒 عنوان العميل ورقمه هيظهروا بعد ما تستلم الطلب من المطعم.</div>
        )}
        {/* (v79) فوتر الإجراءات — نفس الأزرار والشروط الحقيقية. */}
        {stage === 'pickedUp' && (
          <footer className="v91-order-foot">
            <button type="button" className="v91-gold-btn" onClick={() => openOrderNavChooser(o)}><Compass size={18} /> اتجه للعميل</button>
            <button type="button" className="v91-green-btn" disabled={deliveredBlocked || deliveredBusyId === o.id} onClick={() => void (async () => { if (deliveredBusyId) return; const ok = await askConfirm({ title: 'سلّمت الطلب؟', message: `متأكد إنك سلّمت طلب #${orderDisplayNo(o)} للعميل واستلمت الكاش؟`, confirmLabel: 'أيوه، سلّمته ✅' }); if (!ok) return; await deliverRestaurantOrder(o) })()}><Check size={18} /> {deliveredBusyId === o.id ? 'بيتسلّم…' : `تم التوصيل وتحصيل ${money(orderCustomerTotal(o))}`}</button>
            <button type="button" className="v91-outline-btn" onClick={openSupportChatForOrder}><MessageSquare size={16} /> شات مع الدعم الفني / المتابعة</button>
            {arrivalOrderId === o.id && (
              <p className="notice v79-live-arrival">📍 وصلت للعميل؟ 🎉 أنت عند عنوان التوصيل — سلّم الطلب واستلم الكاش.</p>
            )}
            {deliveredBlocked && custPos && driverPos && (
              <p className="warn v79-live-warn">📍 لازم توصل لمكان العميل الأول — على بعد {distToCustomerM < 1000 ? `${Math.round(distToCustomerM)} متر` : `${distanceKm(driverPos, custPos)} كم`} منك</p>
            )}
            <div className="v91-mini-row">
              <a className="v91-mini-btn" href={`tel:${o.customerPhone}`} onClick={(e) => e.stopPropagation()}><Phone size={15} /> اتصال بالعميل</a>
              <button type="button" className="v91-mini-btn" onClick={() => openOrderChatForRestaurant(o)}><MessageSquare size={15} /> شات مع العميل{chatUnread > 0 ? ` (${chatUnread} 🆕)` : ''}</button>
              {o.breakdown ? (
                <span className="v91-mini-btn">🛠️ بلاغ العطل اتبعت ✅</span>
              ) : (
                <button type="button" className="v91-mini-btn danger" onClick={() => void reportBreakdown(o)}><Wrench size={15} /> عطلت</button>
              )}
              <button type="button" className="v91-mini-btn" onClick={() => void reportCustomerUnreachable({ kind: 'restaurant', orderId: o.id, orderNo: orderDisplayNo(o) })}>📵 العميل مش بيرد</button>
            </div>
          </footer>
        )}
        {stage === 'assigned' && (
          <footer className="v91-order-foot">
            <button type="button" className="v91-gold-btn" onClick={() => openOrderNavChooser(o)}><Compass size={18} /> اتجه للمطعم</button>
            {rest && rest.ownerPhone ? (
              <a className="v91-outline-btn" href={`tel:${rest.ownerPhone}`}><Phone size={16} /> اتصل بالمطعم</a>
            ) : null}
            <button type="button" className="v91-green-btn" disabled={o.status !== 'ready' || pickupBusyId === o.id} onClick={() => void confirmPickupOrder(o)}>
              <CheckCircle2 size={18} /> {pickupBusyId === o.id ? 'بيتأكد…' : 'تأكيد الاستلام من المطعم'}
            </button>
            <div className="v91-mini-row">
              {o.breakdown ? (
                <span className="v91-mini-btn">🛠️ بلاغ العطل اتبعت ✅ — الأدمن والمشرف شايفين مكانك، استنى التحويل.</span>
              ) : (
                <button type="button" className="v91-mini-btn danger" onClick={() => void reportBreakdown(o)}><Wrench size={15} /> عطلت بالمكنة</button>
              )}
            </div>
          </footer>
        )}
        {/* (v90) فوتر الحالة claimable اتحذف — المندوب ما بيختارش
            أوردرات، فمفيش زرار «هوصّل الطلب ده» هنا أصلاً. */}
      </div>
    )
  }

  /** (v52) «تأكيد الاستلام» — تحديث محلي فوري بعد الكتابة، نفس نمط
   *  كارت الإرجاع في v46: البطاقة بتقلب لحالة «الكابتن استلمه 📦»
   *  في نفس اللحظة من غير ما تستنى صدى الاشتراك. قبل كده الزر كان
   *  بيكتب على السيرفر بس، فالبطاقة كانت بتفضل «جاهز» والزر ظاهر
   *  حتى بعد ما السيرفر بقى picked_up (الطلب بيخرج من اشتراك
   *  الحالات الجاهزة، ولو اشتراك driverCode لسه متعملش مفيش صدى
   *  يرجّع التحديث). حارس دبل-تاب: الضغطة التانية no-op. */
  async function confirmPickupOrder(o: RestaurantOrder) {
    if (pickupBusyId) return
    if (o.status !== 'ready') return
    setPickupBusyId(o.id)
    try {
      // (v68) ختم وقت الاستلام — بداية عداد «الاستلام → التوصيل» للمراقبة.
      // (v73) ختم اللي اتدفع فعلاً للمطعم كاش (90% من تمن الأكل — العمولة
      // مخصومة عند الاستلام)؛ طلبات النموذج القديم بتدفع تمن الأكل كامل
      // زي قبل كده. ده أساس مبلغ الإرجاع والمستحق اليومي.
      const pickedUpAt = Date.now()
      const paidToRestaurant = isCourierDeductOrder(o)
        ? payToRestaurantFor(o.foodTotal, o.commissionRate ?? 0.1)
        : o.foodTotal
      await updateRestaurantOrder(o.id, { status: 'picked_up', pickedUpAt, paidToRestaurant })
      setState((s) => ({
        ...s,
        restaurantOrders: s.restaurantOrders.map((x) =>
          x.id === o.id ? { ...x, status: 'picked_up' as RestaurantOrderStatus, pickedUpAt, paidToRestaurant } : x,
        ),
      }))
    } finally {
      setPickupBusyId(null)
    }
  }

  /** (v68) بلاغ عطل بالمكنة — الكابتن بيدوس «عطلت 🛠️» من شيت الطلب
   *  النشط: بلاغ فوري للأدمن/الدعم/المشرف بمكانه (تنبيه مراقبة kind
   *  breakdown)، والطلب بيفضل معاه لحد ما يتحوّل لمندوب تاني. */
  async function reportBreakdown(o: RestaurantOrder) {
    if (o.breakdown) {
      showNotice('بلاغ العطل اتبعت قبل كده ✅ — مستني التحويل')
      return
    }
    const ok = await askConfirm({ title: 'عطلت بالمكنة؟', message: `هنبعت تنبيه فوري للأدمن والدعم والمشرف بمكانك عشان يحوّلوا طلب #${orderDisplayNo(o)} لمندوب تاني.`, confirmLabel: 'أيوه، عطلت 🛠️' })
    if (!ok) return
    const me = effectiveDriver
    const report: BreakdownReport = {
      reportedBy: myDriverCode,
      reportedAt: Date.now(),
      lat: me.currentLat ?? state.driver.currentLat ?? null,
      lng: me.currentLng ?? state.driver.currentLng ?? null,
      phone: me.phone,
      name: displayDriverName(me),
      status: 'reported',
    }
    await saveDoc('restaurantOrders', o.id, { breakdown: report })
    setState((s) => ({
      ...s,
      restaurantOrders: s.restaurantOrders.map((x) => (x.id === o.id ? { ...x, breakdown: report } : x)),
    }))
    await saveMonitoringAlert({
      id: `breakdown-${o.id}`,
      driverCode: myDriverCode,
      driverName: displayDriverName(me),
      kind: 'breakdown',
      orderId: o.id,
      orderNo: orderDisplayNo(o),
      message: `🚨 عطل — ${displayDriverName(me)} عطل بالمكنة ومعاه طلب #${orderDisplayNo(o)} من ${o.restaurantName} — حوّلوه لمندوب تاني`,
      createdAt: Date.now(),
      resolved: false,
      lat: report.lat,
      lng: report.lng,
    })
    showNotice('بعتنا تنبيه للأدمن والمشرف 🛠️ — استنى التحويل، والطلب لسه معاك')
  }

  /** (v68) تأكيد استلام الأكل من المندوب العطلان — المندوب التاني بيدوسها
   *  لما يوصل للعطلان: بيستلم الأكل وبيدفع له تمنه كاش في نفس اللحظة
   *  (مش عن طريق تسوية الإدارة — تصحيح صلاح 2026-12-06)، وبعدها
   *  بيظهر له رقم العميل ولوكيشن العميل ويكمل التوصيل عادي. */
  async function confirmHandover(o: RestaurantOrder) {
    if (!o.breakdown || o.breakdown.status !== 'transferred' || o.breakdown.handoverTo !== myDriverCode || o.breakdown.handedOverAt) return
    // (v73) المندوب التاني بيدفع للأول اللي الأول دفعه فعلاً للمطعم —
    // 90% من تمن الأكل في طلبات النموذج الجديد (مش التمن الكامل).
    const handoverAmount = returnAmountFor(o)
    const ok = await askConfirm({ title: 'استلمت الأكل؟', message: `استلمت الأكل من ${o.breakdown.name} ودفعت له ${money(handoverAmount)} تمن الأكل؟`, confirmLabel: 'أيوه، وصلت واستلمت ✅' })
    if (!ok) return
    const next: BreakdownReport = { ...o.breakdown, status: 'handedOver', handedOverAt: Date.now() }
    // (v73) اللي التاني دفعه بقى هو «اللي اتدفع للمطعم» للطلب ده —
    // أساس الإرجاع لو اتلغى بعد كده، والمستحق بيتجمع عليه هو مش على الأول.
    await saveDoc('restaurantOrders', o.id, { breakdown: next, paidToRestaurant: handoverAmount })
    setState((s) => ({
      ...s,
      restaurantOrders: s.restaurantOrders.map((x) => (x.id === o.id ? { ...x, breakdown: next, paidToRestaurant: handoverAmount } : x)),
    }))
    showNotice('تمام — دلوقتي روح للعميل وسلّم الطلب ✅')
  }
  async function confirmReturnOrder(o: RestaurantOrder) {
    if (returnConfirmBusy) return
    const amt = returnAmountFor(o)
    const ok = await askConfirm({ title: 'رجّعت الطلب؟', message: `رجّعت الأكل لـ ${o.restaurantName} واستلمت ${money(amt)}؟`, confirmLabel: 'أيوه، رجّعته ✅' })
    if (!ok) return
    setReturnConfirmBusy(o.id)
    try {
      const returnedAt = Date.now()
      await updateRestaurantOrder(o.id, { returnedAt, returnConfirmedBy: state.driver.code })
      // (v46) تحديث محلي فوري بعد الكتابة — البطاقة بتختفي في نفس اللحظة
      // من غير ما تستنى رجوع الاشتراك (إصلاح mergeOrders فوق بيخلي
      // صدى السيرفر هو كمان يحدّثها صح).
      setState((s) => ({
        ...s,
        restaurantOrders: s.restaurantOrders.map((x) =>
          x.id === o.id ? { ...x, returnedAt, returnConfirmedBy: state.driver.code } : x,
        ),
      }))
      showNotice(`تمام ✅ — الطلب #${orderDisplayNo(o)} اترجّع للمطعم.`)
    } finally {
      setReturnConfirmBusy(null)
    }
  }

  /** (v45) بطاقة إرجاع طلب ملغي — الكابتن استلم الأكل ودفع تمنه كاش،
   *  والطلب اتلغى بعد الاستلام (من الدعم أو الأدمن، لأي سبب): بيرجّع
   *  الأكل للمطعم ويستلم نفس تمن الأكل اللي دفعه. بتفضل ظاهرة لحد ما
   *  الكابتن يدوس «رجّعت الطلب» ويأكد. الملاحة (navTarget) بتتوجه
   *  للمطعم لوحدها طول ما البطاقة دي ظاهرة. */
  const returnOrderCard = (o: RestaurantOrder) => {
    const amt = returnAmountFor(o)
    const expanded = expandedItemsOrderId === o.id
    const toggleItems = () => setExpandedItemsOrderId(expanded ? null : o.id)
    return (
      <div key={o.id} className="kh-order-sheet kh-return-pinned v78-live-sheet">
        <div className="sheet-handle" />
        <div className="kh-order-head">
          <div>
            <b style={{ fontSize: 18 }}>↩️ ارجع الطلب للمطعم</b>
            <div className="muted">الطلب اتلغى. رجّع الأكل للمطعم واستلم فلوسك.</div>
          </div>
          <span className="kh-order-ic">🍽️</span>
        </div>
        {driverRestaurantLoc(o)}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <button type="button" className="kh-order-num" onClick={toggleItems} aria-label="رقم الطلب — دوس لعرض الأصناف">
            <span aria-hidden>⤢</span> {orderDisplayNo(o)}
          </button>
          <span className="kh-window-code">🪟 شباك {orderPickupCode(o)} — طلب #{orderDisplayNo(o)}</span>
        </div>
        <button type="button" className="kh-items-toggle" onClick={toggleItems} aria-expanded={expanded}>
          <span aria-hidden>{expanded ? '⌃' : '⌄'}</span> {itemsLabel(o.items.length)}
        </button>
        {expanded && (
          <div className="kh-order-items">
            {o.items.map((i, idx) => (
              <div key={idx} className="kh-order-item">
                <span>×{i.qty} {i.name}</span>
                <b>{money(i.price * i.qty)}</b>
              </div>
            ))}
          </div>
        )}
        <div className="kh-money-box" style={{ marginTop: 10 }}>
          <div className="kh-money-main">💰 هتستلم من المطعم: <b>{money(amt)}</b> (تمن الأكل اللي دفعته)</div>
        </div>
        <button className="kh-black-btn" disabled={returnConfirmBusy === o.id} onClick={() => void confirmReturnOrder(o)}>{returnConfirmBusy === o.id ? 'بيتأكد…' : 'رجّعت الطلب ✅ — استلمت فلوسي'}</button>
      </div>
    )
  }

  // (v79 wave 2 — كابتن) حالة محلية لاختبار صوت التنبيه في لوحة العمل.
  const [v79RingTested, setV79RingTested] = useState(false)
  // (v79 wave 2) زوم الخريطة من عمود التحكم الجانبي — نفس مقبض الخريطة
  // (captainMapRef) اللي الأزرار المدمجة بتستخدمه؛ بيركّز على موقع الكابتن.
  const v79MapZoom = (delta: number) => {
    const map = captainMapRef.current
    if (!map || !driverPos) return
    const z = Math.max(1, Math.min(19, map.getZoom() + delta))
    map.setView([driverPos.lat, driverPos.lng], z)
  }

  // (v46) لوحة عمل السائقين — اتنقلت من الرئيسية للملف الشخصي: كل
  // اللي كان تحت كارت الأوردر على الرئيسية (الاسم والمركبة والحالة
  // وزرار التنبيه ووضع الشغل وإحصائيات اليوم وقوايم الطلبات الواردة
  // و«آخر رحلة») بقى هنا. نفس الأزرار ونفس الأفعال، من غير أي تغيير.
  const driverDashboardSection = (
    <div className="v78-workboard v79-wb">
      {/* (v79 wave 2) هيدر كحلي ثابت: اسم الكابتن + شارة المركبة الحقيقية
          (نوع المركبة + الدور من بيانات السواق نفسه) + المرتب/شغل اليوم. */}
      <header className="v79-wb-head">
        <div className="v79-wb-head-top">
          <div>
            <span className="v79-wb-kicker">لوحة عمل السائقين</span>
            <h2>{driverTitle(effectiveDriver)}</h2>
          </div>
          <span className="v79-wb-veh"><Bike size={13} />{VEHICLE_LABELS[effectiveDriver.vehicleType || 'tuk-tuk']} — {DRIVER_ROLE_LABELS[myRole]}</span>
        </div>
        <div className="v79-wb-salary">
          {isCourier ? (
            <div>
              <div className="lbl">مرتبك الشهري</div>
              <div className="val">{money(myDriverServerDoc?.monthlySalary ?? effectiveDriver.monthlySalary ?? state.admin.defaultMonthlySalary ?? 8000)}</div>
            </div>
          ) : (
            <div>
              <div className="lbl">مكسبك اليوم</div>
              <div className="val">{money(driverToday.earnings)}</div>
            </div>
          )}
          <div>
            <div className="lbl">شغل اليوم</div>
            <div className="val white">{driverToday.count} مشاوير{driverToday.deliveries > 0 ? ` + ${driverToday.deliveries} توصيل مطعم` : ''}</div>
          </div>
        </div>
      </header>
      {/* (v34) زرار التبديل المكرر اتشال — زرار الحالة فوق الخريطة هو
          اللي بيبدّل، وده سطر حالة بس مش زرار. */}
      {/* (v36) زرار «جرّب صوت التنبيه» جنب سطر الحالة — قبل كده كان سطر
          لوحده تحت، والكابتن مكنش بيلاقيه بسرعة. */}
      <div className="v79-wb-avail">
        <p>{!driverProfileLoaded ? '⏳ جارٍ تحميل حالة التوفر…' : state.driver.online ? '🟢 متاح لقبول الطلبات — بدّل من زرار الحالة فوق الخريطة' : '⚪ مش متاح للعمل — بدّل من زرار الحالة فوق الخريطة'}</p>
        <button type="button" className="v79-wb-ring" onClick={() => { ring(); setV79RingTested(true) }}><Bell size={14} /><span>{v79RingTested ? 'تم التجربة ✓' : 'جرّب صوت التنبيه'}</span></button>
      </div>
      {/* (v69) الدور نفسه يحدد الشغل — مفيش اختيار وضع شغل (مندوب
          توصيل: مطاعم بس؛ كابتن مشاوير: مشاوير ركاب + طلب خاص). */}
      {/* (v14) مركبة الكابتن ثابتة من التسجيل — مفيش تبديل بين توكتوك
          وموتوسيكل هنا: كل كابتن بيشوف نوع مركبته هو بس. */}
      {isCourier
        ? ((myDriverServerDoc?.owedToAdmin ?? effectiveDriver.owedToAdmin ?? 0) !== 0) && (
          <p className="warn">💰 المستحق عليك للإدارة: <b>{money(myDriverServerDoc?.owedToAdmin ?? effectiveDriver.owedToAdmin ?? 0)}</b> — من فلوس حصّلتها (توصيل مطاعم).</p>
        )
        : ((effectiveDriver.debt ?? 0) > 0) && (
          <p className="warn">💰 عليك عمولة للإدارة: <b>{money(effectiveDriver.debt ?? 0)}</b> — من مشاويرك (10% من الأجرة).</p>
        )}
      {/* (v79 wave 2) قسم طلبات المشاوير الواردة — نفس فلو العرض (سعر +
          «ابعت عرضي»)، من غير زرار رفض: التطبيق مفيهوش رفض للطلب أصلاً. */}
      <section className="v79-wb-sec">
        <div className="v79-wb-sec-head">
          <h3>طلبات المشاوير الواردة حالياً</h3>
          <span className="v79-wb-count">{availableRides.length}</span>
        </div>
        {state.driver.online && (state.driver.currentLat == null || state.driver.currentLng == null) && (
          <p className="warn">⚠️ موقعك مش واصل — شغّل الـ GPS عشان المسافات والطلبات تظهر صح.</p>
        )}
        {!isCourier && isDebtBlocked(state.driver.debt) && (
          <p className="warn">⛔ وصلت لحد المديونية ({money(MAX_DEBT_EGP)}) — مش هتستقبل رحلات جديدة لحد ما تسدد.</p>
        )}
        {availableRides.length === 0 && <p className="muted">مفيش طلبات مشاوير دلوقتي.</p>}
      {availableRides.map((r) => (
        <div key={r.orderNo} className="request-card">
          <div className="request-head">
            {avatar(r.passengerPhotoUrl, r.passengerName)}
            <div className="who">
              <b>{r.passengerName}</b> <span className="code">({r.passengerCode})</span>
              <div className="stars-line">★ {r.passengerRating}</div>
            </div>
            <span className="order-badge">{r.orderNo}</span>
          </div>
          <div className="map-hero-card">
            <MapView
              height={180}
              pickup={r.pickup}
              pickupKind={r.serviceKind === 'delivery' ? 'pin' : 'customer'}
              destination={r.destination}
              driver={state.driver.currentLat && state.driver.currentLng ? { lat: state.driver.currentLat, lng: state.driver.currentLng, label: 'أنت', vehicleType: effectiveDriver.vehicleType || 'tuk-tuk' } : null}
              pickMode="view"
              onPick={() => {}}
              driverHeading={navHeading}
              driverAsArrow={navActive}
              driverAsDot={!navActive}
            />
          </div>
          <div className="request-route">
            <div className="route-row">
              <span className="route-ic gray"><IconPin /></span>
              <div>
                <div className="route-label">{r.serviceKind === 'delivery' ? 'هتجيب منين (المحل)' : 'نقطة الركوب'}</div>
                <div className="route-value">{r.pickup.label}</div>
                {state.driver.currentLat && state.driver.currentLng && (
                  <div className="muted">على بعد {distanceKm({ lat: state.driver.currentLat, lng: state.driver.currentLng }, r.pickup)} كم منك</div>
                )}
              </div>
            </div>
            <div className="route-row">
              <span className="route-ic orange"><IconPin /></span>
              <div>
                <div className="route-label">{r.serviceKind === 'delivery' ? 'عنوان التوصيل' : 'الوجهة'}</div>
                <div className="route-value">{r.destination.label}</div>
                {/* (v26) تفاصيل عنوان الوجهة — عمارة/شقة/دور/علامة */}
                {rideDestLine(r) ? <div className="muted">{rideDestLine(r)}</div> : null}
                <div className="muted">المسافة من العميل للوجهة: {distanceKm(r.pickup, r.destination)} كم</div>
              </div>
            </div>
          </div>
          <p><b>{SERVICE_LABELS[r.serviceKind || 'ride_tuktuk']}</b>{r.serviceKind === 'delivery' && r.deliveryNote ? ` — «${r.deliveryNote}»` : ''}{r.serviceKind === 'restaurant' && r.restaurantName ? ` — ${r.restaurantName}` : ''} — الدفع كاش عند الاستلام 💵</p>
          <div className="request-fare">
            <span className="fare-label">السعر المقترح</span>
            <span className="fare-value">{money(r.fare)}</span>
          </div>
          <div className="request-actions">
            {r.offers.filter((o) => o.driverCode === state.driver.code).map((o) => (
              <p key={o.id} className="muted">عرضك: <b>{money(o.price)}</b> — مستني العميل يختار.</p>
            ))}
            <div className="row">
              <input
                className="fare-number"
                inputMode="numeric"
                style={{ width: 90 }}
                value={offerPrices[r.orderNo] ?? String(r.fare)}
                onChange={(e) => setOfferPrices({ ...offerPrices, [r.orderNo]: e.target.value.replace(/[^0-9]/g, '') })}
                aria-label="سعرك"
              />
              <span>جنيه</span>
              <button className="btn" disabled={isDebtBlocked(state.driver.debt) || !state.driver.online} onClick={() => sendDriverOffer(r, Math.min(FARE_MAX, Math.max(FARE_MIN, parseInt(offerPrices[r.orderNo] || String(r.fare), 10) || r.fare)))}>ابعت عرضي</button>
            </div>
            <button className="btn" disabled={isDebtBlocked(state.driver.debt) || !state.driver.online} onClick={() => sendDriverOffer(r, r.fare)}>اقبل بالسعر ({money(r.fare)})</button>
          </div>
          <p className="muted request-time">وقت الطلب: {fmtTime(r.createdAt)}</p>
        </div>
      ))}
      </section>
      {/* (v90) المندوب ما بيختارش أوردرات — القسم ده بقى حالة فاضية بس:
          الأوردر المسند له بيظهر كشيت فوق الخريطة، والجاهز اللي لسه
          متسندش مبيظهرلوش خالص. */}
      {isCourier && !myActiveRestaurantOrder && !myPendingReturnOrder && (
        <section className="v79-wb-sec">
          <div className="v79-wb-sec-head">
            <h3><Package size={15} />أوردرك الحالي</h3>
          </div>
          <p className="muted">🍽️ مفيش أوردر معاك دلوقتي — الأوردرات بتتسند لك أوتوماتيك.</p>
        </section>
      )}
      {/* (v22) طلباتي المسندة والمستلمة بتظهر كشيت أبيض فوق الخريطة
          (تحت خريطة الكابتن مباشرة) — مش هنا. */}
      {/* (v46) «آخر رحلة» اتنقلت هنا من فوتر الرئيسية — الفوتر نفسه
          مبيظهرش سطرها للسواق (للراكب بس)، والملف الشخصي تبويب منفصل
          عن لوحة الإدارة والكونسول فمش هتسرّب تحتهم أبداً. */}
      <div className="v79-wb-last">
        <b>آخر رحلة: {lastRide ? `${lastRide.orderNo} — ${rideStatusLabel(lastRide.status)}` : 'لسه مفيش رحلات'}</b>
        <div className="v79-wb-note">
          <MapPin size={15} />
          <span>موقعك بيشارك تلقائياً وانت متاح لقبول الطلبات — لازم عشان تشوف المسافة للعميل والعملاء يشوفوك على الخريطة، ومش هتقدر تبقى متاح والموقع مقفول.</span>
        </div>
      </div>
      {/* (v79 fix) زرار الخروج اتشال من اللوحة — الملف الشخصي نفسه فيه
          زرار «تسجيل خروج» تحت اللوحة مباشرة، والاتنين جنب بعض كانوا
          مكررين. اللوحة مستخدمة في الملف بس، فمفيش شاشة تانية خسرت
          زرار خروج. */}
    </div>
  )

  // (v46) كارت تنبيه الوصول الجديد على الرئيسية — بيعرض الأحدث في
  // الطابور مع عدّ الباقي، وبيفضل لحد ما الكابتن يتصرّف فيه أو يتجاهله
  // (مش بيختفي لوحده). مكانه فوق الشيتات مباشرة تحت الخريطة.
  // (v90) أوردرات المطاعم فيه بقت المسندة ليّا بس — من غير حجز يدوي.
  const newArrivalCard = (() => {
    // (v48) معاك إرجاع معلّق — مفيش تنبيهات وصول جديدة؛ الطلبات
    // الجديدة بتستنى ورا بطاقة الإرجاع لحد ما ترجّع الأكل وتأكد.
    if (myPendingReturnOrder) return null
    if (arrivalQueue.length === 0) return null
    const item = arrivalQueue[arrivalQueue.length - 1]
    const rest = arrivalQueue.length - 1
    if (item.kind === 'ride') {
      const r = availableRides.find((x) => x.orderNo === item.id)
      if (!r) return null
      const myOffer = r.offers.find((o) => o.driverCode === state.driver.code)
      const blocked = isDebtBlocked(state.driver.debt) || !state.driver.online
      return (
        <div className="kh-order-sheet kh-arrival-card">
          <div className="kh-order-head">
            <div>
              <b style={{ fontSize: 18 }}>🆕 طلب مشوار جديد</b>
              <div className="muted">{r.passengerName} — {SERVICE_LABELS[r.serviceKind || 'ride_tuktuk']}</div>
            </div>
            <button type="button" className="btn small soft" onClick={() => dismissArrival(item.id)} aria-label="تجاهل الطلب">✕</button>
          </div>
          <div>📍 {r.pickup.label}</div>
          {state.driver.currentLat && state.driver.currentLng && (
            <div className="muted">على بعد {distanceKm({ lat: state.driver.currentLat, lng: state.driver.currentLng }, r.pickup)} كم منك</div>
          )}
          <div>🏁 {r.destination.label}</div>
          <div className="muted">المسافة من العميل للوجهة: {distanceKm(r.pickup, r.destination)} كم</div>
          <div className="request-fare">
            <span className="fare-label">السعر المقترح</span>
            <span className="fare-value">{money(r.fare)}</span>
          </div>
          {rest > 0 && <p className="muted">+{rest} طلبات تانية مستنية — الأحدث معروض هنا.</p>}
          {myOffer ? (
            <p className="muted">عرضك: <b>{money(myOffer.price)}</b> — مستني العميل يختار.</p>
          ) : (
            <button className="kh-black-btn" disabled={blocked} onClick={() => { dismissArrival(item.id); void sendDriverOffer(r, r.fare) }}>اقبل بالسعر ({money(r.fare)})</button>
          )}
        </div>
      )
    }
    const o = state.restaurantOrders.find((x) => x.id === item.id)
    if (!o) return null
    // (v90) الكارت ده بقى إشعار بس: الطابور مبيحطّش غير الأوردرات
    // المسندة ليّا — من غير أي زرار حجز، وزراره اتجه للمطعم بس.
    return (
      <div className="kh-order-sheet kh-arrival-card">
        <div className="kh-order-head">
          <div>
            <b style={{ fontSize: 18 }}>🆕 أوردر جديد اتسند لك</b>
            <div className="muted">{o.restaurantName}</div>
          </div>
          <button type="button" className="btn small soft" onClick={() => dismissArrival(item.id)} aria-label="تجاهل الطلب">✕</button>
        </div>
        {driverRestaurantLoc(o)}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <span className="kh-window-code">🪟 شباك {orderPickupCode(o)} — طلب #{orderDisplayNo(o)}</span>
        </div>
        <div style={{ marginTop: 8 }}>خدمة التوصيل: <b>{money(o.deliveryFee)}</b> — الدفع كاش عند الاستلام 💵</div>
        <button className="btn" style={{ marginTop: 8 }} onClick={() => { dismissArrival(item.id); openOrderNavChooser(o) }}>🧭 اتجه للمطعم</button>
      </div>
    )
  })()

  // (v73) شريط البريك — مندوب مطاعم أونلاين في شفته بس. الشفت
  // ومواعيده من مستند السواق/الإدارة (نفس مصدر بوابة الأونلاين).
  const myBreakShift: ShiftId = myDriverServerDoc?.shift ?? effectiveDriver.shift ?? 'none'
  const myBreakHours: ShiftHours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
  const myShiftActiveNow = myBreakShift !== 'none' && shiftActiveAt(myBreakShift, myBreakHours, new Date(nowTick))
  const myBreakRemaining = isCourier && state.driver.online && myShiftActiveNow
    ? Math.floor(breakRemainingForShift(state.driver, myBreakShift, myBreakHours, nowTick))
    : null
  // (v87-fix) المتبقي الحقيقي من الشفت بالدقايق — الشريط كان بيعرض
  // myBreakRemaining (رصيد البريك بالدقايق) متنسّق كأنه ثواني، فالرقم
  // كان غلط مرتين: القيمة غلط والصيغة غلط.
  const myShiftRemainingMin = isCourier && myBreakShift !== 'none'
    ? shiftRemainingMinutes(myBreakShift, myBreakHours, new Date(nowTick))
    : null
  // (v87) الفتح القسري — الحبة بتوضح للمندوب إنه شغال بفتح من الأدمن
  // في نافذة ما قبل الشفت، بدل «الشفت مش شغال دلوقتي».
  const myForceOpenAt = myDriverServerDoc?.shiftForceOpenAt ?? state.driver.shiftForceOpenAt ?? null
  const myForceOpenHolds = isCourier && myForceOpenAt != null && myBreakShift !== 'none' && !myShiftActiveNow && forceOpenStillValid(myBreakShift, myBreakHours, myForceOpenAt, new Date(nowTick))
  const myBreakElapsedSec = isDriverOnBreak(state.driver) ? Math.max(0, Math.floor((nowTick - (state.driver.breakStartedAt ?? nowTick)) / 1000)) : 0

  // (v91) أدوات شاشات المندوب حسب رسم جيمناي.
  const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
  const arDateLabel = (ts: number) => {
    const d = new Date(ts)
    return `${d.getDate()} ${AR_MONTHS[d.getMonth()]} ${d.getFullYear()}`
  }
  const fmtShiftHour = (h: number) => {
    const hh = ((h % 24) + 24) % 24
    const ampm = hh < 12 ? 'ص' : 'م'
    const h12 = hh % 12 === 0 ? 12 : hh % 12
    return `${String(h12).padStart(2, '0')}:00 ${ampm}`
  }
  // الشفت الجاي من شفت المندوب وساعاته: اليوم لو لسه مجاش،
  // بكرة لو خلص. مفيش شفت معيّن → null.
  const nextShiftInfo = (): { dayLabel: string; dateLabel: string; start: number; end: number } | null => {
    if (myBreakShift === 'none') return null
    const start = myBreakShift === 'shift1' ? myBreakHours.shift1Start : myBreakHours.shift2Start
    const end = myBreakShift === 'shift1' ? myBreakHours.shift1End : myBreakHours.shift2End
    const now = new Date(nowTick)
    const startToday = new Date(now)
    startToday.setHours(start, 0, 0, 0)
    const isToday = startToday.getTime() > nowTick
    const date = new Date(startToday)
    if (!isToday) date.setDate(date.getDate() + 1)
    return { dayLabel: isToday ? 'اليوم' : 'غداً', dateLabel: arDateLabel(date.getTime()), start, end }
  }
  // (v91) شاشة خارج الشفت (رسم 10) بتستبدل الخريطة والأوردرات لما
  // المندوب يبقى برّه شفته ومفيش معاه شغل نشط — لو معاه أوردر أو
  // مشوار لازم الخريطة والملاحة يفضلوا قدامه.
  const offShiftView = isCourier && !myShiftActiveNow && !myCurrentRide && !myActiveRestaurantOrder
  // (v91) شاشة البريك (رسم 9) بتستبدل الخريطة والأوردرات لما المندوب
  // يبقى في بريك — البريك أصلاً مبيتاخدش ومعاه أوردر نشط.
  const breakView = isDriverOnBreak(state.driver) && !myActiveRestaurantOrder && !myCurrentRide
  // الهيدر الكحلي الموحد لشاشات المندوب (رسم جيمناي): العنوان +
  // الدرع الدهبي + اسم الكابتن وصورته + حبتا الحالة (الشفت والحالة).
  const driverHeader = (subtitle: string) => {
    const inBreak = isDriverOnBreak(state.driver)
    const statusPill = inBreak
      ? <span className="v91-pill orange">☕ في بريك - متوقف مؤقتاً</span>
      : state.driver.online
        ? <span className="v91-pill green">متصل - يعمل حالياً</span>
        : <span className="v91-pill grey">غير متصل • خارج الشفت</span>
    const shiftPill = myShiftRemainingMin != null && myShiftActiveNow
      ? <span className="v91-pill gold">الشفت: متبقي {myShiftRemainingMin >= 60 ? `${Math.floor(myShiftRemainingMin / 60)}:${String(myShiftRemainingMin % 60).padStart(2, '0')} س` : `${myShiftRemainingMin} د`}</span>
      : myForceOpenHolds
        ? <span className="v91-pill gold">👑 الشفت مفتوح من الأدمن</span>
        : <span className="v91-pill grey">لا يوجد شفت نشط</span>
    return (
      <header className="v91-head">
        <div className="v91-head-top">
          <div>
            <div className="v91-head-title"><ShieldCheck size={18} className="v91-shield" /> اطلبنا • {isCourier ? 'المندوب' : 'الكابتن'}</div>
            <div className="v91-head-sub">{subtitle}</div>
          </div>
          <div className="v91-head-user">
            <div className="v91-head-name">{effectiveDriver.name || 'الكابتن'}</div>
            {effectiveDriver.photoUrl ? (
              <img className="v91-head-photo" src={effectiveDriver.photoUrl} alt="" />
            ) : (
              <span className="v91-head-photo placeholder">👤</span>
            )}
          </div>
        </div>
        <div className="v91-pills">{shiftPill}{statusPill}</div>
      </header>
    )
  }

  const driverView = (
    <div className="card v91-page">
      {/* (v91) لوحة عمل المندوب حسب رسم جيمناي (شاشة 1): هيدر كحلي +
          حبتا الحالة + زرار تبديل الحالة الدهبي + كارت الخريطة +
          شريط البريك + قسم «الأوردر المسند إليك». */}
      {driverHeader(offShiftView ? 'خارج وقت الشفت' : breakView ? 'حالة الاستراحة والبريك' : 'لوحة العمل (الرئيسية)')}
      {!offShiftView && !breakView && (
        <button type="button" className="v91-gold-btn" onClick={() => { if (driverProfileLoaded) void goOnlineToggle() }}>
          تبديل الحالة: {state.driver.online ? 'يعمل (متصل)' : 'متوقف (غير متصل)'}
        </button>
      )}
      {breakView ? (
        (() => {
          const remainingSec = myBreakShift === 'none' ? 0 : Math.max(0, Math.floor(breakRemainingForShift(state.driver, myBreakShift, myBreakHours, nowTick) * 60))
          const countdown = `${String(Math.floor(remainingSec / 60)).padStart(2, '0')}:${String(remainingSec % 60).padStart(2, '0')}`
          const shiftKey = myBreakShift === 'none' ? '' : breakShiftKeyFor(state.driver.code, myBreakShift, shiftStartDate(myBreakShift, myBreakHours, new Date(nowTick)).getTime())
          const usedMin = breakUsedInShift(state.driver, shiftKey) + Math.floor(myBreakElapsedSec / 60)
          return (
            <div className="v91-off">
              <div className="v91-off-card">
                <div className="v91-off-icon"><Coffee size={44} /></div>
                <div className="v91-off-title">أنت في فترة استراحة حالياً</div>
                <div className="v91-off-sub">المتبقي من البريك: <b style={{ color: '#D97706' }}>{countdown}</b> دقيقة</div>
                <div className="v91-off-sub">الوقت الإجمالي المتاح: {BREAK_BUDGET_MINUTES} دقيقة يومياً • مستهلك: {usedMin} دقيقة</div>
              </div>
              <div className="v91-force-card">
                <b>☕ في بريك: استقبال الطلبات متوقف مؤقتاً</b>
                <p>أثناء الاستراحة. يمكنك العودة وتلقي الأوردرات فوراً بالضغط على زر إنهاء البريك.</p>
              </div>
              <button type="button" className="v91-gold-btn" onClick={() => void endBreak('manual')}><Coffee size={18} /> إنهاء البريك</button>
              <button type="button" className="v91-outline-btn" onClick={() => setRole('support')}><Phone size={16} /> تواصل مع الدعم الفني والمتابعة</button>
            </div>
          )
        })()
      ) : offShiftView ? (
        (() => {
          const ns = nextShiftInfo()
          const nsDur = ns ? ((ns.end - ns.start + 24) % 24 || 24) : 0
          return (
            <div className="v91-off">
              <div className="v91-off-card">
                <div className="v91-off-icon"><Clock size={44} /></div>
                <div className="v91-off-title">الشفت مش شغال دلوقتي</div>
                <div className="v91-off-sub">أنت خارج أوقات العمل الرسمية المقررة لك حالياً.</div>
              </div>
              {ns ? (
                <div className="v91-next-shift">
                  <div className="lbl">موعد الشفت القادم الخاص بك:</div>
                  <div className="date">{ns.dayLabel}، {ns.dateLabel}</div>
                  <div className="time">من {fmtShiftHour(ns.start)} حتى {fmtShiftHour(ns.end)} ({nsDur} ساعة)</div>
                  <div className="note">سيتم فتح استقبال الطلبات تلقائياً مع بداية الشفت.</div>
                </div>
              ) : (
                <div className="v91-next-shift">
                  <div className="lbl">من غير شفت — الأدمن لسه محددش شفتك</div>
                  <div className="note">كلم الأدمن أو المتابعة عشان يحددوا شفتك.</div>
                </div>
              )}
              {myForceOpenHolds && (
                <div className="v91-force-card">
                  <b>ℹ️ الشفت مفتوح من الأدمن:</b>
                  <p>تم فتح الشفت استثنائياً من قبل المشرف/الأدمن. يمكنك البدء في العمل وتلقي الأوردرات الآن فوراً.</p>
                </div>
              )}
              {myForceOpenHolds && (
                <button type="button" className="v91-gold-btn" onClick={() => { if (driverProfileLoaded) void goOnlineToggle() }}>⚡ بدء العمل الآن (الشفت مفتوح)</button>
              )}
              <button type="button" className="v91-outline-btn" onClick={() => showNotice(`جدول شفتاتك الأسبوعية:\n• الشفت 1: من ${fmtShiftHour(state.admin.shift1Start ?? 12)} حتى ${fmtShiftHour(state.admin.shift1End ?? 24)}\n• الشفت 2: من ${fmtShiftHour(state.admin.shift2Start ?? 15)} حتى ${fmtShiftHour(state.admin.shift2End ?? 3)}\n• شفتك الحالي: ${SHIFT_LABELS[myBreakShift]}`)}>عرض جدول الشفتات الأسبوعية</button>
            </div>
          )
        })()
      ) : (
        <>
      {(() => {
        const active = myActiveRestaurantOrder ?? null
        const rest = active ? restaurantForOrder(active) : null
        // (v68) استلام من عطلان — الدبوس للعطلان مش للمطعم، ودبوس العميل
        // مخفي لحد ما التاني يستلم الأكل من العطلان.
        const handover = isHandoverPending(active)
        const pickup = handover && active?.breakdown?.lat != null && active?.breakdown?.lng != null
          ? { lat: active.breakdown.lat, lng: active.breakdown.lng, label: `المندوب ${active.breakdown.name}` }
          : active && rest && rest.lat != null && rest.lng != null
            ? { lat: rest.lat, lng: rest.lng, label: rest.name }
            : null
        const destination = handover ? null : active && active.addressLat != null && active.addressLng != null
          ? { lat: active.addressLat, lng: active.addressLng, label: active.address }
          : null
        return (
          <div className={fullMapMode ? 'map-hero-full full-map' : 'map-hero-full'}>
            <MapView
              height={fullMapMode ? '100dvh' : '36vh'}
              pickup={pickup}
              pickupKind={handover ? 'customer' : 'restaurant'}
              destination={destination}
              destinationKind="customer"
              driver={driverPos ? { ...driverPos, label: 'أنت', vehicleType: effectiveDriver.vehicleType || 'tuk-tuk' } : null}
              pickMode="view"
              onPick={() => {}}
              route={navRoute ? navRoute.points : null}
              followDriver={mapFollow}
              followKey={mapFollowKey}
              onUserPan={() => setMapFollow(false)}
              onMapReady={(m) => { captainMapRef.current = m }}
              driverHeading={navHeading}
              driverAsArrow={navActive}
              driverAsDot={!navActive}
              hotZones={captainHotZones}
            />
            {/* (v53) في وضع الخريطة الكاملة شارة الحالة بس هي اللي بتختفي —
                أزرار الخريطة (الدعم والتحديث وإعادة التمركز والبوصلة)
                بتفضل ظاهرة زي ما هي (مواضعها في الوضع الكامل في CSS). */}
            {!fullMapMode && (
            <div className="v79-map-top">
              <button type="button" className="v79-passenger-switch" onClick={() => switchRoleDirect('passenger')} aria-label="تبديل — أنا راكب">
                <ArrowLeftRight size={14} />
                <span>تبديل — أنا راكب</span>
              </button>
            </div>
            )}
            {/* (v22) زرار سماعة الدعم + زرار تحديث الموقع فوق الخريطة */}
            <button type="button" className="kh-map-fab left" onClick={() => setRole('support')} aria-label="الدعم"><Headset size={20} /></button>
            {/* (v79 wave 2) عمود تحكم جانبي: زوم +/− وموقعي — مربوطين بمقبض
                الخريطة نفسه (captainMapRef / إعادة التمركز). زرار القمر
                الصناعي متعمد مش موجود: MapView مفيهوش prop لتبديل الطبقة
                من برّه، وزراره المدمج (🛰️ قمر صناعي) شغال زي ما هو. */}
            <div className="v79-map-col">
              <div className="v79-zoom-group">
                <button type="button" onClick={() => v79MapZoom(1)} aria-label="تكبير"><Plus size={17} /></button>
                <button type="button" onClick={() => v79MapZoom(-1)} aria-label="تصغير"><Minus size={17} /></button>
              </div>
              <button type="button" className="v79-map-btn" onClick={() => handleRecenterClick()} aria-label="موقعي"><Crosshair size={17} /></button>
            </div>
            {/* (v79 wave 2) زرار الإدارة العائم — نفس دخول قايمة الكابتن
                (للأدمن بس): setRole('admin'). */}
            {isAdmin && !fullMapMode && (
              <button type="button" className="v79-admin-fab" onClick={() => setRole('admin')} aria-label="الإدارة"><ShieldCheck size={19} /></button>
            )}
            {/* (v59) في وضع الخريطة الكاملة الزرارين بينزلوا تحت اللافتة
                على طول حسب ارتفاعها الحي (navBannerH) — من غير لافتة
                بتفضل قيم CSS الثابتة. */}
            <button type="button" className="kh-map-fab right" onClick={() => void refreshDriverLocation()} aria-label="حدّث موقعي على الخريطة" style={fullMapMode && navBannerH > 0 ? { top: navBannerH + 84 } : undefined}>↻</button>
            {/* (v55) زرار القايمة ☰ فوق على اليمين زي طلبات — بيفتح شيت فيه
                الوجهات الموجودة أصلاً (ملف/محفظة/دعم/وضع عمل/إدارة). */}
            <button type="button" className="kh-map-fab menu" onClick={() => setCaptainMenuOpen(true)} aria-label="القايمة" style={fullMapMode && navBannerH > 0 ? { top: navBannerH + 24 } : undefined}>☰</button>
            {/* (v46) إعادة تمركز + بوصلة — تحت على اليمين (بعيد عن اللافتة
                فوق، وعن الزوم شمال، وعن سماعة الدعم تحت شمال، وعن سطر
                الحقوق تحت يمين). البوصلة إبرتها بتدور مع اتجاه سيره،
                والدوسة على أي واحد فيهم بتركّز الخريطة على موقعه وتستأنف المتابعة. */}
            <button type="button" className="kh-map-fab recenter" onClick={() => handleRecenterClick()} aria-label="إعادة تمركز الخريطة على موقعي">🎯</button>
            <button type="button" className="kh-map-fab compass" onClick={() => void recenterMap()} aria-label="البوصلة — دوس لإعادة التمركز على موقعك">
              <span className="kh-compass-needle" style={{ transform: `rotate(${navHeading ?? 0}deg)` }} aria-hidden>
                <svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 2 L19 20 L12 16 L5 20 Z" fill="#0f172a" /></svg>
              </span>
            </button>
            {/* (v91) زرار «مركز الخريطة» من رسم جيمناي — إعادة تمركز
                الخريطة على موقع الكابتن. */}
            {!fullMapMode && (
              <button type="button" className="v91-recenter-pill" onClick={() => handleRecenterClick()}><Crosshair size={15} /> مركز الخريطة</button>
            )}
            {/* (v32) لافتة الملاحة السوداء — المناورة الجاية + المسافة
                لحدها + المتبقي للهدف + زرار «مغادرة». بتظهر بس لما
                يكون فيه طريق مرسوم وموقع حي.
                (v46) المسافات من navShown المُلسّاء مش من navNext الخام —
                عشان الأرقام متتنططش مع كل اهتزازة GPS. */}
            {navTarget && navRoute && navNext && (
              <div className="kh-nav-banner" dir="rtl" ref={navBannerRef}>
                <span className="kh-nav-arrow" aria-hidden>{navNext.arrow}</span>
                <div className="kh-nav-text">
                  <b>{navNext.text}</b>
                  <span>إلى {navTarget.label} • باقي {formatNavDistance(navShown?.remainingM ?? navNext.remainingM)}</span>
                </div>
                <span className="kh-nav-dist">{(navShown?.distM ?? navNext.distM) < 15 ? 'الآن' : `بعد ${formatNavDistance(navShown?.distM ?? navNext.distM)}`}</span>
                <button
                  type="button"
                  className="kh-nav-exit"
                  onClick={() => {
                    // (v47) في وضع الخريطة الكاملة «مغادرة» بتخرج من الوضع
                    // ده بس وبترجّع الشاشة الرئيسية زي ما هي — الملاحة
                    // نفسها بتفضل شغالة. برّه الوضع بتطفي الملاحة للهدف
                    // ده زي ما كانت.
                    if (fullMapMode) { setFullMapMode(false); return }
                    setNavOffFor(navTarget.key)
                    setNavRoute(null)
                  }}
                  aria-label="مغادرة الملاحة"
                >
                  مغادرة ✕
                </button>
              </div>
            )}
            {/* (v47) كارت العنوان المدمج في وضع الخريطة الكاملة — سطرين
                بس تحت، زي طلبات، من غير ما يغطي الطريق. */}
            {fullMapMode && fullMapTargetCard && (
              <div className="kh-fullmap-card" dir="rtl">
                <b>{fullMapTargetCard.title}</b>
                {fullMapTargetCard.sub && <span>{fullMapTargetCard.sub}</span>}
              </div>
            )}
            {/* (v47) مخرج احتياطي — لو اللافتة اختفت لأي سبب والكابتن لسه
                في وضع الخريطة الكاملة (مناورة مش محسوبة مثلاً)، الزرار
                ده بيظهر عشان ميفضلش محبوس من غير مخرج. */}
            {fullMapMode && !(navTarget && navRoute && navNext) && (
              <button type="button" className="kh-fullmap-exit" onClick={() => setFullMapMode(false)} aria-label="مغادرة وضع الخريطة الكاملة">
                مغادرة ✕
              </button>
            )}
            {/* (v32) تشغيل الملاحة يدوياً — بيظهر لما يكون فيه طريق مرسوم (مطفي من «مغادرة» أو فشل الجلب).
                ولو الجلب شغال بيظهر «جارٍ تحميل الطريق…» بدل الزرار.
                (v33) الزرار بقى ظاهر دايماً لما يكون فيه طلب مطعم ظاهر للكابتن
                (مسند/مستلم ليّا بس — v90) — والدوسة عليه بتمشّي خطوة
                بخطوة (handleNavStartClick): متاح؟ نشط؟ */}
            {hasVisibleRestaurantOrder && !navRoute && !navLoading && !navRouteFailed && (
              <button type="button" className="kh-nav-start" onClick={handleNavStartClick}>🧭 شغّل الملاحة</button>
            )}
            {/* (v33-د) إعادة توجيه جارية — مكان اللافتة لحد ما الطريق الجديد ييجي. */}
            {navTarget && navRerouting && !navRoute && (
              <div className="kh-nav-start" aria-live="polite">جارٍ إعادة توجيه الطريق… 🧭</div>
            )}
            {navTarget && !navRoute && navLoading && !navRerouting && (
              <div className="kh-nav-start" aria-live="polite">جارٍ تحميل الطريق…</div>
            )}
            {/* (v89) فشل جلب خط السير من غير طريق قديم معروض — رسالة
                واضحة ومستمرة (مش تنبيه عابر) في مكان الملاحة: زرار
                «حاول تاني» بيجلب فوراً من غير ما يستنى مهلة الـ 60
                ثانية، وزرار «خريطة خارجية» بيفتح اتجاهات جوجل.
                الرسالة بتختفي لوحدها أول ما طريق حقيقي ييجي. */}
            {navTarget && !navRoute && !navLoading && navRouteFailed && (
              <div className="kh-nav-fail" dir="rtl" aria-live="polite">
                <div className="kh-nav-fail-msg">⚠️ الشبكة ضعيفة — خط السير مجاش</div>
                <div className="kh-nav-fail-actions">
                  <button type="button" className="kh-nav-fail-btn" onClick={retryNavFetch}>🔄 حاول تاني</button>
                  <button type="button" className="kh-nav-fail-btn" onClick={() => void openExternalMaps({ lat: navTarget.to.lat, lng: navTarget.to.lng })}>🌍 خريطة خارجية</button>
                </div>
              </div>
            )}
          </div>
        )
      })()}
      {/* (v91) شريط البريك المضغوط (رسم 1) — مندوب مطاعم أونلاين في
          شفته بس، مش في بريك. البريك نفسه مبيتاخدش ومعاه أوردر نشط
          (startBreak بيرفض وبيطلع تنبيه). */}
      {isCourier && state.driver.online && myShiftActiveNow && !fullMapMode && (
        <div className="v91-break-bar">
          <span className="v91-break-ic"><Coffee size={20} /></span>
          <span className="v91-break-txt">استراحة (بريك): متاح أخذ بريك ({myBreakRemaining ?? BREAK_BUDGET_MINUTES} دقيقة متبقية)</span>
          <button type="button" className="v91-outline-btn" disabled={(myBreakRemaining ?? 0) <= 0} onClick={() => void startBreak()}>طلب بريك</button>
        </div>
      )}
      {/* (v91) قسم «الأوردر المسند إليك» (رسم 1): كارت ملخص واحد +
          زرار «عرض تفاصيل الأوردر والملاحة» بيفتح الشيت الكامل
          (شاشة 2/3). بطاقة الإرجاع المعلّق بتفضل أولاً ومتثبّتة. */}
      {!fullMapMode && (
        <section className="v91-assigned">
          <div className="v91-sec-head">الأوردر المسند إليك</div>
          {state.restaurantOrders.filter((o) => o.driverCode === myDriverCode && o.returnRequired === true && !o.returnedAt).map((o) => returnOrderCard(o))}
          {myActiveRestaurantOrder ? (
            orderDetailOpen ? (
              restaurantOrderSheet(myActiveRestaurantOrder, myActiveRestaurantOrder.status === 'picked_up' ? 'pickedUp' : 'assigned')
            ) : (
              (() => {
                const o = myActiveRestaurantOrder
                const rest = restaurantForOrder(o)
                const picked = o.status === 'picked_up'
                return (
                  <div className="v91-order-card">
                    <div className="v91-order-card-top">
                      <span className="v91-chip gold">شباك {orderPickupCode(o)} • كفر حكيم</span>
                      <span className="v91-chip grey"><Clock size={12} /> منذ {fmtElapsed(nowTick - (o.claimedAt ?? o.createdAt))}</span>
                    </div>
                    <div className="v91-order-title">{picked ? 'أوردر مستلم' : 'أوردر مسند'} #{orderDisplayNo(o)}</div>
                    <div className="v91-order-rest">{o.restaurantName}</div>
                    {rest && rest.address ? <div className="v91-order-addr">{rest.address}</div> : null}
                    <div className="v91-order-status">{picked ? 'تم الاستلام من المطعم ✓ — في الطريق للعميل' : 'تم التكليف بالطلب ← جاري التوجه للمطعم للاستلام'}</div>
                    <div className="v91-order-money">المطلوب تحصيله: <b>{money(orderCustomerTotal(o))}</b> (كاش) • خدمة التوصيل: <b>{money(o.deliveryFee ?? 0)}</b></div>
                    <button type="button" className="v91-gold-btn" onClick={() => setOrderDetailOpen(true)}>عرض تفاصيل الأوردر والملاحة ←</button>
                  </div>
                )
              })()
            )
          ) : (
            isCourier && state.driver.online && myShiftActiveNow ? (
              <div className="v91-empty">🍽️ مفيش أوردر معاك دلوقتي — الأوردرات بتتسند لك أوتوماتيك.</div>
            ) : null
          )}
        </section>
      )}
      {/* (v47) بطاقة الوصول الجديدة بتتكتم في وضع الخريطة الكاملة —
          بتظهر بعد الخروج، وهي أصلاً بتفضل لحد ما يتصرّف فيها. */}
      {!fullMapMode && newArrivalCard}
      {/* (v21) مؤشر البحث — كابتن المشاوير بس؛ المندوب عنده حالة
          «مفيش أوردر معاك دلوقتي» في القسم اللي فوق. */}
      {!isCourier && state.driver.online && !myCurrentRide && !myActiveRestaurantOrder && !myPendingReturnOrder && (
        <div className="kh-searching">🔍 جاري البحث عن طلبات…</div>
      )}
      {/* (v59) تلميح المناطق الحمراء — برّه شرط الإتاحة: الكابتن المتوقف
          شايف السداسيات على الخريطة (الضغط الحي مش مرتبط بحالته هو)،
          فالشرح لازم يظهر له زي المتاح بالظبط — كل ما فيه مناطق على
          الخريطة. قبل كده كان جوّه بلوك `state.driver.online` فالمتوقف
          كان بيشوف الأحمر من غير أي تفسير (ملحوظة تدقيق v58). */}
      {captainHotZones.length > 0 && (
        <div className="kh-hotzone-tip">
          يمكنك الحصول على الطلبات بشكل أسرع في المناطق الحمراء
          <button type="button" className="kh-hotzone-info" onClick={() => setHotZoneInfoOpen(true)} aria-label="يعني إيه المناطق الحمراء؟">ⓘ</button>
        </div>
      )}
        </>
      )}
      {/* (v21) نافذة الإسناد التلقائي — 3 ثواني وتختفي لوحدها، والضغطة
          عليها بتقفلها بدري. بتظهر بس على الإسناد التلقائي مش اليدوي. */}
      {assignedPopup && (
        <div className="notice-overlay" onClick={() => setAssignedPopup(null)}>
          <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
            <p>🍽️ طلب جديد!<br />{assignedPopup.restaurantName}<br />خدمة التوصيل: <b>{money(assignedPopup.fee)}</b></p>
            <button className="btn" onClick={() => setAssignedPopup(null)}>تمام</button>
          </div>
        </div>
      )}
    </div>
  )

  // (v91) إحصاءات «رحلاتي» لليوم — مشاوير مكتملة + توصيلات مطاعم
  // مُسلَّمة النهارده، بتوقيت القاهرة.
  const todayRides = myPastRides.filter((r) => r.status === 'completed' && cairoDateStr(r.completedAt ?? r.createdAt) === cairoDateStr(nowTick))
  const todayDeliveries = myDeliveredRestaurantOrders.filter((o) => cairoDateStr(walletDeliveryTime(o)) === cairoDateStr(nowTick))
  const todayTripsCount = todayRides.length + todayDeliveries.length
  const todayTripsTotal = todayRides.reduce((s, r) => s + (r.fare ?? 0), 0) + todayDeliveries.reduce((s, o) => s + (o.deliveryFee ?? 0), 0)

  // رحلات الكابتن: الحالية + السابقة (مكتملة أو ملغاة) (v10: شريط كحلي + كروت طلبات موحّدة)
  const driverTripsView = (
    <div className="card v91-page">
      {driverHeader('رحلاتي')}
      {/* (v94) عنوان سجل اليوم + شريحة التاريخ والعدد من رسم جيمناي
          المفصل (شاشة 6) — من غير فلتر؛ الحالات باينة بشاراتها. */}
      <div className="v91-page-title">سجل الرحلات والمشاوير اليوم</div>
      <span className="v91-date-chip">اليوم، {arDateLabel(nowTick)} • {todayTripsCount} رحلات</span>
      {myCurrentRide ? <div className="kh-sec-head"><h3>رحلتي الحالية</h3></div> : null}
      <div className="v79-trip-current">
      {myCurrentRide ? (
        <div className="request-card">
          <div className="map-hero-card">
            <MapView
              height={340}
              pickup={myCurrentRide.pickup}
              pickupKind="customer"
              destination={driverArrived ? myCurrentRide.destination : null}
              driver={state.driver.currentLat && state.driver.currentLng ? { lat: state.driver.currentLat, lng: state.driver.currentLng, label: 'أنت', vehicleType: effectiveDriver.vehicleType || 'tuk-tuk' } : null}
              pickMode="view"
              onPick={() => {}}
              driverHeading={navHeading}
              driverAsArrow={navActive}
              driverAsDot={!navActive}
            />
          </div>
          <div className="request-sheet">
            <div className="request-head">
              {avatar(myCurrentRide.passengerPhotoUrl, myCurrentRide.passengerName)}
              <div className="who">
                <b>{myCurrentRide.passengerName}</b>
                <div className="stars-line">{rideStatusLabel(myCurrentRide.status)}</div>
              </div>
              <span className="order-badge">{myCurrentRide.orderNo}</span>
            </div>
            <div className="request-route">
              <div className="route-row">
                <span className="route-ic green"><IconPin /></span>
                <div>
                  <div className="route-label">نقطة الركوب</div>
                  <div className="route-value">{myCurrentRide.pickup.label}</div>
                </div>
              </div>
              <div className="route-row">
                <span className="route-ic orange"><IconPin /></span>
                <div>
                  <div className="route-label">الوجهة</div>
                  <div className="route-value">{myCurrentRide.destination.label}</div>
                  {/* (v26) تفاصيل عنوان الوجهة */}
                  {rideDestLine(myCurrentRide) ? <div className="muted">{rideDestLine(myCurrentRide)}</div> : null}
                </div>
              </div>
            </div>
          <div className="request-actions">
            {/* (v73) «اتجه» بيفتح نافذة اختيار الملاحة (خريطة التطبيق أو
                خريطة خارجية) بدل اتجاهات جوجل المباشرة. */}
            <button type="button" className="btn small" onClick={() => openRideNavChooser(myCurrentRide, false)}><IconNav /> 🧭 اتجه لنقطة الركوب</button>
            {driverArrived && (
              <>
                <br />
                <button type="button" className="btn small" onClick={() => openRideNavChooser(myCurrentRide, true)}><IconNav /> 🧭 اتجه للوجهة</button>
                <p className="notice">وصلت للعميل — لوكيشن الوجهة ظهر دلوقتي على الخريطة.</p>
              </>
            )}
            {myCurrentRide.driverLat && myCurrentRide.driverLng && (
              <p className="muted">العميل على بعد {distanceKm({ lat: myCurrentRide.driverLat, lng: myCurrentRide.driverLng }, myCurrentRide.pickup)} كم منك</p>
            )}
            <a className="btn" href={`tel:${myCurrentRide.passengerPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> اتصل بالعميل — {myCurrentRide.passengerPhone}</a>
            {/* (v28) شات الطلب مع العميل — جنب زرار الاتصال، بشارة حمرا للرسايل الجديدة */}
            <button className="btn" style={{ position: 'relative' }} onClick={() => openOrderChatForRide(myCurrentRide)}>💬 كلم العميل{orderChatBadge(orderChatThreadId('ride', myCurrentRide.orderNo), 'driver')}</button>
            {callUi?.rideId === myCurrentRide.orderNo ? (
              <button className="btn active" disabled><IconPhone /> المكالمة شغالة…</button>
            ) : (
              <button className="btn" onClick={() => void startVoiceCall(myCurrentRide, 'driver')}><IconPhone /> مكالمة صوتية</button>
            )}
            {rideTimes(myCurrentRide)}
          </div>
          <div className="row">
            {myCurrentRide.status === 'matched' && <button className="btn" onClick={() => setRideStatus(myCurrentRide.orderNo, 'driver_arrived')}>وصلت للعميل</button>}
            {myCurrentRide.status === 'driver_arrived' && <button className="btn" onClick={() => setRideStatus(myCurrentRide.orderNo, 'on_trip')}>ابدأ الرحلة</button>}
            {myCurrentRide.status === 'on_trip' && <button className="btn" onClick={() => setRideStatus(myCurrentRide.orderNo, 'completed')}>وصلنا — إنهاء الرحلة</button>}
            <button className="btn danger" onClick={() => setCancelTarget(myCurrentRide.orderNo)}>إلغاء الرحلة</button>
          </div>
          {/* (v28) العميل مش بيرد وأنا في الطريق ليه — بلاغ للدعم مربوط بالرحلة، مرة واحدة بس */}
          {myCurrentRide.status === 'on_trip' && (
            <button type="button" className="btn soft" style={{ width: '100%', marginTop: 10 }} onClick={() => void reportCustomerUnreachable({ kind: 'ride', orderId: myCurrentRide.orderNo, orderNo: myCurrentRide.orderNo })}>📵 العميل مش بيرد</button>
          )}
          {cancelTarget === myCurrentRide.orderNo && (
            <div className="box">
              <h3>سبب الإلغاء</h3>
              {CANCEL_REASONS.map((reason) => (
                <label key={reason} className="row">
                  <input type="radio" name="cancel-reason" checked={cancelReason === reason} onChange={() => setCancelReason(reason)} /> {reason}
                </label>
              ))}
              {cancelReason === 'سبب آخر…' && (
                <input placeholder="اكتب السبب" value={cancelReasonOther} onChange={(e) => setCancelReasonOther(e.target.value)} />
              )}
              <div className="row">
                <button className="btn danger" disabled={!cancelReason || (cancelReason === 'سبب آخر…' && !cancelReasonOther.trim())} onClick={() => cancelRide(myCurrentRide.orderNo, cancelReason === 'سبب آخر…' ? cancelReasonOther.trim() : cancelReason, 'driver')}>تأكيد الإلغاء</button>
                <button className="btn small soft" onClick={() => { setCancelTarget(null); setCancelReason(''); setCancelReasonOther('') }}><IconBack /> رجوع</button>
              </div>
            </div>
          )}
          </div>
        </div>
      ) : null}
      </div>
      {/* (v94) سجل اليوم الموحّد حسب رسم جيمناي المفصل (شاشة 6):
          مشاوير + توصيل مطاعم في قايمة واحدة، الأحدث أولاً، بنفس
          كارت الرسم: «رحلة #…» + شارة الحالة + الوقت، سطرا الاستلام
          والتوصيل، وزرار التفاصيل والأجرة في سطر واحد. */}
      {(() => {
        type TripLogEntry = { kind: 'ride'; time: number; ride: Ride } | { kind: 'delivery'; time: number; order: RestaurantOrder }
        const entries: TripLogEntry[] = [
          ...myPastRides.map((r): TripLogEntry => ({ kind: 'ride', time: r.completedAt ?? r.createdAt, ride: r })),
          ...myDeliveredRestaurantOrders.map((o): TripLogEntry => ({ kind: 'delivery', time: walletDeliveryTime(o), order: o })),
        ].sort((a, b) => b.time - a.time)
        if (entries.length === 0) {
          return <div className="v79-timeline-empty">لسه مفيش رحلات مكتملة أو ملغاة.</div>
        }
        return (
          <div>
            {entries.map((e) => {
              if (e.kind === 'ride') {
                const r = e.ride
                const open = tripDetailId === r.orderNo
                return (
                  <div key={r.orderNo} className="v91-trip-card">
                    <div className="v91-trip-top">
                      <div className="v91-trip-title">رحلة #{r.orderNo} {rideIconFor(r)}</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                        {r.status === 'completed' ? <span className="v91-chip green">✓ وصل للعميل</span> : <span className="v91-chip red">ملغاة</span>}
                        <span className="v91-trip-time">{fmtTime(r.completedAt ?? r.createdAt)}</span>
                      </div>
                    </div>
                    <div className="v91-trip-lines">
                      <span className="v91-trip-line"><MapPin size={14} /> الاستلام: {r.pickup.label}</span>
                      <span className="v91-trip-line"><Flag size={14} /> التوصيل: {r.destination.label}</span>
                      {rideDestLine(r) ? <span className="v91-trip-line muted">{rideDestLine(r)}</span> : null}
                    </div>
                    <div className="v91-trip-foot">
                      <button type="button" className="v91-trip-detail" onClick={() => setTripDetailId(open ? null : r.orderNo)}>تفاصيل المشوار {open ? '⌃' : '←'}</button>
                      <div className="v91-trip-fare">الأجرة: {money(r.fare)}</div>
                    </div>
                    {open && (
                      <div className="v91-trip-detail-box">
                        {rideTimes(r)}
                        {r.status === 'cancelled' && r.cancelReason && <p>سبب الإلغاء: {r.cancelReason}</p>}
                        {r.status === 'completed' && r.driverRatingForPassenger === null && (
                          <div>
                            <p>قيّم العميل بعد الرحلة:</p>
                            {stars(ratePassenger, (n) => { setRatePassenger(n); submitRating(r.orderNo, 'driver', n) })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              }
              const o = e.order
              const open = tripDetailId === o.id
              const rest = restaurantForOrder(o)
              return (
                <div key={o.id} className="v91-trip-card">
                  <div className="v91-trip-top">
                    <div className="v91-trip-title">رحلة #{orderDisplayNo(o)}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                      <span className="v91-chip green">✓ تم التوصيل</span>
                      <span className="v91-trip-time">{fmtTime(walletDeliveryTime(o))}</span>
                    </div>
                  </div>
                  <div className="v91-trip-lines">
                    <span className="v91-trip-line"><MapPin size={14} /> الاستلام: {o.restaurantName}{rest?.address ? ` — ${rest.address}` : ''}</span>
                    <span className="v91-trip-line"><Flag size={14} /> التوصيل: {cleanAddressLabel(o.address)}</span>
                  </div>
                  <div className="v91-trip-foot">
                    <button type="button" className="v91-trip-detail" onClick={() => setTripDetailId(open ? null : o.id)}>تفاصيل المشوار {open ? '⌃' : '←'}</button>
                    <div className="v91-trip-fare">خدمة التوصيل: {money(o.deliveryFee)}</div>
                  </div>
                  {open && (
                    <div className="v91-trip-detail-box">
                      خدمة التوصيل: {money(o.deliveryFee)} — من غير عمولة<br />
                      {fmtDate(walletDeliveryTime(o))} {fmtTime(walletDeliveryTime(o))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )
      })()}
      <div className="v91-summary-bar">إجمالي مشاوير اليوم: {todayTripsCount} رحلات • {money(todayTripsTotal)}</div>
    </div>
  )

  /** (v72) شاشة اختيار المركبة عند التسجيل — بتحجب كل حاجة لحد ما
   *  السواق الجديد يختار مركبته صراحةً (مفيش اختيار افتراضي).
   *  التسجيل الذاتي = كابتن مشاوير بس (الدور ثابت)؛ مندوب المطاعم
   *  بيتعيّن من الإدارة — مش من التسجيل. */
  /** (v83) طلب تسجيل الكابتن نفسه — المعلق بيحكم شاشة الانتظار،
   *  والمرفوض بيحكم شاشة الرفض؛ والمتوافق عليه أو وجود ملف سواق
   *  بيخلي الكابتن يشتغل عادي من غير أي شاشة تسجيل. (أرقام الإدارة
   *  والمتابعة والدعم مستثناة — لو رقم أدمن قدّم طلب، شاشة الانتظار
   *  كانت هتحجبه عن لوحة الإدارة اللي هيوافق منها على طلبه أصلاً.) */
  const myPendingCaptainApp = appRole === 'driver' && myCaptainApplication?.status === 'pending' && !hasDriverDoc && !isAdmin && !isMonitor && !isSupport ? myCaptainApplication : null
  const myRejectedCaptainApp = appRole === 'driver' && myCaptainApplication?.status === 'rejected' && !hasDriverDoc && !isAdmin && !isMonitor && !isSupport ? myCaptainApplication : null

  // (v83) اختيار المركبة عند التسجيل — حسب تصميم جيمناي (الصورة 1):
  // كارتين أبيضين برسمة التوكتوك والموتوسيكل، وملاحظة ذهبية إن
  // الإدارة بتراجع الطلب قبل استقبال الأوردرات. (كابتن مشاوير —
  // مشاوير ركاب وطلب خاص، عمولة 10%؛ مندوب المطاعم بيتعيّن من
  // الإدارة، مش من التسجيل.)
  const vehiclePickView = vehiclePick ? (
    <div className="v83-page">
      <header className="v83-head">
        <span className="v83-eyebrow">تسجيل كابتن جديد</span>
        <h1>اختار مركبتك</h1>
      </header>
      <div className="v83-veh-list">
        <button type="button" className={`v83-veh-card${vehiclePick.vehicle === 'tuk-tuk' ? ' selected' : ''}`} onClick={() => setVehiclePick({ vehicle: 'tuk-tuk' })}>
          <img className="v83-veh-img" src={captainTuktukImg} alt="توكتوك" />
          <span className="v83-veh-text"><b>توكتوك</b><span>ركاب</span></span>
          <span className="v83-veh-pill">{vehiclePick.vehicle === 'tuk-tuk' ? '✓ ركاب' : 'ركاب'}</span>
        </button>
        <button type="button" className={`v83-veh-card${vehiclePick.vehicle === 'motorcycle' ? ' selected' : ''}`} onClick={() => setVehiclePick({ vehicle: 'motorcycle' })}>
          <img className="v83-veh-img" src={captainMotorcycleImg} alt="موتوسيكل" />
          <span className="v83-veh-text"><b>موتوسيكل</b><span>مشاوير وتوصيل</span></span>
          <span className="v83-veh-pill">{vehiclePick.vehicle === 'motorcycle' ? '✓ مشاوير وتوصيل' : 'مشاوير وتوصيل'}</span>
        </button>
      </div>
      <p className="v83-note">⚠️ بعد ما تبعت بياناتك، الإدارة هتراجع طلبك الأول — ومش هتستقبل طلبات لحد ما يتوافق عليك.</p>
      <button className="v83-btn-gold" disabled={!vehiclePickReady(vehiclePick.vehicle)} onClick={() => confirmVehiclePick()}>تأكيد الاختيار ✓</button>
      {/* (v83-fix) خروج واضح — قبل كده الشاشة دي مكانش فيها أي مخرج،
          فسواق موجود اتحوّل ليها غصب كان بيتحبس فيها. */}
      <button className="v83-btn-ghost" type="button" onClick={() => clearDriverVerification()}>تسجيل الخروج 🚪</button>
    </div>
  ) : null

  // (v83) استمارة تسجيل الكابتن — حسب تصميم جيمناي (الصورة 2):
  // الاسم إلزامي، التليفون معبأ من الرقم الموثق وreadOnly، والصور
  // الخمس إلزامية قبل «تم». (الصور بتترفع من PhotoPicker الموجود
  // وتتضغط وتتخزن Base64 في Firestore — نفس نمط رفع البطاقة.)
  const captainRegFormView = captainRegFormOpen ? (
    <div className="v83-page">
      <header className="v83-head">
        <span className="v83-eyebrow">الخطوة الثانية • تسجيل كابتن {captainRegVehicle === 'motorcycle' ? 'موتوسيكل' : 'توكتوك'}</span>
        <h1>سجّل بياناتك</h1>
      </header>
      {myCaptainApplication?.status === 'rejected' && myCaptainApplication.rejectReason && (
        <div className="v83-reject-banner">
          <b>طلبك اترفض قبل كده:</b> {myCaptainApplication.rejectReason}
          <span>عدّل اللي ناقص وابعت تاني.</span>
        </div>
      )}
      <div className="v83-form-card">
        <label className="v83-field-lbl" htmlFor="v83-reg-name">الاسم الكامل *</label>
        <input id="v83-reg-name" className="v83-field-input" placeholder="اكتب اسمك الكامل" value={captainRegName} onChange={(e) => setCaptainRegName(e.target.value)} />
        <label className="v83-field-lbl" htmlFor="v83-reg-phone">رقم التليفون</label>
        <input id="v83-reg-phone" className="v83-field-input" dir="ltr" value={effectiveDriver.phone || state.driver.phone} readOnly />
        <span className="v83-field-hint">رقمك موثق ✓</span>
        <div className="v83-photo-list">
          {CAPTAIN_PHOTO_KEYS.map((key) => {
            const slot = captainRegPhotos[key]
            const uploaded = Boolean(slot?.file || slot?.url)
            return (
              <div key={key} className={`v83-photo-box${uploaded ? ' uploaded' : ''}`}>
                <PhotoPicker
                  label={captainPhotoLabel(key, captainRegVehicle)}
                  onPick={(file) => pickCaptainRegPhoto(key, file)}
                />
                <span className="v83-photo-info">
                  {key === 'selfie' && 'صورة شخصية واضحة لوجهك'}
                  {key === 'idFront' && 'اضغط لرفع وجه بطاقة الرقم القومي'}
                  {key === 'idBack' && 'اضغط لرفع ظهر بطاقة الرقم القومي'}
                  {key === 'idWithSelfie' && 'صورة سيلفي وأنت تحمل بطاقتك بوضوح'}
                  {key === 'vehicle' && (captainRegVehicle === 'motorcycle' ? 'صورة واضحة للموتوسيكل تظهر حالته ولوحته' : 'صورة واضحة للتوكتوك تظهر حالته ولوحته')}
                </span>
                {uploaded && (
                  <span className="v83-photo-done">
                    {slot?.preview ? <img className="v83-photo-thumb" src={slot.preview} alt={captainPhotoLabel(key, captainRegVehicle)} /> : slot?.url ? <img className="v83-photo-thumb" src={slot.url} alt={captainPhotoLabel(key, captainRegVehicle)} /> : null}
                    تم الرفع ✓
                  </span>
                )}
              </div>
            )
          })}
        </div>
        <button className="v83-btn-gold" disabled={captainRegBusy} onClick={() => void submitCaptainApplication()}>{captainRegBusy ? 'بيتبعت…' : 'تم ✅'}</button>
        <button className="v83-btn-ghost" type="button" disabled={captainRegBusy} onClick={() => { setCaptainRegFormOpen(false); setVehiclePick({ vehicle: null }) }}>رجوع لاختيار المركبة</button>
        {/* (v83-fix) خروج واضح — نفس سبب زرار الخروج في اختيار المركبة. */}
        <button className="v83-btn-ghost" type="button" disabled={captainRegBusy} onClick={() => clearDriverVerification()}>تسجيل الخروج 🚪</button>
      </div>
    </div>
  ) : null

  // (v83) شاشة انتظار المراجعة — حسب تصميم جيمناي (الصورة 3):
  // ساعة رملية، ونص إن الإدارة بتراجع الطلب وهتبعتله، وملخص الطلب.
  const captainPendingView = myPendingCaptainApp ? (
    <div className="v83-page">
      <header className="v83-head">
        <span className="v83-eyebrow">حالة الطلب</span>
        <h1>طلبك قيد المراجعة</h1>
      </header>
      <div className="v83-pending-card">
        <img className="v83-hourglass" src={captainHourglassImg} alt="قيد المراجعة" />
        <h2>⏳ طلبك قيد المراجعة</h2>
        <p>الإدارة بتراجع بياناتك وصورك، وهنبعتلك أول ما يتقرر — متقلقش، طلبك وصل.</p>
        <div className="v83-summary">
          <div className="v83-summary-row"><span>المركبة</span><b>{VEHICLE_LABELS[myPendingCaptainApp.vehicle]}</b></div>
          <div className="v83-summary-row"><span>الصور المرسلة</span><b>تم إرسال 5 صور</b></div>
          <div className="v83-summary-row"><span>رقم الطلب</span><b>#{myPendingCaptainApp.appNo}</b></div>
        </div>
        {/* (v83-fix) كان «العودة للرئيسية ✓» — بس فعلياً هو تسجيل
            خروج كامل لشاشة اختيار الدور، فالاسم الجديد أوضح وبيطابق
            باقي شاشات التسجيل (نفس المعالج، متغيرش). */}
        <button className="v83-btn-gold" onClick={() => clearDriverVerification()}>تسجيل الخروج 🚪</button>
      </div>
    </div>
  ) : null

  // (v83) شاشة الرفض — سدّ فجوة (مش في الرسومات): الكابتن بيشوف سبب
  // الرفض ويقدر يقدّم تاني والاستمارة بتتفتح معبأة من الطلب المرفوض.
  const captainRejectedView = myRejectedCaptainApp ? (
    <div className="v83-page">
      <header className="v83-head">
        <span className="v83-eyebrow">حالة الطلب</span>
        <h1>طلبك اترفض</h1>
      </header>
      <div className="v83-pending-card">
        <div className="v83-reject-card">
          <b>سبب الرفض:</b>
          <p>{myRejectedCaptainApp.rejectReason || 'من غير سبب محدد'}</p>
        </div>
        <p>عدّل اللي ناقص وقدّم تاني — طلبك الجديد هيتراجع من الأول.</p>
        <button className="v83-btn-gold" onClick={() => void reopenCaptainApplication()}>قدّم تاني 🔄</button>
        {/* (v83-fix) نفس الزرار كان «العودة للرئيسية» — بس فعلياً هو
            تسجيل خروج كامل لشاشة اختيار الدور، فالاسم الجديد أوضح
            وبيطابق باقي شاشات التسجيل. */}
        <button className="v83-btn-ghost" type="button" onClick={() => clearDriverVerification()}>تسجيل الخروج 🚪</button>
      </div>
    </div>
  ) : null

  /** (v72) آخر طلب انضمام للسواق الحالي — لحالة زر الانضمام في الملف الشخصي. */
  const myLatestCourierApp = [...state.courierApplications]
    .filter((a) => a.driverCode === effectiveDriver.code)
    .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null

  // (v94) عدّاد الأوردرات المكتملة + مستحقات اليوم للملف الشخصي
  // (رسم 8): التقييم بيظهر بعدد الأوردرات المكتملة، والمستحقات
  // الجاهزة للسحب = أجرة توصيل + عمولة اليوم (نفس هيرو المستحقات).
  const profileCompletedCount = myPastRides.filter((r) => r.status === 'completed').length + myDeliveredRestaurantOrders.length
  const profileDuesToday = myDeliveredRestaurantOrders
    .filter((o) => cairoDateStr(walletDeliveryTime(o)) === cairoDateStr(nowTick))
    .reduce((s, o) => s + (o.deliveryFee ?? 0) + commissionDeductedFor(o.foodTotal, o.commissionRate ?? 0.1), 0)

  // الملف الشخصي للكابتن: بياناته وبطاقته وصورته (v10: لوحة داكنة + شريط كحلي + مختار مركبة زي الرئيسية)
  const driverProfileView = (
    <div className="card v91-page">
      {driverHeader('الملف الشخصي للكابتن')}
      {/* (v91) بطاقة الصورة والبيانات حسب رسم جيمناي (شاشة 8) —
          الصورة والاسم والتليفون والمركبة والتقييم والمحفظة الحقيقية. */}
      <section className="v91-profile-card">
        <div className="v91-profile-photo">{avatar(effectiveDriver.photoUrl, effectiveDriver.name)}</div>
        <div className="v91-profile-name">{effectiveDriver.name || 'الملف الشخصي'}</div>
        <div className="v91-profile-phone"><Phone size={15} /> {effectiveDriver.phone}</div>
        <div className="v91-profile-vehicle"><Bike size={16} /> نوع المركبة: {effectiveDriver.vehicleType === 'motorcycle' ? 'موتوسيكل' : 'توكتوك'}{effectiveDriver.model ? ` ${effectiveDriver.model}` : ''}{effectiveDriver.plate ? ` • رقم: ${effectiveDriver.plate}` : ''}</div>
        <div style={{ marginTop: 10, display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          <span className="v91-chip gold"><Star size={12} /> {state.driver.ratingAvg} ({profileCompletedCount} أوردر مكتمل)</span>
        </div>
        <div className="v91-profile-money">
          <span>رصيد المحفظة: {money(effectiveDriver.balance ?? 0)}</span>
          {myRole === 'courier' ? <span>مستحقات جاهزة للسحب: {money(profileDuesToday)}</span> : <span>عمولة الإدارة 10% من أجرتك</span>}
        </div>
      </section>
      <section className="v91-info-card">
        <div className="v91-info-row"><span>منطقة العمل</span><b>كفر حكيم وكرداسة</b></div>
        <div className="v91-info-row"><span>حالة الحساب</span><b>{hasDriverDoc ? 'كابتن معتمد نشط ✓' : myPendingCaptainApp ? 'طلبك قيد المراجعة' : 'بانتظار استكمال البيانات'}</b></div>
        <div className="v91-info-row"><span>رقم الحساب</span><b dir="ltr">{displayDriverCode(effectiveDriver)}</b></div>
        {effectiveDriver.createdAt > 0 && <div className="v91-info-row"><span>تاريخ الانضمام</span><b>{fmtDate(effectiveDriver.createdAt)}</b></div>}
      </section>
      {driverFormOpen ? (
        <>
          <section className="v79-prof-sec">
            <h3>البيانات الأساسية</h3>
            <div className="grid">
            {/* (v41) الحقول الفاضية بتبين «مش متسجل» صراحةً — قبل كده
                كانت بتبان فاضية خالص عشان لون الـ placeholder الافتراضي
                باهت على خلفية الـ input الكحلية الداكنة. */}
            <input placeholder="الاسم — مش متسجل" value={state.driver.name} onChange={(e) => update({ driver: { ...state.driver, name: e.target.value } })} />
            {/* (v59) الرقم المعروض هو الرقم الموثق (effectiveDriver) —
                مش الملف المحلي اللي ممكن يبقى برقم الكابتن السابق بعد
                تبديل الحساب في نفس التبويب. الحقل readOnly أصلاً لما
                يكون فيه رقم موثق، فده عرض بس. */}
            {/* (v79 fix) حقل التليفون بيظهر بس لما الرقم مش موثق — لما
                يكون موثق، صف «رقمك موثق ✓ + تغيير الرقم» اللي تحته
                هو اللي بيعرض الرقم، والحقل المكرر كان بيخلي الزرار
                يبان كأنه جوّه حقل التليفون. */}
            {!verifiedPhones.driver && (
              <input dir="ltr" placeholder="رقم التليفون" value={effectiveDriver.phone} onChange={(e) => update({ driver: { ...state.driver, phone: e.target.value } })} />
            )}
            {verifiedPhones.driver && (
              <div className="v79-phone-row">
                <div>
                  <b dir="ltr">{effectiveDriver.phone}</b>
                  <span>رقمك موثق ✓</span>
                </div>
                <button type="button" className="v79-phone-edit" onClick={clearDriverVerification}><Pencil size={12} /><span>تغيير الرقم</span></button>
              </div>
            )}
            <input placeholder="رقم اللوحة — مش متسجل" value={state.driver.plate} onChange={(e) => update({ driver: { ...state.driver, plate: e.target.value } })} />
            <input placeholder="اللون — مش متسجل" value={state.driver.color} onChange={(e) => update({ driver: { ...state.driver, color: e.target.value } })} />
            <input placeholder="الموديل — مش متسجل" value={state.driver.model} onChange={(e) => update({ driver: { ...state.driver, model: e.target.value } })} />
            </div>
          </section>
          {/* (v72) التسجيل الذاتي = كابتن مشاوير بس (الدور ثابت)؛
              مندوب المطاعم بيتعيّن من الإدارة/المتابعة (أو بطلب
              انضمام من هنا). الدور نفسه يحدد الشغل. */}
          <section className="v79-prof-sec">
            <h3><FileText size={14} />المركبة والمستندات</h3>
            <p className="v79-prof-note">دورك: <b>{DRIVER_ROLE_LABELS[myRole]}</b> — التسجيل كابتن مشاوير، ومندوب المطاعم بيتعيّن من الإدارة أو المتابعة.</p>
            <div className="kh-sec-head"><h3>نوع مركبتك</h3></div>
          {vehiclePickable ? (
            <>
              <p className="muted">{driverRoleOf(state.driver) === 'courier' ? 'مندوب التوصيل: موتوسيكل بس.' : 'كابتن المشاوير: توكتوك أو موتوسيكل — الاتنين بيستقبلوا مشاوير ركاب + طلب خاص.'}</p>
              <div className="kh-veh">
                {driverRoleOf(state.driver) !== 'courier' && (
                  <button type="button" className={state.driver.vehicleType === 'tuk-tuk' ? 'active' : ''} onClick={() => update({ driver: { ...state.driver, vehicleType: 'tuk-tuk' } })}>🛺 توكتوك</button>
                )}
                <button type="button" className={state.driver.vehicleType === 'motorcycle' ? 'active' : ''} onClick={() => update({ driver: { ...state.driver, vehicleType: 'motorcycle' } })}>🏍️ موتوسيكل</button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">مركبتك المسجلة — مينفعش تغيّر نوعها من هنا، لو غيّرت مركبتك كلّم الأدمن.</p>
              <div className="kh-veh">
                <span className="kh-veh-only">{VEHICLE_LABELS[effectiveDriver.vehicleType || 'tuk-tuk']} — {myRole === 'courier' ? 'أوردرات مطاعم بس' : 'مشاوير ركاب + طلب خاص'}</span>
              </div>
            </>
          )}
          <div className="kh-sec-head"><h3>صورة البطاقة الشخصية</h3></div>
          <p>الصورة بتتضغط تلقائياً قبل الرفع (الحد حوالي 250 كيلوبايت) وتتحفظ في حسابك.</p>
          <PhotoPicker onFail={showNotice} onPick={setIdCardFile} label="اختار صورة البطاقة" />
          <button className="btn" onClick={uploadIdCard} disabled={!idCardFile}>رفع صورة البطاقة</button>
          {state.driver.idCardUrl && (
            <div>
              <img src={state.driver.idCardUrl} alt="صورة البطاقة — اضغط للتكبير" className="shot" onClick={() => setLightbox(state.driver.idCardUrl)} />
              <p>حالة البطاقة: {idCardStatusLabel(state.driver.idCardStatus)}</p>
            </div>
          )}
          <div className="kh-sec-head"><h3>صورتي الشخصية (بتظهر للعميل)</h3></div>
          {state.driver.photoUrl && <img src={state.driver.photoUrl} alt="صورتي الشخصية" className="avatar avatar-lg" />}
          <PhotoPicker onFail={showNotice} onPick={setProfilePhotoFile} label="اختار صورتي" />
          <button className="btn" onClick={() => uploadProfilePhoto('driver')} disabled={!profilePhotoFile}>حفظ صورتي</button>
          <button className="btn" onClick={() => void saveDriverProfile()} disabled={!state.driver.name.trim() || !state.driver.phone.trim()}>حفظ بياناتي</button>
          </section>
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {/* (v94) زرار الانضمام كمندوب مطاعم حسب رسم جيمناي المفصل
              (شاشة 8): دهبي، فوق زرار التعديل — لكابتن المشاوير بس
              (المندوب أصلاً مندوب). طلب واحد معلّق بس في المرة. */}
          {myRole === 'rider' && (myLatestCourierApp?.status === 'pending' || (courierJoinSent && myLatestCourierApp?.status !== 'rejected') ? (
            <p className="muted">طلبك اتبعت — هنكلمك قريب ✅{myLatestCourierApp?.status === 'pending' ? ` (طلب معلّق من ${fmtTime(myLatestCourierApp.createdAt)})` : ''}</p>
          ) : courierJoinOpen ? (
            <div className="grid">
              <input placeholder="الاسم" value={courierJoinName} onChange={(e) => setCourierJoinName(e.target.value)} />
              <input dir="ltr" placeholder="رقم التليفون" value={effectiveDriver.phone} readOnly />
              <div className="kh-veh">
                <button type="button" className={courierJoinVehicle === 'tuk-tuk' ? 'active' : ''} onClick={() => setCourierJoinVehicle('tuk-tuk')}>🛺 توكتوك</button>
                <button type="button" className={courierJoinVehicle === 'motorcycle' ? 'active' : ''} onClick={() => setCourierJoinVehicle('motorcycle')}>🏍️ موتوسيكل</button>
              </div>
              <p className="muted">اختار مركبتك — مندوب المطاعم موتوسيكل بس، وهنكلمك ونتأكد أن معاك موتوسيكل قبل الموافقة.</p>
              <div className="row">
                <button className="btn" disabled={courierJoinBusy || !courierJoinName.trim() || !courierJoinVehicle} onClick={() => void submitCourierJoin()}>ابعت الطلب 📩</button>
                <button className="btn soft" onClick={() => setCourierJoinOpen(false)}>إلغاء</button>
              </div>
            </div>
          ) : (
            <button type="button" className="v91-gold-btn" onClick={() => { setCourierJoinName(state.driver.name || ''); setCourierJoinVehicle(state.driver.vehicleType || null); setCourierJoinOpen(true) }}><Package size={16} /> انضم كمندوب مطاعم</button>
          ))}
          <button type="button" className="v91-outline-btn" onClick={() => { setVehiclePickable(false); setDriverFormOpen(true) }}><IconEdit /> تعديل بيانات المركبة والمستندات</button>
          {state.driver.idCardUrl && <p className="muted">البطاقة: {idCardStatusLabel(state.driver.idCardStatus)}</p>}
        </div>
      )}
      {/* (v46) لوحة عمل السائقين — اتنقلت هنا من الرئيسية. الهيدر
          والملاحظة وزرار الخروج جوّه اللوحة نفسها (v79 wave 2). */}
      {driverDashboardSection}
      <button type="button" className="v79-logout" onClick={clearDriverVerification}><LogOut size={16} /><span>تسجيل خروج</span></button>
    </div>
  )

  /** (v49) مطاعم التطبيق كمصدر اقتراحات لخانة «هتجيب منين؟» — Nominatim
   *  ميعرفش مطاعمنا، فكتابة «كشري ابو اسلام» كانت بترجع «مفيش نتائج». */
  const restaurantMatchesFor = (q: string): PlaceSuggestion[] => {
    const needle = q.trim().toLowerCase()
    if (needle.length < 3) return []
    return state.restaurants
      .filter((r) => r.approved && r.lat != null && r.lng != null && r.name.toLowerCase().includes(needle))
      .map((r) => ({ label: r.name, lat: r.lat as number, lng: r.lng as number }))
  }
  const mergePlaceSuggestions = (local: PlaceSuggestion[], remote: PlaceSuggestion[]): PlaceSuggestion[] => [
    ...local,
    ...remote.filter((s) => !local.some((m) => m.label === s.label)),
  ]

  // اقتراحات العناوين أثناء الكتابة — بعد 500ms من آخر حرف (من غير ما نضرب السيرفر مع كل حرف)
  // (v35) كل حقل ليه كنترولر إلغاء وحالة تحميل/فراغ لوحده — الكنترولر
  // المشترك كان بيخلي كتابة الوجهة تلغي بحث الركوب (والعكس)، فمكنش
  // بيظهر أي اقتراح أبداً. وحالة «مفيش نتائج» بتظهر صراحةً بدل قايمة
  // فاضية ساكتة (Nominatim بيرجّع [] لأسماء زي «كوبري سنية»).
  useEffect(() => {
    const q = pickupLabel.trim()
    if (q.length < 3 || (pickup && pickup.label === q)) { resetPickupSugg(); return }
    // (v49) مطاعم التطبيق بتظهر فوراً من غير ما نستنى Nominatim.
    const restMatches = restaurantMatchesFor(q)
    setPickupSugg(restMatches)
    setPickupSuggEmpty(false)
    const t = setTimeout(() => {
      pickupAbortRef.current?.abort()
      const ctrl = new AbortController()
      pickupAbortRef.current = ctrl
      setPickupSuggLoading(true)
      setPickupSuggEmpty(false)
      void searchPlaces(q, ctrl.signal).then((res) => {
        if (ctrl.signal.aborted) return
        const merged = mergePlaceSuggestions(restMatches, res)
        setPickupSugg(merged)
        setPickupSuggLoading(false)
        setPickupSuggEmpty(merged.length === 0)
      }).catch(() => {
        if (ctrl.signal.aborted) return
        setPickupSuggLoading(false)
        setPickupSuggEmpty(restMatches.length === 0)
      })
    }, 500)
    return () => clearTimeout(t)
  }, [pickupLabel, state.restaurants])
  useEffect(() => {
    const q = destLabel.trim()
    if (q.length < 3 || (destination && destination.label === q)) { resetDestSugg(); return }
    const t = setTimeout(() => {
      destAbortRef.current?.abort()
      const ctrl = new AbortController()
      destAbortRef.current = ctrl
      setDestSuggLoading(true)
      setDestSuggEmpty(false)
      void searchPlaces(q, ctrl.signal).then((res) => {
        if (ctrl.signal.aborted) return
        setDestSugg(res)
        setDestSuggLoading(false)
        setDestSuggEmpty(res.length === 0)
      }).catch(() => {
        if (ctrl.signal.aborted) return
        setDestSuggLoading(false)
      })
    }, 500)
    return () => clearTimeout(t)
  }, [destLabel])

  /** (v36) إعادة فتح قايمة الاقتراحات لما العميل يدوس على الخانة تاني —
   *  بعد الاختيار القايمة بتتفضى، فالفوكس من غير ده مبيظهرش حاجة. لو
   *  العنوان متثبّت أصلاً (label = اسم المكان المختار) مفيش بحث أصلاً. */
  function focusSugg(which: 'pickup' | 'destination') {
    const label = (which === 'pickup' ? pickupLabel : destLabel).trim()
    const place = which === 'pickup' ? pickup : destination
    const list = which === 'pickup' ? pickupSugg : destSugg
    const loading = which === 'pickup' ? pickupSuggLoading : destSuggLoading
    if (label.length < 3 || (place && place.label === label) || list.length > 0 || loading) return
    // (v49) مطاعم التطبيق بتظهر فوراً على الفوكس — قبل ما نستنى Nominatim.
    const restMatches = which === 'pickup' ? restaurantMatchesFor(label) : []
    if (which === 'pickup' && restMatches.length > 0) setPickupSugg(restMatches)
    const ctrl = new AbortController()
    if (which === 'pickup') {
      pickupAbortRef.current?.abort()
      pickupAbortRef.current = ctrl
      setPickupSuggLoading(true)
      setPickupSuggEmpty(false)
    } else {
      destAbortRef.current?.abort()
      destAbortRef.current = ctrl
      setDestSuggLoading(true)
      setDestSuggEmpty(false)
    }
    void searchPlaces(label, ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return
      if (which === 'pickup') { const merged = mergePlaceSuggestions(restMatches, res); setPickupSugg(merged); setPickupSuggLoading(false); setPickupSuggEmpty(merged.length === 0) }
      else { setDestSugg(res); setDestSuggLoading(false); setDestSuggEmpty(res.length === 0) }
    }).catch(() => {
      if (ctrl.signal.aborted) return
      if (which === 'pickup') { setPickupSuggLoading(false); setPickupSuggEmpty(restMatches.length === 0) }
      else setDestSuggLoading(false)
    })
  }

  /** العميل اختار اقتراح من القايمة — يتعبّى العنوان والإحداثيات على طول */
  function pickSuggestion(which: 'pickup' | 'destination', s: PlaceSuggestion) {
    const ll: LatLng = { lat: s.lat, lng: s.lng, label: s.label }
    if (which === 'pickup') {
      setPickup(ll)
      setPickupLabel(s.label)
      resetPickupSugg()
    } else {
      setDestination(ll)
      setDestLabel(s.label)
      resetDestSugg()
      // (v36) اختيار اقتراح للوجهة مبيفتحش شيت العنوان لوحده — قبل كده
      // الشيت كان بيتفتح تلقائياً، وقفله من غير حفظ كان بيسيب العنوان
      // متطبق أصلاً (الاقتراح نفسه ثبّته). اللي عايز تفاصيل الشقة/الدور
      // يدوس «تغيير» على كارت العنوان.
    }
  }

  /** (v35) قايمة اقتراحات واحدة للحقلين (ركوب/وجهة) — بتظهر حالة التحميل
   *  و«مفيش نتائج» صراحةً، مش قايمة فاضية ساكتة. */
  const suggestDropdown = (which: 'pickup' | 'destination') => {
    const label = which === 'pickup' ? pickupLabel : destLabel
    if (label.trim().length < 3) return null
    const list = which === 'pickup' ? pickupSugg : destSugg
    const loading = which === 'pickup' ? pickupSuggLoading : destSuggLoading
    const empty = which === 'pickup' ? pickupSuggEmpty : destSuggEmpty
    // (v49) النتائج المتاحة (مطاعم التطبيق) بتظهر فوراً حتى لو بحث
    // Nominatim لسه شغال — قبل كده صف «جارٍ البحث» كان بيخفيها.
    if (list.length > 0) return (
      <div className="suggest-list">
        {list.map((s) => (
          <button key={`${s.lat},${s.lng}`} type="button" className="suggest-item" onMouseDown={(e) => { e.preventDefault(); pickSuggestion(which, s) }}>
            <IconPin /> {s.label}
          </button>
        ))}
        {loading && <div className="suggest-item">🔍 جارٍ البحث…</div>}
      </div>
    )
    if (loading) return (
      <div className="suggest-list"><div className="suggest-item">🔍 جارٍ البحث…</div></div>
    )
    if (empty) return (
      <div className="suggest-list"><div className="suggest-item">مفيش نتائج مطابقة — جرّب اسم أوضح أو حدّد على الخريطة 📍</div></div>
    )
    return null
  }


  // الكباتن المتاحين على خريطة العميل — أونلاين ومشاركين موقعهم
  const onlineDrivers = useMemo(
    () =>
      state.drivers
        .filter((d) => d.online && d.currentLat != null && d.currentLng != null)
        .map((d) => ({ lat: d.currentLat as number, lng: d.currentLng as number, label: d.name, vehicleType: d.vehicleType })),
    [state.drivers],
  )
  // (v69) الكباتن المتاحين لخرايط المشاوير بس — كابتن المشاوير
  // (توكتوك أو موتوسيكل)؛ مندوب التوصيل مبيظهرش للركاب (مطاعم بس).
  const onlineRideDrivers = useMemo(
    () =>
      state.drivers
        .filter((d) => d.online && d.currentLat != null && d.currentLng != null && driverRoleOf(d) === 'rider')
        .map((d) => ({ lat: d.currentLat as number, lng: d.currentLng as number, label: d.name, vehicleType: d.vehicleType })),
    [state.drivers],
  )
  // عروض السواقين مرتبة بالأقرب للعميل أولاً (اللي من غير موقع في الآخر)
  const offersByDistance = (ride: Ride) =>
    [...ride.offers].sort((a, b) => {
      const da = a.driverLat != null && a.driverLng != null ? distanceKm(ride.pickup, { lat: a.driverLat, lng: a.driverLng }) : Infinity
      const db = b.driverLat != null && b.driverLng != null ? distanceKm(ride.pickup, { lat: b.driverLat, lng: b.driverLng }) : Infinity
      return da - db
    })

  // ---- المطاعم ----
  // المطاعم المعتمدة اللي العميل يشوفها + المطاعم اللي العميل ده صاحبها
  const approvedRestaurants = state.restaurants.filter((r) => r.approved)
  // (v2) فلترة المطاعم حسب التصنيف عند العميل
  // (v16) المطاعم القريبة بس — زي طلبات: المطعم يظهر لو جوّه النطاق من مكان
  // العميل (عنوان التوصيل لو متحدد، وإلا نقطة الركوب)، أو لو لسه محددش موقعه
  // (بنظهره عشان الطلب ميتعطلش)، أو لو العميل لسه محددش مكانه.
  // (v36) مصدر واحد للمكان: الوجهة الحالية، وإلا العنوان المحفوظ، وإلا
  // نقطة الركوب — قبل كده كل تبويب كان عنده وجهة مختلفة (لقطات الحقول
  // بتاعة v34)، فتبويب «مطاعم» كان بيفشل-مفتوح وبيعرض الكل بينما الرئيسية
  // بتقول «مفيش مطاعم قريبة» على نفس العنوان.
  const savedAddrLoc = state.passenger?.savedAddress && state.passenger.savedAddress.lat != null && state.passenger.savedAddress.lng != null
    ? { lat: state.passenger.savedAddress.lat, lng: state.passenger.savedAddress.lng }
    : null
  const customerLoc = destination ?? savedAddrLoc ?? pickup
  const restaurantDistanceKm = (r: Restaurant): number | null =>
    r.lat != null && r.lng != null && customerLoc ? distanceKm(customerLoc, { lat: r.lat, lng: r.lng }) : null
  const nearbyRestaurants = approvedRestaurants.filter((r) => {
    const d = restaurantDistanceKm(r)
    return d == null || d <= restaurantRadiusKm
  })
  const filteredRestaurants = restaurantCategoryFilter === 'all' ? nearbyRestaurants : nearbyRestaurants.filter((r) => r.category === restaurantCategoryFilter)
  // (v51) الوجهة المعبّأة تلقائياً من العنوان المحفوظ لازم تتلحق بأي عنوان
  // محفوظ جديد يوصل من السيرفر — قبل كده الوجهة كانت بتتعبّى مرة واحدة
  // من العنوان المحفوظ المحلي (قديم) عند أول زيارة لتبويب، وبعد ما
  // السيرفر يزامن العنوان الصحيح كانت اللافتة بتتحدث بس الوجهة بتفضل
  // على الإحداثيات القديمة (ومتخزنة كمان في tabFieldsRef)، فقايمة
  // المطاعم كانت بتفضل فاضية لحد إعادة تحميل الصفحة. الوجهة اللي
  // العميل اختارها بنفسه (مختلفة عن العنوان المحفوظ القديم) مبتتلمسش.
  const appliedSavedAddrRef = useRef<{ lat: number; lng: number } | null>(null)
  const localSavedAddrAtMountRef = useRef<{ lat: number; lng: number } | null>(
    state.passenger?.savedAddress?.lat != null && state.passenger?.savedAddress?.lng != null
      ? { lat: state.passenger.savedAddress.lat, lng: state.passenger.savedAddress.lng }
      : null,
  )
  useEffect(() => {
    const sa = state.passenger?.savedAddress
    if (!sa || sa.lat == null || sa.lng == null) return
    const next = { lat: sa.lat, lng: sa.lng }
    const label = savedAddressLabel(sa)
    const prev = appliedSavedAddrRef.current ?? localSavedAddrAtMountRef.current
    const close = (a: { lat: number; lng: number } | null, b: { lat: number; lng: number }) =>
      !!a && Math.abs(a.lat - b.lat) < 0.00001 && Math.abs(a.lng - b.lng) < 0.00001
    // معبّأة تلقائياً = فاضية، أو مطابقة للعنوان المحفوظ اللي اتعبّت منه.
    // لو مفيش عنوان قديم معروف والوجهة متحددة، أصلها مجهول — سيبها.
    const autoFilled = !destination || (!!prev && close(prev, destination))
    if (autoFilled) {
      if (!destination || !close(destination, next) || destLabel !== label) {
        setDestination({ ...next, label })
        setDestLabel(label)
      }
      // النسخ المتخزنة في tabFieldsRef — عشان التبديل بين التبويبات
      // ميرجّعش الوجهة القديمة بعد ما اتحدثت.
      for (const k of Object.keys(tabFieldsRef.current)) {
        const f = tabFieldsRef.current[k]
        if (f.destination && prev && close(prev, f.destination) && !close(f.destination, next)) {
          tabFieldsRef.current[k] = { ...f, destination: { ...next, label }, destLabel: label }
        }
      }
    }
    appliedSavedAddrRef.current = next
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.passenger?.savedAddress])
  // (v9) رقم صاحب المطعم ممكن يتسجل خام (0155...) من لوحة الإدارة،
  // بينما رقم الدخول E.164 (+20...) — نقارن بعد التطبيع من الطرفين،
  // والرقم ييجي من ملف الراكب أو الكابتن (أيهما موجود) عشان التبويب
  // يظهر لصاحب المطعم في أي دور هو فيه.
  const myPhoneE164 = toE164Phone(state.passenger?.phone ?? state.driver.phone ?? '') ?? null
  const myRestaurants = myPhoneE164 ? state.restaurants.filter((r) => toE164Phone(r.ownerPhone) === myPhoneE164) : []
  const selectedRestaurant = state.restaurants.find((r) => r.id === selectedRestaurantId) ?? null

  // (v13) أجرة توصيل المطاعم بالمسافة — زي الدليفري بالظبط (v8): من موقع
  // المطعم (v12: lat/lng اللي صاحبه حددهم من «مطعمي») لعنوان التوصيل
  // (destination). الكيلومتر الجزئي يتحسب كيلو كامل (3.2 كم = 4 كم)، ونفس
  // إعدادات الأدمن deliveryBaseFee وdeliveryPerKm. مثال: مطعم على بعد 4 كم
  // من العميل = 15 + 5×4 = 35 جنيه. لو المطعم لسه محددش موقعه أو العنوان
  // ملوش إحداثيات، بنرجع لأجرة التوصيل الافتراضية (fare) عشان الطلب
  // ميتعطلش أبداً. مشاوير الركاب (توكتوك/موتوسيكل) تفضل تفاوضية زي ما هي.
  const selectedMenu = selectedRestaurant ? state.menuItems.filter((m) => m.restaurantId === selectedRestaurant.id && m.available) : []
  // (v42) السلة بتاعة مطعم واحد بس — وبتفضل زي ما هي لو قفلت المنيو أو
  // فتحت منيو مطعم تاني: اللي كان بيمسحها `setCart({})` عند كل فتحة
  // منيو (restaurantRow) اتشال. cartItems من كل الأصناف (مش منيو
  // المطعم المختار بس) عشان الشارة والدرج يفضلوا شايفين السلة حتى
  // لو المطعم المختار اتغيّر — وخلط مطعمين في سلة واحدة ممنوع عند
  // الإضافة نفسها (addCartItem)، فكل أصناف السلة من مطعم واحد دايماً.
  // (v75) سطور السلة — مفتاح السطر = الصنف + الحجم + الإضافات، عشان
  // نفس الصنف بأكتر من اختيار يبقى سطور منفصلة (كل سطر بسعره
  // وتفاصيله). من غير اختيارات المفتاح هو معرّف الصنف نفسه — فالسلة
  // القديمة (المحفوظة محلياً) بتفضل شغالة من غير أي ترحيل.
  const cartLineKey = (itemId: string, sizeId?: string | null, addonIds?: string[]): string =>
    !sizeId && (!addonIds || addonIds.length === 0) ? itemId : `${itemId}::${sizeId ?? ''}::${(addonIds ?? []).join(',')}`
  const parseCartLineKey = (key: string): { itemId: string; sizeId: string | null; addonIds: string[] } => {
    const parts = key.split('::')
    if (parts.length !== 3) return { itemId: key, sizeId: null, addonIds: [] }
    return { itemId: parts[0], sizeId: parts[1] || null, addonIds: parts[2] ? parts[2].split(',').filter(Boolean) : [] }
  }
  const lineSizeOf = (m: MenuItem, sizeId: string | null) => (m.sizes ?? []).find((s) => s.id === sizeId) ?? null
  const lineAddonsOf = (m: MenuItem, addonIds: string[]) => (m.addons ?? []).filter((a) => addonIds.includes(a.id))
  const lineUnitPrice = (m: MenuItem, sizeId: string | null, addonIds: string[]): number =>
    m.price + (lineSizeOf(m, sizeId)?.priceAdd ?? 0) + lineAddonsOf(m, addonIds).reduce((s, a) => s + a.price, 0)
  const lineDetails = (m: MenuItem, sizeId: string | null, addonIds: string[]): string =>
    [lineSizeOf(m, sizeId) ? `حجم ${lineSizeOf(m, sizeId)!.name}` : null, ...lineAddonsOf(m, addonIds).map((a) => a.name)].filter(Boolean).join(' • ')
  type CartLine = MenuItem & { lineKey: string; qty: number; unitPrice: number; details: string; sizeId: string | null; addonIds: string[] }
  const cartItems: CartLine[] = Object.entries(cart).flatMap(([key, qty]) => {
    if (!qty || qty <= 0) return []
    const { itemId, sizeId, addonIds } = parseCartLineKey(key)
    const m = state.menuItems.find((x) => x.id === itemId && x.available)
    if (!m) return []
    // (v76) سطر السلة بياخد صورة الصنف البديلة (Gemini) لو مفيش صورة
    // حقيقية — عشان صف السلة يظهر الصورة مش أيقونة 🍽️.
    return [{ ...m, photoUrl: menuItemPhotoSrc(m), lineKey: key, qty, unitPrice: lineUnitPrice(m, sizeId, addonIds), details: lineDetails(m, sizeId, addonIds), sizeId, addonIds }]
  })
  const cartRestaurant = cartItems.length > 0 ? state.restaurants.find((r) => r.id === cartItems[0].restaurantId) ?? null : null
  // (v42) مطعم الطلب = مطعم السلة لو فيه سلة، وإلا المطعم المختار —
  // عشان الأجرة والإرسال يتبعوا السلة مش آخر منيو اتفتح، وإلا طلب
  // من مطعم (أ) كان ممكن يتسجّل باسم مطعم (ب) لو اتفتح منيوه بعده.
  const orderRestaurant = cartRestaurant ?? selectedRestaurant
  const restaurantLoc = orderRestaurant && orderRestaurant.lat != null && orderRestaurant.lng != null
    ? { lat: orderRestaurant.lat, lng: orderRestaurant.lng }
    : null
  // (v36) أجرة التوصيل للملخص بتتحسب من الوجهة الحالية أو العنوان المحفوظ
  // (مش من destination بس — لقطة تبويب «مطاعم» ممكن تبقى فاضية والعنوان
  // المحفوظ موجود). من غير عنوان معروف الأجرة null يعني «حسب المسافة» —
  // قبل كده كان بيعرض أجرة المشوار الافتراضية كأنها توصيل نهائي، فالإجمالي
  // كان بينط من 40 لـ 250 لما العنوان يتأكد.
  const cartFeeDest = destination ?? savedAddrLoc
  const restaurantFeeComputed = !!(restaurantLoc && cartFeeDest)
  const restaurantFeeInfo = restaurantFeeComputed && restaurantLoc && cartFeeDest
    ? calcRestaurantDeliveryFee(distanceKm(restaurantLoc, cartFeeDest), restaurantTiers)
    : null
  // (v68) أجرة ثابتة بالشرائح (20/25/30) — null لو العنوان برّه نطاق
  // التوصيل (أكتر من 15 كم) أو من غير عنوان معروف.
  const restaurantFee: number | null = restaurantFeeInfo && !restaurantFeeInfo.blocked ? restaurantFeeInfo.fee : null
  const restaurantFeeBlocked = !!(restaurantFeeInfo && restaurantFeeInfo.blocked)
  const cartFoodTotal = cartItems.reduce((s, i) => s + i.unitPrice * i.qty, 0)
  // (v39) قيمة الخصم الحالية من السلة — بتتحدّث لو العميل غيّر
  // الأصناف بعد التطبيق؛ القيمة النهائية المؤكدة بتتحسب تاني جوه
  // معاملة إنشاء الطلب على السيرفر. (هنا مش فوق عند الـ state عشان
  // cartFoodTotal بيتعرّف هنا — تعريفه فوق كان هيعمل خطأ TDZ ويوقّع
  // التطبيق كله زي v30.)
  const promoDiscountNow = promoApplied ? calcPromoDiscount(cartFoodTotal, promoApplied.discountPct, promoApplied.maxDiscountEgp) : 0
  // (v6) عدد الأصناف في السلة — الشارة اللي على زر السلة في الشريط العلوي
  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0)
  // (v42) إضافة صنف للسلة — السلة بتاعة مطعم واحد: لو السلة فيها أصناف
  // من مطعم تاني وبتضيف من مطعم جديد، بنبدأ سلة جديدة وبننبّه العميل
  // بدل ما الأصناف القديمة تختفي من غير ما يعرف. دي النقطة الوحيدة
  // اللي السلة بتتفضّى فيها غير بعد نجاح الطلب.
  // (v75) الإضافة ممكن تبقى بخيارات (حجم/إضافات من شيت التفاصيل) —
  // السطر بيتحدد بمفتاحه، والكمية بتتضاف على نفس السطر.
  const addCartItem = (m: MenuItem, opts?: { sizeId?: string | null; addonIds?: string[] }, qty = 1) => {
    const key = cartLineKey(m.id, opts?.sizeId ?? null, opts?.addonIds ?? [])
    if (cartRestaurant && cartRestaurant.id !== m.restaurantId) {
      const nextName = state.restaurants.find((r) => r.id === m.restaurantId)?.name ?? 'المطعم'
      setCart({ [key]: qty })
      showNotice(`بدأنا سلة جديدة من ${nextName} — أصناف ${cartRestaurant.name} اتشالت من السلة.`)
      return
    }
    setCart({ ...cart, [key]: (cart[key] ?? 0) + qty })
  }
  /** (v75) زائد/ناقص على سطر سلة بعينه — الناقص بيمسح السطر لما
   *  الكمية توصل صفر بدل ما يسيب سطر فاضي محفوظ. */
  const incCartLine = (key: string) => setCart({ ...cart, [key]: (cart[key] ?? 0) + 1 })
  const decCartLine = (key: string) => {
    const next = { ...cart }
    const q = (next[key] ?? 0) - 1
    if (q <= 0) delete next[key]
    else next[key] = q
    setCart(next)
  }
  /** (v76) ناقص على صنف من صف القايمة — بينقّص السطر العادي (من غير
   *  حجم/إضافات) لو موجود، وإلا أول سطر للصنف ده. من غير ده زرار
   *  الناقص في العدّاد كان هيسكت لما الكمية جاية من سطر بخيارات. */
  const decCartItem = (itemId: string) => {
    const lines = cartItems.filter((i) => i.id === itemId)
    const plain = lines.find((i) => i.lineKey === itemId) ?? lines[0]
    if (plain) decCartLine(plain.lineKey)
  }
  /** (v75) إجمالي كمية صنف في السلة بكل سطوره — للشارة على صف القايمة. */
  const cartQtyForItem = (itemId: string) => cartItems.filter((i) => i.id === itemId).reduce((s, i) => s + i.qty, 0)
  /** (v75) فتح شيت تفاصيل الصنف — الحجم الافتراضي أول حجم متاح. */
  const openItemDetail = (m: MenuItem) => {
    setItemDetail(m)
    setDetailQty(1)
    setDetailSizeId((m.sizes ?? [])[0]?.id ?? null)
    setDetailAddonIds([])
  }
  const detailUnitPrice = itemDetail ? lineUnitPrice(itemDetail, detailSizeId, detailAddonIds) : 0
  /** (v75) تبويبات القايمة — «الأكثر مبيعاً» فيها كل الأصناف، وبعدها
   *  تبويب لكل تصنيف موجود فعلاً في المنيو (حقل category الاختياري).
   *  التبويب المحفوظ من مطعم تاني بيرجع تلقائياً للأكثر مبيعاً. */
  const menuTabs = ['الأكثر مبيعاً', ...Array.from(new Set(selectedMenu.map((m) => (m.category ?? '').trim()).filter(Boolean)))]
  const effectiveMenuTab = menuTabs.includes(menuTab) ? menuTab : 'الأكثر مبيعاً'
  const menuTabItems = effectiveMenuTab === 'الأكثر مبيعاً' ? selectedMenu : selectedMenu.filter((m) => (m.category ?? '').trim() === effectiveMenuTab)
  /** (v75) اقتراحات «قد يعجبك أيضاً» في السلة — أصناف من نفس المطعم
   *  مش موجودة في السلة أصلاً (بأي اختيار). */
  const upsellItems = cartRestaurant
    ? state.menuItems.filter((m) => m.restaurantId === cartRestaurant.id && m.available && !cartItems.some((c) => c.id === m.id)).slice(0, 6)
    : []

  // (v43) السلة المحفوظة — 3 حاجات:
  // (أ) استرجاع السلة عند الدخول: السلة بتترجع من التخزين المحلي بس
  // لما الرقم الموثّق كعميل يبقى نفس رقم صاحب السلة — لو رقم تاني
  // دخل على نفس الجهاز (أو اتعمل خروج) السلة اللي في الذاكرة بتتفضّى
  // فوراً، والنسخة المحفوظة بتفضل لصاحبها لفتحته الجاية. الاستعادة
  // بتستنى لحد ما الرقم يتعرف؛ وcartItems أصلاً مشتقة من المنيو الحي
  // (اللي بييجي من الاشتراك بعد الفتح)، فمفيش وميض بأصناف قديمة.
  // (ب) إعادة التحقق من الكود المحفوظ بعد ما المنيو يتحمّل — بنفس
  // فحص زرار «تطبيق» بالظبط (موجود؟ مفعّل؟ منتهي؟ خلص؟ اتاخد على
  // الجهاز ده؟ أول طلب؟). لو مبقاش صالح بنشيله وبننبّه، والأصناف
  // زي ما هي. لو المنيو متحملش (أوفلاين) مبنفحصش أصلاً — الكود
  // بيفضل محفوظ للفتحة الجاية بدل ما يتشال ظلم بسبب الشبكة.
  // (ج) حفظ السلة عند كل تغيير — من غير ما نكتب فوق سلة محفوظة
  // لصاحبها لما مفيش رقم موثّق (خروج)، ومن غير ما نمسح الكود
  // المعلّق قبل ما يتعاد التحقق منه.
  const cartOwnerRef = useRef<string | null>(null)
  const cartPersistReadyRef = useRef(false)
  const promoRestoreRef = useRef<string | null>(null)
  const promoRestoreTriedRef = useRef(false)
  useEffect(() => {
    const phone = toE164Phone(verifiedPhones.passenger ?? '') ?? null
    if (!phone) {
      // خروج أو دخول ككابتن بس: السلة اللي في الذاكرة بتتفضّى عشان
      // اللي يدخل بعد كده ميشوفش سلة اللي قبله — والنسخة المحفوظة
      // بتفضل في مفتاح رقم صاحبها لفتحته الجاية.
      setCart({})
      setPromoApplied(null)
      setPromoInput('')
      setPromoMsg('')
      cartOwnerRef.current = null
      cartPersistReadyRef.current = false
      promoRestoreRef.current = null
      promoRestoreTriedRef.current = false
      return
    }
    if (cartOwnerRef.current !== phone) {
      cartOwnerRef.current = phone
      const stored = loadPersistedCart(phone)
      if (Object.keys(stored.items).length > 0) {
        setCart(stored.items)
        promoRestoreRef.current = stored.promoCode
        promoRestoreTriedRef.current = false
        if (stored.promoCode) setPromoInput(stored.promoCode)
      } else {
        setCart({})
        promoRestoreRef.current = null
        promoRestoreTriedRef.current = false
        setPromoApplied(null)
        setPromoInput('')
        setPromoMsg('')
      }
    }
    cartPersistReadyRef.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedPhones.passenger])
  useEffect(() => {
    const code = promoRestoreRef.current
    if (!code || promoRestoreTriedRef.current) return
    if (promoApplied?.code === code) {
      promoRestoreRef.current = null
      promoRestoreTriedRef.current = true
      return
    }
    const phone = state.passenger?.phone ?? verifiedPhones.passenger
    if (!phone) return
    // المنيو لسه متحملش (القوائم بتيجي من الاشتراكات الحية مش من
    // التخزين) — قيمة الخصم هتتحسب صفر لو فحصنا دلوقتي، فنستنى.
    if (state.menuItems.length === 0) return
    // الأصناف المحفوظة مش موجودة في المنيو الحالي (اتمسحت/اتوقفت) —
    // السلة فعلياً فاضية؛ نستنى يمكن المنيو يتحدّث، والكود بيفضل محفوظ.
    if (cartItems.length === 0) return
    promoRestoreTriedRef.current = true
    const phoneE164 = toE164Phone(phone) ?? phone
    void (async () => {
      try {
        const deviceId = await getDeviceId()
        const res = await validatePromoCode(code, deviceId, phoneE164, cartFoodTotal)
        promoRestoreRef.current = null
        if (res.ok) {
          setPromoApplied({ code: res.code.id, discountPct: res.code.discountPct, maxDiscountEgp: res.code.maxDiscountEgp })
          setPromoInput(res.code.id)
          setPromoMsg(`تمام ✅ خصم ${money(res.discountEgp)} بالكود ${res.code.id} — هيتخصم من تمن الأكل.`)
        } else {
          setPromoApplied(null)
          showNotice(`الكود ${code} مبقاش صالح (${promoRejectMessage(res.reason)}) — اتشال من السلة، والأصناف زي ما هي.`)
        }
      } catch {
        // فشل الشبكة/القراءة: منشيلش الكود — هيفضل محفوظ ويتعاد
        // التحقق منه لما المنيو يتحدّث أو في الفتحة الجاية.
        promoRestoreTriedRef.current = false
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.passenger?.phone, state.menuItems.length, cartFoodTotal, cartItems.length, promoApplied])
  useEffect(() => {
    if (!cartPersistReadyRef.current) return
    const phone = toE164Phone(state.passenger?.phone ?? '') ?? toE164Phone(verifiedPhones.passenger ?? '') ?? null
    // من غير رقم موثّق منكتبش حاجة — عشان مسح السلة من الذاكرة عند
    // الخروج ميمسحش النسخة المحفوظة لصاحبها.
    if (!phone) return
    const promoCode = promoApplied?.code ?? promoRestoreRef.current
    if (Object.keys(cart).length === 0 && !promoCode) {
      clearPersistedCart(phone)
      return
    }
    savePersistedCart(phone, { v: 1, items: cart, promoCode })
  }, [cart, promoApplied, state.passenger?.phone, verifiedPhones.passenger])

  // مزامنة طلبات المطاعم — الأدمن يشوف الكل، العميل يشوف طلباته + طلبات
  // مطاعمه (لو صاحب مطعم)، وكابتن الموتوسيكل يشوف الجاهزة للتوصيل
  useEffect(() => {
    if (!firebaseEnabled) return
    const unsubs: Array<() => void> = []
    // (v11) دمج واعٍ بالمحتوى زي mergeRides/mergePayments — النسخة اللي قبلها
    // كانت بتقارن الطول بس (`merged.length === ...`) فأي تغيير حالة لطلب
    // موجود (جديد ← مؤكد ← تجهيز ← جاهز...) كان بيترمي والشاشة تفضل
    // على الحالة القديمة لحد ما التطبيق يتقفل ويتفتح تاني.
    const mergeOrders = (remote: RestaurantOrder[]) => {
      setState((s) => {
        const byId = new Map(s.restaurantOrders.map((o) => [o.id, o]))
        let changed = false
        const out = [...s.restaurantOrders]
        for (const ro of remote) {
          const ex = byId.get(ro.id)
          if (!ex) {
            out.push(ro)
            changed = true
            continue
          }
          const same =
            ex.status === ro.status &&
            ex.driverCode === ro.driverCode &&
            ex.driverName === ro.driverName &&
            ex.driverPhone === ro.driverPhone &&
            ex.foodTotal === ro.foodTotal &&
            ex.deliveryFee === ro.deliveryFee &&
            ex.commission === ro.commission &&
            // (v46) حقول الإرجاع لازم تتقارن — من غيرها كتابة returnedAt
            // من الكابتن كانت بتترمي والبطاقة بتفضل ظاهرة لحد إعادة التحميل.
            ex.returnRequired === ro.returnRequired &&
            ex.returnAmount === ro.returnAmount &&
            ex.returnRequestedAt === ro.returnRequestedAt &&
            ex.returnRequestedBy === ro.returnRequestedBy &&
            ex.returnedAt === ro.returnedAt &&
            ex.returnConfirmedBy === ro.returnConfirmedBy
          if (!same) {
            out[out.findIndex((x) => x.id === ro.id)] = ro
            changed = true
          }
        }
        return changed ? { ...s, restaurantOrders: out } : s
      })
    }
    if (isAdmin || isSupport) {
      unsubs.push(subscribeRestaurantOrders(mergeOrders))
    } else if (appRole === 'passenger' && passengerPhone) {
      unsubs.push(subscribeRestaurantOrders(mergeOrders, [where('customerPhone', '==', passengerPhone)]))
      myRestaurants.forEach((r) => unsubs.push(subscribeRestaurantOrders(mergeOrders, [where('restaurantId', '==', r.id)])))
    } else if (appRole === 'driver') {
      // (v19) الكابتن بيشوف كل الطلبات اللي لسه ممكن تتحجز (من الإنشاء للجاهز)
      // عشان الإسناد التلقائي يشوف الطلب أول ما يتخلق — مش الجاهز بس.
      unsubs.push(subscribeRestaurantOrders(mergeOrders, [where('status', 'in', ['new', 'confirmed', 'preparing', 'ready'])]))
      // (v52) اشتراك طلباتي المسندة — الكود بقى في الاعتماديات تحت:
      // لو ملف الكابتن لسه محمّلش لما الإفكت اشتغل أول مرة، الاشتراك
      // ده مكانش بيتعمل أصلاً، فطلب picked_up كان بيختفي من اشتراك
      // الحالات وملوش صدى يرجّع التحديث، والبطاقة بتفضل «جاهز».
      if (myDriverCode) {
        unsubs.push(subscribeRestaurantOrders(mergeOrders, [where('driverCode', '==', myDriverCode)]))
      }
    }
    return () => unsubs.forEach((u) => u())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, isAdmin, isSupport, appRole, passengerPhone, myRestaurants.map((r) => r.id).join(','), ordersRefreshKey, myDriverCode])

  // (v35) إعادة قراءة فورية عند دخول تبويب بيعتمد على بيانات بتتغير من
  // طرف تاني — الاشتراك الحي بيتأخر أحياناً على اتصال بطيء، فدخول
  // مطعمي/الإدارة كان بيوري لقطة قديمة (طلب اتلغى باين «بيتجهز»)،
  // وتغيير المركبة من الأدمن كان بيوصل للكابتن بعد دقيقة. التبديل
  // بيعيد الاشتراك (لقطة جديدة من السيرفر) وتحميل ملف السواق.
  useEffect(() => {
    if (!firebaseEnabled) return
    if (role === 'restaurant' || role === 'admin') setOrdersRefreshKey((k) => k + 1)
    if (role === 'driver' || role === 'trips' || role === 'wallet' || role === 'profile') setDriverRefreshKey((k) => k + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role])

  /** (v33) فلو العنوان الجديد لطلبات المطاعم — العميل بيضيف الأصناف الأول
   *  من غير ما يتسأل عن العنوان، ولما يدوس «اطلب» بيروح لصفحة عنوان
   *  مستقلة (خطوة لوحدها قبل الإرسال): عنوان محفوظ متعلم عليه، أو عنوان
   *  جديد (دبوس على الخريطة — الأساس — + حقول يدوية). المشاوير والطلب
   *  الخاص زي ما هما. */
  /** (v34) قفل خطوة عنوان المطعم + مسح مسودة شيت العنوان (v26) —
   *  من غير المسح الشيت القديم كان بيطلع فوق بعد ما خطوة العنوان
   *  تتقفل (المسودة بتفضل موجودة). */
  function closeFoodAddressStep() {
    setFoodAddrOpen(false)
    setAddrDraft(null)
  }

  function openFoodAddressStep() {
    if (!state.passenger || !orderRestaurant || cartItems.length === 0) return
    // (v36) شيت العنوان مبيتفتحش فوق المنيو/السلة — قبل كده الشيتين
    // كانوا بيتكدسوا فوق بعض (شيت عنوان فوق مودال منيو مفتوح).
    setMenuModalOpen(false)
    setCartOpen(false)
    const saved = state.passenger.savedAddress ?? null
    const hasSaved = !!saved && saved.lat != null && saved.lng != null
    const nearSaved = saved && saved.lat != null && saved.lng != null && destination
      ? distanceKm(destination, { lat: saved.lat, lng: saved.lng }) < 0.2
      : false
    setFoodAddrChoice(hasSaved && (!destination || nearSaved) ? 'saved' : 'new')
    setFoodAddrPin(
      destination
        ? { lat: destination.lat, lng: destination.lng }
        : customerLoc
          ? { lat: customerLoc.lat, lng: customerLoc.lng }
          : null,
    )
    // الحقول اليدوية: من المحفوظ لو قريب، وإلا من الحقول الحالية.
    setAddrDraft({
      street: nearSaved ? (saved?.street ?? '') : addrStreet,
      building: nearSaved ? (saved?.building ?? '') : addrBuilding,
      apartment: nearSaved ? (saved?.apartment ?? '') : addrApartment,
      floor: nearSaved ? (saved?.floor ?? '') : addrFloor,
      landmark: nearSaved ? (saved?.landmark ?? '') : addrLandmark,
    })
    setFoodAddrOpen(true)
  }

  /** (v33) زرار «اطلب» في المنيو والسلة — بيفتح خطوة العنوان بدل ما يبعت
   *  الطلب على طول. الإرسال نفسه بيتم من «تأكيد العنوان وإرسال الطلب». */
  function requestRestaurantOrder() {
    if (orderBusy || cartItems.length === 0) return
    if (!state.passenger) {
      showNotice('سجل برقم تليفونك الأول.')
      return
    }
    if (!orderRestaurant) {
      showNotice('اختار مطعم الأول.')
      return
    }
    openFoodAddressStep()
  }

  /** (v33) تأكيد خطوة العنوان وإرسال الطلب:
   *  - «محفوظ»: العنوان المحفوظ زي ما هو (دبوس + تفاصيل).
   *  - «جديد»: الدبوس إجباري + الشارع إجباري (العرض محتاجه)؛ باقي الحقول
   *    اختيارية. العنوان الجديد بيتحفظ كعنوانه المحفوظ.
   *  الإحداثيات بتتبعت صراحةً لـ placeRestaurantOrder عشان setState
   *  غير المتزامن ميوصلش عنوان قديم. */
  async function confirmFoodAddress() {
    if (orderBusy) return
    if (foodAddrChoice === 'saved') {
      const saved = state.passenger?.savedAddress
      if (!saved || saved.lat == null || saved.lng == null) {
        showNotice('مفيش عنوان محفوظ — اختار «عنوان جديد».')
        return
      }
      setDestination({ lat: saved.lat, lng: saved.lng, label: savedAddressLabel(saved) })
      setDestLabel(savedAddressLabel(saved))
      setAddrStreet(saved.street)
      setAddrBuilding(saved.building ?? '')
      setAddrApartment(saved.apartment ?? '')
      setAddrFloor(saved.floor ?? '')
      setAddrLandmark(saved.landmark ?? '')
      closeFoodAddressStep()
      await placeRestaurantOrder(saved)
      return
    }
    if (!foodAddrPin) {
      showNotice('حدد مكانك على الخريطة الأول — الدبوس إجباري 📍')
      return
    }
    const draft = addrDraft
    const street = draft?.street.trim() ?? ''
    if (!street) {
      showNotice('اكتب اسم الشارع أو المنطقة الأول.')
      return
    }
    const composed = composeAddress(street, draft?.building ?? '', draft?.apartment ?? '', draft?.floor ?? '', draft?.landmark ?? '')
    const saved: SavedAddress = {
      label: cleanAddressLabel(composed),
      street,
      building: draft?.building.trim() || null,
      apartment: draft?.apartment.trim() || null,
      floor: draft?.floor ? cleanFloorValue(draft.floor) : null,
      landmark: draft?.landmark.trim() || null,
      lat: foodAddrPin.lat,
      lng: foodAddrPin.lng,
    }
    setDestination({ lat: foodAddrPin.lat, lng: foodAddrPin.lng, label: cleanAddressLabel(composed) })
    setDestLabel(cleanAddressLabel(composed))
    setAddrStreet(street)
    setAddrBuilding(draft?.building ?? '')
    setAddrApartment(draft?.apartment ?? '')
    setAddrFloor(draft?.floor ?? '')
    setAddrLandmark(draft?.landmark ?? '')
    setAddrDraft(null)
    if (state.passenger) {
      update({ passenger: { ...state.passenger, savedAddress: saved } })
      await saveDoc('passengers', state.passenger.phone, { savedAddress: saved })
      // (v49) تأكيد إن الشارع اتحفظ على السيرفر فعلاً — لو الكتابة
      // موصلتش، نبّه بدل ما الطلب يكمل بعنوان قديم في الملف.
      const check = await loadDoc('passengers', state.passenger.phone)
      const stored = check ? normalizeSavedAddress(check.savedAddress) : null
      if (stored && stored.street !== street) {
        showNotice('مقدرناش نحفظ العنوان الجديد — الطلب هيتبعت بالعنوان اللي كتبته، بس حدّث عنوانك المحفوظ تاني من «تغيير».')
      }
    }
    setFoodAddrOpen(false)
    await placeRestaurantOrder(saved)
  }

  // (v34) أجرة التوصيل الحية في شيت العنوان — من العنوان المختار
  // حالياً (المحفوظ أو الدبوس الجديد)، مش من حالة destination:
  // العميل يشوف الإجمالي الحقيقي (135 مش 40) قبل ما يأكد.
  const foodAddrDest = foodAddrChoice === 'saved'
    ? (state.passenger?.savedAddress && state.passenger.savedAddress.lat != null && state.passenger.savedAddress.lng != null
      ? { lat: state.passenger.savedAddress.lat, lng: state.passenger.savedAddress.lng }
      : null)
    : (foodAddrPin ? { lat: foodAddrPin.lat, lng: foodAddrPin.lng } : null)
  const foodAddrFeeInfo = orderRestaurant && foodAddrDest && orderRestaurant.lat != null && orderRestaurant.lng != null
    ? calcRestaurantDeliveryFee(distanceKm({ lat: orderRestaurant.lat, lng: orderRestaurant.lng }, foodAddrDest), restaurantTiers)
    : null
  const foodAddrFee = foodAddrFeeInfo && !foodAddrFeeInfo.blocked ? foodAddrFeeInfo.fee : null

  /** (v33) شيت خطوة العنوان في شيك-أوت المطعم — عنوان محفوظ أو جديد
   *  (دبوس على الخريطة + حقول يدوية)، والدبوس إجباري. */
  const foodAddressSheet = foodAddrOpen && orderRestaurant ? (
    <div className="kh-sheet-overlay" onClick={() => closeFoodAddressStep()}>
      <div className="kh-sheet v96-addr-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kh-sheet-head">
          <button type="button" className="kh-sheet-close" onClick={() => closeFoodAddressStep()} aria-label="إغلاق">✕</button>
          <h3>📍 عنوان التوصيل</h3>
          <p>{orderRestaurant.name} — {foodAddrFee != null ? <>الإجمالي {money(cartFoodTotal + foodAddrFee)} (كاش 💵)</> : <>الأكل {money(cartFoodTotal)} + التوصيل حسب المسافة (كاش 💵)</>}</p>
          {foodAddrFeeInfo ? (foodAddrFeeInfo.blocked ? <p className="warn">🚚 العنوان ده بعيد أكتر من {restaurantTiers.hardMaxKm} كم عن المطعم — مفيش توصيل للمنطقة دي دلوقتي.</p> : <p className="v96-fee-chip">التوصيل: {money(foodAddrFeeInfo.fee ?? 0)} (المسافة {foodAddrFeeInfo.km} كم)</p>) : <p className="muted">🚚 أجرة التوصيل هتتحسب من العنوان اللي هتختاره.</p>}
        </div>
        <div className="kh-sheet-body">
          {state.passenger?.savedAddress && state.passenger.savedAddress.lat != null && state.passenger.savedAddress.lng != null && (
            <button
              type="button"
              className={`kh-addr-card${foodAddrChoice === 'saved' ? ' selected' : ''}`}
              onClick={() => setFoodAddrChoice('saved')}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>🏠 عنواني المحفوظ {foodAddrChoice === 'saved' ? '✅' : ''}</b>
                <div>{savedAddressLabel(state.passenger.savedAddress)}</div>
                {addressDetailsLine({ building: state.passenger.savedAddress.building, apartment: state.passenger.savedAddress.apartment, floor: state.passenger.savedAddress.floor, landmark: state.passenger.savedAddress.landmark }) ? (
                  <div className="muted">{addressDetailsLine({ building: state.passenger.savedAddress.building, apartment: state.passenger.savedAddress.apartment, floor: state.passenger.savedAddress.floor, landmark: state.passenger.savedAddress.landmark })}</div>
                ) : null}
              </div>
            </button>
          )}
          <button
            type="button"
            className={`kh-addr-card${foodAddrChoice === 'new' ? ' selected' : ''}`}
            onClick={() => setFoodAddrChoice('new')}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>➕ عنوان جديد {foodAddrChoice === 'new' ? '✅' : ''}</b>
              <div className="muted">حدد الدبوس على الخريطة واكتب العنوان بالتفصيل</div>
            </div>
          </button>
          {foodAddrChoice === 'new' && (
            <>
              <p className="muted v96-addr-hint">📍 الدبوس هو الأساس — الكابتن هيمشي عليه. دوس على الخريطة أو «موقعي الحالي».</p>
              <div className="v96-addr-map">
                <MapView
                  height="30vh"
                  pickup={customerLoc ? { ...customerLoc, label: 'أنت' } : null}
                  pickupKind="customer"
                  destination={foodAddrPin ? { ...foodAddrPin, label: 'عنوان التوصيل' } : null}
                  driver={null}
                  pickMode="destination"
                  onPick={(lat, lng) => setFoodAddrPin({ lat, lng })}
                />
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn small v96-gps-btn"
                  onClick={() => {
                    navigator.geolocation?.getCurrentPosition(
                      (pos) => setFoodAddrPin({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
                      () => showNotice('مش قادر أوصل للـ GPS — حدد الدبوس على الخريطة.'),
                      { enableHighAccuracy: true },
                    )
                  }}
                >
                  <IconPin /> موقعي الحالي
                </button>
                {foodAddrPin ? <span className="v96-pin-ok">✅ الدبوس متحدد</span> : <span className="warn">⚠️ لازم تحدد الدبوس على الخريطة الأول</span>}
              </div>
              {addrDraft && (
                <>
                  <div>
                    <label>العنوان / الشارع *</label>
                    <input placeholder="مثال: الشيخ زايد، الحي ال16، المجاورة ال2" value={addrDraft.street} onChange={(e) => setAddrDraft({ ...addrDraft, street: e.target.value })} />
                  </div>
                  <div className="kh-addr-grid">
                    <div>
                      <label>رقم العمارة</label>
                      <input placeholder="مثال: 160" value={addrDraft.building} onChange={(e) => setAddrDraft({ ...addrDraft, building: e.target.value })} />
                    </div>
                    <div>
                      <label>رقم الشقة</label>
                      <input placeholder="مثال: 101" value={addrDraft.apartment} onChange={(e) => setAddrDraft({ ...addrDraft, apartment: e.target.value })} />
                    </div>
                    <div>
                      <label>الدور</label>
                      <input placeholder="مثال: الدور الأرضي" value={addrDraft.floor} onChange={(e) => setAddrDraft({ ...addrDraft, floor: e.target.value })} />
                    </div>
                    <div>
                      <label>علامة مميزة (اختياري)</label>
                      <input placeholder="جنب إيه؟ مثال: أمام مزار مول" value={addrDraft.landmark} onChange={(e) => setAddrDraft({ ...addrDraft, landmark: e.target.value })} />
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
        <div className="kh-sheet-foot">
          <button className="btn big" onClick={() => void confirmFoodAddress()} disabled={orderBusy || (foodAddrChoice === 'new' && (!foodAddrPin || !addrDraft?.street.trim()))}>
            {orderBusy ? 'بيتبعت…' : 'تأكيد العنوان وإرسال الطلب 🛵'}
          </button>
          <button className="btn big soft" onClick={() => closeFoodAddressStep()}>رجوع</button>
        </div>
      </div>
    </div>
  ) : null


  /** العميل يطلب من مطعم — الأكل + أجرة التوصيل، والدفع كاش عند الاستلام */
  /** (v29) طلب مطعم — نفس إصلاح requestRide: busy من أول لحظة + حارس
   *  orderInFlightRef ضد الدوسات المتوازية + قراءة إطلاق مفرّقة بين
   *  «مش شغالة» و«القراءة فشلت» + تنبيه عربي على أي فشل. كمان الرجوع
   *  الصامت `if (!selectedRestaurant) return` بقى بتنبيه واضح. */
  async function placeRestaurantOrder(addr?: SavedAddress) {
    if (orderInFlightRef.current) return
    orderInFlightRef.current = true
    setOrderBusy(true)
    try {
      if (!state.passenger) {
        showNotice('سجل برقم تليفونك الأول.')
        return
      }
      if (!orderRestaurant) {
        showNotice('اختار مطعم الأول.')
        return
      }
      // (v75) سطر السلة بسعره بعد الخيارات (حجم/إضافات) — والتفاصيل
      // بتتضاف لاسم الصنف عشان المطعم والمندوب يعرفوا الاختيار.
      const items = cartItems.map((m) => ({ menuItemId: m.id, name: m.details ? `${m.name} (${m.details})` : m.name, price: m.unitPrice, qty: m.qty }))
      if (items.length === 0) {
        showNotice('اختار أصناف من المنيو الأول.')
        return
      }
      // (v33) العنوان ممكن ييجي صراحةً من خطوة العنوان (عشان setState غير
      // المتزامن ميوصلش عنوان قديم)، وإلا من الوجهة الحالية.
      const dest = addr && addr.lat != null && addr.lng != null
        ? { lat: addr.lat, lng: addr.lng, label: addr.label }
        : destination
      if (!dest) {
        showNotice('حدد عنوان التوصيل الأول — دوس «موقعي الحالي» أو حدّده على الخريطة.')
        return
      }
      // (v35) فحص الإطلاق وعدّاد الطلبات قرايتين مستقلتين — بالتوازي
      // بدل التتابع. لو الخدمة مقفولة بنرجع قبل بناء الطلب (الرقم
      // ممكن يتخطى مرة — فجوة تجميلية في الترقيم مش أكتر).
      const [checked, orderNo] = await Promise.all([loadLaunchChecked(), nextRestaurantOrderNumber()])
      if (checked.readOk) {
        setLaunch((l) => ({ ...l, launched: checked.launched }))
        if (!checked.launched) {
          setLaunchGate(true)
          return
        }
      } else if (!launch.launched) {
        showNotice('مقدرناش نتأكد من حالة الخدمة — اتأكد من النت وحاول تاني.')
        return
      }
      const foodTotal = cartFoodTotal
      // (v68) أجرة التوصيل شرائح ثابتة (20/25/30 + 3 جنيه لكل كيلو فوق
      // 10 كم لحد 15 كم) من العنوان الصريح اللي اتبعت للطلب (dest) —
      // وأكتر من 15 كم مفيش توصيل أصلاً: الطلب مبيتبعتش، والعميل
      // بيتنبّه. ده الفحص الدفاعي عند الإنشاء نفسه، مش بس فلترة نطاق
      // عرض المطاعم.
      const feeInfo = orderRestaurant.lat != null && orderRestaurant.lng != null
        ? calcRestaurantDeliveryFee(distanceKm({ lat: orderRestaurant.lat, lng: orderRestaurant.lng }, dest), restaurantTiers)
        : null
      if (feeInfo && feeInfo.blocked) {
        showNotice('العنوان ده بعيد عن المطعم أكتر من 15 كم — مفيش توصيل للمنطقة دي دلوقتي 🚚')
        return
      }
      const deliveryFee = feeInfo && feeInfo.fee != null ? feeInfo.fee : fare
      // (v95) معرّف الجهاز بيتسجل على الطلب نفسه — أساس قفل «أول طلب
      // بس» على مستوى الجهاز (رقم جديد على نفس التليفون مينفعش ياخد
      // خصم أول طلب لو التليفون طلب قبل كده).
      const orderDeviceId = await getDeviceId()
      // (v22) رقم طلب متسلسل من عدّاد مستقل — أول طلب 1001. المعرّف
      // (RO-...) بيفضل زي ما هو (مستند Firestore).
      const order: RestaurantOrder = {
        id: `RO-${Date.now()}`,
        orderNo,
        restaurantId: orderRestaurant.id,
        restaurantName: orderRestaurant.name,
        customerName: state.passenger.name,
        customerPhone: state.passenger.phone,
        deviceId: orderDeviceId,
        items,
        foodTotal,
        deliveryFee,
        // (v73) نموذج العمولة الجديد — المندوب بيخصمها كاش عند الاستلام،
        // فالعمولة المخزنة على الطلب صفر (الحسابات مبتجمعش عليها عمولة
        // تاني)؛ النسبة بتتثبت على الطلب عشان الدفع عند الاستلام يبقى
        // على نسبة المطعم وقت الطلب.
        commission: 0,
        commissionModel: 'courier-deduct',
        commissionRate: orderRestaurant.commissionRate ?? state.admin.restaurantCommissionRate ?? 0.1,
        address: dest.label,
        addressLat: dest.lat,
        addressLng: dest.lng,
        // (v26) تفاصيل العنوان من شيت العنوان — اختياري، فاضي = null.
        // (v33) لو العنوان جاي من خطوة العنوان، تفاصيله هي اللي بتتحط زي ما هي.
        building: addr ? addr.building : (addrBuilding.trim() || null),
        apartment: addr ? addr.apartment : (addrApartment.trim() || null),
        floor: addr ? addr.floor : (addrFloor.trim() || null),
        landmark: addr ? addr.landmark : (addrLandmark.trim() || null),
        note: orderNote.trim() || null,
        // (v19) الطلب بيتجهز من أول ثانية — مفيش خطوة تأكيد (المطعم بيشتغل
        // على أي طلب يوصله فوراً)؛ 'new'/'confirmed' حالات قديمة بس.
        status: 'preparing',
        driverCode: null,
        driverName: null,
        driverPhone: null,
        transferReason: null,
        transferredBy: null,
        transferredAt: null,
        transferCount: 0,
        // (v39) كود الخصم — القيمة النهائية المؤكدة بتتثبت جوه معاملة
        // إنشاء الطلب على السيرفر؛ دي نسخة متفائلة للعرض الفوري.
        promoCode: promoApplied?.code ?? null,
        discountEgp: promoApplied ? promoDiscountNow : 0,
        createdAt: Date.now(),
      }
      update({ restaurantOrders: [...state.restaurantOrders, order] })
      // (v35) إرسال متفائل: ودّي العميل لـ «طلباتي» فوراً وافتح تفاصيل
      // الطلب الجديد (فيه كود الشباك) — الكتابة على السيرفر بتكمل في
      // الخلفية. قبل كده الزرار كان بيفضل «بيتبعت…» أكتر من 15 ثانية
      // على اتصال بطيء. لو الكتابة فشلت بنرجّع الطلب محلياً وبننبّهه.
      setCart({})
      setOrderNote('')
      // (v39) الكود المطبق بيتقفل على الطلب ده — طلب جديد يبدأ من غير كود.
      setPromoApplied(null)
      setPromoInput('')
      setPromoMsg('')
      // (v26) العنوان وتفاصيله بيفضلوا للطلب الجاي — مش بيتمسحوا.
      setSelectedRestaurantId(null)
      // (v6) اقفل مودال المنيو ودرج السلة بعد نجاح الطلب
      setMenuModalOpen(false)
      setCartOpen(false)
      // (v34) بعد الإرسال: ودّي العميل لـ «طلباتي» وافتح تفاصيل الطلب
      // الجديد (فيه كود الشباك) — قبل كده كان بيرجع لتبويب المطاعم
      // من غير أي تأكيد أو تتبع.
      setExpandedCustomerOrderId(order.id)
      setRole('myRequests')
      showNotice(`طلبك من ${orderRestaurant.name} اتبعت — الإجمالي ${money(foodTotal - (promoApplied ? promoDiscountNow : 0) + deliveryFee)} (الأكل ${money(foodTotal)}${promoApplied ? ` − خصم ${money(promoDiscountNow)}` : ''} + التوصيل ${money(deliveryFee)}) — الدفع كاش عند الاستلام 💵`)
      try {
        if (promoApplied && state.passenger) {
          // (v39) الطلب بكود خصم — معاملة ذرّية واحدة بتفحص الكود من
          // تاني وبتكتب الطلب + الاسترداد + عدّاد الاستخدام. لو الكود
          // فشل في اللحظة الأخيرة (اتاخد مثلاً)، الطلب بيتحط من غير
          // خصم بدل ما يفشل — الطلب نفسه ميتعطلش أبداً بسبب الكود.
          const deviceId = await getDeviceId()
          const res = await createRestaurantOrderWithPromoTx(order, promoApplied.code, deviceId, state.passenger.phone)
          if (!res.ok) {
            await createRestaurantOrder({ ...order, promoCode: null, discountEgp: 0 })
            setState((s) => ({ ...s, restaurantOrders: s.restaurantOrders.map((x) => (x.id === order.id ? { ...x, promoCode: null, discountEgp: 0 } : x)) }))
            showNotice(`الكود ${promoApplied.code} مقدرناش نطبّقه (${promoRejectMessage(res.reason)}) — الطلب اتبعت من غير خصم.`)
          }
        } else {
          await createRestaurantOrder(order)
        }
      } catch {
        setState((s) => ({ ...s, restaurantOrders: s.restaurantOrders.filter((x) => x.id !== order.id) }))
        showNotice('حصلت مشكلة أثناء إرسال الطلب — اتأكد من النت وحاول تاني.')
      }
    } catch {
      showNotice('حصلت مشكلة أثناء إرسال الطلب — اتأكد من النت وحاول تاني.')
    } finally {
      orderInFlightRef.current = false
      setOrderBusy(false)
    }
  }

  /** بطاقة مطعم واحدة (v6 — v75: تصميم Gemini) — بتتستخدم في الرئيسية
   *  (معاينة) وفي تبويب المطاعم: صورة غلاف كبيرة + شارة الحالة +
   *  الاسم والتصنيف والعنوان والمسافة وأجرة التوصيل بالشرائح.
   *  (ملحوظة v75: مفيش بيانات تقييم/عدد مراجعات/حد أدنى/وقت توصيل
   *  في النظام أصلاً — فالكارت بيعرض البيانات الحقيقية بس، من غير
   *  أرقام وهمية.) */
  const restaurantRow = (r: Restaurant) => {
    const d = restaurantDistanceKm(r)
    // (v34) حالة المطعم + أجرة التوصيل على الكارت — قبل كده الكارت
    // مكنش بيوضح غير المسافة، والعميل مكنش يعرف المطعم فاتح ولا لأ.
    const open = r.acceptingOrders !== false
    // (v68) أجرة ثابتة بالشرائح — null برّه نطاق التوصيل (أكتر من 15 كم).
    const feeInfo = d != null ? calcRestaurantDeliveryFee(d, restaurantTiers) : null
    const fee = feeInfo && !feeInfo.blocked ? feeInfo.fee : null
    const catIc = r.category === 'pharmacy' ? '💊' : r.category === 'grill' ? '🥩' : r.category === 'pizza' ? '🍕' : r.category === 'ful' ? '🧆' : '🍽️'
    // (v76) غلاف المطعم — الصورة الحقيقية أو بديل Gemini بالاسم.
    const cover = restaurantCoverSrc(r)
    return (
      <button key={r.id} type="button" className="v75-rest-card" onClick={() => { if (!open) { showNotice('المطعم مقفول مؤقتاً — جرّب مطعم تاني.'); return } setSelectedRestaurantId(r.id); setMenuTab('الأكثر مبيعاً'); setMenuModalOpen(true) }}>
        <span className="v75-rest-cover">
          {cover ? <img src={cover} alt={r.name} /> : <span className="v75-rest-cover-ic">{catIc}</span>}
          <span className={`v75-rest-badge${open ? '' : ' closed'}`}>{open ? '🟢 مفتوح' : '⏸️ مقفول مؤقتاً'}</span>
        </span>
        <span className="v75-rest-body">
          <span className="v75-rest-name">{r.name}</span>
          <span className="v75-rest-cat">{RESTAURANT_CATEGORY_LABELS[r.category]} — {r.address}</span>
          <span className="v75-rest-meta">
            {d != null ? <span className="v75-rest-dist"><MapPin size={14} /> على بعد {d.toFixed(1)} كم</span> : null}
            <span className="v75-rest-fee"><Bike size={14} /> التوصيل: <b>{fee != null ? money(fee) : 'حسب المسافة'}</b></span>
            <span className="v75-rest-cash">الدفع كاش 💵</span>
          </span>
          {r.description ? <span className="v75-rest-desc">{r.description}</span> : null}
        </span>
      </button>
    )
  }

  /** (v75) شرايح التصنيف بستايل Gemini — أيقونة فوق والاسم تحت. */
  const V75_CATEGORY_CHIPS: Record<'all' | RestaurantCategory, { ic: string; label: string }> = {
    all: { ic: '🍽️', label: 'الكل' },
    ful: { ic: '🧆', label: 'فول وطعمية' },
    grill: { ic: '🥩', label: 'مشويات' },
    pizza: { ic: '🍕', label: 'بيتزا وفطائر' },
    pharmacy: { ic: '💊', label: 'صيدلية وماركت' },
    other: { ic: '🍽️', label: 'أخرى' },
  }

  /** قايمة المطاعم (v6 — v75: تصميم Gemini — تبويب المطاعم) — هيدر كحلي
   *  بعنوان التوصيل + بحث، شرايح تصنيف، والكروت، والمنيو بيتفتح في مودال */
  const restaurantList = (() => {
    const saved = state.passenger?.savedAddress
    const addrLabel = saved ? savedAddressLabel(saved) : destination ? cleanAddressLabel(destination.label) : 'لسه متحددش'
    const q = restaurantSearch.trim()
    const searchedRestaurants = q ? filteredRestaurants.filter((r) => r.name.includes(q)) : filteredRestaurants
    return (
      <div className="v75-list">
        <div className="v75-list-head">
          <div className="v75-list-addr">
            <span className="v75-list-pin"><MapPin size={18} /></span>
            <span className="v75-list-addr-text">
              <span className="v75-list-addr-label">التوصيل إلى</span>
              <button type="button" className="v75-list-addr-value" onClick={detectHomeLocation}>
                <span>{addrLabel}</span>
                <span className="v75-list-addr-caret">▼</span>
              </button>
            </span>
          </div>
          <button type="button" className="v75-list-cart" onClick={() => setCartOpen(true)} aria-label="السلة">
            <ShoppingBag size={20} />
            {cartCount > 0 && <span className="v75-list-cart-badge">{cartCount}</span>}
          </button>
        </div>
        <div className="v75-list-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="ابحث عن مطعم…"
            value={restaurantSearch}
            onChange={(e) => setRestaurantSearch(e.target.value)}
          />
        </div>
        <div className="v75-list-title">
          <h2>مطاعم قريبة منك</h2>
          {customerLoc ? <span>على بعد {restaurantRadiusKm} كم من مكانك أو أقل</span> : <span>حدد عنوان التوصيل عشان تشوف أقرب المطاعم ليك</span>}
        </div>
        <div className="v75-cat-row">
          {(['all', ...(Object.keys(RESTAURANT_CATEGORY_LABELS) as RestaurantCategory[])] as const).map((c) => (
            <button key={c} type="button" className={restaurantCategoryFilter === c ? 'v75-cat-chip active' : 'v75-cat-chip'} onClick={() => setRestaurantCategoryFilter(c)}>
              <span className="v75-cat-ic">{V75_CATEGORY_CHIPS[c].ic}</span>
              <span>{V75_CATEGORY_CHIPS[c].label}</span>
            </button>
          ))}
        </div>
        {approvedRestaurants.length === 0 && <p className="muted">لسه مفيش مطاعم متعاقد معاها — الأدمن بيضيف المطاعم من لوحة الإدارة.</p>}
        {approvedRestaurants.length > 0 && nearbyRestaurants.length === 0 && (passengerSynced ? <p className="muted">مفيش مطاعم قريبة من مكانك دلوقتي — جرّب تغيّر عنوان التوصيل.</p> : <p className="muted">جارٍ تحميل عنوانك والمطاعم القريبة…</p>)}
        {approvedRestaurants.length > 0 && nearbyRestaurants.length > 0 && filteredRestaurants.length === 0 && <p className="muted">مفيش مطاعم في التصنيف ده لسه.</p>}
        {searchedRestaurants.length === 0 && filteredRestaurants.length > 0 && <p className="muted">مفيش مطعم بالاسم ده — جرّب اسم تاني.</p>}
        {searchedRestaurants.map((r) => restaurantRow(r))}
      </div>
    )
  })()

  /** مودال منيو المطعم (v6 — v75: تصميم Gemini) — غلاف كبير + كارت
   *  معلومات متداخل + تبويبات ثابتة + أصناف بصور + شريط سلة عائم.
   *  الشيك-أوت (عنوان/حساب/كود/ملاحظات) في درج السلة بس — زي التصميم. */
  const selectedRestaurantDist = selectedRestaurant ? restaurantDistanceKm(selectedRestaurant) : null
  const selectedRestaurantFeeInfo = selectedRestaurantDist != null ? calcRestaurantDeliveryFee(selectedRestaurantDist, restaurantTiers) : null
  const selectedRestaurantFee = selectedRestaurantFeeInfo && !selectedRestaurantFeeInfo.blocked ? selectedRestaurantFeeInfo.fee : null
  const selectedRestaurantOpen = selectedRestaurant ? selectedRestaurant.acceptingOrders !== false : false
  const menuModal = selectedRestaurant && menuModalOpen ? (
    <div className="kh-sheet-overlay" onClick={() => setMenuModalOpen(false)}>
      <div className="kh-sheet v75-menu-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="v75-menu-scroll">
          <div className="v75-menu-cover">
            {(() => { const cover = restaurantCoverSrc(selectedRestaurant); return cover ? <img src={cover} alt={selectedRestaurant.name} /> : <span className="v75-menu-cover-ic">{selectedRestaurant.category === 'pharmacy' ? '💊' : selectedRestaurant.category === 'grill' ? '🥩' : selectedRestaurant.category === 'pizza' ? '🍕' : selectedRestaurant.category === 'ful' ? '🧆' : '🍽️'}</span> })()}
            <div className="v75-menu-cover-shade" />
            <button type="button" className="v75-menu-back" onClick={() => setMenuModalOpen(false)} aria-label="رجوع"><ArrowRight size={20} /></button>
          </div>
          <div className="v75-menu-info">
            <div className="v75-menu-info-top">
              <div>
                <h1>{selectedRestaurant.name}</h1>
                <p>{RESTAURANT_CATEGORY_LABELS[selectedRestaurant.category]} — {selectedRestaurant.address}</p>
              </div>
              <span className={`v75-rest-badge${selectedRestaurantOpen ? '' : ' closed'}`}>{selectedRestaurantOpen ? '🟢 مفتوح' : '⏸️ مقفول'}</span>
            </div>
            <div className="v75-menu-meta">
              {selectedRestaurantDist != null ? <span><MapPin size={14} /> على بعد {selectedRestaurantDist.toFixed(1)} كم</span> : null}
              <span><Bike size={14} /> التوصيل: <b>{selectedRestaurantFee != null ? money(selectedRestaurantFee) : 'حسب المسافة'}</b></span>
              <span>الدفع كاش 💵</span>
            </div>
          </div>
          <div className="v75-menu-tabs">
            {menuTabs.map((tab) => (
              <button key={tab} type="button" className={effectiveMenuTab === tab ? 'active' : ''} onClick={() => setMenuTab(tab)}>{tab}</button>
            ))}
          </div>
          <div className="v75-menu-items">
            <h2>{effectiveMenuTab}</h2>
            {menuTabItems.length === 0 && <p className="muted">المنيو لسه فاضي — صاحب المطعم لسه مضافش أصناف.</p>}
            {menuTabItems.map((m) => {
              const inCart = cartQtyForItem(m.id)
              // (v76) صورة ووصف الصنف — الحقيقي أو بديل Gemini بالاسم.
              const photo = menuItemPhotoSrc(m)
              const desc = menuItemDesc(m)
              return (
                <div key={m.id} className="v75-menu-item" onClick={() => openItemDetail(m)}>
                  <div className="v75-mi-info">
                    <h3>{m.name}</h3>
                    {desc ? <p>{desc}</p> : null}
                    <span className="v75-mi-price">{money(m.price)}</span>
                  </div>
                  <div className="v75-mi-photo">
                    {photo ? <img src={photo} alt={m.name} /> : <span className="v75-mi-photo-ic">🍽️</span>}
                    {inCart > 0 ? (
                      <span className="v75-mi-stepper" onClick={(e) => e.stopPropagation()}>
                        <button type="button" aria-label="ناقص" onClick={(e) => { e.stopPropagation(); decCartItem(m.id) }}><Minus size={15} /></button>
                        <span>{inCart}</span>
                        <button type="button" className="plus" aria-label="زائد" onClick={(e) => { e.stopPropagation(); addCartItem(m) }}><Plus size={15} /></button>
                      </span>
                    ) : (
                      <button type="button" aria-label="إضافة سريعة" onClick={(e) => { e.stopPropagation(); addCartItem(m) }}><Plus size={18} /></button>
                    )}
                  </div>
                </div>
              )
            })}
            {/* (v42) السلة بتاعة مطعم تاني — بنوضّح للعميل إن اللي قدامه
                من المطعم التاني، وإن إضافة صنف من هنا بتبدأ سلة جديدة
                (addCartItem) بدل ما السلة القديمة تختفي فجأة. */}
            {cartRestaurant && selectedRestaurant && cartRestaurant.id !== selectedRestaurant.id && (
              <p className="muted">🧺 السلة فيها أصناف من {cartRestaurant.name} — أضف صنف من هنا عشان تبدأ طلب جديد من {selectedRestaurant.name}، أو افتح السلة من الشريط العلوي عشان تكمل طلبك.</p>
            )}
          </div>
        </div>
        {cartCount > 0 && (
          <div className="v75-cart-bar">
            <button type="button" onClick={() => { setMenuModalOpen(false); setCartOpen(true) }}>
              <span className="v75-cart-bar-count">{cartCount}</span>
              <span>عرض السلة</span>
              <span className="v75-cart-bar-total">{money(cartFoodTotal)}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  ) : null

  /** شيت تفاصيل الصنف (v75 — تصميم Gemini): صورة بانورامية + الاسم
   *  والسعر والوصف + اختيار الحجم والإضافات (بس لو الصنف عنده
   *  الخيارات دي في البيانات — من غيرها القسم بيختفي خالص) +
   *  شريط سفلي: عداد كمية + «أضف للسلة • السعر». */
  const itemDetailSheet = itemDetail ? (
    <div className="kh-sheet-overlay" onClick={() => setItemDetail(null)}>
      <div className="kh-sheet v75-item-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="v75-item-scroll">
          <div className="v75-item-photo">
            {(() => { const photo = menuItemPhotoSrc(itemDetail); return photo ? <img src={photo} alt={itemDetail.name} /> : <span className="v75-item-photo-ic">🍽️</span> })()}
            <button type="button" className="v75-item-close" onClick={() => setItemDetail(null)} aria-label="إغلاق"><X size={20} /></button>
          </div>
          <div className="v75-item-info">
            <div className="v75-item-title">
              <h1>{itemDetail.name}</h1>
              <span className="v75-item-price">{money(itemDetail.price)}</span>
            </div>
            {(() => { const desc = menuItemDesc(itemDetail); return desc ? <p className="v75-item-desc">{desc}</p> : null })()}
            {(itemDetail.sizes ?? []).length > 0 && (
              <div className="v75-opt-section">
                <div className="v75-opt-head">
                  <h3>اختر الحجم</h3>
                  <span className="v75-opt-required">مطلوب</span>
                </div>
                <div className="v75-opt-list">
                  {(itemDetail.sizes ?? []).map((s) => {
                    const isSelected = detailSizeId === s.id
                    return (
                      <div key={s.id} className={`v75-opt-row${isSelected ? ' selected' : ''}`} onClick={() => setDetailSizeId(s.id)}>
                        <span className="v75-opt-radio">{isSelected ? <span className="v75-opt-dot" /> : null}</span>
                        <span className="v75-opt-name">{s.name}</span>
                        <span className="v75-opt-price">{s.priceAdd > 0 ? `+${money(s.priceAdd)}` : 'مجاني'}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            {(itemDetail.addons ?? []).length > 0 && (
              <div className="v75-opt-section">
                <div className="v75-opt-head">
                  <h3>إضافات على ذوقك</h3>
                  <span className="muted">اختياري</span>
                </div>
                <div className="v75-opt-list">
                  {(itemDetail.addons ?? []).map((a) => {
                    const isChecked = detailAddonIds.includes(a.id)
                    return (
                      <div
                        key={a.id}
                        className={`v75-opt-row${isChecked ? ' selected' : ''}`}
                        onClick={() => setDetailAddonIds(isChecked ? detailAddonIds.filter((x) => x !== a.id) : [...detailAddonIds, a.id])}
                      >
                        <span className={`v75-opt-check${isChecked ? ' checked' : ''}`}>{isChecked ? <Check size={14} /> : null}</span>
                        <span className="v75-opt-name">{a.name}</span>
                        <span className="v75-opt-price gold">+{money(a.price)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="v75-item-foot">
          <div className="v75-qty">
            <button type="button" onClick={() => setDetailQty(Math.max(1, detailQty - 1))} aria-label="ناقص"><Minus size={16} /></button>
            <span>{detailQty}</span>
            <button type="button" className="plus" onClick={() => setDetailQty(detailQty + 1)} aria-label="زائد"><Plus size={16} /></button>
          </div>
          <button
            type="button"
            className="v75-add-btn"
            onClick={() => { addCartItem(itemDetail, { sizeId: detailSizeId, addonIds: detailAddonIds }, detailQty); setItemDetail(null) }}
          >
            <span>أضف للسلة</span>
            <span>{money(detailUnitPrice * detailQty)}</span>
          </button>
        </div>
      </div>
    </div>
  ) : null

  /** درج السلة (v6 — v75: تصميم Gemini) — أصناف بصور مصغرة + عداد
   *  كمية/حذف + «قد يعجبك أيضاً» + ملاحظات إضافية + ملخص الفاتورة
   *  + زر «إتمام الطلب» الكبير. العنوان والكود زي ما هما جوّه. */
  const cartDrawer = cartOpen ? (
    <div className="kh-sheet-overlay" onClick={() => setCartOpen(false)}>
      <div className="kh-sheet v75-cart-sheet v96-cart-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="v75-cart-head">
          <button type="button" className="v75-cart-back" onClick={() => setCartOpen(false)} aria-label="رجوع"><ArrowRight size={18} /></button>
          <div>
            <h1>سلة المشتريات</h1>
            <span>{orderRestaurant ? orderRestaurant.name : 'لسه مخترتش مطعم'}</span>
          </div>
          {cartItems.length > 0 && (
            <button type="button" className="v75-cart-clear" onClick={() => setCart({})}><Trash2 size={13} /> إفراغ السلة</button>
          )}
        </div>
        {cartItems.length === 0 ? (
          <div className="v75-cart-empty">
            <ShoppingBag size={48} />
            <h2>سلتك فاضية حالياً</h2>
            <p>اختار أكلتك المفضلة وابدأ طلبك دلوقتي</p>
            <button type="button" className="btn" onClick={() => setCartOpen(false)}>تصفح المنيو</button>
          </div>
        ) : (
          <>
            <div className="v75-cart-scroll">
              {cartItems.map((i) => (
                <div key={i.lineKey} className="v75-cart-row">
                  {i.photoUrl ? <img src={i.photoUrl} alt={i.name} className="v75-cart-thumb" /> : i.name.includes('كشري') ? <img src={koshary3dImg} alt={i.name} className="v75-cart-thumb" /> : <span className="v75-cart-thumb-ic">🍽️</span>}
                  <div className="v75-cart-row-info">
                    <h3>{i.name}</h3>
                    {i.details ? <p>{i.details}</p> : null}
                    <span className="v75-cart-row-price">{money(i.unitPrice * i.qty)}</span>
                  </div>
                  <div className="v75-qty sm">
                    <button type="button" onClick={() => decCartLine(i.lineKey)} aria-label="ناقص">
                      {i.qty === 1 ? <Trash2 size={13} /> : <Minus size={13} />}
                    </button>
                    <span>{i.qty}</span>
                    <button type="button" className="plus" onClick={() => incCartLine(i.lineKey)} aria-label="زائد"><Plus size={13} /></button>
                  </div>
                </div>
              ))}
              {upsellItems.length > 0 && (
                <div className="v75-upsell">
                  <div className="v75-upsell-head">
                    <Sparkles size={15} />
                    <h3>قد يعجبك أيضاً</h3>
                  </div>
                  <div className="v75-upsell-row">
                    {upsellItems.map((u) => (
                      <div key={u.id} className="v75-upsell-card">
                        <div className="v75-upsell-photo">
                          {(() => { const photo = menuItemPhotoSrc(u); return photo ? <img src={photo} alt={u.name} /> : u.name.includes('كشري') ? <img src={koshary3dImg} alt={u.name} /> : <span className="v75-upsell-photo-ic">🍽️</span> })()}
                        </div>
                        <div className="v75-upsell-info">
                          <h4>{u.name}</h4>
                          <span>{money(u.price)}</span>
                        </div>
                        <button type="button" aria-label="أضف" onClick={() => addCartItem(u)}><Plus size={15} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="v75-notes">
                <label>
                  <MessageSquare size={14} />
                  <span>ملاحظات إضافية للمطعم أو المندوب</span>
                </label>
                <textarea
                  rows={2}
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="مثال: كتر الدقة، بدون بصل، الجرس مش شغال..."
                />
              </div>
              {/* (v85) تفصيلة الحساب — كارت عنوان التوصيل اتشال من السلة:
                  خطوة العنوان بعد «إتمام الطلب» بتجمع العنوان أصلاً. */}
              {totalsCard(cartFoodTotal, restaurantFee, restaurantFeeBlocked ? 'التوصيل: العنوان برّه نطاق التوصيل (أكتر من 15 كم)' : (restaurantFeeInfo ? `التوصيل: ${money(restaurantFeeInfo.fee ?? 0)} (${restaurantFeeInfo.km} كم)` : 'التوصيل: حسب المسافة — هتتحسب من عنوان التوصيل'), promoDiscountNow)}
              {/* (v39) كود الخصم — لأول طلب مطعم */}
              {promoBox()}
            </div>
            <div className="v75-cart-foot">
              <button type="button" className="v75-checkout-btn" onClick={() => requestRestaurantOrder()} disabled={orderBusy || cartItems.length === 0}>
                <span className="v75-checkout-label">{orderBusy ? 'بيتبعت…' : 'إتمام الطلب'} <ChevronLeft size={16} /></span>
                <span className="v75-checkout-total">{restaurantFee != null ? money(promoTotalAfterDiscount(cartFoodTotal, restaurantFee, promoDiscountNow)) : money(cartFoodTotal - promoDiscountNow)}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  ) : null

  /** (v26) شيت العنوان المنظّم — زي شيت طلب المطعم (v22): مسكة من فوق
   *  + حقول كبيرة: الشارع + العمارة + الشقة + الدور + علامة مميزة،
   *  وزرار «حفظ العنوان ✅». بيتفتح لما العميل يحدد وجهة/عنوان توصيل
   *  (خريطة/GPS/اقتراح) أو يدوس «تغيير» على كارت العنوان.
   *  (v34) بيتكتم خالص طول ما شيت عنوان المطعم (v33) مفتوح — الشيتين
   *  كانوا بيتكدسوا فوق بعض بنفس الحقول في شيك-أوت المطعم. */
  const addressSheet = addrDraft && !foodAddrOpen ? (
    <div className="kh-sheet-overlay" onClick={() => setAddrDraft(null)}>
      <div className="kh-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kh-sheet-head">
          <button type="button" className="kh-sheet-close" onClick={() => setAddrDraft(null)} aria-label="إغلاق">✕</button>
          <h3>📍 عنوان الوجهة</h3>
          <p>اكتب العنوان بالتفصيل عشان الكابتن يوصل للباب الصح — زي طلبات</p>
        </div>
        <div className="kh-sheet-body">
          {/* (v49) خريطة الشيت — الدبوس هو مكان العنوان وبيتحفظ معاه.
              قبل كده الشيت مكانش فيه خريطة، والعميل اللي عنوانه المحفوظ
              غلط (زي وسط البلد بدل كفر حكيم) مكانش عنده أي طريقة يصلحه. */}
          <p className="muted">📍 الدبوس هو مكانك — الكابتن هيمشي عليه. دوس على الخريطة أو «موقعي الحالي» لو المكان غلط.</p>
          <MapView
            height="28vh"
            pickup={customerLoc ? { ...customerLoc, label: 'أنت' } : null}
            pickupKind="customer"
            destination={addrSheetPin ? { ...addrSheetPin, label: 'عنوان التوصيل' } : null}
            driver={null}
            pickMode="destination"
            onPick={(lat, lng) => setAddrSheetPin({ lat, lng })}
          />
          <div className="row">
            <button type="button" className="btn small" onClick={() => { navigator.geolocation?.getCurrentPosition((pos) => setAddrSheetPin({ lat: pos.coords.latitude, lng: pos.coords.longitude }), () => showNotice('مش قادر أوصل للـ GPS — حدد الدبوس على الخريطة.'), { enableHighAccuracy: true }) }}>
              <IconPin /> موقعي الحالي
            </button>
            {addrSheetPin ? <span className="muted">✅ الدبوس متحدد</span> : <span className="warn">⚠️ لازم تحدد الدبوس على الخريطة الأول</span>}
          </div>
          <div>
            <label>العنوان / الشارع *</label>
            <input placeholder="مثال: الشيخ زايد، الحي ال16، المجاورة ال2" value={addrDraft.street} onChange={(e) => setAddrDraft({ ...addrDraft, street: e.target.value })} />
          </div>
          <div className="kh-addr-grid">
            <div>
              <label>رقم العمارة</label>
              <input placeholder="مثال: 160" value={addrDraft.building} onChange={(e) => setAddrDraft({ ...addrDraft, building: e.target.value })} />
            </div>
            <div>
              <label>رقم الشقة</label>
              <input placeholder="مثال: 101" value={addrDraft.apartment} onChange={(e) => setAddrDraft({ ...addrDraft, apartment: e.target.value })} />
            </div>
            <div>
              <label>الدور</label>
              <input placeholder="مثال: الدور الأرضي" value={addrDraft.floor} onChange={(e) => setAddrDraft({ ...addrDraft, floor: e.target.value })} />
            </div>
            <div>
              <label>علامة مميزة (اختياري)</label>
              <input placeholder="جنب إيه؟ مثال: أمام مزار مول" value={addrDraft.landmark} onChange={(e) => setAddrDraft({ ...addrDraft, landmark: e.target.value })} />
            </div>
          </div>
          <p className="muted">العنوان ده هيتحفظ وهيتعبى تلقائياً في طلباتك الجاية — وتقدر تغيّره في أي وقت من «تغيير».</p>
        </div>
        <div className="kh-sheet-foot">
          <button className="btn big" onClick={saveAddressSheet}>حفظ العنوان ✅</button>
        </div>
      </div>
    </div>
  ) : null

  /** (v85) شيت تحديد المكان من الهيدر — خريطة بس: دبوس + «موقعي الحالي»،
   *  من غير أي حقول عنوان (لا شارع ولا عمارة ولا شقة ولا دور). التأكيد
   *  بيثبّت الدبوس كوجهة/عنوان توصيل فالمطاعم بتتفلتر عليه؛ التفاصيل
   *  الكاملة بتتطلب بس في خطوات تنفيذ الطلب. */
  const homePinSheet = homePinOpen ? (
    <div className="kh-sheet-overlay" onClick={() => setHomePinOpen(false)}>
      <div className="kh-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kh-sheet-head">
          <button type="button" className="kh-sheet-close" onClick={() => setHomePinOpen(false)} aria-label="إغلاق">✕</button>
          <h3>📍 حدّد مكانك</h3>
          <p>دوس على الخريطة أو «موقعي الحالي» — المطاعم اللي هتظهر هتبقى حسب المكان ده.</p>
        </div>
        <div className="kh-sheet-body">
          <p className="muted">📍 الدبوس هو مكانك — الكابتن هيمشي عليه. دوس على الخريطة أو «موقعي الحالي» لو المكان غلط.</p>
          <MapView
            height="28vh"
            pickup={customerLoc ? { ...customerLoc, label: 'أنت' } : null}
            pickupKind="customer"
            destination={homePin ? { ...homePin, label: 'عنوان التوصيل' } : null}
            driver={null}
            pickMode="destination"
            onPick={(lat, lng) => setHomePin({ lat, lng })}
          />
          <div className="row">
            <button type="button" className="btn small" onClick={() => { navigator.geolocation?.getCurrentPosition((pos) => setHomePin({ lat: pos.coords.latitude, lng: pos.coords.longitude }), () => showNotice('مش قادر أوصل للـ GPS — حدد الدبوس على الخريطة.'), { enableHighAccuracy: true }) }}>
              <IconPin /> موقعي الحالي
            </button>
            {homePin ? <span className="muted">✅ الدبوس متحدد</span> : <span className="warn">⚠️ لازم تحدد الدبوس على الخريطة الأول</span>}
          </div>
        </div>
        <div className="kh-sheet-foot">
          <button className="btn big" disabled={!homePin} onClick={() => { if (!homePin) return; setDestination({ ...homePin, label: 'نقطة محددة على الخريطة' }); setDestLabel(''); setHomePinOpen(false); showNotice('تمام — حددنا مكانك ✅') }}>تأكيد المكان ✅</button>
        </div>
      </div>
    </div>
  ) : null

  /** حفظ مسودة موقع مطعم (v12) — من محرر الموقع في «مطعمي» أو لوحة الإدارة */
  async function saveRestaurantLoc(r: Restaurant, key: string) {
    const draft = locDraft[key]
    if (!draft) return
    const updated = { ...r, lat: draft.lat, lng: draft.lng }
    update({ restaurants: state.restaurants.map((x) => (x.id === r.id ? updated : x)) })
    await saveRestaurant(updated)
    setLocDraft((d) => { const n = { ...d }; delete n[key]; return n })
    setLocPicking((p) => ({ ...p, [key]: false }))
    showNotice(`موقع ${r.name} اتحفظ ✅ — الكابتن هيشوفه في طلبات التوصيل مع زرار الاتجاهات.`)
  }

  /** مسح موقع مطعم محفوظ (v12) */
  async function clearRestaurantLoc(r: Restaurant, key: string) {
    const updated = { ...r, lat: null, lng: null }
    update({ restaurants: state.restaurants.map((x) => (x.id === r.id ? updated : x)) })
    await saveRestaurant(updated)
    setLocDraft((d) => { const n = { ...d }; delete n[key]; return n })
    showNotice('موقع المطعم اتمسح.')
  }

  /** رفع صورة المطعم (v12) — Data URL مضغوطة زي باقي صور التطبيق */
  async function uploadRestaurantPhoto(r: Restaurant, file: File) {
    let url: string
    try {
      url = await uploadImageAsDataUrl(file)
    } catch (e) {
      showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز الصورة.')
      return
    }
    const updated = { ...r, photoUrl: url }
    update({ restaurants: state.restaurants.map((x) => (x.id === r.id ? updated : x)) })
    await saveRestaurant(updated)
    showNotice('صورة المطعم اتحفظت ✅')
  }

  /** رفع صورة صنف في المنيو (v12) */
  async function uploadMenuItemPhoto(m: MenuItem, file: File) {
    let url: string
    try {
      url = await uploadImageAsDataUrl(file)
    } catch (e) {
      showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز الصورة.')
      return
    }
    const updated = { ...m, photoUrl: url }
    update({ menuItems: state.menuItems.map((x) => (x.id === m.id ? updated : x)) })
    await saveMenuItem(updated)
    showNotice(`صورة «${m.name}» اتحفظت ✅`)
  }

  /** إضافة صنف للمنيو (v12) — مع صورة اختيارية من الملف المختار */
  async function addMenuItem(r: Restaurant) {
    if (!newMenuName.trim() || !newMenuPrice) return
    let photoUrl: string | null = null
    if (newMenuPhotoFile) {
      try {
        photoUrl = await uploadImageAsDataUrl(newMenuPhotoFile)
      } catch (e) {
        showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز الصورة.')
        return
      }
    }
    const item: MenuItem = { id: `M-${Date.now()}`, restaurantId: r.id, name: newMenuName.trim(), price: parseInt(newMenuPrice, 10), description: '', photoUrl, available: true }
    update({ menuItems: [...state.menuItems, item] })
    void saveMenuItem(item)
    setNewMenuName('')
    setNewMenuPrice('')
    setNewMenuPhotoFile(null)
    showNotice(`الصنف ${item.name} اتضاف للمنيو.`)
  }

  // (v34) حارس زرار فتح/قفل المطعم + التبديل نفسه — قبل كده مكنش
  // فيه حالة فتح/قفل أصلاً، والشارة «استقبال الطلبات متصل» كانت
  // ثابتة على طول حتى لو المطعم مقفول.
  const [restaurantAcceptBusy, setRestaurantAcceptBusy] = useState<string | null>(null)
  async function toggleRestaurantAccepting(r: Restaurant) {
    if (restaurantAcceptBusy) return
    const next = r.acceptingOrders === false
    setRestaurantAcceptBusy(r.id)
    try {
      await saveDoc('restaurants', r.id, { acceptingOrders: next })
      update({ restaurants: state.restaurants.map((x) => (x.id === r.id ? { ...x, acceptingOrders: next } : x)) })
      showNotice(next ? 'المطعم اتفتح وبيستقبل طلبات ✅' : 'المطعم اتقفل مؤقتاً ⏸️ — العملاء مش هيقدروا يطلبوا دلوقتي.')
    } finally {
      setRestaurantAcceptBusy(null)
    }
  }

  /** واجهة صاحب المطعم — منيوه + الطلبات اللي وصلت مطعمه */
  const restaurantView = (
    <div className="card">
      <div className="kh-rest-head">
        <div>
          <span className="lbl">إدارة المطاعم</span>
          <b>{myRestaurants[0]?.name ?? 'مطعمك'} 🍽️</b>
        </div>
        <span className="kh-pill">{myRestaurants[0]?.acceptingOrders === false ? '⏸️ مقفول مؤقتاً' : '🟢 استقبال الطلبات متصل'}</span>
      </div>
      {myRestaurants.length === 0 && <p className="muted">أنت مش مسجل كصاحب مطعم — الأدمن يضيف مطعمك برقمك من لوحة الإدارة.</p>}
      {myRestaurants.map((r) => {
        const myMenu = state.menuItems.filter((m) => m.restaurantId === r.id)
        const myOrders = state.restaurantOrders.filter((o) => o.restaurantId === r.id).sort((a, b) => b.createdAt - a.createdAt)
        return (
          <div key={r.id}>
            <h3>{r.name} — {r.address}</h3>
            <div className="row">
              <span className="kh-pill">{r.acceptingOrders === false ? '⏸️ مقفول مؤقتاً — العملاء مش هيقدروا يطلبوا' : '🟢 مفتوح — بيستقبل طلبات'}</span>
              <button type="button" className="btn small soft" disabled={restaurantAcceptBusy === r.id} onClick={() => void toggleRestaurantAccepting(r)}>{restaurantAcceptBusy === r.id ? 'بيتغير…' : r.acceptingOrders === false ? 'افتح المطعم' : 'اقفل المطعم مؤقتاً'}</button>
            </div>
            <p className="muted">عمولة التطبيق من كل طلب: {Math.round(r.commissionRate * 100)}% من سعر الأكل — الدفع كاش عند الاستلام.</p>
            {r.photoUrl ? <img src={r.photoUrl} alt={r.name} className="kh-rest-photo" /> : null}
            <div className="row">
              <PhotoPicker onFail={showNotice} onPick={(f) => void uploadRestaurantPhoto(r, f)} label={r.photoUrl ? 'تغيير صورة المطعم' : 'صورة المطعم'} />
            </div>
            <div className="kh-sec-head"><h3>📍 موقع المطعم</h3></div>
            <p className="muted">الموقع ده اللي كابتن التوصيل هيشوفه في طلبات التوصيل مع زرار «اتجه للمطعم» — حدده وانت واقف في المطعم أو دوس على الخريطة.</p>
            <RestaurantLocationEditor
              restaurant={r}
              draft={locDraft[r.id] ?? null}
              picking={!!locPicking[r.id]}
              onDraft={(loc) => setLocDraft((d) => ({ ...d, [r.id]: loc }))}
              onPicking={(v) => setLocPicking((p) => ({ ...p, [r.id]: v }))}
              onGpsError={() => showNotice('مش قادر أوصل للـ GPS — حدد النقطة على الخريطة.')}
              onSave={() => void saveRestaurantLoc(r, r.id)}
              onClear={() => void clearRestaurantLoc(r, r.id)}
            />
            <div className="kh-sec-head"><h3>المنيو</h3></div>
            {myMenu.length === 0 && <p className="muted">لسه مضفتش أصناف.</p>}
            {myMenu.map((m) => (
              <div key={m.id} className="kh-menu-item">
                {m.photoUrl ? <img src={m.photoUrl} alt={m.name} className="kh-dish-thumb" /> : null}
                <div className="info"><b>{m.name}</b><span className="price">{money(m.price)}</span> — {m.available ? 'متاح ✅' : 'مخفي'}</div>
                <PhotoPicker onFail={showNotice} onPick={(f) => void uploadMenuItemPhoto(m, f)} label="صورة" />
                <button className="btn small" onClick={() => void saveMenuItem({ ...m, available: !m.available })}>{m.available ? 'إخفاء' : 'إظهار'}</button>
              </div>
            ))}
            <div className="grid">
              <input placeholder="اسم الصنف" value={newMenuName} onChange={(e) => setNewMenuName(e.target.value)} />
              <input placeholder="السعر (جنيه)" inputMode="numeric" value={newMenuPrice} onChange={(e) => setNewMenuPrice(e.target.value.replace(/[^0-9]/g, ''))} />
            </div>
            <div className="row">
              <PhotoPicker onFail={showNotice} onPick={setNewMenuPhotoFile} label="صورة الصنف (اختياري)" />
              {newMenuPhotoFile ? <span className="muted">📷 {newMenuPhotoFile.name}</span> : null}
            </div>
            <button
              className="btn"
              disabled={!newMenuName.trim() || !newMenuPrice}
              onClick={() => void addMenuItem(r)}
            >
              أضف صنف للمنيو
            </button>
            <div className="kh-sec-head"><h3>الطلبات الواصلة</h3></div>
            {myOrders.length === 0 && <p className="muted">لسه مفيش طلبات.</p>}
            {/* (v73) كارت الطلب الموحّد — نفس المكوّن في الأربع أماكن. */}
            {myOrders.map((o) => (
              <OrderCard
                key={o.id}
                o={o}
                view="restaurant"
                extraLine={(
                  <>
                    {o.returnRequired && !o.returnedAt && <div className="muted">↩️ الطلب هيرجع لك — رجّع للكابتن <b>{money(returnAmountFor(o))}</b></div>}
                    {o.returnRequired && o.returnedAt && <div className="muted">↩️ الطلب اترجّع ✅</div>}
                    {o.note ? <div className="muted">ملاحظات: {o.note}</div> : null}
                  </>
                )}
                actions={(
                  <>
                    {/* (v19) مفيش تأكيد — الطلب بيتجهز من أول ثانية، وزرار المطعم
                        الوحيد قبل التسليم هو «جاهز». الطلبات القديمة بحالة
                        'new'/'confirmed' بيتعاملوا زي 'preparing' بالظبط. */}
                    {(o.status === 'new' || o.status === 'confirmed' || o.status === 'preparing') && <button className="btn" onClick={() => void updateRestaurantOrder(o.id, { status: 'ready' })}>جاهز للتوصيل 🏍️</button>}
                    {o.status !== 'cancelled' && o.status !== 'delivered' && <button className="btn danger" onClick={() => void updateRestaurantOrder(o.id, { status: 'cancelled' })}>إلغاء</button>}
                  </>
                )}
              />
            ))}
          </div>
        )
      })}
    </div>
  )

  // طلبات العميل: كل طلباته بحالتها وأوقاتها (v10: كروت طلبات موحّدة زي كروت المطاعم في الرئيسية)
  const passengerTripsView = (
    <div className="card v78-page v78-orders">
      <div className="v79-orders-head">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <h2>طلباتي</h2>
          <span className="v79-count-pill">{myPassengerRides.length + state.restaurantOrders.filter((o) => state.passenger && o.customerPhone === state.passenger.phone).length} طلب</span>
        </div>
        <div className="v79-filter-tabs">
          {([['all', 'الكل'], ['active', 'الحالية'], ['cancelled', 'الملغاة']] as const).map(([id, label]) => (
            <button key={id} type="button" className={v79OrdersFilter === id ? 'active' : ''} onClick={() => setV79OrdersFilter(id)}>{label}</button>
          ))}
        </div>
      </div>
      {v79OrdersFilter === 'all' && myPassengerRides.length === 0 && state.restaurantOrders.filter((o) => state.passenger && o.customerPhone === state.passenger.phone).length === 0 && <p>لسه معملتش أي طلبات.</p>}
      <div className="kh-sec-head"><h3>🍽️ طلبات المطاعم</h3></div>
      {state.restaurantOrders.filter((o) => state.passenger && o.customerPhone === state.passenger.phone && (v79OrdersFilter === 'all' || (v79OrdersFilter === 'cancelled' ? o.status === 'cancelled' : o.status !== 'cancelled'))).length === 0 && <p className="muted">{v79OrdersFilter === 'all' ? 'لسه معملتش أي طلبات أكل.' : 'لا توجد طلبات أكل في هذا التبويب.'}</p>}
      {state.restaurantOrders.filter((o) => state.passenger && o.customerPhone === state.passenger.phone && (v79OrdersFilter === 'all' || (v79OrdersFilter === 'cancelled' ? o.status === 'cancelled' : o.status !== 'cancelled'))).sort((a, b) => b.createdAt - a.createdAt).map((o) => {
        // (v34) الكارت بيتفتح لتفاصيل/تتبع الطلب — قبل كده الضغط عليه
        // مكنش بيعمل حاجة خالص، ومفيش كود شباك للعميل.
        const expanded = expandedCustomerOrderId === o.id
        // (v79) مراحل الطلب من الحالة الحقيقية: تم الاستلام ← قيد
        // التجهيز ← في الطريق ← مكتمل؛ والملغي حالة حمرا خاصة.
        const v79StageIndex = o.status === 'new' ? 0 : o.status === 'confirmed' || o.status === 'preparing' ? 1 : o.status === 'ready' || o.status === 'picked_up' ? 2 : o.status === 'delivered' ? 3 : -1
        // (v96) الكابتن المسند (لو فيه) — للخريطة الحية وسطر الكابتن.
        const orderCourier = o.driverCode ? state.drivers.find((d) => d.code === o.driverCode) ?? null : null
        return (
        <OrderCard
          key={o.id}
          o={o}
          view="customer"
          // (v96) الخط الزمني المرقّم (بيتجهز ← الكابتن في الطريق ← تم
          // التوصيل) بيترسم جوّه OrderCard نفسه — مفيش timeline prop
          // هنا عشان ميتكررش مرتين زي ما كان المصغّر القديم بيعمل.
          onClick={(e) => { if ((e.target as HTMLElement).closest('a,button')) return; setExpandedCustomerOrderId(expanded ? null : o.id) }}
          expanded={expanded}
          onToggleExpand={() => setExpandedCustomerOrderId(expanded ? null : o.id)}
          details={(
            <div className="v79-detail-box" onClick={(e) => e.stopPropagation()}>
              {/* (v96) خريطة التتبع الحي حسب رسم 3D (شاشة 3) — بتظهر بس
                  والطلب شغال وللمطعم والعميل إحداثيات. */}
              <CustomerOrderTrackingMap o={o} restaurant={restaurantForOrder(o)} courier={orderCourier} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <b style={{ fontSize: 12 }}>مراحل الطلب</b>
                {o.status === 'cancelled' && <span style={{ fontSize: 11, fontWeight: 800, color: '#DC2626' }}>الطلب ملغى</span>}
              </div>
              <div className="v79-stage-bar">
                {['تم الاستلام', 'قيد التجهيز', 'في الطريق', 'مكتمل'].map((label, idx) => (
                  // (v96) اللي عدّى أخضر، والحالية دهبية — زي رسم 3D.
                  <div key={label} className={`v79-stage${o.status === 'cancelled' ? ' cancel' : idx < v79StageIndex ? ' done' : idx === v79StageIndex ? ' on' : ''}`}>
                    <div className="v79-stage-fill" />
                    <div className="v79-stage-lbl">{label}</div>
                  </div>
                ))}
              </div>
              {/* (v96) ملخص الأصناف زي رسم 3D — صورة الطبق (كشري بس لو
                  الطلب فيه كشري) + عدد الأصناف والكميات. */}
              <div className="v96-bowl-row">
                {o.items.some((i) => i.name.includes('كشري')) && <img src={koshary3dImg} alt="كشري" />}
                <b>{o.items.length} صنف: {o.items.map((i) => `${i.name} × ${i.qty}`).join('، ')}</b>
              </div>
              <table className="v79-items-table">
                <thead>
                  <tr><th>الصنف</th><th style={{ textAlign: 'center' }}>الكمية</th><th style={{ textAlign: 'left' }}>السعر</th></tr>
                </thead>
                <tbody>
                  {o.items.map((i, idx) => (
                    <tr key={idx}>
                      <td>{i.name}</td>
                      <td className="num">{i.qty}</td>
                      <td className="price">{money(i.price * i.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="v79-detail-total"><span>الإجمالي</span><b>{money(orderCustomerTotal(o))}</b></div>
              {/* (v96) سطر الكابتن حسب رسم 3D — الاسم + المركبة واللوحة +
                  زرار الاتصال. */}
              {o.driverName ? (
                <div className="v96-captain-row">
                  <span className="v96-captain-ic">🏍️</span>
                  <div className="v96-captain-info">
                    <div>الكابتن: {displayDriverName({ name: o.driverName, phone: o.driverPhone })}</div>
                    <div className="muted">{orderCourier ? VEHICLE_LABELS[orderCourier.vehicleType] : 'موتوسيكل 🏍️'}{orderCourier?.plate ? ` (${orderCourier.plate})` : ''}</div>
                  </div>
                  {o.driverPhone && <a className="v96-call-btn" href={`tel:${o.driverPhone}`}>📞 اتصل بالكابتن</a>}
                </div>
              ) : null}
              <div className="muted" style={{ marginTop: 8 }}>اتبعت: {fmtDate(o.createdAt)} — {fmtTime(o.createdAt)}</div>
              {!o.driverName && ['new', 'confirmed', 'preparing', 'ready'].includes(o.status) && <div className="muted">لسه متسندش لكابتن — أول ما يتسند هيظهر هنا.</div>}
              {/* (v96) مفيش زرار «إلغاء الطلب» هنا خالص — الإلغاء من الدعم
                  بس، وزرار «كلم الدعم 🎧» موجود تحت الكارت دايماً. */}
            </div>
          )}
          actions={(
            <>
              {/* (v28) شات الطلب مع الكابتن — بيظهر بس والطلب شغال وليه كابتن */}
              {o.driverCode && ['new', 'confirmed', 'preparing', 'ready', 'picked_up'].includes(o.status) && (
                <button type="button" className="btn small" style={{ position: 'relative', marginTop: 6 }} onClick={(e) => { e.stopPropagation(); openOrderChatForRestaurant(o) }}>💬 كلم الكابتن{orderChatBadge(orderChatThreadId('restaurant', o.id), 'customer')}</button>
              )}
              {/* (v66) زرار دعم الطلب — ظاهر على الكارت دايماً من غير ما
                  يتفتح، بيفتح خيط دعم الطلب ده من غير ما يعمل بلاغ جديد.
                  نفس نمط «كلم الدعم 🎧» في مسار الإلغاء ونافذة التسليم. */}
              <button type="button" className="btn small soft" style={{ marginTop: 6, marginInlineStart: 6 }} onClick={(e) => { e.stopPropagation(); setSupportChatOrder(supportOrderItemForRestaurantOrder(o)); supportMenuPresetRef.current = true; setSupportMenu({ view: 'chat' }); setRole('support') }}>كلم الدعم 🎧</button>
            </>
          )}
        />
        )
      })}
      <div className="kh-sec-head"><h3>🚗 مشاويري</h3></div>
      {myPassengerRides.filter((r) => v79OrdersFilter === 'all' || (v79OrdersFilter === 'cancelled' ? r.status === 'cancelled' : r.status !== 'cancelled')).length === 0 && <p className="muted">{v79OrdersFilter === 'all' ? 'لسه معملتش أي مشاوير.' : 'لا توجد مشاوير في هذا التبويب.'}</p>}
      {myPassengerRides.filter((r) => v79OrdersFilter === 'all' || (v79OrdersFilter === 'cancelled' ? r.status === 'cancelled' : r.status !== 'cancelled')).map((r) => (
        <div key={r.orderNo} className="kh-order-card">
          {/* (v38) مركبة المشوار نفسه لو متسجلة، وإلا نوع الخدمة —
              قبل كده كانت من نوع الخدمة بس. */}
          <span className="kh-ord-ic">{rideIconFor(r)}</span>
          <div className="kh-ord-info">
            <div className="kh-ord-top"><b>{r.orderNo}</b><span className="kh-ord-price">{money(r.fare)}</span></div>
            <span className={`kh-status${r.status === 'completed' ? ' green' : r.status === 'cancelled' ? ' red' : ''}`}>{r.status === 'matched' || r.status === 'driver_arrived' || r.status === 'on_trip' ? driverTitle({ name: r.driverName, phone: r.driverPhone }) : rideStatusLabel(r.status)}</span>
            {/* (v79) خط زمني مصغّر من حالة المشوار الحقيقية */}
            <div className="v79-mini-timeline">
              {['الطلب', 'التجهيز', 'التوصيل'].map((step, idx) => {
                const stepIdx = r.status === 'cancelled' ? -1 : r.status === 'searching' ? 0 : r.status === 'matched' || r.status === 'driver_arrived' ? 1 : 2
                return (
                  <span key={step} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className={`v79-tl-dot${r.status === 'cancelled' && idx === 0 ? ' cancel' : idx <= stepIdx ? ' on' : ''}`} />
                    <span className={`v79-tl-lbl${r.status !== 'cancelled' && idx <= stepIdx ? ' on' : ''}`}>{step}</span>
                    {idx < 2 && <span className="v79-tl-line" />}
                  </span>
                )
              })}
            </div>
            {/* (v28) شات الطلب مع الكابتن — بيظهر بس والرحلة شغالة وليها كابتن */}
            {r.driverCode && ['matched', 'driver_arrived', 'on_trip'].includes(r.status) && (
              <button type="button" className="btn small" style={{ position: 'relative', marginTop: 6 }} onClick={() => openOrderChatForRide(r)}>💬 كلم الكابتن{orderChatBadge(orderChatThreadId('ride', r.orderNo), 'customer')}</button>
            )}
            {/* (v66) زرار دعم المشوار — بيفتح خيط دعم المشوار ده من غير بلاغ جديد. */}
            <button type="button" className="btn small soft" style={{ marginTop: 6, marginInlineStart: 6 }} onClick={() => { setSupportChatOrder(supportOrderItemForRide(r)); supportMenuPresetRef.current = true; setSupportMenu({ view: 'chat' }); setRole('support') }}>كلم الدعم 🎧</button>
            <div className="muted">من: {r.pickup.label} — إلى: {r.destination.label}</div>
            {/* (v26) تفاصيل عنوان الوجهة */}
            {rideDestLine(r) ? <div className="muted">{rideDestLine(r)}</div> : null}
            {rideTimes(r)}
            {r.status === 'cancelled' && r.cancelReason && <p className="muted">سبب الإلغاء: {r.cancelReason}</p>}
            {r.status === 'completed' && r.passengerRatingForDriver === null && (
              <div>
                <p>قيّم الكابتن بعد الرحلة:</p>
                {stars(rateDriver, (n) => { setRateDriver(n); submitRating(r.orderNo, 'passenger', n) })}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )

  // الشريط العلوي للعميل (v80) — زي طلبات: صف عنوان التوصيل + أزرار
  // (سلة/دعم/ملف) دائرية بأيقونات lucide، بهوية اطلبنا الكحلي/الدهبي.
  // على الرئيسية بيلتحم مع الهيرو الكحلي تحته من غير فاصل (v79-topbar-merged).
  const passengerHeader = (
    <header className={`kh-topbar v78-topbar v79-topbar${role === 'passenger' && custTab === 'home' && !activeRide ? ' v79-topbar-merged' : ''}`}>
      <div className="v79-topbar-row">
        <button type="button" className="v79-addr-btn" onClick={detectHomeLocation} aria-label="عنوان التوصيل">
          <MapPin size={16} />
          {(() => {
            const saved = state.passenger?.savedAddress
            // (v85) لافتة الهيدر من العنوان المحفوظ، وإلا من الدبوس
            // المتحدد (GPS/خريطة) — زي قايمة المطاعم.
            const label = saved ? savedAddressLabel(saved) : (destination ? cleanAddressLabel(destination.label) : (pickup && pickup.label && pickup.label !== 'موقعي الحالي' ? pickup.label : null))
            return label ? (<><span className="v79-addr-label">التوصيل إلى</span><span className="v79-addr-value">{label}</span></>) : (<span className="v79-addr-value">حدّد عنوان التوصيل</span>)
          })()}
          <ChevronDown size={15} />
        </button>
        <div className="kh-topbar-actions">
          {myRestaurants.length > 0 && <button type="button" className="kh-icon-btn" onClick={() => setRole('restaurant')} aria-label="مطعمي"><Store size={18} /></button>}
          <button type="button" className="kh-icon-btn" onClick={() => setRole('support')} aria-label="الدعم"><MessageSquare size={18} />{hasSupportReply ? <span className="v78-dot-badge" aria-hidden="true" /> : null}</button>
          <button type="button" className="kh-icon-btn" onClick={() => setRole('profile')} aria-label="الملف الشخصي"><User size={18} /></button>
          <button type="button" className="kh-icon-btn amber" onClick={() => setCartOpen(true)} aria-label="السلة"><ShoppingBasket size={18} />{cartCount > 0 && <span className="kh-cart-badge">{cartCount}</span>}</button>
        </div>
      </div>
    </header>
  )

  // (v10) شريط التنقل السفلي — نفس شريط الرئيسية بالظبط، مشترك بين
  // الرئيسية وكل صفحات العميل التانية (طلباتي/الدعم/الملف الشخصي/مطعمي)
  // بدل صف التبويبات المنسوخ من ind toktok — الأيقونات في الشريط العلوي
  // هي اللي بتودي للدعم والملف الشخصي، زي الرئيسية.
  // (v80) كحلي/دهبي بأيقونات lucide زي شريط الكابتن — بدل الإيموجي.
  const passengerBottomNav = (
    <nav className="kh-bottomnav dark v78-nav v79-nav">
      <button type="button" className={role === 'passenger' && custTab === 'home' ? 'active' : ''} onClick={() => { setRole('passenger'); setCustTab('home') }}><span className="kh-nav-ic"><Home size={19} /></span><span>الرئيسية</span></button>
      <button type="button" className={role === 'passenger' && custTab === 'rides' ? 'active' : ''} onClick={() => { setRole('passenger'); if (serviceKind === 'delivery' || serviceKind === 'restaurant') setServiceKind('ride_tuktuk'); setCustTab('rides') }}><span className="kh-nav-ic"><Bike size={19} /></span><span>مشوار</span></button>
      <button type="button" className={role === 'passenger' && custTab === 'food' ? 'active' : ''} onClick={() => { setRole('passenger'); setCustTab('food') }}><span className="kh-nav-ic"><UtensilsCrossed size={19} /></span><span>مطاعم</span></button>
      <button type="button" className={role === 'passenger' && custTab === 'errand' ? 'active' : ''} onClick={() => { setRole('passenger'); setServiceKind('delivery'); setCustTab('errand') }}><span className="kh-nav-ic"><Package size={19} /></span><span>طلب خاص</span></button>
      <button type="button" className={role === 'myRequests' ? 'active' : ''} onClick={() => setRole('myRequests')}><span className="kh-nav-ic"><Clock size={19} /></span><span>طلباتي</span></button>
    </nav>
  )

  // (v10) شريط التنقل السفلي للسواق — نفس لغة الرئيسية بس على الغامق
  // (v87) تنقّل المندوب السفلي حسب رسم جيمناي (شاشات 09–13): لوحة العمل/
  // الأوردرات/المستحقات/الملف الشخصي. الدعم لسه موجود من سماعة 🎧 فوق
  // الخريطة ومن قايمة ☰ — مفيش وظيفة اتحذفت.
  const driverBottomNav = (
    <nav className="v87-nav v91-nav" aria-label="تنقّل المندوب">
      <button type="button" className={role === 'driver' ? 'active' : ''} onClick={() => setRole('driver')}><LayoutGrid size={19} /><span>لوحة العمل</span></button>
      <button type="button" className={role === 'trips' ? 'active' : ''} onClick={() => setRole('trips')}><TrendingUp size={19} /><span>رحلاتي</span></button>
      <button type="button" className={role === 'wallet' ? 'active' : ''} onClick={() => setRole('wallet')}><Wallet size={19} /><span>مستحقاتي</span></button>
      <button type="button" className={role === 'profile' ? 'active' : ''} onClick={() => setRole('profile')}><User size={19} /><span>الملف الشخصي</span></button>
    </nav>
  )

  // (v91) شاشة تنبيهات الكابتن حسب رسم جيمناي (شاشة 11): تنبيهات
  // النظام غير المحلولة الخاصة بالكابتن نفسه (myAlerts)، الأحدث
  // أولاً — من غير دور جديد، بتتفتح من قايمة ☰، والشريط السفلي
  // نسخة من شريط المندوب بيقفل الشاشة ويروح للوجهة.
  const driverAlertsView = driverAlertsOpen ? (
    <div className="v91-alerts-overlay">
      <div className="v91-alerts-inner">
        {driverHeader('تنبيهات الكابتن')}
        <div className="v91-page-title">التنبيهات والإشعارات العاجلة للنظام</div>
        {/* (v94) كروت التنبيه حسب رسم جيمناي المفصل (شاشة 11) + كارت
            «عطل في المركبة» الدائم للإبلاغ — بيظهر دايماً لو مفيش
            تنبيه عطل مفتوح أصلاً. */}
        {myAlerts.map((a) => {
          const crit = a.kind === 'locationOff'
          const title = a.kind === 'locationOff'
            ? '🛰️ تنبيه: الـ GPS مقفول'
            : a.kind === 'latePickup' || a.kind === 'lateDeliver' || a.kind === 'lateConfirm'
              ? '⏱️ متأخر عن مهلة المرحلة'
              : a.kind === 'vanished' || a.kind === 'noMove' || a.kind === 'idle'
                ? '⚠️ حالة خمول: المندوب اختفى'
                : a.kind === 'breakdown'
                  ? '🔧 عطل في المركبة'
                  : a.message
          const cardCls = a.kind === 'breakdown' ? 'info' : crit ? 'crit' : ''
          return (
            <div key={a.id} className={`v91-alert-card ${cardCls}`}>
              <div className={`v91-alert-title${crit ? ' crit' : ''}`}>{title}</div>
              <div className="v91-alert-desc">{a.message}</div>
              <div className="v91-alert-meta">
                <span className={`v91-alert-sev ${crit ? 'crit' : 'warn'}`}>{crit ? '🔴 حرج' : '⚠️ تنبيه'}</span>
                <span>منذ {fmtElapsed(nowTick - a.createdAt)}</span>
                {a.kind === 'locationOff' && (
                  <button type="button" className="v91-alert-act" onClick={() => void refreshDriverLocation()}>تفعيل الـ GPS الآن →</button>
                )}
                {a.kind === 'breakdown' && (
                  <button type="button" className="v91-alert-act" onClick={() => { if (myActiveRestaurantOrder) void reportBreakdown(myActiveRestaurantOrder); else showNotice('مفيش أوردر نشط معاك دلوقتي — كلّم الدعم لو المكنة عطلانة 🛠️') }}>إبلاغ عن عطل المركبة →</button>
                )}
              </div>
            </div>
          )
        })}
        {!myAlerts.some((a) => a.kind === 'breakdown') && (
          <div className="v91-alert-card info">
            <div className="v91-alert-title">🔧 عطل في المركبة</div>
            <div className="v91-alert-desc">في حال حدوث عطل في الموتوسيكل أو التوكتوك، يرجى الإبلاغ فوراً لإيقاف الأوردرات مؤقتاً.</div>
            <div className="v91-alert-meta">
              <button type="button" className="v91-alert-act" onClick={() => { if (myActiveRestaurantOrder) void reportBreakdown(myActiveRestaurantOrder); else showNotice('مفيش أوردر نشط معاك دلوقتي — كلّم الدعم لو المكنة عطلانة 🛠️') }}>إبلاغ عن عطل المركبة →</button>
            </div>
          </div>
        )}
        <div className="v91-alerts-foot">
          <button type="button" className="v91-gold-btn" onClick={() => void refreshDriverLocation()}>✓ تحديث وتأكيد التواجد</button>
          {supportPhones[0] ? (
            <a className="v91-outline-btn" href={`tel:${supportPhones[0]}`}>📞 اتصال بالدعم الفني والمتابعة</a>
          ) : (
            <button type="button" className="v91-outline-btn" onClick={() => { setDriverAlertsOpen(false); setRole('support') }}>📞 اتصال بالدعم الفني والمتابعة</button>
          )}
        </div>
      </div>
      <nav className="v87-nav v91-nav" aria-label="تنقّل المندوب">
        <button type="button" className="active" onClick={() => { setDriverAlertsOpen(false); setRole('driver') }}><LayoutGrid size={19} /><span>لوحة العمل</span></button>
        <button type="button" onClick={() => { setDriverAlertsOpen(false); setRole('trips') }}><TrendingUp size={19} /><span>رحلاتي</span></button>
        <button type="button" onClick={() => { setDriverAlertsOpen(false); setRole('wallet') }}><Wallet size={19} /><span>مستحقاتي</span></button>
        <button type="button" onClick={() => { setDriverAlertsOpen(false); setRole('profile') }}><User size={19} /><span>الملف الشخصي</span></button>
      </nav>
    </div>
  ) : null

  // نموذج التسجيل برقم التليفون — مشترك بين الرئيسية والملف الشخصي
  // الصفحة الرئيسية للعميل (v6): تبويبات على شبه الديمو — الرئيسية / مشوار / مطاعم / طلب خاص / طلباتي
  const passengerView = (
    <>
      {activeRide ? (
        <>
          {passengerHeader}
          <div className="map-hero-full">
            <MapView
              height="46vh"
              pickup={activeRide.pickup}
              pickupKind="customer"
              destination={activeRide.destination}
              driver={activeRide.driverLat && activeRide.driverLng ? { lat: activeRide.driverLat, lng: activeRide.driverLng, label: displayDriverName({ name: activeRide.driverName, phone: activeRide.driverPhone }), vehicleType: activeRide.vehicleType } : null}
              drivers={onlineRideDrivers}
              pickMode="view"
              onPick={() => {}}
            />
            {/* (v25) زرار سماعة الدعم فوق الخريطة زي طلبات — دوسة واحدة تفتح قايمة الدعم */}
            <button type="button" className="kh-map-fab left" onClick={() => setRole('support')} aria-label="الدعم">🎧</button>
          </div>
          <div className="card bottom-sheet">
            <div className="sheet-handle" />
            <h2><span className="icon-chip"><IconUser /></span>رحلتك — {activeRide.orderNo}</h2>
            <p><b>{rideStatusLabel(activeRide.status)}</b></p>
            {rideTimes(activeRide)}
            {activeRide.status === 'searching' && (
              <>
                <p>بندور على سواقين… سعرك المقترح: <b>{money(activeRide.fare)}</b></p>
                <div className="row">
                  <input className="fare-number" inputMode="numeric" style={{ width: 90 }} value={counterFareText} placeholder={String(activeRide.fare)} onChange={(e) => setCounterFareText(e.target.value.replace(/[^0-9]/g, ''))} aria-label="سعرك المقترح الجديد" />
                  <span>جنيه</span>
                  <button className="btn" onClick={() => { const v = parseInt(counterFareText, 10); if (v >= FARE_MIN && v <= FARE_MAX) { updatePassengerFare(activeRide, v); setCounterFareText('') } else showNotice(`السعر من ${FARE_MIN} لـ ${FARE_MAX} جنيه.`) }}>حدّث سعري</button>
                </div>
                {activeRide.offers.length === 0 && <p className="muted">لسه مفيش عروض — السواقين هيبعتوا أسعارهم هنا.</p>}
                {offersByDistance(activeRide).map((o) => (
                  <div key={o.id} className="offer">
                    {avatar(o.driverPhotoUrl, o.driverName)} <b>{driverTitle({ name: o.driverName, phone: o.driverPhone })}</b> — {o.driverRating} ★ — {o.model} {o.color} ({o.plate}) — يوصل في {o.etaMinutes} دقيقة
                    {o.driverLat != null && o.driverLng != null && (
                      <> — على بعد {distanceKm(activeRide.pickup, { lat: o.driverLat, lng: o.driverLng })} كم منك</>
                    )}
                    <br />السعر: <b>{money(o.price)}</b>
                    <button className="btn" onClick={() => acceptOffer(activeRide, o)}>اختار الكابتن ده</button>
                  </div>
                ))}
                <button className="btn danger" onClick={() => setCancelTarget(activeRide.orderNo)}>إلغاء الرحلة</button>
              </>
            )}
            {(activeRide.status === 'matched' || activeRide.status === 'driver_arrived' || activeRide.status === 'on_trip') && (
              <>
                <div className="profile-box">
                  {avatar(activeRide.driverPhotoUrl, displayDriverName({ name: activeRide.driverName, phone: activeRide.driverPhone }))}
                  <div>
                    <b>{driverTitle({ name: activeRide.driverName, phone: activeRide.driverPhone })}</b> في الطريق إليك
                    {activeRide.driverLat && activeRide.driverLng && (
                      <p className="muted">على بعد {distanceKm({ lat: activeRide.driverLat, lng: activeRide.driverLng }, activeRide.pickup)} كم منك — موقعه مباشر على الخريطة {rideIconFor(activeRide)}</p>
                    )}
                    {activeRide.driverLocAt && <p className="muted">موقع السواق اتحدّث {new Date(activeRide.driverLocAt).toLocaleTimeString('ar-EG')}</p>}
                  </div>
                </div>
                {activeRide.driverPhone && (
                  <a className="btn" href={`tel:${activeRide.driverPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> اتصل بالكابتن — {activeRide.driverPhone}</a>
                )}
                {/* (v28) شات الطلب مع الكابتن — جنب زرار الاتصال، بشارة حمرا للرسايل الجديدة */}
                <button className="btn" style={{ position: 'relative' }} onClick={() => openOrderChatForRide(activeRide)}>💬 كلم الكابتن{orderChatBadge(orderChatThreadId('ride', activeRide.orderNo), 'customer')}</button>
                {callUi?.rideId === activeRide.orderNo ? (
                  <button className="btn active" disabled><IconPhone /> المكالمة شغالة…</button>
                ) : (
                  <button className="btn" onClick={() => void startVoiceCall(activeRide, 'passenger')}><IconPhone /> مكالمة صوتية</button>
                )}
                {(activeRide.status === 'matched' || activeRide.status === 'driver_arrived') && (
                  <button className="btn danger" onClick={() => setCancelTarget(activeRide.orderNo)}>إلغاء الرحلة</button>
                )}
              </>
            )}
            {cancelTarget === activeRide.orderNo && ['searching', 'matched', 'driver_arrived'].includes(activeRide.status) && (
              <div className="box">
                <h3>سبب الإلغاء</h3>
                {PASSENGER_CANCEL_REASONS.map((reason) => (
                  <label key={reason} className="row">
                    <input type="radio" name="cancel-reason-passenger" checked={cancelReason === reason} onChange={() => setCancelReason(reason)} /> {reason}
                  </label>
                ))}
                {cancelReason === 'سبب آخر…' && (
                  <input placeholder="اكتب السبب" value={cancelReasonOther} onChange={(e) => setCancelReasonOther(e.target.value)} />
                )}
                <div className="row">
                  <button className="btn danger" disabled={!cancelReason || (cancelReason === 'سبب آخر…' && !cancelReasonOther.trim())} onClick={() => cancelRide(activeRide.orderNo, cancelReason === 'سبب آخر…' ? cancelReasonOther.trim() : cancelReason, 'passenger')}>تأكيد الإلغاء</button>
                  <button className="btn small soft" onClick={() => { setCancelTarget(null); setCancelReason(''); setCancelReasonOther('') }}><IconBack /> رجوع</button>
                </div>
              </div>
            )}
            {/* (v38) التقييم بيظهر بس لو لسه متقيمش — قبل كده كان بيظهر
                تاني بعد التقييم (ناقص شرط passengerRatingForDriver
                اللي موجود في نسخة القايمة). */}
            {activeRide.status === 'completed' && activeRide.passengerRatingForDriver === null && (
              <div>
                <p>قيّم الكابتن بعد الرحلة:</p>
                {stars(rateDriver, (n) => { setRateDriver(n); submitRating(activeRide.orderNo, 'passenger', n) })}
              </div>
            )}
          </div>
          {passengerBottomNav}
        </>
      ) : (
        <>
          {passengerHeader}
          {custTab === 'home' && (
            <div className="v78-home v79-home">
              <div className="v79-home-hero">
                <div className="v79-home-kicker">أهلاً بك في اطلبنا</div>
                <h2>عايز تطلب إيه أو تروح فين النهاردة؟</h2>
                <div className="v79-home-search">
                  <Search size={18} />
                  <input
                    type="text"
                    value={v79HomeQuery}
                    onChange={(e) => setV79HomeQuery(e.target.value)}
                    placeholder="ابحث عن محل أو خدمة…"
                    aria-label="ابحث عن محل أو خدمة"
                  />
                </div>
              </div>
              <div style={{ padding: '16px 0 0' }}>
                <div className="kh-sec-head" style={{ marginTop: 0 }}><h3>الخدمات</h3></div>
                <div className="v79-svc-strip">
                  <button type="button" className="v79-svc-chip" onClick={() => setCustTab('food')}>
                    <span className="v79-svc-ic"><Utensils size={17} /></span><b>مطاعم</b>
                  </button>
                  <button type="button" className="v79-svc-chip" onClick={() => { setServiceKind('ride_tuktuk'); setCustTab('rides') }}>
                    <span className="v79-svc-ic"><Car size={17} /></span><b>مشوار</b>
                  </button>
                  <button type="button" className="v79-svc-chip" onClick={() => { setServiceKind('delivery'); setCustTab('errand') }}>
                    <span className="v79-svc-ic"><Package size={17} /></span><b>توصيل غرض</b>
                  </button>
                  <button type="button" className="v79-svc-chip" onClick={() => { setServiceKind('delivery'); setCustTab('errand') }}>
                    <span className="v79-svc-ic"><Zap size={17} /></span><b>طلب سريع</b>
                  </button>
                </div>
              </div>
              <div className="kh-sec-head">
                <h3>المحلات والمطاعم</h3>
                <button type="button" onClick={() => setCustTab('food')}>عرض الكل ←</button>
              </div>
              {approvedRestaurants.length === 0 && <p className="muted">لسه مفيش مطاعم متعاقد معاها — الأدمن بيضيف المطاعم من لوحة الإدارة.</p>}
              {approvedRestaurants.length > 0 && nearbyRestaurants.length === 0 && (passengerSynced ? <p className="muted">مفيش مطاعم قريبة من مكانك دلوقتي.</p> : <p className="muted">جارٍ تحميل عنوانك والمطاعم القريبة…</p>)}
              {(() => {
                const q = v79HomeQuery.trim()
                const shown = q ? nearbyRestaurants.filter((r) => r.name.includes(q) || r.address.includes(q)) : nearbyRestaurants.slice(0, 3)
                return (
                  <>
                    {q && shown.length === 0 && <p className="muted">مفيش مطعم بالاسم ده — جرّب اسم تاني.</p>}
                    {shown.map((r) => restaurantRow(r))}
                  </>
                )
              })()}
              <section className="v79-quick">
                <div>
                  <span className="v79-quick-tag"><Zap size={13} /> طلب سريع</span>
                  <b>عايز تبعت أو تطلب حاجة بسرعة؟</b>
                  <p>ابدأ طلب توصيل مباشر دون تصفح القوائم.</p>
                </div>
                <button type="button" className="v79-quick-btn" onClick={() => { setServiceKind('delivery'); setCustTab('errand') }}>
                  <span>ابدأ</span><ChevronLeft size={15} />
                </button>
              </section>
            </div>
          )}
          {custTab === 'rides' && (
            <div className="v78-rides">
          <div className="kh-tab-map">
          <div className="map-hero-full">
            <MapView
              height="54vh"
              pickup={pickup}
              pickupKind="customer"
              destination={destination}
              driver={null}
              drivers={onlineRideDrivers}
              pickMode={pickMode}
              onPick={onMapPick}
            />
            {/* (v25) زرار سماعة الدعم فوق الخريطة زي طلبات — دوسة واحدة تفتح قايمة الدعم */}
            <button type="button" className="kh-map-fab left" onClick={() => setRole('support')} aria-label="الدعم">🎧</button>
          </div>
          </div>
          <div className="card bottom-sheet v79-ride-sheet">
            <div className="sheet-handle" />
            <h2><span className="icon-chip"><IconUser /></span>حجز مشوار فوري لأي مكان</h2>
            <div className="v79-veh-grid">
              <button type="button" className={`v79-veh-card${serviceKind === 'ride_tuktuk' ? ' active' : ''}`} onClick={() => setServiceKind('ride_tuktuk')}>
                <div className="v79-veh-top"><b>توكتوك</b><Users size={16} /></div>
                <small>3 ركاب</small>
              </button>
              <button type="button" className={`v79-veh-card${serviceKind === 'ride_motorcycle' ? ' active' : ''}`} onClick={() => setServiceKind('ride_motorcycle')}>
                <div className="v79-veh-top"><b>موتوسيكل</b><User size={16} /></div>
                <small>فرد</small>
              </button>
            </div>
            <p className="muted">الدفع كاش عند الاستلام 💵 — السعر بالاتفاق مع الكابتن</p>
            {/* (v26) كروت «منين/رايح فين» بدل الخانتين الباهتتين — أيقونة
                ملوّنة + حقل اقتراحات + زرار تبديل بينهم */}
            <div className="kh-loc-card">
              <span className="kh-loc-ic green"><IconPin /></span>
              <div className="kh-loc-body">
                <label>{serviceKind === 'delivery' ? 'هتجيب منين؟ (اسم المحل / الصيدلية)' : 'نقطة الركوب'}</label>
                <div className="suggest-wrap">
                  <input className="field-input" placeholder={pickup && pickup.label === 'موقعي الحالي' ? 'موقعي الحالي' : 'منين؟'} value={pickupLabel} onChange={(e) => { setPickupLabel(e.target.value); setPickupSuggLoading(e.target.value.trim().length >= 3); if (pickup && pickup.label === 'موقعي الحالي') setPickup(null) }} onBlur={resetPickupSugg} onFocus={() => focusSugg('pickup')} />
                  {pickupLabel !== '' && (
                    <button type="button" className="field-clear" aria-label="مسح" onMouseDown={(e) => e.preventDefault()} onClick={() => { setPickupLabel(''); setPickupSugg([]) }}>×</button>
                  )}
                  {suggestDropdown('pickup')}
                </div>
                <div className="row">
                  <button className="btn small" onClick={() => useMyLocation('pickup')}><IconPin /> موقعي الحالي</button>
                  <button className={pickMode === 'pickup' ? 'btn small active map-pick' : 'btn small map-pick'} onClick={() => setPickMode('pickup')}>حدّد على الخريطة</button>
                </div>
              </div>
            </div>
            <button type="button" className="kh-loc-swap" onClick={swapPickupDestination} aria-label="بدّل نقطة الركوب والوجهة"><IconSwap /></button>
            <div className="kh-loc-card">
              <span className="kh-loc-ic orange">🎯</span>
              <div className="kh-loc-body">
                <label>{serviceKind === 'delivery' ? 'التوصيل فين؟' : 'الوجهة'}</label>
                <div className="suggest-wrap">
                  <input className="field-input" placeholder={destination && destination.label === 'موقعي الحالي' ? 'موقعي الحالي' : 'رايح فين؟'} value={destLabel} onChange={(e) => onDestLabelChange(e.target.value)} onBlur={resetDestSugg} onFocus={() => focusSugg('destination')} />
                  {destLabel !== '' && (
                    <button type="button" className="field-clear" aria-label="مسح" onMouseDown={(e) => e.preventDefault()} onClick={() => { onDestLabelChange(''); setDestSugg([]) }}>×</button>
                  )}
                  {suggestDropdown('destination')}
                </div>
                <div className="row">
                  <button className="btn small" onClick={() => useMyLocation('destination')}><IconPin /> موقعي الحالي</button>
                  <button className={pickMode === 'destination' ? 'btn small active map-pick' : 'btn small map-pick'} onClick={() => setPickMode('destination')}>حدّد على الخريطة</button>
                </div>
              </div>
            </div>
          <p className="muted">دوس على الخريطة لتحديد {pickMode === 'pickup' ? 'نقطة الركوب' : pickMode === 'destination' ? 'الوجهة' : '—'} — أو استخدم زرار «موقعي الحالي».</p>

          <h3><span className="icon-chip sm"><IconWallet /></span>{serviceKind === 'delivery' ? 'أجرة التوصيل' : 'سعر المشوار'}</h3>
          <div className="fare-stepper">
            <button className="stepper-btn" onClick={() => { fareTouchedRef.current = true; setFareText(String(Math.max(FARE_MIN, fare - 5))) }}>−</button>
            <input
              className="fare-number"
              inputMode="numeric"
              value={fareText}
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9]/g, '')
                fareTouchedRef.current = true
                setFareText(v)
              }}
              onBlur={() => setFareText(String(fare))}
              aria-label="سعر المشوار"
            />
            <span className="fare-unit">جنيه</span>
            <button className="stepper-btn" onClick={() => { fareTouchedRef.current = true; setFareText(String(Math.min(FARE_MAX, fare + 5))) }}>+</button>
          </div>
          <p className="muted">من {FARE_MIN} لـ {FARE_MAX} جنيه — دوس على الرقم نفسه وعدّله.</p>
          {(serviceKind === 'ride_tuktuk' || serviceKind === 'ride_motorcycle') && pickup && destination && (
            <button type="button" className="kh-chip" style={{ margin: '8px 0' }} onClick={() => { fareTouchedRef.current = true; setFareText(String(suggestedFare)) }}>
              💡 السعر المقترح لمشوارك ({rideKm.toFixed(1)} كم): {suggestedFare} جنيه — دوس هنا تحطه
            </button>
          )}
          {(serviceKind === 'ride_tuktuk' || serviceKind === 'ride_motorcycle') && pickupLabel.trim() && destLabel.trim() && (!pickup || !destination) && (
            <p className="muted">💡 اختار المكان من الاقتراحات عشان نحسب الأجرة — والسعر اليدوي شغال زي ما هو.</p>
          )}
          <div className="v79-fare-bar"><span>السعر التقديري</span><b>{money(fare)}</b></div>
          <button className="v79-confirm-btn" onClick={requestRide} disabled={requestBusy}>{requestBusy ? 'بيحدد الأماكن…' : <><IconPin /> {serviceKind === 'ride_motorcycle' ? 'اطلب موتوسيكل' : 'اطلب توكتوك'} — {money(fare)}</>}</button>
          </div>
            </div>
          )}
          {custTab === 'food' && restaurantList}
          {custTab === 'errand' && (
            <div className="card kh-errand v78-errand">
              <div className="v79-errand-head">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <h2>توصيل غرض</h2>
                  <span className="v79-step-count">خطوة {v79ErrandStep} من 5</span>
                </div>
                <div className="v79-errand-steps">
                  {['المكان', 'الاستلام', 'التوصيل', 'التفاصيل', 'الملخص'].map((label, idx) => {
                    const n = idx + 1
                    return (
                      <div key={label} className={`v79-errand-step${n === v79ErrandStep ? ' current' : n < v79ErrandStep ? ' done' : ''}`}>
                        <div className="v79-step-num">{n < v79ErrandStep ? <Check size={14} strokeWidth={3} /> : n}</div>
                        <div className="v79-step-lbl">{label}</div>
                      </div>
                    )
                  })}
                </div>
              </div>
              {v79ErrandStep === 1 && (
                <div className="v79-errand-body">
                  <h3>1. المكان</h3>
                  <p>منين هنجيب الغرض؟ اكتب اسم المحل أو المكان.</p>
                  <div className="kh-loc-card">
                    <span className="kh-loc-ic green"><IconPin /></span>
                    <div className="kh-loc-body">
                      <label>اسم المكان أو المحل:</label>
                      <div className="suggest-wrap">
                        <input className="field-input" placeholder="مثال: صيدلية الدكتور أحمد، سوبرماركت البركة…" value={pickupLabel} onChange={(e) => { setPickupLabel(e.target.value); setPickupSuggLoading(e.target.value.trim().length >= 3); if (pickup && pickup.label === 'موقعي الحالي') setPickup(null) }} onBlur={resetPickupSugg} onFocus={() => focusSugg('pickup')} />
                        {pickupLabel !== '' && (
                          <button type="button" className="field-clear" aria-label="مسح" onMouseDown={(e) => e.preventDefault()} onClick={() => { setPickupLabel(''); setPickupSugg([]) }}>×</button>
                        )}
                        {suggestDropdown('pickup')}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {v79ErrandStep === 2 && (
                <div className="v79-errand-body">
                  <h3>2. الاستلام</h3>
                  <p>من أين يستلم المندوب الغرض؟ حدد مكان المحل على الخريطة.</p>
                  <MapView
                    height={200}
                    pickup={pickup}
                    destination={destination}
                    driver={null}
                    drivers={onlineDrivers}
                    pickMode={pickMode}
                    onPick={onMapPick}
                  />
                  <p className="muted">دوس على الخريطة لتحديد مكان المحل — أو استخدم زرار «موقعي الحالي».</p>
                  <div className="row">
                    <button className="btn small" onClick={() => useMyLocation('pickup')}><IconPin /> موقعي الحالي</button>
                    <button className={pickMode === 'pickup' ? 'btn small active map-pick' : 'btn small map-pick'} onClick={() => setPickMode('pickup')}>حدّد على الخريطة</button>
                  </div>
                  {pickupLabel.trim() && <p style={{ marginTop: 8 }}>📍 المكان: <b>{pickupLabel}</b></p>}
                </div>
              )}
              {v79ErrandStep === 3 && (
                <div className="v79-errand-body">
                  <h3>3. التوصيل</h3>
                  <p>إلى أين يتم تسليم الغرض؟</p>
                  <div className="kh-loc-card">
                    <span className="kh-loc-ic orange">🎯</span>
                    <div className="kh-loc-body">
                      <label>التوصيل فين؟</label>
                      <div className="suggest-wrap">
                        <input className="field-input" placeholder={destination && destination.label === 'موقعي الحالي' ? 'موقعي الحالي' : 'رايح فين؟'} value={destLabel} onChange={(e) => onDestLabelChange(e.target.value)} onBlur={resetDestSugg} onFocus={() => focusSugg('destination')} />
                        {destLabel !== '' && (
                          <button type="button" className="field-clear" aria-label="مسح" onMouseDown={(e) => e.preventDefault()} onClick={() => { onDestLabelChange(''); setDestSugg([]) }}>×</button>
                        )}
                        {suggestDropdown('destination')}
                      </div>
                      <div className="row">
                        <button className="btn small" onClick={() => useMyLocation('destination')}><IconPin /> موقعي الحالي</button>
                        <button className={pickMode === 'destination' ? 'btn small active map-pick' : 'btn small map-pick'} onClick={() => setPickMode('destination')}>حدّد على الخريطة</button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {v79ErrandStep === 4 && (
                <div className="v79-errand-body">
                  <h3>4. التفاصيل</h3>
                  <p>اكتب وصف الغرض أو أي ملاحظات للمندوب.</p>
                  <div>
                    <label>الأغراض المطلوبة بالتفصيل:</label>
                    <textarea rows={4} placeholder="اكتب طلباتك هنا بدقة…" value={deliveryNote} onChange={(e) => setDeliveryNote(e.target.value)} />
                  </div>
                </div>
              )}
              {v79ErrandStep === 5 && (
                <div className="v79-errand-body">
                  <h3>5. ملخص رسوم التوصيل</h3>
                  <div style={{ background: '#F8F9FA', borderRadius: 16, padding: 12 }}>
                    <div className="v79-summary-row"><span>المكان:</span><span>{pickupLabel.trim() || '—'}</span></div>
                    <div className="v79-summary-row"><span>التوصيل:</span><span>{destLabel.trim() || '—'}</span></div>
                    <div className="v79-summary-row"><span>التفاصيل:</span><span>{deliveryNote.trim() || '—'}</span></div>
                    {pickup && destination && <div className="v79-summary-row"><span>المسافة:</span><span>{deliveryKm} كم</span></div>}
                  </div>
                  {pickup && destination ? (
                    <>
                      <p style={{ marginTop: 10 }}>الأجرة: {deliveryBaseFee} + {deliveryPerKm} × {deliveryKm} كم = <b>{deliveryFare} جنيه</b></p>
                      <p className="muted">السعر ثابت بالمسافة — {deliveryBaseFee} جنيه + {deliveryPerKm} جنيه لكل كيلومتر (الكيلومتر الجزئي يتحسب كيلو كامل).</p>
                    </>
                  ) : (
                    <p className="muted">حدد مكان المحل وعنوان التوصيل الأول عشان نحسب الأجرة بالمسافة.</p>
                  )}
                  <div className="v79-fare-bar"><span>رسوم التوصيل</span><b>{money(deliveryFare)}</b></div>
                </div>
              )}
              <div className="v79-errand-nav">
                {v79ErrandStep > 1 && (
                  <button type="button" className="v79-prev" onClick={() => setV79ErrandStep((s) => s - 1)}>
                    <ArrowRight size={15} /><span>السابق</span>
                  </button>
                )}
                <button
                  type="button"
                  className="v79-next"
                  disabled={v79ErrandStep === 5 && requestBusy}
                  onClick={() => { if (v79ErrandStep < 5) setV79ErrandStep((s) => s + 1); else void requestRide() }}
                >
                  <span>{v79ErrandStep === 5 ? (requestBusy ? 'بيحدد الأماكن…' : '📦 إرسال الطلب') : 'التالي'}</span>
                  {v79ErrandStep < 5 && <ArrowLeft size={15} />}
                </button>
              </div>
            </div>
          )}
          {custTab === 'orders' && passengerTripsView}
          {passengerBottomNav}
        </>
      )}
    </>
  )

  // الملف الشخصي للعميل: بياناته وصورته وكوده وتقييمه (v10: بطل كهرماني زي الرئيسية + أقسام)
  const passengerProfileView = (
    <div className="card v78-page v78-profile">
      {!state.passenger ? (
        <p className="muted">جارٍ تجهيز ملفك…</p>
      ) : (
        <>
          <section className="v79-profile-id">
            <div className="v79-profile-avatar">{avatar(state.passenger.photoUrl, state.passenger.name)}</div>
            <div>
              <h2>{state.passenger.name}</h2>
              <p dir="ltr">{state.passenger.phone}</p>
              <p>تقييمك: {state.passenger.ratingAvg} ★ ({state.passenger.ratingCount})</p>
              <span className="v79-profile-code">كودك: {state.passenger.code}</span>
            </div>
          </section>
          <section className="v79-prof-rows">
            <button type="button" className="v79-support-row" onClick={detectHomeLocation}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><MapPin size={16} /></span>
                <span><b>تحديد مكاني</b></span>
              </span>
              <ChevronLeft size={16} className="chev" />
            </button>
            <button type="button" className="v79-support-row" onClick={clearPassengerVerification}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><Phone size={16} /></span>
                <span><b>رقم الهاتف</b><span className="v79-row-sub">تعديل الرقم</span></span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span dir="ltr" style={{ fontSize: 12, fontWeight: 700, color: '#64748B' }}>{state.passenger.phone}</span>
                <ChevronLeft size={16} className="chev" />
              </span>
            </button>
            <button type="button" className="v79-support-row" onClick={() => setRole('support')}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><Headset size={16} /></span>
                <span><b>الدعم والمساعدة</b></span>
              </span>
              <ChevronLeft size={16} className="chev" />
            </button>
          </section>
          <div className="profile-box">
            {avatar(state.passenger.photoUrl, state.passenger.name)}
            <div>
              <b>صورتك بتظهر للكابتن لما تطلب رحلة</b>
              <p className="muted">غيّر اسمك أو صورتك من هنا</p>
              <input placeholder="الاسم" value={state.passenger.name} onChange={(e) => { if (state.passenger) update({ passenger: { ...state.passenger, name: e.target.value } }) }} />
              <PhotoPicker onFail={showNotice} onPick={setProfilePhotoFile} label="اختار صورتي" />
              <div className="row">
                <button className="btn small" onClick={() => void savePassengerName()} disabled={profileNameBusy || !state.passenger.name.trim()}>{profileNameBusy ? 'بيتحفظ…' : 'حفظ اسمي'}</button>
                <button className="btn small" onClick={() => uploadProfilePhoto('passenger')} disabled={!profilePhotoFile}>حفظ صورتي</button>
              </div>
            </div>
          </div>
          <button type="button" className="v79-logout" onClick={clearPassengerVerification}><LogOut size={16} /><span>تسجيل الخروج</span></button>
        </>
      )}
    </div>
  )

  // ---- المحفظة (v49): مكسب اليوم/الأسبوع/الشهر + كل الرحلات (منها الملغاة) ----
  // الحسابات من رحلات السواق نفسه بس (driverCode === كوده) — رحلات البحث
  // (searching) بتاعة سواقين تانيين موجودة في state.rides، فالفلتر ده إجباري
  // ومفيش رحلة لسواق تاني تظهر هنا أبداً.
  const walletStart = periodStartMs(walletPeriod)
  const walletMyRides = state.rides
    .filter((r) => r.driverCode === myDriverCode && (r.status === 'completed' || r.status === 'cancelled'))
    .filter((r) => walletRideTime(r) >= walletStart)
    .sort((a, b) => walletRideTime(b) - walletRideTime(a))
  const walletCompleted = walletMyRides.filter((r) => r.status === 'completed')
  const walletCancelled = walletMyRides.filter((r) => r.status === 'cancelled')
  // (v60) توصيل مطاعم مُسلَّمة للكابتن في الفترة — بتظهر في السجل
  // كعناصر «توصيل مطعم» (رسوم التوصيل مستحقة للإدارة في النظام الجديد).
  const walletMyDeliveries = state.restaurantOrders
    .filter((o) => o.driverCode === myDriverCode && o.status === 'delivered')
    .filter((o) => walletDeliveryTime(o) >= walletStart)
    .sort((a, b) => walletDeliveryTime(b) - walletDeliveryTime(a))
  // (v68) النظام الجديد: الكابتن مبيكسبش من الرحلات والتوصيل — كل اللي
  // بيحصّله (أجرة المشاوير + رسوم التوصيل) مستحق للإدارة، ومرتبه ثابت.
  // (v60) حساب «مكسبك/صافي مكسبك/العمولة» اتشال من هنا.
  // (v69) كابتن المشاوير: مكسبه = أجرة المشاوير ناقص عمولة 10%؛
  // وعمولته المستحقة = مديونية الـ debt (مش المستحق للإدارة).
  const walletOwed = myDriverServerDoc?.owedToAdmin ?? effectiveDriver.owedToAdmin ?? 0
  // (v95) إجمالي المستحق للتحويل — لما يبقى صفر (الأدمن حصّل الفلوس
  // خلاص) قسم «حوّل للإدارة» بيختفي من عند الكابتن خالص، مش لازم
  // يحوّل حاجة.
  const transferOwed = isCourier ? walletOwed + (state.driver.debt ?? 0) : (state.driver.debt ?? 0)
  const walletRate = state.admin.rideCommissionRate ?? 0.1
  const walletRidesDone = walletMyRides.filter((r) => r.status === 'completed')
  const walletRideFares = Math.round(walletRidesDone.reduce((s, r) => s + (r.fare ?? 0), 0) * 100) / 100
  const walletRideCommission = Math.round(walletRidesDone.reduce((s, r) => s + commissionFor(r.fare ?? 0, walletRate), 0) * 100) / 100
  const walletRideNet = Math.round((walletRideFares - walletRideCommission) * 100) / 100
  const walletPassengerRidesDone = walletRidesDone.filter((r) => (r.serviceKind ?? 'ride_tuktuk').startsWith('ride'))
  const walletErrandsDone = walletRidesDone.filter((r) => r.serviceKind === 'delivery')
  // (v60) سجل الفترة الموحّد — مشاوير + توصيل مطاعم، الأحدث أولاً.
  // فلتر «مكتملة» بيجيب المشاوير المكتملة + كل التوصيلات (المُسلَّمة)؛
  // «ملغاة» مشاوير ملغاة بس (التوصيل الملغي مبيظهرش — مفيهوش مكسب).
  type WalletEntry = { kind: 'ride'; time: number; ride: Ride } | { kind: 'delivery'; time: number; order: RestaurantOrder }
  const walletEntries: WalletEntry[] = [
    ...walletMyRides.map((r): WalletEntry => ({ kind: 'ride', time: walletRideTime(r), ride: r })),
    ...walletMyDeliveries.map((o): WalletEntry => ({ kind: 'delivery', time: walletDeliveryTime(o), order: o })),
  ].sort((a, b) => b.time - a.time)
  // (v94) قايمة المستحقات حسب رسم جيمناي المفصل (شاشة 7): الأوردرات
  // المكتملة بس (التوصيلات المُسلَّمة + المشاوير المكتملة).
  const walletShownEntries = walletEntries.filter((e) => e.kind === 'delivery' || e.ride.status === 'completed')

  // (v49) نسبة العمولة المعروضة من إعدادات الأدمن المخزنة (settings/admin)
  // — بتظهر بس في إحصائيات الأدمن (عمولة المطاعم 10% على الأكل).

  // (v79 wave 2) إجمالي أجور التوصيل الحقيقي للفترة المعروضة — مجموع
  // رسوم توصيل walletMyDeliveries (نفس مصدر قايمة الفترة).
  const v79WalletDeliveryFeesTotal = walletMyDeliveries.reduce((s, o) => s + (o.deliveryFee ?? 0), 0)
  // (v94) إجمالي عمولة المطاعم (10% من الأكل) للفترة — نفس مصدر قايمة
  // الفترة؛ هيرو المستحقات للمندوب = أجرة التوصيل + العمولة (رسم 7)،
  // وده نفس مجموع صفوف القايمة (التوصيل + العمولة لكل أوردر).
  const v79WalletDeliveryCommissionTotal = Math.round(walletMyDeliveries.reduce((s, o) => s + commissionDeductedFor(o.foodTotal, o.commissionRate ?? 0.1), 0) * 100) / 100

  const walletView = (
    <div className="card v91-page">
      {driverHeader('مستحقاتي وأرباحي')}
      {/* (v91) هيرو المستحقات حسب رسم جيمناي (شاشة 7): الإجمالي
          الدهبي + تفصيلة التوصيل والمشاوير من بيانات الفترة الحقيقية. */}
      <div className="v91-dues-hero">
        <div className="lbl">{isCourier ? 'إجمالي المستحقات المتاحة' : 'مكسبك في الفترة'}</div>
        <div className="v91-dues-total">{money(isCourier ? v79WalletDeliveryFeesTotal + v79WalletDeliveryCommissionTotal : walletRideNet)}</div>
        <div className="v91-dues-sub">عن {walletCompleted.length + walletMyDeliveries.length} أوردرات مكتملة {walletPeriod === 'day' ? `اليوم • ${arDateLabel(nowTick)}` : `• ${periodLabel(walletPeriod)}`}</div>
        <div className="v91-dues-box">
          <div className="v91-dues-lines">
            {isCourier ? (
              <>أجرة التوصيل: {money(v79WalletDeliveryFeesTotal)}<br />عمولة إضافية (10%): +{money(v79WalletDeliveryCommissionTotal)}</>
            ) : (
              <>أجرتك الكاملة: {money(walletRideFares)}<br />عمولة الإدارة (10%): {money(walletRideCommission)}</>
            )}
          </div>
          <span className="v91-dues-chip">✓ جاهز للتحصيل والاستلام</span>
        </div>
      </div>
      <div className="v91-filter-tabs">
        <button type="button" className={walletPeriod === 'day' ? 'active' : ''} onClick={() => setWalletPeriod('day')}>اليوم</button>
        <button type="button" className={walletPeriod === 'week' ? 'active' : ''} onClick={() => setWalletPeriod('week')}>الأسبوع</button>
        <button type="button" className={walletPeriod === 'month' ? 'active' : ''} onClick={() => setWalletPeriod('month')}>الشهر</button>
      </div>
      {/* (v94) تفاصيل الأوردرات المكتملة حسب رسم جيمناي المفصل (شاشة 7):
          المكتملة بس، ورا الهيرو على طول — الملغاة بتتعدّ في صفوف
          الملخص تحت، وبتظهر في «رحلاتي». */}
      <div className="v91-page-title" style={{ marginTop: 4 }}>تفاصيل الأوردرات المكتملة</div>
      {walletShownEntries.length === 0 && <p className="muted">مفيش أوردرات مكتملة في الفترة دي.</p>}
      {walletShownEntries.map((e) => e.kind === 'delivery' ? (
        <div key={`del-${e.order.id}`} className="v91-dues-row">
          <div>
            <b>أوردر {orderDisplayNo(e.order)} • {e.order.restaurantName}</b>
            <div className="sub">أجرة التوصيل: {money(e.order.deliveryFee)} + عمولة 10%: {money(commissionDeductedFor(e.order.foodTotal, e.order.commissionRate ?? 0.1))}</div>
          </div>
          <div className="v91-dues-amt">
            الإجمالي: {money((e.order.deliveryFee ?? 0) + commissionDeductedFor(e.order.foodTotal, e.order.commissionRate ?? 0.1))}
            <span className="st">✓ تم التوصيل</span>
          </div>
        </div>
      ) : (
        <div key={`ride-${e.ride.orderNo}`} className="v91-dues-row">
          <div>
            <b>مشوار {e.ride.orderNo}</b>
            <div className="sub">
              {e.ride.status === 'completed'
                ? (isCourier
                  ? <>الأجرة: {money(e.ride.fare)} — المستحق للإدارة: {money(e.ride.fare)}</>
                  : <>الأجرة: {money(e.ride.fare)} + عمولة 10%: {money(commissionFor(e.ride.fare ?? 0, walletRate))}</>)
                : <>{e.ride.cancelledBy === 'passenger' ? 'العميل' : 'أنت'} لغيتها{e.ride.cancelReason ? ` — السبب: ${e.ride.cancelReason}` : ''}</>}
              <br />{fmtDate(walletRideTime(e.ride))} {fmtTime(walletRideTime(e.ride))} • من: {e.ride.pickup.label} — إلى: {e.ride.destination.label}
            </div>
          </div>
          <div className="v91-dues-amt">
            الإجمالي: {e.ride.status === 'completed' ? money(isCourier ? (e.ride.fare ?? 0) : (e.ride.fare ?? 0) - commissionFor(e.ride.fare ?? 0, walletRate)) : '0 ج.م'}
            <span className="st" style={e.ride.status === 'completed' ? undefined : { color: '#DC2626' }}>{e.ride.status === 'completed' ? '✓ مكتملة' : 'ملغاة'}</span>
          </div>
        </div>
      ))}
      {/* (v91) زرار «تم التحصيل» من الرسم — مفيش مسار تحصيل منفصل في
          التطبيق، فالزرار بيعبّي مبلغ التحويل بالمستحق وينزّل لقسم
          «حوّل للإدارة» الموجود.
          (v95) لما مفيش مستحق أصلاً (الأدمن حصّل خلاص) الزرار بيختفي
          مع قسم التحويل — مفيش حاجة يحوّلها. */}
      {transferOwed > 0 && (
        <>
          <button
            type="button"
            className="v91-gold-btn"
            onClick={() => {
              const amt = isCourier ? walletOwed : state.driver.debt
              if (amt > 0) setPayAmount(String(amt))
              document.getElementById('v91-transfer')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
          >
            ✓ تم التحصيل
          </button>
          <p className="v91-collect-note">اضغط لتأكيد استلام المبلغ من المشرف أو عبر المحفظة.</p>
        </>
      )}
      <section className="v79-wallet-rows">
        {isCourier ? (
          <>
            <div className="v79-wallet-row">
              <span className="v79-row-left"><span className="v79-row-ic"><Bike size={16} /></span><b>رحلة مكتملة</b></span>
              <span className="v79-row-val">{walletCompleted.length}</span>
            </div>
            <div className="v79-wallet-row">
              <span className="v79-row-left"><span className="v79-row-ic"><Utensils size={16} /></span><b>توصيلة مطعم مكتملة</b></span>
              <span className="v79-row-val">{walletMyDeliveries.length}</span>
            </div>
          </>
        ) : (
          <>
            <div className="v79-wallet-row">
              <span className="v79-row-left"><span className="v79-row-ic"><Bike size={16} /></span><b>مشوار ركاب مكتمل</b></span>
              <span className="v79-row-val">{walletPassengerRidesDone.length}</span>
            </div>
            <div className="v79-wallet-row">
              <span className="v79-row-left"><span className="v79-row-ic"><Package size={16} /></span><b>طلب خاص مكتمل</b></span>
              <span className="v79-row-val">{walletErrandsDone.length}</span>
            </div>
          </>
        )}
        <div className="v79-wallet-row">
          <span className="v79-row-left"><span className="v79-row-ic"><X size={16} /></span><b>رحلة ملغاة (0 ج.م)</b></span>
          <span className="v79-row-val">{walletCancelled.length}</span>
        </div>
        <div className="v79-wallet-row">
          <span className="v79-row-left"><span className="v79-row-ic"><Wallet size={16} /></span><b>إجمالي ما سددته</b></span>
          <span className="v79-row-val">{money(state.driver.totalPaid)}</span>
        </div>
      </section>
      {isCourier ? (
        <>
          <p>المستحق عليك للإدارة:{' '}<b>{money(walletOwed)}</b>{' '}— رسوم توصيل وأجرة مشاوير حصّلتها من العملاء.</p>
          {state.driver.debt > 0 && <p className="muted">مديونية قديمة (من قبل النظام الجديد): <b>{money(state.driver.debt)}</b> — بتتسدد مع المستحق.</p>}
        </>
      ) : (
        <>
          {state.driver.debt > 0 && <p>عليك عمولة للإدارة:{' '}<b>{money(state.driver.debt)}</b>{' '}— 10% من أجرة مشاويرك وطلباتك الخاصة.</p>}
          {state.driver.debt === 0 && <p>مفيش عليك عمولة للإدارة دلوقتي ✅</p>}
        </>
      )}
      <p>رصيدك في المحفظة:{' '}<b style={{ color: 'var(--green)' }}>{money(state.driver.balance ?? 0)}</b>{' '}— لو حوّلت أكتر من المستحق عليك الزيادة بتتحفظ هنا.</p>
      {!isCourier && isDebtBlocked(state.driver.debt) && <p className="warn">⛔ وصلت للحد الأقصى للمديونية ({money(MAX_DEBT_EGP)}) — مش هتستقبل رحلات جديدة لحد ما تسدد.</p>}
      {/* (v95) قسم التحويل بيظهر بس لما يكون عليك مستحق فعلاً — لما
          الأدمن يعلّم «تم التحصيل» والمستحق يبقى صفر، القسم كله
          بيختفي من عند الكابتن (مش لازم يحوّل حاجة). «طلباتي» تحت
          بتفضل ظاهرة كسجل لتحويلاته. */}
      {transferOwed > 0 ? (
        <>
          <div className="kh-sec-head" id="v91-transfer"><h3>حوّل للإدارة</h3></div>
          <p>محفظة الإدارة: <b>{state.admin.walletNumber || 'لم يحددها الأدمن بعد'}</b>{state.admin.walletName ? ` (${state.admin.walletName})` : ''}</p>
          <input placeholder="المبلغ المحوّل (جنيه)" inputMode="numeric" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
          {walletOwed > 0 && (
            <button className="btn small soft" onClick={() => setPayAmount(String(walletOwed))}>
              سدد المستحق كامل ({money(walletOwed)})
            </button>
          )}
          {!isCourier && state.driver.debt > 0 && (
            <button className="btn small soft" onClick={() => setPayAmount(String(state.driver.debt))}>
              سدد العمولة كاملة ({money(state.driver.debt)})
            </button>
          )}
          <PhotoPicker onFail={showNotice} onPick={setPayShot} label="اختار صورة التحويل" />
          <p>صورة التحويل بتتضغط تلقائياً قبل الإرسال (الحد حوالي 250 كيلوبايت).</p>
          <button className="btn" disabled={payBusy} onClick={submitPayment}>{payBusy ? 'بيتبعت…' : 'ابعت طلب التحويل + صورة التحويل'}</button>
        </>
      ) : (
        <p className="muted">✅ تم التحصيل — مفيش عليك حاجة دلوقتي.</p>
      )}
      <div className="kh-sec-head"><h3>طلباتي</h3></div>
      {state.payments.filter((p) => p.driverCode === myDriverCode).length === 0 && <p className="muted">مفيش طلبات تحويل لسه.</p>}
      {state.payments.filter((p) => p.driverCode === myDriverCode).map((p) => (
        <div key={p.id} className="kh-order-card">
          <span className="kh-ord-ic">💸</span>
          <div className="kh-ord-info">
            <div className="kh-ord-top"><b>{p.id}</b><span className="kh-ord-price">{money(p.amount)}</span></div>
            <span className="kh-status">{paymentStatusLabel(p.status)}</span>
            {p.screenshotUrl && <img src={p.screenshotUrl} alt="صورة التحويل — اضغط للتكبير" className="shot" onClick={() => setLightbox(p.screenshotUrl)} />}
          </div>
        </div>
      ))}
      {/* (v79 wave 2) شريط إجمالي أجور التوصيل — مجموع رسوم التوصيل
          الحقيقي لتوصيلات الفترة (v79WalletDeliveryFeesTotal)، مش رقم
          مخترع. sticky فوق شريط التنقل السفلي عشان ميغطيش المحتوى. */}
      {walletMyDeliveries.length > 0 && (
        <footer className="v79-total-bar">
          <span>إجمالي رسوم التوصيل</span>
          <b>{money(v79WalletDeliveryFeesTotal)}</b>
        </footer>
      )}
    </div>
  )

  // ---- قسم المستخدمين عند الأدمن ----
  const NEW_USER_DAYS = 7
  const isNewUser = (createdAt: number) => createdAt > 0 && Date.now() - createdAt < NEW_USER_DAYS * 24 * 3600 * 1000
  const newDriversCount = state.drivers.filter((d) => isNewUser(d.createdAt)).length
  const newPassengersCount = state.passengers.filter((p) => isNewUser(p.createdAt)).length
  const filterAdminUsers = <T,>(list: T[]) => {
    const typed = list as unknown as { name: string; code: string; phone: string; createdAt: number }[]
    return typed
      .filter((u) => (adminUserFilter === 'new' ? isNewUser(u.createdAt) : adminUserFilter === 'old' ? !isNewUser(u.createdAt) : true))
      .filter((u) => {
        const q = adminUserSearch.trim()
        if (!q) return true
        return [u.name, u.code, u.phone].join(' ').includes(q)
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)) as unknown as T[]
  }
  const adminDriverUsers = filterAdminUsers(state.drivers)
  const adminPassengerUsers = filterAdminUsers(state.passengers)
  // بطاقات السواقين المستنية المراجعة — كل السواقين مش سواق الجهاز بس
  const pendingIdCards = [
    ...state.drivers.filter((d) => d.idCardUrl && d.idCardStatus === 'pending'),
    ...(state.driver.idCardUrl && state.driver.idCardStatus === 'pending' && !state.drivers.some((d) => d.code === state.driver.code) ? [state.driver] : []),
  ]
  async function reviewDriverIdCard(code: string, status: 'approved' | 'rejected') {
    void saveDoc('drivers', code, { idCardStatus: status })
    setState((s) => ({
      ...s,
      drivers: s.drivers.map((d) => (d.code === code ? { ...d, idCardStatus: status } : d)),
      driver: s.driver.code === code ? { ...s.driver, idCardStatus: status } : s.driver,
    }))
  }
  // (v23) لوحة إحصائيات الأدمن الكاملة — من الـ state الموجود، من غير تغيير سكيما.
  // قاعدة الفلترة الزمنية: الطلبات (مشاوير/أوردرات مطاعم) بتتعدّ بتاريخ الإنشاء
  // createdAt؛ والمكتمل منها (الأجرة/العمولة) بتاريخ الإتمام completedAt؛
  // والملغاة بتاريخ الإلغاء cancelledAt. الكباتن والعملاء والمطاعم والمديونية
  // لقطة لحظية (مش بالفترة) ما عدا «أفضل الكباتن» فبحسب رحلات الفترة.
  const statsPeriodStartMs = (() => {
    if (statsPeriod === 'all') return 0
    if (statsPeriod === '7d') return Date.now() - 7 * 24 * 60 * 60 * 1000
    if (statsPeriod === '30d') return Date.now() - 30 * 24 * 60 * 60 * 1000
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    return t.getTime()
  })()
  const statsPeriodLabel =
    statsPeriod === 'today' ? 'اليوم' : statsPeriod === '7d' ? 'آخر 7 أيام' : statsPeriod === '30d' ? 'آخر 30 يوم' : 'كل الفترات'
  const inStatsPeriod = (ts: number | null | undefined) => (ts ?? 0) >= statsPeriodStartMs
  const topReasons = (items: (string | null | undefined)[], top = 3) => {
    const counts = new Map<string, number>()
    for (const r of items) counts.set(r?.trim() ? r.trim() : 'من غير سبب', (counts.get(r?.trim() ? r.trim() : 'من غير سبب') ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, top)
  }
  const dashRides = state.rides.filter((r) => inStatsPeriod(r.createdAt))
  const dashRidesCompleted = state.rides.filter((r) => r.status === 'completed' && inStatsPeriod(r.completedAt ?? r.createdAt))
  const dashRidesCancelled = state.rides.filter((r) => r.status === 'cancelled' && inStatsPeriod(r.cancelledAt ?? r.createdAt))
  const dashOrders = state.restaurantOrders.filter((o) => inStatsPeriod(o.createdAt))
  const dashOrdersLive = dashOrders.filter((o) => o.status !== 'cancelled')
  // (v35) التحويلات بتتعدّ بتاريخ التحويل مش تاريخ إنشاء الطلب — طلب
  // اتحوّل النهاردة (7551 اتحوّل مرتين 4 ديسمبر) كان بيختفي من فلتر
  // «اليوم» عشان اتخلق قبل كده. والطلبات القديمة محتفظة بآخر سبب
  // بس، فالإجمالي بيعدّ transferCount والرسم بيعدّ الأسباب الموجودة.
  const dashTransferredOrders = state.restaurantOrders.filter((o) => (o.transferCount || 0) > 0 && inStatsPeriod(o.transferredAt ?? o.createdAt))
  const dashTopDrivers = (() => {
    const byCode = new Map<string, { count: number; fares: number }>()
    for (const r of dashRidesCompleted) {
      if (!r.driverCode) continue
      const e = byCode.get(r.driverCode) ?? { count: 0, fares: 0 }
      e.count += 1
      e.fares += r.fare
      byCode.set(r.driverCode, e)
    }
    return [...byCode.entries()]
      .sort((a, b) => b[1].count - a[1].count || b[1].fares - a[1].fares)
      .slice(0, 3)
      .map(([code, v]) => ({ code, name: state.drivers.find((d) => d.code === code)?.name || 'كابتن', count: v.count, fares: v.fares }))
  })()
  // (v38) نسبة عمولة المطعم لطلب معيّن — نفس مصدر الحسابات
  // (نسبة المطعم نفسه، وإلا 10%)، عشان الإحصائيات والحسابات
  // يحسبوا العمولة من نفس القاعدة.
  const restaurantRateOf = (o: RestaurantOrder) =>
    state.restaurants.find((r) => r.id === o.restaurantId)?.commissionRate ?? 0.1
  const adminStats = {
    // المشاوير
    ridesTotal: dashRides.length,
    ridesCompleted: dashRides.filter((r) => r.status === 'completed').length,
    ridesCancelled: dashRides.filter((r) => r.status === 'cancelled').length,
    ridesActive: dashRides.filter((r) => r.status !== 'completed' && r.status !== 'cancelled').length,
    ridesTuktuk: dashRides.filter((r) => r.serviceKind === 'ride_tuktuk').length,
    ridesMotorcycle: dashRides.filter((r) => r.serviceKind === 'ride_motorcycle').length,
    ridesDelivery: dashRides.filter((r) => r.serviceKind === 'delivery').length,
    ridesFaresTotal: dashRidesCompleted.reduce((s, r) => s + r.fare, 0),
    ridesFareAvg: dashRidesCompleted.length ? Math.round(dashRidesCompleted.reduce((s, r) => s + r.fare, 0) / dashRidesCompleted.length) : 0,
    cancelReasons: topReasons(dashRidesCancelled.map((r) => r.cancelReason)),
    // أوردرات المطاعم
    // (v38) إجمالي الأوردرات بيعدّ كل الأوردرات في الفترة — بما فيها
    // الملغاة — عشان الرقم يساوي مجموع بطاقات الحالات تحته (بيتجهز +
    // جاهز + استلمها + اتوصلت + ملغاة). قبل كده كان بيستبعد الملغاة
    // فكان بيطلع 3 والبطاقات بتقول 6.
    ordersTotal: dashOrders.length,
    ordersPreparing: dashOrders.filter((o) => o.status === 'new' || o.status === 'confirmed' || o.status === 'preparing').length,
    ordersReady: dashOrders.filter((o) => o.status === 'ready').length,
    ordersPickedUp: dashOrders.filter((o) => o.status === 'picked_up').length,
    ordersDelivered: dashOrders.filter((o) => o.status === 'delivered').length,
    ordersCancelled: dashOrders.filter((o) => o.status === 'cancelled').length,
    ordersFoodTotal: dashOrdersLive.reduce((s, o) => s + o.foodTotal, 0),
    ordersDeliveryFees: dashOrdersLive.reduce((s, o) => s + o.deliveryFee, 0),
    // (v38) عمولة المطاعم = اللي اتوصلت بس — نفس قاعدة صفحة الحسابات.
    // قبل كده كانت بتجمع كل الأوردرات مش الملغاة (بيتجهز/جاهز كمان)
    // فكانت بتطلع 96 والحسابات 27 لنفس الأوردرات.
    ordersCommission: deliveredOrdersCommission(dashOrders, restaurantRateOf),
    ordersAvg: dashOrdersLive.length ? Math.round(dashOrdersLive.reduce((s, o) => s + o.foodTotal, 0) / dashOrdersLive.length) : 0,
    transfersCount: dashTransferredOrders.reduce((s, o) => s + (o.transferCount || 0), 0),
    transferReasons: topReasons(dashTransferredOrders.flatMap((o) => (o.transferReasons && o.transferReasons.length > 0 ? o.transferReasons : (o.transferCount || 0) > 0 ? [o.transferReason] : []))),
    // (v36) تحويلات قديمة من غير سبب مسجّل: الطلبات اللي قبل v34 مكنش
    // فيها transferReasons[] (آخر سبب بس اللي كان بيتسجل)، فالإجمالي
    // بيعدّ transferCount والرسم بيعدّ الأسباب الموجودة — الفرق ده
    // بيتعرض صراحةً عشان الرقمين ميناقضوش بعض أبداً (7551: إجمالي 2،
    // سبب معروف 1، تحويلة قديمة من غير سبب 1).
    transferUntracked: Math.max(0, dashTransferredOrders.reduce((s, o) => s + (o.transferCount || 0), 0)
      - dashTransferredOrders.flatMap((o) => (o.transferReasons && o.transferReasons.length > 0 ? o.transferReasons : (o.transferCount || 0) > 0 ? [o.transferReason] : [])).length),
    // (v36) تفصيلة التحويلات حسب الطلب — رقم الطلب + عدد التحويلات.
    transfersByOrder: [...dashTransferredOrders]
      .sort((a, b) => (b.transferCount || 0) - (a.transferCount || 0))
      .map((o) => ({ id: o.id, no: displayNoFor(o.orderNo, o.id), count: o.transferCount || 0 })),
    // الكباتن (لقطة لحظية ما عدا الأفضل ففي الفترة)
    driversTotal: state.drivers.length,
    driversOnline: state.drivers.filter((d) => d.online).length,
    driversTuktuk: state.drivers.filter((d) => (d.vehicleType || 'tuk-tuk') === 'tuk-tuk').length,
    driversMotorcycle: state.drivers.filter((d) => d.vehicleType === 'motorcycle').length,
    // (v69) الكباتن حسب الدور — مناديب توصيل وكباتن مشاوير.
    driversCouriers: state.drivers.filter((d) => driverRoleOf(d) === 'courier').length,
    driversRiders: state.drivers.filter((d) => driverRoleOf(d) === 'rider').length,
    driversDebt: state.drivers.reduce((s, d) => s + (d.debt || 0), 0),
    driversPaid: state.drivers.reduce((s, d) => s + (d.totalPaid || 0), 0),
    topDrivers: dashTopDrivers,
    // العملاء والمطاعم
    passengersTotal: state.passengers.length,
    restaurantsTotal: state.restaurants.length,
    restaurantsApproved: state.restaurants.filter((r) => r.approved).length,
    restaurantsPending: state.restaurants.filter((r) => !r.approved).length,
    // الفلوس
    cashToCollect: dashOrders.filter((o) => o.status === 'delivered').reduce((s, o) => s + o.foodTotal - (o.discountEgp ?? 0) + o.deliveryFee, 0),
    // (v38) العمولات كلها من اللي اتوصلت بس (مطاعم) + المشاوير
    // المكتملة بس. قبل كده «عمولات مستحقة» كانت بتجمع عمولة مطاعم
    // كل الأوردرات مش الملغاة (96) + عمولة مشاوير مكتملة (6) =
    // 102 — رقم مبيطابقش لا 96 ولا 27 ومكنش مكتوب عليه إيه جواه.
    // دلوقتي كل رقم ليه تفصيلة ظاهرة تحته (مطاعم • مشاوير).
    commissionsPeriodRides:
      Math.round(dashRidesCompleted.reduce((s, r) => s + commissionFor(r.fare, state.admin.rideCommissionRate), 0) * 100) / 100,
    commissionsPeriodRestaurants: deliveredOrdersCommission(dashOrders, restaurantRateOf),
    commissionsPeriod:
      Math.round(
        (dashRidesCompleted.reduce((s, r) => s + commissionFor(r.fare, state.admin.rideCommissionRate), 0) +
          deliveredOrdersCommission(dashOrders, restaurantRateOf)) * 100,
      ) / 100,
    commissionsDueRides:
      Math.round(state.rides.filter((r) => r.status === 'completed').reduce((s, r) => s + commissionFor(r.fare, state.admin.rideCommissionRate), 0) * 100) / 100,
    commissionsDueRestaurants: deliveredOrdersCommission(state.restaurantOrders, restaurantRateOf),
    commissionsDue:
      Math.round(
        (state.rides.filter((r) => r.status === 'completed').reduce((s, r) => s + commissionFor(r.fare, state.admin.rideCommissionRate), 0) +
          deliveredOrdersCommission(state.restaurantOrders, restaurantRateOf)) * 100,
      ) / 100,
  }
  const adminActivity = [
    ...state.rides.map((r) => ({ at: r.createdAt, text: `مشوار ${r.orderNo} — ${r.pickup.label} → ${r.destination.label} — ${money(r.fare)}` })),
    ...state.restaurantOrders.map((o) => ({ at: o.createdAt, text: `طلب مطعم #${displayNoFor(o.orderNo, o.id)} من ${o.restaurantName} — ${money(o.foodTotal - (o.discountEgp ?? 0) + o.deliveryFee)} — ${RESTAURANT_ORDER_LABELS[o.status]}` })),
    ...state.payments.map((p) => ({ at: p.createdAt, text: `تحويل من ${displayDriverName({ name: p.driverName, code: p.driverCode })} — ${money(p.amount)} — ${paymentStatusLabel(p.status)}` })),
    ...state.drivers.map((d) => ({ at: d.createdAt || 0, text: `سواق جديد سجّل: ${d.name} (${d.code})` })),
  ]
    .filter((e) => e.at > 0)
    .sort((a, b) => b.at - a.at)
    .slice(0, 10)
  // (v37) حسابات المطاعم الشهرية — من الأوردرات الموجودة في الـ state، من
  // غير سكيما جديدة. الشهور من تواريخ إنشاء الأوردرات (الأحدث أولاً) +
  // الشهر الحالي دايماً موجود حتى لو لسه مفيش أوردرات فيه. الصفوف مرتبة
  // بالأكبر عمولة أولاً (أكبر مستحق أولاً — عشان التحصيل).
  const accountsMonths = useMemo(() => {
    const keys = new Set<string>()
    for (const o of state.restaurantOrders) if (o.createdAt) keys.add(monthKeyOf(o.createdAt))
    keys.add(monthKeyOf(Date.now()))
    return [...keys].sort().reverse()
  }, [state.restaurantOrders])
  const accountsMonthOrders = useMemo(
    () => state.restaurantOrders.filter((o) => o.createdAt && monthKeyOf(o.createdAt) === accountsMonth),
    [state.restaurantOrders, accountsMonth],
  )
  const accountsRows = useMemo(() => {
    const byId = new Map<string, { id: string; name: string; orders: RestaurantOrder[] }>()
    for (const o of accountsMonthOrders) {
      const rest = state.restaurants.find((r) => r.id === o.restaurantId)
      const entry = byId.get(o.restaurantId) ?? { id: o.restaurantId, name: rest?.name ?? o.restaurantName ?? 'مطعم', orders: [] as RestaurantOrder[] }
      entry.orders.push(o)
      byId.set(o.restaurantId, entry)
    }
    return [...byId.values()]
      .map((e) => ({ ...e, totals: restaurantMonthTotals(e.orders, state.restaurants.find((r) => r.id === e.id)?.commissionRate ?? 0.1) }))
      .sort((a, b) => b.totals.commission - a.totals.commission || a.name.localeCompare(b.name, 'ar'))
  }, [accountsMonthOrders, state.restaurants])
  // المطعم اللي كشفه مفتوح — null = قايمة المطاعم.
  const accountsSelected = accountsRestaurantId ? accountsRows.find((r) => r.id === accountsRestaurantId) ?? null : null
  const accountsSelectedOrders = useMemo(
    () => (accountsSelected ? [...accountsSelected.orders].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)) : []),
    [accountsSelected],
  )
  // (v73) مستحقات المناديب اليومية (التحصيل اليومي) — بتاريخ النهاردة
  // بتوقيت القاهرة، مرتبة بأكبر مستحق الأول.
  const todayDues = useMemo(
    () => state.courierDues.filter((d) => d.date === cairoDateStr(nowTick)).sort((a, b) => b.total - a.total),
    [state.courierDues, nowTick],
  )
  // (v2) شارة "جديد" على زر الإدارة — بطاقات مستنية + مطاعم غير معتمدة + دعم محتاج تدخلك
  /** (v83) عدد طلبات تسجيل الكباتن المعلقة — شارة على بلاطة القسم
   *  وجزء من عدّاد الإدارة في الفوتر. */
  const pendingCaptainApps = state.captainApplications.filter((a) => a.status === 'pending').length
  const pendingAdminCount =
    pendingIdCards.length +
    state.restaurants.filter((r) => !r.approved).length +
    state.supportChats.filter((c) => c.needsAdmin).length +
    pendingCaptainApps

  /** الأدمن يقلب مفتاح الإطلاق (v44) — يشتغل فوراً من غير تحديث للتطبيق:
   *  الركاب بيقروا العلم من السيرفر في كل مرة قبل إنشاء الطلب.
   *  (v7) بنتأكد من السيرفر بعد الحفظ: لو الحفظ فشل (مثلاً قواعد
   *  Firestore مقفولة) الحالة المحلية كانت بتتقلب كأن التشغيل نجح،
   *  فبنقرا القيمة المتحقق منها من السيرفر وبنعرضها هي بس. */
  async function toggleLaunch() {
    const next = !launch.launched
    setLaunchBusy(true)
    await saveDoc('settings', 'launch', { launched: next, driversTarget: launch.driversTarget })
    const verified = await loadLaunch()
    setLaunchBusy(false)
    if (verified.launched !== next) {
      setLaunch(verified)
      showNotice(
        next
          ? 'التشغيل ما اتحفظش على السيرفر — قواعد Firestore مقفولة، افتحها من الكونسول وبعدها شغّل الخدمة تاني'
          : 'الإيقاف ما اتحفظش على السيرفر — قواعد Firestore مقفولة، افتحها من الكونسول وبعدها وقّف الخدمة تاني',
      )
      return
    }
    setLaunch(verified)
    showNotice(next ? 'الخدمة اشتغلت للركاب ✅ — الطلبات مفتوحة دلوقتي.' : 'وقّفنا الطلبات مؤقتاً — الركاب هيشوفوا رسالة الانتظار.')
  }

  // (v48) حفظ رقم محفظة الأدمن على السيرفر — قبل كده كان محلي بس على
  // جهاز صلاح، فالسواقين على موبايلاتهم كانوا بيشوفوا «لم يحددها الأدمن بعد».
  // (v2) بيحفظ إعدادات الأدمن كلها (المحفظة + الأسعار + العمولات).
  function saveAdminWallet() {
    const a = stateRef.current.admin
    void saveAdminSettings(a)
    showNotice('إعدادات الأدمن اتحفظت — السواقين والعملاء هيشوفوها على موبايلاتهم.')
  }

  /** (v2) حفظ الأسعار والعمولات بعد تقييدها بحدود منطقية. */
  function saveAdminPricing() {
    const a = stateRef.current.admin
    const clamped: AdminSettings = {
      ...a,
      tuktukBaseFare: Math.max(FARE_MIN, Math.min(FARE_MAX, a.tuktukBaseFare || 15)),
      motorcycleBaseFare: Math.max(FARE_MIN, Math.min(FARE_MAX, a.motorcycleBaseFare || 20)),
      rideCommissionRate: Math.max(0, Math.min(0.5, a.rideCommissionRate || 0)),
      restaurantCommissionRate: Math.max(0, Math.min(0.5, a.restaurantCommissionRate || 0)),
      deliveryFee: Math.max(0, Math.min(FARE_MAX, a.deliveryFee || 8)),
      deliveryBaseFee: Math.max(0, Math.min(FARE_MAX, a.deliveryBaseFee || 15)),
      deliveryPerKm: Math.max(0, Math.min(FARE_MAX, a.deliveryPerKm || 5)),
      restaurantRadiusKm: Math.max(1, Math.min(50, a.restaurantRadiusKm || 15)),
      suggestedBaseFare: Math.max(0, Math.min(FARE_MAX, a.suggestedBaseFare ?? 10)),
      suggestedPerKm: Math.max(0, Math.min(FARE_MAX, a.suggestedPerKm ?? 5)),
      // (v68) شرائح التوصيل الثابتة + مواعيد الشفتات + المرتب الافتراضي.
      restaurantTier1Km: Math.max(1, Math.min(50, a.restaurantTier1Km ?? 5)),
      restaurantTier1Fee: Math.max(0, Math.min(FARE_MAX, a.restaurantTier1Fee ?? 20)),
      restaurantTier2Km: Math.max(1, Math.min(50, a.restaurantTier2Km ?? 7)),
      restaurantTier2Fee: Math.max(0, Math.min(FARE_MAX, a.restaurantTier2Fee ?? 25)),
      restaurantTierMaxKm: Math.max(1, Math.min(50, a.restaurantTierMaxKm ?? 10)),
      restaurantTier3Fee: Math.max(0, Math.min(FARE_MAX, a.restaurantTier3Fee ?? 30)),
      restaurantExtraPerKm: Math.max(0, Math.min(FARE_MAX, a.restaurantExtraPerKm ?? 3)),
      restaurantHardMaxKm: Math.max(1, Math.min(50, a.restaurantHardMaxKm ?? 15)),
      shift1Start: Math.max(0, Math.min(23, a.shift1Start ?? 12)),
      shift1End: Math.max(1, Math.min(24, a.shift1End ?? 24)),
      shift2Start: Math.max(0, Math.min(23, a.shift2Start ?? 15)),
      shift2End: Math.max(0, Math.min(24, a.shift2End ?? 3)),
      defaultMonthlySalary: Math.max(0, a.defaultMonthlySalary ?? 8000),
    }
    update({ admin: clamped })
    void saveAdminSettings(clamped)
    showNotice('الأسعار والعمولات اتحفظت — بتتطبق على كل الأجهزة فوراً.')
  }

  /** يبعت رسالتي في شات الدعم (v50) — من رقمي ودوري واسمي، على الخيط
   *  النشط (خيط الطلب المفتوح أو الشات العام — v64). */
  async function sendMySupportMessage() {
    const text = supportDraft.trim()
    if (!text || supportBusy || !mySupportPhone || appRole === null) return
    setSupportBusy(true)
    const ok = await sendSupportMessage({ phone: mySupportPhone, role: appRole, name: mySupportName, sender: 'customer', text, threadId: myActiveSupportThreadId, order: supportChatOrder ? { id: supportChatOrder.id, no: supportChatOrder.orderNo, kind: supportChatOrder.kind } : null })
    setSupportBusy(false)
    if (!ok) {
      showNotice('مقدرناش نبعت رسالتك — اتأكد من النت وحاول تاني.')
      return
    }
    setSupportDraft('')
  }

  /** يبعت رد الأدمن في المحادثة المفتوحة (v50). */
  async function sendAdminSupportReply() {
    const text = adminSupportDraft.trim()
    const chat = adminSupportChat
    if (!text || adminSupportBusy || !chat) return
    setAdminSupportBusy(true)
    const ok = await sendSupportMessage({ phone: chat.phone, role: chat.role, name: chat.name, sender: 'admin', text, threadId: chat.id, order: chat.orderId ? { id: chat.orderId, no: chat.orderNo ?? '', kind: chat.orderKind ?? 'ride' } : null })
    setAdminSupportBusy(false)
    if (!ok) {
      showNotice('مقدرناش نبعت الرد — اتأكد من النت وحاول تاني.')
      return
    }
    setAdminSupportDraft('')
    markSupportChatSeen(chat.id)
  }

  // (v25) الطلب الحالي — الشات الحي مع الدعم متاح بس لما يكون مع المستخدم
  // طلب حالي (مشوار نشط أو أوردر مطعم نشط). البلاغات شغالة دايماً من غير قيد.
  const myPassengerActiveRestaurantOrders = state.restaurantOrders.filter((o) => passengerPhone !== null && o.customerPhone === passengerPhone && ['new', 'confirmed', 'preparing', 'ready', 'picked_up'].includes(o.status))
  const hasCurrentOrder = appRole === 'driver'
    ? (!!myCurrentRide || !!myActiveRestaurantOrder || state.rides.some((r) => r.driverCode === myDriverCode && ['searching', 'matched', 'driver_arrived', 'on_trip'].includes(r.status)))
    : (!!activeRide || myPassengerActiveRestaurantOrders.length > 0)

  /** سطر واحد لطلب في قوايم الدعم — مشوار أو أوردر مطعم */
  function supportOrderItemForRide(r: Ride): SupportOrderItem {
    return { kind: 'ride', id: r.orderNo, orderNo: r.orderNo, label: `مشوار ${r.orderNo}`, sub: `${rideStatusLabel(r.status)} — ${money(r.fare)} — من ${r.pickup.label} → ${r.destination.label}`, at: r.createdAt }
  }
  /** (v64) عنصر طلب من تذكرة دعم — عشان «افتح شات الطلب» من «تذاكري»
   *  يفتح خيط الطلب ده. بيدوّر على الطلب الحي الأول، ولو مش موجود
   *  (طلب قديم) بيبني العنصر من بيانات التذكرة نفسها. */
  function supportOrderItemForTicket(t: SupportTicket): SupportOrderItem | null {
    if (!t.orderId) return null
    if (t.orderKind === 'restaurant') {
      const o = state.restaurantOrders.find((x) => x.id === t.orderId)
      if (o) return supportOrderItemForRestaurantOrder(o)
    }
    if (t.orderKind === 'ride') {
      const r = state.rides.find((x) => x.orderNo === t.orderId || (t.orderNo != null && x.orderNo.replace(/^#/, '') === t.orderNo.replace(/^#/, '')))
      if (r) return supportOrderItemForRide(r)
    }
    const no = t.orderKind === 'ride' ? (t.orderNo ?? t.orderId ?? '').replace(/^#/, '') : displayNoFor(t.orderNo, t.orderId ?? '')
    return { kind: t.orderKind ?? 'ride', id: t.orderId, orderNo: no, label: `طلب #${no}`, sub: t.problemLabel, at: Date.parse(t.createdAt) || 0 }
  }
  function supportOrderItemForRestaurantOrder(o: RestaurantOrder): SupportOrderItem {
    // (v34) رقم الطلب كان بيختفي لما orderNo يكون null (طلبات قديمة)
    // — «طلب مطعم » فاضية. displayNoFor بيستخرج الرقم من الـ id.
    return { kind: 'restaurant', id: o.id, orderNo: displayNoFor(o.orderNo, o.id), label: `طلب مطعم #${displayNoFor(o.orderNo, o.id)}`, sub: `${o.restaurantName} — ${money(o.foodTotal - (o.discountEgp ?? 0) + o.deliveryFee)} — ${RESTAURANT_ORDER_LABELS[o.status]}`, at: o.createdAt }
  }
  // الطلبات الحالية بتاعتي (كابتن: مشواره + أوردر المطعم المسند له؛ عميل: مشواره + أوردراته النشطة)
  const supportCurrentOrders: SupportOrderItem[] = appRole === 'driver'
    ? [
        ...(myCurrentRide ? [supportOrderItemForRide(myCurrentRide)] : []),
        ...(myActiveRestaurantOrder ? [supportOrderItemForRestaurantOrder(myActiveRestaurantOrder)] : []),
      ]
    : [
        ...(activeRide ? [supportOrderItemForRide(activeRide)] : []),
        ...myPassengerActiveRestaurantOrders.map(supportOrderItemForRestaurantOrder),
      ]
  // الطلبات السابقة بتاعتي (مكتملة + ملغاة) — الأحدث أولاً، 20 بس
  const supportPastOrders: SupportOrderItem[] = (appRole === 'driver'
    ? [
        ...myPastRides.map(supportOrderItemForRide),
        ...state.restaurantOrders.filter((o) => o.driverCode === state.driver.code && (o.status === 'delivered' || o.status === 'cancelled')).map(supportOrderItemForRestaurantOrder),
      ]
    : [
        ...myPassengerRides.filter((r) => r.status === 'completed' || r.status === 'cancelled').map(supportOrderItemForRide),
        ...state.restaurantOrders.filter((o) => passengerPhone !== null && o.customerPhone === passengerPhone && (o.status === 'delivered' || o.status === 'cancelled')).map(supportOrderItemForRestaurantOrder),
      ]
  ).sort((a, b) => b.at - a.at).slice(0, 20)

  /** مرحلة أوردر المطعم في قايمة الدعم — قبل الاستلام أو بعده (المشاوير ملهاش مرحلة) */
  function supportOrderStage(item: SupportOrderItem): 'beforePickup' | 'afterPickup' | null {
    if (item.kind !== 'restaurant') return null
    const o = state.restaurantOrders.find((x) => x.id === item.id)
    if (!o) return null
    return o.status === 'picked_up' ? 'afterPickup' : 'beforePickup'
  }

  /** يبعت بلاغ دعم منظّم — بينشئ التذكرة + رسالة في شات الدعم بتاعك
   *  (عشان الرد يوصلك هناك). الشات الحي بيتفتح بس لو معاك طلب حالي —
   *  غير كده تأكيد بس، والرد هيوصلك في الشات بعدين (قاعدة v25). */
  /** عدّاد الرسايل غير المقروءة في خيط شات طلب — 0 لو الخيط لسه متعملش */
  function orderChatUnread(threadId: string, side: 'driver' | 'customer'): number {
    const c = orderChats[threadId]
    if (!c) return 0
    return side === 'driver' ? c.unreadDriver : c.unreadCustomer
  }

  /** الشارة الحمرا بعدّاد غير المقروء — بتتحط جوّه زرار الشات */
  function orderChatBadge(threadId: string, side: 'driver' | 'customer') {
    const n = orderChatUnread(threadId, side)
    return n > 0 ? <span className="kh-cart-badge">{n}</span> : null
  }

  /** يفتح شات طلب مطعم — الكابتن بيشوف اسم العميل، والعميل بيشوف اسم الكابتن */
  function openOrderChatForRestaurant(o: RestaurantOrder) {
    if (appRole === null) return
    setOrderChatOpen({
      threadId: orderChatThreadId('restaurant', o.id),
      kind: 'restaurant', orderId: o.id, orderNo: displayNoFor(o.orderNo, o.id),
      customerPhone: o.customerPhone, customerName: displayCustomerName(o),
      driverCode: o.driverCode ?? '', driverName: o.driverName ?? '',
      title: appRole === 'driver' ? displayCustomerName(o) : driverTitle({ name: o.driverName, phone: o.driverPhone }),
    })
    setOrderChatDraft('')
  }

  /** يفتح شات مشوار — نفس المنطق، بس بيانات المشوار */
  function openOrderChatForRide(r: Ride) {
    if (appRole === null) return
    setOrderChatOpen({
      threadId: orderChatThreadId('ride', r.orderNo),
      kind: 'ride', orderId: r.orderNo, orderNo: r.orderNo.replace(/^#/, ''),
      customerPhone: r.passengerPhone, customerName: r.passengerName,
      driverCode: r.driverCode ?? '', driverName: r.driverName ?? '',
      title: appRole === 'driver' ? r.passengerName : driverTitle({ name: r.driverName, phone: r.driverPhone }),
    })
    setOrderChatDraft('')
  }

  /** يبعت رسالتي في شات الطلب المفتوح */
  async function sendOrderChatUi() {
    const open = orderChatOpen
    if (!open || !orderChatDraft.trim() || orderChatBusy || appRole === null) return
    const text = orderChatDraft.trim()
    const mySide = appRole === 'driver' ? 'driver' : 'customer'
    setOrderChatBusy(true)
    setOrderChatDraft('')
    const ok = await sendOrderChatMessage(open.threadId, mySide, text, {
      orderId: open.orderId, orderNo: open.orderNo, orderKind: open.kind,
      customerPhone: open.customerPhone, customerName: open.customerName,
      driverCode: open.driverCode, driverName: open.driverName,
    })
    setOrderChatBusy(false)
    if (!ok) {
      setOrderChatDraft(text)
      showNotice('مقدرناش نبعت الرسالة — اتأكد من النت وحاول تاني.')
    }
  }

  /** (v28) زرار «العميل مش بيرد» — بلاغ «العميل مش بيرد» مربوط
   *  بالطلب، مرة واحدة بس: لو بلاغ مفتوح لنفس الطلب والمشكلة موجود أصلاً
   *  بيقول «تم الإبلاغ قبل كده» من غير بلاغ مكرر. */
  async function reportCustomerUnreachable(order: { kind: 'ride' | 'restaurant'; orderId: string; orderNo: string }) {
    if (!mySupportPhone || appRole !== 'driver') {
      showNotice('سجّل برقم تليفونك الأول.')
      return
    }
    const dup = myTickets.some((t) => t.status === 'open' && t.orderId === order.orderId && t.problemKey === 'العميل مش بيرد')
    if (dup) {
      showNotice('تم الإبلاغ قبل كده ✅ — الدعم شايف البلاغ.')
      return
    }
    const id = await createSupportTicket({
      reporterPhone: mySupportPhone,
      reporterRole: 'driver',
      reporterName: mySupportName,
      kind: 'order',
      orderId: order.orderId,
      orderNo: order.orderNo,
      orderKind: order.kind,
      stage: 'afterPickup',
      problemKey: 'العميل مش بيرد',
      problemLabel: 'العميل مش بيرد',
    })
    if (!id) {
      showNotice('مقدرناش نبعت البلاغ — اتأكد من النت وحاول تاني.')
      return
    }
    await sendSupportMessage({ phone: mySupportPhone, role: 'driver', name: mySupportName, sender: 'customer', text: `🎧 بلاغ جديد: العميل مش بيرد — طلب #${order.orderNo.replace(/^#/, '')}`, threadId: supportThreadIdFor(mySupportPhone, order.orderId), order: { id: order.orderId, no: order.orderNo, kind: order.kind } })
    showNotice('تم إبلاغ الدعم ✅')
  }

  async function submitSupportTicket(input: {
    kind: SupportTicket['kind']
    order: SupportOrderItem | null
    stage: SupportTicket['stage']
    problem: string
    detail?: string
  }) {
    if (!mySupportPhone || appRole === null) {
      showNotice('سجّل برقم تليفونك الأول.')
      return
    }
    // (v66) منع التكرار — لو فيه بلاغ مفتوح لنفس الطلب ونفس المشكلة
    // (أو نفس المشكلة الشخصية ونفس التفاصيل)، منعملش تذكرة جديدة
    // ولا رسالة نظام جديدة — نفتح خيط البلاغ الموجود على طول.
    // نفس نمط reportCustomerUnreachable (الدالة اتشالت في v96 مع زرار
    // إلغاء العميل — الإلغاء من الدعم بس دلوقتي).
    // (myTickets اشتراك حي برقم المُبلِّغ، فالبلاغ اللي اتعمل من
    // دقيقتين باين فيه). من غير ده، الإبلاغ مرتين عن نفس المشكلة
    // كان بيعمل تذكرتين مفتوحتين على نفس الطلب.
    const dupTicket = myTickets.find((t) =>
      t.status === 'open' &&
      t.problemKey === input.problem &&
      (input.order
        ? t.orderId === input.order.id
        : t.orderId === null && (t.detail ?? '') === (input.detail?.trim() ?? ''))
    )
    if (dupTicket) {
      showNotice('البلاغ موجود أصلاً ✅ — الدعم شايفه')
      setSupportChatOrder(input.order)
      setSupportMenu({ view: 'chat' })
      return
    }
    const id = await createSupportTicket({
      reporterPhone: mySupportPhone,
      reporterRole: appRole,
      reporterName: mySupportName,
      kind: input.kind,
      orderId: input.order?.id ?? null,
      orderNo: input.order ? displayNoFor(input.order.orderNo, input.order.id) : null,
      orderKind: input.order?.kind ?? null,
      stage: input.stage,
      problemKey: input.problem,
      problemLabel: input.problem,
      // (v38) التفاصيل بتتحفظ على البلاغ نفسه — قبل كده كانت بتروح
      // لرسالة الشات بس، فالبلاغ في الكونسول كان بيبان «مشكلة
      // شخصية» من غير أي تفاصيل.
      detail: input.detail?.trim() ? input.detail.trim() : null,
    })
    if (!id) {
      showNotice('مقدرناش نبعت البلاغ — اتأكد من النت وحاول تاني.')
      return
    }
    await sendSupportMessage({ phone: mySupportPhone, role: appRole, name: mySupportName, sender: 'customer', text: `🎧 بلاغ جديد: ${input.problem}${input.detail ? ` — ${input.detail}` : ''}${input.order ? ` — طلب #${displayNoFor(input.order.orderNo, input.order.id)}` : ''}`, threadId: supportThreadIdFor(mySupportPhone, input.order?.id ?? null), order: input.order ? { id: input.order.id, no: displayNoFor(input.order.orderNo, input.order.id), kind: input.order.kind } : null })
    // (v36) البلاغ الشخصي بيروح لـ «تذاكري» عشان المستخدم يشوفه اتعمل —
    // قبل كده كان بيرجع للقايمة الرئيسية من غير أي أثر ظاهر.
    if (input.kind === 'personal') {
      setPersonalTicketProblem(null)
      setPersonalTicketText('')
      showNotice('تم إرسال البلاغ ✅ — هتلاقيه في «تذاكري»')
      setSupportMenu({ view: 'myTickets' })
      return
    }
    if (hasCurrentOrder) {
      // (v64) الشات اللي بيتفتح هو خيط الطلب اللي اتبلّغ عنه.
      setSupportChatOrder(input.order)
      setSupportMenu({ view: 'chat' })
    } else {
      setSupportChatOrder(input.order)
      showNotice('تم إرسال المشكلة للدعم ✅ هنرد عليك في الشات')
      setSupportMenu({ view: 'menu' })
    }
  }

  /** موظف الدعم يغيّر حالة مشوار — نفس ترتيب الحالات اللي الكابتن بيمشي
   *  عليه، بس من غير حارس «الكابتن بتاع الرحلة». عمولة 10% بتتسجل على
   *  ملف كابتن الرحلة نفسه (مش موظف الدعم) لما تتكتمل. */
  function supportSetRideStatus(orderNo: string, status: Ride['status']) {
    const ride = state.rides.find((r) => r.orderNo === orderNo)
    if (!ride) return
    if (ride.status === 'completed' || ride.status === 'cancelled') return
    const allowed: Record<string, string[]> = {
      driver_arrived: ['matched'],
      on_trip: ['driver_arrived'],
      completed: ['on_trip'],
    }
    if (!allowed[status]?.includes(ride.status)) return
    const next: Ride = { ...ride, status }
    if (status === 'driver_arrived' && !next.arrivedAt) next.arrivedAt = Date.now()
    if (status === 'completed' && !next.completedAt) next.completedAt = Date.now()
    update({ rides: state.rides.map((r) => (r.orderNo === orderNo ? next : r)) })
    void saveDoc('rides', orderNo, next as unknown as Record<string, unknown>)
    if (status === 'completed' && ride.driverCode) {
      void applyCommissionTx(ride.driverCode, commissionFor(ride.fare, state.admin.rideCommissionRate))
    }
    showNotice(`حالة الرحلة ${orderNo} بقت: ${rideStatusLabel(status)}`)
  }

  /** موظف الدعم يلغي مشوار شغال — من غير حارس الطرف، ومينفعش لرحلة مكتملة أو ملغاة. */
  function supportCancelRide(orderNo: string) {
    const ride = state.rides.find((r) => r.orderNo === orderNo)
    if (!ride) return
    if (ride.status === 'completed' || ride.status === 'cancelled') return
    const next: Ride = { ...ride, status: 'cancelled', cancelReason: 'ألغاه الدعم', cancelledBy: null, cancelledAt: Date.now() }
    update({ rides: state.rides.map((r) => (r.orderNo === orderNo ? next : r)) })
    void saveDoc('rides', orderNo, next as unknown as Record<string, unknown>)
    showNotice(`الرحلة ${orderNo} اتلغت.`)
  }

  /** موظف الدعم ينقل أوردر مطعم لكابتن تاني: بيفك الإسناد الأول (نفس
   *  معاملة التحويل بتاعة الكابتن) وبعدين يسنده للكابتن الجديد فوراً. */
  /** (v63) تحويل طلب من الأدمن/الدعم/المشرف لكابتن تاني — بيفك الإسناد
   *  وبعدين يسنده للجديد. (v68) تحويل العطل: لو الطلب مستلم ومعاه بلاغ
   *  عطل، التحويل بيتم بمعاملة مخصصة (الحالة بتفضل picked_up، والجديد
   *  بيستلم الأكل من العطلان نفسه) — والعطلان مش بيتحاسب على الأوردر
   *  خالص: التاني بيدفع له تمن الأكل كاش وهو بيستلم منه (تصحيح صلاح
   *  2026-12-06)، والطلب بيتحسب في تقرير التاني وعدد أوردراته. */
  async function transferOrderToCaptain(o: RestaurantOrder, d: DriverProfile, isBreakdown = false) {
    if (!o.driverCode) {
      showNotice('الطلب مش مسند لكابتن أصلاً.')
      return
    }
    // (v69) تحويل أوردر مطعم للمناديب بس — كابتن المشاوير مبياخدش
    // أوردرات مطاعم أصلاً.
    if (driverRoleOf(d) !== 'courier') {
      showNotice('الطلبات دي للمناديب بس — كابتن المشاوير مبياخدش أوردرات مطاعم.')
      return
    }
    if (isBreakdown && o.status === 'picked_up' && o.breakdown?.status === 'reported') {
      const res = await transferBreakdownOrderTx(o.id, d.code, d.name, d.phone)
      setSupportTransferPick(null)
      setMonitorTransferOrderId(null)
      if (!res.ok) {
        showNotice('تحويل العطل فشل — الطلب اتحوّل أو اتلغى خلاص.')
        return
      }
      void resolveBreakdownAlert(o.id)
      showNotice(`الطلب اتنقل للكابتن ${d.name} ✅ — هيستلم الأكل من ${o.breakdown?.name ?? 'الكابتن العطلان'} ويدفع له تمنه`)
      return
    }
    const released = await transferRestaurantOrderTx(o.id, o.driverCode, 'تحويل من الدعم')
    if (!released.ok) {
      showNotice('التحويل فشل — الطلب اتستلم أو اتحوّل خلاص.')
      return
    }
    const claimed = await claimRestaurantOrderTx(o.id, d.code, d.name, d.phone)
    setSupportTransferPick(null)
    setMonitorTransferOrderId(null)
    if (!claimed.ok) {
      showNotice('فكّينا الطلب من الكابتن بس مقدرناش نسنده للكابتن الجديد — الطلب رجع للمجموعة وهيتسند تلقائياً.')
      return
    }
    // (v68) تحويل عطل قبل الاستلام (الأكل لسه في المطعم): سجّل التحويل
    // على البلاغ عشان كارت الاستلام الخاص ميظهرش غلط للجديد.
    if (isBreakdown && o.breakdown) {
      void saveDoc('restaurantOrders', o.id, { breakdown: { ...o.breakdown, status: 'transferred', handoverTo: d.code, handoverToName: d.name } })
      void resolveBreakdownAlert(o.id)
    }
    showNotice(`الطلب اتنقل للكابتن ${d.name} ✅`)
  }

  /** (v68) اقفل تنبيه العطل المفتوح للطلب ده بعد تحويله — عشان التنبيه
   *  ميفضلش ظاهر للأدمن بعد ما اتحلّ. */
  async function resolveBreakdownAlert(orderId: string) {
    const alert = stateRef.current.monitoringAlerts.find((a) => a.kind === 'breakdown' && a.orderId === orderId && !a.resolved)
    if (alert) await saveDoc('monitoringAlerts', alert.id, { resolved: true })
  }

  /** موظف الدعم يعلّم بلاغ إنه اتحلّ — بيتسجل مين حلّه وامتى. */
  async function resolveSupportTicket(id: string) {
    await updateSupportTicket(id, { status: 'resolved', resolvedAt: new Date().toISOString(), resolvedBy: consoleActorPhone })
    // (v35) حلّ البلاغ هو اللي بيصفّر تصعيد «محتاجة تدخل الأدمن» على
    // محادثة المُبلِّغ — مش مجرد فتح الشات (فتحه كان بيصفّر التصعيد
    // بالغلط، فتذكرة TK-1796390600307 اتفكت من عند الأدمن من غير ما
    // تتحل). لو فيه بلاغات تانية مفتوحة على نفس المحادثة، الكرون
    // بيعيد التصعيد لو احتاج.
    const t = state.supportTickets.find((x) => x.id === id)
    // (v64) التصعيد بيتصفّر على خيط البلاغ نفسه (خيط الطلب أو الشات
    // العام) — مش على شات التليفون دايماً.
    if (t?.reporterPhone) void saveDoc('supportChats', supportThreadIdFor(t.reporterPhone, t.orderId), { needsAdmin: false })
    showNotice('البلاغ اتحلّ ✅')
  }

  /** يبعت رد موظف الدعم في المحادثة المفتوحة في الكونسول — بيظهر للعميل/الكابتن باسم «الدعم». */
  async function sendSupportConsoleReply() {
    const text = supportReplyDraft.trim()
    const chat = state.supportChats.find((c) => c.id === supportChatId)
    if (!text || supportReplyBusy || !chat) return
    setSupportReplyBusy(true)
    const ok = await sendSupportMessage({ phone: chat.phone, role: chat.role, name: chat.name, sender: 'support', text, threadId: chat.id, order: chat.orderId ? { id: chat.orderId, no: chat.orderNo ?? '', kind: chat.orderKind ?? 'ride' } : null })
    setSupportReplyBusy(false)
    if (!ok) {
      showNotice('مقدرناش نبعت الرد — اتأكد من النت وحاول تاني.')
      return
    }
    setSupportReplyDraft('')
    markSupportChatSeen(chat.id)
  }

  /** الأدمن يضيف رقم موظف دعم جديد — بيتطبَّع E.164 وبيتمنع التكرار. */
  async function addSupportPhone() {
    const e164 = toE164Phone(newSupportPhone.trim())
    if (!e164) {
      showNotice('رقم التليفون مش صحيح — اكتبه زي 015xxxxxxxxx.')
      return
    }
    if (supportPhones.includes(e164)) {
      showNotice('الرقم ده موجود أصلاً في موظفين الدعم.')
      return
    }
    const next = [...supportPhones, e164]
    await saveSupportPhones(next)
    setSupportPhones(next)
    setNewSupportPhone('')
    showNotice('موظف الدعم اتضاف ✅ — يقدر يدخل برقمه وكود التحقق.')
  }

  /** الأدمن يشيل رقم من موظفين الدعم — مش هيقدر يفتح كونسول الدعم تاني. */
  async function removeSupportPhone(phone: string) {
    const ok = await askConfirm({ title: 'تشيل موظف الدعم؟', message: `تشيل ${phone} من موظفين الدعم؟ مش هيقدر يفتح كونسول الدعم تاني.`, confirmLabel: 'شيله', danger: true })
    if (!ok) return
    const next = supportPhones.filter((p) => p !== phone)
    await saveSupportPhones(next)
    setSupportPhones(next)
    showNotice('موظف الدعم اتشال من القايمة.')
  }

  // (v68) موظفو المتابعة — نفس نمط موظفي الدعم: الأدمن بيضيف/يشيل أرقام،
  // والرقم بيفتح شاشة «المتابعة» (خريطة حية + تنبيهات + تحويل).
  const [newMonitoringPhone, setNewMonitoringPhone] = useState('')
  async function addMonitoringPhone() {
    const e164 = toE164Phone(newMonitoringPhone.trim())
    if (!e164) {
      showNotice('رقم التليفون مش صحيح — اكتبه زي 015xxxxxxxxx.')
      return
    }
    if (monitoringPhones.includes(e164)) {
      showNotice('الرقم ده موجود أصلاً في موظفي المتابعة.')
      return
    }
    const next = [...monitoringPhones, e164]
    await saveMonitoringPhones(next)
    setMonitoringPhones(next)
    setNewMonitoringPhone('')
    showNotice('موظف المتابعة اتضاف ✅ — يقدر يدخل برقمه وكود التحقق.')
  }
  async function removeMonitoringPhone(phone: string) {
    const ok = await askConfirm({ title: 'تشيل موظف المتابعة؟', message: `تشيل ${phone} من موظفي المتابعة؟ مش هيقدر يفتح شاشة المتابعة تاني.`, confirmLabel: 'شيله', danger: true })
    if (!ok) return
    const next = monitoringPhones.filter((p) => p !== phone)
    await saveMonitoringPhones(next)
    setMonitoringPhones(next)
    showNotice('موظف المتابعة اتشال من القايمة.')
  }

  /** (v68) تسوية مستحق كابتن للإدارة — الأدمن بيأكد إن الكابتن سلّم
   *  الفلوس اللي عليه (توصيل ومشاوير)، فالمستحق بيتصفّر وبيتضاف للمسدّد. */
  async function settleDriverOwed(d: DriverProfile) {
    const owed = d.owedToAdmin ?? 0
    if (owed <= 0) {
      showNotice('مفيش حاجة مستحقة على الكابتن ده.')
      return
    }
    const ok = await askConfirm({ title: 'الكابتن سلّم الفلوس؟', message: `${displayDriverName(d)} سلّم ${money(owed)} المستحقة عليه للإدارة؟`, confirmLabel: 'أيوه، استلمتها ✅' })
    if (!ok) return
    const res = await settleDriverOwedTx(d.code)
    if (res.ok) {
      showNotice(`تمت التسوية ✅ — ${money(owed)} اتسجّلت مسدّدة`)
    } else {
      showNotice('التسوية فشلت — اتأكد من النت وحاول تاني.')
    }
  }

  /** (v68) تسجيل مرتب شهري لكابتن — بيتعمل تلقائياً من لوحة المرتبات
   *  (زر «سجّل مرتب الشهر»)، والتأكيد هنا بيعمل سجل مدفوع للشهر. */
  async function markSalaryPaid(p: SalaryPayment) {
    if (p.paid) return
    const ok = await askConfirm({ title: 'المرتب اتدفع؟', message: `مرتب ${p.driverName} عن ${monthLabelAr(p.month)} (${money(p.amount)}) اتدفع؟`, confirmLabel: 'أيوه، اتدفع ✅' })
    if (!ok) return
    await saveSalaryPayment({ ...p, paid: true, paidAt: Date.now() })
    showNotice(`مرتب ${p.driverName} عن ${monthLabelAr(p.month)} اتسجّل مدفوع ✅`)
  }

  /** (v39) الأدمن ينشئ كود خصم جديد — الكود بحروف كبيرة وأرقام بس،
   *  النسبة 1–100، والسقف وتاريخ الانتهاء والحد الأقصى اختياريين
   *  (فاضي = من غير). الكود مبيتزرعش لوحده — الأدمن هو اللي بينشئه. */
  async function createPromoCode() {
    const code = promoFormCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!code) {
      showNotice('اكتب الكود الأول — حروف وأرقام بس.')
      return
    }
    const pct = parseInt(promoFormPct, 10)
    if (!pct || pct < 1 || pct > 100) {
      showNotice('نسبة الخصم لازم تكون بين 1 و 100.')
      return
    }
    if (promoCodes.some((c) => c.id === code)) {
      showNotice('الكود ده موجود أصلاً.')
      return
    }
    const cap = promoFormCap.trim() ? parseInt(promoFormCap, 10) : null
    if (cap != null && (!cap || cap < 1)) {
      showNotice('أقصى خصم لازم يكون رقم أكبر من صفر — أو سيبه فاضي من غير سقف.')
      return
    }
    const maxUses = promoFormMaxUses.trim() ? parseInt(promoFormMaxUses, 10) : null
    if (maxUses != null && (!maxUses || maxUses < 1)) {
      showNotice('الحد الأقصى للاستخدام لازم يكون رقم أكبر من صفر — أو سيبه فاضي من غير حد.')
      return
    }
    const expiresAt = promoFormExpiry ? new Date(`${promoFormExpiry}T23:59:59`).getTime() : null
    if (promoFormExpiry && Number.isNaN(expiresAt)) {
      showNotice('تاريخ الانتهاء مش صحيح.')
      return
    }
    setPromoFormBusy(true)
    try {
      const promo: PromoCode = {
        id: code,
        discountPct: pct,
        maxDiscountEgp: cap,
        appliesTo: 'restaurant',
        firstOrderOnly: promoFormFirstOrder,
        expiresAt,
        maxUses,
        usesCount: 0,
        active: true,
        createdAt: Date.now(),
        createdBy: verifiedDriverPhone || 'admin',
      }
      await savePromoCode(promo)
      setPromoFormCode('')
      setPromoFormPct('20')
      setPromoFormCap('25')
      setPromoFormExpiry('')
      setPromoFormMaxUses('')
      setPromoFormFirstOrder(true)
      showNotice(`الكود ${code} اتعمل ✅ — خصم ${pct}% لأول طلب مطعم.`)
    } finally {
      setPromoFormBusy(false)
    }
  }

  /** (v39) كام حساب شير نفس الـ IP — إشارة مساعدة للأدمن (مش قفل):
   *  واي فاي مشترك أو CGNAT ممكن يخلي حسابات مختلفة تظهر بنفس الـ IP. */
  const ipShareCount = (ip: string | null | undefined): number => {
    if (!ip) return 0
    return [...state.passengers, ...state.drivers].filter((a) => a.lastRegisterIp === ip).length
  }

  // شات الدعم (v50) — محادثة واحدة برقمك، والرد من الدعم بيوصلك لحظياً
  // الدعم (v10: شريط كحلي + فقاعات بنفس ألوان التطبيق — صياغة خاصة بالتطبيق ده)
  // (v25) الشات نفسه بقى فرع من قايمة الدعم — بيتفتح من القايمة بس لما
  // يكون معاك طلب حالي، أو بعد ما تبعت بلاغ عن طلب حالي.
  // (v34) شارة «فيه رد جديد» بتتشال لما العميل يفتح الشات ويقرا الرد —
  // قبل كده كانت بتفضل حتى بعد القراءة، لأن مفيش حاجة كانت بتحدّث
  // آخر نشاط للعميل بعد الرد. (v64) بتتشال على الخيط المفتوح بس.
  useEffect(() => {
    if (supportMenu.view !== 'chat' || !myActiveThreadHasReply || !mySupportPhone) return
    void saveDoc('supportChats', myActiveSupportThreadId, { lastCustomerAt: new Date().toISOString() })
  }, [supportMenu.view, myActiveThreadHasReply, mySupportPhone, myActiveSupportThreadId])

  const supportChatView = (
    <div className={appRole === 'driver' ? 'card kh-dark v78-page v78-support v79-chat' : 'card v78-page v78-support v79-chat'}>
      <div className="v79-chat-head">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button type="button" className="v79-chat-back" onClick={() => setSupportMenu({ view: 'menu' })}><ArrowRight size={16} /><span>رجوع</span></button>
          <span className="v79-chat-title">محادثة الدعم</span>
          {supportStatusPill}
        </div>
        {supportChatOrder ? (
          <div className="v79-chat-chip">
            <span className="v79-chip-left"><Package size={16} /><b>📦 {supportChatOrder.label}</b></span>
            <span>{supportChatOrder.sub}</span>
          </div>
        ) : (
          <div className="v79-chat-chip">
            <span className="v79-chip-left"><Package size={16} /><b>💬 محادثة عامة — مشكلة شخصية</b></span>
          </div>
        )}
      </div>
      <div className="chat-list" ref={supportListRef}>
        {(!mySupportChat || mySupportChat.messages.length === 0) && (
          <div className="v79-chat-empty">
            <span className="v79-chat-empty-ic">🎧</span>
            <b>لسه مفيش رسايل</b>
            <span>ابعت أول رسالة تحت 👇 والدعم هيرد عليك</span>
          </div>
        )}
        {(mySupportChat?.messages ?? []).map((m, i) => (
          <div key={`${m.createdAt}-${i}`} className={`chat-msg ${m.sender === 'customer' ? 'mine' : 'theirs'}`}>
            <div className="chat-sender">{m.sender === 'customer' ? 'أنت' : m.sender === 'admin' ? 'الإدارة' : m.sender === 'monitor' ? '👁️ المتابعة' : 'الدعم'}</div>
            <div>{cleanSupportMessageText(m.text, myTickets)}</div>
            {m.createdAt && <div className="chat-time">{fmtTime(Date.parse(m.createdAt))}</div>}
          </div>
        ))}
      </div>
      <div className="v79-chat-input">
        <input
          placeholder="اكتب رسالتك…"
          value={supportDraft}
          onChange={(e) => setSupportDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void sendMySupportMessage() }}
          aria-label="اكتب رسالتك"
        />
        <button type="button" className="v79-chat-send" aria-label="إرسال" disabled={!supportDraft.trim() || supportBusy} onClick={() => void sendMySupportMessage()}>
          <Send size={16} />
        </button>
      </div>
    </div>
  )

  /** (v28) شات الطلب بين الكابتن والعميل — شيت سفلي بنفس فقاعات شات
   *  الدعم: رسايلي أنا على اليمين (كحلي)، ورسايل الطرف التاني على الشمال.
   *  بيتفتح من زرار 💬 على كارت الطلب/المشوار، وبيتقفل من ✕ أو بالضغط برّه. */
  const orderChatModal = orderChatOpen ? (() => {
    const chat = orderChats[orderChatOpen.threadId] ?? null
    const mySide = appRole === 'driver' ? 'driver' : 'customer'
    const otherName = appRole === 'driver' ? orderChatOpen.customerName : driverTitle({ name: orderChatOpen.driverName, code: orderChatOpen.driverCode })
    return (
      <div className="kh-sheet-overlay" onClick={() => setOrderChatOpen(null)}>
        <div className="kh-sheet" onClick={(e) => e.stopPropagation()}>
          <div className="kh-sheet-head">
            <h3>💬 {orderChatOpen.title}</h3>
            <p>طلب #{orderChatOpen.orderNo} — الشات ده عن الطلب ده بس</p>
            <button type="button" className="kh-sheet-close" onClick={() => setOrderChatOpen(null)} aria-label="إغلاق">✕</button>
          </div>
          <div className="kh-sheet-body">
            <div className="chat-list" ref={orderChatListRef}>
              {(!chat || chat.messages.length === 0) && (
                <p className="muted">لسه مفيش رسايل — ابعت أول رسالة تحت 👇</p>
              )}
              {(chat?.messages ?? []).map((m, i) => (
                <div key={`${m.createdAt}-${i}`} className={`chat-msg ${m.sender === mySide ? 'mine' : 'theirs'}`}>
                  <div className="chat-sender">{m.sender === mySide ? 'أنت' : otherName}</div>
                  <div>{m.text}</div>
                  {m.createdAt && <div className="chat-time">{fmtTime(Date.parse(m.createdAt))}</div>}
                </div>
              ))}
            </div>
            <div className="row">
              <input
                placeholder="اكتب رسالتك هنا…"
                value={orderChatDraft}
                onChange={(e) => setOrderChatDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void sendOrderChatUi() }}
                style={{ flex: 1 }}
              />
              <button className="btn amber" disabled={!orderChatDraft.trim() || orderChatBusy} onClick={() => void sendOrderChatUi()}>
                {orderChatBusy ? 'بيتبعت…' : 'ابعت 📩'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  })() : null

  // خيارات المشكلة للطلب المفتوح في القايمة — حسب الدور ونوع الطلب ومرحلته
  const supportOrderOptions: string[] = supportMenu.view === 'order'
    ? appRole === 'driver'
      ? supportMenu.order.kind === 'restaurant'
        ? supportMenu.stage === 'afterPickup' ? DRIVER_AFTER_PICKUP_PROBLEMS : DRIVER_BEFORE_PICKUP_PROBLEMS
        : DRIVER_RIDE_PROBLEMS
      : PASSENGER_CURRENT_PROBLEMS
    : []
  // (v68) تحويل الكابتن من قايمة الدعم اتلغى — خيارات الطلب بقت بلاغات
  // بس؛ التحويل للأدمن/الدعم/المشرف من الكونسول أو شاشة المتابعة.
  const supportPastOptions: string[] = appRole === 'driver' ? DRIVER_PAST_PROBLEMS : PASSENGER_PAST_PROBLEMS
  const supportPersonalOptions: string[] = appRole === 'driver' ? DRIVER_PERSONAL_PROBLEMS : PASSENGER_PERSONAL_PROBLEMS
  const supportMenuOrder = supportMenu.view === 'order' ? supportMenu.order : null
  const supportMenuOrderStage = supportMenu.view === 'order' ? supportMenu.stage : null
  const supportMenuPastOrder = supportMenu.view === 'pastOrder' ? supportMenu.order : null

  // (v25) قايمة الدعم المنظّمة — زي طلبات: الطلبات الحالية / السابقة /
  // مشكلة شخصية، وبعدين خيارات المشكلة حسب مرحلة الطلب. كارت «كلم الدعم»
  // (الشات الحي) بيظهر بس لما يكون معاك طلب حالي — غير كده سطر باهت.
  const supportView = supportMenu.view === 'chat' ? supportChatView : (
    <div className={appRole === 'driver' ? 'card kh-dark v78-page v78-support' : 'card v78-page v78-support'}>
      <div className="kh-card-head">
        <div>
          <span className="lbl">فريق اطلبنا معاك في أي وقت</span>
          <b>الدعم 🎧</b>
        </div>
        {supportStatusPill}
      </div>
      {supportMenu.view !== 'menu' && (
        <button className="btn small soft" onClick={() => setSupportMenu(supportMenu.view === 'order' ? { view: 'current' } : supportMenu.view === 'pastOrder' ? { view: 'past' } : { view: 'menu' })}><IconBack /> رجوع</button>
      )}
      {supportMenu.view === 'menu' && (
        <>
          <button
            type="button"
            className="v79-support-big"
            onClick={() => {
              if (hasCurrentOrder) {
                const target = [...supportCurrentOrders].sort((a, b) => b.at - a.at)[0] ?? null
                setSupportChatOrder(target)
                setSupportMenu({ view: 'chat' })
              } else {
                showNotice('الدعم المباشر متاح لما يكون معاك طلب حالي 📦')
              }
            }}
          >
            <span>
              <span className="v79-support-badge">مساعدة مباشرة</span>
              <h2>كلم الدعم</h2>
              <p>تواصل مع فريق الدعم بخصوص طلبك أو حسابك.{hasSupportReply ? ' — فيه رد جديد مستنيك 🔴' : ''}</p>
            </span>
            <span className="v79-support-ic"><Headset size={24} /></span>
          </button>
          <div className="v79-support-rows">
            <button type="button" className="v79-support-row" onClick={() => setSupportMenu({ view: 'current' })}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><PackageCheck size={17} /></span>
                <span><b>الطلبات الحالية</b><span className="v79-row-sub">بلّغ عن مشكلة في الطلب اللي معاك دلوقتي</span></span>
              </span>
              <ChevronLeft size={18} className="chev" />
            </button>
            <button type="button" className="v79-support-row" onClick={() => setSupportMenu({ view: 'past' })}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><History size={17} /></span>
                <span><b>الطلبات السابقة</b><span className="v79-row-sub">بلّغ عن مشكلة في طلب خلص أو اتلغى</span></span>
              </span>
              <ChevronLeft size={18} className="chev" />
            </button>
            <button type="button" className="v79-support-row" onClick={() => setSupportMenu({ view: 'myTickets' })}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><Ticket size={17} /></span>
                <span><b>التذاكر</b><span className="v79-row-sub">كل البلاغات اللي بعتها قبل كده وحالتها</span></span>
              </span>
              <ChevronLeft size={18} className="chev" />
            </button>
            <button type="button" className="v79-support-row" onClick={() => setSupportMenu({ view: 'personal' })}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><User size={17} /></span>
                <span><b>مشكلة شخصية</b><span className="v79-row-sub">مشكلة في حسابك أو في التطبيق</span></span>
              </span>
              <ChevronLeft size={18} className="chev" />
            </button>
            <button type="button" className="v79-support-row" onClick={() => setSupportMenu({ view: 'personal' })}>
              <span className="v79-row-left">
                <span className="v79-row-ic"><Plus size={17} /></span>
                <span><b>تذكرة جديدة</b><span className="v79-row-sub">بلاغ جديد من غير طلب — مشكلة في حسابك أو التطبيق</span></span>
              </span>
              <ChevronLeft size={18} className="chev" />
            </button>
          </div>
          {!hasCurrentOrder && <p className="muted">الدعم المباشر متاح لما يكون معاك طلب حالي 📦</p>}
        </>
      )}
      {supportMenu.view === 'myTickets' && (
        <>
          {(() => {
            const sel = myTicketSelId ? myTickets.find((t) => t.id === myTicketSelId) ?? null : null
            if (sel) {
              return (
                <div className="box">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <b>{ticketTitleText(sel)}</b>
                    <button type="button" className="btn small soft" onClick={() => setMyTicketSelId(null)}>رجوع للتذاكر ←</button>
                  </div>
                  {/* (v39) التفاصيل مبتفضاش أبداً — البلاغات القديمة (قبل v38)
                      ملهاش حقل detail، فبنعرض نص بلاغ الدعم المخزّن أو
                      نص المشكلة + رقم الطلب. */}
                  <p>📝 {ticketDetailFallback(sel)}</p>
                  {/* (v40) حقائق الطلب تحت التفاصيل — قراءة بس. */}
                  {ticketOrderFacts(sel)}
                  <p className="muted">{sel.status === 'resolved' ? '✅ تم الحل' : '🔴 مفتوح'}{sel.createdAt ? ` — ${fmtDate(new Date(sel.createdAt).getTime())}` : ''}</p>
                  {/* (v64) افتح شات التذكرة دي — خيط الطلب نفسه، أو الشات
                      العام للبلاغات الشخصية. */}
                  <div className="row">
                    <button className="btn" onClick={() => { setSupportChatOrder(supportOrderItemForTicket(sel)); setMyTicketSelId(null); setSupportMenu({ view: 'chat' }) }}>💬 افتح الشات</button>
                  </div>
                </div>
              )
            }
            {/* (v41) التفاصيل بتبدّل القايمة كلها مش بتتفتح جواها — قبل
                كده عنوان «بلاغاتك — الأحدث أولاً:» كان بيفضل ظاهر فوق
                التفاصيل المفتوحة، فكانت بتبان متوسّعة جوه القايمة. */}
            return (
              <>
                <p className="muted">بلاغاتك — الأحدث أولاً:</p>
                {myTickets.length === 0 && <p>مفيش تذاكر لسه — لو واجهتك مشكلة اختارها من القايمة وهنحلها معاك.</p>}
                {[...myTickets].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).map((t) => (
                  <div key={t.id} className="ride" style={{ cursor: 'pointer' }} onClick={() => setMyTicketSelId(t.id)}>
                    <b>{ticketTitleText(t)}</b>
                    <br /><span className="muted">📝 {ticketDetailFallback(t)}</span>
                    <br /><span className="muted">{t.status === 'resolved' ? '✅ تم الحل' : '🔴 مفتوح'}{t.createdAt ? ` — ${fmtDate(new Date(t.createdAt).getTime())}` : ''}</span>
                  </div>
                ))}
              </>
            )
          })()}
        </>
      )}
      {supportMenu.view === 'current' && (
        <>
          <p className="muted">اختار الطلب اللي فيه المشكلة:</p>
          {supportCurrentOrders.length === 0 && <p>مفيش طلبات حالية معاك دلوقتي.</p>}
          {supportCurrentOrders.map((o) => (
            <div key={`${o.kind}-${o.id}`} className="ride" style={{ cursor: 'pointer' }} onClick={() => setSupportMenu({ view: 'order', order: o, stage: supportOrderStage(o) })}>
              <b>{o.label}</b>
              <br /><span className="muted">{o.sub}</span>
            </div>
          ))}
        </>
      )}
      {supportMenu.view === 'order' && supportMenuOrder && (
        <>
          <p><b>{supportMenuOrder.label}</b><br /><span className="muted">{supportMenuOrder.sub}</span></p>
          {/* (v68) خيارات الطلب بقت بلاغات بس — التحويل اتلغى للكابتن. */}
          <p className="muted">إيه المشكلة؟</p>
          {supportOrderOptions.map((problem) => (
            <div key={problem} style={{ marginBottom: 8 }}>
              <button className="btn" style={{ width: '100%', textAlign: 'start' }} onClick={() => void submitSupportTicket({ kind: 'order', order: supportMenuOrder, stage: supportMenuOrderStage, problem })}>{problem}</button>
            </div>
          ))}
        </>
      )}
      {supportMenu.view === 'past' && (
        <>
          <p className="muted">اختار الطلب اللي فيه المشكلة:</p>
          {supportPastOrders.length === 0 && <p>مفيش طلبات سابقة لسه.</p>}
          {supportPastOrders.map((o) => (
            <div key={`${o.kind}-${o.id}`} className="ride" style={{ cursor: 'pointer' }} onClick={() => setSupportMenu({ view: 'pastOrder', order: o })}>
              <b>{o.label}</b>
              <br /><span className="muted">{o.sub}</span>
            </div>
          ))}
        </>
      )}
      {supportMenu.view === 'pastOrder' && supportMenuPastOrder && (
        <>
          <p><b>{supportMenuPastOrder.label}</b><br /><span className="muted">{supportMenuPastOrder.sub}</span></p>
          <p className="muted">إيه المشكلة؟</p>
          {supportPastOptions.map((problem) => (
            <div key={problem} style={{ marginBottom: 8 }}>
              <button className="btn" style={{ width: '100%', textAlign: 'start' }} onClick={() => void submitSupportTicket({ kind: 'order', order: supportMenuPastOrder, stage: null, problem })}>{problem}</button>
            </div>
          ))}
        </>
      )}
      {supportMenu.view === 'personal' && (
        <>
          {personalTicketProblem ? (
            <>
              <p><b>{personalTicketProblem}</b></p>
              <p className="muted">اكتب تفاصيل المشكلة (اختياري) — عشان الدعم يقدر يساعدك أسرع:</p>
              <textarea placeholder="مثال: مش عارف أدخل بحسابي من امبارح…" value={personalTicketText} onChange={(e) => setPersonalTicketText(e.target.value)} rows={3} />
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn" disabled={personalTicketBusy} onClick={() => void (async () => {
                  if (personalTicketBusy) return
                  setPersonalTicketBusy(true)
                  try {
                    await submitSupportTicket({ kind: 'personal', order: null, stage: null, problem: personalTicketProblem, detail: personalTicketText.trim() || undefined })
                  } finally {
                    setPersonalTicketBusy(false)
                  }
                })()}>{personalTicketBusy ? 'بيتبعت…' : 'إرسال البلاغ ✅'}</button>
                <button className="btn soft" onClick={() => { setPersonalTicketProblem(null); setPersonalTicketText('') }}>رجوع</button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">إيه المشكلة؟</p>
              {supportPersonalOptions.map((problem) => (
                <div key={problem} style={{ marginBottom: 8 }}>
                  <button className="btn" style={{ width: '100%', textAlign: 'start' }} onClick={() => { setPersonalTicketProblem(problem); setPersonalTicketText('') }}>{problem}</button>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )

  // (v25) تفاصيل طلب في كونسول الدعم — سياق كامل + إجراءات الحل
  // (اتصال / تحويل / إلغاء / تغيير حالة).
  function supportOrderDetail(item: SupportOrderItem) {
    if (item.kind === 'ride') {
      const r = state.rides.find((x) => x.orderNo === item.id)
      if (!r) return <p className="muted">الطلب ده مش موجود دلوقتي.</p>
      const nextStatus: Ride['status'] | null = r.status === 'matched' ? 'driver_arrived' : r.status === 'driver_arrived' ? 'on_trip' : r.status === 'on_trip' ? 'completed' : null
      const nextLabel: Record<string, string> = { driver_arrived: 'الكابتن وصل للعميل 📍', on_trip: `الرحلة بدأت ${rideIconFor(r)}`, completed: 'الرحلة خلصت ✅' }
      const active = !['completed', 'cancelled'].includes(r.status)
      return (
        <div className="box">
          <b>مشوار {r.orderNo}</b> — {rideStatusLabel(r.status)}
          <br />العميل: {r.passengerName} — <a className="phone-chip" href={`tel:${r.passengerPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {r.passengerPhone}</a>
          {/* (v41) سطر الكابتن مينفعش يظهر «كابتن — —» أبداً — الاسم
              بيقع لـ «كابتن-XXXX» من التليفون والكود بيشتق من التليفون
              لو مش متسجّل، ولو مفيش كابتن أصلاً بيتكتب كده صراحةً. */}
          <br />الكابتن: {(!r.driverCode && !r.driverPhone) ? 'لسه متسندش لكابتن' : <>{displayDriverName({ name: r.driverName, phone: r.driverPhone })} ({displayDriverCode({ code: r.driverCode, phone: r.driverPhone })}) — {r.driverPhone ? <a className="phone-chip" href={`tel:${r.driverPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {r.driverPhone}</a> : '—'}</>}
          <br />من: {r.pickup.label} → إلى: {r.destination.label}
          {/* (v26) تفاصيل عنوان الوجهة */}
          {rideDestLine(r) ? <><br />{rideDestLine(r)}</> : null}
          <br />الأجرة: {money(r.fare)}
          <div className="row">
            <button className="btn soft" onClick={() => setSupportOrderMapFor(supportOrderMapFor === r.orderNo ? null : r.orderNo)}>🗺️ {supportOrderMapFor === r.orderNo ? 'إخفاء الخريطة' : 'عرض الخريطة'}</button>
            {nextStatus && <button className="btn" onClick={() => supportSetRideStatus(r.orderNo, nextStatus)}>{nextLabel[nextStatus]}</button>}
            {active && <button className="btn danger" disabled={supportActionBusy} onClick={() => void (async () => { if (supportActionBusy) return; setSupportActionBusy(true); try { const ok = await askConfirm({ title: 'تلغي الرحلة؟', message: `تلغي الرحلة ${r.orderNo}؟`, confirmLabel: 'إلغاء الرحلة', danger: true }); if (ok) supportCancelRide(r.orderNo) } finally { setSupportActionBusy(false) } })()}>{supportActionBusy ? 'بيتلغي…' : 'إلغاء الرحلة'}</button>}
          </div>
          {supportOrderMapFor === r.orderNo && (
            <div className="map-hero-card" style={{ marginTop: 10 }}>
              <MapView
                height={220}
                pickup={r.pickup}
                pickupKind="customer"
                destination={r.destination}
                driver={r.driverLat != null && r.driverLng != null ? { lat: r.driverLat, lng: r.driverLng, label: displayDriverName({ name: r.driverName, phone: r.driverPhone }), vehicleType: r.vehicleType } : null}
                pickMode="view"
                onPick={() => {}}
              />
            </div>
          )}
        </div>
      )
    }
    const o = state.restaurantOrders.find((x) => x.id === item.id)
    if (!o) return <p className="muted">الطلب ده مش موجود دلوقتي.</p>
    const rest = state.restaurants.find((x) => x.id === o.restaurantId) ?? null
    // (v69) التحويل لمناديب توصيل بس — والواصلين بس (المختفي ميتسندلوش).
    // (v73) المندوب اللي في بريك ميتسندلوش ولا يتحوّل له — البريك
    // معناه مفيش أوردرات جديدة لحد ما ينهيه.
    const onlineCaptains = state.drivers.filter((d) => d.online && d.code !== o.driverCode && driverRoleOf(d) === 'courier' && isDriverReachable(d, nowTick) && !isDriverOnBreak(d))
    // (v68) التحويل بعد الاستلام ممنوع عموماً — ما عدا تحويل العطل:
    // طلب مستلم ومعاه بلاغ عطل بيتعرض زرار التحويل عشان يروح لمندوب تاني.
    const canTransfer = !!o.driverCode && (['new', 'confirmed', 'preparing', 'ready'].includes(o.status) || (o.status === 'picked_up' && o.breakdown?.status === 'reported'))
    const active = !['delivered', 'cancelled'].includes(o.status)
    // (v73) الكارت الموحّد — نفس المكوّن في الأربع أماكن (الخريطة
    // وصندوق التحويل تفاصيل مفتوحة دايماً في الكونسول).
    return (
      <OrderCard
        o={o}
        view="support"
        expanded
        extraLine={(
          <>
            {/* (v45) حالة الإرجاع — باينة للدعم عشان يتابع الكابتن رجّع الأكل ولا لسه. */}
            {o.returnRequired && !o.returnedAt && <div className="muted">↩️ إرجاع مطلوب — الكابتن هيرجّع الأكل ويستلم {money(returnAmountFor(o))} من المطعم</div>}
            {o.returnRequired && o.returnedAt && <div className="muted">↩️ الطلب اترجّع — الكابتن استلم {money(returnAmountFor(o))}</div>}
            <div className="muted">المطعم: {o.restaurantName} — {rest ? <a className="phone-chip" href={`tel:${rest.ownerPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {rest.ownerPhone}</a> : '—'}</div>
          </>
        )}
        details={(
          <>
            {supportOrderMapFor === o.id && (
              <div className="map-hero-card" style={{ marginTop: 10 }}>
                <MapView
                  height={220}
                  pickup={rest && rest.lat != null && rest.lng != null ? { lat: rest.lat, lng: rest.lng, label: rest.name } : null}
                  pickupKind="restaurant"
                  destination={o.addressLat != null && o.addressLng != null ? { lat: o.addressLat, lng: o.addressLng, label: o.address } : null}
                  destinationKind="customer"
                  driver={null}
                  pickMode="view"
                  onPick={() => {}}
                />
              </div>
            )}
            {supportTransferPick === o.id && (
              <div className="box">
                <p className="muted">اختار الكابتن اللي هياخد الطلب — الكابتن الحالي هيتفك منه الطلب الأول:</p>
                {onlineCaptains.length === 0 && <p>مفيش كباتن متاحين دلوقتي.</p>}
                {onlineCaptains.map((d) => (
                  <div key={d.code} className="row">
                    <span>{d.name} ({d.code}) — {VEHICLE_LABELS[d.vehicleType || 'tuk-tuk']}</span>
                    <button className="btn small" onClick={() => void transferOrderToCaptain(o, d, o.breakdown?.status === 'reported')}>انقل له</button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        actions={(
          <>
            <button className="btn soft" onClick={() => setSupportOrderMapFor(supportOrderMapFor === o.id ? null : o.id)}>🗺️ {supportOrderMapFor === o.id ? 'إخفاء الخريطة' : 'عرض الخريطة'}</button>
            {['new', 'confirmed', 'preparing'].includes(o.status) && <button className="btn" onClick={() => void supportAdvanceOrder(o, 'ready')}>جاهز للتوصيل 🏍️</button>}
            {/* (v55) حارس: زر الاستلام مخفي لما الطلب مش معيّن لكابتن —
                حصلت حالة عالقة (#1025) لما الاستلام اتسجل من الكونسول من
                غير كابتن، وبعدين «إلغاء وإرجاع» خلاه «ملغى + إرجاع مطلوب»
                من غير كابتن يرجّع أبداً. */}
            {o.status === 'ready' && o.driverCode && <button className="btn" onClick={() => void supportAdvanceOrder(o, 'picked_up')}>الكابتن استلم الطلب 📦</button>}
            {o.status === 'picked_up' && <button className="btn" onClick={() => void supportAdvanceOrder(o, 'delivered')}>اتوصلت ✅</button>}
            {/* (v54) الإلغاء العادي مخفي بعد الاستلام — بعد ما الكابتن يستلم
                الأكل، «إلغاء وإرجاع ↩️» هو الطريق الوحيد للإلغاء (عشان
                كارت الإرجاع يظهر والكابتن يرجّع الأكل ويستلم فلوسه). */}
            {active && o.status !== 'picked_up' && <button className="btn danger" disabled={supportActionBusy} onClick={() => void (async () => { if (supportActionBusy) return; setSupportActionBusy(true); try { const ok = await askConfirm({ title: 'تلغي الطلب؟', message: `تلغي الطلب #${displayNoFor(o.orderNo, o.id)}؟`, confirmLabel: 'إلغاء الطلب', danger: true }); if (ok) await updateRestaurantOrder(o.id, { status: 'cancelled' }) } finally { setSupportActionBusy(false) } })()}>{supportActionBusy ? 'بيتلغي…' : 'إلغاء الطلب'}</button>}
            {/* (v45) إلغاء وإرجاع — بس بعد ما الكابتن يستلم الأكل ويدفع تمنه. */}
            {active && o.status === 'picked_up' && <button className="btn danger" disabled={supportActionBusy} onClick={() => void (async () => { if (supportActionBusy) return; setSupportActionBusy(true); try { await cancelAndReturnRestaurantOrder(o, 'support') } finally { setSupportActionBusy(false) } })()}>{supportActionBusy ? 'بيتلغي…' : 'إلغاء وإرجاع ↩️'}</button>}
            {canTransfer && <button className="btn" onClick={() => setSupportTransferPick(supportTransferPick === o.id ? null : o.id)}>🔄 انقل لكابتن تاني</button>}
          </>
        )}
      />
    )
  }

  // المحادثة المفتوحة في كونسول الدعم — من القايمة المتزامنة حياً
  const supportConsoleChat = state.supportChats.find((c) => c.id === supportChatId) ?? null
  // كل الطلبات في كونسول الدعم (مشاوير + مطاعم) — الأحدث أولاً، مع بحث برقم الطلب أو التليفون
  const supportAllOrders: SupportOrderItem[] = [...state.rides.map(supportOrderItemForRide), ...state.restaurantOrders.map(supportOrderItemForRestaurantOrder)]
    .filter((o) => {
      const q = supportOrderSearch.trim()
      if (!q) return true
      const ride = o.kind === 'ride' ? state.rides.find((r) => r.orderNo === o.id) : null
      const ro = o.kind === 'restaurant' ? state.restaurantOrders.find((x) => x.id === o.id) : null
      const phones = ride ? [ride.passengerPhone, ride.driverPhone ?? ''] : ro ? [ro.customerPhone, ro.driverPhone ?? ''] : []
      return o.orderNo.includes(q) || o.id.includes(q) || phones.some((p) => p.includes(q))
    })
    .sort((a, b) => b.at - a.at)
  // التذاكر مرتبة: المفتوحة أولاً، وبعدين الأحدث
  const supportSortedTickets = [...state.supportTickets].sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === 'open' ? -1 : 1))
  const supportOpenTicket = state.supportTickets.find((t) => t.id === supportTicketId) ?? null

  // (v25) كونسول موظف الدعم — بيظهر بدل صفحة الكابتن لما يكون الدخول
  // برقم موظف دعم: تذاكر + محادثات + طلبات. مفيش لوحة إدارة ولا أسعار
  // ولا إحصائيات ولا إدارة موظفين هنا — دي مع الأدمن بس.
  /** (v34) تعليم محادثة دعم كمقروءة من طرف الدعم — الشارة الحمرا في
   *  الكونسول والإدارة بتتشال لما موظف الدعم يفتح المحادثة (أو يرد)،
   *  مش بس لما يرد. قبل كده مفيش حقل «آخر قراءة» أصلاً فالشارة كانت
   *  بتفضل حتى بعد ما تتقرا. (v64) المعرّف هو معرّف الخيط
   *  (رقم التليفون للشات العام، أو `{phone}__{orderId}` لخيط طلب). */
  function markSupportChatSeen(threadId: string) {
    void saveDoc('supportChats', threadId, { lastSeenBySupportAt: new Date().toISOString() })
  }

  /** (v34) رقم طلب للعرض من تذكرة دعم — المشاوير رقمها جاهز (#10004
   *  من غير #)، والمطاعم بتحتاج displayNoFor (التذاكر القديمة رقمها
   *  null فكانت بتظهر «طلب #» فاضية). */
  const ticketDisplayNo = (t: { orderNo: string | null; orderId: string | null; orderKind: 'ride' | 'restaurant' | null }): string =>
    t.orderKind === 'ride' ? (t.orderNo ?? t.orderId ?? '').replace(/^#/, '') : displayNoFor(t.orderNo, t.orderId ?? '')

  /** (v36) التذاكر بعد فلاتر الكونسول — حسب النوع + بحث برقم الطلب. */
  const supportFilteredTickets = supportSortedTickets.filter((t) => {
    if (supportStatusFilter === 'new' && t.status !== 'open') return false
    if (supportStatusFilter === 'closed' && t.status !== 'resolved') return false
    if (supportStatusFilter === 'mine' && t.resolvedBy !== consoleActorPhone) return false
    if (supportStatusFilter === 'needsAdmin') {
      if (t.status !== 'open') return false
      const chat = state.supportChats.find((c) => c.id === supportThreadIdFor(t.reporterPhone, t.orderId))
      if (!chat?.needsAdmin) return false
    }
    if (supportTicketFilter === 'order' && t.kind !== 'order') return false
    if (supportTicketFilter === 'personal' && t.kind !== 'personal') return false
    const q = supportTicketQuery.trim()
    if (q && !ticketDisplayNo(t).includes(q) && !(t.orderId ?? '').includes(q)) return false
    return true
  })

  // (v66) عدّاد البلاغات المفتوحة بيعدّ نفس القايمة المعروضة بالظبط —
  // قبل كده كان بيعدّ كل المفتوح من state بينما القايمة مفلترة، فالرقم
  // كان ممكن يكذّب اللي شايفه المستخدم (تحققنا من البيانات الحية:
  // الكود نفسه بيعرض الـ 14 مفتوح كلهم، والفرق اللي شافه المدقق كان
  // غالباً عدّ يدوي لصفوف شبه متطابقة — 3 بلاغات مفتوحة على نفس الطلب
  // RO-1795437067551 كلها باينة «طلب #7551»). مع فلتر «الكل» وبحث
  // فاضي العدّاد = الإجمالي؛ ومع فلتر/بحث شغال بيعدّ المطابق بس
  // وبيوضّح الإجمالي بين قوسين.
  const supportOpenFilteredCount = supportFilteredTickets.filter((t) => t.status === 'open').length
  const supportOpenTotalCount = state.supportTickets.filter((t) => t.status === 'open').length
  const supportNeedsAdminCount = state.supportTickets.filter((t) => t.status === 'open' && state.supportChats.find((c) => c.id === supportThreadIdFor(t.reporterPhone, t.orderId))?.needsAdmin).length
  const supportMineCount = state.supportTickets.filter((t) => t.resolvedBy === consoleActorPhone).length
  const supportClosedCount = state.supportTickets.filter((t) => t.status === 'resolved').length
  const supportTicketFilterActive = supportStatusFilter !== 'new' || supportTicketFilter !== 'all' || supportTicketQuery.trim() !== ''

  // (v68) شاشة المتابعة — حالة محلية: طلب مستني بيتسند لمين، وطلب
  // بيتحوّل لمين، وشات مفتوح مع أنهي مندوب.
  const [monitorAssignOrderId, setMonitorAssignOrderId] = useState<string | null>(null)
  const [monitorTransferOrderId, setMonitorTransferOrderId] = useState<string | null>(null)
  const [monitorChatPhone, setMonitorChatPhone] = useState<string | null>(null)
  const [monitorChat, setMonitorChat] = useState<SupportChat | null>(null)
  const [monitorChatDraft, setMonitorChatDraft] = useState('')
  const [monitorChatBusy, setMonitorChatBusy] = useState(false)
  // (v68) شات المشرف مع المندوب — خيط الدعم العام بتاع المندوب (رقمه).
  useEffect(() => {
    if (!firebaseEnabled || !monitorChatPhone) {
      setMonitorChat(null)
      return undefined
    }
    return subscribeSupportChat(monitorChatPhone, setMonitorChat)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseEnabled, monitorChatPhone])

  /** (v68) إسناد يدوي من المشرف/الأدمن: طلب مستني بيتسند لمندوب متاح
   *  (من قايمة الأوردرات المستنية في شاشة المتابعة). */
  async function monitorAssignOrder(o: RestaurantOrder, d: DriverProfile) {
    if (o.driverCode) {
      showNotice('الطلب اتسند خلاص لكابتن تاني.')
      setMonitorAssignOrderId(null)
      return
    }
    // (v69) الإسناد اليدوي للمناديب بس — والواصلين بس (المختفي
    // ميتسندلوش لحد ما يرجع).
    if (driverRoleOf(d) !== 'courier') {
      showNotice('الطلبات دي للمناديب بس — كابتن المشاوير مبياخدش أوردرات مطاعم.')
      setMonitorAssignOrderId(null)
      return
    }
    if (!isDriverReachable(d, nowTick)) {
      showNotice(`الكابتن ${d.name} مختفي دلوقتي (مفيش اتصال) — ميتسندلوش لحد ما يرجع 📵`)
      setMonitorAssignOrderId(null)
      return
    }
    // (v73) اللي في بريك ميتسندلوش — البريك معناه مفيش أوردرات جديدة.
    if (isDriverOnBreak(d)) {
      showNotice(`الكابتن ${d.name} في بريك دلوقتي ☕ — ميتسندلوش لحد ما ينهي البريك.`)
      setMonitorAssignOrderId(null)
      return
    }
    const res = await claimRestaurantOrderTx(o.id, d.code, d.name, d.phone)
    setMonitorAssignOrderId(null)
    if (!res.ok) {
      showNotice('مقدرناش نسند الطلب — ممكن كابتن تاني خده في نفس اللحظة.')
      return
    }
    showNotice(`الطلب اتسند للكابتن ${d.name} ✅`)
  }

  /** (v73) تحصيل مستحقات مندوب اليومية — أدمن بس (القسم نفسه في
   *  لوحة الإدارة؛ المتابعة بتشوف الأرقام بس). بيعلم المستحق كله
   *  «تم التحصيل» وينقّصه من المستحق الإجمالي على المندوب. */
  async function collectCourierDue(due: CourierDue) {
    if (!isAdmin) return
    const res = await collectCourierDueTx(due.id, state.driver.phone ?? '')
    if (!res.ok) {
      if (res.alreadyCollected) showNotice('المستحق ده اتحصّل قبل كده ✅')
      else showNotice('مقدرناش نعلم التحصيل — جرّب تاني.')
      return
    }
    showNotice(`تم تحصيل ${money(due.total)} من ${due.driverName} ✅`)
  }

  /** (v69) فتح شفت مندوب من المتابعة/الإدارة — بيفتح حتى لو مالوش
   *  شفت مسند (أونلاين + onlineSince). بوابة معاد الشفت مبتتطبقش
   *  هنا (الأدمن/المشرف بيقرر).
   *  (v87) الفتح القسري بيسجّل لحظته (shiftForceOpenAt) — العلَم ده
   *  بيخلي الفتح ثابت: تأثير نهاية الشفت وتحقق الاستعادة بيتخطوه
   *  لحد نهاية نسخة الشفت المغطاة، وبعدين بيمسحوه. الفتح القسري
   *  ميلقطش قاعدة بيت (قاعدة v86 للمندوب اللي بيفتح بنفسه بس). */
  async function openDriverShift(d: DriverProfile) {
    if (driverRoleOf(d) !== 'courier') return
    if (d.online) return
    await saveDoc('drivers', d.code, { online: true, onlineSince: Date.now(), shiftCloseRequested: null, shiftForceOpenAt: Date.now() })
    // (v87-fix-3) التوست مبيظهرش إلا لو العلَم فعلاً على السيرفر — لو
    // القراءة أثبتت إن الكتابة موصلتش، رسالة خطأ بدل تأكيد كاذب. لو
    // القراءة نفسها فشلت (null) مبنحجبش التوست — الكتابة ممكن تكون
    // في الطابور وهتوصل.
    const check = await loadDoc('drivers', d.code)
    if (check && (check.online !== true || typeof check.shiftForceOpenAt !== 'number')) {
      showNotice('مقدرناش نفتح الشفت — جرّب تاني.')
      return
    }
    showNotice(`شفت ${d.name} اتفتحت ✅`)
  }

  /** (v69) قفل شفت مندوب من المتابعة/الإدارة — لو معاه أوردر/مشوار
   *  نشط أو إرجاع معلّق، القفل بيتأجل (shiftCloseRequested) لحد ما
   *  يسلّم، ومحرك المراقبة بينفذه لوحده. لو مفيش شغل نشط بيتقفل
   *  فوراً. الضغطة التانية بتلغي طلب القفل المؤجل. */
  async function requestDriverShiftClose(d: DriverProfile) {
    if (driverRoleOf(d) !== 'courier') return
    if (!d.online) return
    if (d.shiftCloseRequested != null) {
      await saveDoc('drivers', d.code, { shiftCloseRequested: null })
      showNotice('طلب قفل الشفت اتلغى — الشفت هتفضل مفتوحة.')
      return
    }
    const hasActive = state.restaurantOrders.some((o) => o.driverCode === d.code && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status))
      || state.rides.some((r) => r.driverCode === d.code && ['matched', 'driver_arrived', 'on_trip'].includes(r.status))
      || state.restaurantOrders.some((o) => o.driverCode === d.code && o.returnRequired === true && !o.returnedAt)
    if (hasActive) {
      await saveDoc('drivers', d.code, { shiftCloseRequested: Date.now() })
      showNotice('معاه أوردر نشط — الشفت هتتقفل لوحدها أول ما يسلّم ⏳')
      return
    }
    await saveDoc('drivers', d.code, { online: false, onlineSince: null, shiftForceOpenAt: null })
    showNotice(`شفت ${d.name} اتقفلت 🔒`)
  }

  /** (v68) مدة منقضية بالعربي — «5 دقايق»، «ساعة و10 دقايق»، «3 ساعات». */
  function fmtElapsed(ms: number): string {
    const mins = Math.max(0, Math.floor(ms / 60000))
    if (mins < 1) return 'أقل من دقيقة'
    if (mins < 60) return `${mins} ${mins === 1 ? 'دقيقة' : mins === 2 ? 'دقيقتين' : mins <= 10 ? 'دقايق' : 'دقيقة'}`
    const h = Math.floor(mins / 60)
    const m = mins % 60
    return m === 0 ? `${h} ${h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : 'ساعات'}` : `${h} ${h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : 'ساعات'} و${m} دقيقة`
  }

  /** (v68) هروب نص قصير جوّه HTML علامة الخريطة (اسم المندوب). */
  function escHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  }

  const supportConsoleView = (
    <div className="card v79-sup-console v87-sup">
      {/* بطاقة العدّاد العلوية الكحلي — بيانات حقيقية فقط */}
      <section className="v79-sup-hero">
        <div className="v79-sup-hero-top">
          <div>
            <div className="v79-sup-hero-phone" dir="ltr">{consoleActorPhone} — كونسول الدعم</div>
            <h1>الدعم <Headset size={18} /></h1>
          </div>
          <span className="v79-sup-role">{isAdmin ? '👑 أدمن' : '👤 موظف دعم'}</span>
        </div>
        <div className="v79-sup-counter">
          <div>
            <span>حالة البلاغات</span>
            <b>{supportOpenFilteredCount} بلاغ مفتوح{supportTicketFilterActive ? ` (من أصل ${supportOpenTotalCount})` : ''}</b>
          </div>
          <span className="v79-mon-dot" />
        </div>
        {/* (v35) الزرارين دول في الكونسول نفسه عشان الملف مش بيتوصله من هنا. */}
        <div className="v79-sup-hero-actions">
          <button className="btn small" onClick={() => { setSupportAsCustomer(true); setRole('passenger') }}>👤 استخدم كعميل</button>
          {/* (v87-fix) خروج واحد مضمون: مسح كامل للجلسة + إعادة تحميل
              فورية — من غيرها أي حالة متبقية في الذاكرة كانت ممكن
              ترجّع الكونسول بعد الخروج. */}
          <button className="btn small soft" onClick={() => { setSupportAsCustomer(false); clearAllVerification(); window.location.reload() }}>🚪 تسجيل خروج</button>
        </div>
      </section>
      <div className="v79-sup-tabs">
        <button type="button" className={supportTab === 'tickets' ? 'active' : ''} onClick={() => { setSupportTab('tickets'); setSupportTicketId(null); setSupportOrderSel(null) }}><Headset size={14} /> التذاكر</button>
        <button type="button" className={supportTab === 'chats' ? 'active' : ''} onClick={() => { setSupportTab('chats'); setSupportChatId(null); setSupportReplyDraft('') }}><MessageSquare size={14} /> المحادثات</button>
        <button type="button" className={supportTab === 'orders' ? 'active' : ''} onClick={() => { setSupportTab('orders'); setSupportOrderSel(null) }}><Package size={14} /> الطلبات</button>
      </div>
      {supportTab === 'tickets' && (
        <>
          {supportOpenTicket ? (
            <>
              <div className="v79-sup-detail-top">
                <button className="btn small soft" onClick={() => { setSupportTicketId(null); setSupportOrderSel(null) }}>رجوع للتذاكر ←</button>
                <a className="phone-chip" href={`tel:${supportOpenTicket.reporterPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {supportOpenTicket.reporterPhone}</a>
              </div>
              {/* بطاقة هوية التذكرة الكحلي */}
              <section className="v79-sup-detail-hero">
                <div className="v79-sup-detail-hero-head">
                  <span className="v79-sup-detail-no">{supportOpenTicket.orderId ? `طلب #${ticketDisplayNo(supportOpenTicket)}` : 'بلاغ عام'}</span>
                  <div className="v79-sup-tags">
                    {supportOpenTicket.status === 'open' ? <span className="v79-sup-tag open">🔴 مفتوح</span> : <span className="v79-sup-tag done">✅ اتحلّت{supportOpenTicket.resolvedBy ? ` بواسطة ${supportOpenTicket.resolvedBy}` : ''}</span>}
                    {supportOpenTicket.kind === 'personal' ? <span className="v79-sup-tag">مشكلة شخصية</span> : null}
                    {state.supportChats.find((c) => c.id === supportThreadIdFor(supportOpenTicket.reporterPhone, supportOpenTicket.orderId))?.needsAdmin ? <span className="v79-sup-tag open">⚠ مصعّدة للأدمن</span> : null}
                  </div>
                </div>
                <h2>{ticketTitleText(supportOpenTicket)}</h2>
                <div className="v79-sup-detail-date">{supportOpenTicket.createdAt ? `${fmtDate(Date.parse(supportOpenTicket.createdAt))} — ${fmtTime(Date.parse(supportOpenTicket.createdAt))}` : ''}</div>
              </section>
              {supportOrderSel && (
                <section className="v79-sup-linked">
                  <div className="v79-sup-sec-label">الأوردر المرتبط</div>
                  {supportOrderDetail(supportOrderSel)}
                </section>
              )}
              <section className="v79-sup-fields">
                <div className="v79-sup-fields-head"><h3>تفاصيل البلاغ</h3></div>
                <dl>
                  <div className="v79-sup-field"><dt>نوع البلاغ</dt><dd>{supportOpenTicket.problemLabel}</dd></div>
                  <div className="v79-sup-field"><dt>العميل</dt><dd>{supportOpenTicket.reporterRole === 'driver' ? `${driverVehicleIcon(supportOpenTicket.reporterPhone)} كابتن` : '👤 راكب'}</dd></div>
                  <div className="v79-sup-field"><dt>رقم الهاتف</dt><dd dir="ltr">{supportOpenTicket.reporterPhone}</dd></div>
                  <div className="v79-sup-field"><dt>تاريخ البلاغ</dt><dd>{supportOpenTicket.createdAt ? `${fmtDate(Date.parse(supportOpenTicket.createdAt))} — ${fmtTime(Date.parse(supportOpenTicket.createdAt))}` : '—'}</dd></div>
                  <div className="v79-sup-field"><dt>نص البلاغ</dt><dd>{ticketDetailFallback(supportOpenTicket)}</dd></div>
                </dl>
              </section>
              <div className="v79-sup-actions">
                <button className="btn" onClick={() => { setSupportChatId(supportThreadIdFor(supportOpenTicket.reporterPhone, supportOpenTicket.orderId)); setSupportReplyDraft(''); setSupportTab('chats') }}>💬 رد في الشات</button>
                {supportOpenTicket.status === 'open' && <button className="btn amber" onClick={() => void resolveSupportTicket(supportOpenTicket.id)}>تم الحل ✅</button>}
              </div>
              {/* (v87) تصعيد للأدمن حسب رسم جيمناي (شاشة 18): بيعلّم خيط
                  الشات needsAdmin — نفس الآلية اللي الأدمن بيشوفها في
                  لوحة الإدارة. لموظف الدعم بس؛ الأدمن هو الأدمن أصلاً. */}
              {supportOpenTicket.status === 'open' && !isAdmin && (
                <>
                  <button type="button" className="v87-gold-btn" style={{ marginTop: 10 }} onClick={() => void (async () => { await saveDoc('supportChats', supportThreadIdFor(supportOpenTicket.reporterPhone, supportOpenTicket.orderId), { needsAdmin: true }); showNotice('اتصعّدت للأدمن ⚠ — هتظهر له في لوحة الإدارة.') })()}>⚠ تصعيد للأدمن</button>
                  <p className="v87-sec-sub" style={{ textAlign: 'center', marginTop: 6 }}>تصعيد الشكوى للأدمن (إدارة النظام)</p>
                </>
              )}
            </>
          ) : (
            <>
              {/* (v87) تبويبات الحالة حسب رسم جيمناي (شاشة 17). */}
              <div className="v87-chips">
                <button type="button" aria-pressed={supportStatusFilter === 'new'} className={`v87-chip${supportStatusFilter === 'new' ? ' active-gold' : ''}`} onClick={() => setSupportStatusFilter('new')}>جديدة ({supportOpenTotalCount})</button>
                <button type="button" aria-pressed={supportStatusFilter === 'needsAdmin'} className={`v87-chip${supportStatusFilter === 'needsAdmin' ? ' active-gold' : ''}`} onClick={() => setSupportStatusFilter('needsAdmin')}>محتاجة أدمن ({supportNeedsAdminCount})</button>
                <button type="button" aria-pressed={supportStatusFilter === 'mine'} className={`v87-chip${supportStatusFilter === 'mine' ? ' active-gold' : ''}`} onClick={() => setSupportStatusFilter('mine')}>تذاكري ({supportMineCount})</button>
                <button type="button" aria-pressed={supportStatusFilter === 'closed'} className={`v87-chip${supportStatusFilter === 'closed' ? ' active-gold' : ''}`} onClick={() => setSupportStatusFilter('closed')}>مغلقة ({supportClosedCount})</button>
              </div>
              <div className="v79-sup-chips">
                <button type="button" className={supportTicketFilter === 'all' ? 'v79-sup-chip active' : 'v79-sup-chip'} onClick={() => setSupportTicketFilter('all')}>الكل</button>
                <button type="button" className={supportTicketFilter === 'order' ? 'v79-sup-chip active' : 'v79-sup-chip'} onClick={() => setSupportTicketFilter('order')}>بلاغات طلبات</button>
                <button type="button" className={supportTicketFilter === 'personal' ? 'v79-sup-chip active' : 'v79-sup-chip'} onClick={() => setSupportTicketFilter('personal')}>بلاغات شخصية</button>
              </div>
              <div className="v79-sup-search">
                <Search size={16} />
                <input placeholder="ابحث برقم الطلب… (مثال: 7551)" inputMode="numeric" value={supportTicketQuery} onChange={(e) => setSupportTicketQuery(e.target.value)} />
              </div>
              {supportSortedTickets.length === 0 && <p className="v79-sup-empty">مفيش بلاغات لسه.</p>}
              {supportFilteredTickets.length === 0 && supportSortedTickets.length > 0 && <p className="v79-sup-empty">مفيش بلاغات مطابقة للفلتر.</p>}
              {supportFilteredTickets.length > 0 && (
                <section className="v79-sup-list">
                  {supportFilteredTickets.map((t) => (
                    <div key={t.id} className={`v79-sup-ticket${t.status === 'open' ? ' unread' : ''}`} onClick={(e) => { if ((e.target as HTMLElement).closest('a,button')) return; setSupportTicketId(t.id); setSupportOrderSel(t.orderId ? { kind: t.orderKind ?? 'ride', id: t.orderId, orderNo: ticketDisplayNo(t), label: `طلب #${ticketDisplayNo(t)}`, sub: t.problemLabel, at: Date.parse(t.createdAt) || 0 } : null) }}>
                      <div className="v79-sup-ticket-top">
                        <b>{ticketTitleText(t)}</b>
                        <ChevronLeft size={16} />
                      </div>
                      <div className="v79-sup-tags">
                        <span className="v79-sup-tag">{t.problemLabel}</span>
                        {t.status === 'open' ? <span className="v79-sup-tag open">🔴 مفتوح</span> : <span className="v79-sup-tag done">✅ اتحلّت</span>}
                      </div>
                      <div className="v79-sup-ticket-meta">
                        <span>{t.createdAt ? `${fmtDate(Date.parse(t.createdAt))} — ${fmtTime(Date.parse(t.createdAt))}` : ''}</span>
                        <a className="phone-chip" href={`tel:${t.reporterPhone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {t.reporterPhone}</a>
                      </div>
                      {/* (v87-fix) زرار «التفاصيل» الصريح — فتح التذكرة كان
                          معتمد على ضغطة الكارت بس، والتدقيق لقى الضغطة مش
                          بتفتح التفاصيل. الزرار ده مسار تاني مستقل لنفس الشاشة. */}
                      <button type="button" className="btn small" onClick={(e) => { e.stopPropagation(); setSupportTicketId(t.id); setSupportOrderSel(t.orderId ? { kind: t.orderKind ?? 'ride', id: t.orderId, orderNo: ticketDisplayNo(t), label: `طلب #${ticketDisplayNo(t)}`, sub: t.problemLabel, at: Date.parse(t.createdAt) || 0 } : null) }}>📄 التفاصيل ←</button>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </>
      )}
      {supportTab === 'chats' && (
        <>
          <p className="muted">محادثات العملاء والسواقين — {state.supportChats.length} محادثة.{hasUnreadSupportChats ? ' اللي عليها 🔴 فيها رسالة جديدة مستنية رد.' : ''}</p>
          {state.supportChats.length === 0 && <p className="v79-sup-empty">مفيش محادثات دعم لسه.</p>}
          {supportChatListJSX('الإدارة', '⚠️ محتاجة تدخل الأدمن', (c) => { setSupportChatId(c.id); setSupportReplyDraft(''); markSupportChatSeen(c.id) })}
          {supportChatId && supportConsoleChat && (
            <div className="box v79-sup-chatbox">
              <div className="row">
                <b>محادثة {chatTitleFor(supportConsoleChat)}</b>
                <button className="btn small soft" onClick={() => setSupportChatId(null)}>✕ قفل المحادثة</button>
              </div>
              <div className="chat-list">
                {supportConsoleChat.messages.length === 0 && <p className="muted">لسه مفيش رسايل في المحادثة دي.</p>}
                {supportConsoleChat.messages.map((m, i) => (
                  <div key={`${m.createdAt}-${i}`} className={`chat-msg ${m.sender === 'support' ? 'mine' : 'theirs'}`}>
                    <div className="chat-sender">{m.sender === 'customer' ? (supportConsoleChat.role === 'driver' ? 'الكابتن' : 'العميل') : m.sender === 'admin' ? 'الإدارة' : m.sender === 'monitor' ? '👁️ المتابعة' : 'الدعم'}</div>
                    <div>{cleanSupportMessageText(m.text, ticketsForThread(supportConsoleChat))}</div>
                    {m.createdAt && <div className="chat-time">{fmtTime(Date.parse(m.createdAt))}</div>}
                  </div>
                ))}
              </div>
              <div className="row">
                <input
                  placeholder="اكتب ردك هنا…"
                  value={supportReplyDraft}
                  onChange={(e) => setSupportReplyDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') void sendSupportConsoleReply() }}
                  style={{ flex: 1 }}
                />
                <button className="btn amber" disabled={!supportReplyDraft.trim() || supportReplyBusy} onClick={() => void sendSupportConsoleReply()}>
                  {supportReplyBusy ? 'بيتبعت…' : 'ابعت الرد 📩'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {supportTab === 'orders' && (
        <>
          <div className="v79-sup-search">
            <Search size={16} />
            <input placeholder="🔍 ابحث برقم الطلب أو رقم التليفون…" value={supportOrderSearch} onChange={(e) => setSupportOrderSearch(e.target.value)} />
          </div>
          {supportOrderSel ? (
            <div>
              <button className="btn small soft" onClick={() => setSupportOrderSel(null)}><IconBack /> رجوع للطلبات</button>
              {supportOrderDetail(supportOrderSel)}
            </div>
          ) : (
            <>
              {supportAllOrders.length === 0 && <p className="v79-sup-empty">مفيش طلبات مطابقة للبحث.</p>}
              {supportAllOrders.slice(0, 50).map((o) => (
                <div key={`${o.kind}-${o.id}`} className="v79-sup-order-row" onClick={() => setSupportOrderSel(o)}>
                  <b>{o.label}</b>
                  <br /><span className="muted">{o.sub}</span>
                </div>
              ))}
            </>
          )}
        </>
      )}
      {/* (v47) تذييل الإصدار — الكونسول كان الشاشة الوحيدة من غير
          تذييل إصدار أصلاً (الفوتر العام مبيظهرش مع الكونسول). */}
      <p className="muted v79-sup-version">اطلبنا — الإصدار {APP_VERSION}</p>
    </div>
  )

  /** الأدمن يضيف مطعم متعاقد معاه (باسم المطعم ورقم صاحبه) */
  async function addRestaurant() {
    if (!newRestaurantName.trim() || !newRestaurantPhone.trim()) {
      showNotice('اكتب اسم المطعم ورقم تليفون صاحب المطعم.')
      return
    }
    // (v9) طبّع رقم صاحب المطعم E.164 قبل الحفظ — المقارنة في
    // myRestaurants بتطبّع من الطرفين برضه، فالصفوف القديمة الخام
    // (زي 01550364683) تفضل شغالة من غير ترحيل بيانات.
    const ownerPhoneE164 = toE164Phone(newRestaurantPhone.trim())
    if (!ownerPhoneE164) {
      showNotice('رقم تليفون صاحب المطعم مش صحيح — اكتبه زي 015xxxxxxxxx.')
      return
    }
    // (v12) صورة المطعم + موقعه من نموذج الإضافة (اختياري — صاحبه يقدر
    // يحددهم بعدين من «مطعمي»).
    let photoUrl: string | null = null
    if (newRestaurantPhotoFile) {
      try {
        photoUrl = await uploadImageAsDataUrl(newRestaurantPhotoFile)
      } catch (e) {
        showNotice(e instanceof Error ? e.message : 'مقدرناش نجهّز الصورة.')
        return
      }
    }
    const newLoc = locDraft['new'] ?? null
    const r: Restaurant = {
      id: `R-${Date.now()}`,
      name: newRestaurantName.trim(),
      category: newRestaurantCategory,
      ownerPhone: ownerPhoneE164,
      description: '',
      address: newRestaurantAddress.trim(),
      photoUrl,
      lat: newLoc?.lat ?? null,
      lng: newLoc?.lng ?? null,
      approved: true,
      commissionRate: state.admin.restaurantCommissionRate,
      createdAt: Date.now(),
    }
    // (v2) أصناف أولية اختيارية — الأدمن يجهز المطعم بمنيو جاهز من أول يوم
    const initialItems: MenuItem[] = []
    const addInitialItem = (name: string, priceStr: string) => {
      const n = name.trim()
      const p = parseInt(priceStr, 10)
      if (!n || !p) return
      initialItems.push({ id: `M-${Date.now()}-${initialItems.length}`, restaurantId: r.id, name: n, price: p, description: '', photoUrl: null, available: true })
    }
    addInitialItem(newItem1Name, newItem1Price)
    addInitialItem(newItem2Name, newItem2Price)
    update({ restaurants: [...state.restaurants, r], menuItems: [...state.menuItems, ...initialItems] })
    initialItems.forEach((it) => void saveMenuItem(it))
    await saveRestaurant(r)
    setNewRestaurantName('')
    setNewRestaurantPhone('')
    setNewRestaurantAddress('')
    setNewItem1Name('')
    setNewItem1Price('')
    setNewItem2Name('')
    setNewItem2Price('')
    setNewRestaurantPhotoFile(null)
    setLocDraft((d) => { const n = { ...d }; delete n['new']; return n })
    setLocPicking((p) => ({ ...p, new: false }))
    showNotice(`المطعم ${r.name} اتضاف واتعتمد${initialItems.length > 0 ? ` — ومعاه ${initialItems.length} صنف في المنيو` : ''} — صاحبه يقدر يدير المنيو من حسابه.`)
  }

  /** (v34) الأدمن يقدّم حالة طلب مطعم للمرحلة اللي بعدها — نفس تسلسل
   *  الشغل الطبيعي: جديد ← مؤكد ← بيتجهز ← جاهز ← اتستلم ← اتوصّل. */
  async function adminAdvanceOrder(o: RestaurantOrder) {
    const next: Record<string, RestaurantOrderStatus> = { new: 'confirmed', confirmed: 'preparing', preparing: 'ready', ready: 'picked_up', picked_up: 'delivered' }
    // (v49) الحالة من أحدث نسخة في state مش من الـ o اللي جاي من الصف —
    // قبل كده الدوسة التانية كانت بتقرا حالة قديمة، فالتنبيه كان بيطلع
    // نفس النص مرتين رغم إن الحالة اتقدمت فعلاً.
    const latest = stateRef.current.restaurantOrders.find((x) => x.id === o.id) ?? o
    const ns = next[latest.status]
    if (!ns || adminOrderBusy) return
    // (v64) حارس الاستلام — نفس حارس الكونسول (v55): استلام من غير
    // كابتن ممنوع، وإلا الطلب بيتقدم لـ «اتستلم»/«اتوصّل» من غير كابتن
    // أصلاً (حصل فعلاً في #1013 و#1016 — متلمسوش، المنع للمستقبل بس).
    if (ns === 'picked_up' && !latest.driverCode) {
      showNotice('الطلب لسه متسندش لكابتن — عيّن كابتن الأول قبل الاستلام.')
      return
    }
    setAdminOrderBusy(o.id)
    try {
      // (v60) ختم وقت التسليم — عشان محفظة الكابتن تحسب التوصيل في فترته الصح.
      // (v68) ختم وقت الاستلام + تسوية رسوم التوصيل للإدارة لما الأدمن
      // يسلّم الطلب بنفسه (نفس اللي زرار «تم التوصيل» بيعمله للكابتن).
      const patch: Record<string, unknown> = { status: ns }
      // (v73) ختم اللي اتدفع للمطعم عند الاستلام (90% في النموذج الجديد)
      // — نفس ختم زرار «تأكيد الاستلام» بتاع الكابتن، عشان الإرجاع
      // والمستحق يبقوا على المبلغ الصح حتى لو الأدمن هو اللي قدّم الطلب.
      if (ns === 'picked_up') {
        patch.pickedUpAt = Date.now()
        patch.paidToRestaurant = isCourierDeductOrder(latest)
          ? payToRestaurantFor(latest.foodTotal, latest.commissionRate ?? 0.1)
          : latest.foodTotal
      }
      if (ns === 'delivered') {
        patch.deliveredAt = Date.now()
        // (v73) نفس تسوية زرار «تم التوصيل»: عمولة + توصيل على ملف
        // المندوب، ومستحق اليوم بيتسجل — للمندوب اللي سلّم فعلاً.
        if (latest.driverCode) {
          const v73 = isCourierDeductOrder(latest)
          const commission = v73 ? commissionDeductedFor(latest.foodTotal, latest.commissionRate ?? 0.1) : 0
          const owed = Math.round(((latest.deliveryFee ?? 0) + commission) * 100) / 100
          if (owed > 0) void applySettlementTx(latest.driverCode, owed)
          if (v73) {
            void accrueCourierDueTx(displayNoFor(latest.orderNo, latest.id), latest.foodTotal, commission, latest.deliveryFee ?? 0, latest.driverCode, latest.driverName ?? '', Date.now())
          }
        }
      }
      await updateRestaurantOrder(o.id, patch)
      showNotice(`طلب #${displayNoFor(o.orderNo, o.id)} بقى «${RESTAURANT_ORDER_LABELS[ns]}» ✅`)
    } finally {
      setAdminOrderBusy(null)
    }
  }

  /** (v51) تقديم الطلب من كونسول الدعم — نفس تنبيه مسار الأدمن بالحالة
   *  الجديدة الفعلية. قبل كده الحالة كانت بتتحدث من غير أي تنبيه. */
  async function supportAdvanceOrder(o: RestaurantOrder, ns: RestaurantOrderStatus) {
    // (v55) حارس تاني في الدالة نفسها (الزر مخفي أصلاً): استلام من غير
    // كابتن ممنوع — بيمنع الحالة العالقة (#1025) من أي طريق تاني.
    if (ns === 'picked_up' && !o.driverCode) {
      showNotice('الطلب لسه متسندش لكابتن — عيّن كابتن الأول قبل الاستلام.')
      return
    }
    // (v60) ختم وقت التسليم — عشان محفظة الكابتن تحسب التوصيل في فترته الصح.
    // (v68) ختم وقت الاستلام + تسوية رسوم التوصيل للإدارة (زي مسار الأدمن).
    const patch: Record<string, unknown> = { status: ns }
    // (v73) ختم اللي اتدفع للمطعم عند الاستلام — نفس مسار الأدمن.
    if (ns === 'picked_up') {
      patch.pickedUpAt = Date.now()
      patch.paidToRestaurant = isCourierDeductOrder(o)
        ? payToRestaurantFor(o.foodTotal, o.commissionRate ?? 0.1)
        : o.foodTotal
    }
    if (ns === 'delivered') {
      patch.deliveredAt = Date.now()
      // (v73) نفس تسوية زرار «تم التوصيل»: عمولة + توصيل على ملف
      // المندوب، ومستحق اليوم بيتسجل.
      if (o.driverCode) {
        const v73 = isCourierDeductOrder(o)
        const commission = v73 ? commissionDeductedFor(o.foodTotal, o.commissionRate ?? 0.1) : 0
        const owed = Math.round(((o.deliveryFee ?? 0) + commission) * 100) / 100
        if (owed > 0) void applySettlementTx(o.driverCode, owed)
        if (v73) {
          void accrueCourierDueTx(displayNoFor(o.orderNo, o.id), o.foodTotal, commission, o.deliveryFee ?? 0, o.driverCode, o.driverName ?? '', Date.now())
        }
      }
    }
    await updateRestaurantOrder(o.id, patch)
    showNotice(`طلب #${displayNoFor(o.orderNo, o.id)} بقى «${RESTAURANT_ORDER_LABELS[ns]}» ✅`)
  }

  /** (v34) الأدمن يلغي طلب مطعم — بتأكيد جوه التطبيق وحارس دبل-تاب. */
  /** (v45) إلغاء وإرجاع — بيلغي طلب مطعم بعد ما الكابتن استلمه ودفع تمنه
   *  كاش، وبيطلب من الكابتن يرجّع الأكل للمطعم ويستلم تمنه. المبلغ =
   *  اللي الكابتن دفعه فعلاً (returnAmountFor): 90% من تمن الأكل في
   *  طلبات v73، وتمن الأكل الكامل في طلبات النموذج القديم — من غير
   *  أجرة التوصيل، العميل مدفعش حاجة أصلاً (كاش عند الاستلام). */
  async function cancelAndReturnRestaurantOrder(o: RestaurantOrder, by: 'support' | 'admin'): Promise<void> {
    const amt = returnAmountFor(o)
    const ok = await askConfirm({ title: 'تلغي الطلب وترجّعه للمطعم؟', message: `طلب #${displayNoFor(o.orderNo, o.id)} من ${o.restaurantName} هيتلغي، والكابتن هيرجّع الأكل للمطعم ويستلم ${money(amt)}.`, confirmLabel: 'إلغاء وإرجاع ↩️', danger: true })
    if (!ok) return
    await updateRestaurantOrder(o.id, { status: 'cancelled', returnRequired: true, returnAmount: amt, returnRequestedAt: Date.now(), returnRequestedBy: by, cancelledBy: by, cancelledAt: Date.now() })
    showNotice(`طلب #${displayNoFor(o.orderNo, o.id)} اتلغى — الكابتن هيرجّع الأكل ويستلم ${money(amt)} من المطعم ↩️`)
  }

  async function adminCancelAndReturnOrder(o: RestaurantOrder) {
    if (adminOrderBusy) return
    setAdminOrderBusy(o.id)
    try {
      await cancelAndReturnRestaurantOrder(o, 'admin')
    } finally {
      setAdminOrderBusy(null)
    }
  }

  async function adminCancelOrder(o: RestaurantOrder) {
    if (adminOrderBusy) return
    const ok = await askConfirm({ title: 'تلغي الطلب؟', message: `تلغي طلب #${displayNoFor(o.orderNo, o.id)} من ${o.restaurantName}؟ العميل والكابتن هيشوفوه ملغى.`, confirmLabel: 'إلغاء الطلب', danger: true })
    if (!ok) return
    setAdminOrderBusy(o.id)
    try {
      await updateRestaurantOrder(o.id, { status: 'cancelled', cancelledBy: 'admin', cancelledAt: Date.now() })
      showNotice(`طلب #${displayNoFor(o.orderNo, o.id)} اتلغى.`)
    } finally {
      setAdminOrderBusy(null)
    }
  }

  // (v42) طلبات المطاعم بعد بحث الأدمن — نفس مطابقة بحث كونسول الدعم:
  // رقم الطلب المعروض أو الخام أو الـ id أو تليفون العميل/الكابتن.
  // «7551» بيلاقي الطلب القديم (رقمه من آخر 4 أرقام من الـ id)،
  // و«01550000000» مبيطابقش حاجة. الفلترة قبل القصّ لـ 50 (v63 —
  // كانت 20) عشان نتيجة البحث متضيعش لو الطلب قديم.
  const filteredAdminOrders = state.restaurantOrders.filter((o) => {
    const q = adminOrdersSearch.trim()
    if (!q) return true
    return displayNoFor(o.orderNo, o.id).includes(q) || (o.orderNo ?? '').includes(q) || o.id.includes(q) || o.customerPhone.includes(q) || (o.driverPhone ?? '').includes(q)
  })

  // (v68) شاشة المتابعة — خريطة حية للمناديب + الأوردرات المستنية +
  // الفاضيين + كل مندوب وحالته + التنبيهات + التقارير + شات مع المندوب.
  // نفس المحتوى بيظهر للمشرف في شاشته الخاصة، وللأدمن في تبويب
  // «👁️ المتابعة» (تبويب تامن) — الإعدادات والمرتبات مش هنا أصلاً.
  const MONITOR_STAGE_LABELS: Record<string, string> = { new: 'جديد', confirmed: 'اتأكد', preparing: 'بيتجهز', ready: 'جاهز للتوصيل', picked_up: 'اتستلم — في الطريق' }
  const MONITOR_STATUS: Record<'late' | 'busy' | 'idle' | 'offline' | 'vanished' | 'break', { label: string; color: string; emoji: string }> = {
    late: { label: 'متأخر ⚠️', color: '#dc2626', emoji: '🔴' },
    busy: { label: 'شغال بأوردر', color: '#16a34a', emoji: '🟢' },
    idle: { label: 'فاضي', color: '#d97706', emoji: '🟡' },
    offline: { label: 'أوفلاين', color: '#64748b', emoji: '⚪' },
    vanished: { label: 'مختفي 📵', color: '#7c3aed', emoji: '📵' },
    // (v73) في بريك — لون بني مميز عن الفاضي (البريك مش خمول).
    break: { label: 'في بريك ☕', color: '#92400e', emoji: '☕' },
  }
  /** (v72) قايمة طلبات الانضمام كمندوب مطاعم — مشتركة بين لوحة
   *  الإدارة (تبويب المزيد) وشاشة المتابعة. الموافقة بتقلب دور
   *  السواق لمندوب توصيل (موتوسيكل)؛ الرفض بيعلّم الطلب مرفوض بس. */
  const courierApplicationsSection = (
    <>
      <h3><span className="icon-chip sm">📦</span>طلبات الانضمام كمندوب مطاعم ({state.courierApplications.filter((a) => a.status === 'pending').length} مستنية)</h3>
      <p className="muted">كباتن المشاوير اللي عايزين يبقوا مناديب توصيل مطاعم — اتصل بيه الأول واتأكد أن معاه موتوسيكل قبل الموافقة (لو معاه توكتوك بس ما توافقش).</p>
      {state.courierApplications.length === 0 && <p>مفيش طلبات انضمام لسه.</p>}
      {[...state.courierApplications].sort((a, b) => b.createdAt - a.createdAt).map((a) => (
        <div key={a.id} className="ride">
          <b>{a.driverName}</b> ({a.driverCode}) — <a className="phone-chip" href={`tel:${a.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {a.phone}</a>
          <br />المركبة: {VEHICLE_LABELS[a.vehicle]} — الحالة: {a.status === 'pending' ? '⏳ مستني' : a.status === 'approved' ? '✅ اتوافق عليه' : '❌ مرفوض'} — اتبعت: {fmtTime(a.createdAt)}
          {a.status === 'pending' && (
            <div className="row" style={{ marginTop: 6 }}>
              <button className="btn" disabled={courierAppBusy === a.id} onClick={() => void reviewCourierApplication(a, true)}>✅ وافق — بقى مندوب توصيل</button>
              <button className="btn danger" disabled={courierAppBusy === a.id} onClick={() => void reviewCourierApplication(a, false)}>❌ ارفض</button>
            </div>
          )}
        </div>
      ))}
    </>
  )

  /** (v83) قسم طلبات تسجيل الكباتن الجدد — حسب تصميم جيمناي
   *  (الصورتين 4 و5): قايمة المعلقة بترتيب الطابور (الأقدم الأول،
   *  والمتخطي في الآخر)، دوسة على الصف بتفتح التفاصيل مع الخمس
   *  صور و«معاينة» بتكبّر الصورة، وحقل سبب الرفض، وزرار موافقة/
   *  رفض/تخطي. الطلبات المتقررة تحت للقراءة بس (أحدث 10). */
  const captainApplicationsSection = (() => {
    const pendingQueue = sortCaptainApplicationsQueue(state.captainApplications.filter((a) => a.status === 'pending'))
    const decided = [...state.captainApplications]
      .filter((a) => a.status !== 'pending')
      .sort((a, b) => (b.decidedAt ?? b.createdAt) - (a.decidedAt ?? a.createdAt))
      .slice(0, 10)
    const selected = adminCaptainSel ? state.captainApplications.find((a) => a.id === adminCaptainSel) ?? null : null
    if (selected && selected.status === 'pending') {
      const idx = pendingQueue.findIndex((a) => a.id === selected.id)
      return (
        <>
          <h3><span className="icon-chip sm">🛺</span>تفاصيل طلب الكابتن</h3>
          <button className="v83-back" type="button" onClick={() => setAdminCaptainSel(null)}>← رجوع للقائمة</button>
          <p className="v83-counter">طلب {idx + 1} من أصل {pendingQueue.length} طلبات معلقة</p>
          <div className="v83-detail-card">
            <div className="v83-summary-row"><span>رقم الطلب</span><b>#{selected.appNo}</b></div>
            <div className="v83-summary-row"><span>الاسم</span><b>{selected.name}</b></div>
            <div className="v83-summary-row"><span>التليفون</span><b><a className="phone-chip" href={`tel:${selected.phone}`}><IconPhone /> {selected.phone}</a></b></div>
            <div className="v83-summary-row"><span>المركبة</span><b>{VEHICLE_LABELS[selected.vehicle]}</b></div>
            <div className="v83-summary-row"><span>اتقدّم</span><b>{fmtTime(selected.createdAt)}</b></div>
          </div>
          <div className="v83-photo-grid">
            {CAPTAIN_PHOTO_KEYS.map((key) => {
              const url = adminCaptainPhotos[key]
              return (
                <div key={key} className="v83-photo-cell">
                  {url ? <img src={url} alt={captainPhotoLabel(key, selected.vehicle)} /> : <span className="v83-photo-missing">جاري التحميل…</span>}
                  <span>{captainPhotoLabel(key, selected.vehicle)}</span>
                  {url && <button type="button" className="v83-preview-btn" onClick={() => setLightbox(url)}>معاينة 🔍</button>}
                </div>
              )
            })}
          </div>
          <label className="v83-field-lbl" htmlFor="v83-reject-reason">سبب الرفض (إلزامي لو هترفض)</label>
          <textarea id="v83-reject-reason" className="v83-field-input" rows={2} placeholder="اكتب سبب الرفض — الكابتن هيشوفه" value={adminCaptainRejectReason} onChange={(e) => setAdminCaptainRejectReason(e.target.value)} />
          <div className="row">
            <button className="btn" disabled={captainAppBusy === selected.id} onClick={() => void reviewCaptainApplication(selected, 'approve')}>موافقة ✅</button>
            <button className="btn danger" disabled={captainAppBusy === selected.id} onClick={() => void reviewCaptainApplication(selected, 'reject')}>رفض ❌</button>
          </div>
          <button className="v83-btn-ghost" type="button" disabled={captainAppBusy === selected.id} onClick={() => void reviewCaptainApplication(selected, 'skip')}>تخطي للطلب التالي ⏭️</button>
          <p className="v83-note">الطلب سيظل معلقًا وسيُعرض في نهاية القائمة لاحقًا.</p>
        </>
      )
    }
    return (
      <>
        <h3><span className="icon-chip sm">🛺</span>طلبات الكباتن الجدد ({pendingQueue.length} معلقة)</h3>
        <p className="muted">كباتن جداد عايزين يسجلوا — راجع بياناتهم وصورهم قبل الموافقة. التخطي بيرجّع الطلب لآخر القايمة.</p>
        {pendingQueue.length === 0 && <p>مفيش طلبات تسجيل معلقة.</p>}
        {pendingQueue.map((a) => {
          const selfie = captainAppSelfies[`${a.phone}_${a.createdAt}`]
          return (
            <div key={a.id} className="ride v83-app-row" onClick={() => openCaptainApplicationDetail(a.id)}>
              {selfie ? <img className="v83-app-thumb" src={selfie} alt={a.name} /> : <span className="v83-app-thumb-missing">🛺</span>}
              <div>
                <b>{a.name}</b> — <a className="phone-chip" href={`tel:${a.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {a.phone}</a>
                <br />المركبة: {VEHICLE_LABELS[a.vehicle]} — اتقدّم: {fmtTime(a.createdAt)} — <span className="v83-badge">قيد المراجعة</span>
              </div>
            </div>
          )
        })}
        {decided.length > 0 && (
          <>
            <h4>طلبات اتقررت</h4>
            {decided.map((a) => (
              <div key={a.id} className="ride">
                <b>{a.name}</b> ({a.phone}) — {VEHICLE_LABELS[a.vehicle]} — {a.status === 'approved' ? '✅ اتوافق عليه' : `❌ مرفوض${a.rejectReason ? ` — ${a.rejectReason}` : ''}`} — {fmtTime(a.decidedAt ?? a.createdAt)}
              </div>
            ))}
          </>
        )}
      </>
    )
  })()

  const monitorContent = (() => {
    const hours: ShiftHours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
    const activeOrderFor = (d: DriverProfile): RestaurantOrder | null =>
      state.restaurantOrders.find((o) => o.driverCode === d.code && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(o.status)) ?? null
    const activeRideFor = (d: DriverProfile): Ride | null =>
      state.rides.find((r) => r.driverCode === d.code && ['matched', 'driver_arrived', 'on_trip'].includes(r.status)) ?? null
    const statusOf = (d: DriverProfile): 'late' | 'busy' | 'idle' | 'offline' | 'vanished' | 'break' => {
      const o = activeOrderFor(d)
      if (o && o.late) return 'late'
      if (o || activeRideFor(d)) return 'busy'
      // (v69) أونلاين بس مفيش نبضة من 10 دقايق = مختفي (الاختفاء
      // أولاً — البريك مبيغطيش على انقطاع النت).
      if (d.online && isDriverVanished(d, nowTick)) return 'vanished'
      // (v73) أونلاين في بريك — حالة لوحدها، مش فاضي ومش خمول.
      if (d.online && isDriverOnBreak(d)) return 'break'
      if (d.online) return 'idle'
      return 'offline'
    }
    const waitingOrders = state.restaurantOrders
      .filter((o) => CLAIMABLE_RESTAURANT_STATUSES.includes(o.status) && !o.driverCode)
      .sort((a, b) => a.createdAt - b.createdAt)
    // (v69) الفاضيين واللي ينفع يتسند لهم = مناديب توصيل بس (كابتن
    // المشاوير مبياخدش أوردرات مطاعم)، والمختفي (مفيش نبضة 10 دقايق)
    // ميتسندلوش لحد ما يرجع.
    // (v73) اللي في بريك ميتسندلوش برضه — البريك معناه مفيش أوردرات
    // جديدة لحد ما ينهيه (بيفضل ظاهر في قايمة الفاضيين بحالته «في بريك»).
    const idleCouriers = state.drivers.filter((d) => driverRoleOf(d) === 'courier' && d.online && !activeOrderFor(d) && !activeRideFor(d))
    const assignableCouriers = idleCouriers.filter((d) => isDriverReachable(d, nowTick) && !isDriverOnBreak(d))
    const markers = state.drivers
      .filter((d) => d.currentLat != null && d.currentLng != null)
      .map((d) => {
        const st = MONITOR_STATUS[statusOf(d)]
        const initials = (d.name || '؟').trim().slice(0, 2)
        const inner = d.photoUrl
          ? `<img src="${d.photoUrl}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;display:block" />`
          : `<div style="width:44px;height:44px;border-radius:50%;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px">${escHtml(initials)}</div>`
        return {
          lat: d.currentLat as number,
          lng: d.currentLng as number,
          label: `${d.name} — ${st.label}`,
          code: d.code,
          html: `<div style="display:flex;flex-direction:column;align-items:center"><div style="border:3px solid ${st.color};border-radius:50%;box-shadow:0 4px 12px rgba(15,23,42,.45)">${inner}</div><div style="background:#0f172a;color:#fff;font-size:11px;font-weight:700;padding:2px 6px;border-radius:8px;margin-top:2px;white-space:nowrap">${escHtml(d.name)}</div></div>`,
        }
      })
    const unresolvedAlerts = state.monitoringAlerts.filter((a) => !a.resolved).sort((a, b) => b.createdAt - a.createdAt)
    const resolvedAlerts = state.monitoringAlerts.filter((a) => a.resolved).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10)
    const recentReports = [...state.shiftReports].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10)
    const monthKey = monthKeyOf(nowTick)
    const monthSummary = new Map<string, { name: string; orders: number; rides: number; late: number; idleMins: number; km: number; absent: number; offMins: number; breakMins: number }>()
    for (const r of state.shiftReports) {
      if (!r.date.startsWith(monthKey.slice(0, 7))) continue
      const cur = monthSummary.get(r.driverCode) ?? { name: r.driverName, orders: 0, rides: 0, late: 0, idleMins: 0, km: 0, absent: 0, offMins: 0, breakMins: 0 }
      cur.orders += r.ordersDelivered
      cur.rides += r.ridesCompleted
      cur.late += r.lateCount
      cur.idleMins += r.idleMinutes
      cur.km += r.distanceKm
      cur.absent += r.absent ? 1 : 0
      cur.offMins += r.offlineMinutes ?? 0
      // (v73) دقايق البريك — رقم لوحده، مش محسوبة خمول ولا أوفلاين.
      cur.breakMins += r.breakMinutes ?? 0
      monthSummary.set(r.driverCode, cur)
    }
    const transferOrder = state.restaurantOrders.find((o) => o.id === monitorTransferOrderId) ?? null
    const chatDriver = monitorChatPhone ? state.drivers.find((d) => d.phone === monitorChatPhone) ?? null : null
    // (v87) فلاتر تبويبات المتابعة — عرض بس، من غير أي تغيير في البيانات.
    const courierFilterMatch = (d: DriverProfile): boolean => {
      const st = statusOf(d)
      if (monitorCourierFilter === 'online' && !d.online) return false
      if (monitorCourierFilter === 'busy' && st !== 'busy' && st !== 'late') return false
      if (monitorCourierFilter === 'idle' && st !== 'idle' && st !== 'break') return false
      const q = monitorCourierSearch.trim()
      if (q && !d.name.includes(q) && !d.phone.includes(q)) return false
      return true
    }
    const filteredCouriers = state.drivers.filter(courierFilterMatch)
    const alertFilterMatch = (a: MonitoringAlert): boolean => {
      if (monitorAlertFilter === 'shift') return ['lateShift', 'absentShift', 'offlineMidShift'].includes(a.kind)
      if (monitorAlertFilter === 'gps') return ['vanished', 'noMove'].includes(a.kind)
      if (monitorAlertFilter === 'late') return ['latePickup', 'lateDeliver', 'lateConfirm', 'idle', 'breakdown'].includes(a.kind)
      return true
    }
    const filteredAlerts = unresolvedAlerts.filter(alertFilterMatch)
    return (
      <div className="v79-mon">
        {/* (v87) هيدر المتابعة حسب رسم جيمناي (شاشة 14): 4 عدّادات حية. */}
        <header className="v79-mon-head">
          <div>
            <span className="v79-mon-eyebrow">المشرف / المتابعة</span>
            <h2>لوحة المتابعة المباشرة <Eye size={18} /></h2>
            <span className="v87-live-pill">تحديث تلقائي • حي</span>
          </div>
          <div className="v87-hero4">
            <div className="v87-hero-stat"><div className="val" style={{ color: '#16A34A' }}>{state.drivers.filter((d) => d.online).length}</div><div className="lbl">أونلاين</div></div>
            <div className="v87-hero-stat"><div className="val">{state.drivers.filter((d) => activeOrderFor(d) || activeRideFor(d)).length}</div><div className="lbl">مشغول</div></div>
            <div className="v87-hero-stat"><div className="val">{state.drivers.filter((d) => d.online && !activeOrderFor(d) && !activeRideFor(d) && !isDriverVanished(d, nowTick)).length}</div><div className="lbl">فاضي</div></div>
            <div className="v87-hero-stat"><div className="val" style={{ color: '#DC2626' }}>{state.drivers.filter((d) => d.online && isDriverVanished(d, nowTick)).length}</div><div className="lbl">مختفي • بلا GPS</div></div>
          </div>
        </header>
        <div className="v79-mon-body">
          {monitorTab === 'orders' && (<>
          {/* 1. أوردرات غير مسندة — نفس OrderCard الموحّد */}
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><Clock size={16} /> أوردرات غير مسندة</h3><span className="v79-count-badge">{waitingOrders.length}</span></div>
            {waitingOrders.length === 0 && <p className="v79-mon-empty">مفيش أوردرات مستنية دلوقتي ✅</p>}
            {waitingOrders.map((o) => (
              <div key={o.id} className="v79-mon-order">
                <OrderCard
                  o={o}
                  view="monitor"
                  extraLine={<div className="muted">مستني بقاله: {fmtElapsed(nowTick - o.createdAt)} — {MONITOR_STAGE_LABELS[o.status] ?? o.status}</div>}
                  expanded={monitorAssignOrderId === o.id}
                  details={monitorAssignOrderId === o.id ? (
                    <div className="box" style={{ marginTop: 8 }}>
                      <b>سنّد الطلب لمين؟</b>
                      {assignableCouriers.length === 0 && <p>مفيش مندوب فاضي ومتاح دلوقتي — استنى شوية أو حوّل لحد شغال.</p>}
                      {assignableCouriers.map((d) => (
                        <div key={d.code} className="row" style={{ alignItems: 'center', marginTop: 6 }}>
                          {avatar(d.photoUrl, d.name)} <b>{displayDriverName(d)}</b>
                          {(() => { const rest = state.restaurants.find((r) => r.id === o.restaurantId); return (d.currentLat != null && d.currentLng != null && rest && rest.lat != null && rest.lng != null) ? <span className="muted"> — {distanceKm({ lat: d.currentLat, lng: d.currentLng }, { lat: rest.lat, lng: rest.lng }).toFixed(1)} كم من المطعم</span> : null })()}
                          <button className="btn small" onClick={() => void monitorAssignOrder(o, d)}>سنّد له ✅</button>
                        </div>
                      ))}
                      <button className="btn small soft" style={{ marginTop: 8 }} onClick={() => setMonitorAssignOrderId(null)}>✕ إلغاء</button>
                    </div>
                  ) : undefined}
                  actions={(
                    <button className="btn small" onClick={() => setMonitorAssignOrderId(monitorAssignOrderId === o.id ? null : o.id)}>سنّد لمندوب 👤</button>
                  )}
                />
              </div>
            ))}
          </section>
          </>)}
          {/* (v87) الرئيسية حسب رسم جيمناي (شاشة 14): الخريطة الحية +
              التنبيهات العاجلة (أول 3) + زرارين للتوزيع والمناديب.
              قايمة «الفاضيين» اتنقلت لتبويب المناديب بفلتر «خامل» — نفس
              البيانات، من غير تكرار. */}
          {monitorTab === 'home' && (<>
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><MapPin size={16} /> الخريطة وحالة المناديب</h3><span className="v87-live-pill">تحديث تلقائي • حي</span></div>
            <div className="v79-mon-map">
              <MapView height={300} pickup={null} destination={null} driver={null} pickMode="view" onPick={() => {}} driverMarkers={markers} onDriverMarkerClick={(code) => setDriverCardCode(code)} />
            </div>
          </section>
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><AlertTriangle size={16} /> تنبيهات المتابعة العاجلة</h3><span className="v79-count-badge">{unresolvedAlerts.length}</span></div>
            {unresolvedAlerts.length === 0 && <p className="v79-mon-empty">مفيش تنبيهات مفتوحة ✅</p>}
            {unresolvedAlerts.slice(0, 3).map((a) => {
              const crit = ['vanished', 'breakdown', 'lateShift', 'absentShift', 'offlineMidShift'].includes(a.kind)
              return (
                <div key={a.id} className={`v79-mon-alert ${crit ? 'crit' : 'warn'}`}>
                  <div className="v79-mon-alert-top">
                    <AlertTriangle size={16} color={crit ? '#DC2626' : '#D97706'} />
                    <p>{a.message}</p>
                  </div>
                  <div className="v79-mon-alert-foot">
                    <div className="v79-mon-alert-meta">
                      <span>{fmtTime(a.createdAt)}</span>
                      {a.lat != null && a.lng != null ? <span dir="ltr"><MapPin size={11} /> {a.lat.toFixed(4)}، {a.lng.toFixed(4)}</span> : null}
                    </div>
                    <button className="btn small" onClick={() => void saveDoc('monitoringAlerts', a.id, { resolved: true })}>تم ✅</button>
                  </div>
                </div>
              )
            })}
            {unresolvedAlerts.length > 0 && <button type="button" className="v87-link-btn" onClick={() => setMonitorTab('alerts')}>عرض كافة التنبيهات ({unresolvedAlerts.length}) ←</button>}
          </section>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="v87-navy-btn" style={{ flex: 1 }} onClick={() => setMonitorTab('orders')}>توزيع الطلبات</button>
            <button type="button" className="v87-gold-btn" style={{ flex: 1 }} onClick={() => setMonitorTab('couriers')}>قائمة المناديب</button>
          </div>
          </>)}
          {monitorTab === 'couriers' && (<>
          {/* 3. كل المناديب */}
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><Users size={16} /> قائمة المناديب</h3><span className="v79-count-badge">{filteredCouriers.length}</span></div>
            {/* (v87) بحث + فلاتر حسب رسم جيمناي (شاشة 15). */}
            <div className="v87-search"><Search size={16} /><input type="text" value={monitorCourierSearch} onChange={(e) => setMonitorCourierSearch(e.target.value)} placeholder="ابحث بالاسم أو رقم الهاتف…" /></div>
            <div className="v87-chips">
              <button type="button" className={`v87-chip${monitorCourierFilter === 'all' ? ' active' : ''}`} onClick={() => setMonitorCourierFilter('all')}>الكل ({state.drivers.length})</button>
              <button type="button" className={`v87-chip${monitorCourierFilter === 'online' ? ' active' : ''}`} onClick={() => setMonitorCourierFilter('online')}>أونلاين ({state.drivers.filter((d) => d.online).length})</button>
              <button type="button" className={`v87-chip${monitorCourierFilter === 'busy' ? ' active' : ''}`} onClick={() => setMonitorCourierFilter('busy')}>مشغول</button>
              <button type="button" className={`v87-chip${monitorCourierFilter === 'idle' ? ' active' : ''}`} onClick={() => setMonitorCourierFilter('idle')}>خامل</button>
            </div>
            {state.drivers.length === 0 && <p className="v79-mon-empty">مفيش كباتن لسه.</p>}
            {state.drivers.length > 0 && filteredCouriers.length === 0 && <p className="v79-mon-empty">مفيش مناديب مطابقة للبحث أو الفلتر.</p>}
            {filteredCouriers.map((d) => {
              const st = statusOf(d)
              const o = activeOrderFor(d)
              const r = !o ? activeRideFor(d) : null
              const remaining = d.shift && d.shift !== 'none' ? shiftRemainingMinutes(d.shift, hours, new Date(nowTick)) : null
              const orderStart = o ? (o.breakdown?.handedOverAt ?? o.pickedUpAt ?? o.claimedAt ?? o.createdAt) : null
              return (
                <div key={d.code} className="v79-mon-card">
                  <div className="v79-mon-card-top">
                    <div className="v79-mon-who"><button type="button" className="v88-avatar-btn" onClick={() => setDriverCardCode(d.code)} aria-label={`كارت ${displayDriverName(d)}`}>{avatar(d.photoUrl, d.name)}</button> <b>{displayDriverName(d)}</b></div>
                    <span className="v79-mon-pill"><span className="v79-mon-dot" style={{ background: MONITOR_STATUS[st].color }} />{MONITOR_STATUS[st].emoji} {MONITOR_STATUS[st].label}</span>
                  </div>
                  <div className="v79-mon-line">
                    <span>{driverRoleOf(d) === 'courier' ? <>الشفت: {SHIFT_LABELS[d.shift ?? 'none']}{remaining != null ? ` — فاضل فيه ${remaining} دقيقة` : ''}</> : <>الدور: {DRIVER_ROLE_LABELS.rider} — بيفتح ويقفل براحته</>} — متاح من {d.onlineSince ? fmtTime(d.onlineSince) : '—'}</span>
                    <a className="phone-chip" href={`tel:${d.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {d.phone}</a>
                  </div>
                  <div className="v79-mon-active">
                    {o ? (
                      <OrderCard
                        o={o}
                        view="monitor"
                        className="kh-order-card-compact"
                        extraLine={(
                          <>
                            {o.late ? <div className="muted">⚠️ متأخر عن مهلة المرحلة</div> : null}
                            {orderStart ? <div className="muted">⏱️ فات عليه: {fmtElapsed(nowTick - orderStart)}</div> : null}
                          </>
                        )}
                      />
                    ) : r ? (
                      <div className="v79-mon-sub">🚗 مشوار: {r.pickup.label} ← {r.destination.label} — {r.status === 'matched' ? 'اتسند' : r.status === 'driver_arrived' ? 'وصل للعميل' : 'في الطريق'}</div>
                    ) : (
                      <div className="v79-mon-sub">مفيش أوردر معاه دلوقتي</div>
                    )}
                  </div>
                  <div className="v79-mon-actions">
                    <button className="btn small" onClick={() => { setMonitorChatPhone(d.phone); setMonitorChatDraft('') }}>💬 كلم المندوب</button>
                    <a className="btn small" href={`tel:${d.phone}`}><IconPhone /> اتصل</a>
                    {o && (
                      <button className="btn small" onClick={() => setMonitorTransferOrderId(monitorTransferOrderId === o.id ? null : o.id)}>🔄 حوّل الأوردر</button>
                    )}
                    {/* (v69) فتح/قفل الشفت للمناديب بس — المندوب نفسه مبيقدرش
                        يقفلها؛ الأدمن/المشرف بيفتحها أو يقفلها من هنا. */}
                    {driverRoleOf(d) === 'courier' && !d.online && (
                      <button className="btn small kh-open-shift-btn" onClick={() => void openDriverShift(d)}>▶️ افتح الشفت</button>
                    )}
                    {driverRoleOf(d) === 'courier' && d.online && (
                      <button className="btn small" onClick={() => void requestDriverShiftClose(d)}>{d.shiftCloseRequested != null ? '⏳ قفل الشفت مطلوب — إلغاء الطلب' : '🔒 اقفل الشفت'}</button>
                    )}
                  </div>
                  {transferOrder && o && transferOrder.id === o.id && (
                    <div className="box v79-mon-transfer">
                      <b>حوّل الأوردر لمين؟</b>
                      {/* (v69) التحويل لمناديب توصيل بس — والواصلين بس
                          (المختفي ميتسندلوش). (v73) اللي في بريك ميتسندلوش. */}
                      {state.drivers.filter((x) => x.code !== d.code && driverRoleOf(x) === 'courier' && isDriverReachable(x, nowTick) && !isDriverOnBreak(x)).length === 0 && <p>مفيش مندوب تاني متاح دلوقتي.</p>}
                      {state.drivers.filter((x) => x.code !== d.code && driverRoleOf(x) === 'courier' && isDriverReachable(x, nowTick) && !isDriverOnBreak(x)).map((x) => (
                        <div key={x.code} className="row" style={{ alignItems: 'center', marginTop: 6 }}>
                          {avatar(x.photoUrl, x.name)} <b>{displayDriverName(x)}</b>
                          <button className="btn small" onClick={() => void (async () => { await transferOrderToCaptain(o, x, o.breakdown?.status === 'reported'); setMonitorTransferOrderId(null) })()}>حوّل له 🔄</button>
                        </div>
                      ))}
                      <button className="btn small soft" style={{ marginTop: 8 }} onClick={() => setMonitorTransferOrderId(null)}>✕ إلغاء</button>
                    </div>
                  )}
                </div>
              )
            })}
          </section>
          </>)}
          {monitorTab === 'alerts' && (<>
          {/* 4. التنبيهات المفتوحة — ملوّنة حسب الخطورة */}
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><AlertTriangle size={16} /> تنبيهات المتابعة</h3><span className="v79-count-badge">{unresolvedAlerts.length}</span></div>
            {/* (v87) فلاتر التنبيهات حسب رسم جيمناي (شاشة 16): «مشاكل الـ GPS»
                = مختفي + مفيش حركة؛ مفيش نوع gpsOff في الكود أصلاً. */}
            <div className="v87-chips">
              <button type="button" className={`v87-chip${monitorAlertFilter === 'all' ? ' active' : ''}`} onClick={() => setMonitorAlertFilter('all')}>الكل ({unresolvedAlerts.length})</button>
              <button type="button" className={`v87-chip${monitorAlertFilter === 'shift' ? ' active' : ''}`} onClick={() => setMonitorAlertFilter('shift')}>الشفت والغياب ({unresolvedAlerts.filter((a) => ['lateShift', 'absentShift', 'offlineMidShift'].includes(a.kind)).length})</button>
              <button type="button" className={`v87-chip${monitorAlertFilter === 'gps' ? ' active' : ''}`} onClick={() => setMonitorAlertFilter('gps')}>مشاكل الـ GPS ({unresolvedAlerts.filter((a) => ['vanished', 'noMove'].includes(a.kind)).length})</button>
              <button type="button" className={`v87-chip${monitorAlertFilter === 'late' ? ' active' : ''}`} onClick={() => setMonitorAlertFilter('late')}>أوردرات معلقة ({unresolvedAlerts.filter((a) => ['latePickup', 'lateDeliver', 'lateConfirm', 'idle', 'breakdown'].includes(a.kind)).length})</button>
            </div>
            {unresolvedAlerts.length === 0 && <p className="v79-mon-empty">مفيش تنبيهات مفتوحة ✅</p>}
            {unresolvedAlerts.length > 0 && filteredAlerts.length === 0 && <p className="v79-mon-empty">مفيش تنبيهات في التصنيف ده.</p>}
            {filteredAlerts.map((a) => {
              const crit = ['vanished', 'breakdown', 'lateShift', 'absentShift', 'offlineMidShift'].includes(a.kind)
              return (
                <div key={a.id} className={`v79-mon-alert ${crit ? 'crit' : 'warn'}`}>
                  <div className="v79-mon-alert-top">
                    <AlertTriangle size={16} color={crit ? '#DC2626' : '#D97706'} />
                    <p>{a.message}</p>
                  </div>
                  <div className="v79-mon-alert-foot">
                    <div className="v79-mon-alert-meta">
                      <span>{fmtTime(a.createdAt)}</span>
                      {a.lat != null && a.lng != null ? <span dir="ltr"><MapPin size={11} /> {a.lat.toFixed(4)}، {a.lng.toFixed(4)}</span> : null}
                    </div>
                    <button className="btn small" onClick={() => void saveDoc('monitoringAlerts', a.id, { resolved: true })}>تم ✅</button>
                  </div>
                </div>
              )
            })}
            {resolvedAlerts.length > 0 && (
              <>
                <p className="muted">تنبيهات اتحلّت ({resolvedAlerts.length} الأخيرة):</p>
                {resolvedAlerts.map((a) => (
                  <div key={a.id} className="v79-mon-row v79-mon-resolved">
                    {a.message} — <span className="muted">{fmtTime(a.createdAt)}</span>
                  </div>
                ))}
              </>
            )}
          </section>
          </>)}
          {monitorTab === 'orders' && (<>
          <section className="v79-mon-sec">
            {courierApplicationsSection}
          </section>
          <section className="v79-mon-sec">
            {captainApplicationsSection}
          </section>
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><Wallet size={16} /> التحصيل اليومي — {cairoDateStr(nowTick)}</h3></div>
            <p className="v79-mon-sub" style={{ marginTop: 0 }}>عرض بس — التحصيل من لوحة الإدارة</p>
            {todayDues.length === 0 && <p className="v79-mon-empty">مفيش مستحقات النهاردة لسه.</p>}
            {todayDues.map((due) => (
              <div key={due.id} className="v79-mon-row">
                {avatar(state.drivers.find((d) => d.code === due.driverCode)?.photoUrl, due.driverName)} <b>{due.driverName}</b> — المستحق: <b>{money(due.total)}</b> — {due.lines.length} أوردر
                <br />{due.collected ? <span style={{ color: '#16a34a' }}>✅ اتحصّل {due.collectedAt ? fmtDateTime(due.collectedAt) : ''}</span> : <span style={{ color: '#d97706' }}>⏳ لسه متحصّلش</span>}
              </div>
            ))}
          </section>
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><Clock size={16} /> تقارير الشفتات</h3></div>
            {recentReports.length === 0 && <p className="v79-mon-empty">لسه مفيش تقارير شفتات — أول تقرير هيظهر بعد أول شفت يخلص.</p>}
            {recentReports.map((rep) => (
              <div key={rep.id} className="v79-mon-row">
                <b>{rep.driverName}</b> — {rep.date} — {SHIFT_LABELS[rep.shift]}
                <br />📦 أوردرات: {rep.ordersDelivered} • 🚗 مشاوير: {rep.ridesCompleted} • ⏱️ متوسط الأوردر: {rep.avgMinutesPerOrder} دقيقة • 😴 خمول: {rep.idleMinutes} دقيقة • ☕ بريك: {rep.breakMinutes ?? 0} دقيقة • ⚠️ متأخر: {rep.lateCount} • 🛣️ مسافة: {rep.distanceKm} كم • 📵 أوفلاين: {rep.offlineCount} مرة • ⏰ تأخر: {rep.lateMinutes ?? 0} دقيقة • 🚫 غايب: {rep.absent ? 'أيوه' : 'لأ'} • 📵 انقطاع نت: {rep.offlineMinutes ?? 0} دقيقة
              </div>
            ))}
          </section>
          <section className="v79-mon-sec">
            <div className="v79-mon-sec-head"><h3><Clock size={16} /> ملخص الشهر الحالي ({monthLabelAr(monthKey)})</h3></div>
            {monthSummary.size === 0 && <p className="v79-mon-empty">لسه مفيش تقارير للشهر ده.</p>}
            {[...monthSummary.entries()].map(([code, s]) => (
              <div key={code} className="v79-mon-row">
                <b>{s.name}</b> — 📦 {s.orders} أوردر • 🚗 {s.rides} مشوار • ⚠️ {s.late} متأخر • 😴 {s.idleMins} دقيقة خمول • ☕ {s.breakMins} دقيقة بريك • 🛣️ {s.km} كم • 🚫 غايب: {s.absent} شفت • 📵 انقطاع نت: {s.offMins} دقيقة
              </div>
            ))}
          </section>
          </>)}
          {monitorChatPhone && (
            <div className="box v79-mon-chat">
              <div className="row">
                <b>💬 شات مع {chatDriver ? displayDriverName(chatDriver) : monitorChatPhone}</b>
                <button className="btn small soft" onClick={() => setMonitorChatPhone(null)}>✕ قفل الشات</button>
              </div>
              <div className="chat">
                {(!monitorChat || monitorChat.messages.length === 0) && <p className="muted">مفيش رسايل لسه — ابعت أول رسالة.</p>}
                {(monitorChat?.messages ?? []).map((m, i) => (
                  <div key={i} className={m.sender === 'monitor' ? 'msg mine' : 'msg'}>
                    <b>{m.sender === 'monitor' ? '👁️ أنت (المتابعة)' : m.sender === 'admin' ? '👑 أدمن' : m.sender === 'support' ? '🎧 الدعم' : (chatDriver ? displayDriverName(chatDriver) : 'المندوب')}</b>
                    <div>{m.text}</div>
                    {m.createdAt && <span className="muted">{fmtTime(Date.parse(m.createdAt))}</span>}
                  </div>
                ))}
              </div>
              <div className="row">
                <input placeholder="اكتب رسالة للمندوب…" value={monitorChatDraft} onChange={(e) => setMonitorChatDraft(e.target.value)} style={{ flex: 1 }} />
                <button className="btn" disabled={monitorChatBusy || !monitorChatDraft.trim()} onClick={() => void (async () => {
                  const text = monitorChatDraft.trim()
                  if (!text || !monitorChatPhone || monitorChatBusy) return
                  setMonitorChatBusy(true)
                  const ok = await sendSupportMessage({ phone: monitorChatPhone, role: 'driver', name: chatDriver ? displayDriverName(chatDriver) : monitorChatPhone, sender: 'monitor', text, threadId: monitorChatPhone, order: null })
                  setMonitorChatBusy(false)
                  if (ok) setMonitorChatDraft('')
                  else showNotice('مقدرناش نبعت الرسالة — اتأكد من النت وحاول تاني.')
                })()}>إرسال ➤</button>
              </div>
            </div>
          )}
        </div>
        {/* (v87) تنقّل سفلي للمتابعة حسب رسم جيمناي (شاشات 14–16). */}
        <nav className="v87-nav" aria-label="تبويبات المتابعة">
          <button type="button" className={monitorTab === 'home' ? 'active' : ''} onClick={() => setMonitorTab('home')}><Home size={19} /><span>الرئيسية</span></button>
          <button type="button" className={monitorTab === 'couriers' ? 'active' : ''} onClick={() => setMonitorTab('couriers')}><Users size={19} /><span>المناديب</span></button>
          <button type="button" className={monitorTab === 'alerts' ? 'active' : ''} onClick={() => setMonitorTab('alerts')}><Bell size={19} /><span>التنبيهات</span>{unresolvedAlerts.length > 0 && <span className="dot" aria-hidden="true" />}</button>
          <button type="button" className={monitorTab === 'orders' ? 'active' : ''} onClick={() => setMonitorTab('orders')}><ClipboardList size={19} /><span>الأوردرات</span>{waitingOrders.length > 0 && <span className="dot" aria-hidden="true" />}</button>
        </nav>
      </div>
    )
  })()

  // (v68) شاشة المتابعة للمشرف نفسه (من دوره كسائق/راكب) — نفس محتوى
  // تبويب الأدمن، وزرار «عرض عادي» بيرجّعه لشاشته العادية (زي نمط
  // supportAsCustomer بتاع موظف الدعم).
  const [monitorViewOff, setMonitorViewOff] = useState(false)
  const monitorView = (
    <div className="card v79-mon-view v87-mon">
      {/* (v87-fix) مخرج خروج لموظف المتابعة — قبل كده مكنش فيه زرار
          خروج في شاشة المتابعة أصلاً، والموظف كان محبوس فيها. */}
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <span className="muted">👁️ شاشة المتابعة</span>
        <button type="button" className="btn small soft" onClick={() => { clearAllVerification(); window.location.reload() }}>🚪 تسجيل خروج</button>
      </div>
      {monitorContent}
    </div>
  )

  const adminView = (
    <div className="card kh-dark v78-page v78-admin v79-adm v87-page v87-admin">
      {/* (v87) هيدر كحلي حسب رسم جيمناي (شاشة 01): علامة اطلبنا + شارة
          «أنا أدمن» + تحية + عنوان اللوحة. تحذير المحفظة زي ما هو — وظيفة. */}
      <header className="v87-head">
        <div className="v87-head-top">
          <span className="v87-brand"><span className="v87-brand-mark">ط</span>اطلبنا</span>
          <span className="v87-role-badge">أنا أدمن</span>
          {/* (v87-fix) مخرج خروج للأدمن من اللوحة نفسها — قبل كده
              الخروج كان من ملف السواق بس. */}
          <button type="button" className="btn small soft" onClick={() => { clearAllVerification(); window.location.reload() }}>🚪 تسجيل خروج</button>
        </div>
        <div className="v87-greet">أهلاً يا {effectiveDriver.name || 'صلاح'} (مدير النظام)</div>
        <h2 className="v87-title">لوحة التحكم والمتابعة</h2>
        {!state.admin.walletNumber && (
          <div className="v87-head-warn">
            <div>
              <AlertTriangle size={16} />
              <p>محفظة الإدارة مش متحددة — فيه عمولات مستحقة على الكباتن ({money(adminStats.commissionsDue)}) ومفيش مكان يحوّلوا عليه.</p>
            </div>
            <button type="button" onClick={() => setAdminTab('pricing')}>حدّد محفظة الإدارة عشان الكباتن يحوّلوا العمولات ←</button>
          </div>
        )}
      </header>
      <div className="v79-adm-body">
      {adminTab === 'stats' && (<>
      <div className="v79-adm-pills">
        <button type="button" className={statsPeriod === 'today' ? 'active' : ''} onClick={() => setStatsPeriod('today')}>اليوم</button>
        <button type="button" className={statsPeriod === '7d' ? 'active' : ''} onClick={() => setStatsPeriod('7d')}>آخر 7 أيام</button>
        <button type="button" className={statsPeriod === '30d' ? 'active' : ''} onClick={() => setStatsPeriod('30d')}>آخر 30 يوم</button>
        <button type="button" className={statsPeriod === 'all' ? 'active' : ''} onClick={() => setStatsPeriod('all')}>الكل</button>
      </div>
      {/* (v87) الرئيسية حسب رسم جيمناي (شاشة 01): 3 كروت إحصاءات +
          تنبيهات عاجلة قابلة للضغط + أزرار سريعة — كلها بيانات حقيقية
          من نفس مصادر اللوحة القديمة، والتفاصيل الكاملة تحت زي ما هي. */}
      <h3 className="v87-sec-title">إحصائيات {statsPeriodLabel}</h3>
      <div className="v87-hero3">
        <div className="v87-hero-stat">
          <div className="ic"><UtensilsCrossed size={19} /></div>
          <div className="val">{adminStats.ordersTotal}</div>
          <div className="lbl">أوردر</div>
        </div>
        <div className="v87-hero-stat">
          <div className="ic"><Banknote size={19} /></div>
          <div className="val">{money(adminStats.ordersFoodTotal + adminStats.ordersDeliveryFees)}</div>
          <div className="lbl">إجمالي الإيرادات</div>
        </div>
        <div className="v87-hero-stat">
          <div className="ic"><Bike size={19} /></div>
          <div className="val">{adminStats.driversOnline}</div>
          <div className="lbl">مندوب أونلاين</div>
        </div>
      </div>
      <h3 className="v87-sec-title">التنبيهات العاجلة</h3>
      {(() => {
        const unassigned = state.restaurantOrders.filter((o) => CLAIMABLE_RESTAURANT_STATUSES.includes(o.status) && !o.driverCode).length
        return (<>
          <button type="button" className="v87-alert red" onClick={() => setAdminTab('monitor')}>
            <span className="ic"><AlertTriangle size={19} /></span>
            <span style={{ textAlign: 'right' }}><b>أوردرات بلا مندوب</b><span>مطاعم تنتظر التخصيص فوراً</span></span>
            <span className="cnt">{unassigned}</span>
          </button>
          <button type="button" className="v87-alert amber" onClick={() => setAdminTab('captains')}>
            <span className="ic"><Clock size={19} /></span>
            <span style={{ textAlign: 'right' }}><b>طلبات كباتن معلقة</b><span>بانتظار مراجعة المستندات</span></span>
            <span className="cnt">{pendingCaptainApps}</span>
          </button>
          <button type="button" className="v87-alert navy" onClick={() => setAdminTab('support')}>
            <span className="ic"><MessageSquare size={19} /></span>
            <span style={{ textAlign: 'right' }}><b>تذاكر دعم مفتوحة</b><span>بلاغات تحتاج تدخل فوري</span></span>
            <span className="cnt">{supportOpenTotalCount}</span>
          </button>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn small soft" onClick={() => setAdminTab('monitor')}>فتح المتابعة ←</button>
            <button type="button" className="btn small soft" onClick={() => setAdminTab('support')}>فتح الدعم ←</button>
            <button type="button" className="btn small soft" onClick={() => setAdminTab('more')}>المزيد من الإعدادات ←</button>
          </div>
        </>)
      })()}
      <h3 className="v87-sec-title">أزرار الوصول السريع</h3>
      <div className="v87-quick3">
        <button type="button" className="v87-quick" onClick={() => setAdminTab('add-store')}>
          <span className="ic"><Store size={20} /></span>إضافة مطعم
        </button>
        <button type="button" className="v87-quick" onClick={() => setAdminTab('pricing')}>
          <span className="ic"><Tag size={20} /></span>الأسعار والأجرة
        </button>
        <button type="button" className="v87-quick" onClick={() => setAdminTab('users')}>
          <span className="ic"><Users size={20} /></span>المستخدمين والكباتن
        </button>
      </div>
      <div className="v79-adm-counters">
        <div className="v79-adm-counter red">
          <div className="lbl">عمولات مستحقة</div>
          <div className="val">{money(adminStats.commissionsDue)}</div>
        </div>
        <div className="v79-adm-counter">
          <div className="lbl">إجمالي المشاوير</div>
          <div className="val">{adminStats.ridesTotal}</div>
        </div>
        <div className="v79-adm-counter gold">
          <div className="lbl">تنبيهات مفتوحة</div>
          <div className="val">{state.monitoringAlerts.filter((a) => !a.resolved).length}</div>
        </div>
      </div>
      <div className="v79-adm-duo">
        <section className="v79-adm-card">
          <div className="v79-adm-card-title">ملخص المشاوير</div>
          <div className="v79-adm-kv"><span>إجمالي</span><b>{adminStats.ridesTotal}</b></div>
          <div className="v79-adm-kv"><span>مكتملة</span><b>{adminStats.ridesCompleted}</b></div>
        </section>
        <section className="v79-adm-card">
          <div className="v79-adm-card-head">
            <span className="v79-adm-card-title">التنبيهات</span>
            <span className="v79-adm-count-badge">{state.monitoringAlerts.filter((a) => !a.resolved).length}</span>
          </div>
          <p className="v79-adm-card-note">تنبيهات الشفت والاتصال والخمول قيد المتابعة.</p>
          <button type="button" className="v79-adm-link" onClick={() => setAdminTab('monitor')}>فتح المتابعة ←</button>
        </section>
      </div>
      <h3 className="v79-adm-sec"><Bike size={15} />المشاوير</h3>
      <div className="v79-adm-statgrid">
        <div className="v79-adm-stat"><div className="lbl">إجمالي المشاوير</div><div className="val amber">{adminStats.ridesTotal}</div></div>
        <div className="v79-adm-stat"><div className="lbl">مكتملة</div><div className="val green">{adminStats.ridesCompleted}</div></div>
        <div className="v79-adm-stat"><div className="lbl">جارية دلوقتي</div><div className="val blue">{adminStats.ridesActive}</div></div>
        <div className="v79-adm-stat"><div className="lbl">ملغاة</div><div className="val red">{adminStats.ridesCancelled}</div></div>
        <div className="v79-adm-stat"><div className="lbl">مشاوير توكتوك</div><div className="val">{adminStats.ridesTuktuk}</div></div>
        <div className="v79-adm-stat"><div className="lbl">مشاوير موتوسيكل</div><div className="val">{adminStats.ridesMotorcycle}</div></div>
        <div className="v79-adm-stat"><div className="lbl">دليفري (طلب خاص)</div><div className="val">{adminStats.ridesDelivery}</div></div>
        <div className="v79-adm-stat"><div className="lbl">إجمالي أجرة المكتملة</div><div className="val green">{money(adminStats.ridesFaresTotal)}</div></div>
        <div className="v79-adm-stat"><div className="lbl">متوسط الأجرة</div><div className="val">{money(adminStats.ridesFareAvg)}</div></div>
      </div>
      {adminStats.cancelReasons.length > 0 && (<>
        <p className="muted" style={{ marginTop: 8 }}>أكتر أسباب الإلغاء:</p>
        {adminStats.cancelReasons.map(([reason, n]) => (
          <div key={reason} className="ride">• {reason} — <b>{n}</b></div>
        ))}
      </>)}
      <h3 className="v79-adm-sec"><Utensils size={15} />أوردرات المطاعم</h3>
      <div className="v79-adm-statgrid">
        <div className="v79-adm-stat"><div className="lbl">إجمالي الأوردرات</div><div className="val amber">{adminStats.ordersTotal}</div></div>
        <div className="v79-adm-stat"><div className="lbl">بيتجهز</div><div className="val blue">{adminStats.ordersPreparing}</div></div>
        <div className="v79-adm-stat"><div className="lbl">جاهز</div><div className="val">{adminStats.ordersReady}</div></div>
        <div className="v79-adm-stat"><div className="lbl">استلمها الكابتن</div><div className="val">{adminStats.ordersPickedUp}</div></div>
        <div className="v79-adm-stat"><div className="lbl">اتوصلت ✅</div><div className="val green">{adminStats.ordersDelivered}</div></div>
        <div className="v79-adm-stat"><div className="lbl">ملغاة</div><div className="val red">{adminStats.ordersCancelled}</div></div>
        <div className="v79-adm-stat"><div className="lbl">إجمالي تمن الأكل</div><div className="val green">{money(adminStats.ordersFoodTotal)}</div></div>
        <div className="v79-adm-stat"><div className="lbl">رسوم التوصيل (للإدارة)</div><div className="val">{money(adminStats.ordersDeliveryFees)}</div></div>
        <div className="v79-adm-stat"><div className="lbl">عمولة المطاعم (اللي اتوصلت بس — {statsPeriodLabel})</div><div className="val purple">{money(adminStats.ordersCommission)}</div></div>
        <div className="v79-adm-stat"><div className="lbl">متوسط قيمة الأوردر</div><div className="val">{money(adminStats.ordersAvg)}</div></div>
        <div className="v79-adm-stat"><div className="lbl">تحويلات الكباتن</div><div className="val">{adminStats.transfersCount}</div></div>
      </div>
      {/* (v40) الفلتر بيصفّر الأرقام — نوضّح إن الصفر طبيعي لما مفيش
          توصيلات في الفترة، بدل ما القارئ يفتكر الأرقام اختفت. */}
      {adminStats.ordersDelivered === 0 && statsPeriod !== 'all' && (
        <p className="muted" style={{ marginTop: 8 }}>لا توجد أوردرات اتوصلت في {statsPeriodLabel} — فعمولة المطاعم 0 في الفترة دي طبيعية.</p>
      )}
      {adminStats.transferReasons.length > 0 && (<>
        <p className="muted" style={{ marginTop: 8 }}>أكتر أسباب التحويل المسجّلة:</p>
        {adminStats.transferReasons.map(([reason, n]) => (
          <div key={reason} className="ride">• {reason} — <b>{n}</b></div>
        ))}
      </>)}
      {adminStats.transferUntracked > 0 && (
        <p className="muted" style={{ marginTop: 8 }}>• تحويلات قديمة بدون سبب مسجّل — <b>{adminStats.transferUntracked}</b> (طلبات قبل v34 كان بيتسجل آخر سبب بس)</p>
      )}
      {adminStats.transfersByOrder.length > 0 && (<>
        <p className="muted" style={{ marginTop: 8 }}>تحويلات حسب الطلب:</p>
        {adminStats.transfersByOrder.map((t) => (
          <div key={t.id} className="ride">• طلب #{t.no} — <b>{t.count} {t.count === 1 ? 'تحويلة' : 'تحويلات'}</b></div>
        ))}
      </>)}
      <h3 className="v79-adm-sec"><Users size={15} />الكباتن</h3>
      <div className="v79-adm-statgrid">
        <div className="v79-adm-stat"><div className="lbl">إجمالي الكباتن</div><div className="val amber">{adminStats.driversTotal}</div></div>
        <div className="v79-adm-stat"><div className="lbl">متاحين دلوقتي 🟢</div><div className="val green">{adminStats.driversOnline}</div></div>
        <div className="v79-adm-stat"><div className="lbl">توكتوك 🛺</div><div className="val">{adminStats.driversTuktuk}</div></div>
        <div className="v79-adm-stat"><div className="lbl">موتوسيكل 🏍️</div><div className="val">{adminStats.driversMotorcycle}</div></div>
        <div className="v79-adm-stat"><div className="lbl">مناديب توصيل</div><div className="val">{adminStats.driversCouriers}</div></div>
        <div className="v79-adm-stat"><div className="lbl">كباتن مشاوير</div><div className="val">{adminStats.driversRiders}</div></div>
        <div className="v79-adm-stat"><div className="lbl">إجمالي مديونية محافظ الكباتن</div><div className="val red">{money(adminStats.driversDebt)}</div></div>
        <div className="v79-adm-stat"><div className="lbl">إجمالي ما سدّدوه</div><div className="val green">{money(adminStats.driversPaid)}</div></div>
      </div>
      {adminStats.topDrivers.length > 0 && (<>
        <p className="muted" style={{ marginTop: 8 }}>🏆 أفضل 3 كباتن في {statsPeriodLabel} (مشاوير مكتملة):</p>
        {adminStats.topDrivers.map((d, i) => (
          <div key={d.code} className="ride">{i + 1}. {d.name} ({d.code}) — <b>{d.count} مشوار</b> — {money(d.fares)}</div>
        ))}
      </>)}
      <h3 className="v79-adm-sec"><Store size={15} />العملاء والمطاعم</h3>
      <div className="v79-adm-statgrid">
        <div className="v79-adm-stat"><div className="lbl">إجمالي العملاء المسجلين</div><div className="val amber">{adminStats.passengersTotal}</div></div>
        <div className="v79-adm-stat"><div className="lbl">إجمالي المطاعم</div><div className="val">{adminStats.restaurantsTotal}</div></div>
        <div className="v79-adm-stat"><div className="lbl">مطاعم معتمدة ✅</div><div className="val green">{adminStats.restaurantsApproved}</div></div>
        <div className="v79-adm-stat"><div className="lbl">مستنية الاعتماد ⏳</div><div className="val red">{adminStats.restaurantsPending}</div></div>
      </div>
      <h3 className="v79-adm-sec"><Wallet size={15} />الفلوس</h3>
      <div className="v79-adm-statgrid">
        <div className="v79-adm-stat"><div className="lbl">كاش يتحصّل (أوردرات اتوصلت)</div><div className="val green">{money(adminStats.cashToCollect)}</div></div>
        <div className="v79-adm-stat"><div className="lbl">عمولات الفترة ({statsPeriodLabel})</div><div className="val purple">{money(adminStats.commissionsPeriod)}</div><div className="muted">مطاعم: {money(adminStats.commissionsPeriodRestaurants)} • مشاوير: {money(adminStats.commissionsPeriodRides)}</div></div>
        {/* (v41) الرقمين دول مختلفين ومش لازم يطابقوا بعض — «عمولات
            مستحقة للتحصيل» = عمولة المطاعم اللي اتوصلت + عمولة المشاوير
            المكتملة (اللي لسه متحصلتش)، و«مديونية محافظ الكباتن» =
            الرصيد السالب في محافظ الكباتن من عمولة المشاوير. قبل كده
            التسميتين كانوا بيبانوا متناقضين (0 جنب 33). */}
        <div className="v79-adm-stat"><div className="lbl">عمولات مستحقة للتحصيل (كل الفترات)</div><div className="val purple">{money(adminStats.commissionsDue)}</div><div className="muted">مطاعم: {money(adminStats.commissionsDueRestaurants)} • مشاوير: {money(adminStats.commissionsDueRides)}</div><div className="muted">عمولة المطاعم اللي اتوصلت + عمولة المشاوير المكتملة — اللي لسه متحصلتش.</div></div>
        <div className="v79-adm-stat"><div className="lbl">مديونية محافظ الكباتن</div><div className="val red">{money(adminStats.driversDebt)}</div><div className="muted">رصيد سالب في محافظ الكباتن من عمولة المشاوير — غير عمولات التحصيل اللي جنبها.</div></div>
      </div>
      <h3 className="v79-adm-sec"><History size={15} />سجل النشاط</h3>
      {adminActivity.length === 0 && <p className="muted">لسه مفيش نشاط.</p>}
      {adminActivity.map((e, i) => (
        <div key={`${e.at}-${i}`} className="ride">• {e.text}<br /><span className="muted">{fmtDate(e.at)} {fmtTime(e.at)}</span></div>
      ))}
      </>)}
      {/* (v87) تبويب المستخدمين حسب رسم جيمناي (شاشة 07): بحث برقم
          التليفون أو الاسم + كروت المستخدمين — نفس قسم «المزيد» القديم
          منقول هنا زي ما هو، من غير أي حذف. */}
      {adminTab === 'users' && (<>
      <h3 className="v87-sec-title">إدارة المستخدمين</h3>
      <p className="v87-sec-sub">البحث وإدارة الحسابات</p>
      <section id="v79-more-users" className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><User size={15} />المستخدمون</h3>
      <p className="muted">👥 السواقين: {state.drivers.length} • 👤 العملاء: {state.passengers.length} • 🆕 جدد آخر 7 أيام: {newDriversCount + newPassengersCount}</p>
      <div className="row">
        <button className={adminUserTab === 'drivers' ? 'btn' : 'btn small'} onClick={() => setAdminUserTab('drivers')}>👥 السواقين ({state.drivers.length})</button>
        <button className={adminUserTab === 'passengers' ? 'btn' : 'btn small'} onClick={() => setAdminUserTab('passengers')}>👤 العملاء ({state.passengers.length})</button>
      </div>
      <div className="row">
        <button className={adminUserFilter === 'all' ? 'btn' : 'btn small'} onClick={() => setAdminUserFilter('all')}>الكل</button>
        <button className={adminUserFilter === 'new' ? 'btn' : 'btn small'} onClick={() => setAdminUserFilter('new')}>🆕 الجدد</button>
        <button className={adminUserFilter === 'old' ? 'btn' : 'btn small'} onClick={() => setAdminUserFilter('old')}>القدام</button>
      </div>
      <div className="v87-search"><Search size={16} /><input placeholder="ابحث برقم الهاتف أو الاسم…" value={adminUserSearch} onChange={(e) => setAdminUserSearch(e.target.value)} /></div>
      {adminUserTab === 'drivers' && adminDriverUsers.length === 0 && <p>مفيش سواقين هنا.</p>}
      {adminUserTab === 'passengers' && adminPassengerUsers.length === 0 && <p>مفيش عملاء هنا.</p>}
      {adminUserTab === 'drivers' && adminDriverUsers.map((d) => (
        <div key={d.code} className="ride">
          <button type="button" className="v88-avatar-btn" onClick={() => setDriverCardCode(d.code)} aria-label={`كارت ${displayDriverName(d)}`}>{avatar(d.photoUrl, d.name)}</button> <b>{displayDriverName(d)}</b> ({d.code}) — <a className="phone-chip" href={`tel:${d.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {d.phone}</a>
          <br />★ {d.ratingAvg} ({d.ratingCount} تقييم) — {d.plate} {d.model} {d.color} — {VEHICLE_LABELS[d.vehicleType || 'tuk-tuk']} — {DRIVER_ROLE_LABELS[driverRoleOf(d)]}
          <br />مديونية: {money(d.debt)} — رصيد: {money(d.balance)} — إجمالي المسدد: {money(d.totalPaid)}
          {driverRoleOf(d) === 'courier' ? (
            <><br />💰 المستحق للإدارة: <b>{money(d.owedToAdmin ?? 0)}</b> — المرتب الشهري: {money(d.monthlySalary ?? state.admin.defaultMonthlySalary ?? 8000)} — الشفت: {SHIFT_LABELS[d.shift ?? 'none']}{d.online ? ` — 🟢 متاح${d.onlineSince ? ` من ${fmtTime(d.onlineSince)}` : ''}` : ' — ⏸️ متوقف'}</>
          ) : (
            <><br />💰 عمولة مستحقة: <b>{money(d.debt ?? 0)}</b> — عمولة 10% من الأجرة — مفيش شفتات (بيفتح ويقفل براحته){d.online ? ` — 🟢 متاح${d.onlineSince ? ` من ${fmtTime(d.onlineSince)}` : ''}` : ' — ⏸️ متوقف'}{(d.owedToAdmin ?? 0) > 0 ? ` — المستحق للإدارة: ${money(d.owedToAdmin ?? 0)}` : ''}</>
          )}
          <div className="row" style={{ marginTop: 6, alignItems: 'center' }}>
            <label className="muted">الدور:</label>
            <select value={driverRoleOf(d)} disabled={adminDriverBusy === d.code} onChange={(e) => void (async () => { const next = e.target.value as DriverRole; setAdminDriverBusy(d.code); try { await saveDoc('drivers', d.code, next === 'rider' ? { role: next, shift: 'none', shiftCloseRequested: null } : { role: next }); showNotice(`دور ${displayDriverName(d)} بقى ${DRIVER_ROLE_LABELS[next]} ✅`) } finally { setAdminDriverBusy(null) } })()}>
              <option value="courier">{DRIVER_ROLE_LABELS.courier}</option>
              <option value="rider">{DRIVER_ROLE_LABELS.rider}</option>
            </select>
            {driverRoleOf(d) === 'courier' && (<>
              <label className="muted">الشفت:</label>
              <select value={d.shift ?? 'none'} disabled={adminDriverBusy === d.code} onChange={(e) => void (async () => { const next = e.target.value as ShiftId; setAdminDriverBusy(d.code); try { await saveDoc('drivers', d.code, { shift: next }); showNotice(`شفت ${displayDriverName(d)} بقى ${SHIFT_LABELS[next]} ✅`) } finally { setAdminDriverBusy(null) } })()}>
                <option value="none">من غير شفت</option>
                <option value="shift1">{SHIFT_LABELS.shift1}</option>
                <option value="shift2">{SHIFT_LABELS.shift2}</option>
              </select>
              <label className="muted">المرتب:</label>
              <input inputMode="numeric" style={{ width: 90 }} defaultValue={String(d.monthlySalary ?? state.admin.defaultMonthlySalary ?? 8000)} onBlur={(e) => void (async () => { const v = parseInt(e.target.value.replace(/[^0-9]/g, ''), 10); if (!Number.isFinite(v) || v <= 0) return; if (v === (d.monthlySalary ?? state.admin.defaultMonthlySalary ?? 8000)) return; setAdminDriverBusy(d.code); try { await saveDoc('drivers', d.code, { monthlySalary: v }); showNotice(`مرتب ${displayDriverName(d)} بقى ${money(v)} ✅`) } finally { setAdminDriverBusy(null) } })()} />
            </>)}
            {driverRoleOf(d) === 'rider' && <span className="muted">عمولة 10% من الأجرة — مفيش مرتب ولا شفتات</span>}
            {(d.owedToAdmin ?? 0) > 0 && <button className="btn small" disabled={adminDriverBusy === d.code} onClick={() => void settleDriverOwed(d)}>✅ سلّم {money(d.owedToAdmin ?? 0)} — صفّر المستحق</button>}
          </div>
          <br />البطاقة: {idCardStatusLabel(d.idCardStatus)} — سجّل: {d.createdAt ? fmtTime(d.createdAt) : 'قبل v30 — التاريخ مش معروف'}
          {d.lastRegisterIp ? <><br />🌐 آخر IP اتسجّل منه: {d.lastRegisterIp}{ipShareCount(d.lastRegisterIp) > 1 ? ` — ${ipShareCount(d.lastRegisterIp)} حسابات بنفس الـ IP` : ''}</> : null}
          <br /><button className="btn small" disabled={adminDriverBusy === d.code} onClick={() => void (async () => { if (adminDriverBusy) return; const ok = await askConfirm({ title: 'تصفّر التقييم والمحفظة؟', message: `تصفّر التقييم والمحفظة للسواق ${displayDriverName(d)} (${d.code})؟ الصورة والبطاقة وبياناته هيفضلوا زي ما هم.`, confirmLabel: 'صفّرها', danger: true }); if (!ok) return; setAdminDriverBusy(d.code); try { await saveDoc('drivers', d.code, { ratingAvg: 0, ratingCount: 0, debt: 0, balance: 0, totalPaid: 0 }); showNotice('التقييم والمحفظة اتصفّروا ✅') } finally { setAdminDriverBusy(null) } })()}>{adminDriverBusy === d.code ? 'بيتصفّر…' : 'تصفير التقييم والمحفظة'}</button>
          <button className="btn small" disabled={adminDriverBusy === d.code} onClick={() => void (async () => { if (adminDriverBusy) return; const next: VehicleType = (d.vehicleType || 'tuk-tuk') === 'tuk-tuk' ? 'motorcycle' : 'tuk-tuk'; const roleChange = driverRoleOf(d) === 'courier' && next === 'tuk-tuk'; const ok = await askConfirm({ title: 'تغيّر المركبة؟', message: `تغيّر مركبة السواق ${displayDriverName(d)} (${d.code}) إلى ${VEHICLE_LABELS[next]}؟${roleChange ? ' التوكتوك مشاوير بس — دوره هيتغيّر لكابتن مشاوير والشفت هتتشال.' : ''}`, confirmLabel: 'غيّرها' }); if (!ok) return; setAdminDriverBusy(d.code); try { await saveDoc('drivers', d.code, roleChange ? { vehicleType: next, role: 'rider', shift: 'none', shiftCloseRequested: null } : { vehicleType: next }); showNotice(`مركبة السواق بقت ${VEHICLE_LABELS[next]} ✅`) } finally { setAdminDriverBusy(null) } })()}>{adminDriverBusy === d.code ? 'بيتغيّر…' : `🔄 غيّر المركبة إلى ${VEHICLE_LABELS[(d.vehicleType || 'tuk-tuk') === 'tuk-tuk' ? 'motorcycle' : 'tuk-tuk']}`}</button>
          {d.idCardUrl && <img src={d.idCardUrl} alt="بطاقة السواق — اضغط للتكبير" className="shot" onClick={() => setLightbox(d.idCardUrl)} />}
        </div>
      ))}
      {adminUserTab === 'passengers' && adminPassengerUsers.map((p) => (
        <div key={p.code} className="ride">
          {avatar(p.photoUrl, p.name)} <b>{p.name}</b> ({p.code}) — <a className="phone-chip" href={`tel:${p.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {p.phone}</a>
          <br />★ {p.ratingAvg} ({p.ratingCount} تقييم) — سجّل: {p.createdAt ? fmtTime(p.createdAt) : 'قبل v30 — التاريخ مش معروف'}
          {p.lastRegisterIp ? <><br />🌐 آخر IP اتسجّل منه: {p.lastRegisterIp}{ipShareCount(p.lastRegisterIp) > 1 ? ` — ${ipShareCount(p.lastRegisterIp)} حسابات بنفس الـ IP` : ''}</> : null}
        </div>
      ))}
      </section>
      </>)}
      {/* (v87) تبويب الكباتن حسب رسم جيمناي (شاشة 05 و06): قايمة طلبات
          الكباتن الجدد (الأقدم أولاً) بالتفاصيل والخمس صور والموافقة/
          الرفض/التخطي — نفس قسم v83، وتحته طلبات الانضمام كمندوب مطاعم. */}
      {adminTab === 'captains' && (<>
        {captainApplicationsSection}
        {courierApplicationsSection}
      </>)}
      {adminTab === 'wallet' && (<>
      {/* (v87) ملخص المحفظة حسب رسم جيمناي (شاشة 08): إجمالي مستحقات
          اليوم + كام مندوب بانتظار التسوية، وبحث باسم المندوب. */}
      {(() => {
        const pendingDues = todayDues.filter((d) => !d.collected)
        const pendingTotal = pendingDues.reduce((s, d) => s + d.total, 0)
        return (
          <div className="v87-dark-summary" style={{ marginBottom: 12 }}>
            <div className="lbl">إجمالي مستحقات اليوم</div>
            <div className="big">{money(pendingTotal)}</div>
            <div className="sub">{pendingDues.length} مناديب بانتظار التسوية</div>
          </div>
        )
      })()}
      <div className="v87-search" style={{ marginBottom: 12 }}>
        <Search size={16} />
        <input type="text" value={adminWalletSearch} onChange={(e) => setAdminWalletSearch(e.target.value)} placeholder="ابحث برقم المحفظة أو اسم الكابتن…" />
      </div>
      {/* (v73) التحصيل اليومي — مستحقات المناديب على صلاح من أوردرات
          النهاردة (عمولة 10% + رسوم التوصيل). المندوب بيسلمها كاش آخر
          الشيفت والأدمن بيعلّم «تم التحصيل». */}
      <section className="v79-adm-card">
        <div className="v79-adm-card-head">
          <h3 className="v79-adm-card-title"><Wallet size={15} />التحصيل اليومي — {cairoDateStr(nowTick)}</h3>
          <span className="v79-adm-chip-gold">عمولة 10%</span>
        </div>
        <p className="v79-adm-card-note">المندوب بيدفع للمطعم 90% بس من تمن الأكل وبيخصم العمولة (10%) ورسوم التوصيل لصالحك — بيسلمها كاش آخر الشيفت وعلّم هنا «تم التحصيل».</p>
        {todayDues.length === 0 && <div className="v79-adm-empty">مفيش مستحقات النهاردة لسه — بتظهر أول ما مندوب يسلّم أول أوردر.</div>}
        {todayDues.length > 0 && todayDues.filter((due) => !adminWalletSearch.trim() || due.driverName.includes(adminWalletSearch.trim())).length === 0 && <div className="v79-adm-empty">مفيش مستحقات مطابقة للبحث.</div>}
        {todayDues.filter((due) => !adminWalletSearch.trim() || due.driverName.includes(adminWalletSearch.trim())).map((due) => (
          <div key={due.id} className="v79-adm-due">
            <div className="v79-adm-due-main">
              <div className="v79-adm-due-top">
                {avatar(state.drivers.find((d) => d.code === due.driverCode)?.photoUrl, due.driverName)} <b>{due.driverName}</b>{(() => { const ph = state.drivers.find((d) => d.code === due.driverCode)?.phone; return ph ? <> — <a className="phone-chip" href={`tel:${ph}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {ph}</a></> : null })()}
              </div>
              <div className="v79-adm-due-amount">{money(due.total)}</div>
              <div className="muted">المستحق — {due.lines.length} أوردر ({due.lines.map((l) => `#${displayNoFor(l.orderNo, '')}`).join('، ')})</div>
              <div className="muted">عمولة: {money(due.totalCommission)} • رسوم توصيل: {money(due.totalDeliveryFees)}</div>
            </div>
            {due.collected ? (
              <span className="v79-adm-collected">✅ اتحصّل {due.collectedAt ? fmtDateTime(due.collectedAt) : ''}</span>
            ) : (
              <button type="button" className="v79-adm-save" onClick={() => void collectCourierDue(due)}>تم التحصيل ✅</button>
            )}
          </div>
        ))}
      </section>
      <section className="v79-adm-card">
        <h3 className="v79-adm-card-title"><Store size={15} />حسابات المطاعم — {monthLabelAr(accountsMonth)}</h3>
        <p className="v79-adm-card-note">حساب كل مطعم في الشهر — العمولة 10% من تمن الأكل للأوردرات اللي اتوصلت بس.</p>
        {/* (v73) من النسخة دي العمولة مبقتش بتتجمع على المطعم — المندوب
            بيخصمها من تمن الأكل ويدفع للمطعم 90% بس، وبيجمعها عليك في
            «التحصيل اليومي» فوق. الأوردرات الجديدة عمولتها صفر هنا،
            والقديم زي ما هو. */}
        <p className="v79-adm-card-note">📣 من v73: العمولة مبقتش بتتجمع على المطعم — المندوب بيخصمها عند الاستلام وبيدفع للمطعم 90% بس، وبتتجمع عليك في «التحصيل اليومي» فوق. الأوردرات اللي اتعملت قبل v73 عمولتها زي ما هي.</p>
        <div className="v79-adm-pills">
          {accountsMonths.map((m) => (
            <button key={m} type="button" className={accountsMonth === m ? 'active' : ''} onClick={() => { setAccountsMonth(m); setAccountsRestaurantId(null) }}>{monthLabelAr(m)}</button>
          ))}
        </div>
        {accountsSelected ? (<>
          <div className="row">
            <button className="btn small" onClick={() => setAccountsRestaurantId(null)}>← كل المطاعم</button>
          </div>
          <h3 className="v79-adm-sec">🍽️ {accountsSelected.name} — {monthLabelAr(accountsMonth)}</h3>
          <div className="v79-adm-statgrid">
            <div className="v79-adm-stat"><div className="lbl">أوردرات الشهر</div><div className="val amber">{accountsSelected.totals.total}</div></div>
            <div className="v79-adm-stat"><div className="lbl">اتوصلت ✅</div><div className="val green">{accountsSelected.totals.delivered}</div></div>
            <div className="v79-adm-stat"><div className="lbl">ملغاة</div><div className="val red">{accountsSelected.totals.cancelled}</div></div>
            <div className="v79-adm-stat"><div className="lbl">لسه بيتجهز ⏳</div><div className="val blue">{accountsSelected.totals.pending}</div></div>
            <div className="v79-adm-stat"><div className="lbl">تمن الأكل (اللي اتوصل)</div><div className="val green">{money(accountsSelected.totals.foodDelivered)}</div></div>
            <div className="v79-adm-stat"><div className="lbl">أجرة التوصيل (للكباتن)</div><div className="val">{money(accountsSelected.totals.deliveryFees)}</div></div>
            <div className="v79-adm-stat"><div className="lbl">قيمة الملغي</div><div className="val red">{money(accountsSelected.totals.foodCancelled)}</div></div>
            <div className="v79-adm-stat"><div className="lbl">المستحق من المطعم (عمولة 10%)</div><div className="val purple">{money(accountsSelected.totals.commission)}</div></div>
          </div>
          <p className="muted" style={{ marginTop: 8 }}>العمولة 10% من تمن الأكل للأوردرات اللي اتوصلت بس — الملغي من غير عمولة، وأجرة التوصيل بتاعة الكابتن مش داخلة في حساب المطعم.</p>
          {accountsSelectedOrders.length === 0 && <p className="muted">مفيش أوردرات للمطعم ده في الشهر ده.</p>}
          {accountsSelectedOrders.map((o) => (
            <div key={o.id} className="ride" style={o.status === 'cancelled' ? { background: 'rgba(239,68,68,.08)' } : undefined}>
              <b>طلب #{displayNoFor(o.orderNo, o.id)}</b> — {fmtDateTime(o.createdAt)} — {o.status === 'cancelled' ? <span style={{ color: '#ef4444' }}>ملغى</span> : RESTAURANT_ORDER_LABELS[o.status]}
              <br /><span className="muted">{o.items.map((i) => `${i.name} × ${i.qty}`).join('، ')} — الأكل: {money(o.foodTotal)} • التوصيل: {money(o.deliveryFee)}{o.status === 'cancelled' ? ' — من غير عمولة' : ''}</span>
              <br /><span className="muted">العميل: {o.customerName} — {o.customerPhone}</span>
            </div>
          ))}
        </>) : (<>
          {accountsRows.length === 0 && <p className="muted">مفيش أوردرات في الشهر ده.</p>}
          {accountsRows.length > 0 && (
            <table className="v79-adm-table">
              <thead>
                <tr>
                  <th>المطعم</th>
                  <th style={{ textAlign: 'center' }}>الطلبات</th>
                  <th style={{ textAlign: 'left' }}>المستحق</th>
                </tr>
              </thead>
              <tbody>
                {accountsRows.map((r) => (
                  <tr key={r.id} onClick={() => setAccountsRestaurantId(r.id)} style={{ cursor: 'pointer' }}>
                    <td>
                      <div className="v79-adm-td-name">🍽️ {r.name}</div>
                      <div className="muted">{r.totals.delivered} اتوصل • {r.totals.cancelled} ملغى • {r.totals.pending} بيتجهز — تمن الأكل: {money(r.totals.foodDelivered)}</div>
                    </td>
                    <td style={{ textAlign: 'center' }}><b>{r.totals.total}</b></td>
                    <td style={{ textAlign: 'left' }}><b className="v79-adm-gold">{money(r.totals.commission)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {accountsRows.length > 0 && <p className="muted" style={{ marginTop: 8 }}>دوس على أي مطعم لعرض كشف الشهر ←</p>}
        </>)}
      </section>
      </>)}
      {adminTab === 'pricing' && (<>
      {/* (v87) عنوان + ملخص شرائح التوصيل الحالي حسب رسم جيمناي (شاشة 04)
          — قراءة بس من نفس إعدادات الأدمن، والتعديل من الحقول تحت. */}
      <h3 className="v87-sec-title">الأسعار والأجرة</h3>
      <p className="v87-sec-sub">شرائح التوصيل وتكلفة المشاوير والطلبات</p>
      <div className="v87-card" style={{ marginBottom: 12 }}>
        <div className="v87-row-title" style={{ marginBottom: 8 }}>شرائح توصيل المطاعم <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>(حسب مسافة التوصيل)</span></div>
        {(() => {
          const t1 = state.admin.restaurantTier1Km ?? 5, f1 = state.admin.restaurantTier1Fee ?? 20
          const t2 = state.admin.restaurantTier2Km ?? 7, f2 = state.admin.restaurantTier2Fee ?? 25
          const t3 = state.admin.restaurantTierMaxKm ?? 10, f3 = state.admin.restaurantTier3Fee ?? 30
          const ex = state.admin.restaurantExtraPerKm ?? 3, mx = state.admin.restaurantHardMaxKm ?? 15
          return (<>
            <div className="v87-row-meta" style={{ display: 'flex', justifyContent: 'space-between' }}><span>حتى {t1} كم</span><b className="v87-amount">{f1} ج.م</b></div>
            <div className="v87-row-meta" style={{ display: 'flex', justifyContent: 'space-between' }}><span>من {t1} إلى {t2} كم</span><b>{f2} ج.م</b></div>
            <div className="v87-row-meta" style={{ display: 'flex', justifyContent: 'space-between' }}><span>من {t2} إلى {t3} كم</span><b>{f3} ج.م</b></div>
            <div className="v87-row-meta" style={{ background: '#FEF3C7', borderRadius: 10, padding: '6px 10px', display: 'flex', justifyContent: 'space-between' }}><span>فوق {t3} كم: +{ex} ج لكل كم إضافي (حتى {mx} كم كحد أقصى)</span></div>
          </>)
        })()}
      </div>
      <section className="v79-adm-hero">
        <div className="v79-adm-kicker">ملخص الأثر المالي</div>
        <div className="v79-adm-hero-row">
          <span>عمولة المطاعم الحالية</span>
          <span className="v79-adm-hero-badge">{Math.round(state.admin.restaurantCommissionRate * 100)}%</span>
        </div>
        <p>أي تعديل في الأسعار أو النسب ينعكس على احتساب المستحقات والعمولات.</p>
      </section>
      <section className="v79-adm-card">
        <h3 className="v79-adm-card-title"><Wallet size={15} />رقم محفظتي</h3>
        <div className="v79-adm-row">
          <label>رقم المحفظة</label>
          <div className="v79-adm-row-ctl">
            <input placeholder="رقم المحفظة" value={state.admin.walletNumber} onChange={(e) => update({ admin: { ...state.admin, walletNumber: e.target.value } })} onBlur={saveAdminWallet} />
            <button type="button" className="v79-adm-save" onClick={saveAdminWallet}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>الاسم على المحفظة</label>
          <div className="v79-adm-row-ctl">
            <input placeholder="الاسم على المحفظة" value={state.admin.walletName} onChange={(e) => update({ admin: { ...state.admin, walletName: e.target.value } })} onBlur={saveAdminWallet} />
            <button type="button" className="v79-adm-save" onClick={saveAdminWallet}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <button className="btn small" onClick={saveAdminWallet}><IconCheck /> حفظ رقم المحفظة</button>
      </section>
      <section className="v79-adm-card">
        <h3 className="v79-adm-card-title"><Tag size={15} />أسعار وعمولات التطبيق</h3>
        <p className="v79-adm-card-note">بتتطبق على كل الأجهزة فوراً من غير تحديث للتطبيق — السعر الافتراضي اللي يظهر للعميل، والعمولة اللي بتتخصم من السواق بعد كل رحلة.</p>
        <div className="v79-adm-row">
          <label>فتحة عداد التوكتوك (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.tuktukBaseFare)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, tuktukBaseFare: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>فتحة عداد الموتوسيكل (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.motorcycleBaseFare)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, motorcycleBaseFare: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>عمولة المشاوير والدليفري (%)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(Math.round(state.admin.rideCommissionRate * 100))} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, rideCommissionRate: v === '' ? 0 : parseInt(v, 10) / 100 } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>عمولة المطاعم الافتراضية (%)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(Math.round(state.admin.restaurantCommissionRate * 100))} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantCommissionRate: v === '' ? 0 : parseInt(v, 10) / 100 } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>رسوم توصيل المطاعم الافتراضية (جنيه) — بس لو المطعم لسه محددش موقعه</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.deliveryFee)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, deliveryFee: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>رسوم الدليفري — القاعدة الثابتة (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.deliveryBaseFee ?? 15)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, deliveryBaseFee: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>رسوم الدليفري — جنيه لكل كيلومتر</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.deliveryPerKm ?? 5)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, deliveryPerKm: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>نطاق عرض المطاعم (كيلومتر) — العميل يشوف بس المطاعم اللي جوّه النطاق ده من مكانه</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantRadiusKm ?? 15)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantRadiusKm: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>السعر المقترح للمشاوير — القاعدة الثابتة (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.suggestedBaseFare ?? 10)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, suggestedBaseFare: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>السعر المقترح للمشاوير — جنيه لكل كيلومتر</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.suggestedPerKm ?? 5)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, suggestedPerKm: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
      </section>
      <section className="v79-adm-card">
        <h3 className="v79-adm-card-title"><Package size={15} />رسوم توصيل المطاعم — شرائح ثابتة</h3>
        <p className="v79-adm-card-note">بدل 15 + 5 لكل كم: الأجرة بقت ثابتة حسب المسافة من المطعم للعميل — وفوق الشريحة التالتة كل كيلو بـ 3 جنيه لحد الحد الأقصى، وأكتر من الحد الأقصى مفيش توصيل أصلاً.</p>
        <div className="v79-adm-row">
          <label>الشريحة الأولى — حتى كم؟</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantTier1Km ?? 5)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantTier1Km: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>رسوم الشريحة الأولى (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantTier1Fee ?? 20)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantTier1Fee: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>الشريحة التانية — حتى كم؟</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantTier2Km ?? 7)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantTier2Km: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>رسوم الشريحة التانية (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantTier2Fee ?? 25)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantTier2Fee: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>الشريحة التالتة — حتى كم؟</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantTierMaxKm ?? 10)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantTierMaxKm: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>رسوم الشريحة التالتة (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantTier3Fee ?? 30)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantTier3Fee: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>جنيه لكل كيلو فوق الشريحة التالتة</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantExtraPerKm ?? 3)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantExtraPerKm: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>أقصى مسافة توصيل (كم)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.restaurantHardMaxKm ?? 15)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, restaurantHardMaxKm: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
      </section>
      <section className="v79-adm-card">
        <h3 className="v79-adm-card-title"><Clock size={15} />مواعيد الشفتات</h3>
        <p className="v79-adm-card-note">الكابتن بيبقى متاح بس في ساعات شفته — الشفت الأول 12 ظهراً لـ 12 بالليل، والتاني 3 عصراً لـ 3 فجراً (بيعدّي نص الليل).</p>
        <div className="v79-adm-row">
          <label>الشفت الأول — بيبدأ الساعة (0–23)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.shift1Start ?? 12)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, shift1Start: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>الشفت الأول — بيخلص الساعة (24 = نص الليل)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.shift1End ?? 24)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, shift1End: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>الشفت التاني — بيبدأ الساعة (0–23)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.shift2Start ?? 15)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, shift2Start: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>الشفت التاني — بيخلص الساعة (0–24)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.shift2End ?? 3)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, shift2End: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <div className="v79-adm-row">
          <label>المرتب الشهري الافتراضي للكباتن الجداد (جنيه)</label>
          <div className="v79-adm-row-ctl">
            <input inputMode="numeric" value={String(state.admin.defaultMonthlySalary ?? 8000)} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); update({ admin: { ...state.admin, defaultMonthlySalary: v === '' ? 0 : parseInt(v, 10) } }) }} onBlur={saveAdminPricing} />
            <button type="button" className="v79-adm-save" onClick={saveAdminPricing}><Save size={14} /><span>حفظ</span></button>
          </div>
        </div>
        <button className="btn small" onClick={saveAdminPricing}><IconCheck /> حفظ الأسعار والعمولات</button>
      </section>
      <section className="v79-adm-card">
        <h3 className="v79-adm-card-title"><Rocket size={15} />تشغيل الخدمة للركاب 🚀</h3>
        <p className="v79-adm-card-note">
          {launch.launched
            ? 'الخدمة شغالة — الركاب يقدروا يطلبوا دلوقتي ✅'
            : `لسه ما اشتغلناش — بنجمع ${launch.driversTarget} كابتن الأول ⏳`}
        </p>
        <p className="v79-adm-card-note">مستنيين الإطلاق: {state.launchWaitlist.length} عميل سابوا أرقامهم عشان نبلغهم لما نبدأ.</p>
        <button className="btn" disabled={launchBusy} onClick={() => void toggleLaunch()}>
          {launch.launched ? 'وقّف الطلبات مؤقتاً ⏸️' : 'شغّل الخدمة للركاب 🚀'}
        </button>
        {state.launchWaitlist.length > 0 && (
          <div>
            {[...state.launchWaitlist].sort((a, b) => b.createdAt - a.createdAt).map((w) => (
              <div key={w.id} className="ride">
                {w.name} — <a className="phone-chip" href={`tel:${w.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {w.phone}</a>
                <br />سجّل: {w.createdAt ? fmtTime(w.createdAt) : '—'}
              </div>
            ))}
          </div>
        )}
      </section>
      {/* (v87) زرار حفظ موحد حسب الرسم — نفس saveAdminPricing بتاع الصفوف. */}
      <button type="button" className="v87-gold-btn" style={{ marginTop: 12 }} onClick={saveAdminPricing}>✓ تعديل جدول الأسعار</button>
      </>)}
      {adminTab === 'add-store' && (<>
      {/* (v87) عنوان حسب رسم جيمناي (شاشة 03) — الأقسام تحت زي ما هي. */}
      <h3 className="v87-sec-title">إضافة مطعم جديد</h3>
      <p className="v87-sec-sub">إدخال بيانات المطعم والموقع وقائمة الأصناف والعمولة</p>
      <section className="v79-adm-card">
        <h3 className="v79-adm-card-title"><Store size={15} />إضافة مطعم أو محل جديد</h3>
        <p className="v79-adm-card-note">بمجرد الحفظ سيظهر المحل فوراً لجميع العملاء في قائمة المطاعم! عمولة المطاعم الافتراضية {Math.round(state.admin.restaurantCommissionRate * 100)}% من سعر الأكل — بتتغير لكل مطعم.</p>
        <div className="v79-adm-stages">
          {[{ id: 1, label: 'البيانات' }, { id: 2, label: 'الموقع' }, { id: 3, label: 'العمولة' }, { id: 4, label: 'القائمة' }].map((st) => (
            <button key={st.id} type="button" className={v79AddStage === st.id ? 'active' : ''} onClick={() => setV79AddStage(st.id)}>{st.label}</button>
          ))}
        </div>
        {v79AddStage === 1 && (
          <div className="v79-adm-stage-body">
            <h3 className="v79-adm-sec">بيانات المطعم</h3>
            <div className="v79-adm-form">
              <input placeholder="اسم المطعم" value={newRestaurantName} onChange={(e) => setNewRestaurantName(e.target.value)} />
              <input placeholder="رقم تليفون صاحب المطعم" value={newRestaurantPhone} onChange={(e) => setNewRestaurantPhone(e.target.value)} />
              <input placeholder="العنوان" value={newRestaurantAddress} onChange={(e) => setNewRestaurantAddress(e.target.value)} />
              <select value={newRestaurantCategory} onChange={(e) => setNewRestaurantCategory(e.target.value as RestaurantCategory)} aria-label="تصنيف المطعم">
                {(Object.keys(RESTAURANT_CATEGORY_LABELS) as RestaurantCategory[]).map((c) => (
                  <option key={c} value={c}>{RESTAURANT_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <p className="muted">صورة المطعم (اختياري):</p>
            <div className="row">
              <PhotoPicker onFail={showNotice} onPick={setNewRestaurantPhotoFile} label="صورة المطعم" />
              {newRestaurantPhotoFile ? <span className="muted">📷 {newRestaurantPhotoFile.name}</span> : null}
            </div>
          </div>
        )}
        {v79AddStage === 2 && (
          <div className="v79-adm-stage-body">
            <h3 className="v79-adm-sec">الموقع على الخريطة</h3>
            <p className="muted">موقع المطعم على الخريطة (اختياري — صاحبه يقدر يحدده بعدين من «مطعمي»):</p>
            <RestaurantLocationEditor
              restaurant={null}
              draft={locDraft['new'] ?? null}
              picking={!!locPicking['new']}
              onDraft={(loc) => setLocDraft((d) => ({ ...d, new: loc }))}
              onPicking={(v) => setLocPicking((p) => ({ ...p, new: v }))}
              onGpsError={() => showNotice('مش قادر أوصل للـ GPS — حدد النقطة على الخريطة.')}
            />
          </div>
        )}
        {v79AddStage === 3 && (
          <div className="v79-adm-stage-body">
            <h3 className="v79-adm-sec">نسبة العمولة</h3>
            <div className="v79-adm-comm">
              <div className="v79-adm-comm-val">{Math.round(state.admin.restaurantCommissionRate * 100)}%</div>
              <p className="muted">دي عمولة المطاعم الافتراضية من سعر الأكل — المطعم الجديد هيتسجّل بيها، وبتتغير لكل مطعم بعد الإضافة من «إدارة المحلات».</p>
            </div>
          </div>
        )}
        {v79AddStage === 4 && (
          <div className="v79-adm-stage-body">
            <h3 className="v79-adm-sec">أصناف القائمة</h3>
            <p className="muted">أصناف أولية (اختياري — عشان المطعم يظهر بمنيو جاهز من أول يوم):</p>
            <div className="v79-adm-form">
              <input placeholder="اسم الوجبة الأولى" value={newItem1Name} onChange={(e) => setNewItem1Name(e.target.value)} />
              <input placeholder="السعر (جنيه)" inputMode="numeric" value={newItem1Price} onChange={(e) => setNewItem1Price(e.target.value.replace(/[^0-9]/g, ''))} />
              <input placeholder="اسم الوجبة الثانية" value={newItem2Name} onChange={(e) => setNewItem2Name(e.target.value)} />
              <input placeholder="السعر (جنيه)" inputMode="numeric" value={newItem2Price} onChange={(e) => setNewItem2Price(e.target.value.replace(/[^0-9]/g, ''))} />
            </div>
          </div>
        )}
      </section>
      <section className="v79-adm-card">
        <div className="v79-adm-card-note">معاينة بطاقة المطعم</div>
        <div className="v79-adm-preview">
          <div className="v79-adm-preview-main">
            <div className="v79-adm-preview-name">
              <span>{newRestaurantName.trim() || 'اسم المطعم'}</span>
              <span className="v79-adm-preview-approved"><CheckCircle2 size={10} /><span>معتمد</span></span>
            </div>
            <div className="v79-adm-preview-area"><MapPin size={12} /><span>{newRestaurantAddress.trim() || 'المنطقة'}</span></div>
            <div className="v79-adm-preview-comm">عمولة: {Math.round(state.admin.restaurantCommissionRate * 100)}%</div>
          </div>
          <div className="v79-adm-preview-ic"><Store size={20} /></div>
        </div>
      </section>
      <button className="v87-gold-btn" onClick={() => void addRestaurant()}>✓ حفظ بيانات المطعم</button>
      </>)}
      {adminTab === 'stores' && (<>
      {/* (v87) عنوان حسب رسم جيمناي (شاشة 02) — القايمة كروت بكل
          بياناتها وأزرارها (v87-fix: الجدول اتحوّل لكروت زي الرسم)،
          والبحث و«إضافة مطعم» متنسقين على الهوية. */}
      <h3 className="v87-sec-title">المطاعم المسجلة</h3>
      <p className="v87-sec-sub">إدارة المطاعم والشركاء</p>
      <div className="v79-adm-search-row">
        <div className="v79-adm-search">
          <Search size={15} />
          <input type="text" value={v79StoresQuery} onChange={(e) => setV79StoresQuery(e.target.value)} placeholder="ابحث عن محل..." />
        </div>
        <button type="button" className="v79-adm-add-btn" onClick={() => setAdminTab('add-store')}>
          <Plus size={14} /><span>إضافة مطعم</span>
        </button>
      </div>
      <div className="v79-adm-pills">
        <button type="button" className={v79StoresFilter === 'all' ? 'active' : ''} onClick={() => setV79StoresFilter('all')}>الكل</button>
        <button type="button" className={v79StoresFilter === 'approved' ? 'active' : ''} onClick={() => setV79StoresFilter('approved')}>معتمد</button>
        <button type="button" className={v79StoresFilter === 'pending' ? 'active' : ''} onClick={() => setV79StoresFilter('pending')}>مستني الاعتماد</button>
      </div>
      <h3 className="v79-adm-sec"><Store size={15} />المحلات المسجلة بالنظام حالياً</h3>
      {state.restaurants.length === 0 && <p>لسه مفيش مطاعم.</p>}
      {(() => {
        const q = v79StoresQuery.trim()
        const filteredStores = state.restaurants.filter((r) => {
          const matchesSearch = !q || r.name.includes(q) || (r.address ?? '').includes(q) || (r.ownerPhone ?? '').includes(q)
          const matchesStatus = v79StoresFilter === 'all' || (v79StoresFilter === 'approved' ? r.approved : !r.approved)
          return matchesSearch && matchesStatus
        })
        if (state.restaurants.length > 0 && filteredStores.length === 0) return <p className="muted">مفيش محلات مطابقة للبحث.</p>
        return (
          <div className="v87-store-cards">
            {filteredStores.map((r) => {
              const rOrders = state.restaurantOrders.filter((o) => o.restaurantId === r.id)
              // (v87-fix) أوردرات اليوم + آخر طلب — بتاريخ القاهرة زي
              // فواتير اليوم في باقي اللوحة، مش بتوقيت الجهاز.
              const todayKey = cairoDateStr(Date.now())
              const todayOrders = rOrders.filter((o) => cairoDateStr(o.createdAt) === todayKey)
              const lastToday = todayOrders.length > 0 ? todayOrders.reduce((a, b) => (b.createdAt > a.createdAt ? b : a)) : null
              const open = r.acceptingOrders !== false
              const expanded = !!storeCardOpen[r.id]
              return (
                <article key={r.id} className="v87-store-card">
                  <div className="v87-store-head">
                    {(() => { const cover = restaurantCoverSrc(r); return cover ? <img src={cover} alt={r.name} className="v87-store-photo" /> : <span className="v87-store-photo ph">🍽️</span> })()}
                    <div className="v87-store-id">
                      <b>{r.name}</b>
                      <span className="muted">{r.address} — {r.ownerPhone}</span>
                      <span className="muted">{r.approved ? 'معتمد ✅' : 'مستني الاعتماد ⏳'}</span>
                    </div>
                    <span className={`v87-store-status${open ? ' open' : ' closed'}`}>{open ? '🟢 نشط • بيستقبل طلبات' : '⏸️ مغلق مؤقتاً'}</span>
                  </div>
                  <div className="v87-store-stats">
                    <span>📦 أوردرات اليوم: <b>{todayOrders.length}</b></span>
                    <span>🕐 آخر طلب: <b>{lastToday ? fmtTime(lastToday.createdAt) : '—'}</b></span>
                    <span>💰 العمولة: <b className="v79-adm-chip-gold">{Math.round(r.commissionRate * 100)}%</b></span>
                    <span>المستحق: <b className="v79-adm-gold">{money(deliveredOrdersCommission(rOrders, restaurantRateOf))}</b></span>
                    <span className="muted">إجمالي الأوردرات: {rOrders.length}</span>
                  </div>
                  <div className="v87-store-loc muted">الموقع: {r.lat != null && r.lng != null ? 'محدد على الخريطة ✅' : 'لسه متحددش — الكابتن مش هيشوف زرار الاتجاهات'}</div>
                  <button type="button" className="btn small v87-store-edit" onClick={() => setStoreCardOpen((o) => ({ ...o, [r.id]: !o[r.id] }))}>✏️ تعديل البيانات {expanded ? '▴' : '▾'}</button>
                  {expanded && (
                    <div className="v87-store-actions">
                      <div className="row">
                        <button className="btn small" onClick={() => void saveRestaurant({ ...r, approved: !r.approved })}>{r.approved ? 'إخفاء المطعم' : 'اعتماد المطعم'}</button>
                        <PhotoPicker onFail={showNotice} onPick={(f) => void uploadRestaurantPhoto(r, f)} label="صورة المطعم" />
                        <button className="btn small" onClick={() => setLocEditOpen((o) => ({ ...o, [r.id]: !o[r.id] }))}>📍 {locEditOpen[r.id] ? 'إخفاء الموقع' : r.lat != null && r.lng != null ? 'تعديل الموقع' : 'تحديد الموقع'}</button>
                        <label>العمولة:
                          <select
                            value={String(Math.round(r.commissionRate * 100))}
                            onChange={(e) => {
                              const updated = { ...r, commissionRate: parseInt(e.target.value, 10) / 100 }
                              update({ restaurants: state.restaurants.map((x) => (x.id === r.id ? updated : x)) })
                              void saveRestaurant(updated)
                              showNotice(`عمولة ${r.name} بقت ${e.target.value}% من سعر الأكل.`)
                            }}
                          >
                            <option value="5">5%</option>
                            <option value="10">10%</option>
                            <option value="15">15%</option>
                          </select>
                        </label>
                      </div>
                      {locEditOpen[r.id] ? (
                        <RestaurantLocationEditor
                          restaurant={r}
                          draft={locDraft[r.id] ?? null}
                          picking={!!locPicking[r.id]}
                          onDraft={(loc) => setLocDraft((d) => ({ ...d, [r.id]: loc }))}
                          onPicking={(v) => setLocPicking((p) => ({ ...p, [r.id]: v }))}
                          onGpsError={() => showNotice('مش قادر أوصل للـ GPS — حدد النقطة على الخريطة.')}
                          onSave={() => void saveRestaurantLoc(r, r.id)}
                          onClear={() => void clearRestaurantLoc(r, r.id)}
                        />
                      ) : null}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )
      })()}
      <h3 className="v79-adm-sec"><Package size={15} />طلبات المطاعم</h3>
      <input className="v79-adm-search-input" placeholder="🔍 ابحث برقم الطلب أو رقم التليفون…" value={adminOrdersSearch} onChange={(e) => setAdminOrdersSearch(e.target.value)} />
      {state.restaurantOrders.length === 0 && <p>مفيش طلبات مطاعم لسه.</p>}
      {state.restaurantOrders.length > 0 && filteredAdminOrders.length === 0 && <p className="muted">مفيش طلبات مطابقة للبحث.</p>}
      {filteredAdminOrders.sort((a, b) => b.createdAt - a.createdAt).slice(0, 50).map((o) => {
        // (v34) كارت الأدمن بيتفتح لتفاصيل كاملة + إجراءات (تقديم حالة /
        // إلغاء) — قبل كده مكنش فيه أي زرار والضغط مكنش بيعمل حاجة،
        // والعنوان كان الـ id الداخلي RO-… بدل رقم الطلب.
        // (v73) الكارت الموحّد — نفس المكوّن في الأربع أماكن.
        const expanded = expandedAdminOrderId === o.id
        const next: Record<string, RestaurantOrderStatus> = { new: 'confirmed', confirmed: 'preparing', preparing: 'ready', ready: 'picked_up', picked_up: 'delivered' }
        const ns = next[o.status]
        const live = o.status !== 'cancelled' && o.status !== 'delivered'
        return (
        <OrderCard
          key={o.id}
          o={o}
          view="admin"
          onClick={(e) => { if ((e.target as HTMLElement).closest('a,button')) return; setExpandedAdminOrderId(expanded ? null : o.id) }}
          expanded={expanded}
          onToggleExpand={() => setExpandedAdminOrderId(expanded ? null : o.id)}
          extraLine={(
            <>
              {(o.transferCount ?? 0) > 0 && (
                <div className="muted">🔄 اتحوّل {o.transferCount} {o.transferCount === 1 ? 'مرة' : 'مرات'} — آخر سبب: {o.transferReason || '—'} — بواسطة {o.transferredBy || '—'}{o.transferredAt ? ` — ${fmtDate(o.transferredAt)} ${fmtTime(o.transferredAt)}` : ''}</div>
              )}
              {o.returnRequired && !o.returnedAt && <div className="muted">↩️ إرجاع مطلوب — الكابتن هيرجّع الأكل ويستلم {money(returnAmountFor(o))} من المطعم</div>}
              {o.returnRequired && o.returnedAt && <div className="muted">↩️ الطلب اترجّع — الكابتن استلم {money(returnAmountFor(o))}</div>}
            </>
          )}
          details={(
            <div className="box" style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
              <div className="muted">{o.items.map((i) => `${i.name} × ${i.qty} — ${money(i.price * i.qty)}`).join('، ')}</div>
              <div className="muted">اتبعت: {fmtDate(o.createdAt)} — {fmtTime(o.createdAt)}</div>
              {(o.transferReasons?.length ?? 0) > 0 && <div className="muted">أسباب التحويل: {(o.transferReasons ?? []).join('، ')}</div>}
            </div>
          )}
          actions={(
            <>
              {/* (v63) زرار «إلغاء الطلب» على الكارت المقفول — قبل كده كل
                  الأزرار كانت مخفية ورا ضغطة «اضغط للتفاصيل». نفس دالة
                  الإلغاء بتاعة التفاصيل (بتأكيد جوه التطبيق + حارس
                  دبل-تاب). */}
              {expanded ? (
                <>
                  {/* (v64) زرار «التالي: اتستلم» مخفي لما مفيش كابتن — زي الكونسول (v55). */}
                  {ns && !(ns === 'picked_up' && !o.driverCode) && <button className="btn small" disabled={adminOrderBusy === o.id} onClick={() => void adminAdvanceOrder(o)}>{adminOrderBusy === o.id ? 'بيتحدث…' : `التالي: ${RESTAURANT_ORDER_LABELS[ns]}`}</button>}
                  {live && <button className="btn small danger" disabled={adminOrderBusy === o.id} onClick={() => void adminCancelOrder(o)}>{adminOrderBusy === o.id ? 'بيتلغي…' : 'إلغاء الطلب'}</button>}
                  {/* (v45) إلغاء وإرجاع — بس بعد ما الكابتن يستلم الأكل ويدفع تمنه. */}
                  {live && o.status === 'picked_up' && <button className="btn small danger" disabled={adminOrderBusy === o.id} onClick={() => void adminCancelAndReturnOrder(o)}>{adminOrderBusy === o.id ? 'بيتلغي…' : 'إلغاء وإرجاع ↩️'}</button>}
                </>
              ) : (
                live && <button className="btn small danger" disabled={adminOrderBusy === o.id} onClick={() => void adminCancelOrder(o)}>{adminOrderBusy === o.id ? 'بيتلغي…' : 'إلغاء الطلب'}</button>
              )}
            </>
          )}
        />
        )
      })}
      </>)}
      {adminTab === 'more' && (<>
      <div className="v79-adm-tiles">
        {[
          { id: 'v79-more-transfers', title: 'طلبات تحويل', Icon: ArrowLeftRight },
          { id: 'v79-more-cards', title: 'مراجعة بطاقات', Icon: IdCard },
          { id: 'v79-more-users', title: 'مستخدمين', Icon: Users, tab: 'users' as const },
          { id: 'v79-more-salaries', title: 'رواتب مناديب', Icon: Banknote },
          { id: 'v79-more-promos', title: 'أكواد خصم', Icon: TicketPercent },
          { id: 'v79-more-staff', title: 'موظفي دعم', Icon: Headset },
          { id: 'v79-more-applications', title: 'طلبات انضمام كمندوب', Icon: UserPlus },
          { id: 'v79-more-captain-apps', title: 'طلبات الكباتن الجدد', Icon: Car, tab: 'captains' as const },
          { id: 'v79-more-waitlist', title: 'قايمة انتظار', Icon: ListOrdered },
        ].map((t) => (
          <button key={t.id} type="button" className="v79-adm-tile" onClick={() => { if ('tab' in t && t.tab) setAdminTab(t.tab); else document.getElementById(t.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
            <span className="v79-adm-tile-ic"><t.Icon size={17} /></span>
            <span className="v79-adm-tile-lbl">{t.title}</span>
            {t.id === 'v79-more-captain-apps' && pendingCaptainApps > 0 && <span className="v83-tile-count">{pendingCaptainApps}</span>}
          </button>
        ))}
      </div>
      <section id="v79-more-transfers" className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><Wallet size={15} />طلبات التحويل الواردة</h3>
      {state.payments.length === 0 && <p>مفيش طلبات تحويل دلوقتي.</p>}
      {state.payments.map((p) => (
        <div key={p.id} className="ride">
          {displayDriverName({ name: p.driverName, code: p.driverCode })} ({p.driverCode}) — {money(p.amount)} — {paymentStatusLabel(p.status)}
          {p.screenshotUrl && <img src={p.screenshotUrl} alt="صورة التحويل — اضغط للتكبير" className="shot" onClick={() => setLightbox(p.screenshotUrl)} />}
          {p.status === 'pending' && (
            <div className="row">
              <button className="btn" onClick={() => reviewPayment(p.id, true)}>الفلوس وصلت — موافق ✅</button>
              <button className="btn danger" onClick={() => reviewPayment(p.id, false)}>الفلوس موصلتش — رفض ❌</button>
            </div>
          )}
        </div>
      ))}
      </section>
      <section id="v79-more-cards" className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><IdCard size={15} />صور بطاقات السواقين للمراجعة</h3>
      {pendingIdCards.length === 0 && <p>مفيش بطاقات مستنية المراجعة.</p>}
      {pendingIdCards.map((d) => (
        <div key={d.code} className="ride">
          {d.name} ({d.code}) — <a className="phone-chip" href={`tel:${d.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {d.phone}</a>
          {d.idCardUrl && <img src={d.idCardUrl} alt="بطاقة السواق — اضغط للتكبير" className="shot" onClick={() => setLightbox(d.idCardUrl)} />}
          <div className="row">
            <button className="btn" onClick={() => reviewDriverIdCard(d.code, 'approved')}>اعتماد البطاقة</button>
            <button className="btn danger" onClick={() => reviewDriverIdCard(d.code, 'rejected')}>رفض البطاقة</button>
          </div>
        </div>
      ))}
      </section>
      <div id="v79-more-applications" className="v79-adm-more-sec">{courierApplicationsSection}</div>
      <div id="v79-more-captain-apps" className="v79-adm-more-sec">{captainApplicationsSection}</div>
      <section id="v79-more-waitlist" className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><Bell size={15} />قايمة انتظار 🔔</h3>
      <p className="muted">أرقام سابها عملاء عشان نبلغهم (قايمة قديمة من قبل التوسع): {state.waitlist.length}</p>
      {state.waitlist.length === 0 && <p>مفيش حد في القايمة.</p>}
      {[...state.waitlist].sort((a, b) => b.createdAt - a.createdAt).map((w) => (
        <div key={w.id} className="ride">
          {w.name} ({w.code}) — <a className="phone-chip" href={`tel:${w.phone}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {w.phone}</a>
          <br />من: {w.pickupLabel} → إلى: {w.destLabel}
          <br />سجّل: {w.createdAt ? fmtTime(w.createdAt) : '—'}
        </div>
      ))}
      </section>
      <section id="v79-more-staff" className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><Headset size={15} />موظفين الدعم 🎧</h3>
      <p className="muted">أرقام موظفين الدعم — كل رقم في القايمة دي يقدر يدخل بدور «موظف دعم» (برقمه وكود التحقق) ويشوف التذاكر والمحادثات والطلبات ويحل المشاكل: يتصل بالعميل والكابتن والمطعم، يحوّل الطلب لكابتن تاني، يلغي الطلب، ويغيّر حالته. الأسعار والعمولات والإحصائيات وإضافة المطاعم بتفضل معاك أنت بس.</p>
      <div className="row">
        <input placeholder="رقم تليفون موظف الدعم — 015xxxxxxxxx" inputMode="tel" value={newSupportPhone} onChange={(e) => setNewSupportPhone(e.target.value)} style={{ flex: 1 }} />
        <button className="btn" onClick={() => void addSupportPhone()}>إضافة ➕</button>
      </div>
      {supportPhones.length === 0 && <p>مفيش موظفين دعم لسه — ضيف رقم أول موظف.</p>}
      {supportPhones.map((p) => (
        <div key={p} className="ride">
          <a className="phone-chip" href={`tel:${p}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {p}</a>
          {' '}
          <button className="btn small danger" onClick={() => void removeSupportPhone(p)}>حذف ❌</button>
        </div>
      ))}
      </section>
      <section className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><Eye size={15} />موظفو المتابعة</h3>
      <p className="muted">أرقام موظفي المتابعة — كل رقم في القايمة دي يقدر يدخل بدور «موظف متابعة» (برقمه وكود التحقق) ويشوف شاشة المتابعة: الخريطة الحية للمناديب، الأوردرات المستنية، التنبيهات والتقارير، ويحوّل الأوردرات عند الحاجة. الإعدادات والمرتبات بتفضل معاك أنت بس.</p>
      <div className="row">
        <input placeholder="رقم تليفون موظف المتابعة — 015xxxxxxxxx" inputMode="tel" value={newMonitoringPhone} onChange={(e) => setNewMonitoringPhone(e.target.value)} style={{ flex: 1 }} />
        <button className="btn" onClick={() => void addMonitoringPhone()}>إضافة ➕</button>
      </div>
      {monitoringPhones.length === 0 && <p>مفيش موظفي متابعة لسه — ضيف رقم أول موظف.</p>}
      {monitoringPhones.map((p) => (
        <div key={p} className="ride">
          <a className="phone-chip" href={`tel:${p}`} onClick={(e) => e.stopPropagation()}><IconPhone /> {p}</a>
          {' '}
          <button className="btn small danger" onClick={() => void removeMonitoringPhone(p)}>حذف ❌</button>
        </div>
      ))}
      </section>
      <section id="v79-more-salaries" className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><Banknote size={15} />مرتبات الكباتن</h3>
      <p className="muted">المرتب الشهري الثابت لمناديب التوصيل — سجّل مرتب الشهر الحالي لكل مندوب، وعلّمه مدفوع لما تدفعه. كابتن المشاوير مالوش مرتب (عمولة 10%). الشهر الحالي: {monthLabelAr(monthKeyOf(Date.now()))}</p>
      {state.drivers.length === 0 && <p>مفيش كباتن لسه.</p>}
      {state.drivers.map((d) => {
        const month = monthKeyOf(Date.now())
        const rec = state.salaryPayments.find((p) => p.driverCode === d.code && p.month === month)
        // (v70) المرتب للمناديب بس — كابتن المشاوير مالوش مرتب (عمولة 10%).
        const isCourier = driverPayKind(driverRoleOf(d)) === 'salary'
        return (
          <div key={d.code} className="ride">
            {avatar(d.photoUrl, d.name)} <b>{displayDriverName(d)}</b> — {isCourier ? <>المرتب: {money(d.monthlySalary ?? state.admin.defaultMonthlySalary ?? 8000)} — {monthLabelAr(month)}: {rec ? (rec.paid ? `✅ مدفوع${rec.paidAt ? ` ${fmtDate(rec.paidAt)}` : ''}` : '⏳ متسجّل ولسه متدفعش') : 'لسه متسجّلش'}</> : <>العمولة: 10% من الأجرة — مفيش مرتب</>}
            {isCourier && (
              <div className="row" style={{ marginTop: 6 }}>
                {!rec && <button className="btn small" onClick={() => void (async () => { await saveSalaryPayment({ id: `${d.code}_${month}`, driverCode: d.code, driverName: displayDriverName(d), month, amount: d.monthlySalary ?? state.admin.defaultMonthlySalary ?? 8000, paid: false, paidAt: null, createdAt: Date.now() }); showNotice(`مرتب ${displayDriverName(d)} عن ${monthLabelAr(month)} اتسجّل ⏳`) })()}>سجّل مرتب الشهر 📝</button>}
                {rec && !rec.paid && <button className="btn small" onClick={() => void markSalaryPaid(rec)}>المرتب اتدفع ✅</button>}
              </div>
            )}
          </div>
        )
      })}
      </section>
      <section id="v79-more-promos" className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><TicketPercent size={15} />أكواد الخصم</h3>
      <p className="muted">كود خصم لأول طلب مطعم — الخصم على تمن الأكل بس (التوصيل بتاع الكابتن مبيتخصمش)، والعمولة بتتحسب على تمن الأكل الكامل (أنت بتتحمّل الخصم). الكود بيتاخد مرة واحدة على كل جهاز — مسح الحساب أو رقم جديد على نفس الجهاز مبيفتحش العرض تاني.</p>
      <div className="box">
        <b>➕ كود جديد</b>
        <div className="row" style={{ marginTop: 8 }}>
          <input placeholder="الكود — مثال: AHLAN20" value={promoFormCode} onChange={(e) => setPromoFormCode(e.target.value.toUpperCase())} style={{ flex: 1 }} />
          <input placeholder="الخصم % — مثال: 20" inputMode="numeric" value={promoFormPct} onChange={(e) => setPromoFormPct(e.target.value)} style={{ width: 110 }} />
          <input placeholder="أقصى خصم ج.م — مثال: 25" inputMode="numeric" value={promoFormCap} onChange={(e) => setPromoFormCap(e.target.value)} style={{ width: 130 }} />
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <label className="muted">ينتهي يوم (يوم/شهر/سنة): <input type="date" value={promoFormExpiry} onChange={(e) => setPromoFormExpiry(e.target.value)} style={{ width: 150 }} /></label>
          <input placeholder="أقصى مرات استخدام (فاضي = غير محدود)" inputMode="numeric" value={promoFormMaxUses} onChange={(e) => setPromoFormMaxUses(e.target.value)} style={{ flex: 1 }} />
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <label><input type="checkbox" checked={promoFormFirstOrder} onChange={(e) => setPromoFormFirstOrder(e.target.checked)} /> أول طلب بس ✅</label>
          <button className="btn" disabled={promoFormBusy} onClick={() => void createPromoCode()}>{promoFormBusy ? 'بيتعمل…' : 'إنشاء الكود ➕'}</button>
        </div>
      </div>
      {promoCodes.length === 0 && <p>مفيش أكواد خصم لسه — أنشئ أول كود من النموذج اللي فوق.</p>}
      {[...promoCodes].sort((a, b) => b.createdAt - a.createdAt).map((c) => (
        <div key={c.id} className="ride">
          <b>{c.id}</b> — خصم {c.discountPct}%{c.maxDiscountEgp != null ? ` (بحد أقصى ${money(c.maxDiscountEgp)})` : ''} — {c.firstOrderOnly ? 'أول طلب بس' : 'لأي طلب'} — {c.active ? '🟢 مفعّل' : '⏸️ موقوف'}
          <br /><span className="muted">اتستخدم {c.usesCount}{c.maxUses != null ? ` من ${c.maxUses}` : ''} مرة{c.expiresAt ? ` — ينتهي ${fmtDate(c.expiresAt)}` : ' — من غير تاريخ انتهاء'}</span>
          {c.active ? <><br /><button className="btn small danger" onClick={() => void savePromoCode({ ...c, active: false })}>إيقاف الكود ⏸️</button></> : <><br /><button className="btn small" onClick={() => void savePromoCode({ ...c, active: true })}>تشغيل الكود 🟢</button></>}
        </div>
      ))}
      </section>
      <section className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><MessageSquare size={15} />الدعم 💬</h3>
      <p className="muted">محادثات العملاء والسواقين — {state.supportChats.length} محادثة.{hasUnreadSupportChats ? ' اللي عليها 🔴 فيها رسالة جديدة مستنية رد.' : ''}</p>
      {state.supportChats.length === 0 && <p>مفيش محادثات دعم لسه.</p>}
      {supportChatListJSX('أنت', '⚠️ محتاجة تدخلك', (c) => { setAdminSupportThreadId(c.id); setAdminSupportDraft(''); markSupportChatSeen(c.id) })}
      {adminSupportThreadId && adminSupportChat && (
        <div className="box">
          <div className="row">
            <b>محادثة {chatTitleFor(adminSupportChat)}</b>
            <button className="btn small soft" onClick={() => setAdminSupportThreadId(null)}>✕ قفل المحادثة</button>
          </div>
          <div className="chat-list" ref={adminSupportListRef}>
            {adminSupportChat.messages.length === 0 && <p className="muted">لسه مفيش رسايل في المحادثة دي.</p>}
            {adminSupportChat.messages.map((m, i) => (
              <div key={`${m.createdAt}-${i}`} className={`chat-msg ${m.sender === 'admin' ? 'mine' : 'theirs'}`}>
                <div className="chat-sender">{m.sender === 'customer' ? (adminSupportChat.role === 'driver' ? 'الكابتن' : 'العميل') : m.sender === 'admin' ? 'أنت' : m.sender === 'monitor' ? '👁️ المتابعة' : 'الدعم'}</div>
                <div>{cleanSupportMessageText(m.text, ticketsForThread(adminSupportChat))}</div>
                {m.createdAt && <div className="chat-time">{fmtTime(Date.parse(m.createdAt))}</div>}
              </div>
            ))}
          </div>
          <div className="row">
            <input
              placeholder="اكتب ردك هنا…"
              value={adminSupportDraft}
              onChange={(e) => setAdminSupportDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void sendAdminSupportReply() }}
              style={{ flex: 1 }}
            />
            <button className="btn amber" disabled={!adminSupportDraft.trim() || adminSupportBusy} onClick={() => void sendAdminSupportReply()}>
              {adminSupportBusy ? 'بيتبعت…' : 'ابعت الرد 📩'}
            </button>
          </div>
        </div>
      )}
      </section>
      <section className="v79-adm-more-sec">
      <h3 className="v79-adm-sec"><Car size={15} />كل الرحلات</h3>
      <input placeholder="🔍 ابحث برقم الطلب أو الكود أو الاسم أو الرقم…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {filteredRides.map((r) => (
        <div key={r.orderNo} className="ride">
          <b>{r.orderNo}</b> — {r.passengerName} ({r.passengerCode}) — <span dir="ltr">{r.passengerPhone}</span> — {r.driverCode ? <>السواق: {driverTitle({ name: r.driverName, phone: r.driverPhone })} ({r.driverCode})</> : 'السواق: لسه متسندش لكابتن'} — {money(r.fare)} — {rideStatusLabel(r.status)}
          <br />من: {r.pickup.label} → إلى: {r.destination.label}
          {/* (v26) تفاصيل عنوان الوجهة */}
          {rideDestLine(r) ? <><br />{rideDestLine(r)}</> : null}
          <br />تقييم الراكب للكابتن: {r.passengerRatingForDriver ?? '—'} — تقييم الكابتن للراكب: {r.driverRatingForPassenger ?? '—'}
        </div>
      ))}
      </section>
      {/* (v40) زرار مسح البيانات التجريبية مخفي من لوحة الاستخدام
          اليومي — بيظهر بس للمطوّر (?dev=1 أو otlobna-dev=1).
          (v42) البوابة بتتقيم مرة واحدة عند التحميل (devTools) +
          فحص تاني جوه الـ handler — الزرار مينفعش يظهر ولا يتنفذ
          من غير البوابة في أي مسار رسم. */}
      {devTools && (
      <button className="btn danger" onClick={() => void (async () => { if (!devToolsEnabled()) return; const ok = await askConfirm({ title: 'مسح البيانات التجريبية؟', message: 'متأكد؟ هيمسح كل البيانات المحلية التجريبية.', confirmLabel: 'امسحها', danger: true }); if (ok) { update(defaultState()); setCart({}); setPromoApplied(null); setPromoInput(''); setPromoMsg(''); clearAllPersistedCarts() } })()}><IconTrash /> مسح البيانات التجريبية</button>
      )}
      </>)}
      {/* (v63) تبويب الدعم للأدمن — نفس كونسول موظف الدعم كاملاً
          (التذاكر/المحادثات/الطلبات بكل إجراءاتها) جوه لوحة الإدارة:
          قبل كده الأدمن كان معزول عن الكونسول بالتصميم (isSupport
          مقموع لما isAdmin) فمكنش بيشوف التذاكر ولا يحلها ولا يحوّل
          طلب ولا يلغي مشوار. الأسعار والإحصائيات والحسابات لسه حكراً
          على الأدمن — التبويب ده بيعرض الكونسول بس، ودخول موظف الدعم
          الحالي متغيّرش. */}
      {adminTab === 'support' && supportConsoleView}
      {adminTab === 'monitor' && monitorContent}
      </div>
      {/* (v49) تذييل الإصدار — اللوحة بتغطي الشاشة كلها ومكانش فيها إصدار. */}
      <p className="v79-adm-foot">اطلبنا — الإصدار {APP_VERSION}</p>
      {/* (v87) تنقّل سفلي موحد حسب رسم جيمناي: الرئيسية/المطاعم/الكباتن/
          المستخدمين/المحفظة. الأسعار وإضافة مطعم من أزرار الرئيسية السريعة،
          والدعم والمتابعة والمزيد من صف التنبيهات في الرئيسية — مفيش
          وظيفة اتحذفت، وكل حاجة في ضغطتين بالكتير. */}
      <nav className="v87-nav" aria-label="تبويبات الإدارة">
        <button type="button" className={adminTab === 'stats' ? 'active' : ''} onClick={() => setAdminTab('stats')}><Home size={19} /><span>الرئيسية</span></button>
        <button type="button" className={adminTab === 'stores' ? 'active' : ''} onClick={() => setAdminTab('stores')}><Utensils size={19} /><span>المطاعم</span></button>
        <button type="button" className={adminTab === 'captains' ? 'active' : ''} onClick={() => setAdminTab('captains')}><Car size={19} /><span>الكباتن</span>{pendingCaptainApps > 0 && <span className="dot" aria-hidden="true" />}</button>
        <button type="button" className={adminTab === 'users' ? 'active' : ''} onClick={() => setAdminTab('users')}><Users size={19} /><span>المستخدمين</span></button>
        <button type="button" className={adminTab === 'wallet' ? 'active' : ''} onClick={() => { setAdminTab('wallet'); setAccountsRestaurantId(null) }}><Wallet size={19} /><span>المحفظة</span></button>
      </nav>
    </div>
  )

  // شاشة الدخول بالتليفون والكود — رقم التليفون أول حاجة بعد اختيار الدور
  // بوابة الدخول خطوة بخطوة، كل خطوة في صفحة لوحدها:
  // الخطوة 1: رقم التليفون — الخطوة 2: كود التحقق (للسواق والعميل)
  // شاشات الدخول (v4) — تصميم من الصفر خاص بالتطبيق ده بس:
  // شريط علوي + عنوان كبير + حقل بارز + زر مثبت تحت (مش كارت أبيض في نص الصفحة)
  const phoneAuthForm = !otpSent ? (
    <div className="auth-screen v79-auth" dir="rtl">
      <div className="v79-auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="v79-brand">اطلبنا</span>
          <button className="auth-back" onClick={() => { setAppRole(null); localStorage.removeItem('deliverykafrhakim-app-role'); setRole('passenger') }}><IconBack /> تغيير الدور</button>
        </div>
        <h2>تسجيل الدخول برقم الهاتف</h2>
        <p>أدخل رقم هاتفك ثم اكتب رمز التحقق المكوّن من 6 أرقام.</p>
      </div>
      <div className="v79-auth-card">
        <label className="v79-auth-label" htmlFor="v79-login-phone"><Phone size={15} /><span>رقم الهاتف</span></label>
        <div className="phone-field">
          <span className="phone-prefix">+20</span>
          <input id="v79-login-phone" className="v79-phone-input" placeholder="1XXXXXXXXX" inputMode="tel" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} aria-label="رقم التليفون" />
        </div>
        <div className="auth-hint">📩 الكود صالح لمرة واحدة، وبيوصلك من رقم التطبيق — من غير باسورد ومن غير ما تسجّل بحساب جوجل.</div>
        {/* reCAPTCHA مخفي — Firebase Phone Auth بيحتاجه على الويب */}
        <div id="recaptcha-container" />
        <button className="v79-auth-submit" onClick={requestOtp} disabled={otpBusy} style={{ marginTop: 16 }}>{otpBusy ? 'بيبعت الكود…' : <><span>ابعت كود التحقق</span><span className="v79-gold-dot" /></>}</button>
        {/* (v87-fix) رابط التسجيل المتبادل + فوتر الإصدار في شاشة الدخول:
            عميل جديد يلاقي «سجّل ككابتن جديد»، وكابتن جديد يلاقي
            «ابدأ كعميل جديد» — من غير ما يرجع لصفحة الدور. */}
        {appRole === 'passenger'
          ? <button type="button" className="btn small v87-auth-cross" onClick={() => chooseRole('driver')}>🛺 سجّل ككابتن جديد ←</button>
          : <button type="button" className="btn small v87-auth-cross" onClick={() => chooseRole('passenger')}>🆕 ابدأ كعميل جديد ←</button>}
        <p className="muted auth-ver">اطلبنا — الإصدار {APP_VERSION}</p>
      </div>
    </div>
  ) : (
    <div className="auth-screen v79-auth" dir="rtl">
      <div className="v79-auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="v79-brand">اطلبنا</span>
          <button className="auth-back" onClick={() => { setOtpSent(false); setOtpInput('') }}><IconBack /> تغيير الرقم</button>
        </div>
        <h2>اكتب الكود</h2>
        <p>الكود اتبعت في رسالة SMS — اكتب الـ 6 أرقام اللي وصلوك.</p>
      </div>
      <div className="v79-auth-card">
        <p className="auth-phone-line">{toE164Phone(regPhone) ?? regPhone}</p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <span className="v79-auth-label" style={{ marginBottom: 0 }}><ShieldCheck size={15} /><span>رمز التحقق</span></span>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>6 خانات</span>
        </div>
        <div className="otp-boxes v79-otp-boxes" onPaste={(e) => { e.preventDefault(); const digits = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6); if (digits) { setOtpInput(digits); otpBoxRefs.current[Math.min(digits.length, 5)]?.focus() } }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <input
              key={i}
              ref={(el) => { otpBoxRefs.current[i] = el }}
              className={otpInput[i] ? 'otp-box filled' : 'otp-box'}
              inputMode="numeric"
              value={otpInput[i] ?? ''}
              aria-label={`الرقم ${i + 1} من الكود`}
              onChange={(e) => setOtpDigit(i, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Backspace' && !e.currentTarget.value && i > 0) { e.preventDefault(); setOtpInput(otpInput.slice(0, i - 1) + otpInput.slice(i)); otpBoxRefs.current[i - 1]?.focus() } }}
            />
          ))}
        </div>
        <p className="muted auth-resend">حد إرسال الكود: {OTP_MAX_PER_HOUR} أكواد في الساعة لكل رقم.</p>
        <button className="v79-auth-submit" onClick={verifyOtp} disabled={otpBusy || otpInput.length < 6}>{otpBusy ? 'بيتأكد…' : <><span>تأكيد الكود</span><span className="v79-gold-dot" /></>}</button>
        {/* (v87-fix) نفس الرابط المتبادل + الفوتر في خطوة الكود — تبديل
            الدور هنا بيرجّع خطوة الرقم الأول. */}
        {appRole === 'passenger'
          ? <button type="button" className="btn small v87-auth-cross" onClick={() => { setOtpSent(false); setOtpInput(''); chooseRole('driver') }}>🛺 سجّل ككابتن جديد ←</button>
          : <button type="button" className="btn small v87-auth-cross" onClick={() => { setOtpSent(false); setOtpInput(''); chooseRole('passenger') }}>🆕 ابدأ كعميل جديد ←</button>}
        <p className="muted auth-ver">اطلبنا — الإصدار {APP_VERSION}</p>
      </div>
    </div>
  )

  // بوابة الدخول: اختيار الدور ← رقم التليفون ← كود التحقق (للسواق والعميل)
  const isVerified = appRole !== null && !!verifiedPhones[appRole]
  // الإشعارات (أخطاء ورسايل) بتظهر مودال في نص الشاشة — مش شريط فوق
  const noticeModal = notice ? (
    <div className="notice-overlay" onClick={() => setNotice('')}>
      <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="notice-icon">!</div>
        <p>{notice}</p>
        <button className="btn" onClick={() => setNotice('')}>تمام</button>
      </div>
    </div>
  ) : null
  /** مكالمة واردة (v52) — مودال في نص الشاشة بقبول/رفض، من غير رقم تليفون */
  const incomingCallModal = incomingCall ? (
    <div className="notice-overlay">
      <div className="notice-modal">
        <div className="call-avatar"><IconPhone /></div>
        <p>مكالمة واردة من {incomingCall.callerRole === 'driver' ? 'الكابتن' : 'العميل'} {incomingCall.callerName}</p>
        <p className="muted">مكالمة صوتية من جوّه التطبيق — رقمك مش هيظهر</p>
        <div className="call-actions">
          <button className="btn" onClick={acceptIncomingCall}><IconPhone /> رد</button>
          <button className="btn danger" onClick={declineIncomingCall}><IconPhoneOff /> رفض</button>
        </div>
      </div>
    </div>
  ) : null
  /** شاشة المكالمة الشغالة (v52) — المؤقت + كتم + سماعة + إنهاء */
  const inCallModal = callUi ? (
    <div className="notice-overlay">
      <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="call-avatar"><IconPhone /></div>
        <p>{callUi.status === 'outgoing' ? `بيتصل بـ ${callUi.peerName}…` : callUi.peerName}</p>
        <p className="call-timer">{fmtCallTime(callUi.seconds)}</p>
        <p className="muted">{callUi.status === 'outgoing' ? 'مستني الطرف التاني يرد…' : 'المكالمة شغالة'}</p>
        <div className="call-actions">
          <button className={callUi.muted ? 'btn active' : 'btn soft'} onClick={toggleCallMute}>{callUi.muted ? <IconMicOff /> : <IconMic />} {callUi.muted ? 'مكتوم' : 'كتم'}</button>
          <button className={callUi.speakerOn ? 'btn active' : 'btn soft'} onClick={() => void toggleCallSpeaker()}><IconVolume /> سماعة</button>
          <button className="btn danger" onClick={() => void endVoiceCall()}><IconPhoneOff /> إنهاء</button>
        </div>
      </div>
    </div>
  ) : null
  /** تكبير أي صورة (بطاقة سواق أو سكرين شوت تحويل) بملء الشاشة (v49) —
   *  الضغط على الصورة نفسها مبيقفلهاش (عشان تكبّر وتشوف التفاصيل)،
   *  الخروج بالضغط برّه الصورة أو على زرار ✕ */
  const lightboxModal = lightbox ? (
    <div className="lightbox-overlay" onClick={() => setLightbox(null)}>
      <button className="lightbox-close" onClick={() => setLightbox(null)} aria-label="إغلاق">✕</button>
      <img src={lightbox} alt="صورة مكبّرة" className="lightbox-img" onClick={(e) => e.stopPropagation()} />
      <p className="lightbox-hint">اضغط برّه الصورة للخروج</p>
    </div>
  ) : null
  /** (v55) شيت قايمة الكابتن من زرار ☰ على الخريطة — ربط على التنقل
   *  الموجود بس (ملف/محفظة/دعم/إدارة)، مفيش شاشات جديدة.
   *  الإدارة للأدمن بس.
   *  (v69) قايمة اختيار وضع الشغل اتشالت — الدور نفسه يحدد الشغل. */
  const captainMenuModal = captainMenuOpen ? (
    <div className="kh-sheet-overlay" onClick={() => setCaptainMenuOpen(false)}>
      <div className="kh-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kh-sheet-head">
          <h3>القايمة</h3>
          <button type="button" className="kh-sheet-close" onClick={() => setCaptainMenuOpen(false)} aria-label="إغلاق">✕</button>
        </div>
        <div className="kh-sheet-body">
          <button type="button" className="kh-menu-item" style={{ width: '100%', textAlign: 'right', cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => { setCaptainMenuOpen(false); setRole('profile') }}>
            <span className="ic">👤</span>
            <span className="info"><b>الملف الشخصي</b><small>بياناتك ولوحة عملك</small></span>
          </button>
          <button type="button" className="kh-menu-item" style={{ width: '100%', textAlign: 'right', cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => { setCaptainMenuOpen(false); setRole('wallet') }}>
            <span className="ic">💰</span>
            <span className="info"><b>المحفظة</b><small>{isCourier ? 'مرتبك والمستحق عليك' : 'مكسبك وعمولاتك'}</small></span>
          </button>
          {/* (v91) تنبيهات الكابتن (شاشة 11) — شارة حمرا بعدد التنبيهات
              غير المحلولة الخاصة بيه. */}
          <button type="button" className="kh-menu-item" style={{ width: '100%', textAlign: 'right', cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => { setCaptainMenuOpen(false); setDriverAlertsOpen(true) }}>
            <span className="ic">🔔</span>
            <span className="info"><b>تنبيهات{myAlerts.length > 0 && <span className="v91-menu-badge">{myAlerts.length}</span>}</b><small>تنبيهات النظام العاجلة ليك</small></span>
          </button>
          <button type="button" className="kh-menu-item" style={{ width: '100%', textAlign: 'right', cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => { setCaptainMenuOpen(false); setRole('support') }}>
            <span className="ic">💬</span>
            <span className="info"><b>الدعم</b><small>كلم الدعم</small></span>
          </button>
          {isAdmin && (
            <button type="button" className="kh-menu-item" style={{ width: '100%', textAlign: 'right', cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => { setCaptainMenuOpen(false); setRole('admin') }}>
              <span className="ic">👑</span>
              <span className="info"><b>الإدارة</b><small>لوحة تحكم الإدارة</small></span>
            </button>
          )}
        </div>
      </div>
    </div>
  ) : null
  /** (v88) كارت بيانات المندوب — بيتفتح بالدوس على صورته في قايمة
   *  المتابعة أو تبويب المستخدمين في الأدمن، أو على علامته على
   *  خريطة المتابعة. نفس بيانات وأزرار كارت القايمة (v79-mon-card):
   *  صورة كبيرة، اسم، تليفون (اتصال)، حالة الشفت وفاضل فيه قد إيه،
   *  الأوردر/المشوار الحالي، وأزرار الشات والاتصال والتحويل وفتح/
   *  قفل الشفت. بيتقفل بزرار ✕ وبالدوس برّه. */
  const driverCardModal = (() => {
    if (!driverCardCode) return null
    const d = state.drivers.find((x) => x.code === driverCardCode) ?? null
    if (!d) return null
    const o = state.restaurantOrders.find((x) => x.driverCode === d.code && [...CLAIMABLE_RESTAURANT_STATUSES, 'picked_up'].includes(x.status)) ?? null
    const r = !o ? state.rides.find((x) => x.driverCode === d.code && ['matched', 'driver_arrived', 'on_trip'].includes(x.status)) ?? null : null
    const st: 'late' | 'busy' | 'idle' | 'offline' | 'vanished' | 'break' = (() => {
      if (o && o.late) return 'late'
      if (o || r) return 'busy'
      if (d.online && isDriverVanished(d, nowTick)) return 'vanished'
      if (d.online && isDriverOnBreak(d)) return 'break'
      if (d.online) return 'idle'
      return 'offline'
    })()
    const hours: ShiftHours = { shift1Start: state.admin.shift1Start ?? 12, shift1End: state.admin.shift1End ?? 24, shift2Start: state.admin.shift2Start ?? 15, shift2End: state.admin.shift2End ?? 3 }
    const remaining = d.shift && d.shift !== 'none' ? shiftRemainingMinutes(d.shift, hours, new Date(nowTick)) : null
    const orderStart = o ? (o.breakdown?.handedOverAt ?? o.pickedUpAt ?? o.claimedAt ?? o.createdAt) : null
    return (
      <div className="kh-sheet-overlay" onClick={() => setDriverCardCode(null)}>
        <div className="kh-sheet v88-driver-card" onClick={(e) => e.stopPropagation()}>
          <div className="kh-sheet-head">
            <h3>بيانات المندوب</h3>
            <button type="button" className="kh-sheet-close" onClick={() => setDriverCardCode(null)} aria-label="إغلاق">✕</button>
          </div>
          <div className="kh-sheet-body">
            <div className="v88-driver-card-head">
              {d.photoUrl ? (
                <img src={d.photoUrl} alt={d.name} className="v88-driver-card-photo" />
              ) : (
                <span className="v88-driver-card-photo v88-driver-card-photo-ph">{d.name.trim().charAt(0) || '👤'}</span>
              )}
              <div>
                <div className="v88-driver-card-name">{displayDriverName(d)}</div>
                <span className="v79-mon-pill"><span className="v79-mon-dot" style={{ background: MONITOR_STATUS[st].color }} />{MONITOR_STATUS[st].emoji} {MONITOR_STATUS[st].label}</span>
              </div>
            </div>
            <div className="v79-mon-line">
              <span>{driverRoleOf(d) === 'courier' ? <>الشفت: {SHIFT_LABELS[d.shift ?? 'none']}{remaining != null ? ` — فاضل فيه ${remaining} دقيقة` : ''}</> : <>الدور: {DRIVER_ROLE_LABELS.rider} — بيفتح ويقفل براحته</>} — متاح من {d.onlineSince ? fmtTime(d.onlineSince) : '—'}</span>
              <a className="phone-chip" href={`tel:${d.phone}`}><IconPhone /> {d.phone}</a>
            </div>
            <div className="v79-mon-active">
              {o ? (
                <OrderCard
                  o={o}
                  view="monitor"
                  className="kh-order-card-compact"
                  extraLine={(
                    <>
                      {o.late ? <div className="muted">⚠️ متأخر عن مهلة المرحلة</div> : null}
                      {orderStart ? <div className="muted">⏱️ فات عليه: {fmtElapsed(nowTick - orderStart)}</div> : null}
                    </>
                  )}
                />
              ) : r ? (
                <div className="v79-mon-sub">🚗 مشوار: {r.pickup.label} ← {r.destination.label} — {r.status === 'matched' ? 'اتسند' : r.status === 'driver_arrived' ? 'وصل للعميل' : 'في الطريق'}</div>
              ) : (
                <div className="v79-mon-sub">مفيش أوردر معاه دلوقتي</div>
              )}
            </div>
            <div className="v79-mon-actions">
              <button className="btn small" onClick={() => { setMonitorChatPhone(d.phone); setMonitorChatDraft(''); setAdminTab('monitor'); setDriverCardCode(null) }}>💬 كلم المندوب</button>
              <a className="btn small" href={`tel:${d.phone}`}><IconPhone /> اتصل</a>
              {o && (
                <button className="btn small" onClick={() => { setMonitorTransferOrderId(o.id); setMonitorTab('couriers'); setDriverCardCode(null) }}>🔄 حوّل الأوردر</button>
              )}
              {driverRoleOf(d) === 'courier' && !d.online && (
                <button className="btn small kh-open-shift-btn" onClick={() => void openDriverShift(d)}>▶️ افتح الشفت</button>
              )}
              {driverRoleOf(d) === 'courier' && d.online && (
                <button className="btn small" onClick={() => void requestDriverShiftClose(d)}>{d.shiftCloseRequested != null ? '⏳ قفل الشفت مطلوب — إلغاء الطلب' : '🔒 اقفل الشفت'}</button>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  })()
  /** (v73) نافذة اختيار الملاحة «اتجه للموقع» — خيارين كبار: خريطة
   *  التطبيق (ملاحة OSRM جوّه التطبيق، نفس الهدف) أو خريطة خارجية
   *  (اتجاهات جوجل في المتصفح/التطبيق). لو الهدف مفيهوش إحداثيات،
   *  الخيار الخارجي بيتقفل بملحوظة والخيار الداخلي بيشتغل زي دلوقتي.
   *  (v88) الخيار الخارجي زرار بيفتح بـ Browser.open — لينك <a>
   *  العادي مبيتفتحش في WebView الكاباسيتور على التليفون. */
  const navChooserModal = navChooser ? (() => {
    const dest = navChooser.title.includes('للعميل') ? 'للعميل'
      : navChooser.title.includes('لمكان المندوب') ? 'لمكان المندوب'
      : navChooser.title.includes('لنقطة الركوب') ? 'لنقطة الركوب'
      : navChooser.title.includes('للوجهة') ? 'للوجهة'
      : 'للمطعم'
    return (
    <div className="kh-sheet-overlay v78-nav-chooser" onClick={() => setNavChooser(null)}>
      <div className="kh-sheet v91-nav-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="v91-nav-head">
          <div>
            <div className="v91-nav-title">{navChooser.title.replace('🧭 ', '')}</div>
            {navChooser.target && <div className="v91-nav-sub">📍 {navChooser.target.label}</div>}
          </div>
          <button type="button" className="v91-nav-close" onClick={() => setNavChooser(null)} aria-label="إغلاق">إغلاق ✕</button>
        </div>
        <div className="kh-sheet-body">
          <p className="v91-nav-label">اختر طريقة الملاحة المفضلة للوصول {dest}:</p>
          <button type="button" className="v91-nav-choice gold" onClick={navChooser.onInApp}>
            <span className="ic"><MapIcon size={22} /></span>
            <span className="info"><b>خريطة التطبيق</b><small>ملاحة داخلية مدمجة دون مغادرة اطلبنا</small></span>
          </button>
          {navChooser.inAppNote && <p className="muted" style={{ marginTop: 4 }}>{navChooser.inAppNote}</p>}
          {navChooser.target ? (
            <button type="button" className="v91-nav-choice navy" onClick={() => void openExternalMaps(navChooser.target)}>
              <span className="ic"><Globe size={22} /></span>
              <span className="info"><b>خريطة خارجية</b><small>فتح المسار في خرائط جوجل Google Maps</small></span>
            </button>
          ) : (
            <div className="v91-nav-choice navy disabled" aria-disabled="true">
              <span className="ic"><Globe size={22} /></span>
              <span className="info"><b>خريطة خارجية</b><small>المكان ده مفيهوش إحداثيات على الخريطة — استخدم خريطة التطبيق</small></span>
            </div>
          )}
          <button type="button" className="v91-outline-btn" onClick={() => setNavChooser(null)}>إلغاء ✕</button>
        </div>
      </div>
    </div>
    )
  })() : null
  /** (v55) شرح المناطق الحمراء من ⓘ — سطرين بس، من غير شاشة جديدة. */
  const hotZoneInfoModal = hotZoneInfoOpen ? (
    <div className="notice-overlay" onClick={() => setHotZoneInfoOpen(false)}>
      <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="notice-icon">🔴</div>
        <p>المناطق الحمراء على الخريطة هي الأماكن اللي فيها طلبات مستنية كابتن دلوقتي — طلب مطعم جاهز ولسه متسندش لكابتن، أو مشوار مستني كابتن. أول ما الكابتن ياخد الطلب المنطقة بتخف أو تختفي. روح قريب منها عشان تاخد طلبات أسرع.</p>
        <button className="btn" onClick={() => setHotZoneInfoOpen(false)}>تمام</button>
      </div>
    </div>
  ) : null
  // (v68) تحويل الكابتن للطلب اتلغى — الكابتن مبيحوّلش طلباته بنفسه
  // خالص (لا من قايمة ⋮ ولا من قايمة الدعم ولا بأسباب تحويل)؛ التحويل
  // بقى للأدمن/الدعم/المشرف بس من الكونسول أو شاشة المتابعة
  // (transferOrderToCaptain). اللي كان هنا (transferMenuModal +
  // transferReasonModal) اتشال في v68.
  /** تحديث جوّه التطبيق من غير لينكات: يحمّل الـ APK ويفتح مثبّت أندرويد */
  async function installUpdate(apkUrl: string, expectedSha256?: string) {
    if (updateBusy) return
    setUpdateBusy(true)
    setUpdateProgress(0)
    setUpdateError('')
    try {
      // امسح أي نسخة قديمة متعلّقة قبل التحميل
      try { await Filesystem.deleteFile({ path: 'delivery-kafr-hakim-update.apk', directory: Directory.Cache }) } catch { /* مفيش ملف قديم */ }
      const listener = await Filesystem.addListener('progress', (p) => {
        if (p.contentLength > 0) setUpdateProgress(Math.round((p.bytes / p.contentLength) * 100))
      })
      try {
        const result = await Filesystem.downloadFile({
          url: apkUrl,
          path: 'delivery-kafr-hakim-update.apk',
          directory: Directory.Cache,
          progress: true,
        })
        // (v48) تحقق من سلامة الـ APK قبل التثبيت — لو الـ sha256 اللي في
        // version.json مش مطابق للملف اللي اتحمّل، مفيش تثبيت (ممكن يكون
        // ملف تالف أو متبدّل). لو version.json مفيهوش sha256، بنكمل زي قبل كده.
        if (expectedSha256) {
          const { data } = await Filesystem.readFile({ path: 'delivery-kafr-hakim-update.apk', directory: Directory.Cache })
          const actual = await sha256HexOfBase64(typeof data === 'string' ? data : '')
          if (actual && actual.toLowerCase() !== expectedSha256.toLowerCase()) {
            setUpdateError('الملف اللي اتحمّل مش سليم — جرّب «حدّث دلوقتي» تاني.')
            return
          }
        }
        let filePath = result.path ?? ''
        if (!filePath.startsWith('/')) {
          const { uri } = await Filesystem.getUri({ path: 'delivery-kafr-hakim-update.apk', directory: Directory.Cache })
          filePath = uri.replace(/^file:\/\//, '')
        }
        await FileOpener.open({ filePath, contentType: 'application/vnd.android.package-archive' })
        // مثبّت أندرويد اتفتح — التطبيق هيروح خلفية لحد ما التثبيت يخلص
        setAvailableUpdate(null)
      } finally {
        await listener.remove()
      }
    } catch {
      setUpdateError('تعذر تحميل التحديث — تأكد من النت وجرب «حدّث دلوقتي» تاني.')
    } finally {
      setUpdateBusy(false)
      setUpdateProgress(0)
    }
  }

  /** SHA-256 لملف مقروء Base64 — null لو المتصفح مش بيدعم التشفير. */
  async function sha256HexOfBase64(b64: string): Promise<string | null> {
    try {
      const subtle = (globalThis.crypto as Crypto | undefined)?.subtle
      if (!subtle) return null
      const bin = atob(b64)
      const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      const hash = await subtle.digest('SHA-256', bytes)
      return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
    } catch {
      return null
    }
  }
  // مودال التحديث — بيظهر لما يكون فيه إصدار أحدث (قابل للتجاهل، مش إجباري)
  // (v51) «بعدين» بتأجّل التنبيه 4 فتحات بس: بنخزّن عدد الفتحات الحالي مع الإصدار
  const dismissUpdate = () => {
    if (availableUpdate) {
      const launchCount = parseInt(localStorage.getItem('deliverykafrhakim-launch-count') ?? '0', 10) || 0
      localStorage.setItem('deliverykafrhakim-update-dismissed', `${availableUpdate.version}:${launchCount}`)
    }
    setAvailableUpdate(null)
  }
  const updateModal = availableUpdate ? (
    <div className="notice-overlay" onClick={dismissUpdate}>
      <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="notice-icon">⬆</div>
        <p>في إصدار جديد من اطلبنا (v{availableUpdate.version}) — حدّث التطبيق عشان تشوف آخر المميزات والتحسينات.</p>
        {updateError && <p className="muted">{updateError}</p>}
        <div className="row">
          <button className="btn" disabled={updateBusy} onClick={() => installUpdate(availableUpdate.apkUrl, availableUpdate.sha256)}>{updateBusy ? (updateProgress > 0 ? `بيحمّل التحديث… ${updateProgress}%` : 'بيحمّل التحديث…') : 'حدّث دلوقتي ⬇'}</button>
          <button className="btn small" onClick={dismissUpdate}>بعدين</button>
        </div>
      </div>
    </div>
  ) : null
  // مودال بوابة الإطلاق (v44) — الخدمة لسه ما اشتغلتش: رسالة ودودة + زر «بلّغني»
  const launchGateModal = launchGate ? (
    <div className="notice-overlay" onClick={() => setLaunchGate(false)}>
      <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="notice-icon">⏳</div>
        <p><b>لسه ما اشتغلناش ⏳</b></p>
        <p>بنجمع {launch.driversTarget} كابتن الأول وبعدها هنبدأ الشغل — سجّل رقمك وهنبعتلك أول ما نبدأ.</p>
        <div className="row">
          <button className="btn" onClick={notifyLaunch}>🔔 بلّغني لما نبدأ</button>
          <button className="btn small" onClick={() => setLaunchGate(false)}>تمام</button>
        </div>
      </div>
    </div>
  ) : null
  if (!isVerified) {
    if (appRole === null) {
      return (
        <div className="auth-screen v79-welcome" dir="rtl">
          <header style={{ position: 'relative', zIndex: 1, paddingTop: 24 }}>
            <span className="v79-badge"><Sparkles size={14} /><span>اطلبنا</span></span>
            <div className="v79-hero-title">اطلبنا</div>
            <h1 className="v79-hero-h1">توصيل ومشاوير في منطقتك بخطوات واضحة</h1>
            <p className="v79-hero-sub">اختر وضع الاستخدام للبدء فوراً على حسابك.</p>
          </header>
          <main style={{ position: 'relative', zIndex: 1, paddingBottom: 16 }}>
            <div className="v79-role-label">اختر دورك للمتابعة</div>
            <div className="v79-role-grid">
              <button type="button" className="v79-role-card" onClick={() => chooseRole('passenger')}>
                <span className="v79-role-top">
                  <span className="v79-role-ic"><User size={20} /></span>
                  <ArrowLeft size={18} className="v79-role-arrow" />
                </span>
                <span>
                  <b>أنا راكب</b>
                  <span className="v79-role-sub">طلب أكل، مشوار، أو توصيل غرض</span>
                </span>
              </button>
              <button type="button" className="v79-role-card dark" onClick={() => chooseRole('driver')}>
                <span className="v79-role-top">
                  <span className="v79-role-ic"><Bike size={20} /></span>
                  <ArrowLeft size={18} className="v79-role-arrow" />
                </span>
                <span>
                  <b>أنا سواق</b>
                  <span className="v79-role-sub">استقبال المشاوير وأوردرات التوصيل</span>
                </span>
              </button>
            </div>
            {/* (v87-fix) مداخل التسجيل الصريحة للمستخدم الجديد — قبل كده
                صفحة الدور كان فيها «أنا راكب»/«أنا سواق» بس، فمستخدم
                جديد مكانش بيلاقي مدخل «انضم ككابتن» صريح. الزرارين دول
                نفس وجهات بطاقتي الدور، بس بصيغة تسجيل واضحة. */}
            <div className="v87-reg-cta">
              <button type="button" className="btn big v87-reg-gold" onClick={() => chooseRole('driver')}>🛺 انضم ككابتن جديد</button>
              <button type="button" className="btn big soft" onClick={() => chooseRole('passenger')}>🆕 ابدأ كعميل جديد</button>
            </div>
            <div className="v87-captain-perks">
              <span>💰 دخل يومي من المشاوير والتوصيل</span>
              <span>🛺 توكتوك أو موتوسيكل</span>
              <span>📱 التسجيل في دقايق — 5 صور بس</span>
            </div>
            <p className="muted auth-ver">اطلبنا — الإصدار {APP_VERSION} — مشاوير • دليفري • مطاعم</p>
          </main>
          {noticeModal}
          {updateModal}
        </div>
      )
    }
    return (
      <>
        {noticeModal}
        {updateModal}
        {phoneAuthForm}
      </>
    )
  }

  // (v34) شيت التأكيد جوّه التطبيق — شوف askConfirm فوق.
  const confirmSheetModal = confirmSheet ? (
    <div className="kh-sheet-overlay" onClick={() => closeConfirm(false)}>
      <div className="kh-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kh-sheet-head">
          <button type="button" className="kh-sheet-close" onClick={() => closeConfirm(false)} aria-label="إغلاق">✕</button>
          <h3>{confirmSheet.title}</h3>
          <p>{confirmSheet.message}</p>
        </div>
        <div className="kh-sheet-foot">
          <button className={`btn big${confirmSheet.danger ? ' danger' : ''}`} onClick={() => closeConfirm(true)}>{confirmSheet.confirmLabel}</button>
          <button className="btn big soft" onClick={() => closeConfirm(false)}>إلغاء</button>
        </div>
      </div>
    </div>
  ) : null

  // (v60) نافذة «هل سلمت الطلب؟» — بعد 3 دقايق من الوصول التلقائي لطلب
  // مستلم ولسه ما اتسلّمش. «أه تم التسليم» هي نفسها التأكيد (من غير
  // شيت تأكيد تاني) وبتعدّي من نقطة الخنق deliverRestaurantOrder
  // (بوابة الـ 200 متر زي ما هي). «كلم الدعم» بيفتح شات الدعم الحي
  // مباشرة (نفس نمط v54 — العلامة قبل تبديل الدور عشان الإفكت
  // ميصفّرش القايمة). النافذة بتظهر مرة واحدة بس لكل طلب، وبتختفي
  // لوحدها لو الطلب اتسلّم أو اتلغى (الشرط هنا بيقرا الحالة الحية).
  const deliveredPromptOrder = deliveredPromptOrderId
    ? state.restaurantOrders.find((o) => o.id === deliveredPromptOrderId && o.status === 'picked_up' && o.driverCode === myDriverCode) ?? null
    : null
  const deliveredPromptModal = deliveredPromptOrder ? (
    <div className="kh-sheet-overlay" onClick={() => setDeliveredPromptOrderId(null)}>
      <div className="kh-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kh-sheet-head">
          <button type="button" className="kh-sheet-close" onClick={() => setDeliveredPromptOrderId(null)} aria-label="إغلاق">✕</button>
          <h3>هل سلمت الطلب؟</h3>
          <p>وصلت لعنوان العميل من 3 دقايق — سلّمت طلب #{orderDisplayNo(deliveredPromptOrder)} من {deliveredPromptOrder.restaurantName}؟</p>
        </div>
        <div className="kh-sheet-foot">
          <button className="btn big" disabled={deliveredBusyId === deliveredPromptOrder.id} onClick={() => void (async () => { const ok = await deliverRestaurantOrder(deliveredPromptOrder); if (ok) setDeliveredPromptOrderId(null) })()}>{deliveredBusyId === deliveredPromptOrder.id ? 'بيتسلّم…' : 'أه تم التسليم ✅'}</button>
          <button className="btn big soft" onClick={() => { const o = deliveredPromptOrder; setDeliveredPromptOrderId(null); if (o) setSupportChatOrder(supportOrderItemForRestaurantOrder(o)); supportMenuPresetRef.current = true; setSupportMenu({ view: 'chat' }); setRole('support') }}>كلم الدعم 🎧</button>
        </div>
      </div>
    </div>
  ) : null

  return (
    <div className="app" dir="rtl">
      {appRole === 'passenger' && role !== 'passenger' && passengerHeader}
      {noticeModal}
      {menuModal}
      {itemDetailSheet}
      {cartDrawer}
      {addressSheet}
      {homePinSheet}
      {foodAddressSheet}
      {incomingCallModal}
      {inCallModal}
      {orderChatModal}
      {lightboxModal}
      {captainMenuModal}
      {navChooserModal}
      {driverCardModal}
      {driverAlertsView}
      {hotZoneInfoModal}
      {updateModal}
      {launchGateModal}
      {confirmSheetModal}
      {deliveredPromptModal}
      {/* (v35) موظف الدعم بيتصفح كعميل — شريط الرجوع للكونسول فوق كل حاجة */}
      {/* (v38) الشريط الأصفر بيظهر بس لما الدور الحالي عميل فعلاً —
          قبل كده كان بيظهر حتى في شاشة السواق، فكان بيكذب. */}
      {isSupport && !isAdmin && supportAsCustomer && role === 'passenger' && (
        <div className="kh-support-as-customer">
          <span>👤 بتتصفح كعميل — رقمك مسجّل كموظف دعم</span>
          <button className="btn small" onClick={() => setSupportAsCustomer(false)}>🎧 ارجع للكونسول</button>
        </div>
      )}
      {supportLandingPending || monitorLandingPending ? (
        <div dir="rtl" className="v80-splash">
          <div className="v80-splash-inner">
            {/* مربع مدوّر دهبي فيه أيقونة توكتوك بيضاء */}
            <div className="v80-splash-logo">
              <CarFront size={40} strokeWidth={2.2} />
            </div>
            {/* كلمة اطلبنا بخط أبيض عريض وتحتها سطر دهبي صغير */}
            <div className="v80-splash-text">
              <div className="v80-splash-title">اطلبنا</div>
              <div className="v80-splash-sub">توصيل ومشاوير ومطاعم</div>
            </div>
            {/* 3 نقط دهبية بتنبض */}
            <div className="v80-splash-dots" aria-hidden="true">
              <span className="v80-splash-dot" />
              <span className="v80-splash-dot v80-splash-dot-2" />
              <span className="v80-splash-dot v80-splash-dot-3" />
            </div>
          </div>
        </div>
      ) : myPendingCaptainApp ? (
        captainPendingView
      ) : myRejectedCaptainApp ? (
        captainRejectedView
      ) : captainRegFormOpen ? (
        captainRegFormView
      ) : vehiclePick ? (
        vehiclePickView
      ) : (
        <>
      {role === 'passenger' && (isSupport && !isAdmin && !supportAsCustomer ? supportConsoleView : isMonitor && !monitorViewOff ? monitorView : passengerView)}
      {role === 'myRequests' && passengerTripsView}
      {role === 'restaurant' && restaurantView}
      {role === 'driver' && (isSupport && !isAdmin && !supportAsCustomer ? supportConsoleView : isMonitor && !monitorViewOff ? monitorView : driverView)}
      {role === 'trips' && driverTripsView}
      {role === 'wallet' && walletView}
      {role === 'profile' && (appRole === 'driver' ? driverProfileView : passengerProfileView)}
      {role === 'support' && supportView}
      {role === 'admin' && isAdmin && (<><button className="btn small" onClick={() => setRole('driver')}><IconBack /> رجوع للسواق</button>{adminView}</>)}
      {role === 'admin' && !isAdmin && driverView}
      {appRole === 'passenger' && role !== 'passenger' && passengerBottomNav}
      {appRole === 'driver' && role !== 'admin' && !isSupport && !(isMonitor && !monitorViewOff) && !fullMapMode && driverBottomNav}
      {/* (v68) شريط المشرف — زي شريط «بتتصفح كعميل» بتاع الدعم: بيظهر
          فوق شاشة المتابعة، وزرار «عرض عادي» بيرجّعه لشاشته العادية. */}
      {isMonitor && !monitorViewOff && (role === 'passenger' || role === 'driver') && (
        <div className="kh-support-as-customer">
          <span>👁️ شاشة المتابعة — بتابع المناديب دلوقتي</span>
          <button className="btn small" onClick={() => setMonitorViewOff(true)}>🔄 عرض عادي</button>
        </div>
      )}
      {/* (v38) الفوتر بتاع الكابتن مبيظهرش لما الكونسول مفتوح — قبل كده
          «آخر رحلة» وزرار «أنا كابتن» كانوا بيسرّبوا تحت الكونسول.
          (v41) وبرضه مبيظهرش لما لوحة الإدارة مفتوحة — سطر «آخر رحلة»
          كان بيسرّب تحت اللوحة. (v68) ولا لما شاشة المتابعة مفتوحة. */}
      {!(isSupport && !isAdmin && !supportAsCustomer && (role === 'passenger' || role === 'driver')) && !(isMonitor && !monitorViewOff && (role === 'passenger' || role === 'driver')) && role !== 'admin' && (
      <footer className="footer">
        {appRole === 'driver' && (
          <div className="footer-links">
            {isAdmin && <button className="btn small" onClick={() => setRole('admin')}><IconShield /> الإدارة{pendingAdminCount > 0 ? ` (${pendingAdminCount} 🆕)` : ''}</button>}
            {/* (v39) «تبديل» بيقلب الدور مباشرة (سواق ↔ راكب) من غير
                إعادة دخول — switchRoleDirect بينسخ توثيق الرقم للدور
                التاني قبل ما يقلب. قبل كده كان بيودّي لشاشة الدخول
                وبيطلب التليفون والكود من تاني. */}
            <button className="btn small soft" onClick={() => { if (myPhoneIsSupport) setSupportAsCustomer(true); switchRoleDirect('passenger') }}><IconSwap /> تبديل — أنا راكب</button>
          </div>
        )}
        {/* (v82) العميل يشوف رقم الإصدار بس — من غير «آخر رحلة» ولا زرار
            «أنا كابتن»؛ تغيير الدور من العميل للسواق بقى للأدمن/المتابعة بس. */}
        {appRole === 'passenger' ? (
          <p className="muted">اطلبنا — الإصدار {APP_VERSION}</p>
        ) : (
          <p className="muted">اطلبنا — com.delivery.kafrhakim — نسخة مستقلة (Capacitor + Firebase) — الإصدار {APP_VERSION}</p>
        )}
        {isMonitor && monitorViewOff && <button className="btn small" onClick={() => setMonitorViewOff(false)}>👁️ المتابعة</button>}
      </footer>
      )}
        </>
      )}
    </div>
  )
}
