import {
  ensureSessionRestored,
  getAutoLockAt,
  getVaultStatus,
  lockVault,
} from './vaultSession'

export const AUTO_LOCK_ALARM = 'envault-auto-lock'
export const KEEP_ALIVE_ALARM = 'envault-keepalive'

export async function scheduleAutoLock(autoLockAt: number): Promise<void> {
  const when = Math.max(autoLockAt, Date.now() + 1000)
  await chrome.alarms.create(AUTO_LOCK_ALARM, { when })
  // Keep SW from going fully idle while unlocked (best-effort)
  await chrome.alarms.create(KEEP_ALIVE_ALARM, { periodInMinutes: 1 })
}

export async function clearAutoLockAlarm(): Promise<void> {
  await chrome.alarms.clear(AUTO_LOCK_ALARM)
  await chrome.alarms.clear(KEEP_ALIVE_ALARM)
}

export function registerAutoLockListener(): void {
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === KEEP_ALIVE_ALARM) {
      void ensureSessionRestored()
      return
    }
    if (alarm.name !== AUTO_LOCK_ALARM) return
    void (async () => {
      await ensureSessionRestored()
      if (getVaultStatus() !== 'unlocked') return
      const until = getAutoLockAt()
      if (until && Date.now() >= until) {
        await lockVault()
        await clearAutoLockAlarm()
      }
    })()
  })

  // Restore session as soon as the worker boots
  void ensureSessionRestored().then(async (status) => {
    if (status === 'unlocked') {
      const until = getAutoLockAt()
      if (until) await scheduleAutoLock(until)
    }
  })
}
