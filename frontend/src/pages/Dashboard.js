import { useState, useEffect } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Database, Warehouse, GitBranch, Search, TrendingUp, ArrowUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

const Dashboard = ({ user }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API}/stats`);
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    { title: "Data Sources", value: stats?.sources || 0, icon: Database, color: "from-blue-500 to-blue-600" },
    { title: "Warehouses", value: stats?.warehouses || 0, icon: Warehouse, color: "from-green-500 to-green-600" },
    { title: "ETL Jobs", value: stats?.etl_jobs || 0, icon: GitBranch, color: "from-purple-500 to-purple-600" },
    { title: "Saved Queries", value: stats?.queries || 0, icon: Search, color: "from-orange-500 to-orange-600" },
  ];

  return (
    <Layout user={user}>
      <div className="p-8" data-testid="dashboard-page">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Dashboard</h1>
          <p className="text-gray-600">Welcome back, {user?.name}! Here's your data overview.</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {statCards.map((stat, index) => (
            <Card key={index} className="border-0 shadow-lg overflow-hidden" data-testid={`stat-card-${stat.title.toLowerCase().replace(' ', '-')}`}>
              <CardContent className="p-0">
                <div className={`bg-gradient-to-br ${stat.color} p-6 text-white`}>
                  <div className="flex items-center justify-between mb-4">
                    <stat.icon className="w-10 h-10" />
                    <div className="bg-white/20 rounded-full p-2">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold mb-1">{stat.value}</p>
                  <p className="text-blue-100 text-sm">{stat.title}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="shadow-lg border-0">
            <CardHeader>
              <CardTitle className="text-xl">Activity Overview</CardTitle>
              <CardDescription>Your data warehouse activity</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={[
                  { name: 'Sources', value: stats?.sources || 0 },
                  { name: 'Warehouses', value: stats?.warehouses || 0 },
                  { name: 'ETL Jobs', value: stats?.etl_jobs || 0 },
                  { name: 'Queries', value: stats?.queries || 0 },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="name" stroke="#666" />
                  <YAxis stroke="#666" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fff',
                      border: '1px solid #ddd',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0">
            <CardHeader>
              <CardTitle className="text-xl">Quick Actions</CardTitle>
              <CardDescription>Get started with common tasks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <a href="/sources" className="block p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors">
                <div className="flex items-center gap-3">
                  <Database className="w-5 h-5 text-blue-600" />
                  <div>
                    <p className="font-semibold text-gray-800">Add Data Source</p>
                    <p className="text-sm text-gray-600">Connect CSV, Excel, or databases</p>
                  </div>
                </div>
              </a>
              <a href="/warehouses" className="block p-4 bg-green-50 rounded-lg hover:bg-green-100 transition-colors">
                <div className="flex items-center gap-3">
                  <Warehouse className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="font-semibold text-gray-800">Create Warehouse</p>
                    <p className="text-sm text-gray-600">Set up a new data warehouse</p>
                  </div>
                </div>
              </a>
              <a href="/query" className="block p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors">
                <div className="flex items-center gap-3">
                  <Search className="w-5 h-5 text-purple-600" />
                  <div>
                    <p className="font-semibold text-gray-800">Run Query</p>
                    <p className="text-sm text-gray-600">Query your data warehouses</p>
                  </div>
                </div>
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;