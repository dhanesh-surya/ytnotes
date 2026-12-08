"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

export function LogoutBanner() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    toast.success("You have been signed out successfully.");
    if (window.location.search.includes("logged_out=1")) {
      window.history.replaceState(null, "", "/");
    }
  }, []);

  if (dismissed) return null;

  return (
    <div className="container pt-3" role="status" aria-live="polite">
      <div className="alert alert-success alert-dismissible fade show d-flex align-items-center justify-content-between gap-2 mb-0 shadow-sm">
        <div className="d-flex align-items-center gap-2">
          <i className="fa-solid fa-circle-check flex-shrink-0" />
          <span>You have been signed out successfully.</span>
        </div>
        <button
          type="button"
          className="btn-close"
          aria-label="Close"
          onClick={() => setDismissed(true)}
        />
      </div>
    </div>
  );
}
