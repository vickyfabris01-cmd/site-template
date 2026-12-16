(function () {
  var root = document.documentElement
  var choice = null
  try { choice = localStorage.getItem('theme') } catch (e) {}
  choice = choice || root.getAttribute('data-theme-default') || 'system'
  var dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  root.setAttribute('data-theme', dark ? 'dark' : 'light')
})()
