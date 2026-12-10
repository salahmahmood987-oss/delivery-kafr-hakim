// Node logic test for the v46 nav display smoothing in src/nav.ts — run with:
//   node src/nav.test.ts   (from the app dir; Node 24 strips types by default)
import { navChooserTargetForOrder, navChooserTargetForRide, nextNavDisplay, OSRM_TIMEOUT_MS } from './nav.ts'
import type { NavDisplayState } from './nav.ts'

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

const empty: NavDisplayState = { shown: null, pending: null }

// (v46) أول قيمة بتتعرض فوراً
check('first value adopts immediately', nextNavDisplay(empty, { remainingM: 5000, distM: 800 }, 1000, false), {
  shown: { remainingM: 5000, distM: 800 },
  pending: null,
})

// (v46) null بيمسح المعروض
check('null clears display', nextNavDisplay({ shown: { remainingM: 5000, distM: 800 }, pending: null }, null, 1000, false), {
  shown: null,
  pending: null,
})

// (v46) فرق صغير (< 100 متر) — المعروض بيفضل زي ما هو، من غير مرشّح
const shown5k: NavDisplayState = { shown: { remainingM: 5000, distM: 800 }, pending: null }
check('small drift keeps shown', nextNavDisplay(shown5k, { remainingM: 4965, distM: 790 }, 1000, false), shown5k)
check('drift at 99m keeps shown', nextNavDisplay(shown5k, { remainingM: 4901, distM: 800 }, 1000, false), shown5k)

// (v46) فرق حقيقي (≥ 100 متر) — أول مرة: مرشّح بس، المعروض مبيتغيرش
check('real jump starts pending only', nextNavDisplay(shown5k, { remainingM: 4800, distM: 800 }, 1000, false), {
  shown: { remainingM: 5000, distM: 800 },
  pending: { value: { remainingM: 4800, distM: 800 }, since: 1000 },
})

// (v46) نفس القفزة بعد 5 ثواني — بتتبنّى
const pending: NavDisplayState = {
  shown: { remainingM: 5000, distM: 800 },
  pending: { value: { remainingM: 4800, distM: 800 }, since: 1000 },
}
check('same jump after 5s adopts', nextNavDisplay(pending, { remainingM: 4790, distM: 795 }, 6000, false), {
  shown: { remainingM: 4790, distM: 795 },
  pending: null,
})

// (v46) قفزة اتعكست قبل الـ 5 ثواني — مرشّح جديد، المعروض ثابت
check('jump reversed before 5s re-pends', nextNavDisplay(pending, { remainingM: 5100, distM: 800 }, 3000, false), {
  shown: { remainingM: 5000, distM: 800 },
  pending: { value: { remainingM: 5100, distM: 800 }, since: 3000 },
})

// (v46) التنطيطة اللحظية 13↔15 دقيقة: قفزة 13→15 دقيقة = ~500 متر متبقي،
/// لو رجعت بعد ثانيتين المعروض مبيتغيرش أبداً
const flicker: NavDisplayState = {
  shown: { remainingM: 5000, distM: 800 },
  pending: { value: { remainingM: 4500, distM: 800 }, since: 1000 },
}
check('flicker back within 5s never adopts', nextNavDisplay(flicker, { remainingM: 5050, distM: 810 }, 3000, false), {
  shown: { remainingM: 5000, distM: 800 },
  pending: null,
})

// (v46) الوصول بيتعرض فوراً حتى لو فرق كبير
check('arrival adopts immediately', nextNavDisplay(shown5k, { remainingM: 60, distM: 60 }, 1000, true), {
  shown: { remainingM: 60, distM: 60 },
  pending: null,
})

// (v46) المناورة «الآن» (< 15 متر) بتتعرض فوراً
check('maneuver now adopts immediately', nextNavDisplay(shown5k, { remainingM: 4900, distM: 10 }, 1000, false), {
  shown: { remainingM: 4900, distM: 10 },
  pending: null,
})

// (v73) هدف «اتجه للموقع» — المطعم قبل الاستلام، العميل بعد الاستلام
const REST = { lat: 30.0416, lng: 31.0466, name: 'كشري ابو اسلام' }
check('v73 chooser: preparing -> restaurant', navChooserTargetForOrder({ status: 'preparing', addressLat: 30.05, addressLng: 31.05, address: 'شارع اختبار' }, REST), { kind: 'restaurant', label: 'كشري ابو اسلام', lat: 30.0416, lng: 31.0466 })
check('v73 chooser: ready -> restaurant', navChooserTargetForOrder({ status: 'ready', addressLat: 30.05, addressLng: 31.05, address: 'شارع اختبار' }, REST)?.kind, 'restaurant')
check('v73 chooser: picked_up -> customer', navChooserTargetForOrder({ status: 'picked_up', addressLat: 30.05, addressLng: 31.05, address: 'شارع اختبار' }, REST), { kind: 'customer', label: 'شارع اختبار', lat: 30.05, lng: 31.05 })
check('v73 chooser: picked_up without coords -> null', navChooserTargetForOrder({ status: 'picked_up', addressLat: null, addressLng: null, address: 'شارع اختبار' }, REST), null)
check('v73 chooser: restaurant without coords -> null', navChooserTargetForOrder({ status: 'preparing', addressLat: 30.05, addressLng: 31.05, address: 'شارع اختبار' }, { lat: null, lng: null, name: 'كشري ابو اسلام' }), null)
check('v73 chooser: no restaurant -> null', navChooserTargetForOrder({ status: 'preparing', addressLat: 30.05, addressLng: 31.05, address: 'شارع اختبار' }, null), null)
// (v73) المشاوير — نقطة الركوب قبل الوصول، الوجهة بعد الوصول
const RIDE = { pickup: { lat: 30.1, lng: 31.1, label: 'نقطة الركوب' }, destination: { lat: 30.2, lng: 31.2, label: 'الوجهة' } }
check('v73 chooser ride: not arrived -> pickup', navChooserTargetForRide(RIDE, false), { kind: 'pickup', label: 'نقطة الركوب', lat: 30.1, lng: 31.1 })
check('v73 chooser ride: arrived -> destination', navChooserTargetForRide(RIDE, true), { kind: 'destination', label: 'الوجهة', lat: 30.2, lng: 31.2 })

// (v89) مهلة جلب OSRM 20 ثانية — 8 ثواني كانت بتموت على شبكة الموبايل الضعيفة
check('osrm timeout is 20s', OSRM_TIMEOUT_MS, 20000)

if (failures > 0) {
  throw new Error(`${failures} test(s) FAILED`)
}
console.log('All nav tests passed.')
