import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Sheet } from './Sheet';

const mockExpand = jest.fn();
const mockClose = jest.fn();
jest.mock('@gorhom/bottom-sheet', () => {
  const { createElement, forwardRef, useImperativeHandle } = require('react');
  return {
    __esModule: true,
    default: forwardRef((props: object, ref: unknown) => {
      useImperativeHandle(ref, () => ({ expand: mockExpand, close: mockClose }));
      return createElement('BottomSheet', props);
    }),
  };
});

let tree: ReactTestRenderer;
const onClose = jest.fn();
const show = (openKey: string | null) =>
  act(() => {
    const sheet = <Sheet openKey={openKey} snapPoints={['45%', '88%']} onClose={onClose}>{null}</Sheet>;
    if (tree) tree.update(sheet);
    else tree = create(sheet);
  });
const sheets = () => tree.root.findAll((n) => (n.type as unknown) === 'BottomSheet');

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  tree = undefined as unknown as ReactTestRenderer;
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

test('a closed sheet does not exist, so a rotation cannot bring it into view', () => {
  show(null);
  expect(sheets()).toHaveLength(0);
  show('a');
  expect(sheets()[0].props.index).toBe(1);
  show(null);
  expect(mockClose).toHaveBeenCalledTimes(1);
  expect(sheets()).toHaveLength(1);
  act(() => sheets()[0].props.onClose());
  expect(sheets()).toHaveLength(0);
});

test('a sheet that never reports the end of its closing animation still goes away', () => {
  show('a');
  show(null);
  act(() => { jest.advanceTimersByTime(1000); });
  expect(sheets()).toHaveLength(0);
});

test('opening again while the sheet closes keeps it open', () => {
  show('a');
  show(null);
  act(() => { jest.advanceTimersByTime(500); });
  mockExpand.mockClear();
  show('b');
  expect(mockExpand).toHaveBeenCalledTimes(1);
  act(() => { jest.advanceTimersByTime(5000); });
  expect(sheets()).toHaveLength(1);
});

test('drags count only after the opening animation, each time the sheet opens', () => {
  const draggable = () => sheets()[0].props.enableHandlePanningGesture && sheets()[0].props.enableContentPanningGesture;
  show('a');
  expect(draggable()).toBe(false);
  act(() => sheets()[0].props.onChange(1));
  expect(draggable()).toBe(true);
  show(null);
  act(() => sheets()[0].props.onClose());
  show('b');
  expect(draggable()).toBe(false);
});

test('dragging the sheet down tells the owner', () => {
  function Owner() {
    const [openKey, setOpenKey] = React.useState<string | null>('a');
    return <Sheet openKey={openKey} snapPoints={['75%']} onClose={() => setOpenKey(null)}>{null}</Sheet>;
  }
  act(() => { tree = create(<Owner />); });
  expect(sheets()).toHaveLength(1);
  act(() => sheets()[0].props.onClose());
  expect(sheets()).toHaveLength(0);
});
