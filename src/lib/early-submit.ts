type EarlyForm = HTMLFormElement & { wasSent?: boolean };

/**
 * Holds back a form that's sent before React listens for it. Without this, the
 * browser would load the page again, and what was filled in would be lost. Once
 * React runs, it always prevents that itself.
 */
export const earlySubmitScript = `addEventListener("submit",e=>{if(!e.defaultPrevented){e.preventDefault();e.target.wasSent=true}})`;

/** Sends a form that was held back. */
export function sendIfHeldBack(form: EarlyForm) {
  if (!form.wasSent) return;
  delete form.wasSent;
  form.requestSubmit();
}
