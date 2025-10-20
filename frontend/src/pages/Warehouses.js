import { useState, useEffect } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Plus, Warehouse as WarehouseIcon, Upload, Database } from "lucide-react";
import { toast } from "sonner";

const Warehouses = ({ user }) => {
  const [warehouses, setWarehouses] = useState([]);
  const [open, setOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState(null);
  const [formData, setFormData] = useState({ name: "", description: "", schema: {} });
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [loading, setLoading] = useState(false);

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

  const handleFileUpload = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const response = await axios.post(`${API}/upload`, formData);
      setFilePreview(response.data);
      toast.success(`Preview loaded: ${response.data.rows} rows`);
    } catch (error) {
      toast.error("Failed to process file");
      setFile(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWarehouse = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const warehouseData = {
        ...formData,
        schema: filePreview ? filePreview.schema : {},
      };
      await axios.post(`${API}/warehouses`, warehouseData);
      toast.success("Warehouse created!");
      setOpen(false);
      setFormData({ name: "", description: "", schema: {} });
      setFilePreview(null);
      setFile(null);
      fetchWarehouses();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create warehouse");
    } finally {
      setLoading(false);
    }
  };

  const handleLoadData = async (warehouseId) => {
    if (!file) {
      toast.error("Please select a file");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await axios.post(`${API}/warehouses/${warehouseId}/load`, formData);
      toast.success(response.data.message);
      setUploadOpen(false);
      setFile(null);
      fetchWarehouses();
    } catch (error) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout user={user}>
      <div className="p-8" data-testid="warehouses-page">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-2">Data Warehouses</h1>
            <p className="text-gray-600">Manage your data warehouses</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="create-warehouse-button" className="bg-green-600 hover:bg-green-700">
                <Plus className="w-4 h-4 mr-2" />
                Create Warehouse
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create New Warehouse</DialogTitle>
                <DialogDescription>Set up a new data warehouse with optional file upload</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateWarehouse} className="space-y-4" data-testid="warehouse-form">
                <div>
                  <Label htmlFor="name">Warehouse Name</Label>
                  <Input
                    id="name"
                    data-testid="warehouse-name-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="Sales Data Warehouse"
                  />
                </div>
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    data-testid="warehouse-description-input"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe your warehouse..."
                    rows={3}
                  />
                </div>
                <div>
                  <Label htmlFor="file">Upload File (Optional - to infer schema)</Label>
                  <Input
                    id="file"
                    data-testid="warehouse-file-input"
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileUpload}
                  />
                  {filePreview && (
                    <div className="mt-2 p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm text-blue-800">
                        <strong>{filePreview.rows} rows</strong> with {filePreview.columns.length} columns detected
                      </p>
                    </div>
                  )}
                </div>
                <Button data-testid="save-warehouse-button" type="submit" className="w-full" disabled={loading}>
                  {loading ? "Creating..." : "Create Warehouse"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Warehouses Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {warehouses.map((warehouse) => (
            <Card key={warehouse.id} className="border-0 shadow-lg hover:shadow-xl transition-shadow" data-testid={`warehouse-card-${warehouse.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                      <WarehouseIcon className="w-6 h-6 text-green-600" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{warehouse.name}</CardTitle>
                      <CardDescription>{warehouse.description || "No description"}</CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Rows:</span>
                    <span className="font-semibold text-green-600">{warehouse.row_count.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Columns:</span>
                    <span className="font-medium">{Object.keys(warehouse.schema || {}).length}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Created:</span>
                    <span className="font-medium">{new Date(warehouse.created_at).toLocaleDateString()}</span>
                  </div>
                  <Button
                    data-testid={`load-data-button-${warehouse.id}`}
                    className="w-full mt-3 bg-green-600 hover:bg-green-700"
                    onClick={() => {
                      setSelectedWarehouse(warehouse);
                      setUploadOpen(true);
                    }}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Load Data
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {warehouses.length === 0 && (
          <div className="text-center py-16">
            <Database className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-600 text-lg mb-2">No warehouses yet</p>
            <p className="text-gray-500">Create your first data warehouse to get started</p>
          </div>
        )}

        {/* Upload Data Dialog */}
        <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Load Data to {selectedWarehouse?.name}</DialogTitle>
              <DialogDescription>Upload CSV or Excel file</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="upload-file">Select File</Label>
                <Input
                  id="upload-file"
                  data-testid="upload-file-input"
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => setFile(e.target.files[0])}
                />
              </div>
              <Button
                data-testid="upload-file-button"
                className="w-full"
                onClick={() => handleLoadData(selectedWarehouse?.id)}
                disabled={!file || loading}
              >
                {loading ? "Uploading..." : "Upload Data"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default Warehouses;