// Applies the saved theme before the first paint, so a page never flashes the wrong one. It is
// a file rather than an inline script because the server's CSP only runs scripts from 'self'.
// Keep the key and the default in step with <ThemeProvider> in src/main.tsx.
;(function () {
  var key = 'openpanel-theme'
  var theme = null
  try {
    theme = localStorage.getItem(key)
    if (!theme) {
      // The choice made before the theme moved out of the app store.
      var store = JSON.parse(localStorage.getItem('openpanel-store') || '{}')
      theme = store && store.state && store.state.theme
      if (theme) localStorage.setItem(key, theme)
    }
  } catch (e) {}
  if (theme !== 'light' && theme !== 'dark' && theme !== 'system')
    theme = 'dark'
  var dark = theme === 'dark'
  if (theme === 'system') {
    try {
      dark = matchMedia('(prefers-color-scheme: dark)').matches
    } catch (e) {}
  }
  var root = document.documentElement
  root.classList.toggle('dark', dark)
  // OpenPanel's design and the reader's colour (src/theme/theme.ts: keep the ids in step).
  root.setAttribute('data-design', 'panel')
  var accent = null
  try {
    accent = localStorage.getItem('openpanel-accent')
  } catch (e) {}
  if (accent === 'brass' || accent === 'plum' || accent === 'ink')
    root.setAttribute('data-accent', accent)
  // The browser's bar takes the page's warm ground (src/theme); useThemeColorMeta keeps it after this.
  var meta = document.querySelector('meta[name="theme-color"]:not([media])')
  if (meta) meta.content = dark ? '#030100' : '#fffbf6'
})()
