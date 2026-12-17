/**
 * Mirrors the server's `looksLikePaymentAccount` (domain/payee.ts): free-text
 * payment instructions may not carry a phone or account number (7+ digits),
 * a Bre-B `@key` or an email. Those go in the structured payee, which waits
 * 48 h and shows the holder, so a stolen account cannot redirect deposits.
 */
export function looksLikePaymentAccount(text: string | null | undefined): boolean {
  if (!text) return false;
  const digits = text.replace(/(\d)[\s.\-/]+(?=\d)/g, '$1');
  return (
    /\d{7,}/.test(digits) ||
    /(^|[^\w.])@[\p{L}\d._-]{3,}/u.test(text) ||
    /[\w.+-]+@[\w-]+\.[\w.]+/.test(text)
  );
}
