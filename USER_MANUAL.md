# Working locally

Open Interfaces to see this PC's adapters. A measured zero is idle. Unknown means a rate cannot be calculated. Down reflects the local interface flag.

Add devices in Inventory. Type any category in Kind. Leave Rack empty for equipment outside racks. To reserve rack space, enter a rack name and a contiguous range starting at U1 or above. Add links in Cables. Remove dependent cables before removing a device.

In Floor plan, optionally load a PNG or JPEG up to 5.5 MB and 16 megapixels. Choose Calibrate, enter a known distance in metres, and click its endpoints. Wall uses the same two-click gesture. Hover a wall for length. In Move select a device then click its destination. Snap rounds to ten drawing units. Cable lines show endpoints only. The installed lengths in Cables are manual. In 3D view use drag and scroll.

Failure study compares cable paths with one device excluded. It never changes the actual network. Costs combines all documented and proposed equipment and cable prices in LKR.

Changes save immediately. There is no general undo. Use synthetic records for evaluation.

For an existing device representing this PC, choose its local measurement source in Inventory. Verify the adapter name and MAC before saving. Linked rates appear above inventory, floor, cable, rack and 3D views. They belong to the entire adapter. In Interfaces choose Review session after two readings. Scrub or play the retained samples. Return to live resumes the current display. The last 300 frames are held in memory only.

Close the application before using scripts/backup.ps1 -Path followed by a new private filename. Use scripts/restore.ps1 -Path with a trusted backup only when the destination workspace is absent. Both refuse overwrites. Snapshot copying checks the SQLite header only. It does not authenticate backups or check their schema.
