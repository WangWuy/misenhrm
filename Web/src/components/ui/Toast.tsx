'use client';

import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { CheckCircle, XCircle, AlertCircle, X } from 'lucide-react';
import styles from './Toast.module.scss';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
    id: string;
    type: ToastType;
    message: string;
    onClick?: () => void;
}

interface ToastContextType {
    showToast: (message: string, type: ToastType, onClick?: () => void) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const MAX_TOASTS = 3;
    const DEDUP_WINDOW_MS = 1000;
    const lastToastRef = useRef<{ message: string; type: ToastType; time: number } | null>(null);

    const showToast = useCallback((message: string, type: ToastType = 'info', onClick?: () => void) => {
        const now = Date.now();
        if (
            lastToastRef.current &&
            lastToastRef.current.message === message &&
            lastToastRef.current.type === type &&
            now - lastToastRef.current.time < DEDUP_WINDOW_MS
        ) {
            return;
        }
        lastToastRef.current = { message, type, time: now };

        const id = Math.random().toString(36).substr(2, 9);
        setToasts((prev) => {
            const next = [...prev, { id, type, message, onClick }];
            return next.length > MAX_TOASTS ? next.slice(next.length - MAX_TOASTS) : next;
        });

        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 5000);
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className={styles.toastContainer} aria-live="polite" aria-atomic="true">
                {toasts.map((toast) => (
                    <ToastItem key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
                ))}
            </div>
        </ToastContext.Provider>
    );
}

const SWIPE_THRESHOLD = 80;

function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
    const icons = {
        success: CheckCircle,
        error: XCircle,
        info: AlertCircle,
        warning: AlertCircle,
    };

    const Icon = icons[toast.type];

    const dragRef = useRef<HTMLDivElement>(null);
    const startXRef = useRef(0);
    const currentXRef = useRef(0);
    const isDraggingRef = useRef(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isDismissing, setIsDismissing] = useState(false);

    const updateDragPosition = (x: number) => {
        if (dragRef.current) {
            dragRef.current.style.setProperty('--drag-x', `${x}px`);
            dragRef.current.style.setProperty('--drag-opacity', `${Math.max(0, 1 - x / 200)}`);
        }
    };

    const handlePointerDown = (e: React.PointerEvent) => {
        if ((e.target as HTMLElement).closest('button')) return;
        isDraggingRef.current = true;
        startXRef.current = e.clientX;
        currentXRef.current = 0;
        setIsDragging(true);
        updateDragPosition(0);
        dragRef.current?.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (!isDraggingRef.current) return;
        const clampedX = Math.max(0, e.clientX - startXRef.current);
        currentXRef.current = clampedX;
        updateDragPosition(clampedX);
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        if (!isDraggingRef.current) return;
        isDraggingRef.current = false;
        setIsDragging(false);
        dragRef.current?.releasePointerCapture(e.pointerId);

        if (currentXRef.current > SWIPE_THRESHOLD) {
            setIsDismissing(true);
            setTimeout(onClose, 200);
        } else {
            updateDragPosition(0);
        }
    };

    const handleClick = () => {
        if (currentXRef.current > 5) return;
        if (toast.onClick) {
            toast.onClick();
            onClose();
        }
    };

    const cls = [
        styles.toast,
        styles[toast.type],
        toast.onClick ? styles.clickable : '',
        isDragging ? styles.dragging : '',
        isDismissing ? styles.dismissing : '',
    ].filter(Boolean).join(' ');

    return (
        <div
            ref={dragRef}
            className={cls}
            role="alert"
            aria-live="assertive"
            onClick={handleClick}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
        >
            <Icon className={styles.icon} aria-hidden="true" />
            <p className={styles.message}>{toast.message}</p>
            <button
                onClick={(e) => { e.stopPropagation(); onClose(); }}
                className={styles.closeButton}
                aria-label="Close notification"
            >
                <X className={styles.closeIcon} />
            </button>
        </div>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within ToastProvider');
    }
    return context;
}
