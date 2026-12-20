/* eslint-disable */

// @ts-nocheck
// Generated route tree synchronized with the checked-in file routes.

import { Route as rootRouteImport } from './routes/__root'
import { Route as IndexRouteImport } from './routes/index'
import { Route as DriverRouteImport } from './routes/driver'
import { Route as MyBookingsRouteImport } from './routes/my-bookings'
import { Route as AdminRouteImport } from './routes/admin'
import { Route as AssociationReviewRouteImport } from './routes/association-review'
import { Route as SafetyRouteImport } from './routes/safety'
import { Route as MoreRouteImport } from './routes/more'
import { Route as NotificationsRouteImport } from './routes/notifications'
import { Route as PaymentsRouteImport } from './routes/payments'
import { Route as HowItWorksRouteImport } from './routes/how-it-works'
import { Route as DriverLocationRouteImport } from './routes/driver-location'
import { Route as ShareTokenRouteImport } from './routes/share.$token'

const IndexRoute = IndexRouteImport.update({ id: '/', path: '/', getParentRoute: () => rootRouteImport } as any)
const DriverRoute = DriverRouteImport.update({ id: '/driver', path: '/driver', getParentRoute: () => rootRouteImport } as any)
const MyBookingsRoute = MyBookingsRouteImport.update({ id: '/my-bookings', path: '/my-bookings', getParentRoute: () => rootRouteImport } as any)
const AdminRoute = AdminRouteImport.update({ id: '/admin', path: '/admin', getParentRoute: () => rootRouteImport } as any)
const AssociationReviewRoute = AssociationReviewRouteImport.update({ id: '/association-review', path: '/association-review', getParentRoute: () => rootRouteImport } as any)
const SafetyRoute = SafetyRouteImport.update({ id: '/safety', path: '/safety', getParentRoute: () => rootRouteImport } as any)
const MoreRoute = MoreRouteImport.update({ id: '/more', path: '/more', getParentRoute: () => rootRouteImport } as any)
const NotificationsRoute = NotificationsRouteImport.update({ id: '/notifications', path: '/notifications', getParentRoute: () => rootRouteImport } as any)
const PaymentsRoute = PaymentsRouteImport.update({ id: '/payments', path: '/payments', getParentRoute: () => rootRouteImport } as any)
const HowItWorksRoute = HowItWorksRouteImport.update({ id: '/how-it-works', path: '/how-it-works', getParentRoute: () => rootRouteImport } as any)
const DriverLocationRoute = DriverLocationRouteImport.update({ id: '/driver-location', path: '/driver-location', getParentRoute: () => rootRouteImport } as any)
const ShareTokenRoute = ShareTokenRouteImport.update({ id: '/share/$token', path: '/share/$token', getParentRoute: () => rootRouteImport } as any)

export interface FileRoutesByFullPath {
  '/': typeof IndexRoute
  '/driver': typeof DriverRoute
  '/my-bookings': typeof MyBookingsRoute
  '/admin': typeof AdminRoute
  '/association-review': typeof AssociationReviewRoute
  '/safety': typeof SafetyRoute
  '/more': typeof MoreRoute
  '/notifications': typeof NotificationsRoute
  '/payments': typeof PaymentsRoute
  '/how-it-works': typeof HowItWorksRoute
  '/driver-location': typeof DriverLocationRoute
  '/share/$token': typeof ShareTokenRoute
}
export interface FileRoutesByTo extends FileRoutesByFullPath {}
export interface FileRoutesById {
  __root__: typeof rootRouteImport
  '/': typeof IndexRoute
  '/driver': typeof DriverRoute
  '/my-bookings': typeof MyBookingsRoute
  '/admin': typeof AdminRoute
  '/association-review': typeof AssociationReviewRoute
  '/safety': typeof SafetyRoute
  '/more': typeof MoreRoute
  '/notifications': typeof NotificationsRoute
  '/payments': typeof PaymentsRoute
  '/driver/location': typeof DriverLocationRoute
  '/share/$token': typeof ShareTokenRoute
}
export interface FileRouteTypes {
  fileRoutesByFullPath: FileRoutesByFullPath
  fullPaths: keyof FileRoutesByFullPath
  fileRoutesByTo: FileRoutesByTo
  to: keyof FileRoutesByTo
  id: '__root__' | keyof FileRoutesById
  fileRoutesById: FileRoutesById
}
export interface RootRouteChildren {
  IndexRoute: typeof IndexRoute
  DriverRoute: typeof DriverRoute
  MyBookingsRoute: typeof MyBookingsRoute
  AdminRoute: typeof AdminRoute
  AssociationReviewRoute: typeof AssociationReviewRoute
  SafetyRoute: typeof SafetyRoute
  MoreRoute: typeof MoreRoute
  NotificationsRoute: typeof NotificationsRoute
  PaymentsRoute: typeof PaymentsRoute
  HowItWorksRoute: typeof HowItWorksRoute
  DriverLocationRoute: typeof DriverLocationRoute
  ShareTokenRoute: typeof ShareTokenRoute
}
declare module '@tanstack/react-router' {
  interface FileRoutesByPath {
    '/': { id: '/'; path: '/'; fullPath: '/'; preLoaderRoute: typeof IndexRouteImport; parentRoute: typeof rootRouteImport }
    '/driver': { id: '/driver'; path: '/driver'; fullPath: '/driver'; preLoaderRoute: typeof DriverRouteImport; parentRoute: typeof rootRouteImport }
    '/my-bookings': { id: '/my-bookings'; path: '/my-bookings'; fullPath: '/my-bookings'; preLoaderRoute: typeof MyBookingsRouteImport; parentRoute: typeof rootRouteImport }
    '/admin': { id: '/admin'; path: '/admin'; fullPath: '/admin'; preLoaderRoute: typeof AdminRouteImport; parentRoute: typeof rootRouteImport }
    '/association-review': { id: '/association-review'; path: '/association-review'; fullPath: '/association-review'; preLoaderRoute: typeof AssociationReviewRouteImport; parentRoute: typeof rootRouteImport }
    '/safety': { id: '/safety'; path: '/safety'; fullPath: '/safety'; preLoaderRoute: typeof SafetyRouteImport; parentRoute: typeof rootRouteImport }
    '/more': { id: '/more'; path: '/more'; fullPath: '/more'; preLoaderRoute: typeof MoreRouteImport; parentRoute: typeof rootRouteImport }
    '/notifications': { id: '/notifications'; path: '/notifications'; fullPath: '/notifications'; preLoaderRoute: typeof NotificationsRouteImport; parentRoute: typeof rootRouteImport }
    '/payments': { id: '/payments'; path: '/payments'; fullPath: '/payments'; preLoaderRoute: typeof PaymentsRouteImport; parentRoute: typeof rootRouteImport }
    '/how-it-works': { id: '/how-it-works'; path: '/how-it-works'; fullPath: '/how-it-works'; preLoaderRoute: typeof HowItWorksRouteImport; parentRoute: typeof rootRouteImport }
    '/driver/location': { id: '/driver/location'; path: '/driver/location'; fullPath: '/driver-location'; preLoaderRoute: typeof DriverLocationRouteImport; parentRoute: typeof rootRouteImport }
    '/share/$token': { id: '/share/$token'; path: '/share/$token'; fullPath: '/share/$token'; preLoaderRoute: typeof ShareTokenRouteImport; parentRoute: typeof rootRouteImport }
  }
}
const rootRouteChildren: RootRouteChildren = {
  IndexRoute, DriverRoute, MyBookingsRoute, AdminRoute, AssociationReviewRoute,
  SafetyRoute, MoreRoute, NotificationsRoute, PaymentsRoute, HowItWorksRoute, DriverLocationRoute, ShareTokenRoute,
}
export const routeTree = rootRouteImport._addFileChildren(rootRouteChildren)._addFileTypes<FileRouteTypes>()

import type { getRouter } from './router.tsx'
import type { startInstance } from './start.ts'
declare module '@tanstack/react-start' {
  interface Register {
    ssr: true
    router: Awaited<ReturnType<typeof getRouter>>
    config: Awaited<ReturnType<typeof startInstance.getOptions>>
  }
}
