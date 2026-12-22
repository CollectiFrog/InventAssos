import { createRouter } from 'remix/router'

import accountController from './actions/account/controller.tsx'
import accountDeletionController from './actions/account/deletion/controller.tsx'
import profileController from './actions/account/profile/controller.tsx'
import adminCatalogueController from './actions/admin/catalogue/controller.tsx'
import adminCategoriesController from './actions/admin/categories/controller.tsx'
import adminCollectifsController from './actions/admin/collectifs/controller.tsx'
import adminController from './actions/admin/controller.tsx'
import adminReportsController from './actions/admin/reports/controller.tsx'
import adminResponsiblesController from './actions/admin/responsibles/controller.tsx'
import adminTeamController from './actions/admin/team/controller.tsx'
import availabilityController from './actions/availability/controller.ts'
import collectifsController from './actions/collectifs/controller.tsx'
import deletionRequestsController from './actions/collectifs/deletions/controller.tsx'
import editCollectifController from './actions/collectifs/edit/controller.tsx'
import collectifMembersController from './actions/collectifs/members/controller.tsx'
import requestCollectifController from './actions/collectifs/request/controller.tsx'
import collectifSharingController from './actions/collectifs/sharing/controller.tsx'
import controller from './actions/controller.tsx'
import exportsController from './actions/exports/controller.ts'
import { notFound } from './actions/guards.tsx'
import healthController from './actions/health/controller.ts'
import importColumnsController from './actions/imports/columns/controller.tsx'
import importsController from './actions/imports/controller.ts'
import importPreviewController from './actions/imports/preview/controller.tsx'
import importStartController from './actions/imports/start/controller.tsx'
import importValuesController from './actions/imports/values/controller.tsx'
import inventoryController from './actions/inventory/controller.tsx'
import archiveItemController from './actions/items/archive/controller.tsx'
import itemsController from './actions/items/controller.tsx'
import createItemController from './actions/items/create/controller.tsx'
import editItemController from './actions/items/edit/controller.tsx'
import moveItemController from './actions/items/move/controller.tsx'
import itemPiecesController from './actions/items/pieces/controller.tsx'
import deleteItemController from './actions/items/remove/controller.tsx'
import reportItemController from './actions/items/report/controller.tsx'
import kitsController from './actions/kits/controller.tsx'
import createKitController from './actions/kits/create/controller.tsx'
import labelsController from './actions/labels/controller.tsx'
import locationsController from './actions/locations/controller.tsx'
import createLocationController from './actions/locations/create/controller.tsx'
import editLocationController from './actions/locations/edit/controller.tsx'
import modelsController from './actions/models/controller.tsx'
import passwordChooseController from './actions/password/choose/controller.tsx'
import passwordController from './actions/password/controller.tsx'
import passwordRequestController from './actions/password/request/controller.tsx'
import peopleController from './actions/people/controller.tsx'
import photosController from './actions/photos/controller.ts'
import piecesController from './actions/pieces/controller.tsx'
import reportController from './actions/report/controller.tsx'
import signInController from './actions/sign-in/controller.tsx'
import signInFormController from './actions/sign-in/form/controller.tsx'
import signUpController from './actions/sign-up/controller.tsx'
import signUpFormController from './actions/sign-up/form/controller.tsx'
import { type AppDependencies, appMiddleware } from './middleware/index.ts'
import { routes } from './routes.ts'

/** Builds the application router. Production and tests share it; only the dependencies differ. */
export function createAppRouter(deps: AppDependencies) {
  const router = createRouter({
    middleware: appMiddleware(deps),
    // An unknown address gets the site's own page, not the router's English text.
    defaultHandler: (context) => notFound(context),
  })
  router.map(routes, controller)
  router.map(routes.account, accountController)
  router.map(routes.account.deletion, accountDeletionController)
  router.map(routes.account.profile, profileController)
  router.map(routes.admin, adminController)
  router.map(routes.admin.catalogue, adminCatalogueController)
  router.map(routes.admin.categories, adminCategoriesController)
  router.map(routes.admin.collectifs, adminCollectifsController)
  router.map(routes.admin.reports, adminReportsController)
  router.map(routes.admin.responsibles, adminResponsiblesController)
  router.map(routes.admin.team, adminTeamController)
  router.map(routes.availability, availabilityController)
  router.map(routes.collectifs, collectifsController)
  router.map(routes.collectifs.members, collectifMembersController)
  router.map(routes.collectifs.deletions, deletionRequestsController)
  router.map(routes.collectifs.request, requestCollectifController)
  router.map(routes.collectifs.edit, editCollectifController)
  router.map(routes.collectifs.sharing, collectifSharingController)
  router.map(routes.health, healthController)
  router.map(routes.inventory, inventoryController)
  router.map(routes.exports, exportsController)
  router.map(routes.imports, importsController)
  router.map(routes.imports.start, importStartController)
  router.map(routes.imports.columns, importColumnsController)
  router.map(routes.imports.values, importValuesController)
  router.map(routes.imports.preview, importPreviewController)
  router.map(routes.items, itemsController)
  router.map(routes.items.create, createItemController)
  router.map(routes.items.edit, editItemController)
  router.map(routes.items.move, moveItemController)
  router.map(routes.items.archive, archiveItemController)
  router.map(routes.items.remove, deleteItemController)
  router.map(routes.items.pieces, itemPiecesController)
  router.map(routes.items.report, reportItemController)
  router.map(routes.kits, kitsController)
  router.map(routes.kits.create, createKitController)
  router.map(routes.labels, labelsController)
  router.map(routes.locations, locationsController)
  router.map(routes.models, modelsController)
  router.map(routes.password, passwordController)
  router.map(routes.password.request, passwordRequestController)
  router.map(routes.password.choose, passwordChooseController)
  router.map(routes.people, peopleController)
  router.map(routes.photos, photosController)
  router.map(routes.pieces, piecesController)
  router.map(routes.report, reportController)
  router.map(routes.locations.create, createLocationController)
  router.map(routes.locations.edit, editLocationController)
  router.map(routes.signIn, signInController)
  router.map(routes.signIn.form, signInFormController)
  router.map(routes.signUp, signUpController)
  router.map(routes.signUp.form, signUpFormController)
  return router
}
