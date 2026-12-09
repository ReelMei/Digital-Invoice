import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import InvoicePage from './Pages/InvoicePage';
import LoginPage from './Pages/LoginPage';
import AdminHome from './Pages/AdminHome';
import RequireAdmin from './Components/RequireAdmin';
import NewOrderPage from './Pages/NewOrders';
import OrderDetailsPage from './Pages/OrderDetails';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/invoice/:publicId" element={<InvoicePage />} />
        <Route path="/admin/login" element={<LoginPage />} />
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminHome />} />
          <Route path="/admin/orders/new" element={<NewOrderPage />} />
          <Route path="/admin/orders/:id" element={<OrderDetailsPage />} />
        </Route>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<p className="p-8">Page not found.</p>} />
      </Routes>
    </BrowserRouter>
  );
}