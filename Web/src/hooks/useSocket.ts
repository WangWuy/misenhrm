'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { SOCKET_URL } from '@/config';

let socket: Socket | null = null;
let socketToken: string | null = null;

function getSocket(token: string): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: false,
      auth: { token },
    });
    socketToken = token;
  }

  if (socketToken !== token) {
    socket.auth = { token };
    socketToken = token;
    if (socket.connected) {
      socket.disconnect();
    }
  }

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

export function useSocket<T = unknown>(event: string, callback: (data: T) => void, enabled = true) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const token = localStorage.getItem('accessToken');
    if (!token || token === 'undefined' || token === 'null') return;

    const s = getSocket(token);
    const handler = (data: T) => callbackRef.current(data);
    s.on(event, handler);
    return () => { s.off(event, handler); };
  }, [enabled, event]);
}

export function useAttendanceRefresh(onRefresh: () => void, enabled = true) {
  useSocket('attendance:updated', onRefresh, enabled);
}

export function useCheckoutMissing<T = unknown>(onMissing: (data: T) => void, enabled = true) {
  useSocket('checkout:missing', onMissing, enabled);
}
