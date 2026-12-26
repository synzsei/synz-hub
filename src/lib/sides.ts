/** How far each side of a box is within that of another, in pixels. */
export const sidesWithin = (box: DOMRect, other: DOMRect) => ({
  top: box.top - other.top,
  right: other.right - box.right,
  bottom: other.bottom - box.bottom,
  left: box.left - other.left,
});
