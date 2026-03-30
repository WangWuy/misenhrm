// =====================================================
// API Response wrapper (matches backend convention)
// =====================================================

export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message?: string;
    error?: string;
}
