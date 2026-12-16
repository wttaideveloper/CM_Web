import { commerceUpload } from "./commerce-client";
import type { CommerceRequestOptions } from "./commerce-client";
import type { GenericUploadResponse } from "./uploads.types";

export function uploadCommerceFile(
  file: File,
  folder?: string,
  options?: CommerceRequestOptions,
): Promise<GenericUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (folder) formData.append("folder", folder);
  return commerceUpload<GenericUploadResponse>("/uploads/", formData, options);
}
