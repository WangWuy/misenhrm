import React from 'react';
import Link from 'next/link';
import { Save, X, LucideIcon, Plus } from 'lucide-react';
import styles from './FormActions.module.scss';

interface FormActionsProps {
    cancelUrl: string;
    submitText?: string;
    submitIcon?: LucideIcon;
    loading?: boolean;
    loadingText?: string;
    disabled?: boolean;
    showCreateAnother?: boolean;
    createAnotherText?: string;
    onCreateAnother?: () => void;
}

export function FormActions({
    cancelUrl,
    submitText = 'Lưu',
    submitIcon: SubmitIcon = Save,
    loading = false,
    loadingText = 'Đang lưu...',
    disabled = false,
    showCreateAnother = false,
    createAnotherText = 'Tạo tiếp',
    onCreateAnother
}: FormActionsProps) {
    return (
        <div className={styles.actions}>
            <Link href={cancelUrl}>
                <button
                    type="button"
                    className={styles.buttonSecondary}
                    disabled={loading || disabled}
                >
                    <X className={styles.btnIcon} />
                    Hủy
                </button>
            </Link>
            <div className={styles.submitGroup}>
                {showCreateAnother && onCreateAnother && (
                    <button
                        type="button"
                        className={styles.buttonOutline}
                        disabled={loading || disabled}
                        onClick={onCreateAnother}
                    >
                        <Plus className={styles.btnIcon} />
                        {createAnotherText}
                    </button>
                )}
                <button
                    type="submit"
                    className={styles.buttonPrimary}
                    disabled={loading || disabled}
                >
                    {loading ? (
                        <>
                            <span className={styles.spinner}></span>
                            {loadingText}
                        </>
                    ) : (
                        <>
                            <SubmitIcon className={styles.btnIcon} />
                            {submitText}
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}
