import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

// Text typed out one character at a time, after `delay` ms, `speed` ms a
// character. With reduced motion it is all there at once.
export function useTyped(text, { speed = 42, delay = 0 } = {}) {
  const reduce = useReducedMotion()
  const [count, setCount] = useState(reduce ? text.length : 0)
  useEffect(() => {
    if (reduce) {
      setCount(text.length)
      return undefined
    }
    setCount(0)
    let i = 0
    let interval
    const start = setTimeout(() => {
      interval = setInterval(() => {
        i += 1
        setCount(i)
        if (i >= text.length) clearInterval(interval)
      }, speed)
    }, delay)
    return () => {
      clearTimeout(start)
      clearInterval(interval)
    }
  }, [text, speed, delay, reduce])
  return text.slice(0, count)
}
