// Re-exports AeroSquash.sampleDatasetEps1000 so existing test code
// that references the local name keeps compiling.
// The canonical data lives in Sources/AeroSquash/SampleData.swift.
@testable import AeroSquash

let goldenDatasetEps1000 = sampleDatasetEps1000
