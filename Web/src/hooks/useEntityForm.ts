import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useToast } from '@/components/ui/Toast';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface UseEntityFormOptions<TSchema extends z.ZodType<any, any>> {
    schema: TSchema;
    defaultValues?: z.infer<TSchema>;
    onSubmit: (data: z.infer<TSchema>) => Promise<void>;
    redirectUrl?: string;
    redirectDelay?: number;
    successMessage?: string;
    errorMessage?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface UseEntityFormReturn<TSchema extends z.ZodType<any, any>> {
    form: UseFormReturn<z.infer<TSchema>>;
    onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
    loading: boolean;
    error: string | null;
    success: boolean;
    setError: (error: string | null) => void;
}

/**
 * Generic form hook — react-hook-form + zod validation + toast notifications
 *
 * @example
 * const { form, onSubmit, loading } = useEntityForm({
 *   schema: employeeSchema,
 *   defaultValues: { fullName: '', email: '' },
 *   onSubmit: async (data) => {
 *     await employeeService.create(data);
 *   },
 *   redirectUrl: '/employees',
 *   successMessage: 'Tạo nhân viên thành công!'
 * });
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useEntityForm<TSchema extends z.ZodType<any, any>>({
    schema,
    defaultValues,
    onSubmit: onSubmitCallback,
    redirectUrl,
    redirectDelay = 1500,
    successMessage = 'Thao tác thành công!',
    errorMessage,
}: UseEntityFormOptions<TSchema>): UseEntityFormReturn<TSchema> {
    const router = useRouter();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const form = useForm<z.infer<TSchema>>({
        // @ts-expect-error - zod/react-hook-form type compatibility issue
        resolver: zodResolver(schema),
        defaultValues,
        mode: 'onBlur'
    });

    const handleSubmit = form.handleSubmit(
        async (data) => {
            setLoading(true);
            setError(null);

            try {
                // @ts-expect-error - zod inferred type compatibility
                await onSubmitCallback(data);
                setSuccess(true);
                showToast(successMessage, 'success');

                if (redirectUrl) {
                    setTimeout(() => {
                        router.push(redirectUrl);
                    }, redirectDelay);
                }
            } catch (err: unknown) {
                const msg = errorMessage || (err instanceof Error ? err.message : 'Đã có lỗi xảy ra');
                setError(msg);
                showToast(msg, 'error');
                console.error('Form submit error:', err);
            } finally {
                setLoading(false);
            }
        },
        (fieldErrors) => {
            const count = Object.keys(fieldErrors).length;
            if (count > 0) {
                showToast('Vui lòng điền đầy đủ thông tin trong form', 'warning');
            }
        }
    );

    return {
        // @ts-expect-error - UseFormReturn type compatibility
        form,
        onSubmit: handleSubmit,
        loading,
        error,
        success,
        setError
    };
}
