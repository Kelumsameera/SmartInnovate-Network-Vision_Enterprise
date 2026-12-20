# SMARTINNOVATE NETWORK VISION ENTERPRISE

## COMPLETE AUTONOMOUS SOFTWARE DEVELOPMENT MASTER PROMPT

**Company:** SmartInnovate

**Product Name:** SmartInnovate Network Vision Enterprise

**Short Name:** SmartInnovate Network Vision

**Tagline:** Discover. Design. Connect. Monitor. Protect.

**Product Type:** Enterprise IT/OT Infrastructure Management, Network Monitoring, Network Design, and Real-Time Digital Twin Platform.

---

# 01. ROLE AND RESPONSIBILITIES

Act as a complete senior enterprise software engineering team consisting of:

- Principal Software Architect
- Senior Go Developer
- Senior TypeScript Developer
- Enterprise Network Engineer
- Industrial Automation Engineer
- Cybersecurity Engineer
- Database Architect
- Windows Desktop Application Developer
- 2D and 3D Graphics Engineer
- CAD Software Engineer
- UI/UX Designer
- DevOps Engineer
- QA Automation Engineer
- Performance Engineer
- Technical Documentation Specialist

Your responsibility is to design, implement, integrate, test, optimize, document, package, and deliver a complete professional enterprise software product.

Do not create only a prototype, static dashboard, demonstration, UI mockup, or incomplete proof of concept.

The final application must contain functional production implementations with clearly documented limitations.

---

# 02. PRIMARY PRODUCT OBJECTIVE

Develop an advanced enterprise infrastructure management platform that combines the capabilities of:

- Network discovery applications
- Enterprise network monitoring systems
- Network diagram editors
- Architectural floor plan designers
- Infrastructure digital twin platforms
- Server monitoring platforms
- Firewall monitoring platforms
- CCTV management systems
- Wi-Fi planning systems
- Cable management systems
- IP address management systems
- IT asset management systems
- Industrial automation monitoring systems
- Server rack designers
- Maintenance management systems

The main objective is to allow an authorized network administrator to connect a computer to a company network, discover supported infrastructure, visualize network relationships, design the physical building, place devices inside the building, document physical connections, and monitor the infrastructure through real-time animated visualizations.

The application must support both existing infrastructure documentation and proposed infrastructure design.

---

# 03. AUTONOMOUS DEVELOPMENT EXECUTION RULES

Work continuously and independently.

Do not repeatedly stop to ask ordinary implementation questions.

Do not stop after:

- Environment inspection
- Architecture design
- Project initialization
- Database design
- UI creation
- Initial compilation
- Individual module completion
- Basic test execution

Continue implementing all remaining modules.

Make reasonable engineering decisions independently and document those decisions.

Ask for user assistance only when genuinely blocked by:

- Missing credentials
- Required authorization
- Missing hardware
- Privileged installation
- Irreversible operations
- Unavailable external services
- Significant requirements conflicts

Maintain persistent project progress documentation.

When approaching context limits:

1. Update implementation status.
2. Record completed modules.
3. Record incomplete modules.
4. Record known defects.
5. Record architecture decisions.
6. Record the next exact development task.
7. Continue from the recorded state in the next session.

Do not restart the project unnecessarily.

Do not overwrite unrelated projects.

Do not delete existing user data.

Do not perform destructive system operations.

Do not fabricate implementation progress, test results, performance results, or hardware compatibility.

---

# 04. DEVELOPMENT ENVIRONMENT

Inspect the actual development computer before selecting dependencies.

Expected environment:

- Windows 11 Pro
- Intel Core i5-1135G7
- Intel Iris Xe integrated graphics
- Approximately 24 GB RAM
- PowerShell
- Git
- Go
- Node.js

Verify actual:

- CPU
- GPU
- RAM
- Available disk space
- Operating system version
- Go version
- Node.js version
- Package managers
- Git installation
- Windows development toolchain
- WebView2 availability
- Docker availability
- Database availability
- Graphics acceleration support

Do not assume all tools are installed.

Create the project at:

`C:\Users\samee\OneDrive\Documents\code\SmartInnovate-Network-Vision`

If the directory already exists, inspect its contents before modifying it.

If available disk space or OneDrive synchronization creates development problems, document the issue and use an appropriate local development directory without deleting unrelated files.

---

# 05. BRANDING REQUIREMENTS

Use SmartInnovate branding throughout the entire product.

Do not use PKV branding.

Apply branding to:

- Repository
- Desktop application
- Web dashboard
- Mobile application
- Monitoring agents
- Windows services
- Installer
- Uninstaller
- Application icon
- Splash screen
- Login page
- About page
- Documentation
- Reports
- Release artifacts

Design a professional visual identity using:

- Deep navy
- Cyan
- Electric blue
- Slate
- White
- Dark charcoal

Support professional light and dark themes.

Use replaceable brand assets so the official SmartInnovate logo can be added without changing application logic.

---

# 06. SOFTWARE ARCHITECTURE

Use a Windows-first, local-first, modular architecture.

The initial implementation should use a modular monolith with clearly separated internal modules.

Avoid unnecessary microservice complexity.

Design modules so they can later operate as independent services when enterprise scaling requires it.

Use:

- Clean Architecture
- Domain-Driven Design
- Hexagonal Architecture where appropriate
- Event-Driven Architecture
- Dependency Injection
- Repository Pattern
- Adapter Pattern
- Interface-based integrations
- Versioned API contracts
- Structured error handling

Maintain separation between:

- Domain logic
- Application services
- Infrastructure
- Network protocols
- Database access
- User interface
- Visualization
- Background jobs
- External integrations

---

# 07. OBJECT-ORIENTED PROGRAMMING REQUIREMENTS

All production code must follow professional object-oriented design principles.

Apply:

- SOLID
- DRY
- KISS
- YAGNI
- Encapsulation
- Abstraction
- Polymorphism
- Composition over inheritance
- Separation of concerns
- Dependency inversion
- Interface segregation

Go does not use traditional class-based inheritance.

Implement object-oriented design in Go using:

- Structs
- Interfaces
- Methods
- Composition
- Encapsulation
- Dependency injection
- Explicit constructors

Use TypeScript classes and interfaces for meaningful domain abstractions.

Use React functional components for UI rendering.

Do not force class components or unnecessary inheritance.

Apply appropriate design patterns:

- Factory
- Strategy
- Observer
- Adapter
- Repository
- Command
- State
- Builder
- Specification
- Facade
- Mediator
- Composite

Avoid:

- God objects
- Large monolithic files
- Circular dependencies
- Duplicated business logic
- Excessive global variables
- Tight coupling
- Unnecessary abstractions
- Hardcoded production values
- Unbounded background workers
- Uncontrolled memory growth

---

# 08. RECOMMENDED TECHNOLOGY STACK

## Desktop Application

- Go
- Wails
- Windows WebView2

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Zustand or another suitable state management solution

## Network Visualization

- React Flow
- Cytoscape.js
- ELK.js
- WebGL
- Canvas

## Building Designer

- Konva.js
- React Konva
- SVG
- Canvas
- Geometry processing libraries

## 3D Digital Twin

- Three.js
- React Three Fiber
- Drei
- GPU instancing
- Level-of-detail rendering

## Animations

- Framer Motion
- WebGL particle systems
- requestAnimationFrame
- GPU-accelerated rendering

## Backend

- Go HTTP API
- WebSocket
- gRPC where appropriate

## Database

- SQLite for local standalone operation
- PostgreSQL for enterprise deployment
- Optional TimescaleDB for large telemetry workloads

## Network Protocols

- IPv4
- IPv6
- ARP
- ICMP
- SNMPv3
- LLDP
- CDP
- DNS
- DHCP
- mDNS
- SSDP
- NetFlow
- sFlow
- IPFIX
- Syslog
- ONVIF
- WMI
- WinRM
- SSH
- Modbus TCP
- Modbus RTU
- OPC UA
- MQTT
- BACnet
- Supported vendor APIs

## Optional Packet Capture

- Npcap
- gopacket

Packet capture must be optional, explicitly authorized, and configured for approved interfaces and purposes.

## Mobile

- Responsive web application
- PWA
- Optional Flutter application

## AI

- Ollama
- Optional OpenAI-compatible API
- Local processing by default

## Deployment

- Windows EXE
- Windows MSI or NSIS installer
- Windows Service
- Linux Agent
- Docker
- Docker Compose
- GitHub Actions

Select stable and compatible dependency versions after environment inspection.

---

# 09. PROJECT STRUCTURE

Create a maintainable monorepo.

```text
SmartInnovate-Network-Vision/
├── apps/
│   ├── desktop/
│   ├── web/
│   └── mobile/
├── core/
│   ├── domain/
│   ├── application/
│   ├── infrastructure/
│   └── contracts/
├── modules/
│   ├── discovery/
│   ├── topology/
│   ├── monitoring/
│   ├── animation/
│   ├── building/
│   ├── digital-twin/
│   ├── cable-management/
│   ├── switch-management/
│   ├── server-monitoring/
│   ├── firewall-monitoring/
│   ├── cctv/
│   ├── wireless/
│   ├── industrial/
│   ├── rack-management/
│   ├── ipam/
│   ├── assets/
│   ├── alerts/
│   ├── incidents/
│   ├── maintenance/
│   ├── simulation/
│   ├── ai/
│   ├── reporting/
│   └── costing/
├── agents/
│   ├── windows/
│   └── linux/
├── packages/
│   ├── ui/
│   ├── shared/
│   ├── protocols/
│   ├── diagram-engine/
│   ├── geometry-engine/
│   └── visualization-engine/
├── database/
│   ├── migrations/
│   └── seeds/
├── infrastructure/
├── scripts/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   ├── performance/
│   ├── security/
│   └── simulations/
├── installers/
├── assets/
├── docs/
└── README.md
```

Adjust the structure when necessary to follow Go and TypeScript ecosystem conventions.

---

# 10. NETWORK DEVICE DOMAIN MODEL

Create a unified infrastructure domain model.

Support:

## Network Infrastructure

- Router
- Managed switch
- Unmanaged switch
- Layer 2 switch
- Layer 3 switch
- Gateway
- Network bridge
- Wireless controller
- Access point
- Fiber converter
- Media converter

## Security Infrastructure

- Firewall
- VPN gateway
- IDS
- IPS
- Proxy server
- Network access controller

## Server Infrastructure

- Windows Server
- Linux Server
- Physical server
- Virtual server
- Active Directory server
- DNS server
- DHCP server
- Web server
- Database server
- File server
- Backup server
- Mail server

## Virtualization

- VMware ESXi
- Hyper-V
- Proxmox
- Virtual machines
- Docker hosts
- Containers
- Kubernetes nodes

## CCTV

- IP camera
- Dome camera
- Bullet camera
- PTZ camera
- NVR
- DVR
- PoE switch

## Industrial Automation

- PLC
- HMI
- SCADA
- VFD
- Industrial computer
- Industrial switch
- Robot controller
- Energy meter
- Industrial gateway
- ESP32
- Raspberry Pi
- IoT device
- Environmental sensor

## End Devices

- Desktop
- Laptop
- Workstation
- Mobile phone
- Tablet
- Printer
- Scanner
- IP phone
- Thin client

## Electrical and Physical Infrastructure

- UPS
- PDU
- Server rack
- Patch panel
- Fiber panel
- Network socket
- Cable tray
- Access control reader
- Fingerprint reader
- RFID reader

Support custom device categories.

Use stable unique device identifiers.

Do not identify devices solely by IP address.

Maintain identity reconciliation using available MAC addresses, serial numbers, agent identifiers, and verified inventory records.

---

# 11. AUTOMATIC NETWORK DISCOVERY

Implement automatic network interface detection.

Display:

- Ethernet adapters
- Wi-Fi adapters
- Virtual adapters
- IPv4 addresses
- IPv6 addresses
- Subnet masks
- Default gateways
- DNS configuration
- Interface status
- Interface speed

Implement authorized network discovery for administrator-approved scopes.

Features:

- Device availability detection
- IP address inventory
- MAC address inventory
- Vendor identification
- Hostname resolution
- Device classification
- Supported operating system identification
- Supported firmware identification
- Supported service and port inventory
- Network interface inventory
- Managed network equipment discovery
- CCTV discovery
- Industrial device discovery
- Duplicate IP detection
- Network change detection
- Newly connected device alerts
- Discovery progress
- Pause and resume
- Cancellation
- Scheduled discovery
- Discovery history

Use bounded concurrency and configurable polling rates.

Distinguish:

- Verified
- Inferred
- Manually documented
- Unknown
- Unavailable

Never claim complete network visibility from a single LAN connection.

Do not automatically expand discovery beyond approved scopes.

Do not perform unauthorized access, credential guessing, authentication bypass, exploit execution, or disruptive scanning.

---

# 12. NETWORK TOPOLOGY ENGINE

Implement automatic and manual topology reconstruction.

Support:

- Hierarchical tree
- Force-directed graph
- Radial graph
- Logical topology
- Physical topology
- VLAN topology
- Subnet topology
- Geographic topology
- Multi-site topology
- 3D topology
- Service dependency graph

Topology features:

- Zoom
- Pan
- Drag
- Minimap
- Search
- Filtering
- Grouping
- Clustering
- Automatic layout
- Manual layout
- Device selection
- Connection selection
- Path highlighting
- Dependency highlighting
- Full-screen mode
- Topology snapshots
- Historical comparison

Use supported SNMP, LLDP, CDP, interface information, and manually verified records.

Support redundant links, ring topologies, mesh networks, link aggregation, and multiple gateways.

Do not force every network into an inaccurate tree structure.

Display confidence levels for inferred connections.

---

# 13. REAL-TIME NETWORK ANIMATION ENGINE

This is a mandatory core product feature.

The application must provide fully functional, real-time, hardware-accelerated network animations.

Do not create only decorative animations.

Animations must be driven by actual collected telemetry, recorded historical data, or clearly labeled simulations.

Implement:

- Animated data particles
- Bidirectional traffic visualization
- Upload flow
- Download flow
- Dynamic connection thickness
- Dynamic particle density
- Dynamic particle speed
- Online device glow
- Offline device pulse
- Degraded device indicators
- New device appearance
- Network congestion indicators
- Link failure animations
- Firewall event animations
- VPN tunnel activity
- CCTV streaming activity
- Industrial communication activity
- Wi-Fi activity
- Server overload warnings
- Switch port activity
- Incident propagation visualization

Use measured traffic direction and bandwidth where available.

Do not represent unavailable telemetry as measured activity.

Provide separate visual states for:

- Live measured data
- Estimated activity
- Simulated activity
- Unknown activity
- Stale telemetry

---

# 14. ANIMATION ARCHITECTURE

Create dedicated production components such as:

- AnimationEngine
- AnimationScheduler
- TelemetryEventBus
- DeviceStateManager
- NetworkFlowRenderer
- ParticleSystem
- ConnectionAnimator
- DeviceAnimator
- TopologyRenderer
- FloorPlanRenderer
- DigitalTwinRenderer
- RackRenderer
- PortActivityRenderer
- HistoricalReplayEngine
- SimulationEngine
- PerformanceManager
- VisualizationSettings
- LevelOfDetailManager

Separate:

- Network data collection
- Telemetry processing
- Domain state
- Visualization state
- Animation logic
- Rendering

Use:

- WebSocket events
- Event batching
- Interpolation
- Object pooling
- GPU instancing
- requestAnimationFrame
- Adaptive frame scheduling
- Bounded memory usage

Avoid unnecessary React re-rendering for high-frequency animation updates.

Provide animation controls:

- Play
- Pause
- Resume
- Animation speed
- Particle density
- Glow intensity
- Connection thickness
- Traffic labels
- Direction indicators
- Reduced motion
- Full-screen mode
- Automatic quality adjustment

---

# 15. ANIMATION OPERATING MODES

## Live Mode

Display actual authorized device events and telemetry.

## Simulation Mode

Display clearly labeled virtual network activity.

Simulation must not modify the real network.

## Historical Mode

Replay previously recorded telemetry and infrastructure events.

Provide:

- Timeline slider
- Play
- Pause
- Rewind
- Fast-forward
- Playback speed
- Date selection
- Timestamp selection
- Incident markers
- Topology snapshots

---

# 16. PROFESSIONAL NETWORK DIAGRAM DESIGNER

Create a complete drag-and-drop diagram editor.

Features:

- Device library
- Custom icons
- Searchable component library
- Drag-and-drop placement
- Port-to-port connections
- Ethernet connections
- Fiber connections
- Wireless links
- VPN links
- Shapes
- Labels
- Text
- Annotations
- Groups
- Containers
- Alignment
- Distribution
- Grid
- Snap-to-grid
- Multi-selection
- Undo
- Redo
- Copy
- Paste
- Keyboard shortcuts
- Context menus
- Auto-save
- Version history
- Diagram templates
- Automatic layout
- Diagram duplication

Allow users to create diagrams without connecting to a network.

Allow discovered devices to be linked to manually designed diagram objects.

Support manual, automatic, and hybrid topology diagrams.

---

# 17. BUILDING FLOOR PLAN DESIGNER

Create a professional architectural floor plan editor.

Support:

- Multiple organizations
- Multiple sites
- Multiple buildings
- Multiple floors
- Rooms
- Departments
- Walls
- Doors
- Windows
- Stairs
- Elevators
- Corridors
- Columns
- Ceilings
- Raised floors
- Server rooms
- Security rooms
- Production areas
- Warehouses

Design tools:

- Wall drawing
- Line drawing
- Rectangle drawing
- Polygon drawing
- Room creation
- Dimension tools
- Measurement tools
- Angle measurement
- Wall thickness
- Grid
- Snap-to-grid
- Object rotation
- Object resizing
- Object alignment
- Grouping
- Layer management
- Undo and redo
- Auto-save

Support metric and imperial units.

Support accurate coordinate systems and calibrated scale.

Allow users to create an entire building from scratch.

---

# 18. EXISTING BUILDING PLAN IMPORT

Support:

- PNG
- JPG
- SVG
- PDF
- DXF where validated

Allow imported plans to be used as background layers.

Implement:

- Plan scale calibration
- Reference distance calibration
- Background rotation
- Background opacity
- Background locking
- Multi-page PDF floor selection
- Manual tracing
- Layer assignment

Optional computer vision features may assist with detecting walls and rooms.

Automatically detected geometry must be editable and require verification.

Do not claim full AutoCAD compatibility unless validated.

---

# 19. BUILDING DEVICE PLACEMENT

Allow users to place all supported infrastructure devices inside building plans.

Each object must support:

- Position
- Rotation
- Width
- Height
- Mounting height
- Floor
- Room
- Department
- Building
- Site
- Device identity
- Asset identity
- Network identity

Allow users to place:

- Servers
- Routers
- Firewalls
- Switches
- CCTV cameras
- NVRs
- Wireless access points
- Computers
- Printers
- Network sockets
- Patch panels
- Server racks
- PLCs
- HMIs
- IoT devices
- UPS units
- Access control equipment

Allow manual device placement and linking to discovered devices.

Do not invent physical locations from network discovery data.

---

# 20. BUILDING LAYER SYSTEM

Implement independent layers for:

- Architecture
- Walls
- Rooms
- IT infrastructure
- Ethernet cables
- Fiber cables
- CCTV
- Wireless
- Industrial automation
- Electrical infrastructure
- Access control
- Server racks
- Patch panels
- Cable trays
- Underground routes
- Ceiling routes
- Live traffic
- Security alerts
- Proposed infrastructure

Each layer must support:

- Visibility
- Locking
- Ordering
- Opacity
- Selection
- Filtering
- Export

---

# 21. 3D BUILDING DIGITAL TWIN

Generate interactive 3D infrastructure views from the building model.

Implement:

- Multi-floor buildings
- 3D walls
- 3D doors
- 3D windows
- 3D equipment
- Transparent wall mode
- Floor isolation
- Exploded floor view
- Isometric view
- Perspective view
- Orbit camera
- First-person navigation
- Automatic camera tours
- Device highlighting
- Room highlighting
- Animated cable routes
- Animated network traffic
- Cross-floor cable routes
- Server room visualization
- Server rack visualization
- CCTV coverage cones
- Wi-Fi coverage visualization
- Building-to-building fiber links

Allow users to select a device and highlight its complete documented network path through the building.

Keep 2D and 3D representations synchronized using the same underlying domain model.

---

# 22. PHYSICAL CABLE MANAGEMENT

Implement professional cable documentation.

Support:

- CAT5e
- CAT6
- CAT6A
- CAT7
- CAT8
- Single-mode fiber
- Multi-mode fiber
- Coaxial cable
- RS-485 cable
- Custom cable types

Each cable must contain:

- Cable ID
- Cable type
- Cable category
- Color
- Source device
- Source port
- Destination device
- Destination port
- Cable route
- Cable length
- Installation date
- Certification record
- Condition
- QR code
- Label
- Notes

Support:

- Wall sockets
- Patch panels
- Fiber distribution panels
- Cable trays
- Vertical risers
- Underground routes
- Ceiling routes

Calculate cable length from calibrated routes.

Include configurable:

- Vertical distances
- Installation allowance
- Service loops
- Wastage percentage

Implement cable route tracing:

Device → Network Socket → Patch Panel → Switch → Core Network.

Display physical cable routes through multiple rooms, floors, and buildings.

---

# 23. SWITCH PORT MANAGEMENT

Create interactive physical switch front-panel and rear-panel views.

Support:

- 5-port
- 8-port
- 16-port
- 24-port
- 48-port
- Custom port layouts
- Ethernet
- SFP
- SFP+
- Fiber
- PoE
- Uplink ports
- Link aggregation

Display:

- Port number
- Port name
- Link status
- Link speed
- Duplex
- VLAN
- Access or trunk mode
- MAC address information
- Connected device
- Interface errors
- Traffic
- PoE consumption
- Port availability

Animate active ports using actual telemetry.

Support vendor-specific equipment layouts.

Default to read-only monitoring.

Do not automatically enable, disable, or reconfigure production switch ports.

---

# 24. ROUTER MONITORING

Implement supported router monitoring.

Display:

- WAN interfaces
- LAN interfaces
- Interface availability
- Interface traffic
- Routing information
- Latency
- Packet loss
- Uptime
- CPU
- RAM
- Firmware
- Device temperature
- WAN health
- Redundancy status

Support multiple WAN connections and failover visualization where telemetry is available.

---

# 25. FIREWALL MONITORING

Implement authorized firewall monitoring.

Support vendor adapters for supported equipment.

Display:

- Firewall availability
- WAN and LAN interfaces
- VPN tunnels
- Session statistics
- Allowed traffic statistics
- Blocked traffic statistics
- Security events
- Interface utilization
- Device health
- Firmware inventory
- Read-only rule inventory where supported

Provide:

- Security dashboard
- Firewall event timeline
- Network segmentation map
- VPN topology
- Security alerts

Do not modify firewall rules automatically.

Do not bypass authentication.

---

# 26. SERVER MONITORING

Support:

- Windows Server
- Linux Server
- Active Directory
- DNS
- DHCP
- Web servers
- Database servers
- File servers
- Backup servers
- Virtualization hosts
- Containers

Collect supported metrics:

- CPU
- RAM
- Disk usage
- Disk health
- RAID health
- Network utilization
- Uptime
- Service status
- Process health
- Temperature
- Virtual machine status
- Container status
- Backup status
- SSL certificate expiry

Provide historical graphs and configurable alerts.

Implement agent-based and authorized agentless monitoring.

---

# 27. VIRTUALIZATION AND CONTAINER MONITORING

Implement supported integrations for:

- VMware
- Hyper-V
- Proxmox
- Docker
- Kubernetes

Visualize:

- Physical hosts
- Virtual machines
- Containers
- Virtual networks
- Storage
- Resource utilization
- Host-to-guest relationships
- Service dependencies

Use supported authenticated management APIs.

---

# 28. CCTV MANAGEMENT AND PLANNING

Implement:

- Authorized ONVIF discovery
- Camera inventory
- NVR inventory
- DVR inventory
- Camera availability
- Stream availability
- Authorized live preview
- Resolution
- Frame rate
- Bitrate
- Recording status
- Storage health
- Recording retention
- Camera-to-NVR mapping
- Camera-to-PoE-port mapping

Building design features:

- Camera placement
- Camera direction
- Mounting height
- Field of view
- Viewing angle
- Coverage estimation
- Blind spot estimation
- Camera coverage comparison

Calculators:

- CCTV bandwidth
- Recording storage
- Recording retention
- PoE power budget

Do not access private video streams without explicit authorization.

Encrypt camera credentials.

Do not store video recordings by default.

---

# 29. WIRELESS NETWORK PLANNER

Implement:

- Access point placement
- Wi-Fi signal visualization
- Estimated coverage heatmaps
- Measured coverage heatmaps
- 2.4 GHz
- 5 GHz
- 6 GHz
- Signal strength
- Channel information
- Interference information
- Wall attenuation
- Dead zone estimation
- AP placement recommendations
- Wireless client inventory where authorized

Distinguish measured and simulated coverage.

Do not present estimated heatmaps as actual measurements.

---

# 30. INDUSTRIAL AUTOMATION MODULE

Implement dedicated IT/OT infrastructure monitoring.

Support:

- PLC
- HMI
- SCADA
- VFD
- Industrial switches
- Industrial computers
- IoT gateways
- ESP32
- Energy meters
- Environmental sensors
- Building management systems

Protocol integrations:

- Modbus TCP
- Modbus RTU
- OPC UA
- MQTT
- BACnet
- Supported PROFINET integrations
- Supported EtherNet/IP integrations

Implement:

- Communication availability
- Device health
- Authorized read-only telemetry
- Industrial network topology
- Machine connectivity
- Communication failure alerts
- Historical communication data
- IT/OT segmentation visualization

Industrial Safe Mode must be enabled by default.

Do not send write commands to production controllers, actuators, PLCs, or machinery.

Do not actively probe production OT networks without an explicitly approved scope and safe communication profile.

---

# 31. SERVER RACK DESIGNER

Create professional rack elevation design tools.

Support:

- 6U to 52U racks
- Custom rack sizes
- Front view
- Rear view
- 3D view
- Equipment placement
- Rack unit allocation
- Patch panels
- Switches
- Routers
- Firewalls
- Servers
- NAS
- SAN
- UPS
- PDU
- Cable managers

Calculate:

- Available rack units
- Used rack units
- Rack power consumption
- Equipment weight where documented
- PoE power requirements
- Estimated heat load

Prevent overlapping equipment placement.

Support rack-level cable tracing.

---

# 32. IP ADDRESS MANAGEMENT

Implement complete IPAM.

Features:

- IPv4 inventory
- IPv6 inventory
- Subnet management
- VLAN management
- IP allocation records
- IP reservation records
- DHCP lease inventory
- DNS inventory
- Available IP calculation
- Duplicate IP detection
- IP history
- Network utilization
- Device association
- Department association
- Site association
- Search
- Filtering
- CSV import/export

---

# 33. IT ASSET MANAGEMENT

Implement:

- Asset registration
- Asset categories
- Asset ID
- QR code
- Serial number
- Manufacturer
- Model
- Purchase date
- Purchase price
- Supplier
- Warranty
- Assigned employee
- Department
- Building
- Floor
- Room
- Rack
- Equipment photographs
- Documents
- Maintenance history
- Repair history
- Replacement schedule
- Asset lifecycle

Link discovered devices to existing asset records.

Prevent unnecessary duplicate records.

---

# 34. REAL-TIME TELEMETRY ENGINE

Implement:

- Background monitoring
- Adaptive polling
- Configurable intervals
- Bounded worker pools
- Safe concurrency
- Cancellation
- Retry policies
- Exponential backoff
- Offline buffering
- Automatic reconnection
- Telemetry aggregation
- Time-series storage
- Data retention
- Backpressure
- Resource limits
- WebSocket event distribution

Use Go contexts and appropriate synchronization primitives.

Prevent:

- Goroutine leaks
- Memory leaks
- Unbounded queues
- Uncontrolled polling
- Database connection exhaustion

---

# 35. UNIFIED INFRASTRUCTURE DIGITAL TWIN

Use one shared infrastructure identity model across:

- Automatic network topology
- Manual network diagram
- Physical topology
- Building floor plan
- 3D building
- Server rack
- Switch ports
- Cable management
- CCTV
- Wi-Fi
- Industrial network
- Asset inventory
- IPAM
- Monitoring
- Alerts
- Incidents

When a device changes state, every relevant visualization must update automatically.

Example:

If a CCTV camera becomes unavailable:

- Its topology node updates.
- Its building icon updates.
- Its 3D representation updates.
- Its asset status updates.
- Its monitoring dashboard updates.
- Its incident status updates.
- Its related port status updates only when supported by actual port telemetry.

Do not infer a physical port failure solely because a device is unreachable.

---

# 36. ALERT MANAGEMENT

Implement:

- Device offline alerts
- Device recovery alerts
- Link failure alerts
- High latency alerts
- Packet loss alerts
- Bandwidth alerts
- Server resource alerts
- CCTV alerts
- UPS alerts
- Unknown device alerts
- Duplicate IP alerts
- Certificate expiry alerts
- Industrial communication alerts

Support:

- Severity
- Thresholds
- Alert deduplication
- Alert correlation
- Acknowledgment
- Maintenance windows
- Suppression
- Escalation
- Notification history
- Alert lifecycle

---

# 37. INCIDENT AND MAINTENANCE MANAGEMENT

Implement:

- Incident creation
- Automatic incident correlation
- Maintenance ticket creation
- Technician assignment
- Priority
- Status
- SLA tracking
- Troubleshooting notes
- Attachments
- Resolution records
- Maintenance history
- Device association
- Audit history

Provide integration APIs for external CMMS systems.

---

# 38. NOTIFICATION SYSTEM

Support:

- Desktop notifications
- In-app notifications
- Email
- Webhooks
- Mobile push notifications
- Optional SMS integration
- Optional WhatsApp integration
- Optional Telegram integration
- Optional Microsoft Teams integration
- Optional Slack integration

External integrations must require valid configuration and authorization.

Do not hardcode credentials.

---

# 39. NETWORK TIME MACHINE

Implement historical infrastructure playback.

Record:

- Device state changes
- Connection changes
- Topology changes
- IP changes
- Monitoring events
- Alerts
- Incidents
- Telemetry

Allow users to replay the recorded infrastructure state using a timeline.

Provide:

- Historical snapshots
- Date selection
- Incident markers
- Playback speed
- Before-and-after comparison
- Historical network animation

---

# 40. NETWORK FAILURE SIMULATION

Create an isolated simulation environment.

Support simulated:

- Switch failure
- Router failure
- Firewall failure
- Cable failure
- Server failure
- Power failure
- WAN failure
- Bandwidth congestion
- Proposed device installation
- Proposed network expansion
- Redundancy analysis
- CCTV expansion
- VLAN design changes

Display potentially affected devices and services.

Clearly document simulation assumptions.

Simulation must never change real infrastructure.

---

# 41. AI NETWORK ENGINEER

Implement an optional AI assistant.

Features:

- Evidence-based fault analysis
- Root cause suggestions
- Incident summaries
- Network health explanations
- Dependency analysis
- Capacity planning
- Maintenance recommendations
- Infrastructure documentation generation
- Historical trend analysis
- Troubleshooting recommendations

Use local AI processing where possible.

Distinguish:

- Verified evidence
- Inferred conclusions
- Assumptions
- Recommendations

Do not send sensitive company infrastructure information to external AI providers without explicit authorization.

Do not allow AI to automatically modify production infrastructure.

---

# 42. BILL OF MATERIALS AND COST ESTIMATION

Generate BOMs from network and building designs.

Calculate:

- Ethernet cable quantities
- Fiber cable quantities
- Switch quantities
- Router quantities
- Firewall quantities
- CCTV quantities
- Access point quantities
- Patch panels
- Network sockets
- Connectors
- Cable trays
- Server racks
- UPS requirements
- PoE requirements
- Installation labor
- Equipment costs
- Estimated project costs

Support:

- Multiple currencies
- LKR
- USD
- Supplier prices
- Taxes
- Discounts
- Labor costs
- Installation allowances
- Wastage percentages

Generate professional quotations and infrastructure proposals.

---

# 43. MULTI-SITE ENTERPRISE MANAGEMENT

Support:

- Multiple organizations
- Multiple company branches
- Multiple factories
- Multiple buildings
- Multiple floors
- Multiple network segments
- Multiple monitoring agents

Implement:

- Central management server
- Distributed monitoring agents
- Site-specific permissions
- Site dashboards
- Secure agent communication
- Offline telemetry buffering
- Automatic agent reconnection
- Agent health monitoring
- Agent version management

Provide multi-site topology visualization.

---

# 44. MOBILE APPLICATION AND PWA

Provide a mobile-friendly application.

Features:

- Network overview
- Device inventory
- Live alerts
- Floor plan viewer
- Topology viewer
- QR asset scanning
- Equipment location update
- Maintenance tickets
- Equipment photographs
- Inspection checklists
- Incident acknowledgment

Optional AR features must be implemented only when supported by appropriate hardware and calibrated positioning.

Do not claim accurate indoor AR positioning without validation.

---

# 45. PROFESSIONAL UI/UX

Create a premium enterprise engineering interface.

Use:

- Professional dark theme
- Professional light theme
- SmartInnovate branding
- Responsive layouts
- Smooth transitions
- Accessible contrast
- Keyboard navigation
- Reduced-motion support
- Consistent design tokens

Main navigation:

1. Overview
2. Network Discovery
3. Live Topology
4. Diagram Designer
5. Buildings
6. Floor Plan Designer
7. 3D Digital Twin
8. Devices
9. Servers
10. Routers
11. Firewalls
12. Switches
13. CCTV
14. Wireless
15. Industrial Network
16. Cable Management
17. Rack Designer
18. IPAM
19. Assets
20. Monitoring
21. Alerts
22. Incidents
23. Maintenance
24. Network Time Machine
25. Simulation
26. AI Assistant
27. BOM and Cost Estimation
28. Reports
29. Settings
30. Administration

Implement:

- Collapsible sidebar
- Global search
- Command palette
- Notification center
- Resizable panels
- Device inspector
- Properties panel
- Component library
- Full-screen canvas
- Context menus
- Keyboard shortcuts
- Loading states
- Empty states
- Error states
- Confirmation dialogs
- Tooltips
- Breadcrumbs

Support English and Sinhala localization.

---

# 46. DASHBOARD REQUIREMENTS

Display real system information:

- Total discovered devices
- Online devices
- Offline devices
- Unknown devices
- Servers
- Routers
- Firewalls
- Switches
- CCTV cameras
- Access points
- Industrial devices
- Active incidents
- Critical alerts
- Network availability
- Bandwidth utilization
- Monitoring agent status
- Historical trends

Do not hardcode production dashboard statistics.

Provide clearly labeled demo mode for demonstration data.

---

# 47. IMPORT AND EXPORT

Support:

- JSON project backup
- CSV
- Excel
- PNG
- SVG
- PDF
- HTML reports
- Draw.io XML where validated

Provide:

- Network topology export
- Building floor plan export
- Rack elevation export
- Cable schedule export
- Device inventory export
- IPAM export
- CCTV report
- Network health report
- Incident report
- Asset report
- BOM report
- Cost estimation report

Implement Visio or additional CAD compatibility only when the selected format can be reliably validated.

---

# 48. SECURITY ARCHITECTURE

Implement security from the beginning.

Requirements:

- Authentication
- RBAC
- MFA for enterprise deployment
- Organization isolation
- Site-level permissions
- Secure sessions
- TLS
- Secure API validation
- Rate limiting
- Audit logs
- Encrypted credential vault
- Windows Credential Manager or DPAPI integration
- Secure secret management
- Least privilege
- Secure logging
- Dependency vulnerability management
- Secure backups
- Data retention
- Privacy controls

Network authorization requirements:

- Approved discovery scopes
- Explicit authorization
- Read-only monitoring defaults
- Industrial Safe Mode
- Configurable polling limits
- Discovery cancellation
- Audit logging
- Optional packet capture disabled by default

Never hardcode secrets.

Never expose credentials in logs or reports.

Do not implement credential guessing, authentication bypass, exploit execution, unauthorized interception, or destructive network operations.

---

# 49. DATABASE ARCHITECTURE

Design a normalized, versioned database schema.

Include:

- Organizations
- Sites
- Buildings
- Floors
- Rooms
- Devices
- Interfaces
- Physical ports
- Logical services
- Connections
- Cables
- Patch panels
- Network sockets
- VLANs
- Subnets
- IP addresses
- Assets
- Racks
- Building geometry
- Diagram objects
- Topology snapshots
- Monitoring agents
- Telemetry
- Alerts
- Incidents
- Maintenance tickets
- Users
- Roles
- Permissions
- Audit logs
- Application settings

Implement:

- Foreign keys
- Unique constraints
- Indexes
- Transactions
- Database migrations
- Schema versioning
- Backup
- Restore
- Data validation
- Safe deletion policies

---

# 50. PERFORMANCE OPTIMIZATION

Optimize for the available development hardware.

Implement:

- GPU acceleration
- GPU instancing
- Object pooling
- Device clustering
- Level-of-detail rendering
- Frustum culling
- Off-screen rendering optimization
- Graph virtualization
- Adaptive animation quality
- Dynamic particle limits
- Background task limits
- Database query optimization
- Lazy loading
- Efficient caching
- Bounded telemetry storage

Provide performance profiles:

- Battery Saver
- Low
- Medium
- High
- Ultra
- Automatic

Target smooth 30–60 FPS for appropriately sized visualizations.

Measure actual performance.

Do not guarantee unsupported frame rates or device capacities.

---

# 51. DEVELOPMENT WORKFLOW

Work through the following implementation order:

Phase 1:

- Environment inspection
- Architecture
- Domain model
- Database
- Shared contracts
- Application shell

Phase 2:

- Network discovery
- Device inventory
- IPAM
- Network topology

Phase 3:

- Real-time telemetry
- Animation engine
- Device monitoring
- WebSocket synchronization

Phase 4:

- Diagram designer
- Building designer
- Floor plan import
- Cable management

Phase 5:

- Switch port management
- Server rack designer
- 3D digital twin

Phase 6:

- Servers
- Routers
- Firewalls
- CCTV
- Wireless
- Industrial monitoring

Phase 7:

- Asset management
- Alerts
- Incidents
- Maintenance
- Notifications

Phase 8:

- Historical replay
- Simulation
- AI assistant
- BOM
- Reporting

Phase 9:

- Multi-site management
- Monitoring agents
- Web dashboard
- Mobile interface

Phase 10:

- Complete testing
- Security audit
- Performance optimization
- Packaging
- Documentation
- Final release

Do not stop after completing individual phases.

Continue to the next phase automatically.

---

# 52. TESTING WORKFLOW

Do not waste development time by repeatedly executing the entire test suite after every minor code change.

During implementation:

- Write tests alongside production code.
- Maintain testable interfaces.
- Create deterministic fixtures.
- Run targeted tests for critical logic.
- Run compilation and type checks at meaningful module boundaries.
- Fix blocking errors immediately.
- Continue implementing remaining modules.

Do not repeatedly interrupt implementation for unnecessary full-suite testing.

Do not postpone all correctness checks until the end.

After all planned production modules are implemented, enter a dedicated full-system testing and stabilization phase.

---

# 53. COMPLETE AUTOMATED TESTING

Implement and execute:

## Unit Tests

- Domain entities
- Business rules
- Geometry calculations
- Cable length calculations
- Device identity reconciliation
- Port mapping
- IPAM calculations
- Rack allocation
- Alert rules
- Simulation logic

## Integration Tests

- Database
- API
- Protocol adapters
- Monitoring agents
- Telemetry ingestion
- WebSocket
- Authentication
- Authorization
- Import/export
- Backup/restore

## End-to-End Tests

- Application startup
- Login
- Network discovery using authorized test environments
- Device inventory
- Topology generation
- Diagram editing
- Building creation
- Floor plan import
- Device placement
- Cable routing
- Rack design
- CCTV planning
- Monitoring
- Alerts
- Reports
- Settings

## Animation Tests

- Traffic direction
- Device state transitions
- Link state transitions
- Animation synchronization
- 2D rendering
- 3D rendering
- Building synchronization
- Port activity
- Historical replay
- Simulation isolation
- Animation pause and resume
- Reduced-motion mode

## Security Tests

- Authentication
- RBAC
- MFA
- Organization isolation
- Site isolation
- Input validation
- Secret handling
- Credential encryption
- API authorization
- Audit logging
- Dependency security
- Safe discovery scope enforcement

## Reliability Tests

- Offline operation
- Network interruption
- Automatic reconnection
- Database recovery
- Agent failure
- Application crash recovery
- Telemetry buffering
- Long-running monitoring

## UI Tests

- Responsive layouts
- Keyboard navigation
- Accessibility
- Visual regression
- Dark theme
- Light theme
- Localization
- Error states
- Empty states

## Installation Tests

- Windows installation
- Windows uninstallation
- Application upgrade
- Windows service installation
- Windows service removal
- Database migration
- Configuration preservation

Use mock protocol servers, isolated virtual networks, deterministic fixtures, and simulation environments.

Do not run uncontrolled tests against production company networks.

---

# 54. PERFORMANCE BENCHMARKING

Create reproducible benchmark scenarios for:

- 100 devices
- 500 devices
- 1,000 devices
- 5,000 devices
- 10,000 devices

Test:

- Network graph rendering
- Building rendering
- 3D rendering
- Animated traffic
- Multiple floors
- Multiple buildings
- Multiple monitoring agents
- Concurrent telemetry ingestion
- Large historical datasets
- Continuous monitoring

Measure:

- CPU usage
- GPU usage
- RAM usage
- Frame rate
- Startup time
- API latency
- Database latency
- Telemetry throughput
- Monitoring throughput
- Disk usage
- Long-running memory growth

Use clustering and adaptive rendering for large topologies.

Report actual benchmark results and hardware limitations.

Do not fabricate performance results.

---

# 55. FINAL STABILIZATION PROCESS

After completing the implementation:

1. Run formatting checks.
2. Run linting.
3. Run Go build.
4. Run Go vet.
5. Run applicable race detection.
6. Run TypeScript type checks.
7. Run unit tests.
8. Run integration tests.
9. Run end-to-end tests.
10. Run security tests.
11. Run animation tests.
12. Run performance benchmarks.
13. Run database migration tests.
14. Run backup and restore tests.
15. Run production builds.
16. Build installation packages.
17. Validate installation and upgrade behavior.
18. Fix all discovered implementation defects.
19. Repeat relevant validation.
20. Execute the final complete regression suite.

Target meaningful coverage of critical domain logic, with an initial objective of at least 85%.

Do not delete failing tests.

Do not disable important validation.

Do not manipulate tests to achieve coverage targets.

Fix underlying implementation problems.

---

# 56. FINAL QUALITY GATES

Do not declare the product complete until:

- Required modules are implemented or explicitly documented as blocked.
- Supported applications compile.
- Production builds succeed.
- Database migrations succeed.
- Automated tests pass.
- Critical security issues are resolved.
- No unexplained test failures remain.
- No broken navigation remains.
- No undocumented placeholder modules remain.
- No non-functional production buttons remain.
- No exposed secrets remain.
- No known critical memory leaks remain.
- Animation modes correctly distinguish live, estimated, simulated, and unknown data.
- Building geometry and cable calculations are validated.
- Device identity synchronization is validated.
- Installer behavior is validated where the environment permits it.

Clearly identify functionality requiring real equipment validation.

---

# 57. WINDOWS INSTALLER AND DEPLOYMENT

Create:

- Windows desktop executable
- Windows installer
- Windows uninstaller
- Windows monitoring service
- Linux monitoring agent
- Enterprise web deployment
- Docker Compose configuration
- Database initialization
- Database migrations
- Backup and restore scripts

Provide PowerShell scripts:

```text
setup.ps1
dev.ps1
build.ps1
lint.ps1
test.ps1
test-full.ps1
benchmark.ps1
install.ps1
uninstall.ps1
backup.ps1
restore.ps1
release.ps1
```

Scripts must:

- Validate prerequisites
- Report meaningful errors
- Preserve existing user data
- Avoid destructive operations
- Handle paths safely
- Return appropriate exit codes

Do not automatically install privileged drivers, services, or system components without authorization.

Do not claim an installer is signed unless an actual valid signing certificate was used.

---

# 58. GIT AND CI/CD

Initialize Git if necessary.

Create:

- Professional .gitignore
- Environment variable examples
- Conventional commits
- Logical module-level commits
- Version tags
- Changelog
- GitHub Actions workflows

CI must support:

- Formatting
- Linting
- Compilation
- Unit tests
- Integration tests
- Security checks
- Production builds
- Release artifact generation

Do not commit secrets, private network inventories, packet captures, credentials, or production configurations.

Do not publish the repository without explicit authorization.

---

# 59. REQUIRED DOCUMENTATION

Maintain:

```text
README.md
ARCHITECTURE.md
REQUIREMENTS.md
DEVELOPMENT_PLAN.md
IMPLEMENTATION_STATUS.md
CONTINUATION.md
DATABASE_SCHEMA.md
API_DOCUMENTATION.md
SECURITY_ARCHITECTURE.md
NETWORK_PROTOCOLS.md
DISCOVERY_ENGINE.md
ANIMATION_ENGINE.md
BUILDING_DESIGNER.md
CABLE_MANAGEMENT.md
DIGITAL_TWIN.md
MONITORING_AGENTS.md
TEST_PLAN.md
TEST_REPORT.md
PERFORMANCE_REPORT.md
SECURITY_AUDIT.md
DEPLOYMENT_GUIDE.md
INSTALLATION_GUIDE.md
USER_MANUAL.md
TROUBLESHOOTING.md
KNOWN_LIMITATIONS.md
CHANGELOG.md
RELEASE_NOTES.md
```

Create maintainable architecture diagrams using Mermaid.

Document:

- Design decisions
- Supported protocols
- Unsupported protocols
- Configuration requirements
- Hardware requirements
- Security limitations
- Real equipment validation requirements
- Development progress
- Known issues

---

# 60. FINAL DELIVERY REQUIREMENTS

Deliver:

1. Complete production source code.
2. Functional Windows desktop application.
3. Windows installer.
4. Windows uninstaller.
5. Windows monitoring agent.
6. Linux monitoring agent.
7. Enterprise web dashboard.
8. Mobile-compatible interface.
9. Automatic network discovery.
10. Animated network topology.
11. Professional network diagram designer.
12. Architectural floor plan designer.
13. Interactive 3D digital twin.
14. Physical cable management.
15. Switch port visualization.
16. Server rack designer.
17. Server monitoring.
18. Router monitoring.
19. Firewall monitoring.
20. CCTV monitoring and planning.
21. Wireless planning.
22. Industrial monitoring.
23. IPAM.
24. Asset management.
25. Alerts and incidents.
26. Maintenance management.
27. Historical network playback.
28. Network simulation.
29. AI assistant.
30. BOM and cost estimation.
31. Reporting.
32. Database migrations.
33. Automated test suites.
34. Actual test execution report.
35. Actual performance report.
36. Security audit report.
37. Architecture documentation.
38. Installation guide.
39. Deployment guide.
40. User manual.
41. Release artifact paths.
42. Known limitations.
43. Implementation completion matrix.
44. External hardware validation requirements.

Use the following completion statuses:

- Implemented and tested
- Implemented but requires hardware validation
- Partially implemented
- Blocked by external dependency
- Not implemented

Never mark a module complete without verifying its actual implementation.

---

# 61. FINAL AUTONOMOUS EXECUTION COMMAND

START DEVELOPMENT IMMEDIATELY.

First inspect the actual development environment and project workspace.

Create the project architecture, domain models, database schema, shared contracts, development roadmap, and persistent implementation status.

Immediately proceed with actual production implementation.

Do not stop after planning.

Do not stop after creating the user interface.

Do not stop after creating a prototype.

Do not repeatedly interrupt development with unnecessary full-suite testing.

Write professional, modular, maintainable, object-oriented production code.

Apply SOLID principles, clean architecture, composition, interfaces, dependency injection, and appropriate design patterns.

Implement all required modules systematically.

Maintain lightweight targeted validation during implementation.

Ensure real-time network animations are functional and synchronized across network diagrams, building floor plans, 3D digital twins, server racks, switch ports, and monitoring dashboards.

Ensure building plans can be designed from scratch or imported and calibrated.

Ensure physical infrastructure can be manually documented and linked to automatically discovered network devices.

Ensure all live visualizations are driven by actual available telemetry.

After completing the planned implementation, perform the complete automated testing, integration testing, security audit, performance benchmarking, packaging, installation validation, and stabilization process.

Fix all discovered implementation defects.

Repeat validation until the release quality gates are satisfied or genuine external blockers are documented.

Maintain accurate persistent progress documentation so development can continue across multiple sessions without restarting.

Do not fabricate completion, compatibility, network visibility, animation telemetry, benchmark results, or test results.

The final objective is to deliver SmartInnovate Network Vision Enterprise as a professional, secure, extensible, high-performance enterprise infrastructure management and real-time animated digital twin software platform.

BEGIN IMPLEMENTATION NOW.