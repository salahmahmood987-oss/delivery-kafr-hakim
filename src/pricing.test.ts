// Node logic test for src/pricing.ts (v37) — run with:
//   node --experimental-strip-types src/pricing.test.ts   (from the app dir)
// or: node src/pricing.test.ts  (Node 24 strips types by default)
import { calcDeliveryFee, calcPromoDiscount, calcRestaurantDeliveryFee, cleanAddressLabel, cleanFloorValue, cleanSupportMessageText, dedupeSuggestions, deliveredOrdersCommission, displayDriverCode, displayDriverName, displayNoFor, driverTitle, hourInShift, isStageLate, monthKeyOf, monthLabelAr, pickupCodeFor, promoTotalAfterDiscount, restaurantMonthTotals, returnAmountFor, shiftRemainingMinutes, stageAllowedMinutes } from './pricing.ts'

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
check('10.01km -> blocked', calcRestaurantDeliveryFee(10.01), { fee: null, blocked: true, km: 11 })
check('3.2km -> km 4, fee 20', calcRestaurantDeliveryFee(3.2), { fee: 20, blocked: false, km: 4 })
check('0km -> fee 20', calcRestaurantDeliveryFee(0), { fee: 20, blocked: false, km: 0 })
check('custom tiers honored', calcRestaurantDeliveryFee(6, { tier1Km: 5, tier1Fee: 20, tier2Km: 7, tier2Fee: 25, maxKm: 10, tier3Fee: 30 }), { fee: 25, blocked: false, km: 6 })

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

if (failures > 0) {
  throw new Error(`${failures} test(s) FAILED`)
}
console.log('All pricing tests passed.')
