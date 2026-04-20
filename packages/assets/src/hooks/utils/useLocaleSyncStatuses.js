import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@assets/config/firebase';

export default function useLocaleSyncStatuses(shopId) {
  const [liveStatuses, setLiveStatuses] = useState({});

  useEffect(() => {
    if (!shopId) {
      setLiveStatuses({});
      return;
    }

    const q = query(collection(db, 'localeSyncStatuses'), where('shopId', '==', shopId));

    return onSnapshot(
      q,
      snapshot => {
        const nextStatuses = {};
        snapshot.forEach(docSnap => {
          const data = docSnap.data() || {};
          if (!data.locale) return;
          nextStatuses[data.locale] = data;
        });
        setLiveStatuses(nextStatuses);
      },
      error => {
        console.log('Error listening locale sync statuses:', error);
      }
    );
  }, [shopId]);

  return liveStatuses;
}
