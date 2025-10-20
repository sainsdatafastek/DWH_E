import requests
import sys
import json
import io
from datetime import datetime

class DataWarehouseAPITester:
    def __init__(self, base_url="https://data-warehouse-hub.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.created_resources = {
            'sources': [],
            'warehouses': [],
            'etl_jobs': [],
            'queries': []
        }

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if files:
                # Remove Content-Type for file uploads
                headers.pop('Content-Type', None)
                if method == 'POST':
                    response = requests.post(url, files=files, headers=headers)
            else:
                if method == 'GET':
                    response = requests.get(url, headers=headers)
                elif method == 'POST':
                    response = requests.post(url, json=data, headers=headers)
                elif method == 'DELETE':
                    response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json() if response.text else {}
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Response: {response.text}")

            return success, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_register(self, name, email, password):
        """Test user registration"""
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={"name": name, "email": email, "password": password}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            return True
        return False

    def test_login(self, email, password):
        """Test user login"""
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data={"email": email, "password": password}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            return True
        return False

    def test_stats(self):
        """Test dashboard stats"""
        success, response = self.run_test(
            "Dashboard Stats",
            "GET",
            "stats",
            200
        )
        return success, response

    def test_create_data_source(self, name, source_type):
        """Test creating a data source"""
        success, response = self.run_test(
            f"Create Data Source ({source_type})",
            "POST",
            "sources",
            200,
            data={"name": name, "type": source_type, "config": {}}
        )
        if success and 'id' in response:
            self.created_resources['sources'].append(response['id'])
            return response['id']
        return None

    def test_get_data_sources(self):
        """Test getting data sources"""
        success, response = self.run_test(
            "Get Data Sources",
            "GET",
            "sources",
            200
        )
        return success, response

    def test_delete_data_source(self, source_id):
        """Test deleting a data source"""
        success, response = self.run_test(
            "Delete Data Source",
            "DELETE",
            f"sources/{source_id}",
            200
        )
        return success

    def test_create_warehouse(self, name, description):
        """Test creating a warehouse"""
        success, response = self.run_test(
            "Create Warehouse",
            "POST",
            "warehouses",
            200,
            data={"name": name, "description": description, "schema": {}}
        )
        if success and 'id' in response:
            self.created_resources['warehouses'].append(response['id'])
            return response['id']
        return None

    def test_get_warehouses(self):
        """Test getting warehouses"""
        success, response = self.run_test(
            "Get Warehouses",
            "GET",
            "warehouses",
            200
        )
        return success, response

    def test_file_upload(self):
        """Test file upload for preview"""
        # Create a simple CSV content
        csv_content = "name,age,city\nJohn,25,NYC\nJane,30,LA\nBob,35,Chicago"
        files = {'file': ('test.csv', io.StringIO(csv_content), 'text/csv')}
        
        success, response = self.run_test(
            "File Upload Preview",
            "POST",
            "upload",
            200,
            files=files
        )
        return success, response

    def test_load_data_to_warehouse(self, warehouse_id):
        """Test loading data to warehouse"""
        csv_content = "product,sales,region\nLaptop,1000,North\nPhone,800,South\nTablet,600,East"
        files = {'file': ('sales.csv', io.StringIO(csv_content), 'text/csv')}
        
        success, response = self.run_test(
            "Load Data to Warehouse",
            "POST",
            f"warehouses/{warehouse_id}/load",
            200,
            files=files
        )
        return success, response

    def test_create_etl_job(self, source_id, warehouse_id):
        """Test creating ETL job"""
        success, response = self.run_test(
            "Create ETL Job",
            "POST",
            "etl-jobs",
            200,
            data={
                "name": "Test ETL Job",
                "source_id": source_id,
                "warehouse_id": warehouse_id,
                "transform_config": {},
                "schedule": "daily"
            }
        )
        if success and 'id' in response:
            self.created_resources['etl_jobs'].append(response['id'])
            return response['id']
        return None

    def test_get_etl_jobs(self):
        """Test getting ETL jobs"""
        success, response = self.run_test(
            "Get ETL Jobs",
            "GET",
            "etl-jobs",
            200
        )
        return success, response

    def test_execute_query(self, warehouse_id):
        """Test executing query"""
        success, response = self.run_test(
            "Execute Query",
            "POST",
            "queries/execute",
            200,
            data={
                "warehouse_id": warehouse_id,
                "filters": {},
                "limit": 10
            }
        )
        return success, response

    def test_save_query(self, warehouse_id):
        """Test saving query"""
        success, response = self.run_test(
            "Save Query",
            "POST",
            "queries",
            200,
            data={
                "warehouse_id": warehouse_id,
                "name": "Test Query",
                "query_text": "SELECT * FROM warehouse"
            }
        )
        if success and 'id' in response:
            self.created_resources['queries'].append(response['id'])
            return response['id']
        return None

    def test_get_queries(self):
        """Test getting saved queries"""
        success, response = self.run_test(
            "Get Saved Queries",
            "GET",
            "queries",
            200
        )
        return success, response

    def test_analytics_aggregation(self, warehouse_id, field):
        """Test analytics aggregation"""
        success, response = self.run_test(
            "Analytics Aggregation",
            "GET",
            f"analytics/{warehouse_id}/aggregate?field={field}&operation=count",
            200
        )
        return success, response

def main():
    # Setup
    tester = DataWarehouseAPITester()
    timestamp = datetime.now().strftime('%H%M%S')
    test_email = f"test_user_{timestamp}@example.com"
    test_password = "TestPass123!"
    test_name = f"Test User {timestamp}"

    print("🚀 Starting Data Warehouse API Tests")
    print(f"Backend URL: {tester.api_url}")

    # Test Authentication
    print("\n" + "="*50)
    print("AUTHENTICATION TESTS")
    print("="*50)
    
    if not tester.test_register(test_name, test_email, test_password):
        print("❌ Registration failed, trying login...")
        if not tester.test_login(test_email, test_password):
            print("❌ Both registration and login failed, stopping tests")
            return 1

    # Test Dashboard Stats
    print("\n" + "="*50)
    print("DASHBOARD TESTS")
    print("="*50)
    
    stats_success, stats_data = tester.test_stats()
    if stats_success:
        print(f"📊 Current stats: {stats_data}")

    # Test Data Sources
    print("\n" + "="*50)
    print("DATA SOURCES TESTS")
    print("="*50)
    
    source_id = tester.test_create_data_source("Test CSV Source", "csv")
    if source_id:
        print(f"✅ Created source with ID: {source_id}")
    
    tester.test_get_data_sources()
    
    # Test another source type
    api_source_id = tester.test_create_data_source("Test API Source", "api")

    # Test Warehouses
    print("\n" + "="*50)
    print("WAREHOUSES TESTS")
    print("="*50)
    
    warehouse_id = tester.test_create_warehouse("Test Warehouse", "Test warehouse for API testing")
    if warehouse_id:
        print(f"✅ Created warehouse with ID: {warehouse_id}")
    
    tester.test_get_warehouses()

    # Test File Operations
    print("\n" + "="*50)
    print("FILE OPERATIONS TESTS")
    print("="*50)
    
    upload_success, upload_data = tester.test_file_upload()
    if upload_success:
        print(f"📁 File preview: {upload_data.get('rows', 0)} rows, {len(upload_data.get('columns', []))} columns")

    if warehouse_id:
        load_success, load_data = tester.test_load_data_to_warehouse(warehouse_id)
        if load_success:
            print(f"📊 Data loaded: {load_data}")

    # Test ETL Jobs
    print("\n" + "="*50)
    print("ETL JOBS TESTS")
    print("="*50)
    
    if source_id and warehouse_id:
        etl_job_id = tester.test_create_etl_job(source_id, warehouse_id)
        if etl_job_id:
            print(f"⚙️ Created ETL job with ID: {etl_job_id}")
    
    tester.test_get_etl_jobs()

    # Test Query Operations
    print("\n" + "="*50)
    print("QUERY OPERATIONS TESTS")
    print("="*50)
    
    if warehouse_id:
        query_success, query_data = tester.test_execute_query(warehouse_id)
        if query_success:
            print(f"🔍 Query results: {query_data.get('count', 0)} rows")
        
        saved_query_id = tester.test_save_query(warehouse_id)
        if saved_query_id:
            print(f"💾 Saved query with ID: {saved_query_id}")
    
    tester.test_get_queries()

    # Test Analytics
    print("\n" + "="*50)
    print("ANALYTICS TESTS")
    print("="*50)
    
    if warehouse_id:
        analytics_success, analytics_data = tester.test_analytics_aggregation(warehouse_id, "product")
        if analytics_success:
            print(f"📈 Analytics data: {len(analytics_data.get('data', []))} aggregation results")

    # Test Cleanup - Delete created resources
    print("\n" + "="*50)
    print("CLEANUP TESTS")
    print("="*50)
    
    for source_id in tester.created_resources['sources']:
        tester.test_delete_data_source(source_id)

    # Print final results
    print("\n" + "="*60)
    print("FINAL RESULTS")
    print("="*60)
    print(f"📊 Tests passed: {tester.tests_passed}/{tester.tests_run}")
    print(f"🎯 Success rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print("⚠️ Some tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())