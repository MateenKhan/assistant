import { lazy, Suspense } from 'react';
import { usePhoneLayout } from '../components/tree/coarse-pointer';
import { setVideoEditorParts } from '../packages/video-editor';
import styles from './animate-view.module.css';
import { AnimateDesktop } from './desktop/AnimateDesktop';
import { AnimateExportSlot, AnimateHistorySlot } from './desktop/AnimateHeaderSlots';
import { CloudClipsNotice } from './media/CloudClipsNotice';
import { AnimatePhone } from './phone/AnimatePhone';
import { FilmSharePop } from './share/FilmSharePop';

const ProjectsKeeper = lazy(() => import('./project/ProjectsKeeper'));
const AnimateSharedLine = lazy(() =>
  import('./share/AnimateSharedLine').then((module) => ({
    default: module.AnimateSharedLine,
  })),
);

function Keeper(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <ProjectsKeeper />
      <AnimateSharedLine />
      <CloudClipsNotice />
      <FilmSharePop />
    </Suspense>
  );
}

export function installEditorParts(): void {
  setVideoEditorParts({
    classes: {
      screen: styles.screen,
      header: styles.header,
      headerTitle: styles.headerTitle,
      close: styles.close,
      toolSpace: styles.toolSpace,
    },
    usePhone: usePhoneLayout,
    Desktop: AnimateDesktop,
    Phone: AnimatePhone,
    History: AnimateHistorySlot,
    Export: AnimateExportSlot,
    Keeper,
  });
}
