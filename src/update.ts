// Reuse the installed URL on normal launches. A force update gives the worker
// a new URL so even an unchanged build gets a complete, fresh offline install.
const workerURL = new URL('./sw.js', location.href)
const options: RegistrationOptions = { updateViaCache: 'none' }

export async function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const reg = await navigator.serviceWorker.getRegistration()
  if (reg?.active && new URL(reg.active.scriptURL).pathname === workerURL.pathname) {
    await reg.update()
  } else {
    await navigator.serviceWorker.register(workerURL, options)
  }
}

export async function refreshOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    const url = new URL('./index.html', location.href)
    url.searchParams.set('refresh', String(Date.now()))
    const response = await fetch(url, { cache: 'no-store' })
    if (!response.ok) throw new Error('Download failed')
    return url
  }
  const url = new URL(workerURL)
  url.searchParams.set('refresh', String(Date.now()))
  const reg = await navigator.serviceWorker.register(url, options)
  const worker = [reg.installing, reg.waiting, reg.active].find((w) => w?.scriptURL === url.href)
  if (!worker) throw new Error('Missing update')
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (worker.state === 'activated') resolve()
      if (worker.state === 'redundant') reject(new Error('Installation failed'))
    }
    worker.addEventListener('statechange', check)
    check()
  })
  return new URL('./', location.href)
}

let buildCheck: AbortController | undefined
export async function checkBuild() {
  const badge = document.getElementById('buildBadge')
  if (!badge) return
  const build = document.documentElement.dataset.build
  badge.querySelector('b')!.textContent = build ? 'Build ' + build : 'Development'
  if (!build) return
  const status = (value: string) => {
    badge.dataset.status = value
    badge.querySelector('small')!.textContent = value
  }
  buildCheck?.abort()
  if (!navigator.onLine) return status('Offline')
  status('Checking…')
  const request = (buildCheck = new AbortController())
  const timer = setTimeout(() => request.abort(), 8000)
  try {
    const response = await fetch('./version.json?t=' + Date.now(), {
      cache: 'no-store',
      signal: request.signal,
    })
    if (!response.ok) throw new Error()
    const latest = (await response.json()).build
    if (typeof latest !== 'string' || !latest) throw new Error()
    if (!request.signal.aborted) status(latest === build ? 'Latest' : 'Update available')
  } catch {
    if (request === buildCheck) status(navigator.onLine ? 'Check failed' : 'Offline')
  } finally {
    clearTimeout(timer)
  }
}
