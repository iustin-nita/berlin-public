import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MapScaleBar } from './MapScaleBar';

const { act, create } = require('react-test-renderer');

// MapLibre: 512 px tiles, so the world is 512 * 2^zoom points wide.
const EARTH_CIRCUMFERENCE = 40075016.686;
const metersPerPoint = (latitude: number, zoom: number) =>
  (EARTH_CIRCUMFERENCE * Math.cos((latitude * Math.PI) / 180)) / (512 * 2 ** zoom);

test.each([10, 12, 13.4, 15, 15.09, 17])('the bar is as long as its label says at zoom %s', async (zoomLevel) => {
  let renderer: any;
  await act(async () => { renderer = create(<MapScaleBar zoomLevel={zoomLevel} latitude={52.52} />); });

  const labels = renderer.root.findAllByType(Text).map((node: any) => String(node.props.children));
  const [, value, unit] = labels[labels.length - 1].match(/^([\d.]+) (km|m)$/)!;
  const labelMeters = Number(value) * (unit === 'km' ? 1000 : 1);
  // The bar fills its padded container.
  const container = renderer.root.findAllByType(View)
    .map((node: any) => StyleSheet.flatten(node.props.style))
    .find((style: any) => typeof style.width === 'number');
  const barWidth = container.width - 2 * container.paddingHorizontal;

  expect(barWidth * metersPerPoint(52.52, zoomLevel)).toBeCloseTo(labelMeters, 0);
  expect(barWidth).toBeLessThanOrEqual(121);
  await act(async () => renderer.unmount());
});
