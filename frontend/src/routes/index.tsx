import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import { PATHS } from './paths'
import Landing from '../pages/Landing'
import Login from '../pages/Login'
import ReportIssuePortal from '../pages/ReportIssuePortal'
import TrackIssuePortal from '../pages/TrackIssuePortal'
import Dashboard from '../pages/Dashboard'
import Computers from '../pages/Computers'
import ComputerDetail from '../pages/ComputerDetail'
import Printers from '../pages/Printers'
import PrinterDetail from '../pages/PrinterDetail'
import DepartmentPage from '../pages/Department'
import BrandPage from '../pages/Brand'
import ModelPage from '../pages/Model'
import UsersPage from '../pages/Users'
import LogsPage from '../pages/Logs'
import LogDetailPage from '../pages/LogDetail'
import WarrantyPage from '../pages/Warranty'
import DisposalPage from '../pages/Disposal'
import MainLayout from '../layouts/MainLayout'
import ProtectedRoute from './ProtectedRoute'
import SystemsOverview from '../pages/SystemsOverview'
import SystemInventory from '../pages/SystemInventory'
import InfrastructureMonitoring from '../pages/InfrastructureMonitoring'
import BackupMonitoring from '../pages/BackupMonitoring'
import DrBcpMonitoring from '../pages/DrBcpMonitoring'

// placeholder for pages not built yet
function ComingSoon({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h1>
      <div className="h-[600px] w-full rounded-xl bg-[#F8F9FD] dark:bg-[#121215] border border-transparent dark:border-[#27272a]" />
    </div>
  )
}

const router = createBrowserRouter([
  // public routes
  {
    path: PATHS.LANDING,
    element: <Landing />,
  },
  {
    path: PATHS.REPORT_ISSUE,
    element: <ReportIssuePortal />,
  },
  {
    path: PATHS.TRACK_ISSUE,
    element: <TrackIssuePortal />,
  },
  {
    path: PATHS.LOGIN,
    element: <Login />,
  },

  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <MainLayout />,
        children: [
          { path: PATHS.DASHBOARD, element: <Dashboard /> },
          {
            element: <ProtectedRoute requireItStaff />,
            children: [
              { path: PATHS.SYSTEMS_OVERVIEW, element: <SystemsOverview /> },
              { path: PATHS.SYSTEMS_INVENTORY, element: <SystemInventory /> },
              { path: PATHS.INFRASTRUCTURE_MONITORING, element: <InfrastructureMonitoring /> },
              { path: PATHS.BACKUP_MONITORING, element: <BackupMonitoring /> },
              { path: PATHS.DR_BCP_MONITORING, element: <DrBcpMonitoring /> },
            ],
          },
          { path: PATHS.USERS, element: <UsersPage /> },
          { path: PATHS.DEPARTMENTS, element: <DepartmentPage /> },
          { path: PATHS.BRANDS, element: <BrandPage /> },
          { path: PATHS.MODELS, element: <ModelPage /> },
          { path: PATHS.COMPUTERS, element: <Computers /> },
          { path: PATHS.COMPUTER_DETAIL, element: <ComputerDetail /> },
          { path: PATHS.PRINTERS, element: <Printers /> },
          { path: PATHS.PRINTER_DETAIL, element: <PrinterDetail /> },
          { path: PATHS.WARRANTY, element: <WarrantyPage /> },
          { path: PATHS.DISPOSAL, element: <DisposalPage /> },
          // { path: PATHS.UPS, element: <ComingSoon title="UPS" /> },
          { path: PATHS.OS_KEYS, element: <ComingSoon title="Operating System Keys" /> },
          { path: PATHS.OTHER_DEVICES, element: <ComingSoon title="Other Devices" /> },
          { path: PATHS.LOGS, element: <LogsPage /> },
          { path: PATHS.LOG_DETAIL, element: <LogDetailPage /> },
          { path: PATHS.SETTINGS, element: <ComingSoon title="Settings" /> },
        ],
      },
    ],
  },

  {
    path: PATHS.NOT_FOUND,
    element: <div className="p-8 text-gray-900 dark:text-white">Page Not Found</div>,
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
