export interface AppUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  remoteVersion?: string;
  builtAt?: string;
}

export function getCurrentAppVersion(): string {
  try {
    return typeof __APP_BUILD_VERSION__ !== 'undefined' && __APP_BUILD_VERSION__
      ? __APP_BUILD_VERSION__
      : 'dev';
  } catch {
    return 'dev';
  }
}

export function getCurrentAppBuiltAt(): string {
  try {
    return typeof __APP_BUILT_AT__ !== 'undefined' && __APP_BUILT_AT__
      ? __APP_BUILT_AT__
      : '';
  } catch {
    return '';
  }
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo> {
  const currentVersion = getCurrentAppVersion();
  if (typeof fetch === 'undefined' || currentVersion === 'dev') {
    return { hasUpdate: false, currentVersion };
  }
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { hasUpdate: false, currentVersion };
    const data = (await res.json()) as { version?: string; builtAt?: string };
    const remoteVersion = typeof data.version === 'string' ? data.version.trim() : '';
    if (!remoteVersion) return { hasUpdate: false, currentVersion };
    return {
      hasUpdate: remoteVersion !== currentVersion,
      currentVersion,
      remoteVersion,
      builtAt: data.builtAt,
    };
  } catch {
    return { hasUpdate: false, currentVersion };
  }
}

/**
 * Áp dụng bản cập nhật giao diện mới nhất từ GitHub Pages.
 * Chỉ làm mới Service Worker & Cache Storage (JS/CSS/HTML),
 * tuyệt đối KHÔNG đụng tới IndexedDB hay localStorage chứa dữ liệu riêng của người dùng.
 */
export async function applyAppUpdate(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith('ahihi-qldn-'))
          .map((k) => caches.delete(k).catch(() => false))
      );
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}
