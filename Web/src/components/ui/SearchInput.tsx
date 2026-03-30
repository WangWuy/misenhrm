'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import styles from './SearchInput.module.scss';

interface SearchInputProps {
    placeholder?: string;
    value?: string;
    onChange: (value: string) => void;
    onClear?: () => void;
    debounceMs?: number;
    isLoading?: boolean;
    autoFocus?: boolean;
    className?: string;
}

export function SearchInput({
    placeholder = 'Tìm kiếm...',
    value: controlledValue,
    onChange,
    onClear,
    debounceMs = 300,
    isLoading = false,
    autoFocus = false,
    className,
}: SearchInputProps) {
    const isControlled = controlledValue !== undefined;
    const [internalValue, setInternalValue] = useState(controlledValue || '');
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const displayValue = isControlled ? controlledValue : internalValue;

    const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const newValue = e.target.value;
        if (!isControlled) {
            setInternalValue(newValue);
        }

        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        debounceRef.current = setTimeout(() => {
            onChange(newValue);
        }, debounceMs);
    }, [debounceMs, isControlled, onChange]);

    const handleClear = useCallback(() => {
        if (!isControlled) {
            setInternalValue('');
        }
        onChange('');
        onClear?.();
        inputRef.current?.focus();
    }, [isControlled, onChange, onClear]);

    // Cleanup debounce on unmount
    useEffect(() => {
        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, []);

    return (
        <div className={`${styles.container} ${className || ''}`}>
            <Search className={styles.searchIcon} />
            <input
                ref={inputRef}
                type="text"
                value={displayValue}
                onChange={handleChange}
                placeholder={placeholder}
                className={styles.input}
                autoFocus={autoFocus}
            />
            {isLoading && (
                <Loader2 className={styles.loadingIcon} />
            )}
            {displayValue && !isLoading && (
                <button
                    onClick={handleClear}
                    className={styles.clearButton}
                    type="button"
                    aria-label="Xóa tìm kiếm"
                >
                    <X className={styles.clearIcon} />
                </button>
            )}
        </div>
    );
}
