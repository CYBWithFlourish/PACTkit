"use client";

import { useState } from "react";

export function CodeBlock({ code, title }: { code: string; title?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-3 border border-line bg-ink">
      <div className="flex items-center justify-between border-b border-line px-3 py-2 text-xs text-white/60">
        <span>{title ?? "code"}</span>
        <button type="button" onClick={copy} className="text-emerald hover:text-white">
          {copied ? "copied" : "copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-6 text-white/90">{code}</pre>
    </div>
  );
}
