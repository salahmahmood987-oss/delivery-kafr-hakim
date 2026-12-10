// Node logic test for src/pricing.ts (v37) — run with:
//   node --experimental-strip-types src/pricing.test.ts   (from the app dir)
// or: node src/pricing.test.ts  (Node 24 strips types by default)
import { absentShiftAlertMessage, breakElapsedMinutes, breakRemainingForShift, breakRemainingMinutes, breakShiftKeyFor, cairoDateStr, calcDeliveryFee, calcPromoDiscount, calcRestaurantDeliveryFee, captainApplicationDecision, cleanAddressLabel, cleanFloorValue, cleanSupportMessageText, commissionDeductedFor, courierApplicationDecision, dedupeSuggestions, deliveredOrdersCommission, displayDriverCode, displayDriverName, displayNoFor, driverPayKind, driverRoleOf, driverTitle, foodChargedFor, forceOpenStillValid, hasPendingApplication, hourInShift, isCourierDeductOrder, isDriverOnBreak, isDriverReachable, isDriverVanished, isStageLate, lateShiftAlertMessage, lateStatusForShift, monthKeyOf, monthLabelAr, newCaptainApplication, newCourierApplication, payToRestaurantFor, pickupCodeFor, promoTotalAfterDiscount, registrationRoleForNewDriver, restaurantMonthTotals, restoreDriverServerFields, returnAmountFor, returnTripGainKm, roleAllowsService, shiftDurationMinutes, shiftEndDate, shiftRemainingMinutes, shiftStartDate, sortCaptainApplicationsQueue, stageAllowedMinutes, vehiclePickReady } from './pricing.ts'

let failures = 0
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) {
    failures++
    console.error(`FAIL ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`)
  } else {
    console.log(`ok   ${name}`)
  }
}

function checkClose(name: string, actual: number, expected: number, tol: number) {
  const ok = Math.abs(actual - expected) <= tol
  if (!ok) {
    failures++
    console.error(`FAIL ${name}: got ${actual}, expected ${expected} ± ${tol}`)
  } else {
    console.log(`ok   ${name}`)
  }
}

// (C) delivery fee — 15 + 5/km, partial km rounds up (v68: الدليفري / طلب خاص بس — أجرة المطاعم بقت شرائح ثابتة)
check('19km -> km 19, fee 110', calcDeliveryFee(15, 5, 19), { km: 19, fee: 110 })
check('19km food 25 -> total 135', 25 + calcDeliveryFee(15, 5, 19).fee, 135)
check('3.2km -> km 4, fee 35', calcDeliveryFee(15, 5, 3.2), { km: 4, fee: 35 })
check('4km -> fee 35', calcDeliveryFee(15, 5, 4), { km: 4, fee: 35 })
check('0km -> fee 15 (base only)', calcDeliveryFee(15, 5, 0), { km: 0, fee: 15 })
check('0.1km -> km 1, fee 20', calcDeliveryFee(15, 5, 0.1), { km: 1, fee: 20 })
check('fee clamped to FARE_MAX 500', calcDeliveryFee(15, 5, 200), { km: 200, fee: 500 })
check('fee clamped to FARE_MIN 5', calcDeliveryFee(1, 0, 0), { km: 0, fee: 5 })

// (v68) تسعيرة توصيل المطاعم الثابتة — حدود الشرائح بالظبط
check('3km -> fee 20', calcRestaurantDeliveryFee(3), { fee: 20, blocked: false, km: 3 })
check('5.0km -> fee 20', calcRestaurantDeliveryFee(5.0), { fee: 20, blocked: false, km: 5 })
check('5.01km -> fee 25', calcRestaurantDeliveryFee(5.01), { fee: 25, blocked: false, km: 6 })
check('7.0km -> fee 25', calcRestaurantDeliveryFee(7.0), { fee: 25, blocked: false, km: 7 })
check('7.01km -> fee 30', calcRestaurantDeliveryFee(7.01), { fee: 30, blocked: false, km: 8 })
check('10.0km -> fee 30', calcRestaurantDeliveryFee(10.0), { fee: 30, blocked: false, km: 10 })
check('10.01km -> fee 33', calcRestaurantDeliveryFee(10.01), { fee: 33, blocked: false, km: 11 })
check('10.5km -> fee 33', calcRestaurantDeliveryFee(10.5), { fee: 33, blocked: false, km: 11 })
check('12km -> fee 36', calcRestaurantDeliveryFee(12), { fee: 36, blocked: false, km: 12 })
check('15.0km -> fee 45', calcRestaurantDeliveryFee(15.0), { fee: 45, blocked: false, km: 15 })
check('15.01km -> blocked', calcRestaurantDeliveryFee(15.01), { fee: null, blocked: true, km: 16 })
check('3.2km -> km 4, fee 20', calcRestaurantDeliveryFee(3.2), { fee: 20, blocked: false, km: 4 })
check('0km -> fee 20', calcRestaurantDeliveryFee(0), { fee: 20, blocked: false, km: 0 })
check('custom tiers honored', calcRestaurantDeliveryFee(6, { tier1Km: 5, tier1Fee: 20, tier2Km: 7, tier2Fee: 25, maxKm: 10, tier3Fee: 30 }), { fee: 25, blocked: false, km: 6 })
check('custom tiers + per-km honored', calcRestaurantDeliveryFee(12, { tier1Km: 5, tier1Fee: 20, tier2Km: 7, tier2Fee: 25, maxKm: 10, tier3Fee: 30, extraPerKm: 5, hardMaxKm: 20 }), { fee: 40, blocked: false, km: 12 })

// (v86) أوردرات الرجوع الذكية — الكسب = مسافة الحالي من القاعدة ناقص مسافة الوجهة من القاعدة (0.009° خط عرض ≈ 1 كم)
const HOME = { lat: 30.0, lng: 31.0 }
checkClose('return: Sadfa — 12km away, dest at home -> gain ~12', returnTripGainKm({ lat: 30.108, lng: 31.0 }, HOME, HOME), 12, 0.5)
checkClose('return: Tahta hop — 30km away, dest 20km from home -> gain ~10', returnTripGainKm({ lat: 30.27, lng: 31.0 }, HOME, { lat: 30.18, lng: 31.0 }), 10, 0.5)
checkClose('return: away from home — at home, dest 10km out -> gain ~-10', returnTripGainKm(HOME, HOME, { lat: 30.09, lng: 31.0 }), -10, 0.5)
check('return: no homeBase -> 0', returnTripGainKm({ lat: 30.108, lng: 31.0 }, null, HOME), 0)
check('return: dest == current pos -> 0', returnTripGainKm({ lat: 30.108, lng: 31.0 }, HOME, { lat: 30.108, lng: 31.0 }), 0)

// (v68) الشفتات — الأول 12–24، والتاني 15–3 (بيعدّي نص الليل)
check('shift1 12:00 in', hourInShift(12, 12, 24), true)
check('shift1 23:00 in', hourInShift(23, 12, 24), true)
check('shift1 00:00 out', hourInShift(0, 12, 24), false)
check('shift1 11:00 out', hourInShift(11, 12, 24), false)
check('shift2 15:00 in', hourInShift(15, 15, 3), true)
check('shift2 02:00 in', hourInShift(2, 15, 3), true)
check('shift2 03:00 out (end exclusive)', hourInShift(3, 15, 3), false)
check('shift2 14:00 out', hourInShift(14, 15, 3), false)
check('shift2 23:00 in', hourInShift(23, 15, 3), true)
// (v68) الدقايق الفاضلة في الشفت — لشاشة المتابعة
check('shift1 18:00 remaining 360', shiftRemainingMinutes('shift1', { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }, new Date(2026, 11, 6, 18, 0)), 360)
check('shift1 23:30 remaining 30', shiftRemainingMinutes('shift1', { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }, new Date(2026, 11, 6, 23, 30)), 30)
check('shift1 10:00 remaining 0 (out)', shiftRemainingMinutes('shift1', { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }, new Date(2026, 11, 6, 10, 0)), 0)
check('shift2 01:00 remaining 120', shiftRemainingMinutes('shift2', { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }, new Date(2026, 11, 6, 1, 0)), 120)
check('shift2 16:00 remaining 660', shiftRemainingMinutes('shift2', { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }, new Date(2026, 11, 6, 16, 0)), 660)
check('shift2 14:00 remaining 0 (out)', shiftRemainingMinutes('shift2', { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }, new Date(2026, 11, 6, 14, 0)), 0)

// (v68) عدادات مراحل الطلب — 15 + 4/كم للحجز→استلام، 10 + 4/كم للاستلام→توصيل
check('toPickup 0km -> 15 min', stageAllowedMinutes('toPickup', 0), 15)
check('toPickup 5km -> 35 min', stageAllowedMinutes('toPickup', 5), 35)
check('toDeliver 0km -> 10 min', stageAllowedMinutes('toDeliver', 0), 10)
check('toDeliver 2.5km -> 20 min', stageAllowedMinutes('toDeliver', 2.5), 20)
check('not late before deadline', isStageLate('toPickup', 1000000, 0, 1000000 + 15 * 60 * 1000), false)
check('late after deadline', isStageLate('toPickup', 1000000, 0, 1000000 + 15 * 60 * 1000 + 1), true)
check('no start time -> not late', isStageLate('toDeliver', null, 5, Date.now()), false)

// displayNoFor fallbacks (v33/v34)
check('orderNo 1005 -> 1005', displayNoFor('1005', 'RO-1796395484005'), '1005')
check('orderNo null + id RO-1795437067551 -> 7551', displayNoFor(null, 'RO-1795437067551'), '7551')
check('orderNo undefined + id RO-1795437067551 -> 7551', displayNoFor(undefined, 'RO-1795437067551'), '7551')
check('orderNo empty + id -> last 4 of id', displayNoFor('', 'RO-1796395442136'), '2136')
check('short orderNo kept as-is', displayNoFor('42', 'RO-1'), '42')

// pickupCodeFor (شباك — last 2 digits)
check('شباك 1005 -> 05', pickupCodeFor('1005', 'RO-1796395484005'), '05')
check('شباك 7551 -> 51', pickupCodeFor(null, 'RO-1795437067551'), '51')
check('شباك 2056 -> 56', pickupCodeFor('2056', 'RO-1796318202056'), '56')

// (v35) displayDriverName / driverTitle — captain name fallback
check('real name kept', displayDriverName({ name: 'أحمد', phone: '+201550364683' }), 'أحمد')
check('empty name -> كابتن-4683', displayDriverName({ name: '', phone: '+201550364683' }), 'كابتن-4683')
check("'كابتن' name -> كابتن-4683", displayDriverName({ name: 'كابتن', phone: '01550364683' }), 'كابتن-4683')
check('no name no phone -> code', displayDriverName({ name: '', phone: '', code: 'D-1001' }), 'D-1001')
check('no name no phone no code -> كابتن', displayDriverName({}), 'كابتن')
check('title with real name', driverTitle({ name: 'أحمد', phone: '+201550364683' }), 'الكابتن أحمد')
check('title with fallback (no double كابتن)', driverTitle({ name: '', phone: '+201550364683' }), 'كابتن-4683')
check('title with كابتن name', driverTitle({ name: 'كابتن', phone: '+201550364683' }), 'كابتن-4683')

// (v35) cleanFloorValue — strip leading «الدور» before the display prefix
check('الدور الأرضي -> الأرضي', cleanFloorValue('الدور الأرضي'), 'الأرضي')
check('الأرضي stays', cleanFloorValue('الأرضي'), 'الأرضي')
check('3 stays', cleanFloorValue('3'), '3')
check('الدور 3 -> 3', cleanFloorValue('الدور 3'), '3')
check('الدور الأرضي renders as الدور الأرضي', `الدور ${cleanFloorValue('الدور الأرضي')}`, 'الدور الأرضي')

// (v35) cleanSupportMessageText — old stored support notes
const tickets7551 = [{ problemLabel: 'مشكلة في التسليم', orderNo: null, orderId: 'RO-1795437067551', orderKind: 'restaurant' as const }]
check('raw RO- id -> 7551', cleanSupportMessageText('🎧 بلاغ جديد: مشكلة في التسليم — طلب #RO-1795437067551', tickets7551), '🎧 بلاغ جديد: مشكلة في التسليم — طلب #7551')
check('empty طلب # filled from matching ticket', cleanSupportMessageText('🎧 بلاغ جديد: مشكلة في التسليم — طلب #', tickets7551), '🎧 بلاغ جديد: مشكلة في التسليم — طلب #7551')
check('no matching ticket -> unchanged', cleanSupportMessageText('🎧 بلاغ جديد: مشكلة تانية — طلب #', tickets7551), '🎧 بلاغ جديد: مشكلة تانية — طلب #')
check('ride ticket keeps orderNo', cleanSupportMessageText('🎧 بلاغ جديد: العميل مش بيرد — طلب #', [{ problemLabel: 'العميل مش بيرد', orderNo: '#10004', orderId: 'R-1', orderKind: 'ride' as const }]), '🎧 بلاغ جديد: العميل مش بيرد — طلب #10004')
check('clean text untouched', cleanSupportMessageText('🎧 بلاغ جديد: مشكلة في التسليم — طلب #7551', tickets7551), '🎧 بلاغ جديد: مشكلة في التسليم — طلب #7551')

// (v35) transfer chart semantics — count transferCount, key day filter on transferredAt
const transferredOrders = [
  { transferCount: 2, transferReason: 'المطعم بعيد عني 📍', transferReasons: [] as string[], transferredAt: new Date('2026-12-04T15:23:00+02:00').getTime(), createdAt: new Date('2026-12-03T10:00:00+02:00').getTime() },
  { transferCount: 0, transferReason: null, transferReasons: [] as string[], transferredAt: null, createdAt: new Date('2026-12-04T09:00:00+02:00').getTime() },
]
const todayStart = new Date('2026-12-04T00:00:00+02:00').getTime()
const inPeriod = (ts: number | null | undefined) => (ts ?? 0) >= todayStart
const dashTransferred = transferredOrders.filter((o) => (o.transferCount || 0) > 0 && inPeriod(o.transferredAt ?? o.createdAt))
check('7551 (created Dec 3, transferred Dec 4) counts in اليوم', dashTransferred.length, 1)
check('transfer total counts transferCount (2)', dashTransferred.reduce((s, o) => s + (o.transferCount || 0), 0), 2)
check('old order contributes latest reason once', dashTransferred.flatMap((o) => (o.transferReasons && o.transferReasons.length > 0 ? o.transferReasons : (o.transferCount || 0) > 0 ? [o.transferReason] : [])), ['المطعم بعيد عني 📍'])

// (v36) displayDriverName — stored literal 'الكابتن' is NOT a real name (RO-1795437067551)
check("'الكابتن' name -> كابتن-4683", displayDriverName({ name: 'الكابتن', phone: '+201550364683' }), 'كابتن-4683')
check("'الكابتن أحمد' -> أحمد", displayDriverName({ name: 'الكابتن أحمد', phone: '+201550364683' }), 'أحمد')
check("title with 'الكابتن' (no double)", driverTitle({ name: 'الكابتن', phone: '+201550364683' }), 'كابتن-4683')
check("title with 'الكابتن أحمد'", driverTitle({ name: 'الكابتن أحمد', phone: '+201550364683' }), 'الكابتن أحمد')

// (v41) displayDriverCode — stored code kept, else derived from phone, never blank
check('stored code kept', displayDriverCode({ code: 'D-201550364683', phone: '+201550364683' }), 'D-201550364683')
check('missing code derived from phone', displayDriverCode({ code: null, phone: '+201550364683' }), 'D-201550364683')
check('missing code + missing phone -> —', displayDriverCode({}), '—')
check('short phone -> —', displayDriverCode({ phone: '123' }), '—')

// (v36) cleanFloorValue strips ALL repeated «الدور» prefixes
check('الدور الدور الأرضي -> الأرضي', cleanFloorValue('الدور الدور الأرضي'), 'الأرضي')
check('الدور الدور 3 -> 3', cleanFloorValue('الدور الدور 3'), '3')
check('الدور الدور الأرضي renders once', `الدور ${cleanFloorValue('الدور الدور الأرضي')}`, 'الدور الأرضي')

// (v36) cleanAddressLabel — collapse «الدور الدور» inside stored labels
check('stored label الدور الدور -> once', cleanAddressLabel('عمارة 160، شقة 101، الدور الدور الأرضي'), 'عمارة 160، شقة 101، الدور الأرضي')
check('triple الدور -> once', cleanAddressLabel('الدور الدور الدور الأرضي'), 'الدور الأرضي')
check('clean label untouched', cleanAddressLabel('عمارة 160، شقة 101، الدور الأرضي'), 'عمارة 160، شقة 101، الدور الأرضي')

// (v36) dedupeSuggestions — same street twice -> one
check('duplicate street deduped', dedupeSuggestions([
  { label: 'شارع كفر حكيم', lat: 30.1, lng: 31.2 },
  { label: 'شارع كفر حكيم', lat: 30.1004, lng: 31.2003 },
  { label: 'شارع الجيزة', lat: 30.0, lng: 31.1 },
]).length, 2)
check('different streets kept', dedupeSuggestions([
  { label: 'شارع كفر حكيم', lat: 30.1, lng: 31.2 },
  { label: 'شارع الجيزة', lat: 30.0, lng: 31.1 },
]).length, 2)

// (v36) transfer untracked — total 2, known reasons 1 -> 1 old transfer without a recorded reason
const reasonEntries7551 = dashTransferred.flatMap((o) => (o.transferReasons && o.transferReasons.length > 0 ? o.transferReasons : (o.transferCount || 0) > 0 ? [o.transferReason] : []))
check('7551 untracked transfers = 1', dashTransferred.reduce((s, o) => s + (o.transferCount || 0), 0) - reasonEntries7551.length, 1)

// (v37) month keys + labels for the accounts page (midday UTC so the
// local month is the same in any timezone)
check('monthKeyOf Dec 2026', monthKeyOf(Date.UTC(2026, 11, 15, 12)), '2026-12')
check('monthKeyOf Jan 2027', monthKeyOf(Date.UTC(2027, 0, 15, 12)), '2027-01')
check('monthLabelAr 2026-12', monthLabelAr('2026-12'), 'ديسمبر 2026')
check('monthLabelAr 2026-11', monthLabelAr('2026-11'), 'نوفمبر 2026')
check('monthLabelAr bad key passes through', monthLabelAr('xxx'), 'xxx')

// (v37) restaurantMonthTotals — commission on delivered only, cancelled zero
const t37 = restaurantMonthTotals([
  { createdAt: 1, status: 'delivered', foodTotal: 100, deliveryFee: 60, commission: 10 },
  { createdAt: 2, status: 'delivered', foodTotal: 65, deliveryFee: 55, commission: 6.5 },
  { createdAt: 3, status: 'cancelled', foodTotal: 25, deliveryFee: 15, commission: 2.5 },
  { createdAt: 4, status: 'preparing', foodTotal: 50, deliveryFee: 20, commission: 5 },
], 0.1)
check('totals counts [total, delivered, cancelled, pending]', [t37.total, t37.delivered, t37.cancelled, t37.pending], [4, 2, 1, 1])
check('totals foodDelivered 165', t37.foodDelivered, 165)
check('totals foodCancelled 25', t37.foodCancelled, 25)
check('totals commission delivered-only 16.5', t37.commission, 16.5)
check('totals deliveryFees delivered-only 115', t37.deliveryFees, 115)
check('totals fallback commission when missing', restaurantMonthTotals([{ createdAt: 1, status: 'delivered', foodTotal: 100, deliveryFee: 60 }], 0.1).commission, 10)
check('totals empty list', restaurantMonthTotals([], 0.1), { total: 0, delivered: 0, cancelled: 0, pending: 0, foodDelivered: 0, foodCancelled: 0, commission: 0, deliveryFees: 0 })

// (v38) deliveredOrdersCommission — نفس قاعدة الحسابات للإحصائيات:
// الموصّل بس، والملغي واللي لسه بيتجهز بعمولة صفر
const commOrders = [
  { createdAt: 1, status: 'delivered', foodTotal: 100, deliveryFee: 60, commission: 10 },
  { createdAt: 2, status: 'delivered', foodTotal: 200, deliveryFee: 30, commission: null },
  { createdAt: 3, status: 'preparing', foodTotal: 500, deliveryFee: 60, commission: 50 },
  { createdAt: 4, status: 'ready', foodTotal: 300, deliveryFee: 60, commission: 30 },
  { createdAt: 5, status: 'cancelled', foodTotal: 100, deliveryFee: 15, commission: 10 },
]
check('delivered-only commission (stored + rate fallback)', deliveredOrdersCommission(commOrders, () => 0.1), 30)
check('delivered-only ignores preparing/ready/cancelled', deliveredOrdersCommission(commOrders.filter((o) => o.status !== 'delivered'), () => 0.1), 0)
check('per-restaurant rate used for fallback', deliveredOrdersCommission([{ createdAt: 1, status: 'delivered', foodTotal: 100, deliveryFee: 10 }], () => 0.2), 20)

// (v39) أكواد الخصم — الخصم على الأكل بس، والعمولة على تمن الأكل الكامل
check('AHLAN20: 20% of 100 = 20', calcPromoDiscount(100, 20, 25), 20)
check('AHLAN20: 20% of 200 = 40 capped to 25', calcPromoDiscount(200, 20, 25), 25)
check('AHLAN20: 20% of 25 = 5 (no cap hit)', calcPromoDiscount(25, 20, 25), 5)
check('no cap: 20% of 200 = 40', calcPromoDiscount(200, 20, null), 40)
check('50% of 100 = 50', calcPromoDiscount(100, 50, null), 50)
check('0% -> 0', calcPromoDiscount(100, 0, 25), 0)
check('discount rounds to whole EGP', calcPromoDiscount(33, 20, null), 7)
check('customer pays (food - discount) + delivery', promoTotalAfterDiscount(100, 60, 20), 140)
check('customer pays capped discount total', promoTotalAfterDiscount(200, 60, 25), 235)
check('discount never exceeds food', promoTotalAfterDiscount(10, 15, 25), 15)
check('commission stays on FULL food price (not discounted)', restaurantMonthTotals([{ createdAt: 1, status: 'delivered', foodTotal: 100, deliveryFee: 60, commission: 10 }], 0.1).commission, 10)
check('delivered commission ignores discount', deliveredOrdersCommission([{ createdAt: 1, status: 'delivered', foodTotal: 200, deliveryFee: 60, commission: 20 }], () => 0.1), 20)

// (v45) إلغاء وإرجاع — المبلغ = تمن الأكل الكامل اللي الكابتن دفعه، من غير أجرة التوصيل
check('return: stored amount wins', returnAmountFor({ foodTotal: 100, returnAmount: 100 }), 100)
check('return: no stored amount falls back to foodTotal', returnAmountFor({ foodTotal: 160 }), 160)
check('return: delivery fee is NOT included (food 100 + fee 60 -> 100)', returnAmountFor({ foodTotal: 100, returnAmount: 100 }), 100)
check('return: cancelled-with-return counts as cancelled, zero commission', restaurantMonthTotals([{ createdAt: 1, status: 'cancelled', foodTotal: 100, deliveryFee: 60, commission: 10 }], 0.1).commission, 0)

// (v69) استعادة حقول السيرفر عند الدخول — انحدار خلل الشفت: مستند فيه
// شفت1 + مرتب 9000 + مستحق 150 لازم يرجع زي ما هو، والمستند الفاضي
// يرجع الافتراضيات، والقيم الغلط تتجاهل (مش تسقط الشفت).
check('restore: server shift1 kept', restoreDriverServerFields({ shift: 'shift1', monthlySalary: 9000, owedToAdmin: 150, onlineSince: 123 }), { shift: 'shift1', monthlySalary: 9000, owedToAdmin: 150, onlineSince: 123, breakStartedAt: null, breakUsedMinutes: 0, breakShiftKey: null, shiftForceOpenAt: null })
check('restore: server break kept', restoreDriverServerFields({ shift: 'shift1', breakStartedAt: 999, breakUsedMinutes: 20, breakShiftKey: 'D-1-2026-12-09-shift1' }), { shift: 'shift1', monthlySalary: 8000, owedToAdmin: 0, onlineSince: null, breakStartedAt: 999, breakUsedMinutes: 20, breakShiftKey: 'D-1-2026-12-09-shift1', shiftForceOpenAt: null })
check('restore: empty doc -> defaults', restoreDriverServerFields({}), { shift: 'none', monthlySalary: 8000, owedToAdmin: 0, onlineSince: null, breakStartedAt: null, breakUsedMinutes: 0, breakShiftKey: null, shiftForceOpenAt: null })
check('restore: null doc -> defaults', restoreDriverServerFields(null), { shift: 'none', monthlySalary: 8000, owedToAdmin: 0, onlineSince: null, breakStartedAt: null, breakUsedMinutes: 0, breakShiftKey: null, shiftForceOpenAt: null })
check('restore: force-open flag kept (v87-fix-3)', restoreDriverServerFields({ shift: 'shift2', shiftForceOpenAt: 1796900000000 }).shiftForceOpenAt, 1796900000000)
check('restore: bogus shift -> none', restoreDriverServerFields({ shift: 'bogus' }).shift, 'none')
check('restore: negative salary -> 8000', restoreDriverServerFields({ monthlySalary: -5 }).monthlySalary, 8000)
check('restore: non-number salary -> 8000', restoreDriverServerFields({ monthlySalary: 'x' }).monthlySalary, 8000)
check('restore: non-number owed -> 0', restoreDriverServerFields({ owedToAdmin: 'x' }).owedToAdmin, 0)
check('restore: shift2 kept', restoreDriverServerFields({ shift: 'shift2' }).shift, 'shift2')

// (v69) نبضة الاتصال والاختفاء — 10 دقايق من غير نبضة = مختفي
const NOW = Date.now()
check('vanished: online, heartbeat 11 min ago', isDriverVanished({ online: true, lastHeartbeat: NOW - 11 * 60 * 1000 }, NOW), true)
check('reachable: online, heartbeat 9 min ago', isDriverVanished({ online: true, lastHeartbeat: NOW - 9 * 60 * 1000 }, NOW), false)
check('vanished: offline never vanishes', isDriverVanished({ online: false, lastHeartbeat: NOW - 60 * 60 * 1000 }, NOW), false)
check('vanished: onlineSince fallback (old client)', isDriverVanished({ online: true, lastHeartbeat: null, onlineSince: NOW - 5 * 60 * 1000 }, NOW), false)
check('vanished: no heartbeat and no onlineSince -> not vanished', isDriverVanished({ online: true, lastHeartbeat: null, onlineSince: null }, NOW), false)
check('reachable: online + fresh heartbeat', isDriverReachable({ online: true, lastHeartbeat: NOW - 60 * 1000 }, NOW), true)
check('reachable: vanished is not reachable', isDriverReachable({ online: true, lastHeartbeat: NOW - 11 * 60 * 1000 }, NOW), false)
check('reachable: offline is not reachable', isDriverReachable({ online: false, lastHeartbeat: NOW }, NOW), false)

// (v69) التأخر عن الشفت — شفت1 12–24، شفت2 15–03
const H = { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }
const at = (h: number, m = 0) => { const d = new Date(2026, 11, 6, h, m, 0, 0); return d }
check('late: shift1 12:05 offline -> onTime', lateStatusForShift('shift1', H, at(12, 5), false), 'onTime')
check('late: shift1 12:11 offline -> late', lateStatusForShift('shift1', H, at(12, 11), false), 'late')
check('late: shift1 12:31 offline -> absent', lateStatusForShift('shift1', H, at(12, 31), false), 'absent')
check('late: shift1 11:50 -> notStarted', lateStatusForShift('shift1', H, at(11, 50), false), 'notStarted')
check('late: shift1 00:30 (before today\'s shift) -> notStarted', lateStatusForShift('shift1', H, at(0, 30), false), 'notStarted')
check('late: shift1 daytime shift over at 17:00 -> ended', lateStatusForShift('shift1', { shift1Start: 8, shift1End: 16, shift2Start: 15, shift2End: 3 }, at(17, 0), false), 'ended')
check('late: online at 12:30 -> onTime', lateStatusForShift('shift1', H, at(12, 30), true), 'onTime')
check('late: shift2 15:11 offline -> late', lateStatusForShift('shift2', H, at(15, 11), false), 'late')
check('late: shift2 15:31 offline -> absent', lateStatusForShift('shift2', H, at(15, 31), false), 'absent')
check('late: shift2 02:00 offline -> absent', lateStatusForShift('shift2', H, at(2, 0), false), 'absent')
check('late: shift2 14:00 -> notStarted', lateStatusForShift('shift2', H, at(14, 0), false), 'notStarted')
check('late: shift2 start date at 02:00 is yesterday 15:00', shiftStartDate('shift2', H, at(2, 0)).getHours(), 15)
check('late: shift2 start date at 02:00 is yesterday', shiftStartDate('shift2', H, at(2, 0)).getDate(), 5)
check('late: shift1 start date at 13:00 is today 12:00', shiftStartDate('shift1', H, at(13, 0)).getHours(), 12)

// (v87) الفتح القسري — بيغطي نسخة الشفت اللي بتبدأ بعد لحظة الفتح لحد
// نهايتها؛ الفخ: بعد نهاية شفت 2 (03:00) «قبل بداية شفت النهاردة»
// بتبقى صح تاني فوراً، فالتاريخ ضروري. atDay(day, h) = ديسمبر 2026.
const atDay = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m, 0, 0)
check('forceOpen: shift2 duration 720', shiftDurationMinutes('shift2', H), 720)
check('forceOpen: shift1 duration 720', shiftDurationMinutes('shift1', H), 720)
check('forceOpen: shift2 end date Dec 6 15:00 -> Dec 7 03:00', shiftEndDate('shift2', H, atDay(6, 15)).getDate(), 7)
check('forceOpen: shift2 end hour is 03:00', shiftEndDate('shift2', H, atDay(6, 15)).getHours(), 3)
check('forceOpen: shift2 opened 13:00, now 13:30 -> valid', forceOpenStillValid('shift2', H, atDay(6, 13).getTime(), atDay(6, 13, 30)), true)
check('forceOpen: shift2 opened 13:00, now 16:00 (active) -> valid', forceOpenStillValid('shift2', H, atDay(6, 13).getTime(), atDay(6, 16)), true)
check('forceOpen: shift2 opened 13:00, now Dec 7 02:00 (active) -> valid', forceOpenStillValid('shift2', H, atDay(6, 13).getTime(), atDay(7, 2)), true)
check('forceOpen: shift2 opened 13:00, now Dec 7 03:05 (ended) -> invalid', forceOpenStillValid('shift2', H, atDay(6, 13).getTime(), atDay(7, 3, 5)), false)
check('forceOpen: shift2 opened 13:00, now Dec 7 13:00 -> invalid', forceOpenStillValid('shift2', H, atDay(6, 13).getTime(), atDay(7, 13)), false)
check('forceOpen: shift2 opened 16:00 mid-shift, now Dec 7 02:00 -> valid', forceOpenStillValid('shift2', H, atDay(6, 16).getTime(), atDay(7, 2)), true)
check('forceOpen: shift2 opened 16:00 mid-shift, now Dec 7 03:05 -> invalid', forceOpenStillValid('shift2', H, atDay(6, 16).getTime(), atDay(7, 3, 5)), false)
check('forceOpen: shift2 opened 04:00 post-end, now 13:00 -> valid (covers today)', forceOpenStillValid('shift2', H, atDay(6, 4).getTime(), atDay(6, 13)), true)
check('forceOpen: shift1 opened 10:00, now 11:00 -> valid', forceOpenStillValid('shift1', H, atDay(6, 10).getTime(), atDay(6, 11)), true)
check('forceOpen: shift1 opened 10:00, now 13:00 (active) -> valid', forceOpenStillValid('shift1', H, atDay(6, 10).getTime(), atDay(6, 13)), true)
check('forceOpen: shift1 opened 10:00, now Dec 7 00:05 (ended) -> invalid', forceOpenStillValid('shift1', H, atDay(6, 10).getTime(), atDay(7, 0, 5)), false)
check('forceOpen: null -> invalid', forceOpenStillValid('shift2', H, null, atDay(6, 13)), false)
check('forceOpen: undefined -> invalid', forceOpenStillValid('shift2', H, undefined, atDay(6, 13)), false)

// (v69) فصل الأدوار والتوجيه — مندوب التوصيل مطاعم بس، كابتن المشاوير
// مشاوير ركاب + طلب خاص؛ التوكتوك مشاوير بس (مطاعم مستبعدة).
check('role: explicit rider wins', driverRoleOf({ role: 'rider', vehicleType: 'motorcycle' }), 'rider')
check('role: explicit courier wins', driverRoleOf({ role: 'courier', vehicleType: 'tuk-tuk' }), 'courier')
check('role: tuk-tuk without role -> rider', driverRoleOf({ vehicleType: 'tuk-tuk' }), 'rider')
check('role: motorcycle without role -> courier', driverRoleOf({ vehicleType: 'motorcycle' }), 'courier')
check('role: empty doc -> courier', driverRoleOf({}), 'courier')
check('routing: courier + restaurant -> yes', roleAllowsService('courier', 'motorcycle', 'restaurant'), true)
check('routing: courier + delivery (errand) -> no', roleAllowsService('courier', 'motorcycle', 'delivery'), false)
check('routing: courier + ride_tuktuk -> no', roleAllowsService('courier', 'motorcycle', 'ride_tuktuk'), false)
check('routing: rider motorcycle + delivery -> yes', roleAllowsService('rider', 'motorcycle', 'delivery'), true)
check('routing: rider tuk-tuk + delivery -> yes', roleAllowsService('rider', 'tuk-tuk', 'delivery'), true)
check('routing: rider tuk-tuk + restaurant -> no', roleAllowsService('rider', 'tuk-tuk', 'restaurant'), false)
check('routing: rider tuk-tuk + ride_motorcycle -> no', roleAllowsService('rider', 'tuk-tuk', 'ride_motorcycle'), false)
check('routing: rider motorcycle + ride_motorcycle -> yes', roleAllowsService('rider', 'motorcycle', 'ride_motorcycle'), true)
check('routing: rider motorcycle + restaurant -> no', roleAllowsService('rider', 'motorcycle', 'restaurant'), false)

// (v72) التسجيل الذاتي = كابتن مشاوير بس — مفيش اختيار دور عند التسجيل:
// الدور ثابت rider، والاختيار الوحيد هو المركبة (مفيش افتراضي).
check('v72 registration: new driver role is rider (no role choice)', registrationRoleForNewDriver(), 'rider')
check('v72 vehicle pick: nothing chosen -> not ready', vehiclePickReady(null), false)
check('v72 vehicle pick: tuk-tuk ready', vehiclePickReady('tuk-tuk'), true)
check('v72 vehicle pick: motorcycle ready', vehiclePickReady('motorcycle'), true)

// (v72) طلب انضمام كمندوب مطاعم — بيتحفظ pending، وطلب معلّق واحد
// بس بيمنع طلب تاني، والموافقة بتقلب الدور لمندوب (موتوسيكل).
const JOIN_NOW = 1796580000000
const joinApp = newCourierApplication('D-201550364699', 'كابتن-4699', '+201550364699', 'motorcycle', JOIN_NOW)
check('v72 join: new application is pending', joinApp.status, 'pending')
check('v72 join: application keeps driver + phone + vehicle', `${joinApp.driverCode}|${joinApp.phone}|${joinApp.vehicle}`, 'D-201550364699|+201550364699|motorcycle')
check('v72 join: pending blocks a second request', hasPendingApplication([joinApp], 'D-201550364699'), true)
check('v72 join: other driver not blocked', hasPendingApplication([joinApp], 'D-201550364698'), false)
check('v72 join: decided request does not block', hasPendingApplication([{ ...joinApp, status: 'rejected' }], 'D-201550364699'), false)
check('v72 join: approval flips role to courier', courierApplicationDecision(joinApp, true, '+201550364683', JOIN_NOW + 1000).driverPatch?.role, 'courier')
check('v72 join: approval forces motorcycle', courierApplicationDecision(joinApp, true, '+201550364683', JOIN_NOW + 1000).driverPatch?.vehicleType, 'motorcycle')
check('v72 join: approval marks application approved', courierApplicationDecision(joinApp, true, '+201550364683', JOIN_NOW + 1000).application.status, 'approved')
check('v72 join: rejection leaves role unchanged', courierApplicationDecision(joinApp, false, '+201550364683', JOIN_NOW + 1000).driverPatch, null)
check('v72 join: rejection marks application rejected', courierApplicationDecision(joinApp, false, '+201550364683', JOIN_NOW + 1000).application.status, 'rejected')

// (v83) طلب تسجيل كابتن جديد — طلب واحد لكل رقم، pending لحد القرار،
// والموافقة بتعلّمه approved، والرفض بيحفظ السبب، والتخطي بيرجّعه
// لآخر الطابور (الأقدم أولاً، والمتخطي بيتأخر حسب وقت التخطي).
const CAP_NOW = 1796860000000
const capApp = newCaptainApplication('+201550364699', 'كابتن-4699', 'motorcycle', 101, CAP_NOW)
check('v83 captain: new application is pending', capApp.status, 'pending')
check('v83 captain: id is the phone', capApp.id, '+201550364699')
check('v83 captain: keeps name + vehicle + appNo', `${capApp.name}|${capApp.vehicle}|${capApp.appNo}`, 'كابتن-4699|motorcycle|101')
check('v83 captain: approval marks approved', captainApplicationDecision(capApp, true, '+201550364683', CAP_NOW + 1000, '').status, 'approved')
check('v83 captain: approval clears reject reason', captainApplicationDecision(capApp, true, '+201550364683', CAP_NOW + 1000, '').rejectReason, null)
check('v83 captain: rejection stores reason', captainApplicationDecision(capApp, false, '+201550364683', CAP_NOW + 1000, 'الصورة مش واضحة').rejectReason, 'الصورة مش واضحة')
check('v83 captain: rejection without reason gets default', captainApplicationDecision(capApp, false, '+201550364683', CAP_NOW + 1000, '   ').rejectReason, 'من غير سبب محدد')
const capA = newCaptainApplication('+201550364691', 'أ', 'tuk-tuk', 101, CAP_NOW)
const capB = newCaptainApplication('+201550364692', 'ب', 'motorcycle', 102, CAP_NOW + 1000)
const capC = newCaptainApplication('+201550364693', 'ج', 'motorcycle', 103, CAP_NOW + 2000)
check('v83 captain: queue is oldest first', sortCaptainApplicationsQueue([capC, capA, capB]).map((a) => a.appNo), [101, 102, 103])
check('v83 captain: skipped goes to end of queue', sortCaptainApplicationsQueue([{ ...capA, skippedAt: CAP_NOW + 5000 }, capB, capC]).map((a) => a.appNo), [102, 103, 101])
check('v83 captain: two skipped keep skip order', sortCaptainApplicationsQueue([{ ...capA, skippedAt: CAP_NOW + 9000 }, { ...capB, skippedAt: CAP_NOW + 5000 }, capC]).map((a) => a.appNo), [103, 102, 101])

// (v70) نوع الأجر حسب الدور — المرتب للمناديب بس، كابتن المشاوير عمولة
check('pay kind: courier -> salary', driverPayKind('courier'), 'salary')
check('pay kind: rider -> commission', driverPayKind('rider'), 'commission')

// (v70) نص تنبيه التأخر/الغياب عن الشفت — بلا تكرار «الشفت» (التسمية
// نفسها بتبدأ بـ«الشفت الأول»، فمفيش «الشفت» قبلها).
const SHIFT1 = 'الشفت الأول (12 ظهراً – 12 بالليل)'
check('absent alert exact text', absentShiftAlertMessage('كابتن-4683', SHIFT1), '🚫 غايب عن الشفت — كابتن-4683 مدخلش الشفت الأول (12 ظهراً – 12 بالليل) من 30 دقيقة')
check('absent alert has no doubled الشفت', absentShiftAlertMessage('كابتن-4683', SHIFT1).includes('الشفت الشفت'), false)
check('late alert exact text', lateShiftAlertMessage('كابتن-4683', SHIFT1, '12:00 م'), '⏰ متأخر على الشفت — كابتن-4683 لسه مدخلش الشفت الأول (12 ظهراً – 12 بالليل) (بدأ 12:00 م)')
check('late alert has no doubled الشفت', lateShiftAlertMessage('كابتن-4683', SHIFT1, '12:00 م').includes('الشفت الشفت'), false)
// (v71) اسم السواق الفاضي في تنبيهات المراقبة — بيتبدل بـ displayDriverName fallback
check('empty driver name in late alert -> كابتن-4683', lateShiftAlertMessage(displayDriverName({ name: '', phone: '+201550364683' }), SHIFT1, '12:00 م'), '⏰ متأخر على الشفت — كابتن-4683 لسه مدخلش الشفت الأول (12 ظهراً – 12 بالليل) (بدأ 12:00 م)')
check('blank driver name in absent alert -> كابتن-4683', absentShiftAlertMessage(displayDriverName({ name: '   ', phone: '01550364683' }), SHIFT1), '🚫 غايب عن الشفت — كابتن-4683 مدخلش الشفت الأول (12 ظهراً – 12 بالليل) من 30 دقيقة')
check('late alert has no doubled space after —', lateShiftAlertMessage(displayDriverName({ name: '', phone: '+201550364683' }), SHIFT1, '12:00 م').includes('—  '), false)
check('absent alert has no doubled space after —', absentShiftAlertMessage(displayDriverName({ name: '', phone: '+201550364683' }), SHIFT1).includes('—  '), false)
check('driverTitle empty name -> كابتن-4683', driverTitle({ name: '', phone: '+201550364683' }), 'كابتن-4683')

// (v73) خصم العمولة عند المطعم — المندوب بيدفع 90% والعمولة 10%
check('v73 pay 100 -> 90', payToRestaurantFor(100), 90)
check('v73 commission 100 -> 10', commissionDeductedFor(100), 10)
check('v73 pay 65 -> 59', payToRestaurantFor(65), 59)
check('v73 commission 65 -> 6', commissionDeductedFor(65), 6)
check('v73 pay 170 -> 153', payToRestaurantFor(170), 153)
check('v73 commission 170 -> 17', commissionDeductedFor(170), 17)
check('v73 pay+commission = food', payToRestaurantFor(65) + commissionDeductedFor(65), 65)
check('v73 custom rate 15%: pay 100 -> 85', payToRestaurantFor(100, 0.15), 85)
check('v73 custom rate 5%: pay 100 -> 95', payToRestaurantFor(100, 0.05), 95)
// (v73) القاعدة على تمن الأكل الكامل (قبل الخصم) — المطعم بيصفّي نفس
// اللي كان بيصفيه، والعميل بيدفع نفس اللي كان بيدفعه.
check('v73 discounted: food 100 discount 20 -> pay still 90', payToRestaurantFor(100), 90)
check('v73 discounted: food charged is 80', foodChargedFor({ foodTotal: 100, discountEgp: 20 }), 80)
check('v73 discounted: no discount -> charged = food', foodChargedFor({ foodTotal: 65 }), 65)
check('v73 model: courier-deduct is v73', isCourierDeductOrder({ commissionModel: 'courier-deduct' }), true)
check('v73 model: legacy is not v73', isCourierDeductOrder({ commissionModel: 'legacy' }), false)
check('v73 model: old order without field is legacy', isCourierDeductOrder({}), false)
// (v73) مبلغ الإرجاع = اللي اتدفع فعلاً (90%) مش تمن الأكل الكامل
check('v73 return: paid 90 of 100 -> 90', returnAmountFor({ foodTotal: 100, paidToRestaurant: 90 }), 90)
check('v73 return: legacy order -> full food', returnAmountFor({ foodTotal: 100 }), 100)
check('v73 return: explicit returnAmount wins', returnAmountFor({ foodTotal: 100, paidToRestaurant: 90, returnAmount: 85 }), 85)
// (v73) تاريخ القاهرة لمفتاح مستحق اليوم — مستقل عن منطقة الجهاز
check('v73 cairo date: 23:30 UTC Dec 8 -> Dec 9 Cairo', cairoDateStr(Date.UTC(2026, 11, 8, 23, 30)), '2026-12-09')
check('v73 cairo date: 21:30 UTC Dec 8 -> Dec 8 Cairo', cairoDateStr(Date.UTC(2026, 11, 8, 21, 30)), '2026-12-08')

// (v73) البريك — ساعة في الشفت، مرة أو متقطعة
const BREAK_KEY = breakShiftKeyFor('D-201550364683', 'shift1', shiftStartDate('shift1', H, at(13, 0)).getTime())
check('v73 break: shift key format', BREAK_KEY, 'D-201550364683-2026-12-06-shift1')
check('v73 break: fresh shift remaining 60', breakRemainingMinutes({ breakStartedAt: null, breakUsedMinutes: 0, breakShiftKey: BREAK_KEY }, BREAK_KEY, JOIN_NOW), 60)
check('v73 break: not on break', isDriverOnBreak({ breakStartedAt: null }), false)
check('v73 break: on break', isDriverOnBreak({ breakStartedAt: JOIN_NOW }), true)
check('v73 break: 20 min elapsed -> remaining 40', breakRemainingMinutes({ breakStartedAt: JOIN_NOW, breakUsedMinutes: 0, breakShiftKey: BREAK_KEY }, BREAK_KEY, JOIN_NOW + 20 * 60 * 1000), 40)
check('v73 break: used 40 + elapsed 20 -> remaining 0', breakRemainingMinutes({ breakStartedAt: JOIN_NOW, breakUsedMinutes: 40, breakShiftKey: BREAK_KEY }, BREAK_KEY, JOIN_NOW + 20 * 60 * 1000), 0)
check('v73 break: used 60 -> remaining 0', breakRemainingMinutes({ breakStartedAt: null, breakUsedMinutes: 60, breakShiftKey: BREAK_KEY }, BREAK_KEY, JOIN_NOW), 0)
check('v73 break: used from another shift ignored', breakRemainingMinutes({ breakStartedAt: null, breakUsedMinutes: 60, breakShiftKey: 'D-201550364683-2026-12-05-shift1' }, BREAK_KEY, JOIN_NOW), 60)
// (v73) الاختصار اللي بيعرض المتبقي من مفتاح الشفت نفسه — شريط
// البريك عند المندوب + قايمة الفاضيين في المتابعة.
check('v73 break: forShift fresh 60', breakRemainingForShift({ code: 'D-201550364683', breakStartedAt: null, breakUsedMinutes: 0, breakShiftKey: BREAK_KEY }, 'shift1', H, JOIN_NOW), 60)
check('v73 break: forShift 20 elapsed -> 40', breakRemainingForShift({ code: 'D-201550364683', breakStartedAt: JOIN_NOW, breakUsedMinutes: 0, breakShiftKey: BREAK_KEY }, 'shift1', H, JOIN_NOW + 20 * 60 * 1000), 40)
check('v73 break: elapsed 0 when not on break', breakElapsedMinutes({ breakStartedAt: null }, JOIN_NOW), 0)
check('v73 break: elapsed 25 min', breakElapsedMinutes({ breakStartedAt: JOIN_NOW }, JOIN_NOW + 25 * 60 * 1000), 25)

if (failures > 0) {
  throw new Error(`${failures} test(s) FAILED`)
}
console.log('All pricing tests passed.')
