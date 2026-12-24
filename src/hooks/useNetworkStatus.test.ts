import React from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useNetworkStatus } from './useNetworkStatus';

const { act, create } = require('react-test-renderer');
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  NetInfoStateType: { none: 'none' },
  default: { configure: jest.fn(), addEventListener: jest.fn(() => () => {}) },
}));

let online: boolean;
function Harness() { online = useNetworkStatus(); return null; }

test('only a device without any network is offline, and no server is asked', async () => {
  expect((NetInfo.configure as jest.Mock).mock.calls[0][0].reachabilityShouldRun()).toBe(false);
  await act(async () => { create(React.createElement(Harness)); });
  const report = (NetInfo.addEventListener as jest.Mock).mock.calls[0][0];
  await act(async () => { report({ type: 'wifi', isConnected: true, isInternetReachable: false }); });
  expect(online).toBe(true);
  await act(async () => { report({ type: 'none', isConnected: false, isInternetReachable: false }); });
  expect(online).toBe(false);
  await act(async () => { report({ type: 'cellular', isConnected: true, isInternetReachable: false }); });
  expect(online).toBe(true);
});
