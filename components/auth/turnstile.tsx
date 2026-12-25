"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type { TurnstileAction } from "@/lib/auth/turnstile";

const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

type TurnstileApi = {
  render(node: HTMLElement, options: {
    sitekey: string;
    action: TurnstileAction;
    size: "flexible";
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
  }): string;
  remove(id: string): void;
};

function Challenge({ action, onToken }: {
  action: TurnstileAction;
  onToken: (token: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
    if (!ready || !sitekey || !container.current || !api) return;
    const id = api.render(container.current, {
      sitekey,
      action,
      size: "flexible",
      callback: (token) => {
        setFailed(false);
        onToken(token);
      },
      "expired-callback": () => onToken(""),
      "error-callback": () => {
        onToken("");
        setFailed(true);
      },
    });
    return () => api.remove(id);
  }, [action, onToken, ready]);

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)} onError={() => setFailed(true)} />
      <div ref={container} />
      {failed && <p role="alert">The security check failed. Reload the page to retry.</p>}
    </>
  );
}

export function useTurnstile(action: TurnstileAction) {
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  return {
    token,
    ready: !sitekey || !!token,
    widget: sitekey ? <Challenge key={attempt} action={action} onToken={setToken} /> : null,
    reset() {
      setToken("");
      setAttempt((value) => value + 1);
    },
  };
}
