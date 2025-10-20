import { useState, useEffect } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Label } from "../components/ui/label";
import { BarChart3, TrendingUp, PieChart as PieChartIcon } from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { toast } from "sonner";

const Analytics = ({ user }) => {
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [warehouseData, setWarehouseData] = useState(null);
  const [aggregationData, setAggregationData] = useState(null);
  const [selectedField, setSelectedField] = useState("");
  const [chartType, setChartType] = useState("bar");

  useEffect(() => {
    fetchWarehouses();
  }, []);

  const fetchWarehouses = async () => {
    try {
      const response = await axios.get(`${API}/warehouses`);
      setWarehouses(response.data);
    } catch (error) {
      console.error("Error fetching warehouses:", error);
    }
  };

  const fetchWarehouseData = async (warehouseId) => {
    try {
      const response = await axios.post(`${API}/queries/execute`, {
        warehouse_id: warehouseId,
        filters: {},
        limit: 100,
      });
      setWarehouseData(response.data);
      if (response.data.data.length > 0) {
        const fields = Object.keys(response.data.data[0]);
        setSelectedField(fields[0]);
      }
    } catch (error) {
      toast.error("Failed to fetch warehouse data");
    }
  };

  const fetchAggregation = async () => {
    if (!selectedWarehouse || !selectedField) return;

    try {
      const response = await axios.get(
        `${API}/analytics/${selectedWarehouse}/aggregate?field=${selectedField}&operation=count`
      );
      setAggregationData(response.data.data);
    } catch (error) {
      toast.error("Failed to fetch aggregation");
    }
  };

  const handleWarehouseChange = (warehouseId) => {
    setSelectedWarehouse(warehouseId);
    fetchWarehouseData(warehouseId);
  };

  useEffect(() => {
    if (selectedWarehouse && selectedField) {
      fetchAggregation();
    }
  }, [selectedWarehouse, selectedField]);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  const renderChart = () => {
    if (!aggregationData || aggregationData.length === 0) {
      return <p className="text-center text-gray-500 py-8">No data to display</p>;
    }

    const chartData = aggregationData.map((item) => ({
      name: String(item._id || "Unknown"),
      value: item.count,
    }));

    switch (chartType) {
      case "bar":
        return (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={chartData}>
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
              <Legend />
              <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        );

      case "line":
        return (
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={chartData}>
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
              <Legend />
              <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        );

      case "pie":
        return (
          <ResponsiveContainer width="100%" height={400}>
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={(entry) => `${entry.name}: ${entry.value}`}
                outerRadius={120}
                fill="#8884d8"
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        );

      default:
        return null;
    }
  };

  return (
    <Layout user={user}>
      <div className="p-8" data-testid="analytics-page">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Analytics & Visualization</h1>
          <p className="text-gray-600">Visualize and analyze your warehouse data</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Configuration Panel */}
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>Configuration</CardTitle>
              <CardDescription>Select data and chart type</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Warehouse</Label>
                <Select value={selectedWarehouse} onValueChange={handleWarehouseChange}>
                  <SelectTrigger data-testid="analytics-warehouse-select">
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((wh) => (
                      <SelectItem key={wh.id} value={wh.id}>
                        {wh.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {warehouseData && warehouseData.data.length > 0 && (
                <div>
                  <Label>Field to Analyze</Label>
                  <Select value={selectedField} onValueChange={setSelectedField}>
                    <SelectTrigger data-testid="field-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.keys(warehouseData.data[0]).map((field) => (
                        <SelectItem key={field} value={field}>
                          {field}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label>Chart Type</Label>
                <Select value={chartType} onValueChange={setChartType}>
                  <SelectTrigger data-testid="chart-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bar">Bar Chart</SelectItem>
                    <SelectItem value="line">Line Chart</SelectItem>
                    <SelectItem value="pie">Pie Chart</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Chart Display */}
          <Card className="lg:col-span-3 border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Data Visualization
              </CardTitle>
              <CardDescription>
                {selectedField ? `Analyzing: ${selectedField}` : "Select a field to analyze"}
              </CardDescription>
            </CardHeader>
            <CardContent data-testid="chart-container">{renderChart()}</CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Analytics;