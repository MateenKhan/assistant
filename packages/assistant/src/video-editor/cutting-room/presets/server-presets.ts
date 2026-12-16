import { cloudDocuments } from '../cloud/cloud-documents';
import { DOCUMENT_ROUTES } from '../storage/platform-format';

export const SERVER_PRESETS = cloudDocuments(DOCUMENT_ROUTES['video-preset']);
