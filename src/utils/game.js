export function normalizeMovies(metas) {
  if (!Array.isArray(metas)) return []
  const seen = new Set()
  const movies = []

  for (const item of metas) {
    if (!item || !item.imdb_id || seen.has(item.imdb_id)) continue
    const rating = parseFloat(item.imdbRating)
    if (!Number.isFinite(rating) || rating <= 0) continue
    const poster = typeof item.poster === 'string' ? item.poster.trim() : ''
    if (!poster) continue

    seen.add(item.imdb_id)
    movies.push({
      imdb_id: item.imdb_id,
      name: item.name || 'Без названия',
      poster,
      imdbRating: rating,
      year: item.year || '',
    })
  }

  return movies
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)] || null
}

function shuffle(list) {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function numericRating(movie) {
  const rating = parseFloat(movie?.imdbRating)
  return Number.isFinite(rating) ? rating : null
}

export function pickClosestCandidate(currentMovie, pool, usedIds) {
  const currentRating = numericRating(currentMovie)
  if (currentRating === null) return null

  const candidates = pool.filter((movie) => {
    const rating = numericRating(movie)
    return (
      rating !== null &&
      movie.imdb_id !== currentMovie.imdb_id &&
      !usedIds.has(movie.imdb_id)
    )
  })
  if (candidates.length === 0) return null

  const windows = [0.6, 1.0, 1.5]
  for (const window of windows) {
    const inWindow = candidates.filter(
      (movie) => Math.abs(numericRating(movie) - currentRating) <= window,
    )
    if (inWindow.length > 0) return randomFrom(inWindow)
  }

  return randomFrom(candidates)
}

export function pickRandomCandidate(pool, usedIds, excludeId) {
  const candidates = pool.filter(
    (movie) => movie.imdb_id !== excludeId && !usedIds.has(movie.imdb_id),
  )
  return randomFrom(candidates)
}

export function createInitialPair(pool) {
  if (pool.length < 2) {
    throw new Error('Недостаточно фильмов для игры')
  }

  const usable = pool.filter((movie) => numericRating(movie) !== null)
  if (usable.length < 2) {
    throw new Error('Недостаточно фильмов с корректным рейтингом')
  }

  const SETTINGS = {
    minRating: 6.0,
    maxRating: 8.5,
    maxInitialDiff: 0.5,
  }

  const middle = usable.filter((movie) => {
    const rating = numericRating(movie)
    return rating >= SETTINGS.minRating && rating <= SETTINGS.maxRating
  })

  const source = middle.length >= 2 ? middle : usable
  const shuffled = shuffle(source)

  // Find two random movies with close ratings (<= 0.5).
  for (let i = 0; i < shuffled.length; i += 1) {
    for (let j = i + 1; j < shuffled.length; j += 1) {
      const first = shuffled[i]
      const second = shuffled[j]
      const diff = Math.abs(numericRating(first) - numericRating(second))
      if (diff <= SETTINGS.maxInitialDiff && first.imdb_id !== second.imdb_id) {
        return shuffle([first, second])
      }
    }
  }

  // Fallback: take any two random movies from the source.
  return shuffled.slice(0, 2)
}

export function buildGameDeck(pool) {
  return shuffle(pool)
}
