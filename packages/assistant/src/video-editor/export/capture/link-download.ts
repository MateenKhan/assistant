const DOWNLOAD_LINK_KEPT_MINUTES = 10;
const MS_PER_MINUTE = 60_000;

export function linkDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_LINK_KEPT_MINUTES * MS_PER_MINUTE);
}
