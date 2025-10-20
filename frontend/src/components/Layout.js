import { useNavigate, useLocation } from "react-router-dom";
import { Database, Warehouse, GitBranch, Search, BarChart3, Settings, LogOut, Home } from "lucide-react";
import { setAuthToken } from "../App";
import { Button } from "./ui/button";

const Layout = ({ children, user }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    setAuthToken(null);
    navigate("/login");
  };

  const menuItems = [
    { icon: Home, label: "Dashboard", path: "/" },
    { icon: Database, label: "Data Sources", path: "/sources" },
    { icon: Warehouse, label: "Warehouses", path: "/warehouses" },
    { icon: GitBranch, label: "ETL Jobs", path: "/etl" },
    { icon: Search, label: "Query Builder", path: "/query" },
    { icon: BarChart3, label: "Analytics", path: "/analytics" },
  ];

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <div className="w-64 bg-gradient-to-b from-blue-600 to-blue-800 text-white p-6 flex flex-col">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Database className="w-8 h-8" />
            <h1 className="text-2xl font-bold">DataHub</h1>
          </div>
          <p className="text-blue-100 text-sm">Data Warehousing Platform</p>
        </div>

        <nav className="flex-1">
          {menuItems.map((item) => (
            <button
              key={item.path}
              data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg mb-2 transition-colors ${
                location.pathname === item.path
                  ? "bg-blue-500 text-white"
                  : "text-blue-100 hover:bg-blue-700"
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-blue-500 pt-4 mt-4">
          <div className="mb-4 px-4">
            <p className="text-sm text-blue-100">Logged in as</p>
            <p className="font-semibold" data-testid="user-name">{user?.name}</p>
            <p className="text-xs text-blue-200">{user?.email}</p>
          </div>
          <Button
            data-testid="logout-button"
            onClick={handleLogout}
            variant="ghost"
            className="w-full flex items-center gap-2 text-blue-100 hover:bg-blue-700 hover:text-white"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        {children}
      </div>
    </div>
  );
};

export default Layout;