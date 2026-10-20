// Remembers *this device's own* in-progress farmer registration so the
// Join flow can resume after a refresh (e.g. the farmer left mid-way
// through connecting Telegram and comes back later). This is distinct
// from the old admin-side "known farmer IDs" workaround in
// localRegistry.js — that one existed only because D2 had no list-all
// endpoint; D04 added GET /api/farmers, so the admin dashboard no
// longer needs to guess/remember IDs client-side. This file is for a
// single farmer's own signup session, not an admin's farmer list.

const KEY = 'farmbrief:mySelfSignup';

export function getMySignup() {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setMySignup(data) {
  window.localStorage.setItem(KEY, JSON.stringify(data));
}

export function clearMySignup() {
  window.localStorage.removeItem(KEY);
}
