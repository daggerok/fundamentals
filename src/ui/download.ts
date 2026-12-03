/// <reference lib="esnext" />
// A text to the browser's download or to the clipboard (⬇ Export of a section card)
// saveFile copied from accounts src/viewer/app/transfer.ts; copyText as accounts ui/MaskedField.tsx copies

/** hands the file to the browser's own download */
export function saveFile(name: string, text: string, type = 'text/csv'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** the text into the clipboard; false when the browser refused (no permission, an insecure page) */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
