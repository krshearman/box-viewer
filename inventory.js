const repo = 'krshearman/move-labels';
const inventoryUrl = `https://api.github.com/repos/${repo}/contents/inventory.json`;
const photoBase = `https://github.com/${repo}/blob/main/`;
const byId = (id) => document.getElementById(id);
const access = byId('access');
const tokenField = byId('token');
const load = byId('load');
const inventory = byId('inventory');
const search = byId('search');
const list = byId('entries');
const status = byId('status');
const error = byId('error');
let entries = [];

function validEntry(box) {
  const isText = (value) => typeof value === 'string';
  return box && Number.isSafeInteger(box.box) && box.box > 0 &&
    isText(box.category) && (box.room === undefined || isText(box.room)) &&
    (box.notes === undefined || isText(box.notes)) &&
    Array.isArray(box.items) && box.items.every(isText) &&
    (box.photos === undefined || (Array.isArray(box.photos) && box.photos.every(isText)));
}

function append(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

function renderEntry(box) {
  const row = append(list, 'li', '');
  row.className = 'entry';
  const id = `${box.type === 'item' ? 'ITEM' : 'BOX'} ${String(box.box).padStart(3, '0')}`;
  append(row, 'h2', id);
  append(row, 'p', `Room: ${box.room || 'Not assigned'}`);
  append(row, 'p', `Category: ${box.category}`);
  if (box.items.length) {
    const items = append(row, 'ul', '');
    box.items.forEach((item) => append(items, 'li', item));
  }
  if (box.notes) append(row, 'p', `Notes: ${box.notes}`);
  (box.photos || []).forEach((photo, index) => {
    const paragraph = append(row, 'p', '');
    const link = append(paragraph, 'a', `Photo ${index + 1} of ${id}`);
    link.href = photoBase + photo.split('/').map(encodeURIComponent).join('/');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  });
  return { id, box, row, searchText: row.textContent.toLowerCase() };
}

function filterEntries() {
  const query = search.value.trim().toLowerCase();
  let visible = 0;
  entries.forEach(({ row, searchText }) => {
    row.hidden = !searchText.includes(query);
    if (!row.hidden) visible++;
  });
  byId('count').textContent = `Showing ${visible} of ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}.`;
}

access.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (load.disabled) return;
  const token = tokenField.value.trim();
  tokenField.value = '';
  error.textContent = '';
  if (!token) {
    error.textContent = 'Enter a read-only GitHub token.';
    tokenField.focus();
    return;
  }
  load.disabled = true;
  status.textContent = 'Loading inventory from GitHub…';
  let failure = 'Could not reach GitHub. Check your connection and try again.';
  try {
    const response = await fetch(inventoryUrl, {
      headers: { Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error'
    });
    if (!response.ok) {
      failure = [401, 403, 404].includes(response.status)
        ? 'GitHub denied access. Check that the token is active and has read access to Contents in move-labels.'
        : `GitHub returned an error (${response.status}). Try again later.`;
      throw new Error(failure);
    }
    failure = 'The inventory file is not in the expected format.';
    const data = await response.json();
    if (!Array.isArray(data?.boxes) || !data.boxes.every(validEntry)) throw new Error(failure);

    list.replaceChildren();
    entries = data.boxes.sort((a, b) => a.box - b.box).map(renderEntry);
    access.hidden = true;
    inventory.hidden = false;
    filterEntries();
    search.focus();
  } catch {
    error.textContent = failure;
    tokenField.focus();
  } finally {
    status.textContent = '';
    load.disabled = false;
  }
});

search.addEventListener('input', filterEntries);
byId('lock').addEventListener('click', () => {
  entries = [];
  list.replaceChildren();
  search.value = '';
  byId('count').textContent = '';
  error.textContent = '';
  inventory.hidden = true;
  access.hidden = false;
  tokenField.focus();
});

function csvCell(value) {
  // Keep formula-like content as text when the CSV is opened in a spreadsheet.
  const text = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(value) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

byId('csv').addEventListener('click', () => {
  error.textContent = '';
  const rows = [
    ['ID', 'Room', 'Category', 'Contents', 'Notes'],
    ...entries.map(({ id, box }) => [id, box.room || '', box.category, box.items.join('; '), box.notes || ''])
  ];
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'move-inventory.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

byId('pdf').addEventListener('click', () => {
  error.textContent = '';
  try {
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter' });
    const margin = 44;
    const width = doc.internal.pageSize.getWidth() - margin * 2;
    const bottom = doc.internal.pageSize.getHeight() - margin;
    const lineHeight = 16;
    let y = margin;
    doc.setProperties({ title: 'Move inventory' });
    doc.setFontSize(18);
    doc.text('Move inventory', margin, y);
    y += 28;
    doc.setFontSize(11);
    const write = (text, indent = 0) => {
      for (const line of doc.splitTextToSize(text, width - indent)) {
        if (y > bottom) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin + indent, y);
        y += lineHeight;
      }
    };
    if (!entries.length) write('No entries.');
    for (const { id, box } of entries) {
      if (y + lineHeight * 3 > bottom) {
        doc.addPage();
        y = margin;
      }
      doc.setFont('helvetica', 'bold');
      write(id);
      doc.setFont('helvetica', 'normal');
      write(`Room: ${box.room || 'Not assigned'}`);
      write(`Category: ${box.category}`);
      box.items.forEach((item) => write(`• ${item}`, 12));
      if (box.notes) write(`Notes: ${box.notes}`);
      y += 8;
    }
    doc.save('move-inventory.pdf');
  } catch {
    error.textContent = 'Could not create the PDF. Reload the page and try again, or download the CSV.';
  }
});
