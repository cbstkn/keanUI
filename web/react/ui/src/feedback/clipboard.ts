/**
 * The older way of copying, for where the clipboard of the page refuses (`Clipboard.copy` of the CDK): a field holds
 * the text, selected, and the document is asked to copy it. The field is moved out of sight through the CSSOM, which
 * a strict content security policy allows. Returns whether it worked.
 */
export function legacyCopy(value: string): boolean {
  if (typeof document.execCommand !== 'function') return false;
  const field = document.createElement('textarea');
  field.style.setProperty('position', 'fixed');
  field.style.setProperty('top', '0');
  field.style.setProperty('opacity', '0');
  field.style.setProperty('pointer-events', 'none');
  field.value = value;
  field.setAttribute('aria-hidden', 'true');
  field.setAttribute('readonly', '');
  document.body.append(field);
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  try {
    field.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    focused?.focus({ preventScroll: true });
  }
}
