"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

interface SandboxProps {
  htmlContent: string;
  cssContent: string;
  jsContent: string;
  executionId: number;
  onResult?: (result: SandboxResult) => void;
}

export type SandboxResult = {
  success: boolean;
  error?: string;
  logs: unknown[];
};

export function Sandbox({ htmlContent, cssContent, jsContent, executionId, onResult }: SandboxProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isReady, setIsReady] = useState(false);

  useLayoutEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow || event.origin !== 'null') return;
      if (event.data?.type === 'SANDBOX_READY') {
        setIsReady(true);
      } else if (event.data?.type === 'SANDBOX_RESULT') {
        const result = event.data.payload;
        if (typeof result?.success === 'boolean' && Array.isArray(result.logs)) {
          onResult?.({ success: result.success, logs: result.logs.slice(0, 100), error: typeof result.error === 'string' ? result.error.slice(0, 8000) : undefined });
        }
      }
    };

    window.addEventListener('message', handleMessage);
    iframeRef.current?.contentWindow?.postMessage({ type: 'SANDBOX_PING' }, '*');
    return () => window.removeEventListener('message', handleMessage);
  }, [onResult]);

  useEffect(() => {
    if (!isReady || !iframeRef.current?.contentWindow) return;

    // Send code to iframe for execution
    iframeRef.current.contentWindow.postMessage({
      type: 'EXECUTE',
      payload: { html: htmlContent, css: cssContent, js: jsContent }
    }, '*');
  }, [htmlContent, cssContent, jsContent, executionId, isReady]);

  // The runner script injected into the iframe
  const runnerScript = `
    const logs = [];
    const originalConsoleLog = console.log;
    console.log = (...args) => {
      if (logs.length < 100) logs.push(args.map(value => {
        try { return (typeof value === "string" ? value : JSON.stringify(value) ?? String(value)).slice(0, 1000); }
        catch { return "[Unserializable value]"; }
      }));
      originalConsoleLog(...args);
    };

    window.addEventListener('message', (event) => {
      if (event.source !== window.parent) return;
      if (event.data?.type === 'SANDBOX_PING') {
        window.parent.postMessage({ type: 'SANDBOX_READY' }, '*');
      } else if (event.data?.type === 'EXECUTE') {
        const { html, css, js } = event.data.payload;
        
        try {
          // Clear previous state
          document.body.innerHTML = html;
          
          let styleEl = document.getElementById('sandbox-styles');
          if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'sandbox-styles';
            document.head.appendChild(styleEl);
          }
          styleEl.textContent = css;
          
          // Clear logs before execution
          logs.length = 0;

          // Execute JS
          // Using a new Function is safer than eval in this context,
          // but we're already in a sandboxed iframe.
          const executeUserCode = new Function(js);
          executeUserCode();

          window.parent.postMessage({
            type: 'SANDBOX_RESULT',
            payload: { success: true, logs: [...logs] }
          }, '*');
        } catch (err) {
          window.parent.postMessage({
            type: 'SANDBOX_RESULT',
          payload: { success: false, error: err instanceof Error ? err.message : String(err), logs: [...logs] }
          }, '*');
        }
      }
    });

    window.parent.postMessage({ type: 'SANDBOX_READY' }, '*');
  `;

  const iframeSrc = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
        <title>Sandbox</title>
        <style>
          body { margin: 0; padding: 16px; font-family: sans-serif; }
        </style>
      </head>
      <body>
        <script>
          ${runnerScript}
        </script>
      </body>
    </html>
  `;

  return (
    <iframe
      ref={iframeRef}
      className="w-full h-full border rounded-md bg-white"
      sandbox="allow-scripts"
      srcDoc={iframeSrc}
      onLoad={() => setIsReady(true)}
      title="Code Sandbox"
    />
  );
}
