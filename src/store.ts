import type {
  AdminSettings,
  CaptainApplication,
  CourierApplication,
  CourierDue,
  DriverProfile,
  LaunchWaitlistEntry,
  MenuItem,
  MonitoringAlert,
  OfflineGap,
  PassengerProfile,
  PaymentRequest,
  Restaurant,
  RestaurantOrder,
  Ride,
  SalaryPayment,
  ShiftReport,
  SupportChat,
  SupportTicket,
  WaitlistEntry,
} from './types'
import { COMMISSION_RATE, RESTAURANT_COMMISSION_RATE } from './types'

export interface AppState {
  passenger: PassengerProfile | null
  driver: DriverProfile
  rides: Ride[]
  payments: PaymentRequest[]
  /** كل السواقين المسجلين (مزامنة حية من Firestore — للإدارة فقط) */
  drivers: DriverProfile[]
  /** كل العملاء المسجلين (مزامنة حية من Firestore — للإدارة فقط) */
  passengers: PassengerProfile[]
  /** (v68) تنبيهات مراقبة المناديب — للأدمن وموظف المتابعة */
  monitoringAlerts: MonitoringAlert[]
  /** (v68) تقارير الشفتات — للأدمن وموظف المتابعة */
  shiftReports: ShiftReport[]
  /** (v68) سجلات المرتبات الشهرية — للأدمن بس */
  salaryPayments: SalaryPayment[]
  /** (v69) فترات انقطاع اتصال المناديب — للأدمن وموظف المتابعة */
  offlineGaps: OfflineGap[]
  /** (v72) طلبات الانضمام كمندوب توصيل مطاعم — للأدمن وموظف المتابعة */
  courierApplications: CourierApplication[]
  /** (v83) طلبات تسجيل الكباتن الجداد — للأدمن وموظف المتابعة */
  captainApplications: CaptainApplication[]
  /** (v73) مستحقات المناديب اليومية لصلاح (عمولة + توصيل) — للأدمن
   *  (تحصيل) وموظف المتابعة (عرض بس) */
  courierDues: CourierDue[]
  /** قايمة انتظار التوسع — عملاء من برّه النطاق سابوا أرقامهم (للإدارة فقط) */
  waitlist: WaitlistEntry[]
  /** قايمة انتظار الإطلاق (v44) — عملاء سابوا أرقامهم عشان نبلغهم لما الخدمة تشتغل (للإدارة فقط) */
  launchWaitlist: LaunchWaitlistEntry[]
  /** محادثات الدعم (v50) — للإدارة فقط: كل محادثات العملاء والسواقين */
  supportChats: SupportChat[]
  /** بلاغات الدعم المنظّمة (v25) — لموظف الدعم والإدارة: كل التذاكر */
  supportTickets: SupportTicket[]
  /** المطاعم المتعاقد معاها (مزامنة حية من Firestore) */
  restaurants: Restaurant[]
  /** أصناف المنيو لكل المطاعم (مزامنة حية من Firestore) */
  menuItems: MenuItem[]
  /** طلبات المطاعم (مزامنة حية من Firestore — الأدمن يشوف الكل) */
  restaurantOrders: RestaurantOrder[]
  admin: AdminSettings
  /** آخر رقم طلب مستخدم — حقل قديم (محلي فقط). رقم الطلب بقى من عدّاد
   *  السيرفر (nextOrderNumber في firebaseDb) من v48 — كل راكب أول رحلة
   *  ليه كانت #1001 قبل كده، فالرحلات كانت بتتصادم وتتكتب فوق بعض. */
  lastOrderNum: number
  /** آخر كود سواق مستخدم — السواق الجاي D-1002... */
  lastDriverNum: number
}

const KEY = 'deliverykafrhakim_state_v1'

function stableCode(prefix: string, phone: string): string {
  let h = 0
  for (const ch of phone) h = (h * 31 + ch.charCodeAt(0)) % 10000
  return `${prefix}-${1000 + h}`
}

/** أرقام الأدمن — الوحيدة اللي بتفتح لوحة الإدارة (صلاح).
 *  (v48: قبل كده زرار «الإدارة» كان ظاهر لأي سواق وبيفتح كل حاجة من غير أي فحص) */
export const ADMIN_PHONES = ['+201550364683', '+201515149075']

/** كود عميل ثابت لنفس رقم الموبايل */
export function clientCodeForPhone(phone: string): string {
  return stableCode('C', phone)
}

/** كود سواق من رقم الموبايل نفسه — D- + أرقام الهاتف (E.164 من غير +).
 *  (v48: الهاش القديم كان 10,000 قيمة بس — مع 100 سواق احتمال التصادم ~39%
 *  ويرجع نفس خلل D-1001 بالظبط. الكود من الرقم نفسه مستحيل يتصادم،
 *  وثابت لنفس الرقم مهما اتسجل من أي جهاز — بشرط تطبيع الرقم بـ toE164Phone
 *  قبل الاشتقاق، وده بيتعمل في finishAuth والترحيل عند الفتح) */
export function driverCodeForPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `D-${digits}`
}

export function defaultDriver(): DriverProfile {
  return {
    name: '',
    phone: '',
    code: 'D-1001',
    plate: '',
    color: '',
    model: '',
    vehicleType: 'tuk-tuk',
    workMode: 'both',
    // (v68) شفت/مرتب/تسوية — مستندات قديمة من غير الحقول بتاخد الافتراضي
    shift: 'none',
    monthlySalary: 8000,
    owedToAdmin: 0,
    // (v73) البريك — مش في بريك، ومستخدمش حاجة من ساعة الشفت دي
    breakStartedAt: null,
    breakUsedMinutes: 0,
    breakShiftKey: null,
    online: false,
    sharingLocation: true,
    ratingAvg: 0,
    ratingCount: 0,
    debt: 0,
    totalPaid: 0,
    balance: 0,
    idCardUrl: null,
    idCardStatus: 'none',
    photoUrl: null,
    currentLat: null,
    currentLng: null,
    homeBase: null,
    shiftForceOpenAt: null,
    createdAt: 0,
  }
}

export function defaultState(): AppState {
  return {
    passenger: null,
    driver: defaultDriver(),
    rides: [],
    payments: [],
    drivers: [],
    passengers: [],
    monitoringAlerts: [],
    shiftReports: [],
    salaryPayments: [],
    offlineGaps: [],
    courierApplications: [],
    captainApplications: [],
    courierDues: [],
    waitlist: [],
    launchWaitlist: [],
    supportChats: [],
    supportTickets: [],
    restaurants: [],
    menuItems: [],
    restaurantOrders: [],
    admin: { walletNumber: '', walletName: '', tuktukBaseFare: 15, motorcycleBaseFare: 20, rideCommissionRate: 0.05, restaurantCommissionRate: 0.1, deliveryFee: 8, deliveryBaseFee: 15, deliveryPerKm: 5, restaurantRadiusKm: 15, suggestedBaseFare: 10, suggestedPerKm: 5, restaurantTier1Km: 5, restaurantTier1Fee: 20, restaurantTier2Km: 7, restaurantTier2Fee: 25, restaurantTierMaxKm: 10, restaurantTier3Fee: 30, restaurantExtraPerKm: 3, restaurantHardMaxKm: 15, shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3, defaultMonthlySalary: 8000 },
    lastOrderNum: 1000,
    lastDriverNum: 1001,
  }
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw) as AppState
    // دمج عميق لملف السواق: نسخ قديمة محفوظة قبل إضافة debt/totalPaid
    // كانت هتخليهم undefined — القيم الافتراضية بتملا الناقص
    return {
      ...defaultState(),
      ...parsed,
      driver: { ...defaultState().driver, ...(parsed.driver ?? {}) },
      admin: { ...defaultState().admin, ...(parsed.admin ?? {}) },
      // (v36) القوائم المتزامنة من السيرفر متترجعش من التخزين المحلي:
      // نسخة قديمة محفوظة (طلب بأجرة 55) كانت بتظهر لحظة وبعدين تتبدل
      // بالنسخة الحية (60) — والكارت بيعرض الرقم المخزن بس، فالمصدر
      // نفسه لازم يكون حي. الملفات (راكب/سواق) والإعدادات بس اللي
      // بتترجع من الجهاز؛ القوائم بتيجي من الاشتراكات الحية.
      rides: [],
      payments: [],
      drivers: [],
      passengers: [],
      monitoringAlerts: [],
      shiftReports: [],
      salaryPayments: [],
      offlineGaps: [],
      courierApplications: [],
      captainApplications: [],
      courierDues: [],
      waitlist: [],
      launchWaitlist: [],
      supportChats: [],
      supportTickets: [],
      restaurants: [],
      menuItems: [],
      restaurantOrders: [],
    }
  } catch {
    return defaultState()
  }
}

export function saveState(state: AppState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // بعض المتصفحات الداخلية تحظر التخزين — نكمل بدون حفظ
  }
}

/** عمولة التطبيق من سعر الرحلة المكتملة — النسبة من إعدادات الأدمن (10% افتراضياً) */
export function commissionFor(fare: number, rate: number = COMMISSION_RATE): number {
  return Math.round(fare * rate * 100) / 100
}

/** عمولة المطاعم (10% افتراضي — من سعر الأكل، من المطعم مش من العميل) */
export function restaurantCommissionFor(foodTotal: number, rate: number = RESTAURANT_COMMISSION_RATE): number {
  return Math.round(foodTotal * rate * 100) / 100
}

/** هل السواق محظور من استقبال رحلات جديدة؟ (وصل لحد المديونية 100 جنيه) */
export function isDebtBlocked(debt: number): boolean {
  return debt >= 100
}

/** سواقون تجريبيون للوضع المحلي فقط — في Firebase الحقيقي، العروض
 *  تأتي من السواقين المسجلين فعلاً (مجموعة drivers في Firestore). */
export const DEMO_DRIVERS = [
  { name: 'أحمد الكابتن', code: 'D-2001', rating: 4.8, plate: 'أ ب ج 1234', color: 'أصفر', model: 'توكتوك 2023', vehicleType: 'tuk-tuk' as const },
  { name: 'محمود السواق', code: 'D-2002', rating: 4.5, plate: 'س ع ص 5678', color: 'أخضر', model: 'توكتوك 2022', vehicleType: 'tuk-tuk' as const },
  { name: 'حسن توكتوك', code: 'D-2003', rating: 4.9, plate: 'ط ظ ع 9012', color: 'أحمر', model: 'توكتوك 2024', vehicleType: 'tuk-tuk' as const },
  { name: 'سيد الموتوسيكل', code: 'D-2004', rating: 4.7, plate: 'م ن و 3456', color: 'أسود', model: 'موتوسيكل 2023', vehicleType: 'motorcycle' as const },
]
