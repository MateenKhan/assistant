import { cloudDocuments } from '../cloud/cloud-documents';
import { DOCUMENT_ROUTES } from '../storage/platform-format';

export const SERVER_PROJECTS = cloudDocuments(DOCUMENT_ROUTES['video-project']);
