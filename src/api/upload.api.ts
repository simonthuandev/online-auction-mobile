import { apiClient, AppApiError, normalizeApiError } from './client';
import type { components } from '../contracts/api.generated';

export type CloudinarySignature = components['schemas']['CloudinarySignature'];
export type UploadPurpose = 'avatar' | 'product' | 'kyc';

export const DEFAULT_ALLOWED_IMAGE_FORMATS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
] as const;

export const DEFAULT_MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export interface MobileImageAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  base64?: string | null;
}

export interface ImageAssetValidationResult {
  valid: boolean;
  error?: string;
  normalizedName?: string;
  normalizedType?: string;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const EXTENSION_BY_MIME_SUBTYPE: Record<string, string> = {
  jpeg: 'jpg',
  jpg: 'jpg',
  png: 'png',
  webp: 'webp',
};

function isFormatAllowed(
  format: string,
  allowedSet: ReadonlySet<string>
): boolean {
  const normalized = format.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === 'jpg' || normalized === 'jpeg') {
    return allowedSet.has('jpg') || allowedSet.has('jpeg');
  }
  return allowedSet.has(normalized);
}

function extractExtensionFromNameOrUri(value: string | null | undefined): string {
  if (!value || typeof value !== 'string') return '';
  const hashIdx = value.indexOf('#');
  const withoutHash = hashIdx >= 0 ? value.slice(0, hashIdx) : value;
  const queryIdx = withoutHash.indexOf('?');
  const cleanPath = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
  const lastSlash = cleanPath.lastIndexOf('/');
  const baseName = lastSlash >= 0 ? cleanPath.slice(lastSlash + 1) : cleanPath;
  const dotIdx = baseName.lastIndexOf('.');
  return dotIdx > 0 ? baseName.slice(dotIdx + 1).trim().toLowerCase() : '';
}

function extractBaseName(value: string | null | undefined): string {
  if (!value || typeof value !== 'string') return '';
  const hashIdx = value.indexOf('#');
  const withoutHash = hashIdx >= 0 ? value.slice(0, hashIdx) : value;
  const queryIdx = withoutHash.indexOf('?');
  const cleanPath = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
  const lastSlash = cleanPath.lastIndexOf('/');
  return (lastSlash >= 0 ? cleanPath.slice(lastSlash + 1) : cleanPath).trim();
}

/**
 * Validates selected image asset format (jpg/jpeg/png/webp) and size (<= 5MB by default).
 */
export function validateImageAsset(
  asset: MobileImageAsset | null | undefined,
  allowedFormats: readonly string[] = DEFAULT_ALLOWED_IMAGE_FORMATS,
  maxFileSizeBytes: number = DEFAULT_MAX_IMAGE_SIZE_BYTES
): ImageAssetValidationResult {
  const uri = asset?.uri?.trim();
  if (!uri) {
    return {
      valid: false,
      error: 'Không tìm thấy tệp ảnh hợp lệ.',
    };
  }

  const maxBytes =
    Number.isFinite(maxFileSizeBytes) && maxFileSizeBytes > 0
      ? maxFileSizeBytes
      : DEFAULT_MAX_IMAGE_SIZE_BYTES;

  if (typeof asset?.fileSize === 'number') {
    if (!Number.isFinite(asset.fileSize) || asset.fileSize <= 0) {
      return {
        valid: false,
        error: 'Tệp ảnh rỗng hoặc không hợp lệ.',
      };
    }

    if (asset.fileSize > maxBytes) {
      const rawMb = maxBytes / (1024 * 1024);
      const maxMbLabel = Number.isInteger(rawMb)
        ? String(rawMb)
        : rawMb.toFixed(1);
      return {
        valid: false,
        error: `Dung lượng ảnh vượt quá giới hạn ${maxMbLabel} MB.`,
      };
    }
  }

  const effectiveFormats =
    allowedFormats.length > 0 ? allowedFormats : DEFAULT_ALLOWED_IMAGE_FORMATS;
  const allowedSet = new Set(
    effectiveFormats.map((fmt) => fmt.trim().toLowerCase()).filter(Boolean)
  );
  const formatListLabel = effectiveFormats
    .map((fmt) => fmt.trim().toUpperCase())
    .join(', ');

  const rawMime = (asset?.mimeType || '').trim().toLowerCase();
  let mimeSubtype = '';
  if (rawMime) {
    if (!rawMime.startsWith('image/')) {
      return {
        valid: false,
        error: `Chỉ hỗ trợ tệp ảnh (${formatListLabel}).`,
      };
    }
    mimeSubtype = rawMime.slice('image/'.length).split(';')[0]?.trim() ?? '';
    if (!isFormatAllowed(mimeSubtype, allowedSet)) {
      return {
        valid: false,
        error: `Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận: ${formatListLabel}.`,
      };
    }
  }

  const fileExt =
    extractExtensionFromNameOrUri(asset?.fileName) ||
    extractExtensionFromNameOrUri(uri);
  if (fileExt && !isFormatAllowed(fileExt, allowedSet)) {
    return {
      valid: false,
      error: `Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận: ${formatListLabel}.`,
    };
  }

  if (!mimeSubtype && !fileExt) {
    return {
      valid: false,
      error: `Không thể xác định định dạng ảnh. Chỉ chấp nhận: ${formatListLabel}.`,
    };
  }

  const resolvedExt =
    fileExt || EXTENSION_BY_MIME_SUBTYPE[mimeSubtype] || mimeSubtype || 'jpg';
  const rawName =
    extractBaseName(asset?.fileName) || extractBaseName(uri) || `upload.${resolvedExt}`;
  const normalizedName = rawName.includes('.')
    ? rawName
    : `${rawName}.${resolvedExt}`;
  const normalizedType =
    rawMime || MIME_BY_EXTENSION[resolvedExt] || `image/${resolvedExt}`;

  return {
    valid: true,
    normalizedName,
    normalizedType,
  };
}

/**
 * Requests a short-lived Cloudinary signed upload payload from backend.
 * Calls POST /api/uploads/cloudinary-signature.
 */
export async function requestCloudinarySignature(
  purpose: UploadPurpose
): Promise<CloudinarySignature> {
  const response = await apiClient.post<CloudinarySignature>(
    '/api/uploads/cloudinary-signature',
    { purpose }
  );
  return response.data;
}

/**
 * Uploads a mobile image asset directly to Cloudinary using the signed payload.
 * Never attaches Authorization or manually sets multipart Content-Type.
 */
export async function uploadImageToCloudinary(
  purpose: UploadPurpose,
  asset: MobileImageAsset
): Promise<string> {
  const preCheck = validateImageAsset(asset);
  if (!preCheck.valid) {
    throw new AppApiError(
      preCheck.error || 'Tệp ảnh không hợp lệ.',
      'INVALID_FILE',
      400
    );
  }

  const sig = await requestCloudinarySignature(purpose);
  const allowedFormats =
    sig.allowedFormats?.length > 0
      ? sig.allowedFormats
      : DEFAULT_ALLOWED_IMAGE_FORMATS;
  const maxFileSizeBytes =
    typeof sig.maxFileSizeBytes === 'number' && sig.maxFileSizeBytes > 0
      ? sig.maxFileSizeBytes
      : DEFAULT_MAX_IMAGE_SIZE_BYTES;

  const validation = validateImageAsset(asset, allowedFormats, maxFileSizeBytes);
  if (!validation.valid) {
    throw new AppApiError(
      validation.error || 'Tệp ảnh không hợp lệ.',
      'INVALID_FILE',
      400
    );
  }

  const trimmedBase64 =
    typeof asset.base64 === 'string' ? asset.base64.trim() : '';

  if (trimmedBase64 && typeof asset.fileSize !== 'number') {
    const estimatedBytes = Math.floor((trimmedBase64.length * 3) / 4);
    if (estimatedBytes > maxFileSizeBytes) {
      const rawMb = maxFileSizeBytes / (1024 * 1024);
      const maxMbLabel = Number.isInteger(rawMb)
        ? String(rawMb)
        : rawMb.toFixed(1);
      throw new AppApiError(
        `Dung lượng ảnh vượt quá giới hạn ${maxMbLabel} MB.`,
        'INVALID_FILE',
        400
      );
    }
  }

  let response: Response;
  try {
    if (trimmedBase64) {
      const dataUri = trimmedBase64.startsWith('data:')
        ? trimmedBase64
        : `data:${validation.normalizedType ?? 'image/jpeg'};base64,${trimmedBase64}`;

      response = await fetch(sig.uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          file: dataUri,
          api_key: sig.apiKey,
          timestamp: String(sig.timestamp),
          signature: sig.signature,
          folder: sig.folder,
          allowed_formats: allowedFormats.join(','),
          unique_filename: 'true',
        }),
      });
    } else {
      const formData = new FormData();
      formData.append('file', {
        uri: asset.uri.trim(),
        name: validation.normalizedName ?? 'avatar.jpg',
        type: validation.normalizedType ?? 'image/jpeg',
      } as unknown as Blob);
      formData.append('api_key', sig.apiKey);
      formData.append('timestamp', String(sig.timestamp));
      formData.append('signature', sig.signature);
      formData.append('folder', sig.folder);
      formData.append('allowed_formats', allowedFormats.join(','));
      formData.append('unique_filename', 'true');

      response = await fetch(sig.uploadUrl, {
        method: 'POST',
        body: formData,
      });
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[CloudinaryUpload] request failed:', {
        uploadUrl: sig.uploadUrl,
        mode: trimmedBase64 ? 'json-base64' : 'multipart',
        error: err instanceof Error ? err.message : String(err),
      });
    }
    const apiErr = new AppApiError(
      'Không thể kết nối tới máy chủ tải ảnh. Bạn vẫn có thể dán URL ảnh trực tiếp.',
      'ERR_NETWORK'
    );
    if (err instanceof Error) {
      apiErr.stack = err.stack;
    }
    throw apiErr;
  }

  const jsonBody = (await response.json().catch(() => null)) as {
    secure_url?: unknown;
    message?: unknown;
    error?: { message?: unknown };
  } | null;

  if (!response.ok) {
    const upstreamMsg =
      typeof jsonBody?.error?.message === 'string'
        ? jsonBody.error.message
        : typeof jsonBody?.message === 'string'
          ? jsonBody.message
          : undefined;
    throw new AppApiError(
      upstreamMsg || 'Tải ảnh lên Cloudinary thất bại.',
      'CLOUDINARY_UPLOAD_FAILED',
      response.status
    );
  }

  const secureUrl =
    typeof jsonBody?.secure_url === 'string' ? jsonBody.secure_url.trim() : '';
  if (!secureUrl || !/^https?:\/\/.+/i.test(secureUrl)) {
    throw new AppApiError(
      'Phản hồi tải ảnh không chứa URL hợp lệ.',
      'CLOUDINARY_INVALID_RESPONSE',
      response.status
    );
  }

  return secureUrl;
}

/**
 * Maps Cloudinary / backend upload errors into clear Vietnamese guidance,
 * highlighting the manual URL fallback when 501 FEATURE_NOT_IMPLEMENTED occurs.
 */
export function mapUploadErrorMessage(err: unknown): string {
  const apiErr =
    err instanceof AppApiError
      ? err
      : err instanceof Error
        ? normalizeApiError(err)
        : new AppApiError('Đã xảy ra lỗi không xác định');
  const status = apiErr.status;
  const code = (apiErr.code || '').toUpperCase();

  if (status === 501 || code === 'FEATURE_NOT_IMPLEMENTED') {
    return 'Tải ảnh Cloudinary chưa được cấu hình — bạn vẫn có thể dán URL ảnh trực tiếp.';
  }

  if (status === 403 || code === 'FORBIDDEN') {
    return 'Bạn không có quyền tải ảnh cho mục đích này.';
  }

  if (status === 401 || code === 'UNAUTHORIZED') {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }

  return (
    apiErr.message ||
    'Không thể tải ảnh lên lúc này. Bạn vẫn có thể dán URL ảnh trực tiếp.'
  );
}
