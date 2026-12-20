# Local CPU benchmark

scripts/benchmark.ps1 on Windows amd64, i5-1135G7. One Go benchmark run per size. Each plan is a chain of N synthetic devices and N minus one cables. Times are per validation call.

| Devices | Mean ms | Bytes allocated | Allocations |
|---|---:|---:|---:|
|100|0.149|34,629|29|
|1,000|1.824|605,141|69|
|5,000|9.639|2,441,959|173|

These measurements exclude serialization, storage, layout, animation and rendering. No FPS or supported deployment capacity has been established.
