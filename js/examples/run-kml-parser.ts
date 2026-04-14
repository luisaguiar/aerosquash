#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { kmlToPoints } from '../src/kml-parser';

function main(): void {
  // CLI args: input KML path (default flight.kml), output JSON path (default kml-points.json).
  const kmlPath = process.argv[2] ?? 'flight.kml';
  const outputPath = process.argv[3] ?? 'kml-points.json';

  // Read KML from disk and convert to normalized point samples.
  const resolvedPath = resolve(kmlPath);
  const kmlContent = readFileSync(resolvedPath, 'utf-8');
  // Downsample to every 5 meters to keep the output compact.
  const points = kmlToPoints(kmlContent, 5.0, 'meters');

  // Write the points to JSON for easy inspection or downstream tooling.
  const resolvedOutputPath = resolve(outputPath);
  writeFileSync(resolvedOutputPath, JSON.stringify(points, null, 2), 'utf-8');
  console.log(`Wrote ${points.length} points to ${resolvedOutputPath}`);
}

main();
