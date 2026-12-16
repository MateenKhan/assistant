export const PLATFORM_FORMAT_CONFIRMED = true;

export type DocumentKind = 'video-preset' | 'video-project';

export const DOCUMENT_ROUTES: Readonly<Record<DocumentKind, string>> = {
  'video-preset': '/api/video/presets',
  'video-project': '/api/video/projects',
};
