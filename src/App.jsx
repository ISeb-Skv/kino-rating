import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { loadMovies } from './utils/loadMovies'
import {
  buildGameDeck,
  createInitialPair,
  pickClosestCandidate,
  pickRandomCandidate,
} from './utils/game'

const TOTAL_ROUNDS = 15

function getTitle(score) {
  if (score === 15) return { name: 'Абсолют', text: 'Вы безошибочно чувствуете кино. Идеальный результат!' }
  if (score >= 13) return { name: 'Гуру', text: 'Феноменальное чутьё на рейтинги. Почти безупречно.' }
  if (score >= 10) return { name: 'Эксперт', text: 'Отличный глаз на качество фильмов. Так держать!' }
  if (score >= 7) return { name: 'Знаток', text: 'Хорошая интуиция. Ещё немного практики — и вы эксперт.' }
  if (score >= 4) return { name: 'Наблюдатель', text: 'Неплохо! Вы уже кое-что знаете о кино.' }
  return { name: 'Неведующий', text: 'Рейтинги — коварная штука. Попробуйте ещё раз!' }
}

function formatRating(value) {
  return Number.isFinite(value) ? value.toFixed(1) : '—'
}

function PosterImage({ src, alt }) {
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    setBroken(false)
  }, [src])

  if (!src || broken) {
    return (
      <div className="poster-fallback flex h-full w-full items-center justify-center p-6 text-center">
        <div className="text-slate-300">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/5 text-2xl">
            🎬
          </div>
          <p className="text-sm font-medium text-slate-200">{alt}</p>
          <p className="mt-1 text-xs text-slate-400">Постер недоступен</p>
        </div>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className="h-full w-full object-cover"
      loading="lazy"
      onError={() => setBroken(true)}
      draggable="false"
    />
  )
}

function ScorePill({ label, value, accent = 'amber' }) {
  const accentClass =
    accent === 'cyan'
      ? 'text-cyan-300 border-cyan-400/20 bg-cyan-400/10'
      : 'text-amber-300 border-amber-400/20 bg-amber-400/10'
  return (
    <div className={`rounded-full border px-4 py-2 text-sm font-medium ${accentClass}`}>
      <span className="text-slate-300/90">{label}: </span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  )
}

function MovieCard({
  movie,
  side,
  disabled,
  revealed,
  isPicked,
  isCorrectPick,
  isHigher,
  onPick,
}) {
  let frameClass = 'border-white/10 hover:border-amber-300/50 hover:shadow-amber-500/10'
  let badge = null

  if (revealed) {
    if (isHigher) {
      frameClass = 'border-emerald-400/70 shadow-emerald-500/20 ring-2 ring-emerald-400/40'
      badge = (
        <span className="rounded-full bg-emerald-500/90 px-3 py-1 text-xs font-semibold text-emerald-950">
          Выше рейтинг
        </span>
      )
    } else {
      frameClass = 'border-rose-400/50 shadow-rose-500/10 opacity-[0.92]'
      badge = (
        <span className="rounded-full bg-rose-500/85 px-3 py-1 text-xs font-semibold text-rose-950">
          Ниже рейтинг
        </span>
      )
    }

    if (isPicked) {
      frameClass += isCorrectPick
        ? ' scale-[1.01]'
        : ' scale-[0.99]'
    }
  }

  return (
    <motion.button
      type="button"
      layout
      onClick={() => onPick(side)}
      disabled={disabled}
      aria-label={`Выбрать фильм: ${movie.name}`}
      className={`group relative flex w-full flex-col overflow-hidden rounded-3xl border bg-slate-900/60 text-left shadow-2xl backdrop-blur transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-default ${frameClass}`}
      whileHover={!disabled ? { y: -6, scale: 1.01 } : undefined}
      whileTap={!disabled ? { scale: 0.995 } : undefined}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-800 sm:aspect-[3/4] lg:aspect-[2/3]">
        <PosterImage src={movie.poster} alt={movie.name} />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/10 to-transparent opacity-95" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-transparent" />

        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          {badge}
          {revealed && isPicked && (
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isCorrectPick ? 'bg-emerald-400 text-emerald-950' : 'bg-rose-400 text-rose-950'}`}>
              Ваш выбор
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.24em] text-amber-200/80">
            Фильм {side === 'left' ? 'A' : 'B'}
          </p>
          <h2 className="text-balance text-2xl font-bold leading-tight text-white sm:text-3xl">
            {movie.name}
          </h2>
          {movie.year && <p className="mt-2 text-sm text-slate-300/90">{movie.year}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-white/10 bg-slate-950/40 px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Рейтинг IMDb</p>
          <div className="mt-1 flex items-end gap-2">
            <span className={`text-3xl font-extrabold tabular-nums ${revealed ? (isHigher ? 'text-emerald-300' : 'text-slate-200') : 'text-amber-300'}`}>
              {revealed ? formatRating(movie.imdbRating) : '???'}
            </span>
            <span className="mb-1 text-sm text-slate-400">/ 10</span>
          </div>
        </div>

        <div className={`rounded-2xl px-4 py-2 text-sm font-semibold transition-colors ${revealed ? 'bg-white/5 text-slate-300' : 'bg-amber-400/15 text-amber-200 group-hover:bg-amber-400/25'}`}>
          {revealed ? (isHigher ? 'Победитель' : 'Проиграл') : 'Выбрать'}
        </div>
      </div>

      {!disabled && !revealed && (
        <div className="pointer-events-none absolute inset-0 rounded-3xl ring-0 ring-amber-300/0 transition group-hover:ring-1 group-hover:ring-amber-300/30" />
      )}
    </motion.button>
  )
}

export default function App() {
  const [phase, setPhase] = useState('start') // start | loading | playing | result
  const [pool, setPool] = useState([])
  const [source, setSource] = useState(null)
  const [loadError, setLoadError] = useState(null)

  const [round, setRound] = useState(1)
  const [score, setScore] = useState(0)
  const [left, setLeft] = useState(null)
  const [right, setRight] = useState(null)
  const [usedIds, setUsedIds] = useState(() => new Set())
  const [reveal, setReveal] = useState(null) // { pickedSide, correct }
  const [feedback, setFeedback] = useState(null) // 'correct' | 'wrong' | null
  const [lastDelta, setLastDelta] = useState(0)
  const [isAdvancing, setIsAdvancing] = useState(false)

  const advanceTimerRef = useRef(null)

  const totalRounds = TOTAL_ROUNDS
  const title = useMemo(() => getTitle(score), [score])

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current)
      advanceTimerRef.current = null
    }
  }

  useEffect(() => () => clearAdvanceTimer(), [])

  const startNewGame = useCallback((movies, sourceName) => {
    clearAdvanceTimer()
    const deck = buildGameDeck(movies)
    const [first, second] = createInitialPair(deck)
    const initialUsed = new Set([first.imdb_id, second.imdb_id])

    setPool(deck)
    setSource(sourceName)
    setRound(1)
    setScore(0)
    setLeft(first)
    setRight(second)
    setUsedIds(initialUsed)
    setReveal(null)
    setFeedback(null)
    setLastDelta(0)
    setIsAdvancing(false)
    setPhase('playing')
  }, [])

  const handleStart = useCallback(async () => {
    clearAdvanceTimer()
    setPhase('loading')
    setLoadError(null)

    const result = await loadMovies()
    if (!result.movies || result.movies.length < 2) {
      setLoadError(result.error || 'Не удалось загрузить список фильмов.')
      setPhase('start')
      return
    }

    setLoadError(result.error)
    startNewGame(result.movies, result.source)
  }, [startNewGame])

  const pickNextCandidate = useCallback(
    (keptMovie, used) => {
      const byWindow = pickClosestCandidate(keptMovie, pool, used)
      if (byWindow) return byWindow
      return pickRandomCandidate(pool, used, keptMovie.imdb_id)
    },
    [pool],
  )

  const finishGame = useCallback(() => {
    clearAdvanceTimer()
    setIsAdvancing(false)
    setReveal(null)
    setPhase('result')
  }, [])

  const handlePick = useCallback(
    (side) => {
      if (phase !== 'playing' || !left || !right || reveal || isAdvancing) return

      const picked = side === 'left' ? left : right
      const other = side === 'left' ? right : left
      const correct = picked.imdbRating >= other.imdbRating
      const delta = correct ? 1 : -1

      setReveal({ pickedSide: side, correct })
      setFeedback(correct ? 'correct' : 'wrong')
      setLastDelta(delta)
      setScore((s) => s + delta)
      setIsAdvancing(true)

      advanceTimerRef.current = setTimeout(() => {
        // If that was the last round, go to results.
        if (round >= totalRounds) {
          finishGame()
          return
        }

        const nextRound = round + 1
        const used = new Set(usedIds)
        used.add(left.imdb_id)
        used.add(right.imdb_id)

        const kept = picked
        // Ensure kept is marked used (it is) and pick a new candidate different from kept.
        let next = pickNextCandidate(kept, used)
        if (!next) {
          // No candidates left - end early.
          setScore((s) => s) // no-op
          finishGame()
          return
        }

        used.add(next.imdb_id)

        // Place kept movie on the same side for continuity, new one on the other side.
        const nextLeft = side === 'left' ? kept : next
        const nextRight = side === 'left' ? next : kept

        // Occasionally swap positions to avoid predictability? No - spec says "выбранный фильм остаётся".
        // Keeping position feels natural and clear.

        setLeft(nextLeft)
        setRight(nextRight)
        setUsedIds(used)
        setRound(nextRound)
        setReveal(null)
        setFeedback(null)
        setLastDelta(0)
        setIsAdvancing(false)
      }, 1700)
    },
    [phase, left, right, reveal, isAdvancing, round, totalRounds, usedIds, pickNextCandidate, finishGame],
  )

  const handlePlayAgain = useCallback(() => {
    if (pool.length >= 2) {
      startNewGame(pool, source || 'memory')
      return
    }
    handleStart()
  }, [pool, source, startNewGame, handleStart])

  const progressPercent = Math.round(((Math.min(round, totalRounds) - (phase === 'result' ? 0 : 1)) / totalRounds) * 100)

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-7xl flex-col">
        <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => {
                clearAdvanceTimer()
                setPhase('start')
                setReveal(null)
                setIsAdvancing(false)
              }}
              className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium tracking-wide text-slate-300 transition hover:border-amber-300/30 hover:text-amber-200"
            >
              <span className="inline-block h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_14px_rgba(252,211,77,0.9)]" />
              КИНОРЕЙТИНГ
            </button>
            <p className="mt-3 max-w-xl text-sm text-slate-400 sm:text-base">
              Сравнивайте фильмы и угадывайте, какой из них оценён зрителями выше на IMDb.
            </p>
          </div>

          {phase === 'playing' && (
            <div className="flex flex-wrap items-center gap-3">
              <ScorePill label="Раунд" value={`${Math.min(round, totalRounds)} / ${totalRounds}`} accent="cyan" />
              <ScorePill label="Счёт" value={score} accent="amber" />
            </div>
          )}
        </header>
        <main className="flex flex-1 items-center justify-center">
          <AnimatePresence mode="wait">
            {phase === 'start' && (
              <motion.section
                key="start"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.35 }}
                className="w-full max-w-3xl"
              >
                <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-slate-900/55 p-8 shadow-2xl backdrop-blur-xl sm:p-12">
                  <div className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-20 left-0 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />

                  <p className="inline-flex items-center rounded-full border border-amber-300/20 bg-amber-300/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.24em] text-amber-200">
                    Игра на интуицию
                  </p>

                  <h1 className="mt-6 text-balance text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl">
                    Кино<span className="text-amber-300">Рейтинг</span>
                  </h1>

                  <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-slate-300 sm:text-lg">
                    Вам покажут два фильма. Угадайте, у какого рейтинг IMDb выше.
                    После каждого выбора выбранный фильм остаётся, а соперник меняется.
                    <span className="text-slate-100"> 15 раундов</span> — и узнаете свой титул.
                  </p>

                  <div className="mt-8 grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-amber-200">🎯 Цель</p>
                      <p className="mt-1 text-slate-400">Набрать максимум очков из 15</p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-amber-200">⚡ Правила</p>
                      <p className="mt-1 text-slate-400">Верный ответ: +1, ошибка: -1</p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-amber-200">🎬 Данные</p>
                      <p className="mt-1 text-slate-400">Живые рейтинги из Cinemeta / IMDb</p>
                    </div>
                  </div>

                  {loadError && (
                    <div className="mt-6 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                      <p className="font-medium text-rose-200">Не удалось загрузить данные из API</p>
                      <p className="mt-1 text-rose-100/80">{loadError}</p>
                      <p className="mt-1 text-rose-100/70">Можно попробовать снова — при повторной ошибке игра запустится на резервном наборе фильмов.</p>
                    </div>
                  )}

                  <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={handleStart}
                      className="inline-flex items-center justify-center rounded-2xl bg-amber-400 px-7 py-4 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:-translate-y-0.5 hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                    >
                      Начать игру
                    </button>
                    <p className="text-sm text-slate-400">
                      Подсказка: в первом раунде специально лёгкая пара 😉
                    </p>
                  </div>
                </div>
              </motion.section>
            )}
            {phase === 'loading' && (
              <motion.section
                key="loading"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.25 }}
                className="w-full max-w-xl rounded-[2rem] border border-white/10 bg-slate-900/55 p-10 text-center shadow-2xl backdrop-blur-xl"
              >
                <div className="mx-auto mb-6 h-14 w-14 animate-spin rounded-full border-4 border-white/10 border-t-amber-300" />
                <h2 className="text-2xl font-bold text-white">Загружаем фильмы</h2>
                <p className="mt-3 text-slate-400">
                  Получаем подборку из Cinemeta и готовим пары с близкими рейтингами...
                </p>
              </motion.section>
            )}
            {phase === 'playing' && left && right && (
              <motion.section
                key="playing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="w-full"
              >
                <div className="mx-auto mb-5 max-w-3xl text-center">
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-200/80">
                    Раунд {round} из {totalRounds}
                  </p>
                  <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                    У какого фильма рейтинг IMDb выше?
                  </h2>
                  <p className="mt-3 text-sm text-slate-400 sm:text-base">
                    Нажмите на карточку фильма, который, по вашему мнению, оценён выше.
                  </p>
                </div>

                <div className="mx-auto mb-6 max-w-3xl">
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-300"
                      initial={false}
                      animate={{ width: `${(round / totalRounds) * 100}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                    <span>Прогресс</span>
                    <span>{round}/{totalRounds}</span>
                  </div>
                </div>

                <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:gap-8">
                  <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 md:block">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/15 bg-slate-950/80 text-sm font-black tracking-wider text-slate-200 shadow-xl backdrop-blur">
                      VS
                    </div>
                  </div>

                  <AnimatePresence mode="popLayout">
                    <motion.div
                      key={left.imdb_id + '-L-' + round}
                      layout
                      initial={{ opacity: 0, x: -24 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -24 }}
                      transition={{ duration: 0.28 }}
                    >
                      <MovieCard
                        movie={left}
                        side="left"
                        disabled={!!reveal}
                        revealed={!!reveal}
                        isPicked={reveal?.pickedSide === 'left'}
                        isCorrectPick={reveal?.pickedSide === 'left' && !!reveal?.correct}
                        isHigher={!!reveal && left.imdbRating >= right.imdbRating}
                        onPick={handlePick}
                      />
                    </motion.div>

                    <motion.div
                      key={right.imdb_id + '-R-' + round}
                      layout
                      initial={{ opacity: 0, x: 24 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 24 }}
                      transition={{ duration: 0.28 }}
                    >
                      <MovieCard
                        movie={right}
                        side="right"
                        disabled={!!reveal}
                        revealed={!!reveal}
                        isPicked={reveal?.pickedSide === 'right'}
                        isCorrectPick={reveal?.pickedSide === 'right' && !!reveal?.correct}
                        isHigher={!!reveal && right.imdbRating >= left.imdbRating}
                        onPick={handlePick}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mx-auto mt-6 flex min-h-[72px] max-w-3xl items-center justify-center">
                  <AnimatePresence mode="wait">
                    {feedback ? (
                      <motion.div
                        key={feedback + '-' + round}
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.98 }}
                        className={`inline-flex items-center gap-3 rounded-2xl border px-5 py-3 text-sm sm:text-base ${
                          feedback === 'correct'
                            ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
                            : 'border-rose-400/30 bg-rose-500/10 text-rose-100'
                        }`}
                      >
                        <span className={`flex h-8 w-8 items-center justify-center rounded-full text-base font-bold ${feedback === 'correct' ? 'bg-emerald-400 text-emerald-950' : 'bg-rose-400 text-rose-950'}`}>
                          {feedback === 'correct' ? '✓' : '✕'}
                        </span>
                        <span className="font-medium">
                          {feedback === 'correct' ? 'Верно!' : 'Неверно.'}{' '}
                          <span className={feedback === 'correct' ? 'text-emerald-300' : 'text-rose-300'}>
                            {lastDelta > 0 ? '+1' : '-1'} очко
                          </span>
                        </span>
                        <span className="hidden text-slate-300/80 sm:inline">
                          {round >= totalRounds ? 'Показываем результат...' : 'Следующий раунд...'}
                        </span>
                      </motion.div>
                    ) : (
                      <motion.p
                        key="hint"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-sm text-slate-400"
                      >
                        Совет: ориентируйтесь на общее признание фильма, а не только на личный вкус.
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {source === 'fallback' && (
                  <p className="mt-4 text-center text-xs text-amber-200/70">
                    Игра работает на резервном наборе фильмов (API недоступен).
                  </p>
                )}
              </motion.section>
            )}
            {phase === 'result' && (
              <motion.section
                key="result"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.35 }}
                className="w-full max-w-3xl"
              >
                <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-slate-900/55 p-8 shadow-2xl backdrop-blur-xl sm:p-12">
                  <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-400/10 blur-3xl" />
                  <div className="pointer-events-none absolute -bottom-16 right-0 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />

                  <p className="inline-flex items-center rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">
                    Игра завершена
                  </p>

                  <h2 className="mt-6 text-balance text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                    Ваш результат
                  </h2>

                  <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <div className="flex items-end gap-3">
                        <span className="text-7xl font-black tabular-nums text-amber-300 sm:text-8xl">{score}</span>
                        <span className="mb-3 text-2xl font-semibold text-slate-400">/ {totalRounds}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-400">
                        Правильных ответов можно оценить по итогу: каждый раунд давал +1 или -1.
                      </p>
                    </div>

                    <div className="rounded-3xl border border-amber-300/20 bg-amber-300/10 px-6 py-5 sm:min-w-[240px]">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200/80">Ваш титул</p>
                      <p className="mt-2 text-3xl font-extrabold text-white">{title.name}</p>
                    </div>
                  </div>

                  <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300">
                    {title.text}
                  </p>

                  <div className="mt-8 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Раундов</p>
                      <p className="mt-2 text-2xl font-bold text-white">{totalRounds}</p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Итоговый счёт</p>
                      <p className="mt-2 text-2xl font-bold text-amber-300">{score}</p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Титул</p>
                      <p className="mt-2 text-2xl font-bold text-cyan-200">{title.name}</p>
                    </div>
                  </div>

                  <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={handlePlayAgain}
                      className="inline-flex items-center justify-center rounded-2xl bg-amber-400 px-7 py-4 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:-translate-y-0.5 hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                    >
                      Играть снова
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearAdvanceTimer()
                        setPhase('start')
                      }}
                      className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-7 py-4 text-base font-semibold text-slate-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
                    >
                      На главный экран
                    </button>
                  </div>

                  {source === 'fallback' && (
                    <p className="mt-5 text-sm text-amber-200/70">
                      Раунд сыгран на резервном наборе данных (Cinemeta API был недоступен).
                    </p>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </main>

        <footer className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Данные о фильмах и рейтингах: Cinemeta / IMDb.</p>
          <p>Сделано на React + Vite + Tailwind + Framer Motion.</p>
        </footer>
      </div>
    </div>
  )
}
