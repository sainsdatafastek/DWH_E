import { useState, useEffect } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Textarea } from "../components/ui/textarea";
import { Search, Play, Database } from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";

const QueryBuilder = ({ user }) => {
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [queryText, setQueryText] = useState("");
  const [queryName, setQueryName] = useState("");
  const [results, setResults] = useState(null);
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

  const handleExecuteQuery = async () => {
    if (!selectedWarehouse) {
      toast.error("Please select a warehouse");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/queries/execute`, {
        warehouse_id: selectedWarehouse,
        filters: {},
        limit: 100,
      });
      setResults(response.data);
      toast.success(`Query executed: ${response.data.count} rows returned`);
    } catch (error) {
      toast.error("Failed to execute query");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveQuery = async () => {
    if (!queryName || !selectedWarehouse) {
      toast.error("Please provide query name and select warehouse");
      return;
    }

    try {
      await axios.post(`${API}/queries`, {
        warehouse_id: selectedWarehouse,
        name: queryName,
        query_text: queryText || "SELECT *",
      });
      toast.success("Query saved!");
      setQueryName("");
      setQueryText("");
    } catch (error) {
      toast.error("Failed to save query");
    }
  };

  return (
    <Layout user={user}>
      <div className="p-8" data-testid="query-builder-page">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Query Builder</h1>
          <p className="text-gray-600">Build and execute queries on your warehouses</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Query Builder */}
          <Card className="lg:col-span-2 border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="w-5 h-5" />
                Query Configuration
              </CardTitle>
              <CardDescription>Configure your data query</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="warehouse">Select Warehouse</Label>
                <Select value={selectedWarehouse} onValueChange={setSelectedWarehouse}>
                  <SelectTrigger data-testid="warehouse-select">
                    <SelectValue placeholder="Choose a warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((wh) => (
                      <SelectItem key={wh.id} value={wh.id}>
                        {wh.name} ({wh.row_count} rows)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="query-text">Query (SQL-like syntax)</Label>
                <Textarea
                  id="query-text"
                  data-testid="query-text-input"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="SELECT * FROM warehouse..."
                  rows={6}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">Note: Basic filtering available. Advanced SQL coming soon.</p>
              </div>

              <div className="flex gap-3">
                <Button
                  data-testid="execute-query-button"
                  onClick={handleExecuteQuery}
                  className="flex-1 bg-purple-600 hover:bg-purple-700"
                  disabled={loading || !selectedWarehouse}
                >
                  <Play className="w-4 h-4 mr-2" />
                  {loading ? "Executing..." : "Execute Query"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Save Query */}
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>Save Query</CardTitle>
              <CardDescription>Save for later use</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="query-name">Query Name</Label>
                <Input
                  id="query-name"
                  data-testid="query-name-input"
                  value={queryName}
                  onChange={(e) => setQueryName(e.target.value)}
                  placeholder="My Query"
                />
              </div>
              <Button
                data-testid="save-query-button"
                onClick={handleSaveQuery}
                className="w-full"
                disabled={!queryName || !selectedWarehouse}
              >
                Save Query
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Results */}
        {results && (
          <Card className="mt-6 border-0 shadow-lg">
            <CardHeader>
              <CardTitle>Query Results</CardTitle>
              <CardDescription>{results.count} rows returned</CardDescription>
            </CardHeader>
            <CardContent>
              {results.data.length > 0 ? (
                <div className="overflow-x-auto" data-testid="query-results">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {Object.keys(results.data[0]).map((key) => (
                          <TableHead key={key} className="font-semibold">{key}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {results.data.map((row, idx) => (
                        <TableRow key={idx}>
                          {Object.values(row).map((value, i) => (
                            <TableCell key={i}>{String(value)}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-center text-gray-500 py-8">No results found</p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
};

export default QueryBuilder;