# SmartInnovate desktop architecture

```mermaid
flowchart LR
 React -->|Wails bindings| Workspace
 Workspace --> Plan
 Workspace --> Repository
 SQLite -. implements .-> Repository
 React -->|2 second samples| Monitor
 Monitor --> OS[Local adapter counters]
 React --> SVG
 React --> Three[Three.js on demand]
```

The root composition function owns database lifetime and embeds the built frontend. The Go application service validates before writing, with one transaction per change. React updates the plan after commit. The floor plan, cable list, failure study, rack list, 3D scene and costs read that plan. The monitor has no access to the store. No adapter traffic is attributed to manual assets.

The desktop trust boundary is the signed-in Windows account. No HTTP listener or external network probes are required. No credential handling, cross-user access or remote enterprise deployment is supported in this build.
