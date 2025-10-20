import { useState, useEffect } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Plus, Database, FileSpreadsheet, Link as LinkIcon, Activity, Trash2 } from "lucide-react";
import { toast } from "sonner";

const DataSources = ({ user }) => {
  const [sources, setSources] = useState([]);
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", type: "csv", config: {} });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchSources();
  }, []);

  const fetchSources = async () => {
    try {
      const response = await axios.get(`${API}/sources`);
      setSources(response.data);
    } catch (error) {
      console.error("Error fetching sources:", error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/sources`, formData);
      toast.success("Data source created!");
      setOpen(false);
      setFormData({ name: "", type: "csv", config: {} });
      fetchSources();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create source");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/sources/${id}`);
      toast.success("Source deleted");
      fetchSources();
    } catch (error) {
      toast.error("Failed to delete source");
    }
  };

  const getSourceIcon = (type) => {
    switch (type) {
      case "csv":
      case "excel":
        return FileSpreadsheet;
      case "database":
        return Database;
      case "api":
        return LinkIcon;
      case "stream":
        return Activity;
      default:
        return Database;
    }
  };

  const sourceTypes = [
    { value: "csv", label: "CSV File" },
    { value: "excel", label: "Excel File" },
    { value: "database", label: "Database Connection" },
    { value: "api", label: "API Integration" },
    { value: "manual", label: "Manual Entry" },
    { value: "stream", label: "Real-time Stream" },
  ];

  return (
    <Layout user={user}>
      <div className="p-8" data-testid="data-sources-page">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-2">Data Sources</h1>
            <p className="text-gray-600">Manage your data connections</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="add-source-button" className="bg-blue-600 hover:bg-blue-700">
                <Plus className="w-4 h-4 mr-2" />
                Add Data Source
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Data Source</DialogTitle>
                <DialogDescription>Configure a new data source connection</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4" data-testid="source-form">
                <div>
                  <Label htmlFor="name">Source Name</Label>
                  <Input
                    id="name"
                    data-testid="source-name-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="My Data Source"
                  />
                </div>
                <div>
                  <Label htmlFor="type">Source Type</Label>
                  <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                    <SelectTrigger data-testid="source-type-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sourceTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button data-testid="save-source-button" type="submit" className="w-full" disabled={loading}>
                  {loading ? "Creating..." : "Create Source"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Sources Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sources.map((source) => {
            const Icon = getSourceIcon(source.type);
            return (
              <Card key={source.id} className="border-0 shadow-lg hover:shadow-xl transition-shadow" data-testid={`source-card-${source.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Icon className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{source.name}</CardTitle>
                        <CardDescription className="capitalize">{source.type}</CardDescription>
                      </div>
                    </div>
                    <Button
                      data-testid={`delete-source-${source.id}`}
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(source.id)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Status:</span>
                      <span className={`font-semibold ${
                        source.status === "active" ? "text-green-600" : "text-gray-600"
                      }`}>
                        {source.status}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Created:</span>
                      <span className="font-medium">{new Date(source.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {sources.length === 0 && (
          <div className="text-center py-16">
            <Database className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-600 text-lg mb-2">No data sources yet</p>
            <p className="text-gray-500">Get started by adding your first data source</p>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default DataSources;