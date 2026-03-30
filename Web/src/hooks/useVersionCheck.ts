'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '@/config';

// =====================================================
// Types
// =====================================================

export interface ChangelogChanges {
    features: string[];
    fixes: string[];
    improvements: string[];
}

export interface ChangelogEntry {
    version: string;
    date: string;
    summary: string;
    changes: ChangelogChanges;
}

interface VersionData {
    version: string;
    changelog: ChangelogEntry | null;
}

interface UseVersionCheckReturn {
    hasUpdate: boolean;
    currentVersion: string | null;
    newVersion: string | null;
    changelog: ChangelogEntry | null;
    dismiss: () => void;
    refresh: () => void;
}

// =====================================================
// Constants
// =====================================================

const STORAGE_KEY = 'app-version';
const DISMISSED_KEY = 'app-version-dismissed';
const POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes

// =====================================================
// Hook
// =====================================================

export function useVersionCheck(): UseVersionCheckReturn {
    const [hasUpdate, setHasUpdate] = useState(false);
    const [currentVersion, setCurrentVersion] = useState<string | null>(null);
    const [newVersion, setNewVersion] = useState<string | null>(null);
    const [changelog, setChangelog] = useState<ChangelogEntry | null>(null);
    const intervalRef = useRef<number | undefined>(undefined);

    const checkVersion = useCallback(async () => {
        try {
            const response = await axios.get<{ success: boolean; data: VersionData }>(
                `${API_BASE_URL}/api/version`
            );

            const { version, changelog: changelogEntry } = response.data.data;

            const storedVersion = localStorage.getItem(STORAGE_KEY);
            if (!storedVersion) {
                localStorage.setItem(STORAGE_KEY, version);
                setCurrentVersion(version);
                return;
            }

            setCurrentVersion(storedVersion);

            if (version !== storedVersion) {
                const dismissedVersion = localStorage.getItem(DISMISSED_KEY);
                if (dismissedVersion === version) return;

                setNewVersion(version);
                setChangelog(changelogEntry);
                setHasUpdate(true);
            }
        } catch {
            // Silently fail
        }
    }, []);

    useEffect(() => {
        const handleNewVersion = (event: CustomEvent<VersionData>) => {
            const { version, changelog: changelogEntry } = event.detail;
            const storedVersion = localStorage.getItem(STORAGE_KEY);

            if (storedVersion && version !== storedVersion) {
                const dismissedVersion = localStorage.getItem(DISMISSED_KEY);
                if (dismissedVersion === version) return;

                setNewVersion(version);
                setChangelog(changelogEntry);
                setHasUpdate(true);
            }
        };

        window.addEventListener('app:new-version', handleNewVersion as EventListener);
        return () => {
            window.removeEventListener('app:new-version', handleNewVersion as EventListener);
        };
    }, []);

    useEffect(() => {
        const timerId = window.setTimeout(() => {
            void checkVersion();
        }, 0);

        intervalRef.current = window.setInterval(() => {
            void checkVersion();
        }, POLL_INTERVAL);

        return () => {
            window.clearTimeout(timerId);
            if (intervalRef.current !== undefined) window.clearInterval(intervalRef.current);
        };
    }, [checkVersion]);

    const dismiss = useCallback(() => {
        if (newVersion) localStorage.setItem(DISMISSED_KEY, newVersion);
        setHasUpdate(false);
    }, [newVersion]);

    const refresh = useCallback(() => {
        if (newVersion) {
            localStorage.setItem(STORAGE_KEY, newVersion);
            localStorage.removeItem(DISMISSED_KEY);
        }
        window.location.reload();
    }, [newVersion]);

    return { hasUpdate, currentVersion, newVersion, changelog, dismiss, refresh };
}
