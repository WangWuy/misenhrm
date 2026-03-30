import React from 'react';
import { LucideIcon, Info } from 'lucide-react';
import styles from './StatCard.module.scss';

export interface StatCardProps {
    title: string;
    value: string | number;
    icon: LucideIcon;
    variant?: 'blue' | 'green' | 'purple' | 'orange' | 'red' | 'cyan' | 'amber' | 'pink' | 'emerald' | 'teal' | 'rose';
    change?: string;
    subtitle?: string;
    tooltip?: string;
    onClick?: () => void;
    className?: string;
}

const variantClassMap = {
    blue: styles.blue,
    green: styles.green,
    purple: styles.purple,
    orange: styles.orange,
    red: styles.red,
    cyan: styles.cyan,
    amber: styles.amber,
    pink: styles.pink,
    emerald: styles.emerald,
    teal: styles.teal,
    rose: styles.rose,
} satisfies Record<NonNullable<StatCardProps['variant']>, string>;

export const StatCard: React.FC<StatCardProps> = ({
    title,
    value,
    icon: Icon,
    variant = 'teal',
    change,
    subtitle,
    tooltip,
    onClick,
    className = '',
}) => {
    const variantClass = variantClassMap[variant];
    const isPositiveChange = change && (change.startsWith('+') || !change.startsWith('-'));

    return (
        <div
            className={`${styles.statCard} ${variantClass} ${onClick ? styles.clickable : ''} ${className}`}
            onClick={onClick}
        >
            <div className={styles.iconWrapper}>
                <Icon className={styles.icon} />
            </div>
            <div className={styles.statInfo}>
                <div className={styles.titleRow}>
                    <p className={styles.statLabel} title={title}>{title}</p>
                    {tooltip && (
                        <span className={styles.tooltipWrapper}>
                            <Info size={11} className={styles.infoIcon} />
                            <span className={styles.tooltipBox}>{tooltip}</span>
                        </span>
                    )}
                </div>
                <p className={styles.statValue} title={String(value)}>{value}</p>
                {change && (
                    <p className={`${styles.statChange} ${isPositiveChange ? styles.changePositive : styles.changeNegative}`}>{change}</p>
                )}
                {subtitle && <p className={styles.statSubtitle} title={subtitle}>{subtitle}</p>}
            </div>
        </div>
    );
};

export default StatCard;
