// Shows the chosen photo in place of the current one, before the sheet is saved (ADR 0049).
// The form works the same without it.
const input = document.getElementById('field-photo')
const remove = document.getElementById('field-photoRemove')
const frame = input?.closest('.photo-box')?.querySelector('.photo-frame')
const current = frame?.firstElementChild
const preview = new Image()

/** Back to the saved photo, or to the empty frame. */
function restore() {
  if (preview.isConnected) preview.replaceWith(current)
  URL.revokeObjectURL(preview.src)
}

function show() {
  restore()
  const file = input.files[0]
  if (!file) return
  if (remove) remove.checked = false
  preview.alt = file.name
  preview.src = URL.createObjectURL(file)
  current.replaceWith(preview)
}

if (current) {
  // The server says why it refuses a file; one the browser cannot draw just shows nothing new.
  preview.addEventListener('error', restore)
  input.addEventListener('change', show)
  // The bin forgets a photo just chosen, then concerns the saved one.
  remove?.addEventListener('change', () => {
    if (!remove.checked) return
    input.value = ''
    restore()
  })
  // The browser may give the file back after « Précédent ».
  show()
}
