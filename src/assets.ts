/** The standalone file embeds the same resources as the web build. */
export function assetURL(path: string) {
  if (import.meta.env.MODE !== 'portable') return import.meta.env.BASE_URL + path
  const url = document.getElementById('asset:' + path)?.textContent
  if (!url) throw new Error('В автономной сборке нет ресурса ' + path)
  return url
}
