import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AuditProvider } from './context/AuditContext';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AuditTrailPage } from './pages/AuditTrailPage';
import { ExceptionsPage } from './pages/ExceptionsPage';
import { FraudRiskPage } from './pages/FraudRiskPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { OverviewPage } from './pages/OverviewPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <AuditProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="invoices" element={<InvoicesPage />} />
            <Route path="exceptions" element={<ExceptionsPage />} />
            <Route path="fraud-risk" element={<FraudRiskPage />} />
            <Route path="approvals" element={<ApprovalsPage />} />
            <Route path="audit-trail" element={<AuditTrailPage />} />
            <Route
              path="audit-history"
              element={<Navigate to="/audit-trail" replace />}
            />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuditProvider>
  );
}

export default App;
