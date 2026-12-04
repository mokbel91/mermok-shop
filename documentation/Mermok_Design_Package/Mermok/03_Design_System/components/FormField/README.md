# FormField

Labelled inputs for contact, checkout and account forms.

- Label above (Jost 500 14px), input 48px tall, `radius-sm`, 1px `line` → `line-strong` on hover → 2px `copper-500` focus outline.
- Helper text 13px `ink-500` under the field; errors replace it in `error-700` with an alert icon, and the border turns `error-700`. Validate on blur, not on every keystroke.
- Required fields marked with "*"; optional fields say "(optional)".
- Radio card: delivery methods and (Phase 2) payment methods. Selected = 2px `ink-900` border.
- Checkbox: 20px, `ink-900` accent. Legal consent checkboxes are never pre-checked.
- German address order: Street + No., PLZ (5 digits) + City, Country (Germany, locked in Phase 1).
- Every form ends with a privacy note linking the Datenschutzerklärung.
