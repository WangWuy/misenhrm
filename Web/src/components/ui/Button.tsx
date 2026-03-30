'use client';

import React from 'react';
import { LucideIcon, Loader2 } from 'lucide-react';
import styles from './Button.module.scss';
import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'warning' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: LucideIcon;
    iconPosition?: 'left' | 'right';
    loading?: boolean;
    fullWidth?: boolean;
    children?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
    variant = 'primary',
    size = 'md',
    icon: Icon,
    iconPosition = 'left',
    loading = false,
    fullWidth = false,
    disabled,
    className,
    children,
    ...props
}) => {
    const cls = cn(
        styles.button,
        styles[variant],
        styles[size],
        fullWidth && styles.fullWidth,
        className,
    );

    return (
        <button
            className={cls}
            disabled={disabled || loading}
            {...props}
        >
            {loading && <Loader2 className={styles.spinner} />}
            {!loading && Icon && iconPosition === 'left' && <Icon className={styles.icon} />}
            {children}
            {!loading && Icon && iconPosition === 'right' && <Icon className={styles.icon} />}
        </button>
    );
};

// Icon-only button variant
interface IconButtonProps extends Omit<ButtonProps, 'children'> {
    icon: LucideIcon;
    title?: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
    icon: Icon,
    variant = 'ghost',
    size = 'md',
    title,
    className,
    loading = false,
    disabled,
    ...props
}) => {
    const cls = cn(
        styles.iconButton,
        styles[`icon${variant}`],
        styles[`icon${size}`],
        className,
    );

    return (
        <button
            className={cls}
            title={title}
            disabled={disabled || loading}
            {...props}
        >
            {loading ? <Loader2 className={cn(styles.icon, styles.spinner)} /> : <Icon className={styles.icon} />}
        </button>
    );
};
