/** Phones have a share sheet in the browser too. Most computers don't, so there the text is copied. */
export async function share(message: string) {
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    // Rejects when the reader closes the sheet.
    await navigator.share({ text: message }).catch(() => {});
    return false;
  }
  await navigator.clipboard.writeText(message);
  return true;
}
