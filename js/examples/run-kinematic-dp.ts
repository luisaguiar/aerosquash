import { sampleDatasetEps1000 } from '../test/golden/flight-pattern-eps1000';
import { kinematicDP } from '../src/kinematic-dp';
import { encodePolyline, decodePolyline, encodeValue } from '../src/polyline';
import { Point6DTuple } from '../src/types';
import { compareSimplifiedDecoded } from '../src/compare';
import { logFirstEncodedDifference } from '../src/utils';

// Run kinematic Douglas-Peucker on the sample dataset and inspect encoder/decoder output.
const simplified = kinematicDP(sampleDatasetEps1000, 32, { units: 'feet' });

// Convert Point6D[] to Point6DTuple[] to match the polyline encoder input shape.
const simplifiedTuples: Point6DTuple[] = simplified.map(p => [p.lat, p.lng, p.alt, p.speed, p.course, p.time]);

// Encode the simplified tuples into a compact polyline string.
const encoded = encodePolyline(simplifiedTuples, 'feet');
console.log("encoded:", encoded)

// Optional: compare against a known-good string from the Python reference.
const pythonEncoded = "encodePolyline output";

logFirstEncodedDifference(encoded, pythonEncoded);


// Decode the string back into tuples and compare with the original.
const decoded = decodePolyline(encoded, 'feet');
console.log("decoded:", decoded)

const comparison = compareSimplifiedDecoded(simplifiedTuples, decoded)
console.log("comparison:", comparison)
