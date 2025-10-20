import { useState, useEffect } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { GitBranch, Play, Clock, CheckCircle, XCircle } from "lucide-react";

const ETLJobs = ({ user }) => {
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      const response = await axios.get(`${API}/etl-jobs`);
      setJobs(response.data);
    } catch (error) {
      console.error("Error fetching jobs:", error);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case "failed":
        return <XCircle className="w-5 h-5 text-red-600" />;
      case "running":
        return <Play className="w-5 h-5 text-blue-600" />;
      default:
        return <Clock className="w-5 h-5 text-gray-600" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800";
      case "failed":
        return "bg-red-100 text-red-800";
      case "running":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <Layout user={user}>
      <div className="p-8" data-testid="etl-jobs-page">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">ETL Jobs</h1>
          <p className="text-gray-600">Extract, Transform, Load pipeline management</p>
        </div>

        {/* Jobs List */}
        <div className="space-y-4">
          {jobs.map((job) => (
            <Card key={job.id} className="border-0 shadow-lg" data-testid={`job-card-${job.id}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                      <GitBranch className="w-6 h-6 text-purple-600" />
                    </div>
                    <div>
                      <CardTitle className="text-xl">{job.name}</CardTitle>
                      <CardDescription>
                        Created {new Date(job.created_at).toLocaleDateString()}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusIcon(job.status)}
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(job.status)}`}>
                      {job.status}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600 mb-1">Source ID</p>
                    <p className="font-medium font-mono text-xs">{job.source_id}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 mb-1">Warehouse ID</p>
                    <p className="font-medium font-mono text-xs">{job.warehouse_id}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 mb-1">Last Run</p>
                    <p className="font-medium">{job.last_run ? new Date(job.last_run).toLocaleString() : "Never"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {jobs.length === 0 && (
          <div className="text-center py-16">
            <GitBranch className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-600 text-lg mb-2">No ETL jobs yet</p>
            <p className="text-gray-500">ETL pipelines will appear here when created</p>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default ETLJobs;