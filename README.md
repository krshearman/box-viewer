# Box viewer

- `index.html` shows packing-label text encoded in a QR link fragment. Contains no data; the box details live only in the QR code.
- `add.html` is a phone page for adding a box (box or loose item, auto-assigned number, destination room, description, photos). It commits the files to the inbox of a private repo using a GitHub token stored only in the browser's local storage.
- [`inventory.html`](https://krshearman.github.io/box-viewer/inventory.html) reads the current inventory directly from the private `move-labels` repository. Use a separate fine-grained token scoped to that repository with **Contents: Read-only**. The inventory page doesn't save the token or reuse the packing page's write token. Photo links open GitHub and require repository access.

The inventory is searchable, and the PDF and CSV downloads include all entries, not only the search results. The site does not store inventory data or generate exports on a server. PDF downloads use the bundled [jsPDF](https://github.com/parallax/jsPDF) 4.2.1 (MIT).
