import type { ComponentType } from 'react';
import { applyFilm, currentFilm } from '../film-file';
import { FilmTemplateShelf } from '../../cutting-room/presets/FilmTemplateShelf';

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
