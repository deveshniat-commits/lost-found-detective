import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

export function useRealtimeReports(onChange: () => void) {
  const callbackRef = useRef(onChange);
  callbackRef.current = onChange;

  const [isRealtimeLive, setIsRealtimeLive] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const handleUpdate = () => {
      setLastSyncedAt(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      callbackRef.current();
    };

    window.addEventListener('lfd:reports-updated', handleUpdate);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('lfd-live-reports');
      bc.onmessage = handleUpdate;
    }

    let cleanupChannel: (() => void) | undefined;
    if (supabase && typeof supabase.channel === 'function') {
      const channel = supabase
        .channel('lfd-public-reports-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'lost_reports' },
          handleUpdate
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'found_reports' },
          handleUpdate
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            setIsRealtimeLive(true);
          }
        });

      cleanupChannel = () => {
        if (supabase && typeof supabase.removeChannel === 'function') {
          void supabase.removeChannel(channel);
        }
      };
    }

    return () => {
      window.removeEventListener('lfd:reports-updated', handleUpdate);
      bc?.close();
      cleanupChannel?.();
    };
  }, []);

  return { isRealtimeLive, lastSyncedAt };
}
