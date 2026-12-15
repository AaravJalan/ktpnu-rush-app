const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { HttpsError } = require("firebase-functions/v2/https");

// Outlive the reservation function's 60s timeout, but recover after a crash.
const LEASE_MS = 180_000;

async function withLock(ref, waitMs, run) {
  const owner = randomUUID();
  const deadline = Date.now() + waitMs;
  let backoff = 100;
  while (true) {
    const claim = await ref.transaction((current) => {
      const now = Date.now();
      if (current && current.expiresAt > now) return;
      return { owner, expiresAt: now + LEASE_MS };
    }, undefined, false);
    if (claim.committed) break;
    if (!waitMs) return false;
    if (Date.now() >= deadline) {
      throw new HttpsError("aborted", "This time is busy. Please try again.");
    }
    await delay(backoff + Math.random() * backoff);
    backoff = Math.min(500, backoff * 2);
  }

  try {
    return await run();
  } finally {
    // RTDB may start a transaction with a cold cache. Returning null for
    // null lets the server compare and retry with the actual stored value.
    try {
      await ref.transaction((current) => {
        if (current && current.owner !== owner) return;
        return null;
      }, undefined, false);
    } catch (error) {
      // A cleanup failure must not turn a confirmed booking into a retry.
      console.error("Reservation lock cleanup failed", error.message);
    }
  }
}

module.exports = { withLock };
