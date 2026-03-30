// =====================================================
// Formatting Utilities
// Common formatting functions used across MisenHR
// Ported from OvalXanh, removed sales-specific formatters
// =====================================================

/**
 * Format ngày giờ theo tiếng Việt
 */
export function formatDateTime(dateString: string | Date, options?: {
    showTime?: boolean;
    showSeconds?: boolean;
}): string {
    const { showTime = true, showSeconds = false } = options || {};
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'N/A';

    const dateOptions: Intl.DateTimeFormatOptions = {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    };

    if (showTime) {
        dateOptions.hour = '2-digit';
        dateOptions.minute = '2-digit';
        if (showSeconds) {
            dateOptions.second = '2-digit';
        }
    }

    return date.toLocaleString('vi-VN', dateOptions);
}

/**
 * Format ngày (không có giờ): dd/mm/yyyy
 */
export function formatDate(dateString: string | Date): string {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

/**
 * Format ngày + giờ: dd/mm/yyyy HH:mm
 */
export function formatDateTimeVN(dateString: string | Date | null | undefined): string {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/**
 * Relative time: "Vừa xong", "5 phút trước", "2 giờ trước"
 */
export function timeAgo(dateString: string | Date | null | undefined): string {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'N/A';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return 'Vừa xong';
    if (diffMinutes < 60) return `${diffMinutes} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return formatDate(dateString);
}

/**
 * Truncate text với ellipsis
 */
export function truncateText(text: string, maxLength: number = 50): string {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

/**
 * Format số lượng với đơn vị
 */
export function formatQuantity(quantity: number, unit?: string): string {
    const formatted = new Intl.NumberFormat('vi-VN').format(quantity);
    return unit ? `${formatted} ${unit}` : formatted;
}

/**
 * Format số điện thoại VN
 */
export function formatPhoneNumber(phone: string | null | undefined): string {
    if (!phone) return 'N/A';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
        return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
    }
    return phone;
}

/**
 * Format file size
 */
export function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Format số tiền VND
 */
export function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('vi-VN').format(amount) + ' ₫';
}
