async function readJson(response) {
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.message || "Could not enable notifications.");
  }
  return result;
}

function applicationServerKey(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const decoded = window.atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

function isIosDevice() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isInstalledPwa() {
  return navigator.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches;
}

export async function enablePushNotifications() {
  if (isIosDevice() && !isInstalledPwa()) {
    throw new Error(
      "On iPhone, add SWink to your Home Screen first, then open it from the Home Screen icon to enable notifications.",
    );
  }

  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    throw new Error("Push notifications are not supported by this browser.");
  }

  const permission = await window.Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Allow notifications in your browser settings to enable alerts.");
  }

  console.info("[push] Registering service worker before subscribing");
  const registeredWorker = await navigator.serviceWorker.register("/sw.js");
  console.info("[push] Service worker registration resolved", registeredWorker.scope);
  console.info("[push] Waiting for an active service worker");
  const registration = await navigator.serviceWorker.ready;
  console.info("[push] Service worker is ready", registration.active?.state);

  const keyResult = await readJson(await fetch("/api/push/public-key"));
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    console.info("[push] Subscribing with the backend VAPID public key");
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(keyResult.publicKey),
    });
  }
  console.info("[push] Sending subscription to /api/push/subscribe");
  await readJson(await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: subscription.toJSON() }),
  }));
  console.info("[push] Subscription saved");
}
