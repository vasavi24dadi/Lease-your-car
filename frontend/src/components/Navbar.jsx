import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Notifications from "./Notifications";
import { initializeSocket, closeSocket } from "../services/socketService";

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  const role = localStorage.getItem("userRole");

  // Initialize Socket connection for logged-in users
  useEffect(() => {
    if (token && userId) {
      initializeSocket(userId);
    }

    return () => {
      if (!token) {
        closeSocket();
      }
    };
  }, [token, userId]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userId");
    closeSocket();
    navigate("/");
    window.location.reload();
  };

  return (
    <nav className="sticky top-0 z-40 border-b border-[#d9d6cf] bg-[#f5f3ef]/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="text-xl font-semibold tracking-[-0.03em] text-[#1f2421] transition group-hover:text-[#a15c38]">
              LeaseYourCar<span className="text-[#a15c38]">.</span>
            </div>
          </Link>

          {/* Desktop Menu */}
          <div className="hidden items-center gap-8 md:flex">
            <Link to="/" className="text-sm font-medium text-[#62655f] transition hover:text-[#a15c38]">
              Home
            </Link>
            <Link to="/cars" className="text-sm font-medium text-[#62655f] transition hover:text-[#a15c38]">
              Browse cars
            </Link>
          </div>

          {/* Auth Buttons */}
          <div className="hidden items-center gap-3 md:flex">
            {token ? (
              <>
                {/* Show notifications for both owners and customers */}
                {(role === "owner" || role === "customer") && (
                  <Notifications />
                )}
                {role === "owner" && (
                  <Link
                    to="/owner-dashboard"
                    className="border border-[#c9c6bd] px-4 py-2 text-sm font-semibold text-[#1f2421] transition hover:border-[#a15c38] hover:text-[#a15c38]"
                  >
                    Dashboard
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="border border-[#c9c6bd] px-4 py-2 text-sm font-semibold text-[#62655f] transition hover:border-[#1f2421] hover:text-[#1f2421]"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="border border-[#c9c6bd] px-4 py-2 text-sm font-semibold text-[#62655f] transition hover:border-[#1f2421] hover:text-[#1f2421]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="bg-[#1f2421] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a15c38]"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-[#1f2421] hover:text-[#a15c38] focus:outline-none"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="border-t border-[#d9d6cf] bg-[#f5f3ef] md:hidden">
          <div className="space-y-4 px-4 py-5">
            <Link to="/" className="block text-sm font-medium text-[#62655f] hover:text-[#a15c38]">
              Home
            </Link>
            <Link to="/cars" className="block text-sm font-medium text-[#62655f] hover:text-[#a15c38]">
              Browse cars
            </Link>
            {token ? (
              <>
                {role === "owner" && (
                  <Link to="/owner-dashboard" className="block text-sm font-medium text-[#62655f] hover:text-[#a15c38]">
                    Dashboard
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="w-full text-left text-sm font-medium text-[#62655f] hover:text-[#a15c38]"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="space-y-3">
                <Link to="/login" className="block text-sm font-medium text-[#62655f] hover:text-[#a15c38]">
                  Login
                </Link>
                <Link to="/register" className="block text-sm font-semibold text-[#a15c38]">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

export default Navbar;
