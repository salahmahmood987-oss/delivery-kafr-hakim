export interface LatLng {
  lat: number
  lng: number
  label: string
}

export type Role = 'passenger' | 'driver' | 'wallet' | 'admin' | 'trips' | 'profile' | 'myRequests' | 'support' | 'restaurant'

/** (v68) شفت الكابتن — شفتين 12 ساعة، أو من غير شفت (الأدمن لسه محددلوش) */
export type ShiftId = 'shift1' | 'shift2' | 'none'

export const SHIFT_LABELS: Record<ShiftId, string> = {
  shift1: 'الشفت الأول (12 ظهراً – 12 بالليل)',
  shift2: 'الشفت التاني (3 عصراً – 3 فجراً)',
  none: 'من غير شفت',
}

/** (v69) دور الكابتن عند التسجيل — مساران منفصلان: مندوب توصيل
 *  (موتوسيكل بس: مطاعم + طلب خاص، عليه المرتب والشفتات والمتابعة)
 *  أو كابتن مشاوير (توكتوك أو موتوسيكل: نقل أفراد بس). */
export type DriverRole = 'courier' | 'rider'

export const DRIVER_ROLE_LABELS: Record<DriverRole, string> = {
  courier: 'مندوب توصيل 📦',
  rider: 'كابتن مشاوير 🛺',
}

/** نوع مركبة الكابتن — توكتوك أو موتوسيكل */
export type VehicleType = 'tuk-tuk' | 'motorcycle'

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  'tuk-tuk': 'توكتوك 🛺',
  motorcycle: 'موتوسيكل 🏍️',
}

/** نوع الخدمة — الأربع خدمات في اطلبنا */
export type ServiceKind = 'ride_tuktuk' | 'ride_motorcycle' | 'delivery' | 'restaurant'

export const SERVICE_LABELS: Record<ServiceKind, string> = {
  ride_tuktuk: 'مشوار توكتوك 🛺',
  ride_motorcycle: 'مشوار موتوسيكل 🏍️',
  delivery: 'دليفري 📦',
  restaurant: 'طلب مطعم 🍽️',
}

/** أنهو خدمات تقدر كل مركبة تقبلها؟ (v69) التوكتوك: مشاوير ركاب +
 *  طلب خاص (دليفري) — بس مستبعد من توصيل طلبات المطاعم تماماً.
 *  الموتوسيكل: كل الخدمات. */
export function vehicleCanServe(vehicle: VehicleType, service: ServiceKind): boolean {
  if (vehicle === 'tuk-tuk') return service === 'ride_tuktuk' || service === 'delivery'
  // الموتوسيكل: مشاوير ركاب + دليفري + توصيل طلبات مطاعم
  return service === 'ride_motorcycle' || service === 'delivery' || service === 'restaurant'
}

/** وضع شغل الكابتن وهو متاح (v19) — بيختاره من قايمة أول ما يبقى متاح:
 *  مشاوير ركاب بس، أو أوردرات بس (دليفري + مطاعم)، أو الاتنين مع بعض. */
export type WorkMode = 'rides' | 'orders' | 'both'

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  rides: 'مشاوير ركاب بس',
  orders: 'أوردرات بس (دليفري + مطاعم)',
  both: 'الاتنين مع بعض',
}

/** هل وضع الشغل ده يسمح بالخدمة دي؟ (v19) — بيتجمع مع vehicleCanServe:
 *  الوضع بيصفّي نوع الشغل، والمركبة بتصفّي نوع المشوار. */
export function workModeAllows(mode: WorkMode, service: ServiceKind): boolean {
  if (mode === 'rides') return service === 'ride_tuktuk' || service === 'ride_motorcycle'
  if (mode === 'orders') return service === 'delivery' || service === 'restaurant'
  return true
}

export interface PassengerProfile {
  name: string
  phone: string
  /** كود عميل ثابت لنفس رقم الموبايل، مثل C-1002 */
  code: string
  phoneVerified: boolean
  /** صورة شخصية (Data URL مضغوطة) تظهر للكابتن */
  photoUrl: string | null
  ratingAvg: number
  ratingCount: number
  /** تاريخ التسجيل (أول دخول موثق) — 0 لو مش معروف (مسجل قبل v30) */
  createdAt: number
  /** (v39) معرّفات الأجهزة اللي سجّل منها الحساب ده — قفل منع تكرار
   *  عروض أول طلب: نفس الجهاز مينفعش ياخد نفس الكود مرتين حتى لو
   *  برقم تليفون مختلف. بتتسجل بـ arrayUnion وقت الدخول. */
  deviceIds?: string[]
  /** (v39) آخر IP اتسجّل منه الحساب — إشارة مساعدة بس للأدمن (مش قفل):
   *  كروت العملاء/السواقين بتعرض كام حساب شير نفس الـ IP. */
  lastRegisterIp?: string | null
  /** آخر عنوان توصيل محفوظ (v26) — بيتعرض تلقائياً في الطلب الجاي،
   *  وبيتحفظ في مستند العميل passengers/{phone}. null لو لسه محفظش عنوان. */
  savedAddress: SavedAddress | null
}

/** عنوان توصيل محفوظ (v26) — الشارع + العمارة + الشقة + الدور +
 *  علامة مميزة، مع الإحداثيات والعنوان المكوَّن للعرض. */
export interface SavedAddress {
  /** العنوان المكوَّن للعرض: «شارع …، عمارة 12، شقة 101، الدور الأرضي — جنب مزار مول» */
  label: string
  /** اسم الشارع / المنطقة */
  street: string
  building: string | null
  apartment: string | null
  floor: string | null
  /** علامة مميزة — «جنب إيه؟» */
  landmark: string | null
  lat: number | null
  lng: number | null
}

export interface DriverProfile {
  name: string
  phone: string
  /** كود سواق مثل D-1001 */
  code: string
  plate: string
  color: string
  model: string
  /** نوع المركبة: توكتوك أو موتوسيكل — الكابتن بيظهر بس لطلبات نوعه */
  vehicleType: VehicleType
  /** وضع الشغل وهو متاح (v19): مشاوير ركاب بس / أوردرات بس / الاتنين —
   *  بيختاره الكابتن من قايمة أول ما يبقى متاح، وبيتحفظ على السيرفر. */
  workMode: WorkMode
  /** (v68) شفت الكابتن — الأدمن بيحدده من لوحة الإدارة؛ من غير شفت مبيقدرش يبقى متاح */
  shift: ShiftId
  /** (v68) المرتب الشهري الثابت (8000 افتراضياً) — الأدمن بيغيّره لكل كابتن */
  monthlySalary: number
  /** (v68) اللي على الكابتن للإدارة من فلوس حصّلها (رسوم توصيل + أجرة مشاوير + دليفري) — بتزيد مع كل تسليم، وبتصفّر بالتسوية */
  owedToAdmin: number
  /** (v69) دور الكابتن — 'courier' مندوب توصيل، 'rider' كابتن مشاوير.
   *  مستندات قديمة من غير الحقل: التوكتوك كابتن مشاوير، والموتوسيكل
   *  مندوب توصيل (اشتقاق في normalizeDriver). */
  role?: DriverRole | null
  /** (v69) آخر نبضة اتصال من جهاز الكابتن (ms) — وهو أونلاين في شفته.
   *  لو وقفت 10 دقايق يبقى مختفي (نت مقفول أو التطبيق مقفول). */
  lastHeartbeat?: number | null
  /** (v69) طلب قفل الشفت من الأدمن/المشرف (ms) — بيتقفل لوحده أول ما
   *  يسلّم الأوردر اللي معاه (أو يتحوّل الأول). */
  shiftCloseRequested?: number | null
  /** (v87) لحظة فتح الشفت القسري من الأدمن/المتابعة (ms) — null لو
   *  مفيش فتح قسري. الفتح بيغطي نسخة الشفت اللي بتبدأ بعد اللحظة
   *  دي لحد نهايتها (forceOpenStillValid)، فالتاريخ ضروري: بعد نهاية
   *  شفت 2 (03:00) «قبل بداية شفت النهاردة» بتبقى صح تاني فوراً
   *  وboolean لوحده ماكانش هيتمسح أبداً. */
  shiftForceOpenAt?: number | null
  /** (v73) البريك — بداية قطعة البريك الحالية (ms)، null لو مش في
   *  بريك. ساعة واحدة في الشفت (مرة أو متقطعة)، بتبدأ بس من غير
   *  أوردر نشط. */
  breakStartedAt?: number | null
  /** (v73) دقايق البريك المستخدمة في نسخة الشفت الحالية (متجمعة عبر
   *  القطع) — بتتصفّر مع نسخة شفت جديدة (حسب breakShiftKey). */
  breakUsedMinutes?: number
  /** (v73) مفتاح نسخة الشفت اللي دقايق البريك دي بتاعتها
   *  «كود-تاريخ-شفت» — نفس صيغة مفتاح تقرير الشفت. */
  breakShiftKey?: string | null
  online: boolean
  /** (v68) من إمتى وهو متاح (ms) — لشاشة المتابعة «فاتح من إمتى»؛ null وهو أوفلاين */
  onlineSince?: number | null
  sharingLocation: boolean
  ratingAvg: number
  ratingCount: number
  /** تاريخ التسجيل (أول دخول موثق) — 0 لو مش معروف (مسجل قبل v30) */
  createdAt: number
  /** (v39) معرّفات الأجهزة اللي سجّل منها الحساب ده — زي العميل
   *  بالظبط (قفل منع تكرار عروض أول طلب على نفس الجهاز). */
  deviceIds?: string[]
  /** (v39) آخر IP اتسجّل منه الحساب — إشارة مساعدة بس للأدمن. */
  lastRegisterIp?: string | null
  /** مديونية السواق الحالية (عمولات 5% غير مسددة) — متزامنة عبر مستند السواق في Firestore */
  debt: number
  /** إجمالي ما سدده السواق — متزامن عبر مستند السواق في Firestore */
  totalPaid: number
  /** رصيد السواق في المحفظة — لو سدّد أكتر من مديونيته الزيادة بتتحفظ هنا، وعمولات الرحلات الجاية بتتخصم منها الأول قبل ما تتسجل مديونية */
  balance: number
  /** صورة البطاقة: Data URL مضغوطة (JPEG) مخزنة داخل مستند Firestore — بدون Storage */
  idCardUrl: string | null
  /** صورة شخصية (Data URL مضغوطة) تظهر للعميل — غير صورة البطاقة */
  photoUrl: string | null
  idCardStatus: 'none' | 'pending' | 'approved' | 'rejected'
  currentLat: number | null
  currentLng: number | null
  /** (v86) قاعدة اليوم — موقع فتح الشفت أول مرة في اليوم (بتوقيت
   *  القاهرة)، بتتسجل أوتوماتيك لما المندوب يبقى متاح بنفسه، ومبتتغيرش
   *  بفتحات نفس اليوم. null لو لسه متسجلتش النهاردة. */
  homeBase?: { lat: number; lng: number; date: string } | null
}

/** (v72) طلب انضمام كمندوب توصيل مطاعم — كابتن المشاوير بيبعته من
 *  ملفه الشخصي، والأدمن أو مسؤول المتابعة يوافق أو يرفض من لوحة
 *  الإدارة أو شاشة المتابعة. الموافقة بتقلب دور السواق لمندوب توصيل
 *  (ومركبته موتوسيكل)؛ الرفض بيعلّم الطلب مرفوض بس. مفيش طريق ذاتي
 *  يبقى بيه الواحد مندوب مطاعم — التعيين من فوق بس. */
export interface CourierApplication {
  id: string
  driverCode: string
  driverName: string
  phone: string
  vehicle: VehicleType
  status: 'pending' | 'approved' | 'rejected'
  createdAt: number
  decidedAt?: number | null
  decidedBy?: string | null
}

// ---------------------------------------------------------------------------
//  تسجيل كابتن جديد بموافقة الأدمن (v83) — كابتن لسه مسجلش بيبعت
//  بياناته و5 صور (سيلفي + بطاقة وش وظهر + صورة مع البطاقة + صورة
//  المركبة)، والأدمن يوافق أو يرفض من لوحة الإدارة أو شاشة المتابعة.
//  الموافقة بتنشئ ملف السواق ككابتن مشاوير بالمركبة المختارة؛ الرفض
//  بيحفظ السبب والكابتن يقدر يعيد التقديم. التخطي بيرجّع الطلب لآخر
//  الطابور (skippedAt) من غير ما ياخد قرار.
// ---------------------------------------------------------------------------

/** مفتاح صورة من صور طلب التسجيل الخمس — الصور نفسها مستندات منفصلة
 *  في المجموعة الفرعية captainApplications/{phone}/photos/{key}
 *  (Data URL مضغوطة) — 5 صور في مستند واحد كانت هتعدي حد الـ 1MB
 *  بتاع Firestore. */
export type CaptainApplicationPhotoKey = 'selfie' | 'idFront' | 'idBack' | 'idWithSelfie' | 'vehicle'

export const CAPTAIN_PHOTO_KEYS: CaptainApplicationPhotoKey[] = ['selfie', 'idFront', 'idBack', 'idWithSelfie', 'vehicle']

export const CAPTAIN_PHOTO_LABELS: Record<CaptainApplicationPhotoKey, string> = {
  selfie: 'صورة شخصية / سيلفي',
  idFront: 'البطاقة وش',
  idBack: 'البطاقة ظهر',
  idWithSelfie: 'صورة مع البطاقة',
  vehicle: 'صورة المركبة',
}

/** طلب تسجيل كابتن جديد — مستند captainApplications/{phone}
 *  (المعرّف هو رقم التليفون E.164: طلب واحد لكل رقم، وإعادة التقديم
 *  بعد الرفض بتكتب فوق نفس المستند). */
export interface CaptainApplication {
  /** معرّف المستند — رقم التليفون E.164 */
  id: string
  phone: string
  name: string
  vehicle: VehicleType
  /** رقم الطلب المتسلسل للعرض (101، 102…) — من عدّاد السيرفر */
  appNo: number
  status: 'pending' | 'approved' | 'rejected'
  createdAt: number
  decidedAt: number | null
  decidedBy: string | null
  /** سبب الرفض (لما status = 'rejected') */
  rejectReason: string | null
  /** آخر مرة اتخطى فيها الطلب (ms) — null لو متخطاش أبداً. التخطي
   *  بيرجّع الطلب لآخر الطابور (الترتيب: الأقدم أولاً، والمتخطي
   *  بيتأخر حسب وقت التخطي). */
  skippedAt: number | null
}

export type RideStatus =
  | 'searching'
  | 'matched'
  | 'driver_arrived'
  | 'on_trip'
  | 'completed'
  | 'cancelled'

export interface Offer {
  id: string
  rideId: string
  driverCode: string
  driverName: string
  driverPhone: string
  driverRating: number
  driverPhotoUrl: string | null
  /** موقع الكابتن لحظة إرسال العرض — عشان العميل يشوف المسافة ويرتب بالأقرب */
  driverLat: number | null
  driverLng: number | null
  price: number
  etaMinutes: number
  plate: string
  color: string
  model: string
  /** نوع مركبة الكابتن اللي بعت العرض */
  vehicleType: VehicleType
}

export interface Ride {
  /** رقم الطلب مثل #1001 */
  orderNo: string
  passengerCode: string
  passengerName: string
  passengerPhone: string
  passengerRating: number
  pickup: LatLng
  destination: LatLng
  /** تفاصيل عنوان الوجهة (v26) — من شيت العنوان: رقم العمارة والشقة
   *  والدور وعلامة مميزة. null لو العميل مكتبهمش (طلبات قديمة أو وجهة
   *  من غير عنوان مفصّل). */
  destBuilding: string | null
  destApartment: string | null
  destFloor: string | null
  destLandmark: string | null
  fare: number
  /** نوع الخدمة: مشوار توكتوك / مشوار موتوسيكل / دليفري / مطعم */
  serviceKind: ServiceKind
  /** نوع المركبة المطلوبة للطلب ده */
  vehicleType: VehicleType
  /** وصف الطلب في الدليفري — "هاتلي إيه" (من أي محل/صيدلية/شخص) */
  deliveryNote: string | null
  /** اسم المطعم + معرّفه في طلبات المطاعم (null في غيرها) */
  restaurantId: string | null
  restaurantName: string | null
  status: RideStatus
  driverCode: string | null
  driverName: string | null
  /** رقم تليفون الكابتن — يظهر للعميل بعد قبول العرض */
  driverPhone: string | null
  driverLat: number | null
  driverLng: number | null
  driverLocAt: number | null
  offers: Offer[]
  createdAt: number
  /** وقت قبول الطلب (وقت ما الراكب اختار عرض الكابتن) */
  acceptedAt: number | null
  /** وقت وصول الكابتن للعميل */
  arrivedAt: number | null
  /** وقت نهاية الرحلة */
  completedAt: number | null
  /** وقت الإلغاء (v49 — عشان الملغاة تتحسب في فترة الإلغاء مش فترة الطلب) */
  cancelledAt: number | null
  /** سبب الإلغاء (لو اتلغت) */
  cancelReason: string | null
  /** مين اللي لغى: السواق أو العميل */
  cancelledBy: 'driver' | 'passenger' | null
  /** صورة العميل — تظهر للكابتن */
  passengerPhotoUrl: string | null
  /** صورة الكابتن — تظهر للعميل */
  driverPhotoUrl: string | null
  /** تقييم الراكب للكابتن بعد الرحلة */
  passengerRatingForDriver: number | null
  /** تقييم الكابتن للراكب بعد الرحلة */
  driverRatingForPassenger: number | null
}

/** تصنيف المطعم — للفلترة عند العميل (v2) */
export type RestaurantCategory = 'ful' | 'grill' | 'pizza' | 'pharmacy' | 'other'

export const RESTAURANT_CATEGORY_LABELS: Record<RestaurantCategory, string> = {
  ful: 'فول وطعمية 🧆',
  grill: 'مشويات وكبدة 🥩',
  pizza: 'بيتزا وفطائر 🍕',
  pharmacy: 'صيدلية وماركت 💊',
  other: 'أخرى',
}

/** مطعم متعاقد معاه — المنيو أصنافه، والتوصيل بكباتن موتوسيكل أو توكتوك
 *  (v14 — التوكتوك بقى يوصّل طلبات زي الموتوسيكل).
 *  الدفع كاش عند الاستلام في v1 — مفيش دفع أونلاين. */
export interface Restaurant {
  id: string
  name: string
  /** تصنيف المطعم — للفلترة عند العميل */
  category: RestaurantCategory
  /** رقم تليفون صاحب المطعم — هو اللي بيدير المنيو والطلبات */
  ownerPhone: string
  /** وصف مختصر + العنوان */
  description: string
  address: string
  /** صورة المطعم (Data URL مضغوطة) — اختياري */
  photoUrl: string | null
  /** موقع المطعم على الخريطة (v12) — صاحبه بيحدده من «مطعمي» (GPS أو
   *  ضغطة على الخريطة)، والكابتن بيشوفه في طلبات التوصيل مع زرار اتجاهات.
   *  null = لسه متحددش. */
  lat: number | null
  lng: number | null
  /** الأدمن لازم يوافق على المطعم قبل ما يظهر للعملاء */
  approved: boolean
  /** (v34) المطعم مفتوح لاستقبال الطلبات ولا مقفول مؤقتاً — صاحب
   *  المطعم بيغيّرها من «مطعمي». undefined = مفتوح (fail-open). */
  acceptingOrders?: boolean
  /** نسبة التطبيق من كل طلب — افتراضي 10%، الأدمن يقدر يغيّرها لكل مطعم */
  commissionRate: number
  createdAt: number
}

/** صنف واحد في منيو مطعم */
export interface MenuItem {
  id: string
  restaurantId: string
  name: string
  price: number
  description: string
  /** صورة الصنف (Data URL مضغوطة) — اختياري */
  photoUrl: string | null
  available: boolean
  /** (v75) تبويب الصنف في القايمة — اختياري؛ من غيره بيظهر في
   *  «الأكثر مبيعاً» بس. مفيش محرر ليها في v75 — بتتكتب في البيانات. */
  category?: string
  /** (v75) أحجام اختيارية (وسط/كبير/عائلي…) — لو موجودة بتظهر
   *  اختيار الحجم في تفاصيل الصنف، وسعرها بيضاف على السعر الأساسي.
   *  مفيش محرر ليها في v75 — بتتكتب في البيانات. */
  sizes?: { id: string; name: string; priceAdd: number }[]
  /** (v75) إضافات اختيارية (بصل زيادة، موتزاريلا…) — لو موجودة
   *  بتظهر في تفاصيل الصنف، وسعر كل إضافة بيضاف على السعر. */
  addons?: { id: string; name: string; price: number }[]
}

/** حالة طلب المطعم (v19): الطلب بيتجهز من أول ثانية — مفيش خطوة تأكيد
 *  (المطعم بيشتغل على أي طلب يوصله فوراً). الدورة: بيتجهز → جاهز للتوصيل →
 *  الكابتن استلمه → اتوصل → ملغى. 'new' و'confirmed' حالات قديمة من قبل
 *  إلغاء خطوة التأكيد — بتتعامل زي 'preparing' بالظبط في كل حتة. */
export type RestaurantOrderStatus =
  | 'new'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'

export const RESTAURANT_ORDER_LABELS: Record<RestaurantOrderStatus, string> = {
  // (v49) كل حالة ليها تسمية مميزة — قبل كده new وconfirmed وpreparing
  // التلاتة كانوا «بيتجهز 👨‍🍳»، فشارة الأدمن كانت بتقول «بيتجهز» لطلب
  // لسه new، وزرار «التالي» كان بيقول «بيتجهز» برضه، وتنبيه التقديم
  // كان بيطلع نفس النص مرتين رغم إن الحالة اتقدمت فعلاً.
  new: 'جديد 🆕',
  confirmed: 'تم التأكيد ✅',
  preparing: 'بيتجهز 👨‍🍳',
  ready: 'جاهز للتوصيل',
  picked_up: 'الكابتن استلمه 📦',
  delivered: 'اتوصل ✅',
  cancelled: 'ملغى',
}

/** طلب أكل من مطعم — بيتوصل بكابتن موتوسيكل أو توكتوك (v14)، والدفع كاش عند الاستلام */
export interface RestaurantOrder {
  id: string
  /** رقم الطلب المتسلسل (v22) — «1022» مثلاً؛ عدّاد مستقل عن عدّاد
   *  المشاوير. كود الشباك = آخر رقمين منه. '' لو طلب قديم (قبل v22). */
  orderNo: string
  restaurantId: string
  restaurantName: string
  customerName: string
  customerPhone: string
  /** (v95) معرّف جهاز العميل وقت إنشاء الطلب — أساس قفل «أول طلب بس»
   *  على مستوى الجهاز: رقم جديد على نفس التليفون مينفعش ياخد خصم
   *  أول طلب لو التليفون ده طلب قبل كده. null للطلبات القديمة. */
  deviceId?: string | null
  /** الأصناف: اسم + سعر الوحدة + كمية */
  items: { menuItemId: string; name: string; price: number; qty: number }[]
  /** إجمالي سعر الأكل (من غير التوصيل) */
  foodTotal: number
  /** أجرة التوصيل (v13) — ثابتة بالمسافة: 15 + 5 لكل كم من موقع المطعم
   *  لعنوان العميل (الكيلومتر الجزئي يتحسب كيلو كامل)؛ الافتراضية بس لو
   *  المطعم لسه محددش موقعه على الخريطة. */
  deliveryFee: number
  /** عمولة التطبيق من سعر الأكل (10% افتراضي — من المطعم مش من العميل).
   *  (v73) طلبات النموذج الجديد بتتخزن بصفر — العمولة بتتخصم كاش عند
   *  الاستلام (commissionModel 'courier-deduct')، فالحسابات مبتجمعش
   *  عليها عمولة تاني. */
  commission: number
  /** (v73) نموذج العمولة: 'legacy' (عمولة على المطعم — طلبات قبل v73)
   *  أو 'courier-deduct' (المندوب بيخصمها كاش عند الاستلام). طلبات
   *  قديمة من غير الحقل = legacy. */
  commissionModel?: 'legacy' | 'courier-deduct'
  /** (v73) نسبة عمولة الطلب ده وقت إنشائه (من نسبة المطعم) — بتتثبت
   *  عشان لو الأدمن غيّر النسبة بعدين، الطلب يفضل على نسبته. */
  commissionRate?: number
  /** (v73) اللي المندوب دفعه فعلاً للمطعم كاش عند الاستلام (90% من
   *  تمن الأكل) — بيتختم في confirmPickupOrder (أو عند تأكيد
   *  الاستلام من المندوب العطلان في تحويل العطل). أساس مبلغ الإرجاع. */
  paidToRestaurant?: number | null
  /** عنوان التوصيل */
  address: string
  addressLat: number | null
  addressLng: number | null
  /** رقم الشقة (اختياري — v24) — بيكتبه العميل عند الطلب، وبيظهر
   *  للكابتن والمطعم عشان يوصلوا للباب الصح. */
  apartment: string | null
  /** الدور/الطابق (اختياري — v24) */
  floor: string | null
  /** رقم العمارة (اختياري — v26) — من شيت العنوان */
  building: string | null
  /** علامة مميزة (اختياري — v26) — «جنب إيه؟» */
  landmark: string | null
  /** ملاحظات العميل للمطعم */
  note: string | null
  status: RestaurantOrderStatus
  /** الكابتن (موتوسيكل أو توكتوك — v14) اللي هيوصل الطلب */
  driverCode: string | null
  driverName: string | null
  driverPhone: string | null
  /** (v19) سجل تحويل الطلب لكابتن تاني — null/0 لو متحولش أبداً */
  transferReason: string | null
  transferredBy: string | null
  transferredAt: number | null
  transferCount: number
  /** (v39) كود الخصم اللي اتطبّق على الطلب — null لو مفيش. الخصم على
   *  الأكل بس (التوصيل بتاع الكابتن مبيتخصمش)، والعمولة بتتحسب على
   *  تمن الأكل الكامل (صلاح بيتحمّل الخصم). */
  promoCode?: string | null
  /** (v39) قيمة الخصم بالجنيه اللي اتخصمت من تمن الأكل — 0 لو مفيش كود. */
  discountEgp?: number
  /** (v34) سجل تراكمي لكل أسباب التحويل — transferReason بيحتفظ بآخر
   *  سبب بس، فالرسم البياني كان بيعدّ سبب واحد لكل طلب حتى لو
   *  اتحوّل مرتين. حقل إضافي، من غير ترحيل للطلبات القديمة. */
  transferReasons?: string[]
  /** (v45) إلغاء وإرجاع — الكابتن استلم الأكل ودفع تمنه كاش، والعميل
   *  رفض يستلم (أو الطلب اتلغى بعد الاستلام): الطلب بيتلغي وبيترجع
   *  للمطعم، والكابتن بيستلم من المطعم نفس تمن الأكل اللي دفعه
   *  (returnAmount = foodTotal، من غير أجرة التوصيل). returnedAt بتتملي
   *  لما الكابتن يأكد إنه رجّع الأكل واستلم فلوسه. */
  returnRequired?: boolean
  returnAmount?: number
  returnRequestedAt?: number | null
  returnRequestedBy?: string | null
  returnedAt?: number | null
  returnConfirmedBy?: string | null
  /** (v60) وقت التسليم — بتتختم لما الطلب يبقى delivered، عشان محفظة
   *  الكابتن تحسب التوصيل في فترته الصح (اليوم/الأسبوع/الشهر).
   *  الطلبات المُسلَّمة قبل v60 مفيهاش الحقل — بتقع لوقت الطلب. */
  deliveredAt?: number | null
  /** (v68) وقت حجز الطلب للكابتن — بداية عداد «الحجز → الاستلام» */
  claimedAt?: number | null
  /** (v68) وقت استلام الكابتن للأكل من المطعم — بداية عداد «الاستلام → التوصيل» */
  pickedUpAt?: number | null
  /** (v68) وقت وصول الكابتن لعنوان العميل (كشف الوصول التلقائي) — بداية مهلة تأكيد التوصيل (5 دقايق) */
  arrivedAt?: number | null
  /** (v68) الطلب اتأخر عن مهلة مرحلته — تنبيه للأدمن، مش عقوبة */
  late?: boolean
  /** (v68) المرحلة اللي اتأخر فيها */
  lateStage?: 'toPickup' | 'toDeliver' | null
  /** (v68) بلاغ عطل بالمكنة — الكابتن العطلان ومعاه الطلب؛ null لو مفيش عطل */
  breakdown?: BreakdownReport | null
  createdAt: number
}

/** (v68) بلاغ عطل بالمكنة ومعاه أوردر — الكابتن بيدوس «عطلت 🛠️» من شيت الطلب النشط،
 *  والأدمن/الدعم/المشرف بيحوّل الطلب لمندوب تاني. لو الطلب مستلم (الأكل مع العطلان)
 *  المندوب التاني بيستلم منه هو (مش من المطعم) وبعد الاستلام بيظهر له العميل. */
export interface BreakdownReport {
  /** كود الكابتن العطلان */
  reportedBy: string
  reportedAt: number
  /** مكان العطلان وقت البلاغ — null لو اللوكيشن مش متوفر */
  lat: number | null
  lng: number | null
  phone: string
  name: string
  /** reported = مستني تحويل؛ transferred = اتحوّل لمندوب تاني؛ handedOver = التاني استلم الأكل منه */
  status: 'reported' | 'transferred' | 'handedOver'
  /** كود المندوب التاني اللي اتحوّل له الطلب */
  handoverTo?: string | null
  handoverToName?: string | null
  /** وقت ما المندوب التاني استلم الأكل من العطلان */
  handedOverAt?: number | null
}

// ---------------------------------------------------------------------------
//  أكواد خصم (v39) — لأول طلب مطعم (v1: مطاعم بس). الأدمن بينشئ الكود
//  من لوحة الإدارة («المزيد» ← «🎟️ أكواد الخصم»)، والعميل بيدخله في
//  شيك-أوت المطعم. الخصم على الأكل بس — أجرة التوصيل (بتاعة الكابتن)
//  مبتتخصمش، وعمولة المطعم بتتحسب على تمن الأكل الكامل (صلاح
//  بيتحمّل الخصم). القفل ضد التكرار: مستند استرداد واحد لكل جهاز
//  وكل كود (promoRedemptions/{deviceId}_{code}) — مسح الحساب أو
//  تسجيل الخروج أو رقم جديد على نفس الجهاز مبيفتحش العرض تاني.
// ---------------------------------------------------------------------------

/** كود خصم واحد — مستند promoCodes/{CODE} (المعرّف هو نص الكود نفسه) */
export interface PromoCode {
  /** نص الكود بحروف كبيرة — هو نفسه معرّف المستند (مثال: AHLAN20) */
  id: string
  /** نسبة الخصم من تمن الأكل (مثال: 20 = 20%) */
  discountPct: number
  /** أقصى خصم بالجنيه — null يعني من غير سقف */
  maxDiscountEgp: number | null
  /** v1: مطاعم بس */
  appliesTo: 'restaurant'
  /** أول طلب بس (افتراضي true) — لو true الكود مبيتطبقش غير لو
   *  الرقم ده معملش أي طلب مطعم قبل كده */
  firstOrderOnly: boolean
  /** آخر صلاحية (ms) — null يعني من غير تاريخ انتهاء */
  expiresAt: number | null
  /** أقصى عدد مرات استخدام إجمالي — null يعني غير محدود */
  maxUses: number | null
  /** عدد مرات الاستخدام لحد دلوقتي */
  usesCount: number
  /** مفعّل ولا موقوف */
  active: boolean
  createdAt: number
  /** رقم الأدمن اللي أنشأه */
  createdBy: string
}

/** استرداد واحد لكود خصم على جهاز واحد — مستند
 *  promoRedemptions/{deviceId}_{code}. وجود المستند نفسه هو القفل:
 *  المعاملة اللي بتنشئ الطلب بتفشل لو المستند موجود (الكود اتاخد
 *  قبل كده على الجهاز ده). */
export interface PromoRedemption {
  /** معرّف المستند — «{deviceId}_{code}» */
  id: string
  /** الكود المسترد */
  code: string
  /** رقم العميل اللي استخدمه */
  phone: string
  /** معرّف الجهاز (Device.getId على الأندرويد، UUID محفوظ على الويب) */
  deviceId: string
  /** الطلب اللي اتطبّق عليه الكود */
  orderId: string
  /** قيمة الخصم بالجنيه اللي اتخصمت فعلاً */
  discountEgp: number
  createdAt: number
}

/** عميل ساب رقمه عشان نبلغه (قايمة انتظار قديمة) */
export interface WaitlistEntry {
  id: string
  phone: string
  name: string
  code: string
  pickupLabel: string
  destLabel: string
  createdAt: number
}

/** إعدادات الإطلاق (v44) — مستند settings/launch في Firestore */
export interface LaunchSettings {
  /** الخدمة شغالة للركاب؟ false = لسه بنجمع سواقين */
  launched: boolean
  /** عدد السواقين المستهدف قبل الإطلاق (100 افتراضياً) */
  driversTarget: number
}

/** عميل ساب رقمه عشان نبلغه أول ما الخدمة تشتغل (v44) */
export interface LaunchWaitlistEntry {
  id: string
  phone: string
  name: string
  createdAt: number
}

export interface PaymentRequest {
  id: string
  driverCode: string
  driverName: string
  amount: number
  /** صورة التحويل: Data URL مضغوطة (JPEG) مخزنة داخل مستند Firestore — بدون Storage */
  screenshotUrl: string
  status: 'pending' | 'approved' | 'rejected'
  createdAt: number
}

export interface AdminSettings {
  walletNumber: string
  walletName: string
  /** فتحة عداد التوكتوك الافتراضية (جنيه) — الأدمن يغيّرها من لوحة الإدارة */
  tuktukBaseFare: number
  /** فتحة عداد الموتوسيكل الافتراضية (جنيه) */
  motorcycleBaseFare: number
  /** عمولة التطبيق من المشاوير والدليفري — 0.05 = 5% */
  rideCommissionRate: number
  /** عمولة المطاعم الافتراضية — 0.1 = 10% */
  restaurantCommissionRate: number
  /** أجرة توصيل المطاعم الافتراضية (جنيه) */
  deliveryFee: number
  /** أجرة الدليفري (طلب خاص): القاعدة الثابتة (جنيه) — الأدمن يغيّرها من لوحة الإدارة */
  deliveryBaseFee: number
  /** أجرة الدليفري (طلب خاص): جنيه لكل كيلومتر — الكيلومتر الجزئي يتحسب كيلو كامل */
  deliveryPerKm: number
  /** نطاق عرض المطاعم (كيلومتر) — العميل يشوف بس المطاعم اللي جوّه النطاق ده من مكانه (v16) */
  restaurantRadiusKm: number
  /** السعر المقترح للمشاوير: القاعدة الثابتة (جنيه) — الأدمن يغيّرها من لوحة الإدارة (v16) */
  suggestedBaseFare: number
  /** السعر المقترح للمشاوير: جنيه لكل كيلومتر (v16) */
  suggestedPerKm: number
  /** (v68) شرائح أجرة توصيل المطاعم الثابتة — حتى tier1Km → tier1Fee، حتى tier2Km → tier2Fee، حتى tierMaxKm → tier3Fee، وفوق tierMaxKm كل كيلو بـ extraPerKm لحد hardMaxKm، وأكتر من hardMaxKm مفيش توصيل */
  restaurantTier1Km: number
  restaurantTier1Fee: number
  restaurantTier2Km: number
  restaurantTier2Fee: number
  restaurantTierMaxKm: number
  restaurantTier3Fee: number
  /** جنيه لكل كيلو فوق الشريحة التالتة (افتراضي 3) */
  restaurantExtraPerKm: number
  /** أقصى مسافة توصيل بالكيلومتر (افتراضي 15) — أكتر منها مفيش توصيل */
  restaurantHardMaxKm: number
  /** (v68) مواعيد الشفتات بالساعات (0–24، والنهاية 24 = نص الليل) */
  shift1Start: number
  shift1End: number
  shift2Start: number
  shift2End: number
  /** (v68) المرتب الشهري الافتراضي للكباتن الجداد (8000) */
  defaultMonthlySalary: number
}

// ---------------------------------------------------------------------------
//  مرتبات وشفتات ومراقبة (v68)
// ---------------------------------------------------------------------------

/** (v68) سجل مرتب شهري لكابتن — مستند salaryPayments/{driverCode}_{YYYY-MM} */
export interface SalaryPayment {
  id: string
  driverCode: string
  driverName: string
  /** الشهر «YYYY-MM» */
  month: string
  amount: number
  paid: boolean
  paidAt: number | null
  createdAt: number
}

/** (v68) تقرير شفت واحد لكابتن — مستند shiftReports/{id} */
export interface ShiftReport {
  id: string
  driverCode: string
  driverName: string
  shift: 'shift1' | 'shift2'
  /** تاريخ بداية الشفت «YYYY-MM-DD» */
  date: string
  startedAt: number
  endedAt: number
  ordersDelivered: number
  ridesCompleted: number
  /** متوسط دقايق لكل طلب مُسلَّم (حجز → توصيل) — 0 لو مفيش */
  avgMinutesPerOrder: number
  idleMinutes: number
  lateCount: number
  /** المسافة اللي مشيها الكابتن في الشفت (كم) */
  distanceKm: number
  /** مرات نزوله أوفلاين في نص الشفت */
  offlineCount: number
  /** (v69) دقايق قفل النت أثناء الشفت (من سجلات فترات الانقطاع) */
  offlineMinutes?: number
  /** (v69) دقايق التأخر عن بداية الشفت (0 لو فتح في معاده أو قبلها) */
  lateMinutes?: number
  /** (v69) غايب عن الشفت كله — مفتحش خالص */
  absent?: boolean
  /** (v73) دقايق البريك في الشفت ده — رقم لوحده، مش محسوبة خمول
   *  ولا أوفلاين. */
  breakMinutes?: number
  createdAt: number
}

// ---------------------------------------------------------------------------
//  التحصيل اليومي (v73) — مستحق المندوب لصلاح من كل طلب اتوصل في
//  اليوم: عمولة المطعم (10% مخصومة عند الاستلام) + أجرة التوصيل.
//  مستند courierDues/{كود المندوب}_{YYYY-MM-DD} — الكود هو كود
//  السواق (D-...) عشان الربط مع مستند السواق يبقى مباشر.
// ---------------------------------------------------------------------------

/** سطر طلب واحد جوّه مستحق اليوم. */
export interface CourierDueLine {
  /** رقم الطلب المتسلسل (من غير #) */
  orderNo: string
  /** تمن الأكل (الكامل — أساس العمولة) */
  food: number
  /** عمولة الطلب (10% من تمن الأكل) */
  commission: number
  /** أجرة التوصيل */
  deliveryFee: number
  /** وقت التسليم (ms) */
  deliveredAt: number
}

/** مستحق يوم واحد لمندوب واحد — مستند courierDues/{driverCode}_{YYYY-MM-DD} */
export interface CourierDue {
  id: string
  driverCode: string
  driverName: string
  /** تاريخ اليوم «YYYY-MM-DD» (بتوقيت القاهرة) */
  date: string
  lines: CourierDueLine[]
  /** مجموع العمولات */
  totalCommission: number
  /** مجموع أجور التوصيل */
  totalDeliveryFees: number
  /** الإجمالي المستحق */
  total: number
  collected: boolean
  collectedAt: number | null
  /** كود/رقم الأدمن اللي علّم التحصيل */
  collectedBy: string | null
  createdAt: number
  updatedAt: number
}

/** (v68) تنبيه مراقبة — مستند monitoringAlerts/{id}: تأخير، خمول، أوفلاين في نص الشفت، أو لوكيشن مقفول، أو عطل بالمكنة */
export interface MonitoringAlert {
  id: string
  driverCode: string
  driverName: string
  kind: 'latePickup' | 'lateDeliver' | 'lateConfirm' | 'idle' | 'noMove' | 'offlineMidShift' | 'shiftEnded' | 'locationOff' | 'breakdown' | 'vanished' | 'lateShift' | 'absentShift'
  orderId: string | null
  /** رقم الطلب للعرض (اختياري) */
  orderNo?: string | null
  message: string
  createdAt: number
  /** اتحلّ ولا لسه ظاهر — تنبيه العطل بيفضل ظاهر لحد ما يتحوّل الطلب */
  resolved: boolean
  /** مكان الكابتن وقت التنبيه (للعطل واللوكيشن المقفول) */
  lat?: number | null
  lng?: number | null
}

/** (v69) فترة انقطاع نت لكابتن — مستند offlineGaps/{id}: التطبيق
 *  بيسجل من إمتى لإمتى النت كان مقفول، ويرفعها أول ما النت يرجع. */
export interface OfflineGap {
  id: string
  driverCode: string
  driverName: string
  /** بداية الانقطاع (ms) */
  from: number
  /** نهاية الانقطاع (ms) */
  to: number
  /** مدة الانقطاع بالدقايق */
  minutes: number
  createdAt: number
}

/** (v69) أثر GPS اتسجل من غير نت — مستند locationTrails/{id}: نقاط
 *  الموقع اللي اتسجلت والنت مقفول، بتترفع لما النت يرجع. */
export interface LocationTrail {
  id: string
  driverCode: string
  /** تاريخ اليوم «YYYY-MM-DD» */
  date: string
  from: number
  to: number
  points: Array<{ lat: number; lng: number; at: number }>
  createdAt: number
}

/** رسالة واحدة في شات الدعم (v50) — الوقت ISO عشان يترتب صح من أي جهاز */
export interface SupportMessage {
  /** customer = المستخدم نفسه (راكب/كابتن)، agent = المساعد (زعتر)، admin = صلاح، support = موظف الدعم (v25)، monitor = موظف المتابعة (v68) */
  sender: 'customer' | 'agent' | 'admin' | 'support' | 'monitor'
  text: string
  createdAt: string
}

/** محادثة دعم (v50) — مستند supportChats/{id}: الشات العام مفتاحه رقم
 *  التليفون، وخيط الطلب مفتاحه `{phone}__{orderId}` (v64: كل طلب له
 *  خيط لوحده — الاسم ورقم التليفون ورقم الطلب والمطعم والحالة باينين
 *  للدعم/الأدمن من الخيط نفسه). نفس السكيما في Top Service — شات الدعم
 *  مشترك بين التطبيقين، والمساعد بيرد من Firestore على طول. */
export interface SupportChat {
  /** معرّف المستند — رقم التليفون للشات العام، أو
   *  `{phone}__{orderId}` لخيط طلب (v64) */
  id: string
  phone: string
  app: 'delivery-kafr-hakim'
  role: 'passenger' | 'driver'
  name: string
  messages: SupportMessage[]
  /** (v64) معرّف الطلب اللي الخيط عنه — null للشات العام/المشاكل الشخصية */
  orderId?: string | null
  /** (v64) رقم الطلب الظاهر — null للشات العام */
  orderNo?: string | null
  /** (v64) نوع الطلب — null للشات العام */
  orderKind?: 'ride' | 'restaurant' | null
  /** آخر مرة العميل/الكابتن بعت رسالة — null لو لسه مبعتش */
  lastCustomerAt: string | null
  /** آخر مرة الدعم رد — null لو لسه مفيش رد */
  lastReplyAt: string | null
  /** (v34) آخر مرة موظف دعم/أدمن فتح المحادثة وقرا رسايلها — الشارة
   *  الحمرا بتتشال على أساسها، مش على أساس الرد. */
  lastSeenBySupportAt?: string | null
  /** محتاجة تدخل صلاح بنفسه (بيعلّمها المساعد لما السؤال محتاج قراره) */
  needsAdmin: boolean
}

/** بلاغ دعم منظّم (v25) — مستند supportTickets/{id}: الكابتن أو العميل
 *  بيختار طلبه + نوع المشكلة من قايمة، والبلاغ بيوصل لموظف الدعم
 *  مربوط بالطلب بكل تفاصيله عشان يقدر يتصرف (يتصل / يحوّل / يلغي).
 *  الشات الحي نفسه متاح بس لما يكون مع المستخدم طلب حالي (قاعدة v25) —
 *  البلاغات نفسها شغالة دايماً من غير قيد. */
export interface SupportTicket {
  /** معرّف المستند — «TK-<وقت>» */
  id: string
  /** رقم المُبلِّغ E.164 */
  reporterPhone: string
  reporterRole: 'driver' | 'passenger' | 'restaurant'
  reporterName: string
  /** order = بلاغ عن طلب، personal = مشكلة شخصية */
  kind: 'order' | 'personal'
  /** معرّف الطلب (orderNo للمشاوير، id لأوردرات المطاعم) — null للمشاكل الشخصية */
  orderId: string | null
  /** رقم الطلب الظاهر للمستخدم — null للمشاكل الشخصية */
  orderNo: string | null
  /** نوع الطلب — null للمشاكل الشخصية */
  orderKind: 'ride' | 'restaurant' | null
  /** مرحلة الطلب وقت البلاغ — null للطلبات السابقة والمشاكل الشخصية */
  stage: 'beforePickup' | 'afterPickup' | null
  /** مفتاح المشكلة (نص الخيار المختار نفسه — بيتقارن بالنص) */
  problemKey: string
  /** نص المشكلة الظاهر (نفس الخيار المختار) */
  problemLabel: string
  /** تفاصيل إضافية كتبها المُبلِّغ (اختياري) — بتظهر في تفاصيل البلاغ
   *  في الكونسول وفي «تذاكري». (v38) قبل كده التفاصيل كانت بتروح
   *  لرسالة الشات بس، فالبلاغ نفسه كان بيبان «مشكلة شخصية» من غير
   *  أي تفاصيل. */
  detail?: string | null
  status: 'open' | 'resolved'
  /** وقت الإنشاء ISO */
  createdAt: string
  /** وقت الحل ISO — null لو لسه مفتوحة */
  resolvedAt: string | null
  /** رقم اللي حلّها E.164 — null لو لسه مفتوحة */
  resolvedBy: string | null
}

/** رسالة واحدة في شات الطلب بين الكابتن والعميل (v28) — الوقت ISO عشان يترتب صح من أي جهاز */
export interface OrderChatMessage {
  sender: 'customer' | 'driver'
  text: string
  createdAt: string
}

/** محادثة طلب واحدة (v28) — مستند orderChats/{threadId}: الكابتن والعميل
 *  بيكلموا بعض عن طلب شغال، من غير ما حد يشوف رقم التاني (الشات جوّه التطبيق).
 *  الشارة الحمرا (unread) بتتحدث لحظياً والطرفين فاتحين التطبيق — مفيش إشعارات فورية. */
export interface OrderChat {
  /** معرّف المستند — نفس معرّف الخيط (rest-… أو ride-…) */
  id: string
  /** معرّف مستند الطلب نفسه (id لأوردرات المطاعم، orderNo للمشاوير) */
  orderId: string
  /** رقم الطلب الظاهر للمستخدم */
  orderNo: string
  orderKind: 'ride' | 'restaurant'
  customerPhone: string
  customerName: string
  driverCode: string
  driverName: string
  messages: OrderChatMessage[]
  /** آخر نشاط ISO — للترتيب */
  updatedAt: string
  /** رسايل غير مقروءة عند الكابتن */
  unreadDriver: number
  /** رسايل غير مقروءة عند العميل */
  unreadCustomer: number
}

export const COMMISSION_RATE = 0.05 // عمولة 5% على المشاوير والدليفري
export const RESTAURANT_COMMISSION_RATE = 0.1 // عمولة 10% على طلبات المطاعم (من سعر الأكل — افتراضي، الأدمن يغيّرها لكل مطعم)
export const MAX_DEBT_EGP = 100 // حد المديونية 100 جنيه
export const OTP_MAX_PER_HOUR = 3 // حد طلبات الكود: 3 في الساعة لكل رقم
export const OTP_VALID_MINUTES = 10 // صلاحية الكود (للعرض فقط — Firebase يدير صلاحية كوده بنفسه)
export const OTP_CODE_LENGTH = 6 // كود Firebase Phone Auth: 6 أرقام يوصلوا برسالة SMS
export const FARE_MIN = 5
export const FARE_MAX = 500

// ---------------------------------------------------------------------------
//  مكالمات صوتية VoIP (v52) — صوت بس، من غير فيديو، بين الراكب والكابتن
//  أثناء الرحلة. الإشارة (offer/answer/ICE) بتتم عبر مستند واحد في
//  Firestore: calls/{orderNo} — مستند واحد لكل رحلة، بيتمسح/بينتهي
//  مع نهاية الرحلة. مفيش أرقام تليفون في المكالمة إطلاقاً.
// ---------------------------------------------------------------------------

/** حالة المكالمة: ringing = بترن عند الطرف التاني، active = شغالة،
 *  ended = انتهت، declined = الطرف التاني رفض */
export type CallStatus = 'ringing' | 'active' | 'ended' | 'declined'

/** مستند مكالمة واحدة في Firestore — calls/{orderNo} */
export interface RideCall {
  /** رقم الطلب — هو نفسه معرّف المستند */
  rideId: string
  status: CallStatus
  /** مين اللي بدأ المكالمة */
  callerRole: 'passenger' | 'driver'
  /** اسم اللي بدأ المكالمة (اسم بس — من غير رقم تليفون) */
  callerName: string
  /** عرض WebRTC من اللي بدأ المكالمة */
  offer: { type: string; sdp: string } | null
  /** رد WebRTC من الطرف التاني */
  answer: { type: string; sdp: string } | null
  /** مرشحو ICE من اللي بدأ المكالمة */
  callerCandidates: RTCIceCandidateInit[]
  /** مرشحو ICE من الطرف التاني */
  calleeCandidates: RTCIceCandidateInit[]
  updatedAt: number
}
