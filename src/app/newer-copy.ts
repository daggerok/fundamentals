/// <reference lib="esnext" />
// The saved company is shown at once on the next visit, then the published file of the same ticker replaces it when it is
// newer: a LIVE copy loaded after the last published run stays

/** `published` and `saved` are the fetch times (Company.updated), missing in files and copies from before they existed */
export function isNewerCopy(published: string | undefined, saved: string | undefined): boolean {
  if (!saved) return true;
  return !!published && Date.parse(published) > Date.parse(saved);
}
