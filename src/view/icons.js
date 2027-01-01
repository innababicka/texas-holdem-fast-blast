const paths = {
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-5.8 5-5.8 15 0 20 5.8-5 5.8-15 0-20Z',
  select: 'm5 12 4 4L19 6',
  volume: 'M11 4 6 9H2v6h4l5 5ZM15 9q3 3 0 6M18 5q7 7 0 14',
  muted: 'M11 4 6 9H2v6h4l5 5ZM16 9l6 6m0-6-6 6',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
  timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4M12 6V3m6 5 2-2m-8 8V9.5',
  users:'M12 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM2 20v-1a6.5 5 0 0 1 13 0v1M16 5a3.5 3.5 0 0 1 0 6.5m2 3q4 1 4 5.5',
  chips:'M21 6c0 4.7-18 4.7-18 0s18-4.7 18 0ZM3 6v12c0 4.7 18 4.7 18 0V6M3 10c0 4.7 18 4.7 18 0M3 14c0 4.7 18 4.7 18 0',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon:'M21 14A9 9 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z',
  close:'m6 6 12 12M6 18 18 6',
  pause:'M8 5v14M16 5v14'
}

export function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (['select','pause'].includes(name) ? '2.7' : '1.7') +
    '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + paths[name] + '"/></svg>'
}
