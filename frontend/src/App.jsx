import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { AppShell } from './components/AppShell.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage.jsx';
import { ShopPage } from './pages/ShopPage.jsx';
import { OwnerOnboardingPage } from './pages/OwnerOnboardingPage.jsx';
import { CustomerOrderPage } from './pages/CustomerOrderPage.jsx';
import { OrderTrackingPage } from './pages/OrderTrackingPage.jsx';
import { PricingPage } from './pages/PricingPage.jsx';
import { OwnerOrdersPage } from './pages/OwnerOrdersPage.jsx';
import { OwnerOrderPage } from './pages/OwnerOrderPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { QRPage } from './pages/QRPage.jsx';
import { PaymentDetailsPage } from './pages/PaymentDetailsPage.jsx';
import { ShopSettingsPage } from './pages/ShopSettingsPage.jsx';
import { PrinterSettingsPage } from './pages/PrinterSettingsPage.jsx';
import { BridgeDownloadPage } from './pages/BridgeDownloadPage.jsx';

export default function App() {
  return <BrowserRouter><AuthProvider><Routes><Route path="/" element={<HomePage />} /><Route path="/bridge" element={<BridgeDownloadPage />} /><Route path="/auth" element={<AuthPage />} /><Route path="/login" element={<AuthPage />} /><Route path="/register" element={<AuthPage />} /><Route path="/shop/:slug" element={<ShopPage />} /><Route path="/shop/:slug/order" element={<CustomerOrderPage />} /><Route path="/order/:token" element={<OrderTrackingPage />} /><Route element={<ProtectedRoute />}><Route element={<AppShell />}><Route path="/owner" element={<OwnerDashboardPage />} /><Route path="/owner/setup" element={<OwnerOnboardingPage />} /><Route path="/owner/pricing" element={<PricingPage />} /><Route path="/owner/orders" element={<OwnerOrdersPage />} /><Route path="/owner/orders/:id" element={<OwnerOrderPage />} /><Route path="/owner/qr" element={<QRPage />} /><Route path="/owner/payment" element={<PaymentDetailsPage />} /><Route path="/owner/printers" element={<PrinterSettingsPage />} /><Route path="/owner/shop" element={<ShopSettingsPage />} /></Route><Route path="/admin" element={<AdminPage />} /></Route><Route path="*" element={<NotFoundPage />} /></Routes></AuthProvider></BrowserRouter>;
}
