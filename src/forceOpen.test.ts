// Node logic test for the v87-fix-3 force-open flow — run with:
//   node src/forceOpen.test.ts   (Node 24 strips types by default)
// Replays the exact login/restore decisions on the REAL audit values
// (force-open 2026-12-10 13:52, courier on shift2 15:00-03:00, live
// admin hours) with GPS UNAVAILABLE, and proves the courier stays
// online with the flag preserved — the live audit 13:52-13:54 failed
// exactly here: finishAuth rebuilt the driver from defaultDriver()
// (shiftForceOpenAt: null) and wrote the whole object back, wiping the
// flag the monitoring session had just written seconds earlier.
import { forceOpenHoldsFor, forceOpenStillValid, restoreDriverServerFields, shiftActiveAt } from './pricing.ts'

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

const H = { shift1Start: 12, shift1End: 24, shift2Start: 15, shift2End: 3 }
// Audit values, local-time constructor like pricing.test.ts (shift logic
// uses getHours(), so the test is TZ-consistent by construction).
const FORCE_OPEN_AT = new Date(2026, 11, 10, 13, 52, 20).getTime()
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m, 0, 0)

// (1) forceOpenStillValid on the real audit values: force-open 13:52 for
// shift2 15-03 covers until 03:00 next day.
check('valid: at force-open 13:52', forceOpenStillValid('shift2', H, FORCE_OPEN_AT, at(10, 13, 52)), true)
check('valid: 14:30 same day', forceOpenStillValid('shift2', H, FORCE_OPEN_AT, at(10, 14, 30)), true)
check('valid: 16:00 mid-shift', forceOpenStillValid('shift2', H, FORCE_OPEN_AT, at(10, 16, 0)), true)
check('valid: 02:00 next day', forceOpenStillValid('shift2', H, FORCE_OPEN_AT, at(11, 2, 0)), true)
check('valid: 03:00 next day (end exclusive)', forceOpenStillValid('shift2', H, FORCE_OPEN_AT, at(11, 3, 0)), false)
check('valid: next day 13:52', forceOpenStillValid('shift2', H, FORCE_OPEN_AT, at(11, 13, 52)), false)
check('valid: null flag', forceOpenStillValid('shift2', H, null, at(10, 13, 52)), false)
check('shift2 inactive at 13:52 (pre-shift window)', shiftActiveAt('shift2', H, at(10, 13, 52)), false)

// (2) forceOpenHoldsFor — the shared gate used by finishAuth + restore.
check('holds: shift2 + flag before shift', forceOpenHoldsFor('shift2', H, FORCE_OPEN_AT, at(10, 13, 52)), true)
check('holds: shift2 + flag mid-shift', forceOpenHoldsFor('shift2', H, FORCE_OPEN_AT, at(10, 16, 0)), true)
check('holds: shift2 + expired flag', forceOpenHoldsFor('shift2', H, FORCE_OPEN_AT, at(11, 3, 0)), false)
check('holds: null flag', forceOpenHoldsFor('shift2', H, null, at(10, 13, 52)), false)
check('holds: no-shift courier + flag (until admin closes)', forceOpenHoldsFor('none', H, FORCE_OPEN_AT, at(11, 13, 52)), true)
check('holds: no-shift courier, no flag', forceOpenHoldsFor('none', H, null, at(10, 13, 52)), false)

// (3) restoreDriverServerFields preserves the flag (the old version
// dropped it, so finishAuth rebuilt the driver with null).
const serverDoc = { shift: 'shift2', monthlySalary: 8000, owedToAdmin: 0, onlineSince: FORCE_OPEN_AT, breakStartedAt: null, breakUsedMinutes: 0, breakShiftKey: null, shiftForceOpenAt: FORCE_OPEN_AT }
const restored = restoreDriverServerFields(serverDoc as unknown as Record<string, unknown>)
check('restore: flag preserved', restored.shiftForceOpenAt, FORCE_OPEN_AT)
check('restore: shift preserved', restored.shift, 'shift2')
check('restore: non-number flag dropped', restoreDriverServerFields({ shiftForceOpenAt: 'x' } as unknown as Record<string, unknown>).shiftForceOpenAt, null)
check('restore: missing flag -> null', restoreDriverServerFields({} as unknown as Record<string, unknown>).shiftForceOpenAt, null)

// (4) finishAuth decision, mirroring the fixed branch exactly:
// server says online + valid flag, GPS unavailable in this session.
function simulateFinishAuthOnline(doc: { online?: unknown; shiftForceOpenAt?: unknown; shift?: unknown }, gpsOk: boolean, now: Date): { online: boolean; shiftForceOpenAt: number | null } {
  const r = restoreDriverServerFields(doc as unknown as Record<string, unknown>)
  const restoredOnline = (doc.online as boolean) ?? false
  const holds = forceOpenHoldsFor(r.shift, H, r.shiftForceOpenAt, now)
  // Fixed branch: flag bypasses GPS validation; otherwise GPS decides.
  const validatedOk = restoredOnline ? (holds ? true : gpsOk) : false
  // Fixed build: flag comes from the server doc, never defaultDriver().
  return { online: validatedOk, shiftForceOpenAt: r.shiftForceOpenAt }
}
const auditDoc = { online: true, shift: 'shift2', shiftForceOpenAt: FORCE_OPEN_AT, currentLat: null, currentLng: null }
check('finishAuth: force-open + no GPS -> stays online, flag kept',
  simulateFinishAuthOnline(auditDoc, false, at(10, 13, 52)), { online: true, shiftForceOpenAt: FORCE_OPEN_AT })
check('finishAuth: force-open + no GPS, 60s later -> still online',
  simulateFinishAuthOnline(auditDoc, false, at(10, 13, 53)), { online: true, shiftForceOpenAt: FORCE_OPEN_AT })
check('finishAuth: force-open + no GPS, after reload at 14:05 -> still online',
  simulateFinishAuthOnline(auditDoc, false, at(10, 14, 5)), { online: true, shiftForceOpenAt: FORCE_OPEN_AT })
check('finishAuth: expired flag + no GPS -> offline (covered shift ended)',
  simulateFinishAuthOnline(auditDoc, false, at(11, 3, 5)), { online: false, shiftForceOpenAt: FORCE_OPEN_AT })
check('finishAuth: no flag + no GPS -> offline (normal restore)',
  simulateFinishAuthOnline({ online: true, shift: 'shift2', shiftForceOpenAt: null }, false, at(10, 13, 52)), { online: false, shiftForceOpenAt: null })
check('finishAuth: no flag + GPS ok -> online (normal restore)',
  simulateFinishAuthOnline({ online: true, shift: 'shift2', shiftForceOpenAt: null }, true, at(10, 16, 0)), { online: true, shiftForceOpenAt: null })

// (5) Restore-effect decision, mirroring the fixed branch: the flag is
// checked BEFORE validateRestoredOnline, so a GPS failure can no longer
// write online:false before the flag is consulted.
function simulateRestoreDecision(doc: { online?: unknown; shiftForceOpenAt?: unknown; shift?: unknown; role?: unknown }, gpsOk: boolean, now: Date): { callsGpsValidation: boolean; online: boolean } {
  const serverOnline = (doc.online as boolean) ?? false
  if (!serverOnline) return { callsGpsValidation: false, online: false }
  const r = restoreDriverServerFields(doc as unknown as Record<string, unknown>)
  const bypass = doc.role === 'courier' && forceOpenHoldsFor(r.shift, H, r.shiftForceOpenAt, now)
  if (bypass) return { callsGpsValidation: false, online: true }
  return { callsGpsValidation: true, online: gpsOk }
}
check('restore: force-open skips GPS validation, stays online',
  simulateRestoreDecision({ online: true, shift: 'shift2', shiftForceOpenAt: FORCE_OPEN_AT, role: 'courier' }, false, at(10, 13, 52)),
  { callsGpsValidation: false, online: true })
check('restore: expired flag falls through to GPS (fails -> offline)',
  simulateRestoreDecision({ online: true, shift: 'shift2', shiftForceOpenAt: FORCE_OPEN_AT, role: 'courier' }, false, at(11, 3, 5)),
  { callsGpsValidation: true, online: false })

// (6) The old behavior, documented as the root cause: GPS failure +
// rebuild from defaultDriver() (flag null) wrote {online:false,
// shiftForceOpenAt:null} — exactly the live doc state after the audit
// (updateTime 13:52:52, the captain-login second).
function simulateOldFinishAuth(doc: { online?: unknown }, gpsOk: boolean): { online: boolean; shiftForceOpenAt: number | null } {
  const restoredOnline = (doc.online as boolean) ?? false
  const validatedOk = restoredOnline ? gpsOk : false
  return { online: validatedOk, shiftForceOpenAt: null /* defaultDriver() */ }
}
check('OLD (root cause): force-open + no GPS -> online false, flag wiped',
  simulateOldFinishAuth({ online: true }, false), { online: false, shiftForceOpenAt: null })

if (failures > 0) {
  throw new Error(`${failures} test(s) FAILED`)
}
console.log('All force-open tests passed.')
