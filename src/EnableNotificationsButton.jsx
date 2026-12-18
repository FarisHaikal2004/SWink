import { useState } from "react";
import { ErrorBanner, PrimaryButton } from "./components.jsx";
import { enablePushNotifications } from "./pushNotifications.js";

export default function EnableNotificationsButton() {
  const [loading, setLoading] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");

  async function enable() {
    setLoading(true);
    setError("");
    try {
      await enablePushNotifications();
      setEnabled(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      {!enabled && (
        <PrimaryButton type="button" loading={loading} onClick={enable}>
          Enable Notifications
        </PrimaryButton>
      )}
      {enabled && (
        <p role="status" className="text-sm font-medium text-success">
          Notifications enabled.
        </p>
      )}
      {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}
    </div>
  );
}
