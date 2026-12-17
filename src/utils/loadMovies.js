import { normalizeMovies } from '../utils/game'
import { FALLBACK_MOVIES } from '../data/fallbackMovies'

const CATALOG_URL = 'https://cinemeta-catalogs.strem.io/top/catalog/movie/top.json'
const META_URL = 'https://v3-cinemeta.strem.io/meta/movie'

function withTimeout(promise, ms) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), ms)
  return {
    signal: controller.signal,
    wrap: promise(controller.signal).finally(() => clearTimeout(timeout)),
  }
}

async function fetchJson(url, ms = 10000) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), ms)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timeout)
  }
}

async function fetchCatalogMetas() {
  const data = await fetchJson(CATALOG_URL, 12000)
  return Array.isArray(data?.metas) ? data.metas : []
}

async function enrichMissingRatings(movies, limit = 40) {
  // Cinemeta top catalog usually includes imdbRating, but we defensively enrich a few if missing.
  const needs = movies.filter((m) => !Number.isFinite(m.imdbRating)).slice(0, limit)
  if (needs.length === 0) return movies

  const enriched = await Promise.all(
    needs.map(async (m) => {
      try {
        const data = await fetchJson(`${META_URL}/${encodeURIComponent(m.imdb_id)}.json`, 8000)
        const meta = data?.meta
        const rating = parseFloat(meta?.imdbRating)
        if (!Number.isFinite(rating) || rating <= 0) return null
        const poster = (typeof meta?.poster === 'string' && meta.poster.trim()) || m.poster
        if (!poster) return null
        return { ...m, imdbRating: rating, poster, name: meta?.name || m.name, year: meta?.year || m.year }
      } catch {
        return null
      }
    }),
  )

  const byId = new Map(movies.map((m) => [m.imdb_id, m]))
  for (const item of enriched) {
    if (item) byId.set(item.imdb_id, item)
  }
  // Drop anything still invalid
  return Array.from(byId.values()).filter((m) => Number.isFinite(m.imdbRating) && m.poster)
}

export async function loadMovies() {
  let apiMovies = []
  let apiError = null

  try {
    const metas = await fetchCatalogMetas()
    apiMovies = normalizeMovies(metas)
    apiMovies = await enrichMissingRatings(apiMovies)
  } catch (error) {
    apiError = error instanceof Error ? error.message : 'Неизвестная ошибка'
  }

  if (apiMovies.length >= 20) {
    return { movies: apiMovies, source: 'api', error: null }
  }

  // Fallback to local data if API failed or returned too little usable data.
  const fallback = normalizeMovies(FALLBACK_MOVIES)
  if (fallback.length >= 20) {
    return {
      movies: fallback,
      source: 'fallback',
      error: apiError || (apiMovies.length > 0 ? 'API вернул недостаточно данных' : null),
    }
  }

  // As a last resort, return whatever we got (even if small) but signal error.
  const combined = normalizeMovies([...apiMovies, ...FALLBACK_MOVIES])
  return {
    movies: combined,
    source: combined.length ? 'mixed' : 'none',
    error: apiError || 'Не удалось загрузить фильмы',
  }
}
