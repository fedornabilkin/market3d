// The animation was rendered at 30 fps, with 12 frames per beat.
export const BEATS = 108
export const FRAMES_PER_BEAT = 12

// Measure percussive onsets in 5 ms windows, then follow small tempo changes.
// Only read the part of the track that could make it into the video.
export function beatGrid(samples, rate) {
  const hz = 200
  const n = Math.floor(Math.min(samples.length / rate, 60) * hz)
  if (n < 32 * hz) throw new Error('Для монтажа нужно не менее 32 секунд музыки.')
  const pulse = new Float32Array(n)
  let prev = 0, prevDiff = 0, peak = 0
  for (let i = 0; i < n; i++) {
    let energy = 0, diff = 0
    const end = Math.floor((i + 1) * rate / hz)
    for (let j = Math.floor(i * rate / hz); j < end; j++) {
      const x = samples[j]
      energy += x * x
      const d = x - (samples[j - 1] || 0)
      diff += d * d
    }
    const a = Math.log(energy + 0.005), d = Math.log(diff + 0.001)
    if (i > 0) pulse[i] = Math.max(0, d - prevDiff) + 0.6 * Math.max(0, a - prev)
    peak = Math.max(peak, energy)
    prev = a
    prevDiff = d
  }
  if (peak < .001) throw new Error('В начале записи тишина. Выберите другой фрагмент.')
  const strength = pulse.map((v, i) => {
    let total = 0
    for (let j = -3; j <= 3; j++) total += Math.min(3, pulse[i+j] || 0) * (4 - Math.abs(j))
    return total / 8
  })
  const correlations = Array.from({length: 437}, (_, lag) => {
    let sum = 0
    for (let i = lag; i < n; i++) sum += strength[i] * strength[i-lag]
    return sum / (n - lag)
  })
  let best = -1, period = 80
  for (let lag = 58; lag <= Math.min(108, Math.floor((n - hz/2) / BEATS)); lag++) {
    const score = correlations[lag] + .8 * correlations[2*lag] + .4 * correlations[3*lag] + .45 * correlations[4*lag]
    if (score > best) { best = score; period = lag }
  }
  // Dynamic programming keeps the downbeats steady across weak drum hits.
  const path = new Int16Array(n)
  const score = new Float32Array(n)
  const drift = Math.round(period * .1)
  for (let i = 0; i < n; i++) {
    let value = 0
    for (let d = period - drift; d <= period + drift && d <= i; d++) {
      const candidate = score[i-d] - .015 * (d - period) ** 2
      if (candidate > value) { value = candidate; path[i] = i-d }
    }
    score[i] = value + strength[i]
  }
  const beats = []
  let i = n-1
  for (let j = n-period; j < n; j++) if (score[j] > score[i]) i = j
  while (i > 0) { beats.push(i / hz); i = path[i] }
  beats.reverse()
  if (beats.length < BEATS + 1) throw new Error('Не удалось найти пульс музыки. Выберите более длинную запись с чётким ритмом.')
  const start = beats.findIndex(t => t >= .04 && strength[Math.round(t*hz)] > .26)
  const first = Math.min(Math.max(0, start), beats.length - BEATS - 1)
  const grid = beats.slice(first, first + BEATS + 1)
  // Leave the opening attack intact, even when it falls on sample zero.
  if (first === 0 && grid[0] > period / hz * .8) {
    grid.unshift(Math.max(0, grid[0]-period/hz))
    grid.pop()
  }
  if (grid[BEATS]-grid[0] >= 59.7) throw new Error('Выберите фрагмент с более быстрым ритмом.')
  return grid
}
