;(() => {
  const { host, id } = document.currentScript.dataset
  if (location.hostname !== host || location.protocol !== 'https:') return
  const el = (x) => document.getElementById(x)
  const key = 'hourkit-statistics'
  try {
    const pref = localStorage.getItem(key)
    el('choice').hidden = !!pref
    el('reset').hidden = !pref
    for (const action of ['yes', 'no', 'reset'])
      el(action).onclick = () => {
        if (action === 'reset') localStorage.removeItem(key)
        else localStorage.setItem(key, action)
        location.reload()
      }
    if (pref !== 'yes') return
    const tag = document.createElement('script')
    tag.async = true
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
    window.dataLayer = window.dataLayer || []
    function gtag() {
      window.dataLayer.push(arguments)
    }
    gtag('js', new Date())
    gtag('config', id, {
      page_location: location.origin + location.pathname,
      page_referrer: '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    })
    document.head.append(tag)
  } catch {
    /* Storage unavailable. Keep analytics off. */
  }
})()
