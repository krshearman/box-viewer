# Box viewer

- `index.html` shows packing-label text encoded in a QR link fragment. Contains no data; the box details live only in the QR code.
- `add.html` is a phone page for adding a box (auto-assigned number, destination room from a dropdown, typed or dictated description, photos). It commits the files to the inbox of a private repo using a GitHub token stored only in the browser's local storage.
