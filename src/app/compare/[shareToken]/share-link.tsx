"use client";

import { useState } from "react";

export function ShareLink() {
  const [message, setMessage] = useState("");

  async function share() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied. Anyone with it can see these quotes, but not your contact details.");
    } catch {
      setMessage(`Copy this link: ${url}`);
    }
  }

  return (
    <div>
      <button type="button" className="secondary" onClick={share}>
        Copy share link
      </button>
      <p className="hint" role="status" style={{ overflowWrap: "anywhere", maxWidth: 320 }}>
        {message}
      </p>
    </div>
  );
}
