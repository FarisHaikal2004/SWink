self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    console.error("Could not parse push notification payload:", error);
  }

  event.waitUntil(self.registration.showNotification(payload.title || "SWink", {
    body: payload.body || "",
    icon: "/logo.png",
    data: { url: payload.url || "/dashboard/quotations" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data?.url || "/dashboard/quotations", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url === destination);
      return existing ? existing.focus() : self.clients.openWindow(destination);
    }),
  );
});
