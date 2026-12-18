import { apiClient } from '../client';
import { Point3D, PostureAssessmentResponse, PostureImageAssessmentResponse, PostureView } from '../types';
import { apiVersion } from '@/config/api.config';
import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import { appendFile } from '@/utils/formFile';

export interface PostureRequest {
  leftShoulder: Point3D; rightShoulder: Point3D; leftHip: Point3D; rightHip: Point3D;
  leftEar: Point3D; rightEar: Point3D; neck: Point3D; view: PostureView;
}
export const postureService = {
  assess: (body: PostureRequest) => apiClient.request<PostureAssessmentResponse>(`${apiVersion}/posture/assess`, { method: 'POST', body: JSON.stringify(body) }),
  /** Đánh giá tình trạng cơ thể từ ảnh chụp hoặc ảnh tải lên (AI thị giác). */
  assessImage: async (asset: ImagePickerAsset, view: PostureView) => {
    const form = new FormData();
    if (Platform.OS === 'web') {
      const image = asset.file ?? await (await fetch(asset.uri)).blob();
      form.append('file', image, asset.fileName ?? 'posture.jpg');
    } else {
      await appendFile(form, 'file', { uri: asset.uri, name: asset.fileName ?? 'posture.jpg', type: asset.mimeType ?? 'image/jpeg' });
    }
    form.append('view', view);
    return apiClient.request<PostureImageAssessmentResponse>(`${apiVersion}/posture/assess-image`, { method: 'POST', body: form, ai: true, timeoutMs: 120000 });
  },
};
