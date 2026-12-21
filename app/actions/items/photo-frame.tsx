import type { Handle, RemixNode } from 'remix/component'

import { Icon } from '../../ui/icons.tsx'

/** A photo at its signed URL. */
export interface ShownPhoto {
  url: string
  width: number
  height: number
}

/**
 * An item's photo in a small frame, whole whatever its shape; the photo is the link to its large
 * version. Without one, a placeholder. `children` go under it.
 */
export function PhotoFrame(
  handle: Handle<{ photo: ShownPhoto | null; name: string; children?: RemixNode }>,
) {
  return () => {
    const { photo, name, children } = handle.props
    return (
      <figure class="photo-frame">
        {photo ? (
          <a href={photo.url} title="Agrandir la photo">
            <img
              src={photo.url}
              width={photo.width}
              height={photo.height}
              alt={`${name}, agrandir`}
            />
          </a>
        ) : (
          <div class="photo-empty">
            <Icon name="equipment" size={28} />
          </div>
        )}
        {children ? <figcaption>{children}</figcaption> : null}
      </figure>
    )
  }
}
