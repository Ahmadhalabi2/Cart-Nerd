/**
 * Error Handling Utilities
 * معالجة موحدة للأخطاء في كل التطبيق
 */
import { ApiError } from './api'

export interface ErrorDetails {
  message: string
  title?: string
  action?: string
  statusCode?: number
  canRetry: boolean
}

/**
 * معالجة الأخطاء وإرجاع تفاصيل واضحة
 */
export function handleError(error: unknown, context?: string): ErrorDetails {
  // API Error
  if (error instanceof ApiError) {
    return handleApiError(error, context)
  }

  // Network Error
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return {
      title: 'مشكلة بالاتصال',
      message: 'تحقق من اتصالك بالإنترنت وحاول مرة أخرى',
      action: 'retry',
      canRetry: true,
    }
  }

  // Generic Error
  const err = error as Error
  return {
    title: 'حدث خطأ',
    message: err.message || 'حدث خطأ غير متوقع. حاول مرة أخرى',
    canRetry: true,
  }
}

/**
 * معالجة أخطاء الـ API
 */
function handleApiError(error: ApiError, context?: string): ErrorDetails {
  const { status, message } = error

  // 401 - Unauthorized
  if (status === 401) {
    return {
      title: 'جلسة منتهية',
      message: 'جلستك انتهت. سجل دخول مرة أخرى',
      action: 'login',
      statusCode: 401,
      canRetry: false,
    }
  }

  // 403 - Forbidden
  if (status === 403) {
    return {
      title: 'غير مسموح',
      message: 'ليس لديك صلاحية لإجراء هذا العمل',
      statusCode: 403,
      canRetry: false,
    }
  }

  // 404 - Not Found
  if (status === 404) {
    return {
      title: 'غير موجود',
      message: context ? `${context} غير موجود أو تم حذفه` : 'العنصر المطلوب غير موجود',
      statusCode: 404,
      canRetry: false,
    }
  }

  // 409 - Conflict
  if (status === 409) {
    return {
      title: 'تعارض',
      message: message || 'هناك تعارض مع البيانات الحالية',
      statusCode: 409,
      canRetry: false,
    }
  }

  // 422 - Validation Error
  if (status === 422) {
    return {
      title: 'خطأ في البيانات',
      message: message || 'البيانات المدخلة غير صحيحة',
      statusCode: 422,
      canRetry: false,
    }
  }

  // 429 - Too Many Requests
  if (status === 429) {
    return {
      title: 'طلبات كثيرة',
      message: 'انتظر قليلاً قبل المحاولة مرة أخرى',
      statusCode: 429,
      canRetry: true,
    }
  }

  // 500 - Server Error
  if (status >= 500) {
    return {
      title: 'خطأ في السيرفر',
      message: 'حدث خطأ في السيرفر. حاول مرة أخرى لاحقاً',
      action: 'retry',
      statusCode: status,
      canRetry: true,
    }
  }

  // Default
  return {
    title: 'حدث خطأ',
    message: message || 'حدث خطأ غير متوقع. حاول مرة أخرى',
    statusCode: status,
    canRetry: true,
  }
}

/**
 * معالجة أخطاء الـform validation
 */
export function getValidationError(field: string): string {
  const errors: Record<string, string> = {
    email: 'البريد الإلكتروني غير صحيح',
    phone: 'رقم الموبايل غير صحيح',
    password: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل',
    required: 'هذا الحقل مطلوب',
    min: 'القيمة أقل من الحد الأدنى',
    max: 'القيمة أكبر من الحد الأقصى',
  }

  return errors[field] || 'قيمة غير صحيحة'
}

/**
 * تحقق إذا الخطأ قابل لإعادة المحاولة
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    const { status } = error
    // 401, 403, 404, 422 مو قابلة لإعادة المحاولة
    return ![401, 403, 404, 422].includes(status)
  }
  return true
}

/**
 * تحقق إذا الخطأ يتطلب تسجيل دخول
 */
export function requiresLogin(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 401
  }
  return false
}

/**
 * استخراج رسالة قصيرة للـtoast notifications
 */
export function getToastMessage(error: unknown): string {
  const details = handleError(error)
  return details.message
}

/**
 * استخراج رسالة مفصلة للـerror pages
 */
export function getDetailedMessage(error: unknown, context?: string): {
  title: string
  message: string
  canRetry: boolean
} {
  const details = handleError(error, context)
  return {
    title: details.title || 'حدث خطأ',
    message: details.message,
    canRetry: details.canRetry,
  }
}
