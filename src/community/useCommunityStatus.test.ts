import React from 'react';
import { toast } from 'sonner-native';
import { getStatus, submitReport } from './store';
import { useCommunityStatus } from './useCommunityStatus';

const { act, create } = require('react-test-renderer');
jest.mock('sonner-native', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('./store', () => ({ getStatus: jest.fn(), submitReport: jest.fn() }));

let value: ReturnType<typeof useCommunityStatus>;
let renderer: any;
function Harness({ id }: { id: string | null }) { value = useCommunityStatus(id); return null; }
const show = (id: string | null) => act(async () => { renderer.update(React.createElement(Harness, { id })); });

let finishSubmit!: (result: { success: boolean; error?: string }) => void;
beforeEach(async () => {
  jest.clearAllMocks();
  (getStatus as jest.Mock).mockResolvedValue({ totals: { working: 0, notWorking: 0 }, confidence: 0 });
  (submitReport as jest.Mock).mockReturnValue(new Promise((resolve) => { finishSubmit = resolve; }));
  await act(async () => { renderer = create(React.createElement(Harness, { id: 'drink_1' })); });
  await act(async () => { value.submitReport('not_working'); });
});
afterEach(async () => { await act(async () => renderer.unmount()); });

const failure = { success: false, error: 'Failed to save report. Please try again.' };

test.each([null, 'drink_2'])('a vote that fails after the sheet moved to %s is reported', async (next) => {
  await show(next);
  await act(async () => { finishSubmit(failure); });
  expect(toast.error).toHaveBeenCalledTimes(1);
  expect(value.error).toBeNull(); // the other amenity shows no error
});

test('a vote that fails while the sheet is open is reported once', async () => {
  await act(async () => { finishSubmit(failure); });
  expect(toast.error).toHaveBeenCalledTimes(1);
  expect(value.error).toBe(failure.error);
});
