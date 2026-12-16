import type { ComponentType } from 'react';
import { applyFilm, currentFilm } from '../film-file';
import { FilmTemplateShelf } from '../legacy/cutting-room/presets/film-template-shelf';

export function withFilmTemplates(Presets: ComponentType): ComponentType {
  return function PresetsWithFilmTemplates(): JSX.Element {
    return (
      <>
        <FilmTemplateShelf current={currentFilm} apply={applyFilm} />
        <Presets />
      </>
    );
  };
}
