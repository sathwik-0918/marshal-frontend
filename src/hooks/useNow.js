import { useEffect, useState } from 'react';

/** A clock that re-renders its component every `ms`, so NOW/Next markers stay true
 *  without a page refresh. */
export default function useNow(ms = 60000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}
