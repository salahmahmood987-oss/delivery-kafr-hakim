// Node logic test for src/pricing.ts (v34) — run with:
//   node --experimental-strip-types src/pricing.test.ts   (from the app dir)
// or: node src/pricing.test.ts  (Node 24 strips types by default)
import { calcDeliveryFee, displayNoFor, pickupCodeFor } from './pricing.ts'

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

// (C) delivery fee — 15 + 5/km, partial km rounds up
check('19km -> km 19, fee 110', calcDeliveryFee(15, 5, 19), { km: 19, fee: 110 })
check('19km food 25 -> total 135', 25 + calcDeliveryFee(15, 5, 19).fee, 135)
check('3.2km -> km 4, fee 35', calcDeliveryFee(15, 5, 3.2), { km: 4, fee: 35 })
check('4km -> fee 35', calcDeliveryFee(15, 5, 4), { km: 4, fee: 35 })
check('0km -> fee 15 (base only)', calcDeliveryFee(15, 5, 0), { km: 0, fee: 15 })
check('0.1km -> km 1, fee 20', calcDeliveryFee(15, 5, 0.1), { km: 1, fee: 20 })
check('fee clamped to FARE_MAX 500', calcDeliveryFee(15, 5, 200), { km: 200, fee: 500 })
check('fee clamped to FARE_MIN 5', calcDeliveryFee(1, 0, 0), { km: 0, fee: 5 })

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

if (failures > 0) {
  throw new Error(`${failures} test(s) FAILED`)
}
console.log('All pricing tests passed.')
