type EarlyForm = HTMLFormElement & { wasSent?: boolean };

/**
 * Holds back a form that's sent before React listens for it. Without this, the
 * browser would load the page again, and what was filled in would be lost. Once
 * React runs, it always prevents that itself.
 */
export const earlySubmitScript = `addEventListener("submit",e=>{if(!e.defaultPrevented){e.preventDefault();e.target.wasSent=true}})`;

/**
 * Lets a form catch up with what someone did before React ran: what they typed,
 * and that they sent it.
 */
export function catchUp(form: EarlyForm) {
  for (const field of form.elements) {
    if (
      (field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement) &&
      field.value !== field.defaultValue
    ) {
      tellReact(field);
    }
  }
  if (!form.wasSent) return;
  delete form.wasSent;
  // Once what was typed is in React's state too.
  setTimeout(() => form.requestSubmit());
}

/**
 * React leaves what was typed before it ran in the field, but tells no one.
 * It only does if the value isn't the one that it set itself.
 */
function tellReact(field: HTMLInputElement | HTMLTextAreaElement) {
  const { value, selectionStart, selectionEnd } = field;
  field.value = field.defaultValue;
  // Not through the field itself, where React would see that it's set.
  const { set } = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(field),
    "value",
  )!;
  set!.call(field, value);
  // Some kinds of fields don't say where the cursor is.
  if (selectionStart !== null) {
    field.setSelectionRange(selectionStart, selectionEnd);
  }
  field.dispatchEvent(new Event("input", { bubbles: true }));
}
