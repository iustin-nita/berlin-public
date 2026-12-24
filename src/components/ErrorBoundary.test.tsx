import React from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { ErrorBoundary } from './ErrorBoundary';

const { act, create } = require('react-test-renderer');

jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(async () => {}) }));

test('an error during launch shows Retry instead of a permanent splash screen', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  let broken = true;
  const Screen = () => {
    if (broken) throw new Error('broken');
    return React.createElement('Screen');
  };
  let tree: any;
  await act(async () => { tree = create(<ErrorBoundary><Screen /></ErrorBoundary>); });
  expect(SplashScreen.hideAsync).toHaveBeenCalled();
  broken = false;
  await act(async () => tree.root.findAll((node: any) => node.props.accessibilityRole === 'button')[0].props.onPress());
  expect(tree.root.findAllByType('Screen')).toHaveLength(1);
});
