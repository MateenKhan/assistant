import { useEffect } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconDocument } from '../../components/EditorIcons';
import { ProjectsPanel } from '../../cutting-room/projects/ProjectsPanel';
import { showProjects, useProjects } from '../../cutting-room/projects/use-projects';
import styles from './project-rows.module.css';

export default function ProjectsOptions(): JSX.Element {
  const open = useProjects((state) => state.listOpen);
  const loaded = useProjects((state) => state.loaded);
  useEffect(() => {
    showProjects(true);
    return () => showProjects(false);
  }, []);
  return (
    <div className={styles.projects} data-testid="animate-projects-options" data-loaded={loaded ? 'true' : 'false'}>
      {open ? (
        <ProjectsPanel />
      ) : (
        <div className={styles.head}>
          <IconButton
            icon={IconDocument}
            label="Show every project on this device and in your account"
            caption="Projects"
            testId="animate-projects-show"
            hitPad
            onClick={() => showProjects(true)}
          />
        </div>
      )}
    </div>
  );
}
