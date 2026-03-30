export class ValidationHelper {
    static parsePositiveIntId(value: string | number, fieldName = 'ID'): number {
        const id = typeof value === 'string' ? parseInt(value) : value;
        if (isNaN(id) || id <= 0) {
            throw new Error(`${fieldName} không hợp lệ`);
        }
        return id;
    }

    static isValidEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email.trim());
    }

    static validateStringLength(
        value: string,
        minLength: number,
        maxLength: number,
        fieldName = 'Trường'
    ): void {
        const trimmed = value.trim();
        if (trimmed.length < minLength || trimmed.length > maxLength) {
            throw new Error(`${fieldName} phải từ ${minLength}-${maxLength} ký tự`);
        }
    }
}
