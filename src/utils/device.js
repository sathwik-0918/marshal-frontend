// "Chrome on Android" from the browser's own description of itself.
export function deviceOf(agent = '') {
  if (!agent) return { name: 'Unknown device', phone: false }
  const system = [[/iPad/, 'iPad'], [/iPhone|iPod/, 'iPhone'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/CrOS/, 'ChromeOS'], [/Mac OS X/, 'Mac'], [/Linux/, 'Linux']]
    .find(([pattern]) => pattern.test(agent))?.[1]
  // Order matters: most browsers also call themselves Chrome or Safari.
  const browser = [[/Edg(A|iOS)?\//, 'Edge'], [/OPR\/|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]
    .find(([pattern]) => pattern.test(agent))?.[1]
  return { name: [browser || 'A browser', system].filter(Boolean).join(' on '), phone: /Mobi|iPhone|Android|iPad/.test(agent) }
}
