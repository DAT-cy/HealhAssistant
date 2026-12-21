import { apiClient } from '../client';
import { apiVersion } from '@/config/api.config';
import { appendFile } from '@/utils/formFile';

export type KnowledgeStatus = 'REVIEW' | 'APPROVED' | 'REJECTED';
export interface KnowledgeCategory { id: number; code: string; name: string; module?: string | null; active: boolean; documentCount: number }
/** Module có kho tài liệu RAG riêng (mỗi module một kho tài liệu). */
export interface KnowledgeModuleInfo { code: string; name: string; description: string; approvedDocuments: number }
export interface KnowledgeStats { total: number; awaitingReview: number; approved: number; rejected: number; inactive: number }
export interface KnowledgeDocument {
  id: number;
  title: string;
  description: string | null;
  categoryCode: string;
  categoryName: string;
  documentType: string;
  sourceOrganization: string | null;
  sourceUrl: string | null;
  licenseName: string | null;
  rightsConfirmed: boolean;
  status: KnowledgeStatus;
  originalFilename: string;
  detectedMime: string;
  fileSizeBytes: number;
  fileSha256: string;
  chunkCount: number;
  extractionWarning: string | null;
  extractedText?: string | null;
  createdBy: number;
  reviewedBy: number | null;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  /** Bệnh lý mà tài liệu hướng dẫn (null = tài liệu chung). */
  diseaseCode?: string | null;
  diseaseName?: string | null;
  /** Bộ môn áp dụng (sport_catalog.code) hoặc ALL = mọi bộ môn; null = tài liệu chung. */
  sportCode?: string | null;
  sportName?: string | null;
  /** false = đã ngừng sử dụng, AI bỏ qua nhưng tài liệu vẫn được giữ. */
  active: boolean;
}
export interface KnowledgeAudit { id: number; actorId: number; action: string; details: string | null; createdAt: string }
export interface KnowledgeUpload {
  file: { uri: string; name: string; mimeType?: string | null; size?: number | null; file?: Blob | null };
  title: string;
  categoryCode: string;
  description: string;
  documentType: string;
  sourceOrganization: string;
  sourceUrl: string;
  licenseName: string;
  /** Mã bệnh trong danh mục; rỗng = tài liệu chung. */
  diseaseCode?: string;
  /** Bộ môn áp dụng (mã bộ môn hoặc ALL); rỗng = tài liệu chung. */
  sportCode?: string;
  /** Module sở hữu tài liệu (kho RAG riêng). */
  module?: string;
}

const path = `${apiVersion}/admin/knowledge`;

export const knowledgeAdminService = {
  categories: () => apiClient.request<KnowledgeCategory[]>(`${path}/categories`),
  modules: () => apiClient.request<KnowledgeModuleInfo[]>(`${path}/modules`),
  stats: () => apiClient.request<KnowledgeStats>(`${path}/stats`),
  list: (status: string, query: string, module?: string) => apiClient.request<KnowledgeDocument[]>(
    `${path}?status=${encodeURIComponent(status)}&q=${encodeURIComponent(query)}${module ? `&module=${encodeURIComponent(module)}` : ''}`),
  get: (id: number) => apiClient.request<KnowledgeDocument>(`${path}/${id}`),
  audit: (id: number) => apiClient.request<KnowledgeAudit[]>(`${path}/${id}/audit`),
  upload: async (input: KnowledgeUpload) => {
    const form = new FormData();
    const mimeType = input.file.mimeType || 'application/octet-stream';
    await appendFile(form, 'file', { uri: input.file.uri, name: input.file.name, type: mimeType, file: input.file.file });
    form.append('title', input.title);
    form.append('categoryCode', input.categoryCode);
    form.append('description', input.description);
    form.append('documentType', input.documentType);
    form.append('sourceOrganization', input.sourceOrganization);
    form.append('sourceUrl', input.sourceUrl);
    form.append('licenseName', input.licenseName);
    form.append('rightsConfirmed', 'true');
    if (input.diseaseCode) form.append('diseaseCode', input.diseaseCode);
    if (input.sportCode) form.append('sportCode', input.sportCode);
    if (input.module) form.append('module', input.module);
    return apiClient.request<KnowledgeDocument>(path, { method: 'POST', body: form, timeoutMs: 120000 });
  },
  importWhoGuideline: () => apiClient.request<KnowledgeDocument>(`${path}/import/who-physical-activity`, { method: 'POST', timeoutMs: 120000 }),
  review: (id: number, action: 'APPROVE' | 'REJECT', note: string) => {
    const form = new FormData();
    form.append('action', action);
    form.append('note', note);
    return apiClient.request<KnowledgeDocument>(`${path}/${id}/review`, { method: 'POST', body: form });
  },
  /** Gắn tài liệu với bệnh lý; diseaseCode rỗng = bỏ gắn. */
  assignDisease: (id: number, diseaseCode: string | null) => {
    const form = new FormData();
    form.append('diseaseCode', diseaseCode ?? '');
    return apiClient.request<KnowledgeDocument>(`${path}/${id}/disease`, { method: 'POST', body: form });
  },
  /** Gắn tài liệu với bộ môn (ALL = mọi bộ môn); sportCode rỗng = bỏ gắn. */
  assignSport: (id: number, sportCode: string | null) => {
    const form = new FormData();
    form.append('sportCode', sportCode ?? '');
    return apiClient.request<KnowledgeDocument>(`${path}/${id}/sport`, { method: 'POST', body: form });
  },
  archive: (id: number) => apiClient.request<boolean>(`${path}/${id}`, { method: 'DELETE' }),  /** Xóa vĩnh viễn: tài liệu, đoạn trích, lịch sử và file gốc. */
  deletePermanently: (id: number) => apiClient.request<boolean>(`${path}/${id}/permanent`, { method: 'DELETE' }),
  /** Ngừng sử dụng (active=false) hoặc dùng lại (active=true). */
  setActive: (id: number, active: boolean) => {
    const form = new FormData();
    form.append('active', String(active));
    return apiClient.request<KnowledgeDocument>(`${path}/${id}/active`, { method: 'POST', body: form });
  },
  /** Bật/tắt một danh mục tài liệu. */
  setCategoryActive: (id: number, active: boolean) => {
    const form = new FormData();
    form.append('active', String(active));
    return apiClient.request<KnowledgeCategory>(`${path}/categories/${id}/active`, { method: 'POST', body: form });
  },
};
