import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { useBackCloses } from './use-back-closes';

let root: Root;
let closed: string[];

function Layer({ name }: { name: string }) {
  useBackCloses(true, () => closed.push(name));
  return null;
}

const settle = (): Promise<void> => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 60))));
const show = (...names: string[]): Promise<void> => {
  act(() => root.render(names.map((name) => <Layer key={name} name={name} />)));
  return settle();
};
const back = async (): Promise<void> => {
  window.history.back();
  await settle();
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  closed = [];
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  act(() => root.unmount());
  await settle();
});

it('Back closes only what is on top: the picture first, then the chat', async () => {
  await show('chat', 'picture');
  await back();
  expect(closed).toEqual(['picture']);
  await show('chat');
  await back();
  expect(closed).toEqual(['picture', 'chat']);
});

it('closing the picture and the chat together leaves the page itself where it was', async () => {
  window.history.replaceState({ page: 'shop' }, '');
  await show('chat', 'picture');
  await show();
  expect(closed).toEqual([]);
  expect(window.history.state).toEqual({ page: 'shop' });
  await show('chat');
  await back();
  expect(closed).toEqual(['chat']);
  expect(window.history.state).toEqual({ page: 'shop' });
});

it('a picture closed by its button leaves the chat open, and Back then closes the chat', async () => {
  await show('chat');
  await show('chat', 'picture');
  await show('chat');
  expect(closed).toEqual([]);
  await back();
  expect(closed).toEqual(['chat']);
});
