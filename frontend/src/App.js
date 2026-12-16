import React, { useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";
import MessagesPage from "./components/MessagesPage";
import NotificationsPage from "./components/NotificationsPage";
import ProfilePage from "./components/ProfilePage";

import Home from "./pages/Home";
import Cars from "./pages/Cars.jsx";
import CarDetails from "./pages/CarDetails";
import Login from "./pages/Login";
import Register from "./pages/Register";
import NotFound from "./pages/NotFound";

import CustomerDashboard from "./pages/customer/Dashboard";
import CustomerBookings from "./pages/customer/Bookings";
import Saved from "./pages/customer/Saved";

import OwnerDashboard from "./pages/owner/Dashboard";
import MyCars from "./pages/owner/MyCars";
import AddCar from "./pages/owner/AddCar";
import EditCar from "./pages/owner/EditCar";
import OwnerBookings from "./pages/owner/Bookings";
import Earnings from "./pages/owner/Earnings";

const OWNER_NAV = [
  { to: "/owner", label: "Overview", icon: "grid", end: true },
  { to: "/owner/cars", label: "My cars", icon: "car" },
  { to: "/owner/cars/new", label: "Add a car", icon: "plus" },
  { to: "/owner/bookings", label: "Bookings", icon: "calendar" },
  { to: "/owner/earnings", label: "Earnings", icon: "wallet" },
  { to: "/owner/messages", label: "Messages", icon: "message" },
  { to: "/owner/notifications", label: "Notifications", icon: "bell" },
  { to: "/owner/profile", label: "Profile", icon: "settings" },
];

const CUSTOMER_NAV = [
  { to: "/dashboard", label: "Overview", icon: "grid", end: true },
  { to: "/dashboard/bookings", label: "My bookings", icon: "calendar" },
  { to: "/dashboard/saved", label: "Saved cars", icon: "heart" },
  { to: "/dashboard/messages", label: "Messages", icon: "message" },
  { to: "/dashboard/notifications", label: "Notifications", icon: "bell" },
  { to: "/dashboard/profile", label: "Profile", icon: "settings" },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function OwnerLayout() {
  return <DashboardLayout items={OWNER_NAV} workspace="owner" />;
}

function CustomerLayout() {
  return <DashboardLayout items={CUSTOMER_NAV} workspace="customer" />;
}

function Shell() {
  return (
    <div className="flex min-h-screen flex-col bg-cream-100">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<Home />} />
            <Route path="/cars" element={<Cars />} />
            <Route path="/cars/:id" element={<CarDetails />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Legacy URLs kept working */}
            <Route path="/add-car" element={<Navigate to="/owner/cars/new" replace />} />
            <Route path="/owner-dashboard" element={<Navigate to="/owner" replace />} />

            {/* Customer area */}
            <Route element={<ProtectedRoute roles={["customer"]} />}>
              <Route path="/dashboard" element={<CustomerLayout />}>
                <Route index element={<CustomerDashboard />} />
                <Route path="bookings" element={<CustomerBookings />} />
                <Route path="saved" element={<Saved />} />
                <Route path="messages" element={<MessagesPage role="customer" />} />
                <Route path="notifications" element={<NotificationsPage role="customer" />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* Owner area */}
            <Route element={<ProtectedRoute roles={["owner"]} />}>
              <Route path="/owner" element={<OwnerLayout />}>
                <Route index element={<OwnerDashboard />} />
                <Route path="cars" element={<MyCars />} />
                <Route path="cars/new" element={<AddCar />} />
                <Route path="cars/:id/edit" element={<EditCar />} />
                <Route path="bookings" element={<OwnerBookings />} />
                <Route path="earnings" element={<Earnings />} />
                <Route path="messages" element={<MessagesPage role="owner" />} />
                <Route path="notifications" element={<NotificationsPage role="owner" />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
