import type { Handle } from 'remix/component'

import type { ItemSummary } from '../../data/items.ts'
import { routes } from '../../routes.ts'
import { ActionMenu } from '../../ui/action-menu.tsx'
import type { StayResults } from '../../ui/availability.tsx'
import { FreeInStayCount, FreeStrip } from '../../ui/availability.tsx'
import { Icon, IconLink } from '../../ui/icons.tsx'
import { itemHref, ViewSwitch } from '../../ui/item-table.tsx'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { Tabs } from '../../ui/tabs.tsx'
import { type AgendaData, agendaHref } from '../availability/agenda.ts'
import { AgendaView } from '../availability/agenda-view.tsx'

/** The two tabs of Mon matériel: what I hold, and my own locations (US-0.7.3). */
export function MyStuffTabs(handle: Handle<{ current: 'items' | 'kits' | 'locations' }>) {
  return () => (
    <Tabs
      label="Mon matériel"
      tabs={[
        {
          label: 'Matériel',
          href: routes.items.index.href(),
          current: handle.props.current === 'items',
        },
        {
          label: 'Lots',
          href: routes.kits.index.href(),
          current: handle.props.current === 'kits',
        },
        {
          label: 'Lieux',
          href: routes.locations.index.href(),
          current: handle.props.current === 'locations',
        },
      ]}
    />
  )
}

/** Props of Mon matériel (US-1.6.3). */
export interface MyItemsPageProps {
  viewer: Viewer
  csrfToken: string
  /** What I own, wherever it is. */
  mine: ItemSummary[]
  /** What is stored at my places and belongs to someone else. */
  kept: ItemSummary[]
  /** Agenda view of the viewer's own equipment, wherever it is stored (US-1.4.2). */
  agenda?: AgendaData
}

/** « Mon matériel »: what is mine, with where it is, then what I keep, with whose it is. */
export function MyItemsPage(handle: Handle<MyItemsPageProps>) {
  return () => {
    const { viewer, csrfToken, mine, kept, agenda } = handle.props
    const sections = [
      { id: 'a-moi', title: 'À moi', items: mine, detail: 'place' },
      { id: 'je-garde', title: 'Je garde pour d’autres', items: kept, detail: 'owner' },
    ] as const
    const shown = sections.filter((section) => section.items.length > 0)
    return (
      <Layout
        title={agenda ? 'Agenda · Mon matériel' : 'Mon matériel'}
        viewer={viewer}
        section="mine"
      >
        <h1 class="visually-hidden">Mon matériel</h1>
        <div class="head-line">
          <MyStuffTabs current="items" />
          <ActionMenu
            label="Autres actions sur mon matériel"
            entries={[
              { label: 'Importer un fichier', href: routes.imports.start.index.href() },
              {
                label: 'Exporter ce qui m’appartient (CSV)',
                action: routes.exports.mine.href(),
                csrfToken,
              },
            ]}
          />
        </div>
        <div class="results-bar">
          <ViewSwitch
            view={agenda ? 'agenda' : 'liste'}
            views={['liste', 'agenda']}
            hrefFor={(view) =>
              view === 'agenda' ? agendaHref({ slug: null }) : routes.items.index.href()
            }
          />
          <IconLink
            icon="add"
            label="Ajouter du matériel"
            text="Matériel"
            href={routes.items.create.index.href()}
          />
        </div>
        {agenda ? (
          <AgendaView data={agenda} />
        ) : shown.length === 0 ? (
          <div class="card empty-state">
            <p>Aucun matériel à vous, ni rangé chez vous.</p>
            <a class="button" href={routes.items.create.index.href()}>
              Ajouter du matériel
            </a>
          </div>
        ) : (
          shown.map((section) => (
            <section aria-labelledby={section.id}>
              <h2 id={section.id}>
                {section.title} · {section.items.length}
              </h2>
              <ItemList items={section.items} detail={section.detail} />
            </section>
          ))
        )}
      </Layout>
    )
  }
}

/** Props of a list of item summaries. */
export interface ItemListProps {
  items: ItemSummary[]
  grid?: boolean
  /** Under the name, only where the item is or whom it belongs to; all three facts by default. */
  detail?: 'place' | 'owner'
  /**
   * Grid only: item ID → signed URL of its small photo. Given, each card shows its photo, or a
   * placeholder when it has none; absent (photos off on this server), cards stay text only.
   */
  thumbnails?: ReadonlyMap<string, string>
  /** Grid only: what is free over chosen dates (US-1.4.6). */
  free?: StayResults
}

/** A list of item summaries; the whole card opens the item, like a collectif's (`card-link`). */
export function ItemList(handle: Handle<ItemListProps>) {
  return () => {
    const { items, grid, detail, thumbnails, free } = handle.props
    const facts = (item: ItemSummary) => {
      if (detail === 'place') return `${item.locationName} · ${item.city}`
      if (detail === 'owner') return item.ownerName
      return `${item.categoryName} · ${item.city} · ${item.ownerName}`
    }
    const withPhotos = grid === true && thumbnails !== undefined
    return (
      <ul class={grid ? 'cards item-grid' : 'cards'}>
        {items.map((item) => {
          const thumbnail = thumbnails?.get(item.id)
          const text = (
            <>
              <a class="card-link" href={itemHref(item.id, free)}>
                <strong>{item.name}</strong>
              </a>
              {free ? (
                <span class="stay-count">
                  {' '}
                  <FreeInStayCount free={free.byItem.get(item.id)} quantity={item.quantity} />
                </span>
              ) : item.quantity > 1 ? (
                <span class="count"> × {item.quantity}</span>
              ) : null}
              <br />
              <span class="status">{facts(item)}</span>
              {free ? <FreeStrip results={free} free={free.byItem.get(item.id)} /> : null}
            </>
          )
          if (!withPhotos) {
            return (
              <li key={item.id} class="card">
                {text}
              </li>
            )
          }
          // The name is the card's link: the photo adds nothing to read aloud (alt="").
          return (
            <li key={item.id} class="card item-card">
              <div class={thumbnail ? 'item-thumb' : 'item-thumb item-thumb-empty'}>
                {thumbnail ? (
                  <img src={thumbnail} alt="" width={320} height={240} loading="lazy" />
                ) : (
                  <Icon name="equipment" size={28} />
                )}
              </div>
              <div class="item-card-body">{text}</div>
            </li>
          )
        })}
      </ul>
    )
  }
}
