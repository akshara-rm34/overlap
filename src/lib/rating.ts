import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { logEvent, type MatchRating } from './events';

// "Was this a good match?" is asked once per conversation on each device. Events can't be read
// back from the app, so whether it's been answered is kept on the device.
const key = (convId: string) => `matchRating:${convId}`;

export function useMatchRating(convId: string, otherUid: string) {
  // undefined while loading, null if not answered yet.
  const [rating, setRating] = useState<MatchRating | null | undefined>(undefined);

  useEffect(() => {
    AsyncStorage.getItem(key(convId))
      .then((v) => setRating((v as MatchRating | null) ?? null))
      .catch(() => setRating(null));
  }, [convId]);

  function rate(r: MatchRating) {
    setRating(r);
    logEvent('match_rating', { convId, otherUid, rating: r });
    AsyncStorage.setItem(key(convId), r).catch(() => {});
  }

  return { rating, rate };
}
